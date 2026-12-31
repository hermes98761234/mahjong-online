import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventsBetween } from '../src/application/gameLog.ts';
import { apply, deal, legalActions, viewFor } from '../src/domain/deal.ts';
import { SEATS } from '../src/domain/seats.ts';

test('the log follows a whole hand, one line for each discard and claim', () => {
  for (let hand = 0; hand < 20; hand++) {
    const s = deal();
    const snap = () => structuredClone(viewFor(s, 1));
    let before = snap();
    assert.deepEqual(eventsBetween(null, before).map((e) => e.type), ['deal', 'turn']);
    let thrown = 0, claimed = 0, discards = 0, claims = 0;
    const events = [];
    while (s.phase !== 'over') {
      const seat = SEATS.find((i) => legalActions(s, i).length)!;
      const a = legalActions(s, seat)[0]; // hu, kong, pung, chow and discard come before pass
      const melds = () => s.melds.flat().map((m) => m.type).join();
      const [was, ponds] = [melds(), s.discards.flat().length];
      apply(s, seat, a);
      if (a.type === 'discard') thrown++;
      if (melds() !== was) claimed++;
      const now = snap();
      const got = eventsBetween(before, now);
      discards += got.filter((e) => e.type === 'discard').length;
      claims += got.filter((e) => e.type === 'chow' || e.type === 'pung' || e.type === 'kong').length;
      events.push(...got);
      before = now;
      assert.ok(s.discards.flat().length >= ponds - 1);
    }
    // A discard that wins at once never rests in a pond.
    assert.ok(discards === thrown || discards === thrown - 1, `${discards} logged of ${thrown}`);
    assert.equal(claims, claimed);
    assert.match(events.at(-1)!.type, /win|draw/);
  }
});
