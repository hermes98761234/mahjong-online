// Mahjong solitaire: a stacked layout, taken apart two matching free tiles at a time.
import { FLOWER, type Tile } from './tiles.ts';

/** Positions count in half tiles, so a tile is 2 wide and 2 high. `z` is the layer. */
export type Spot = { x: number; y: number; z: number };
export type Piece = Spot & { tile: Tile };

function turtle(): Spot[] {
  const out: Spot[] = [];
  const row = (z: number, y: number, from: number, count: number) => {
    for (let i = 0; i < count; i++) out.push({ x: from + i * 2, y, z });
  };
  [12, 8, 10, 12, 12, 10, 8, 12].forEach((n, r) => row(0, r * 2, 14 - n + 1, n));
  row(0, 7, 1, 1);
  row(0, 7, 27, 2);
  for (const [z, size] of [[1, 6], [2, 4], [3, 2]] as const)
    for (let r = 0; r < size; r++) row(z, 8 - size + r * 2, 14 - size + 1, size);
  row(4, 7, 14, 1);
  return out;
}
export const LAYOUT = turtle(); // 144 spots

/** Nothing on top, and the left or the right side open. */
export function isFree(spots: Spot[], s: Spot): boolean {
  let left = false;
  let right = false;
  for (const o of spots) {
    if (Math.abs(o.y - s.y) >= 2) continue;
    if (o.z === s.z + 1 && Math.abs(o.x - s.x) < 2) return false;
    if (o.z !== s.z) continue;
    if (o.x === s.x - 2) left = true;
    if (o.x === s.x + 2) right = true;
  }
  return !(left && right);
}

function shuffle<T>(list: T[], random: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Deal these pairs onto these spots so that the game can be finished: take free spots off two at a time
 * and give each couple one pair. Retries when the last spots sit on each other.
 */
function lay(spots: Spot[], pairs: Tile[], random: () => number): Piece[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    let left = [...spots];
    const out: Piece[] = [];
    for (const tile of shuffle([...pairs], random)) {
      const free = shuffle(left.filter((s) => isFree(left, s)), random);
      if (free.length < 2) break;
      const [a, b] = free;
      out.push({ ...a, tile }, { ...b, tile });
      left = left.filter((s) => s !== a && s !== b);
    }
    if (!left.length) return out.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
  }
  // Only reachable from a shape that cannot be taken apart, such as two tiles in one stack.
  const tiles = shuffle(pairs.flatMap((t) => [t, t]), random);
  return spots.map((s, i) => ({ ...s, tile: tiles[i] }));
}

// Two pairs of each of the 34 kinds, and four pairs of flowers: 144 tiles.
const PAIRS = [...Array.from({ length: 68 }, (_, i) => i % 34), FLOWER, FLOWER, FLOWER, FLOWER];
export const newGame = (random = Math.random) => lay(LAYOUT, PAIRS, random);

/** The same shape and tiles, dealt again. */
export function reshuffle(pieces: Piece[], random = Math.random): Piece[] {
  const counts = new Map<Tile, number>();
  for (const p of pieces) counts.set(p.tile, (counts.get(p.tile) ?? 0) + 1);
  const pairs = [...counts].flatMap(([tile, n]) => Array<Tile>(n / 2).fill(tile));
  return lay(pieces.map(({ x, y, z }) => ({ x, y, z })), pairs, random);
}

/** Two free tiles that match, or null when none are left. */
export function hint(pieces: Piece[]): [Piece, Piece] | null {
  const seen = new Map<Tile, Piece>();
  for (const p of pieces) {
    if (!isFree(pieces, p)) continue;
    const other = seen.get(p.tile);
    if (other) return [other, p];
    seen.set(p.tile, p);
  }
  return null;
}
