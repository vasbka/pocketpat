/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeTraits } from '../src/game/engine';
import { depthScale, PetBrain, PLACES } from '../src/pet/brain';

const run = (b: PetBrain, seconds: number, onFrame?: (pose: string, kind: string) => void) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    const f = b.update(1 / 30);
    onFrame?.(f.pose, b.activity);
  }
};

test('feeding walks the pet to the bowl and plays the eating pose', () => {
  const b = new PetBrain(makeTraits(['foodie'], () => 0.5), { rand: () => 0.5 });
  b.command('feed');
  const poses = new Set<string>();
  run(b, 8, (p) => poses.add(p));
  assert.ok(poses.has('side'), 'walked');
  assert.ok(poses.has('eat'), 'ate');
  assert.ok(Math.abs(b.x - PLACES.bowl[0]) < 1 && Math.abs(b.y - PLACES.bowl[1]) < 1);
});

test('sleep goes to bed and stays asleep until woken', () => {
  const b = new PetBrain(makeTraits(['lazy'], () => 0.5), { rand: () => 0.3 });
  b.command('sleep');
  run(b, 12);
  assert.equal(b.activity, 'sleep');
  b.command('feed'); // ignored while asleep
  run(b, 1);
  assert.equal(b.activity, 'sleep');
  b.command('wake');
  run(b, 0.2);
  assert.notEqual(b.activity, 'sleep');
});

test('stroking makes the pet face you with happy eyes', () => {
  const b = new PetBrain(makeTraits(['affectionate'], () => 0.5));
  b.setStroking(true);
  const f = b.update(1 / 30);
  assert.equal(f.pose, 'front');
  assert.ok(f.happy);
  b.setStroking(false);
  run(b, 2.5);
  assert.notEqual(b.activity, 'petted');
});

test('idle life keeps going and stays on the floor', () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const b = new PetBrain(makeTraits(['playful', 'curious'], rand), { rand });
  const kinds = new Set<string>();
  run(b, 120, (_, k) => kinds.add(k));
  assert.ok(kinds.size >= 4, `only ${[...kinds].join(',')}`);
  assert.ok(b.y >= 318 && b.y <= 505);
});

test('the pet looks smaller at the back of the room', () => {
  assert.ok(depthScale(320) < depthScale(500));
});
