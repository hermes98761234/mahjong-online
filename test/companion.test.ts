import { test } from 'node:test';
import assert from 'node:assert/strict';
import { companion } from '../src/application/companion.ts';
import type { Snapshot } from '../src/application/protocol.ts';

const player = (name: string | null, human: boolean) => ({ name, human, audio: false, video: false, peerId: null });
const players = [player('Ann', true), player(null, false), player(null, false), player(null, false)];
const snapshot = (view: unknown) => ({ seat: 0, players, view, seconds: 0 }) as Snapshot;
const line = (id: number, text: string, ai = false) => ({ id, seat: ai ? 1 : 0, name: ai ? null : 'Ann', ai, text });

test('the companion answers people, comments on the game, and never answers itself', async () => {
  const prompts: string[] = [];
  const said: [number | null, string][] = [];
  const bot = companion(
    { ask: async (p) => (prompts.push(p), '"Good luck!"\nignored'), destroy() {} },
    (seat, text) => said.push([seat, text]),
    (seat) => ['East Bot', 'Lotus Bot', 'Bamboo Bot', 'Jade Bot'][seat],
  );
  await bot.chat([line(1, 'before the AI joined')]);
  await bot.table(snapshot(null));
  assert.equal(said.length, 0);
  await bot.table(snapshot({ result: null }));
  assert.match(prompts[0], /game starts/);
  await bot.chat([line(1, 'before'), line(2, 'hello jade bot')]);
  assert.deepEqual(said.at(-1), [3, 'Good luck!']); // the bot that was named
  await bot.chat([line(1, 'before'), line(2, 'hello jade bot'), line(3, 'Good luck!', true)]);
  await bot.table(snapshot({ result: null }));
  assert.equal(said.length, 2);
  await bot.table(snapshot({ result: { winner: 0 } }));
  assert.match(prompts.at(-1)!, /Ann just won/);
});
