// Aggregate root: four seats and the deals played at them. Knows nothing about networks or timers.
import * as american from './american.ts';
import { botAction } from './bot.ts';
import * as hongKong from './deal.ts';
import { kindOf, type Action, type Deal, type Game, type Kind } from './deal.ts';
import { SEATS } from './seats.ts';

/** A person holding a seat. `token` proves it is the same person when they come back. */
export type Occupant = { name: string; token: string; present: boolean; audio: boolean; video: boolean };
/** `name` is null when a bot seat speaks; `seat` is null when the AI has no seat of its own. */
export type ChatMessage = { id: number; seat: number | null; name: string | null; ai: boolean; text: string };
/** `moves` counts changes to the game, so a turn timer can tell them from other updates. */
export type Table = {
  seats: (Occupant | null)[];
  deal: Deal | null;
  game?: Game;
  password: string;
  moves: number;
  chat: ChatMessage[];
};
/** `name` is null for a seat nobody has taken. `human` is false while a bot plays it. */
export type Player = { name: string | null; human: boolean; audio: boolean; video: boolean };
/** What an outsider may know about a table. Never includes the password. */
export type Summary = { host: string; humans: number; locked: boolean; started: boolean; kind: Kind };

const CHAT_KEPT = 50;
const CHAT_LENGTH = 300;

const cleanName = (name: string) => name.trim().slice(0, 16);

const occupant = (name: string, token: string): Occupant => ({
  name: cleanName(name) || 'Guest',
  token,
  present: true,
  audio: false,
  video: false,
});

/** Seat 0 belongs to the host for the life of the table. */
const rules = (table: Table) => (kindOf(table.game) === 'american' ? american : { ...hongKong, botAction });

/** What one seat is allowed to see. */
export const view = (table: Table, seat: number) => table.deal && rules(table).viewFor(table.deal, seat);

export const openTable = (hostName: string, token: string, password = '', game?: Game): Table => ({
  game,
  seats: [occupant(hostName, token), null, null, null],
  deal: null,
  password,
  moves: 0,
  chat: [],
});

export const summary = (table: Table): Summary => ({
  host: table.seats[0]!.name,
  humans: SEATS.filter((i) => isHuman(table, i)).length,
  locked: !!table.password,
  started: !!table.deal,
  kind: kindOf(table.game),
});

/**
 * A returning player gets their seat back without the password.
 * Others need the password and take the first empty or abandoned seat.
 */
export function join(table: Table, name: string, token: string, password = ''): number | 'full' | 'password' {
  const find = (ok: (o: Occupant | null) => boolean) => SEATS.find((i) => i > 0 && ok(table.seats[i]));
  const own = find((o) => o?.token === token);
  if (own === undefined && password !== table.password) return 'password';
  const seat = own ?? find((o) => !o) ?? find((o) => !o!.present);
  if (seat === undefined) return 'full';
  table.seats[seat] = occupant(name, token);
  return seat;
}

/** Before the first deal the seat is freed; afterwards it is held and a bot fills in. */
export function leave(table: Table, seat: number) {
  if (seat === 0) return;
  if (table.deal) table.seats[seat]!.present = false;
  else table.seats[seat] = null;
}

/** Returns false if nothing changes. */
export function rename(table: Table, seat: number, name: string): boolean {
  const o = table.seats[seat];
  const clean = cleanName(name);
  if (!o || !clean || clean === o.name) return false;
  o.name = clean;
  return true;
}

export function setDevices(table: Table, seat: number, audio: boolean, video: boolean) {
  const o = table.seats[seat];
  if (o) Object.assign(o, { audio, video });
}

/** Deal the first hand, or the next one once the current hand is over. */
export function startDeal(table: Table): boolean {
  if (table.deal && table.deal.phase !== 'over') return false;
  const { game, deal } = table;
  if (typeof game === 'object') table.deal = deal ? american.nextDeal(deal) : american.deal(game);
  else if (deal) table.deal = hongKong.nextDeal(deal);
  else table.deal = game === 'filipino' ? hongKong.dealFilipino() : hongKong.deal();
  table.moves++;
  return true;
}

export function act(table: Table, seat: number, action: Action): boolean {
  if (!table.deal || !rules(table).apply(table.deal, seat, action)) return false;
  table.moves++;
  return true;
}

/** Add a chat line. Returns false if there is nothing to say. */
export function post(table: Table, seat: number | null, text: string, ai = false): boolean {
  const clean = text.trim().slice(0, CHAT_LENGTH);
  if (!clean) return false;
  const name = seat === null ? null : (table.seats[seat]?.name ?? null);
  table.chat.push({ id: (table.chat.at(-1)?.id ?? 0) + 1, seat, name, ai, text: clean });
  table.chat = table.chat.slice(-CHAT_KEPT);
  return true;
}

const isHuman = (table: Table, seat: number) => !!table.seats[seat]?.present;

/** Who the table is waiting on. Bots move first; humans are only timed once no bot can move. */
export function pending(table: Table): { seats: number[]; bots: boolean } {
  const waiting = table.deal ? SEATS.filter((i) => rules(table).legalActions(table.deal!, i).length) : [];
  const bots = waiting.filter((i) => !isHuman(table, i));
  return bots.length ? { seats: bots, bots: true } : { seats: waiting, bots: false };
}

/** Play for these seats: bots on their turn, humans whose time ran out. */
export function autoPlay(table: Table, seats: number[]) {
  for (const i of seats) {
    const a = rules(table).botAction(table.deal!, i);
    if (a) act(table, i, a);
  }
}

export function players(table: Table): Player[] {
  return table.seats.map((o, i) => {
    const human = isHuman(table, i);
    return { name: o?.name ?? null, human, audio: human && o!.audio, video: human && o!.video };
  });
}
