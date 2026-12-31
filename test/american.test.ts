import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as american from '../src/domain/american.ts';
import { readCard, winning } from '../src/domain/card.ts';
import { HOUSE_CARD } from '../src/domain/houseCard.ts';
import { MELD_SIZE } from '../src/domain/scoring.ts';
import { SEATS } from '../src/domain/seats.ts';
import { FLOWER as F, JOKER as J } from '../src/domain/tiles.ts';

const card = { name: 'House', text: HOUSE_CARD };

test('every line of our card reads, and bad lines say why', () => {
  const { hands, errors } = readCard(HOUSE_CARD);
  assert.deepEqual(errors, []);
  assert.equal(hands.length, 22);
  assert.deepEqual(readCard('FF 111 =25\n111a 111b\nxx 1111a').errors, [
    { line: 1, reason: 'suit' },
    { line: 2, reason: 'count' },
    { line: 3, reason: 'group' },
  ]);
});

test('jokers fill large groups only; exposed sets must have a place', () => {
  const { hands } = readCard('~ FF 1111a 2222a 3333a =25');
  const run = [F, F, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5]; // 4-5-6 characters
  assert.ok(winning(hands, run, []));
  assert.ok(winning(hands, [F, F, 3, 3, J, J, 4, 4, 4, 4, 5, 5, 5, 5], []));
  assert.equal(winning(hands, [J, F, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5], []), null); // a pair takes no joker
  assert.ok(winning(hands, run.slice(0, 10), [{ tile: 5, size: 4 }]));
  assert.equal(winning(hands, run.slice(0, 11), [{ tile: 5, size: 3 }]), null);
  const closed = readCard('FF 111a 999a 111b 999b =35 C').hands;
  assert.equal(winning(closed, [F, F, 0, 0, 0, 8, 8, 8, 9, 9, 9], [{ tile: 17, size: 3 }]), null);
});

test('bots pass, claim, win and pay by the rules', () => {
  let wins = 0;
  for (let hand = 0; hand < 30; hand++) {
    const s = american.deal(card);
    for (let step = 0; s.phase !== 'over'; step++) {
      assert.ok(step < 800, 'the hand must end');
      const seat = SEATS.find((i) => american.legalActions(s, i).length)!;
      assert.ok(american.apply(s, seat, american.botAction(s, seat)!), 'the bot plays legal moves');
      const tiles =
        s.wall.length +
        [...s.hands, ...s.discards].flat().length +
        s.melds.flat().reduce((n, m) => n + MELD_SIZE[m.type], 0);
      assert.equal(tiles, 152);
    }
    const r = s.result!;
    if (r.winner !== null) {
      wins++;
      assert.equal(r.delta.reduce((a, b) => a + b), 0);
      assert.ok(r.line && r.delta[r.winner] >= r.faan * 4);
    }
  }
  assert.ok(wins >= 3, `bots won only ${wins} of 30 hands`);
});

test('the Charleston refuses jokers and tiles not held, and either player may stop the second', () => {
  const s = american.deal(card, 0, undefined);
  s.hands[0][0] = J;
  const bad = [[J, s.hands[0][1], s.hands[0][2]], [99, 99, 99], s.hands[0].slice(1, 3)];
  for (const tiles of bad) assert.equal(american.apply(s, 0, { type: 'pass3', tiles }), false);
  const given = s.hands[0].slice(1, 4);
  const before = SEATS.map((i) => s.hands[i].length);
  assert.ok(american.apply(s, 0, { type: 'pass3', tiles: given }));
  for (const i of [1, 2, 3]) american.apply(s, i, american.botAction(s, i)!);
  assert.deepEqual(SEATS.map((i) => s.hands[i].length), before);
  for (const t of given) assert.ok(s.hands[1].includes(t)); // the first pass goes to the right
  for (const _ of [1, 2]) for (const i of SEATS) american.apply(s, i, american.botAction(s, i)!);
  assert.equal(s.phase, 'pass');
  american.apply(s, 2, { type: 'stop' });
  for (const i of [0, 1, 3]) american.apply(s, i, american.botAction(s, i)!);
  assert.equal(s.phase, 'discard');
  assert.equal(s.turn, s.dealer);
});
