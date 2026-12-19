/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, catchUp, HOUR, moodOf, newGame, resolveEvent, tick, xpForLevel } from '../src/game/engine';

const base = () => newGame({ name: 'Bruno', species: 'dog', photoUri: null, traits: ['playful', 'foodie'] }, 0);
const seq = (...vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

test('needs decay over time and never go below zero', () => {
  const { state } = tick(base(), 100 * HOUR, 0, () => 0.99);
  for (const v of Object.values(state.pet.needs)) assert.ok(v >= 0 && v <= 100);
  assert.ok(state.pet.needs.hunger === 0);
});

test('feeding raises hunger and gives xp', () => {
  const s = base();
  const r = act(s, 'feed', 0, () => 0.9);
  assert.ok(r.reaction.ok);
  assert.ok(r.state.pet.needs.hunger > s.pet.needs.hunger);
  assert.ok(r.state.pet.xp > 0);
});

test('a full pet refuses food', () => {
  const s = base();
  s.pet.needs.hunger = 99;
  assert.equal(act(s, 'feed', 0).reaction.ok, false);
});

test('leveling up carries xp over', () => {
  const s = base();
  s.pet.xp = xpForLevel(1) - 1;
  const r = act(s, 'play', 0, () => 0.9);
  assert.equal(r.state.pet.level, 2);
  assert.ok(r.leveledUp);
});

test('sleeping recharges energy and the pet wakes up on its own', () => {
  let s = base();
  s.pet.needs.energy = 30;
  s = act(s, 'sleep', 0, () => 0.9).state;
  assert.ok(s.pet.asleep);
  s = catchUp(s, 5 * HOUR, () => 0.5).state;
  assert.equal(s.pet.asleep, false);
});

test('pet never dies: long absences are covered by a caretaker', () => {
  const res = catchUp(base(), 7 * 24 * HOUR, () => 0.3);
  assert.ok(res.summary?.caretaker);
  for (const v of Object.values(res.state.pet.needs)) assert.ok(v >= 35, `need at ${v}`);
  assert.ok(res.summary!.happenings.length > 1);
  assert.ok(res.summary!.coinsFound > 0);
});

test('random events fire and resolve with rewards', () => {
  const s = base();
  s.nextEventIn = 0;
  const t = tick(s, 1000, 0, seq(0.5));
  assert.ok(t.event);
  const r = resolveEvent(t.state, 0, () => 0.5);
  assert.ok(r);
  assert.equal(r!.state.pendingEventId, null);
  assert.ok(r!.state.log[0].text.length > 0);
});

test('mood reflects the lowest need', () => {
  const s = base();
  s.pet.needs.hunger = 10;
  assert.equal(moodOf(s.pet), 'hungry');
});
