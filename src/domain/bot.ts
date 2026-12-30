// Domain service: the automatic player for empty seats and timed-out humans.
import { legalActions, type Action, type Deal } from './deal.ts';
import { countOf, isSuit, rank, type Tile } from './tiles.ts';

/** Bot: win when possible, pung honors, otherwise discard the least connected tile. */
export function botAction(s: Deal, seat: number): Action | null {
  const legal = legalActions(s, seat);
  if (!legal.length) return null;
  const hand = s.hands[seat];
  const hu = legal.find((a) => a.type === 'hu');
  if (hu) return hu;
  const kong = legal.find((a) => a.type === 'kong');
  if (kong) return kong;
  if (s.phase === 'claim') {
    const t = s.last!.tile;
    const pung = legal.find((a) => a.type === 'pung');
    if (pung && (t >= 27 || s.melds[seat].length)) return pung;
    // Chow only once the hand is already open, and only with tiles that are not part of a pair.
    const chow = legal.find(
      (a) => a.type === 'chow' && [a.tile, a.tile + 1, a.tile + 2].every((x) => x === t || countOf(hand, x) === 1),
    );
    return chow && s.melds[seat].length && !hand.includes(t) ? chow : { type: 'pass' };
  }
  const value = (t: Tile) => {
    let v = (countOf(hand, t) - 1) * 10;
    if (isSuit(t))
      for (const d of [-2, -1, 1, 2])
        if (rank(t) + d >= 0 && rank(t) + d <= 8 && hand.includes(t + d)) v += Math.abs(d) === 1 ? 4 : 2;
    if (isSuit(t)) v += 2 - Math.abs(rank(t) - 4) / 2;
    return v;
  };
  return legal.filter((a) => a.type === 'discard').sort((a, b) => value(a.tile) - value(b.tile))[0];
}
