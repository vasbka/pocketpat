/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeTraits } from '../src/game/engine';
import { petSpots } from '../src/game/home';
import type { HomeState } from '../src/game/types';
import { PetBrain } from '../src/pet/brain';
import { FloorNav, rectAt, scaleAt } from '../src/room/space';

const home: HomeState = {
  style: { wall: 'cream', pattern: 'dots', floor: 'honey', window: 'classic' },
  windowAt: 2,
  nextUid: 4,
  stored: [],
  items: [
    { uid: 'i1', id: 'pet_bed', u: 1.2, v: 0.9 },
    { uid: 'i2', id: 'food_bowl_full', u: 3.4, v: 1.0 },
    { uid: 'i3', id: 'litter_box', u: 0.6, v: 3.6 },
  ],
};
const spots = petSpots(home);

const run = (b: PetBrain, seconds: number, onFrame?: (pose: string, kind: string) => void) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    const f = b.update(1 / 30);
    onFrame?.(f.pose, b.activity);
  }
};

test('feeding walks the pet to the bowl and plays the eating pose', () => {
  const b = new PetBrain(makeTraits(['foodie'], () => 0.5), { rand: () => 0.5, spots });
  b.command('feed');
  const poses = new Set<string>();
  run(b, 8, (p) => poses.add(p));
  assert.ok(poses.has('side'), 'walked');
  assert.ok(poses.has('eat'), 'ate');
  assert.ok(Math.hypot(b.u - spots.bowl![0], b.v - spots.bowl![1]) < 0.01);
});

test('sleep goes to bed and stays asleep until woken', () => {
  const b = new PetBrain(makeTraits(['lazy'], () => 0.5), { rand: () => 0.3, spots });
  b.command('sleep');
  run(b, 12);
  assert.equal(b.activity, 'sleep');
  assert.ok(Math.hypot(b.u - 1.2, b.v - 0.9) < 0.01, 'in the bed');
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
  const b = new PetBrain(makeTraits(['playful', 'curious'], rand), { rand, spots });
  const kinds = new Set<string>();
  run(b, 120, (_, k) => kinds.add(k));
  assert.ok(kinds.size >= 4, `only ${[...kinds].join(',')}`);
  assert.ok(b.u > 0 && b.u < 5.4 && b.v > 0 && b.v < 5.4);
});

test('the pet walks around furniture, not through it', () => {
  const sofa = rectAt(2.7, 2.7, 1.0, 2.0);
  const nav = new FloorNav([sofa]);
  const b = new PetBrain(makeTraits(['playful'], () => 0.5), { rand: () => 0.5, spots: { ...spots, bowl: [2.7, 4.2] }, nav });
  b.u = 2.7;
  b.v = 1.2;
  b.command('feed');
  for (let t = 0; t < 10; t += 1 / 30) {
    b.update(1 / 30);
    const inside = b.u > sofa.u0 && b.u < sofa.u1 && b.v > sofa.v0 && b.v < sofa.v1;
    assert.ok(!inside, `walked into the sofa at ${b.u.toFixed(2)},${b.v.toFixed(2)}`);
  }
  assert.ok(Math.hypot(b.u - 2.7, b.v - 4.2) < 0.01, 'reached the bowl');
});

test('with no bowl the pet asks for one instead of walking off', () => {
  const b = new PetBrain(makeTraits(['foodie'], () => 0.5), { rand: () => 0.5 });
  b.command('feed');
  assert.equal(b.activity, 'refuse');
  assert.equal(b.speech, 'Where is my bowl?');
});

test('the pet looks smaller at the back of the room', () => {
  assert.ok(scaleAt(0.5, 0.5) < scaleAt(4.5, 4.5));
});
