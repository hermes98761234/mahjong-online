// Use cases of the hosting browser: seat guests, apply their moves, keep the game moving, publish views.
import type { CardRef } from '../domain/deal.ts';
import { SEATS } from '../domain/seats.ts';
import * as tables from '../domain/table.ts';
import type { HostSession, Link, Snapshot, ToGuest, ToHost } from './protocol.ts';

const TURN_SECONDS = 45;
const BOT_DELAY_MS = 800;
const AUTO_START_SECONDS = 15;
const CHAT_GAP_MS = 700; // one person cannot flood the table

export type HostOptions = {
  name: string;
  token: string;
  peerId: string; // empty when playing alone
  password?: string;
  autoStart?: boolean; // quick match: deal as soon as people have gathered
  card?: CardRef; // American rules with this card
};

export function hostSession(
  options: HostOptions,
  publish: (s: Snapshot) => void,
  publishChat: (messages: tables.ChatMessage[]) => void = () => {},
) {
  const { peerId: hostPeerId, autoStart } = options;
  const table = tables.openTable(options.name, options.token, options.password, options.card);
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  let startAt = 0;
  const links = new Map<number, Link>(); // seat -> connected guest
  const seatOf = (link: Link) => [...links].find(([, l]) => l === link)?.[0];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timerKey = ''; // what the running timer waits for
  let deadline = 0;
  const lastSaid = new Map<number, number>();

  function chat(seat: number | null, text: string, ai = false) {
    if (!tables.post(table, seat, text, ai)) return;
    for (const link of links.values()) link.send({ type: 'chat', messages: table.chat });
    publishChat([...table.chat]);
  }

  function talk(seat: number, text: string) {
    if (Date.now() - (lastSaid.get(seat) ?? 0) < CHAT_GAP_MS) return;
    lastSaid.set(seat, Date.now());
    chat(seat, text);
  }

  function cancelCountdown() {
    clearTimeout(startTimer);
    startTimer = undefined;
  }

  /** Two people start a countdown, a full table starts at once. */
  function gather() {
    const { humans, started } = tables.summary(table);
    if (!autoStart || started || humans < 2) return cancelCountdown();
    if (humans === SEATS.length) {
      cancelCountdown();
      tables.startDeal(table);
    } else if (!startTimer) {
      startAt = Date.now() + AUTO_START_SECONDS * 1000;
      startTimer = setTimeout(() => tables.startDeal(table) && sync(), AUTO_START_SECONDS * 1000);
    }
  }

  function sync() {
    gather();
    const players = tables.players(table).map((p, i) => ({
      ...p,
      peerId: i === 0 ? hostPeerId : (links.get(i)?.peerId ?? null),
    }));
    const { seats, bots } = tables.pending(table);
    // Nobody waits for a player who is alone with the bots, so there is no time limit.
    const timed = !!hostPeerId;
    // A player who joins or turns a camera on must not restart the clock, so it restarts only for a new move.
    const key = seats.length && (bots || timed) ? `${table.moves}:${bots}:${seats}` : '';
    if (key !== timerKey) {
      clearTimeout(timer);
      timerKey = key;
      const delay = bots ? BOT_DELAY_MS : TURN_SECONDS * 1000;
      deadline = Date.now() + delay;
      if (key) {
        timer = setTimeout(() => {
          timerKey = '';
          tables.autoPlay(table, seats);
          sync();
        }, delay);
      }
    }
    const left = (until: number) => Math.ceil((until - Date.now()) / 1000);
    const seconds = key && !bots ? left(deadline) : !table.deal && startTimer ? left(startAt) : 0;
    const view = (seat: number) => tables.view(table, seat);
    const card = table.card;
    for (const [seat, link] of links) link.send({ type: 'sync', seat, players, view: view(seat), seconds, card });
    publish({ seat: 0, players, view: structuredClone(view(0)), seconds, card });
  }

  function disconnected(link: Link) {
    const seat = seatOf(link);
    if (seat === undefined) return;
    links.delete(seat);
    tables.leave(table, seat);
    sync();
  }

  /** Guest input is untrusted: every field is coerced, and moves are checked by the deal itself. */
  function received(link: Link, data: unknown) {
    const msg = data as ToHost | null;
    const seat = seatOf(link);
    if (msg?.type === 'info') {
      return link.send({ type: 'info', ...tables.summary(table) } satisfies ToGuest);
    } else if (msg?.type === 'hello' && seat === undefined) {
      const free = tables.join(table, String(msg.name), String(msg.token), String(msg.password ?? ''));
      if (typeof free !== 'number') return link.send({ type: 'denied', reason: free } satisfies ToGuest);
      links.set(free, link);
      link.send({ type: 'chat', messages: table.chat });
    } else if (msg?.type === 'chat' && seat !== undefined) {
      return talk(seat, String(msg.text ?? ''));
    } else if (msg?.type === 'action' && seat !== undefined) {
      if (!msg.action || !tables.act(table, seat, msg.action)) return;
    } else if (msg?.type === 'rename' && seat !== undefined) {
      if (!tables.rename(table, seat, String(msg.name ?? ''))) return;
    } else if (msg?.type === 'media' && seat !== undefined) {
      tables.setDevices(table, seat, !!msg.audio, !!msg.video);
    } else return;
    sync();
  }

  const session: HostSession = {
    act: (action) => tables.act(table, 0, action) && sync(),
    setMedia: (audio, video) => {
      tables.setDevices(table, 0, audio, video);
      sync();
    },
    start: () => tables.startDeal(table) && sync(),
    say: (text) => talk(0, text),
    rename: (name) => tables.rename(table, 0, name) && sync(),
    sayAsAi: (seat, text) => chat(seat, text, true),
  };

  return {
    ...session,
    sync,
    received,
    disconnected,
    inProgress: () => !!table.deal,
    close: () => (clearTimeout(timer), clearTimeout(startTimer)),
  };
}
