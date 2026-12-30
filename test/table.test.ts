import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { hostSession } from '../src/application/host.ts';
import type { Link, ToGuest } from '../src/application/protocol.ts';
import * as tables from '../src/domain/table.ts';

test('seats are held for returning players once a deal has started', () => {
  const t = tables.openTable('Host', 'h');
  assert.equal(tables.join(t, 'Ann', 'a'), 1);
  tables.leave(t, 1);
  assert.equal(t.seats[1], null); // freed before the game
  tables.join(t, 'Ann', 'a');
  assert.ok(tables.startDeal(t));
  assert.equal(tables.startDeal(t), false); // not while a deal is running
  tables.leave(t, 1);
  assert.deepEqual(tables.players(t)[1], { name: 'Ann', human: false, audio: false, video: false });
  assert.equal(tables.join(t, 'Bo', 'b'), 2); // empty seats before abandoned ones
  assert.equal(tables.join(t, 'Ann', 'a'), 1);
  assert.equal(tables.join(t, 'Cy', 'c'), 3);
  assert.equal(tables.join(t, 'Dee', 'd'), 'full');
});

test('a password guards new players but not returning ones', () => {
  const t = tables.openTable('Host', 'h', 'sesame');
  assert.equal(tables.join(t, 'Ann', 'a', 'wrong'), 'password');
  assert.equal(tables.join(t, 'Ann', 'a', 'sesame'), 1);
  assert.equal(tables.join(t, 'Ann', 'a'), 1);
  assert.deepEqual(tables.summary(t), { host: 'Host', humans: 2, locked: true, started: false });
});

test('quick match deals after a countdown once two people sit', (ctx) => {
  ctx.mock.timers.enable({ apis: ['setTimeout'] });
  const host = hostSession({ name: 'Host', token: 'h', peerId: 'p', autoStart: true }, () => {});
  host.sync();
  ctx.mock.timers.tick(60_000);
  assert.equal(host.inProgress(), false); // alone: keep waiting
  host.received({ peerId: 'g', send() {} }, { type: 'hello', name: 'Ann', token: 'a' });
  ctx.mock.timers.tick(15_000);
  assert.equal(host.inProgress(), true);
  host.close();
});

test('host session ignores junk and never leaks other hands', (ctx) => {
  ctx.mock.timers.enable({ apis: ['setTimeout'] });
  const inbox: ToGuest[] = [];
  const link: Link = { peerId: 'g', send: (m) => inbox.push(m as ToGuest) };
  const host = hostSession({ name: 'Host', token: 'h', peerId: 'peer-h' }, () => {});
  for (const junk of [null, 1, {}, { type: 'action', action: { type: 'hu' } }]) host.received(link, junk);
  assert.equal(inbox.length, 0);
  host.received(link, { type: 'hello', name: 'x'.repeat(99), token: 'g' });
  host.start();
  const last = inbox.at(-1)!;
  assert.ok(last.type === 'sync' && last.view);
  assert.equal(last.players[1].name!.length, 16);
  assert.equal(last.view.hand.length, last.view.handSizes[1]);
  const before = inbox.length;
  host.received(link, { type: 'action', action: { type: 'discard', tile: last.view.hand[0] } }); // not their turn
  host.received(link, { type: 'action' });
  assert.equal(inbox.length, before);
  host.close();
});

test('domain depends on nothing outside itself', () => {
  for (const file of readdirSync('src/domain')) {
    for (const [, from] of readFileSync(`src/domain/${file}`, 'utf8').matchAll(/from '([^']+)'/g))
      assert.ok(from.startsWith('./'), `${file} imports ${from}`);
  }
});
