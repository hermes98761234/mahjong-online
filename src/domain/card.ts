// The American card: winning hands written as text, and the matching of tiles against them.
import { countOf, FLOWER, JOKER, type Tile } from './tiles.ts';

/** `n` copies of one tile. Singles and pairs take no joker. */
export type Group = { tile: Tile; n: number };
export type CardHand = {
  text: string;
  section: string;
  points: number;
  concealed: boolean;
  /** Every concrete reading: each way to give out suits and, after `~`, each run of numbers. */
  variants: Group[][];
};
export type CardError = { line: number; reason: 'group' | 'suit' | 'count' };
export type Exposure = { tile: Tile; size: number };

// Characters, dots, bamboo, and the dragon that goes with each.
const DRAGON_OF = [31, 33, 32];
const HONORS: Record<string, Tile> = { E: 27, S: 28, W: 29, N: 30, R: 31, G: 32, '0': 33, F: FLOWER };
const SUIT_ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

type Written = { symbol: string; n: number; suit: number | null };

function readGroup(word: string): Written | CardError['reason'] {
  const m = /^(.)\1{0,4}([abc])?$/.exec(word);
  if (!m || !/[1-9DF0ESWNRG]/.test(m[1])) return 'group';
  const suited = /[1-9D]/.test(m[1]);
  if (suited !== !!m[2]) return 'suit';
  return { symbol: m[1], n: word.length - (m[2] ? 1 : 0), suit: m[2] ? 'abc'.indexOf(m[2]) : null };
}

function readings(groups: Written[], anyRun: boolean): Group[][] {
  const digits = groups.filter((g) => g.symbol >= '1' && g.symbol <= '9').map((g) => Number(g.symbol));
  const shifts =
    anyRun && digits.length
      ? Array.from({ length: 9 - Math.max(...digits) + Math.min(...digits) }, (_, i) => i + 1 - Math.min(...digits))
      : [0];
  const found = new Map<string, Group[]>();
  for (const order of SUIT_ORDERS)
    for (const shift of shifts) {
      const hand = groups.map(({ symbol, n, suit }) => ({
        n,
        tile:
          suit === null ? HONORS[symbol] : symbol === 'D' ? DRAGON_OF[order[suit]] : order[suit] * 9 + Number(symbol) + shift - 1,
      }));
      found.set(hand.map((g) => `${g.tile}x${g.n}`).sort().join(), hand);
    }
  return [...found.values()];
}

/**
 * One hand per line: `~ FF 1111a 2222a 3333a =25 C`. `#` starts a section.
 * Digits and D take a suit letter (a, b, c are three different suits). `~` lets the numbers move up together.
 */
export function readCard(text: string): { hands: CardHand[]; errors: CardError[] } {
  const hands: CardHand[] = [];
  const errors: CardError[] = [];
  let section = '';
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    if (line.startsWith('#')) return void (section = line.slice(1).trim());
    const words = line.split(/\s+/);
    const anyRun = words[0] === '~';
    if (anyRun) words.shift();
    let points = 25;
    let concealed = false;
    const groups: Written[] = [];
    for (const word of words) {
      if (word === 'C') concealed = true;
      else if (/^=\d{1,3}$/.test(word)) points = Number(word.slice(1));
      else {
        const g = readGroup(word);
        if (typeof g === 'string') return void errors.push({ line: i + 1, reason: g });
        groups.push(g);
      }
    }
    if (groups.reduce((sum, g) => sum + g.n, 0) !== 14) return void errors.push({ line: i + 1, reason: 'count' });
    hands.push({ text: line, section, points, concealed, variants: readings(groups, anyRun) });
  });
  return { hands, errors };
}

/** The groups still to be made in the hand, or null if an exposed set has no place in it. */
function without(variant: Group[], exposed: Exposure[]): Group[] | null {
  const left = [...variant];
  for (const e of exposed) {
    const at = left.findIndex((g) => g.tile === e.tile && g.n === e.size);
    if (at < 0) return null;
    left.splice(at, 1);
  }
  return left;
}

/** Can a player with these exposed sets still finish some hand? */
export const fits = (hands: CardHand[], exposed: Exposure[]) =>
  hands.some((h) => (!exposed.length || !h.concealed) && h.variants.some((v) => without(v, exposed)));

/** How many tiles of `hand` (no exposed sets) this reading can use, and how many of each natural tile. */
export function use(card: CardHand, variant: Group[], hand: Tile[], exposed: Exposure[]) {
  const left = exposed.length && card.concealed ? null : without(variant, exposed);
  if (!left) return null;
  const need = new Map<Tile, { small: number; large: number }>();
  for (const g of left) {
    const at = need.get(g.tile) ?? { small: 0, large: 0 };
    at[g.n < 3 ? 'small' : 'large'] += g.n;
    need.set(g.tile, at);
  }
  const used = new Map<Tile, number>();
  let naturals = 0;
  let jokerRoom = 0;
  for (const [tile, { small, large }] of need) {
    const n = Math.min(countOf(hand, tile), small + large);
    used.set(tile, n);
    naturals += n;
    // Naturals go to singles and pairs first, so jokers have as much room as possible.
    jokerRoom += Math.min(large, small + large - n);
  }
  return { used, count: naturals + Math.min(countOf(hand, JOKER), jokerRoom) };
}

/** The most valuable hand on the card that these tiles complete exactly, or null. */
export function winning(hands: CardHand[], hand: Tile[], exposed: Exposure[]): CardHand | null {
  if (hand.length + exposed.reduce((s, e) => s + e.size, 0) < 14) return null;
  let best: CardHand | null = null;
  for (const card of hands) {
    if (best && card.points <= best.points) continue;
    const exact = card.variants.some((v) => {
      const u = use(card, v, hand, exposed);
      return u && u.count === hand.length && u.count + exposed.reduce((s, e) => s + e.size, 0) === 14;
    });
    if (exact) best = card;
  }
  return best;
}
