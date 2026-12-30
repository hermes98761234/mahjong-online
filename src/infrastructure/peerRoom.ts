// Adapter: connects the host and guest use cases to WebRTC through PeerJS.
import Peer, { type DataConnection } from 'peerjs';
import { guestSession } from '../application/guest.ts';
import { hostSession } from '../application/host.ts';
import type { Denial, Link, Session, Snapshot, ToGuest } from '../application/protocol.ts';
import type { Summary } from '../domain/table.ts';

const PREFIX = 'mahjong-tbl-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// There is no directory server. A listed table takes one of these fixed ids, and the list
// is made by asking each one. ponytail: 16 listed tables; use a real directory to go past that.
const SLOTS = Array.from({ length: 16 }, (_, i) => `PUB${String(i).padStart(2, '0')}`);

export type RoomConfig = { name: string } & (
  | { mode: 'solo' }
  | { mode: 'host'; listed: boolean; password: string; quick: boolean }
  | { mode: 'join'; code: string; password: string; quick?: boolean }
);
export type RoomError = Denial | 'notFound' | 'listFull' | 'unsupported' | 'network' | 'lost';
export type ListedTable = Summary & { code: string };

type Events = {
  onSession: (session: Session) => void;
  onPeer: (peer: Peer) => void;
  onCode: (code: string) => void;
  onSnapshot: (s: Snapshot) => void;
  onError: (error: RoomError) => void;
};

const newCode = () =>
  [...crypto.getRandomValues(new Uint8Array(6))].map((b) => ALPHABET[b % ALPHABET.length]).join('');

const myToken = () => {
  let t = sessionStorage.getItem('mj-token');
  if (!t) sessionStorage.setItem('mj-token', (t = newCode() + newCode()));
  return t;
};

const linkOf = (conn: DataConnection): Link => ({
  peerId: conn.peer,
  send: (message) => void (conn.open && conn.send(message)),
});

/** A vanished peer (crash, lost network) never says goodbye: close once ICE stays down. */
function onGone(conn: DataConnection, gone: () => void) {
  let t: ReturnType<typeof setTimeout> | undefined;
  conn.on('close', gone);
  conn.on('iceStateChanged', (state) => {
    clearTimeout(t);
    if (state === 'disconnected' || state === 'failed' || state === 'closed') {
      t = setTimeout(() => {
        conn.close();
        gone();
      }, 8000);
    }
  });
}

/** Take a peer id. Resolves null if someone else has it. */
function claim(id: string, track: (p: Peer) => void): Promise<Peer | null> {
  return new Promise((resolve, reject) => {
    const peer = new Peer(id);
    track(peer);
    peer.once('open', () => resolve(peer));
    peer.once('error', (e) => {
      peer.destroy();
      if (e.type === 'unavailable-id') resolve(null);
      else reject(e);
    });
  });
}

/** Ask every listed slot who is there. */
export function listTables(): Promise<ListedTable[]> {
  return new Promise((resolve) => {
    const peer = new Peer();
    const found: ListedTable[] = [];
    let left = SLOTS.length;
    const done = () => {
      clearTimeout(timeout);
      peer.destroy();
      resolve(found.sort((a, b) => a.code.localeCompare(b.code)));
    };
    const answered = () => --left === 0 && done();
    const timeout = setTimeout(done, 6000);
    peer.on('error', (e) => (e.type === 'peer-unavailable' ? void answered() : done()));
    peer.on('open', () => {
      for (const code of SLOTS) {
        const conn = peer.connect(PREFIX + code, { reliable: true });
        conn.on('open', () => conn.send({ type: 'info' }));
        conn.on('data', (data) => {
          const msg = data as ToGuest;
          if (msg.type !== 'info') return;
          found.push({ code, host: msg.host, humans: msg.humans, locked: msg.locked, started: msg.started });
          answered();
        });
      }
    });
  });
}

/** The first listed table that a stranger can walk into. `before` limits the search to lower codes. */
export async function findOpenTable(before?: string): Promise<ListedTable | undefined> {
  return (await listTables()).find((t) => !t.locked && !t.started && t.humans < 4 && (!before || t.code < before));
}

/** Open a room. Returns a function that closes everything. */
export function openRoom(config: RoomConfig, events: Events) {
  let peer: Peer | null = null;
  let closed = false;
  let stop = () => {};

  const close = () => {
    if (closed) return;
    closed = true;
    removeEventListener('pagehide', close);
    stop();
    peer?.destroy();
  };
  addEventListener('pagehide', close);

  /** Run a table in this browser. Reloading the tab would wipe it, so ask first. */
  function serve(peerId: string) {
    const host = hostSession(
      {
        name: config.name,
        token: myToken(),
        peerId,
        password: config.mode === 'host' ? config.password : '',
        autoStart: config.mode === 'host' && config.quick,
      },
      events.onSnapshot,
    );
    const guard = (e: Event) => host.inProgress() && e.preventDefault();
    addEventListener('beforeunload', guard);
    stop = () => {
      removeEventListener('beforeunload', guard);
      host.close();
    };
    events.onSession(host);
    return host;
  }

  function watch(p: Peer) {
    // Lost the signaling server only: data and media links survive, so just re-register.
    p.on('disconnected', () => !p.destroyed && p.reconnect());
    p.on('error', (e) => {
      if (e.type === 'peer-unavailable' && config.mode === 'join') events.onError('notFound');
      else if (e.type === 'browser-incompatible') events.onError('unsupported');
      else console.warn('peer', e.type, e.message);
    });
    events.onPeer(p);
  }

  async function host(listed: boolean) {
    let code = '';
    for (const candidate of listed ? SLOTS : [newCode()]) {
      const p = await claim(PREFIX + candidate, (p) => (peer = p));
      if (closed) return p?.destroy();
      if (!p) continue;
      peer = p;
      code = candidate;
      break;
    }
    if (!code) return events.onError('listFull');
    const table = serve(PREFIX + code);
    peer!.on('connection', (conn) => {
      const link = linkOf(conn);
      conn.on('data', (data) => table.received(link, data));
      onGone(conn, () => !closed && table.disconnected(link));
    });
    events.onCode(code);
    watch(peer!);
    table.sync();
  }

  function joinTable({ code, password }: { code: string; password: string }) {
    let done = false;
    const fail = (error: RoomError) => {
      if (!done && !closed) events.onError(error);
      done = true;
    };
    const guest = guestSession({ name: config.name, token: myToken(), password }, events.onSnapshot, fail);
    events.onSession(guest);
    events.onCode(code);
    const p = (peer = new Peer());
    p.once('open', () => {
      watch(p);
      const conn = p.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => guest.connected(linkOf(conn)));
      conn.on('data', guest.received);
      onGone(conn, () => fail('lost'));
    });
    p.on('error', (e) => e.type === 'peer-unavailable' && fail('notFound'));
  }

  if (config.mode === 'solo') {
    const table = serve('');
    table.start();
  } else if (config.mode === 'join') joinTable(config);
  else host(config.listed).catch(() => !closed && events.onError('network'));

  return close;
}
