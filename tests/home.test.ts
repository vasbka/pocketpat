/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame } from '../src/game/engine';
import { buy, canPlace, essentialsDone, moveItem, setupHome, storeItem, placeStored } from '../src/game/home';
import { DEFAULT_STYLE } from '../src/room/styles';

const fresh = () => setupHome(newGame({ name: 'Bruno', species: 'dog', photoUri: null, traits: ['playful'] }, 0), DEFAULT_STYLE);

test('a new room starts empty with coins for the essentials', () => {
  const s = fresh();
  assert.equal(s.home!.items.length, 0);
  assert.ok(s.coins >= 85);
});

test('the rest of the shop opens only after a bed, a bowl and a toilet', () => {
  let s = fresh();
  const sofa = buy(s, 'sofa');
  assert.equal(sofa.ok, false);
  assert.equal(!sofa.ok && sofa.reason, 'essentials');
  for (const id of ['pet_bed', 'food_bowl_full', 'potty_pad']) {
    const r = buy(s, id);
    assert.ok(r.ok, id);
    if (r.ok) {
      s = r.state;
      assert.ok(r.placed, `${id} placed`);
    }
  }
  assert.ok(essentialsDone(s.home));
  assert.equal(s.home!.items.length, 3);
  const lamp = buy(s, 'floor_lamp');
  assert.ok(lamp.ok);
});

test('furniture cannot overlap or leave the room', () => {
  let s = fresh();
  const r1 = buy(s, 'pet_bed');
  assert.ok(r1.ok);
  if (!r1.ok) return;
  s = r1.state;
  const r2 = buy(s, 'food_bowl_full');
  assert.ok(r2.ok);
  if (!r2.ok) return;
  s = r2.state;
  const bed = s.home!.items[0];
  const bowl = s.home!.items[1];
  assert.equal(moveItem(s, bowl.uid, { u: bed.u, v: bed.v }), null, 'onto the bed');
  assert.equal(moveItem(s, bowl.uid, { u: -1, v: 1 }), null, 'through the wall');
  assert.ok(moveItem(s, bowl.uid, { u: 4, v: 4 }), 'free floor');
  assert.ok(!canPlace(s.home!, { uid: 'x', id: 'wall_clock', u: 0, v: 0, wall: 'left', s: s.home!.windowAt, h: 1.5 }), 'over the window');
});

test('items can be put away and placed again', () => {
  const r = buy(fresh(), 'pet_bed');
  assert.ok(r.ok);
  if (!r.ok) return;
  let s = storeItem(r.state, r.state.home!.items[0].uid);
  assert.equal(s.home!.items.length, 0);
  assert.deepEqual(s.home!.stored, ['pet_bed']);
  s = placeStored(s, 'pet_bed')!;
  assert.equal(s.home!.items.length, 1);
  assert.ok(essentialsDone(s.home) === false);
});

test('buying costs coins and is refused without enough', () => {
  const s = { ...fresh(), coins: 10 };
  const r = buy(s, 'pet_bed');
  assert.equal(!r.ok && r.reason, 'coins');
});
