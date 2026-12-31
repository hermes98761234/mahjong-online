// The game log is read off successive views, so host and guests build it alike and nothing more is sent.
import type { SeatView } from '../domain/deal.ts';
import { meldTiles } from '../domain/scoring.ts';
import type { Tile } from '../domain/tiles.ts';

export type LogEvent =
  | { type: 'deal' | 'draw' }
  | { type: 'turn' | 'win'; seat: number }
  | { type: 'discard' | 'chow' | 'pung' | 'kong' | 'quint'; seat: number; tiles: Tile[] };

/** What happened between two views of the same table. A face-down tile is -1. */
export function eventsBetween(before: SeatView | null, now: SeatView): LogEvent[] {
  const fresh = !before || (before.result !== null && now.result === null);
  const out: LogEvent[] = [];
  if (fresh) out.push({ type: 'deal' });
  else {
    now.discards.forEach((pond, seat) => {
      if (pond.length > before.discards[seat].length) out.push({ type: 'discard', seat, tiles: [pond.at(-1)!] });
    });
    now.melds.forEach((melds, seat) =>
      melds.forEach((m, k) => {
        if (before.melds[seat][k]?.type === m.type) return; // a pung may grow into a kong
        const tiles = meldTiles(m).map((tile, n) => (m.tile < 0 || (m.concealed && (n === 0 || n === 3)) ? -1 : tile));
        out.push({ type: m.type, seat, tiles });
      }),
    );
  }
  if (now.phase === 'discard' && (fresh || before.turn !== now.turn)) out.push({ type: 'turn', seat: now.turn });
  if (now.result && !before?.result)
    out.push(now.result.winner === null ? { type: 'draw' } : { type: 'win', seat: now.result.winner });
  return out;
}
