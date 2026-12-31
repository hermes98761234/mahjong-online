// Finding listed tables.
import Peer from 'peerjs';
import type { Kind } from '../domain/deal.ts';
import type { ToGuest } from '../application/protocol.ts';
import { SEATS } from '../domain/seats.ts';
import type { Summary } from '../domain/table.ts';
import { PREFIX, SLOTS } from './ids.ts';

export type ListedTable = Summary & { code: string };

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
          found.push({ code, host: msg.host, humans: msg.humans, locked: msg.locked, started: msg.started, kind: msg.kind ?? 'hk' });
          answered();
        });
      }
    });
  });
}

/** The first listed table that a stranger can walk into. `before` limits the search to lower codes. */
export async function findOpenTable(kind: Kind, before?: string): Promise<ListedTable | undefined> {
  return (await listTables()).find(
    (t) => t.kind === kind && !t.locked && !t.started && t.humans < SEATS.length && (!before || t.code < before),
  );
}
