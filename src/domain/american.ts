// American rules: flowers, jokers, the Charleston and winning hands from a card.
// A deal has the same shape as in deal.ts, so the table and the screens treat both alike.
import { fits, readCard, use, winning, type CardHand, type Exposure } from './card.ts';
import { viewFor as baseView, type Action, type CardRef, type Deal } from './deal.ts';
import { MELD_SIZE, type Meld } from './scoring.ts';
import { SEATS, seatAfter } from './seats.ts';
import { americanWall, countOf, JOKER, sortTiles, type Tile } from './tiles.ts';

/** Where each Charleston pass goes, in steps of turn order: right, across, left, then back again. */
export const PASSES = [1, 2, 3, 3, 2, 1];
const SECOND = 3; // from this pass on the Charleston is optional

export function deal(card: CardRef, dealer = 0, scores = [0, 0, 0, 0], wall = americanWall()): Deal {
  const hands = SEATS.map(() => wall.splice(0, 13));
  hands[dealer].push(wall.pop()!);
  hands.forEach(sortTiles);
  return {
    wall, hands, scores, dealer,
    round: 0, turn: dealer, phase: 'pass', drawn: null, last: null, claims: [], result: null,
    melds: [[], [], [], []],
    discards: [[], [], [], []],
    american: { card, hands: readCard(card.text).hands, step: 0, chosen: [] },
  };
}

export const nextDeal = (s: Deal) => deal(s.american!.card, seatAfter(s.dealer), s.scores);

export const exposed = (melds: Meld[]): Exposure[] => melds.map((m) => ({ tile: m.tile, size: MELD_SIZE[m.type] }));

const winsWith = (s: Deal, seat: number, extra: Tile[] = []) =>
  winning(s.american!.hands, [...s.hands[seat], ...extra], exposed(s.melds[seat]));

export function legalActions(s: Deal, seat: number): Action[] {
  const hand = s.hands[seat];
  const out: Action[] = [];
  const { step, chosen, hands } = s.american!;
  if (s.phase === 'pass' && !chosen[seat]) {
    out.push({ type: 'pass3', tiles: [] });
    if (step === SECOND) out.push({ type: 'stop' });
  } else if (s.phase === 'discard' && s.turn === seat) {
    if (winsWith(s, seat)) out.push({ type: 'hu' });
    s.melds.forEach((melds, i) =>
      melds.forEach((m, meld) => {
        if (m.jokers && hand.includes(m.tile)) out.push({ type: 'swap', seat: i, meld, tile: m.tile });
      }),
    );
    for (const t of new Set(hand)) out.push({ type: 'discard', tile: t });
  } else if (s.phase === 'claim' && s.last && s.last.seat !== seat && !s.claims[seat] && s.last.tile !== JOKER) {
    const t = s.last.tile;
    if (winsWith(s, seat, [t])) out.push({ type: 'hu' });
    const held = countOf(hand, t) + countOf(hand, JOKER);
    for (const type of ['pung', 'kong', 'quint'] as const) {
      // Only sets that some hand on the card still has room for.
      if (held >= MELD_SIZE[type] - 1 && fits(hands, [...exposed(s.melds[seat]), { tile: t, size: MELD_SIZE[type] }]))
        out.push(type === 'kong' ? { type, tile: t } : { type });
    }
    if (out.length) out.push({ type: 'pass' });
  }
  return out;
}

function finish(s: Deal, winner: number, from: number | null, card: CardHand) {
  const all = [...s.hands[winner], ...s.melds[winner].flatMap((m) => (m.jokers ? [JOKER] : []))];
  // Singles-and-pairs hands can never hold a joker, so they earn no bonus for having none.
  const canJoker = card.variants[0].some((g) => g.n >= 3);
  const jokerless = canJoker && !all.includes(JOKER);
  const unit = card.points * (jokerless ? 2 : 1);
  const delta = [0, 0, 0, 0];
  for (const i of SEATS) {
    if (i === winner) continue;
    // Self-drawn: everyone pays double. Otherwise only the discarder does.
    const pay = from === null || from === i ? unit * 2 : unit;
    delta[i] -= pay;
    delta[winner] += pay;
  }
  s.scores = s.scores.map((v, i) => v + delta[i]);
  s.phase = 'over';
  s.result = { winner, from, faan: card.points, yaku: [], hand: sortTiles([...s.hands[winner]]), delta, line: card.text, jokerless };
}

function draw(s: Deal) {
  const tile = s.wall.pop();
  if (tile === undefined) {
    s.phase = 'over';
    s.result = { winner: null };
    return;
  }
  s.hands[s.turn].push(tile);
  sortTiles(s.hands[s.turn]);
  s.drawn = tile;
  s.phase = 'discard';
}

function resolve(s: Deal) {
  if (SEATS.some((i) => legalActions(s, i).length)) return;
  const { seat: from, tile } = s.last!;
  const order = [1, 2, 3].map((d) => seatAfter(from, d));
  const claims = s.claims;
  const hu = order.find((i) => claims[i]?.type === 'hu');
  if (hu !== undefined) {
    const card = winsWith(s, hu, [tile])!;
    s.discards[from].pop();
    s.hands[hu].push(tile);
    return finish(s, hu, from, card);
  }
  const seat = order.find((i) => claims[i] && claims[i]!.type !== 'pass');
  s.claims = [];
  s.last = null;
  if (seat === undefined) {
    s.turn = seatAfter(from);
    return draw(s);
  }
  const type = claims[seat]!.type as 'pung' | 'kong' | 'quint';
  const fromHand = MELD_SIZE[type] - 1;
  const naturals = Math.min(countOf(s.hands[seat], tile), fromHand);
  for (let n = 0; n < fromHand; n++) s.hands[seat].splice(s.hands[seat].indexOf(n < naturals ? tile : JOKER), 1);
  s.discards[from].pop();
  s.melds[seat].push({ type, tile, jokers: fromHand - naturals });
  s.turn = seat;
  s.drawn = null;
  s.phase = 'discard';
}

/** Move the chosen tiles once all four have answered. */
function charleston(s: Deal) {
  const a = s.american!;
  if (SEATS.some((i) => !a.chosen[i])) return;
  const stop = a.chosen.includes('stop');
  if (!stop) {
    const given = a.chosen as Tile[][];
    for (const i of SEATS) for (const t of given[i]) s.hands[i].splice(s.hands[i].indexOf(t), 1);
    for (const i of SEATS) s.hands[seatAfter(i, PASSES[a.step])].push(...given[i]);
    s.hands.forEach(sortTiles);
    a.step++;
  }
  a.chosen = [];
  if (stop || a.step === PASSES.length) {
    s.phase = 'discard';
    s.drawn = s.hands[s.dealer].at(-1)!;
  }
}

/** Three tiles the player holds, none of them a joker. */
function passable(hand: Tile[], tiles: unknown): tiles is Tile[] {
  if (!Array.isArray(tiles) || tiles.length !== 3 || tiles.includes(JOKER)) return false;
  return tiles.every((t) => countOf(tiles, t) <= countOf(hand, t));
}

export function apply(s: Deal, seat: number, a: Action): boolean {
  const legal = legalActions(s, seat).find(
    (x) =>
      x.type === a.type &&
      (x.type !== 'discard' || x.tile === (a as typeof x).tile) &&
      (x.type !== 'swap' || (x.seat === (a as typeof x).seat && x.meld === (a as typeof x).meld)),
  );
  if (!legal) return false;
  if (legal.type === 'pass3' || legal.type === 'stop') {
    if (a.type === 'pass3' && !passable(s.hands[seat], a.tiles)) return false;
    s.american!.chosen[seat] = a.type === 'pass3' ? [...a.tiles] : 'stop';
    charleston(s);
  } else if (s.phase === 'claim') {
    s.claims[seat] = legal;
    resolve(s);
  } else if (legal.type === 'hu') {
    finish(s, seat, null, winsWith(s, seat)!);
  } else if (legal.type === 'swap') {
    const hand = s.hands[seat];
    hand.splice(hand.indexOf(legal.tile), 1, JOKER);
    sortTiles(hand);
    s.melds[legal.seat][legal.meld].jokers!--;
  } else if (legal.type === 'discard') {
    s.hands[seat].splice(s.hands[seat].indexOf(legal.tile), 1);
    s.discards[seat].push(legal.tile);
    s.drawn = null;
    s.last = { seat, tile: legal.tile };
    s.claims = [];
    s.phase = 'claim';
    resolve(s);
  }
  return true;
}

export const viewFor = (s: Deal, seat: number) => baseView(s, seat, legalActions(s, seat));

/** The readings of the card that are closest to these tiles, best first. */
function targets(s: Deal, hand: Tile[], melds: Meld[]) {
  const shown = exposed(melds);
  const size = shown.reduce((sum, e) => sum + e.size, 0);
  return s.american!.hands
    .flatMap((card) => card.variants.flatMap((v) => use(card, v, hand, shown) ?? []))
    .map((u) => ({ ...u, score: u.count + size }))
    .sort((a, b) => b.score - a.score);
}
const closeness = (s: Deal, hand: Tile[], melds: Meld[]) => targets(s, hand, melds)[0]?.score ?? 0;

/** Tiles of the hand that the best targets want least, jokers never. */
function unwanted(s: Deal, seat: number): Tile[] {
  const best = targets(s, s.hands[seat], s.melds[seat]).slice(0, 8);
  const worth = (t: Tile, copy: number) =>
    best.reduce((sum, u, rank) => sum + ((u.used.get(t) ?? 0) > copy ? u.score * (rank ? 1 : 4) : 0), 0);
  const seen = new Map<Tile, number>();
  return s.hands[seat]
    .filter((t) => t !== JOKER)
    .map((t) => {
      const copy = seen.get(t) ?? 0;
      seen.set(t, copy + 1);
      return { t, worth: worth(t, copy) };
    })
    .sort((a, b) => a.worth - b.worth)
    .map((x) => x.t);
}

export function botAction(s: Deal, seat: number): Action | null {
  const legal = legalActions(s, seat);
  if (!legal.length) return null;
  const take = legal.find((a) => a.type === 'hu') ?? legal.find((a) => a.type === 'swap');
  if (take) return take;
  if (s.phase === 'pass') return { type: 'pass3', tiles: unwanted(s, seat).slice(0, 3) };
  if (s.phase === 'claim') {
    const t = s.last!.tile;
    const now = closeness(s, s.hands[seat], s.melds[seat]);
    for (const a of legal) {
      if (a.type !== 'pung' && a.type !== 'kong' && a.type !== 'quint') continue;
      const hand = [...s.hands[seat]];
      const fromHand = MELD_SIZE[a.type] - 1;
      const naturals = Math.min(countOf(hand, t), fromHand);
      // Do not spend jokers to open a set the bot holds nothing of.
      if (!naturals) continue;
      for (let n = 0; n < fromHand; n++) hand.splice(hand.indexOf(n < naturals ? t : JOKER), 1);
      if (closeness(s, hand, [...s.melds[seat], { type: a.type, tile: t }]) > now) return a;
    }
    return { type: 'pass' };
  }
  const tile = unwanted(s, seat)[0] ?? JOKER;
  return { type: 'discard', tile };
}
