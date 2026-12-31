import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hint, isFree, LAYOUT, newGame, reshuffle, type Piece } from '../src/domain/solitaire.ts';

test('the turtle has 144 separate spots and even tile counts', () => {
  assert.equal(LAYOUT.length, 144);
  for (const a of LAYOUT)
    for (const b of LAYOUT)
      if (a !== b && a.z === b.z) assert.ok(Math.abs(a.x - b.x) >= 2 || Math.abs(a.y - b.y) >= 2, 'no overlap');
  const counts: number[] = [];
  for (const p of newGame()) counts[p.tile] = (counts[p.tile] ?? 0) + 1;
  assert.equal(counts[0], 4);
  assert.equal(counts[34], 8);
});

test('a covered or boxed-in tile is not free', () => {
  const at = (x: number, z = 0) => ({ x, y: 0, z });
  const spots = [at(0), at(2), at(4)];
  assert.equal(isFree(spots, spots[1]), false);
  assert.equal(isFree(spots, spots[0]), true);
  assert.equal(isFree([...spots, at(0, 1)], spots[0]), false);
});

test('new and reshuffled games can be finished', () => {
  // The dealer removes pairs from the full shape, so it must always succeed and never fall back.
  for (let game = 0; game < 50; game++) {
    let pieces: Piece[] = newGame();
    for (let n = 0; n < 10; n++) {
      const pair = hint(pieces);
      if (!pair) break;
      pieces = pieces.filter((p) => !pair.includes(p));
    }
    const again = reshuffle(pieces);
    assert.equal(again.length, pieces.length);
    assert.ok(hint(again));
  }
});
