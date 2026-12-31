// Aggregate root: one deal, from the wall to the result. All changes go through `apply`.
import type { CardHand } from './card.ts';
import { payments, scoreFilipino, scoreHand, type Meld, type Yaku } from './scoring.ts';
import { SEATS, seatAfter } from './seats.ts';
import { countOf, flowerWall, isSuit, rank, run, shuffledWall, sortTiles, type Tile } from './tiles.ts';

export type Action =
  | { type: 'discard'; tile: Tile }
  | { type: 'chow'; tile: Tile } // tile = lowest tile of the run
  | { type: 'pung' }
  | { type: 'kong'; tile: Tile }
  | { type: 'quint' }
  | { type: 'hu' }
  | { type: 'pass' }
  // American only: the Charleston, and taking a joker back from an exposed set.
  | { type: 'pass3'; tiles: Tile[] }
  | { type: 'stop' }
  | { type: 'swap'; seat: number; meld: number; tile: Tile };

export type Result =
  | { winner: null }
  // `line` and `jokerless` are American: the hand on the card, with `faan` holding its points.
  | { winner: number; from: number | null; faan: number; yaku: Yaku[]; hand: Tile[]; delta: number[]; line?: string; jokerless?: boolean };

export type Deal = {
  wall: Tile[];
  hands: Tile[][];
  melds: Meld[][];
  discards: Tile[][];
  scores: number[];
  dealer: number;
  round: number; // prevailing wind, 0-3
  turn: number;
  phase: 'pass' | 'discard' | 'claim' | 'over';
  drawn: Tile | null; // tile the current player just drew
  last: { seat: number; tile: Tile } | null; // discard open for claims
  claims: (Action | undefined)[];
  result: Result | null;
  /** Filipino only: the winds, dragons and flowers each seat has set aside. */
  flowers?: Tile[][];
  american?: {
    card: CardRef;
    hands: CardHand[];
    step: number; // Charleston pass, 0-5
    chosen: (Tile[] | 'stop' | undefined)[];
  };
};
export type CardRef = { name: string; text: string };
/** The rules a table plays. Undefined is Hong Kong, a card is American. */
export type Game = 'filipino' | CardRef | undefined;
export type Kind = 'hk' | 'filipino' | 'american';
export const kindOf = (game: Game): Kind => (!game ? 'hk' : game === 'filipino' ? 'filipino' : 'american');

function remove(hand: Tile[], tile: Tile, n = 1) {
  for (; n > 0; n--) hand.splice(hand.indexOf(tile), 1);
}

const seatWind = (s: Deal, seat: number) => (seat - s.dealer + SEATS.length) % SEATS.length;

const win = (s: Deal, seat: number, tile: Tile | null) => {
  const hand = tile === null ? s.hands[seat] : [...s.hands[seat], tile];
  const selfDraw = tile === null;
  return s.flowers
    ? scoreFilipino(hand, s.melds[seat], { selfDraw, flowers: s.flowers[seat].length })
    : scoreHand(hand, s.melds[seat], { selfDraw, seatWind: seatWind(s, seat), roundWind: s.round });
};

export function dealFilipino(dealer = 0, scores = [0, 0, 0, 0], wall = flowerWall()): Deal {
  const hands = SEATS.map(() => wall.splice(0, 16));
  const flowers: Tile[][] = [[], [], [], []];
  // Starting with the dealer, each player sets the other tiles aside and draws again.
  for (const d of SEATS) {
    const i = seatAfter(dealer, d);
    for (let k = 0; k < hands[i].length; k++)
      while (!isSuit(hands[i][k])) {
        flowers[i].push(hands[i][k]);
        hands[i][k] = wall.pop()!;
      }
    sortTiles(hands[i]);
  }
  const s: Deal = {
    wall, hands, flowers, scores, dealer, round: 0,
    melds: [[], [], [], []],
    discards: [[], [], [], []],
    turn: dealer, phase: 'discard', drawn: null, last: null, claims: [], result: null,
  };
  draw(s);
  return s;
}

export function deal(dealer = 0, round = 0, scores = [0, 0, 0, 0], wall = shuffledWall()): Deal {
  const hands = SEATS.map(() => sortTiles(wall.splice(0, 13)));
  const s: Deal = {
    wall, hands, scores, dealer, round,
    melds: [[], [], [], []],
    discards: [[], [], [], []],
    turn: dealer, phase: 'discard', drawn: null, last: null, claims: [], result: null,
  };
  draw(s);
  return s;
}

/** The hand after this one: dealer keeps the seat on a win or a drawn game. */
export function nextDeal(s: Deal): Deal {
  const r = s.result!;
  const keep = r.winner === null || r.winner === s.dealer;
  const dealer = keep ? s.dealer : seatAfter(s.dealer);
  if (s.flowers) return dealFilipino(dealer, s.scores);
  const round = !keep && dealer === 0 ? (s.round + 1) % 4 : s.round;
  return deal(dealer, round, s.scores);
}

function draw(s: Deal) {
  let tile = s.wall.pop();
  while (s.flowers && tile !== undefined && !isSuit(tile)) {
    s.flowers[s.turn].push(tile);
    tile = s.wall.pop();
  }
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

/** Everything `seat` may do right now. The host accepts nothing outside this list. */
export function legalActions(s: Deal, seat: number): Action[] {
  const hand = s.hands[seat];
  const out: Action[] = [];
  if (s.phase === 'discard' && s.turn === seat) {
    // A player who just claimed a chow or pung has drawn nothing: discard only.
    if (s.drawn !== null) {
      if (win(s, seat, null)) out.push({ type: 'hu' });
      if (s.wall.length) {
        for (const t of new Set(hand))
          if (countOf(hand, t) === 4 || s.melds[seat].some((m) => m.type === 'pung' && m.tile === t))
            out.push({ type: 'kong', tile: t });
      }
    }
    for (const t of new Set(hand)) out.push({ type: 'discard', tile: t });
  } else if (s.phase === 'claim' && s.last && s.last.seat !== seat && !s.claims[seat]) {
    const t = s.last.tile;
    if (win(s, seat, t)) out.push({ type: 'hu' });
    if (countOf(hand, t) === 3 && s.wall.length) out.push({ type: 'kong', tile: t });
    if (countOf(hand, t) >= 2) out.push({ type: 'pung' });
    if (seat === seatAfter(s.last.seat) && isSuit(t)) {
      for (let low = t - 2; low <= t; low++) {
        if (low < 0 || Math.floor(low / 9) !== Math.floor(t / 9) || rank(low) > 6) continue;
        if (run(low).every((x) => x === t || hand.includes(x))) out.push({ type: 'chow', tile: low });
      }
    }
    if (out.length) out.push({ type: 'pass' });
  }
  return out;
}

const same = (a: Action, b: Action) => a.type === b.type && (a as { tile?: Tile }).tile === (b as { tile?: Tile }).tile;

function finish(s: Deal, winner: number, from: number | null, tile: Tile | null) {
  const w = win(s, winner, tile)!;
  // Filipino: each of the other three pays the points.
  const delta = s.flowers ? SEATS.map((i) => (i === winner ? 3 * w.faan : -w.faan)) : payments(winner, from, w.faan);
  s.scores = s.scores.map((v, i) => v + delta[i]);
  if (tile !== null) {
    s.hands[winner] = sortTiles([...s.hands[winner], tile]);
    s.discards[from!].pop();
  }
  s.phase = 'over';
  s.result = { winner, from, ...w, hand: [...s.hands[winner]], delta };
}

/** Resolve a discard once every player who could claim it has answered. */
function resolve(s: Deal) {
  if (SEATS.some((i) => legalActions(s, i).length)) return;
  const { seat: from, tile } = s.last!;
  const order = [1, 2, 3].map((d) => seatAfter(from, d));
  const pick = (type: Action['type']) => order.find((i) => s.claims[i]?.type === type);
  const claims = s.claims;
  const hu = pick('hu');
  const set = pick('kong') ?? pick('pung');
  const chow = pick('chow');
  if (hu !== undefined) return finish(s, hu, from, tile);

  s.claims = [];
  s.last = null;
  const seat = set ?? chow;
  if (seat === undefined) {
    s.turn = seatAfter(from);
    return draw(s);
  }
  const claim = claims[seat]!;
  s.discards[from].pop();
  s.turn = seat;
  s.drawn = null;
  s.phase = 'discard';
  if (claim.type === 'chow') {
    for (const x of run(claim.tile)) if (x !== tile) remove(s.hands[seat], x);
    s.melds[seat].push({ type: 'chow', tile: claim.tile });
  } else if (claim.type === 'pung') {
    remove(s.hands[seat], tile, 2);
    s.melds[seat].push({ type: 'pung', tile });
  } else {
    remove(s.hands[seat], tile, 3);
    s.melds[seat].push({ type: 'kong', tile });
    draw(s);
  }
}

/** Apply one action in place. Returns false (state untouched) if it is not legal. */
export function apply(s: Deal, seat: number, a: Action): boolean {
  const legal = legalActions(s, seat).find((x) => same(x, a));
  if (!legal) return false;
  if (s.phase === 'claim') {
    s.claims[seat] = legal;
    resolve(s);
  } else if (legal.type === 'hu') {
    finish(s, seat, null, null);
  } else if (legal.type === 'kong') {
    const pung = s.melds[seat].find((m) => m.type === 'pung' && m.tile === legal.tile);
    if (pung) {
      pung.type = 'kong';
      remove(s.hands[seat], legal.tile);
    } else {
      remove(s.hands[seat], legal.tile, 4);
      s.melds[seat].push({ type: 'kong', tile: legal.tile, concealed: true });
    }
    draw(s);
  } else if (legal.type === 'discard') {
    remove(s.hands[seat], legal.tile);
    s.discards[seat].push(legal.tile);
    s.drawn = null;
    s.last = { seat, tile: legal.tile };
    s.claims = [];
    s.phase = 'claim';
    resolve(s);
  }
  return true;
}

/** What one seat is allowed to see. Opponents' hands stay on the host. */
export function viewFor(s: Deal, seat: number, actions = legalActions(s, seat)) {
  const r = s.result;
  return {
    hand: s.hands[seat],
    handSizes: s.hands.map((h) => h.length),
    melds: s.melds.map((ms, i) =>
      // Concealed kongs stay face down for opponents until the hand ends.
      ms.map((m) => (m.concealed && i !== seat && s.phase !== 'over' ? { ...m, tile: -1 } : m)),
    ),
    discards: s.discards,
    scores: s.scores,
    dealer: s.dealer,
    round: s.round,
    turn: s.turn,
    phase: s.phase,
    wallLeft: s.wall.length,
    drawn: s.turn === seat ? s.drawn : null,
    last: s.last,
    actions,
    result: r,
    flowers: s.flowers,
    // The Charleston step is public. What others chose to pass is not.
    american: s.american && { step: s.american.step },
  };
}
export type SeatView = ReturnType<typeof viewFor>;
