import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botAction } from '../src/domain/bot.ts';
import { apply, deal, nextDeal, viewFor, type Deal } from '../src/domain/deal.ts';
import { scoreHand } from '../src/domain/scoring.ts';
import { shuffledWall } from '../src/domain/tiles.ts';

const ctx = { selfDraw: false, seatWind: 0, roundWind: 0 };
const tileCount = (s: Deal) =>
  s.wall.length +
  s.hands.flat().length +
  s.discards.flat().length +
  s.melds.flat().reduce((n, m) => n + (m.type === 'kong' ? 4 : 3), 0);

test('winning shapes', () => {
  assert.ok(scoreHand([0, 1, 2, 3, 4, 5, 9, 10, 11, 27, 27, 27, 31, 31], [], ctx));
  assert.ok(scoreHand([0, 0, 2, 2, 4, 4, 9, 9, 11, 11, 27, 27, 31, 31], [], ctx)?.yaku.some(([y]) => y === 'sevenPairs'));
  assert.equal(scoreHand([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 33], [], ctx)?.faan, 13);
  assert.equal(scoreHand([0, 1, 2, 3, 4, 5, 9, 10, 11, 27, 27, 28, 31, 31], [], ctx), null);
  // 8-9-1 across suits is not a run
  assert.equal(scoreHand([7, 8, 9, 0, 0, 0, 1, 1, 1, 2, 2, 2, 31, 31], [], ctx), null);
  // full flush + all pungs + concealed
  assert.equal(scoreHand([0, 0, 0, 2, 2, 2, 4, 4, 4, 6, 6, 6, 8, 8], [], ctx)?.faan, 11);
});

test('hu on a discard beats pung, and pays out from the discarder', () => {
  const s = deal(0, 0, [0, 0, 0, 0]);
  s.hands[0] = [31, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4];
  s.hands[1] = [31, 31, 9, 9, 9, 11, 11, 11, 13, 13, 13, 15, 15]; // could pung
  s.hands[2] = [0, 1, 2, 3, 4, 5, 9, 10, 11, 27, 27, 27, 31]; // waits on 31
  s.hands[3] = [5, 7, 12, 14, 16, 18, 20, 22, 24, 26, 28, 29, 30];
  assert.ok(apply(s, 0, { type: 'discard', tile: 31 }));
  assert.equal(s.phase, 'claim');
  assert.ok(apply(s, 1, { type: 'pung' }));
  assert.ok(apply(s, 2, { type: 'hu' }));
  assert.ok(s.result && s.result.winner === 2 && s.result.from === 0);
  assert.equal(s.scores[0], -s.scores[2]);
});

test('illegal actions are rejected and views hide other hands', () => {
  const s = deal();
  assert.equal(apply(s, 1, { type: 'discard', tile: s.hands[1][0] }), false);
  assert.equal(apply(s, 0, { type: 'pung' }), false);
  const v = viewFor(s, 1);
  assert.deepEqual(v.hand, s.hands[1]);
  assert.equal(v.drawn, null);
  assert.ok(!('wall' in v) && !('hands' in v));
});

test('bots play whole games to the end without losing tiles', () => {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let wins = 0;
  for (let game = 0; game < 200; game++) {
    let s = deal(game % 4, 0, [0, 0, 0, 0], shuffledWall(random));
    for (let steps = 0; s.phase !== 'over'; steps++) {
      assert.ok(steps < 1000, 'game must end');
      let moved = false;
      for (let seat = 0; seat < 4; seat++) {
        const a = botAction(s, seat);
        if (a) moved = apply(s, seat, a) || moved;
      }
      assert.ok(moved, 'some bot must be able to move');
      // a winning tile taken from a discard moves into the hand
      assert.equal(tileCount(s), 136);
    }
    if (s.result!.winner !== null) wins++;
    assert.equal(s.scores.reduce((a, b) => a + b), 0);
    assert.equal(nextDeal(s).phase, 'discard');
  }
  assert.ok(wins > 50, `bots should win often, got ${wins}/200`);
});
