import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botAction } from '../src/domain/bot.ts';
import { apply, dealFilipino, legalActions, nextDeal, type Deal } from '../src/domain/deal.ts';
import { MELD_SIZE, scoreFilipino } from '../src/domain/scoring.ts';
import { SEATS } from '../src/domain/seats.ts';

const ctx = { selfDraw: false, flowers: 2 };

test('five sets and a pair, or seven pairs and a pung, win', () => {
  const straight = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 10, 11, 12, 20, 20];
  assert.deepEqual(scoreFilipino(straight, [], ctx)?.yaku, ['fWin', 'fStraight']);
  assert.equal(scoreFilipino(straight.slice(3), [], ctx), null); // a set short
  assert.ok(scoreFilipino(straight.slice(3), [{ type: 'chow', tile: 0 }], ctx));
  const pairs = [0, 0, 2, 2, 4, 4, 9, 9, 13, 13, 18, 18, 22, 22, 26, 26, 26];
  assert.deepEqual(scoreFilipino(pairs, [], ctx)?.yaku, ['fWin', 'fSevenPairs']);
});

test('bots finish hands: no honors in a hand, no tile lost', () => {
  let wins = 0;
  let s: Deal = dealFilipino();
  for (let hand = 0; hand < 30; hand++) {
    for (let step = 0; s.phase !== 'over'; step++) {
      assert.ok(step < 800);
      const seat = SEATS.find((i) => legalActions(s, i).length)!;
      assert.ok(apply(s, seat, botAction(s, seat)!));
      assert.ok([...s.hands.flat(), ...s.discards.flat()].every((t) => t < 27));
      const tiles =
        s.wall.length +
        [...s.hands, ...s.discards, ...s.flowers!].flat().length +
        s.melds.flat().reduce((n, m) => n + MELD_SIZE[m.type], 0);
      assert.equal(tiles, 144);
    }
    const r = s.result!;
    if (r.winner !== null) {
      wins++;
      assert.equal(r.delta.reduce((a, b) => a + b), 0);
      assert.equal(r.hand.length + s.melds[r.winner].length * 3, 17);
    }
    s = nextDeal(s);
    assert.ok(s.flowers, 'the next hand is Filipino too');
  }
  assert.ok(wins >= 3, `bots won only ${wins} of 30 hands`);
});
