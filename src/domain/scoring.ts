// Domain service: does a hand win, what is it worth, and who pays.
import { isSuit, rank, ORPHANS, type Tile } from './tiles.ts';

export type Meld = { type: 'chow' | 'pung' | 'kong'; tile: Tile; concealed?: boolean };

/** All ways to split tile counts into melds (chows and pungs). Returns one list of melds per split. */
function splits(c: number[]): Meld[][] {
  const t = c.findIndex((n) => n > 0);
  if (t < 0) return [[]];
  const out: Meld[][] = [];
  if (c[t] >= 3) {
    c[t] -= 3;
    for (const rest of splits(c)) out.push([{ type: 'pung', tile: t }, ...rest]);
    c[t] += 3;
  }
  if (isSuit(t) && rank(t) <= 6 && c[t + 1] > 0 && c[t + 2] > 0) {
    c[t]--, c[t + 1]--, c[t + 2]--;
    for (const rest of splits(c)) out.push([{ type: 'chow', tile: t }, ...rest]);
    c[t]++, c[t + 1]++, c[t + 2]++;
  }
  return out;
}

export type Yaku =
  | 'selfDraw' | 'concealed' | 'halfFlush' | 'fullFlush' | 'allHonors' | 'orphans' | 'sevenPairs'
  | 'allPungs' | 'redDragon' | 'greenDragon' | 'whiteDragon' | 'seatWind' | 'roundWind';
export type Score = [Yaku, number];
export type Win = { faan: number; yaku: Score[] };

/** Best scoring reading of a hand, or null if it is not a winning hand. `hand` includes the winning tile. */
export function scoreHand(
  hand: Tile[],
  melds: Meld[],
  ctx: { selfDraw: boolean; seatWind: number; roundWind: number },
): Win | null {
  const counts = Array<number>(34).fill(0);
  for (const t of hand) counts[t]++;
  const all = [...hand, ...melds.map((m) => m.tile)];
  const suits = new Set(all.filter(isSuit).map((t) => Math.floor(t / 9)));
  const honors = all.some((t) => !isSuit(t));
  const concealed = melds.every((m) => m.concealed);

  const common: Score[] = [];
  if (ctx.selfDraw) common.push(['selfDraw', 1]);
  if (concealed) common.push(['concealed', 1]);
  if (suits.size === 1) common.push(honors ? ['halfFlush', 3] : ['fullFlush', 7]);
  if (suits.size === 0) common.push(['allHonors', 10]);

  const readings: Score[][] = [];
  if (!melds.length && hand.length === 14) {
    if (ORPHANS.every((t) => counts[t] > 0) && ORPHANS.reduce((s, t) => s + counts[t], 0) === 14)
      readings.push([['orphans', 13]]);
    if (counts.every((n) => n % 2 === 0)) readings.push([['sevenPairs', 4], ...common]);
  }
  for (let pair = 0; pair < 34; pair++) {
    if (counts[pair] < 2) continue;
    counts[pair] -= 2;
    for (const split of splits(counts)) {
      const sets = [...melds, ...split];
      const y = [...common];
      if (sets.every((m) => m.type !== 'chow')) y.push(['allPungs', 3]);
      for (const m of sets) {
        if (m.type === 'chow') continue;
        if (m.tile >= 31) y.push([(['redDragon', 'greenDragon', 'whiteDragon'] as const)[m.tile - 31], 1]);
        if (m.tile === 27 + ctx.seatWind) y.push(['seatWind', 1]);
        if (m.tile === 27 + ctx.roundWind) y.push(['roundWind', 1]);
      }
      readings.push(y);
    }
    counts[pair] += 2;
  }

  let best: Win | null = null;
  for (const r of readings) {
    const faan = r.reduce((s, [, f]) => s + f, 0);
    if (!best || faan > best.faan) best = { faan, yaku: r };
  }
  return best;
}

/** Score changes per seat. `from` is the discarder, or null on a self-drawn win. */
export function payments(winner: number, from: number | null, faan: number): number[] {
  const unit = 2 ** Math.min(faan, 10);
  const delta = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    if (i === winner || (from !== null && i !== from)) continue;
    const pay = from === null ? unit : unit * 2;
    delta[i] -= pay;
    delta[winner] += pay;
  }
  return delta;
}
