/**
 * The pet's room as game state: designing it, buying furniture, and where
 * things stand. Pure functions over GameState, like engine.ts.
 */
import { catalogItem, ESSENTIALS, STARTING_COINS, type CatalogItem, type Essential } from '../room/catalog';
import { insideRoom, overlaps, rectAt, ROOM, screenStep, type Rect, type Wall } from '../room/space';
import type { RoomStyle, WindowId } from '../room/styles';
import { addLog } from './engine';
import type { GameState, HomeState, PlacedItem } from './types';

/** How much of the left wall each window takes, metres, and its sill and top heights. */
export const WINDOW_SHAPE: Record<WindowId, { w: number; sill: number; top: number }> = {
  classic: { w: 1.3, sill: 0.85, top: 2.15 },
  arched: { w: 1.15, sill: 0.8, top: 2.3 },
  round: { w: 0.95, sill: 1.15, top: 2.1 },
  tall: { w: 1.2, sill: 0.08, top: 2.3 },
  shutters: { w: 1.15, sill: 0.9, top: 2.05 },
};

export function setupHome(state: GameState, style: RoomStyle): GameState {
  if (state.home) return { ...state, home: { ...state.home, style } };
  const home: HomeState = { style, items: [], stored: [], windowAt: 2.0, nextUid: 1 };
  // Older saves start their new room with enough coins for the essentials.
  return addLog({ ...state, home, coins: Math.max(state.coins, STARTING_COINS) }, `You set up a cosy room for ${state.pet.name}.`);
}

export function footprint(p: PlacedItem, item = catalogItem(p.id)): Rect | null {
  if (!item?.fp || item.slot === 'wall') return null;
  return rectAt(p.u, p.v, item.fp[0], item.fp[1]);
}

/** Wall items' span along their wall. */
function wallSpan(p: PlacedItem, item: CatalogItem) {
  return { wall: p.wall!, s0: p.s! - item.size / 2, s1: p.s! + item.size / 2, h0: p.h! - item.size / 2, h1: p.h! + item.size / 2 };
}

/** Can this item stand here? `ignore` is the uid of the item being moved. */
export function canPlace(home: HomeState, p: PlacedItem, ignore?: string): boolean {
  const item = catalogItem(p.id);
  if (!item) return false;
  if (item.slot === 'wall') {
    if (!p.wall || p.s == null || p.h == null) return false;
    const len = p.wall === 'left' ? ROOM.A : ROOM.B;
    const me = wallSpan(p, item);
    if (me.s0 < 0.1 || me.s1 > len - 0.1 || me.h0 < 0.25 || me.h1 > ROOM.H - 0.05) return false;
    if (p.wall === 'left') {
      const win = WINDOW_SHAPE[home.style.window];
      const w0 = home.windowAt - win.w / 2 - 0.25;
      const w1 = home.windowAt + win.w / 2 + 0.25;
      if (me.s0 < w1 && w0 < me.s1 && me.h1 > win.sill - 0.1) return false;
    }
    return home.items.every((o) => {
      if (o.uid === ignore || !o.wall) return true;
      const oi = catalogItem(o.id);
      if (!oi || o.wall !== p.wall) return true;
      const os = wallSpan(o, oi);
      return !(me.s0 < os.s1 + 0.05 && os.s0 < me.s1 + 0.05 && me.h0 < os.h1 && os.h0 < me.h1);
    });
  }
  const r = footprint(p, item);
  if (!r || !insideRoom(r)) return false;
  // Rugs may lie under anything; furniture may not overlap other furniture.
  if (item.slot === 'rug') return true;
  return home.items.every((o) => {
    if (o.uid === ignore) return true;
    const oi = catalogItem(o.id);
    if (!oi || oi.slot !== 'floor') return true;
    const or = footprint(o, oi);
    return !or || !overlaps(r, or, 0.04);
  });
}

/** Finds a free spot for a new item, close to where that kind of item likes to be. */
export function autoPlace(home: HomeState, id: string, uid: string): PlacedItem | null {
  const item = catalogItem(id);
  if (!item) return null;
  const cands: PlacedItem[] = [];
  if (item.slot === 'wall') {
    for (const wall of ['right', 'left'] as Wall[]) {
      const len = wall === 'left' ? ROOM.A : ROOM.B;
      for (let s = 0.5; s < len - 0.4; s += 0.1) cands.push({ uid, id, u: 0, v: 0, wall, s: round(s), h: item.mount ?? 1.6 });
    }
    const want = 1.4;
    cands.sort((a, b) => Math.abs(a.s! - want) + (a.wall === 'left' ? 0.6 : 0) - (Math.abs(b.s! - want) + (b.wall === 'left' ? 0.6 : 0)));
  } else {
    const [pu, pv] = item.prefer ?? [ROOM.A * 0.55, ROOM.B * 0.55];
    for (let u = 0.2; u < ROOM.A; u += 0.1) for (let v = 0.2; v < ROOM.B; v += 0.1) cands.push({ uid, id, u: round(u), v: round(v) });
    cands.sort((a, b) => Math.hypot(a.u - pu, a.v - pv) - Math.hypot(b.u - pu, b.v - pv));
  }
  return cands.find((c) => canPlace(home, c)) ?? null;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Which essentials the player owns (in the room or stored). */
export function essentialsOwned(home: HomeState | undefined): Set<Essential> {
  const have = new Set<Essential>();
  if (!home) return have;
  for (const id of [...home.items.map((i) => i.id), ...home.stored]) {
    const e = catalogItem(id)?.essential;
    if (e) have.add(e);
  }
  return have;
}

export const essentialsDone = (home: HomeState | undefined) => essentialsOwned(home).size === ESSENTIALS.length;

export type BuyResult = { ok: true; state: GameState; placed: PlacedItem | null } | { ok: false; reason: 'coins' | 'essentials' | 'unknown' };

export function buy(state: GameState, id: string): BuyResult {
  const item = catalogItem(id);
  const home = state.home;
  if (!item || !home) return { ok: false, reason: 'unknown' };
  if (item.section !== 'essentials' && !essentialsDone(home)) return { ok: false, reason: 'essentials' };
  if (state.coins < item.price) return { ok: false, reason: 'coins' };
  const uid = `i${home.nextUid}`;
  const placed = autoPlace(home, id, uid);
  const nextHome: HomeState = {
    ...home,
    nextUid: home.nextUid + 1,
    items: placed ? [...home.items, placed] : home.items,
    stored: placed ? home.stored : [...home.stored, id],
  };
  let next: GameState = { ...state, coins: state.coins - item.price, home: nextHome };
  next = addLog(next, `You bought a ${item.name.toLowerCase()} for ${state.pet.name}.`);
  if (item.essential && essentialsDone(nextHome) && !essentialsDone(home)) {
    next = addLog({ ...next, coins: next.coins + 30 }, `${state.pet.name} has a bed, a bowl and a toilet. The whole shop is open now! (+30 coins)`);
  }
  return { ok: true, state: next, placed };
}

/** Moves a placed item, if it fits there. */
export function moveItem(state: GameState, uid: string, to: Partial<PlacedItem>): GameState | null {
  const home = state.home;
  const cur = home?.items.find((i) => i.uid === uid);
  if (!home || !cur) return null;
  const moved = { ...cur, ...to, uid, id: cur.id };
  if (!canPlace(home, moved, uid)) return null;
  return { ...state, home: { ...home, items: home.items.map((i) => (i.uid === uid ? moved : i)) } };
}

export function moveWindow(state: GameState, s: number): GameState | null {
  const home = state.home;
  if (!home) return null;
  const w = WINDOW_SHAPE[home.style.window].w;
  const at = round(Math.max(w / 2 + 0.25, Math.min(ROOM.A - w / 2 - 0.25, s)));
  const trial = { ...home, windowAt: at };
  if (!home.items.every((i) => !i.wall || canPlace(trial, i, i.uid))) return null;
  return { ...state, home: trial };
}

/** Takes an item out of the room into storage. */
export function storeItem(state: GameState, uid: string): GameState {
  const home = state.home;
  const cur = home?.items.find((i) => i.uid === uid);
  if (!home || !cur) return state;
  return { ...state, home: { ...home, items: home.items.filter((i) => i.uid !== uid), stored: [...home.stored, cur.id] } };
}

/** Puts a stored item back into the room. */
export function placeStored(state: GameState, id: string): GameState | null {
  const home = state.home;
  if (!home) return null;
  const k = home.stored.indexOf(id);
  if (k < 0) return null;
  const placed = autoPlace(home, id, `i${home.nextUid}`);
  if (!placed) return null;
  const stored = [...home.stored];
  stored.splice(k, 1);
  return { ...state, home: { ...home, items: [...home.items, placed], stored, nextUid: home.nextUid + 1 } };
}

export interface PetSpots {
  bed?: [number, number];
  /** The bed is a soft cushion the pet sinks into. */
  bedSoft?: boolean;
  bowl?: [number, number];
  toilet?: [number, number];
  window: [number, number];
  toys?: [number, number];
  /** Somewhere to hide: behind the biggest piece of furniture, or the back corner. */
  hide: [number, number];
}

/** Where the pet goes to use each thing in the room. */
export function petSpots(home: HomeState | undefined): PetSpots {
  const spots: PetSpots = { window: [home?.windowAt ?? 2, 0.55], hide: [0.45, 0.45] };
  if (!home) return spots;
  for (const p of home.items) {
    const item = catalogItem(p.id);
    if (!item) continue;
    if (item.essential === 'bed' && !spots.bed) {
      // Pets lie in the plush bed; in front of a dog house's door or a cat tree's base.
      spots.bed = item.id === 'pet_bed' ? [p.u, p.v] : [p.u + 0.55, p.v + 0.55];
      spots.bedSoft = item.id === 'pet_bed';
    }
    if (item.essential === 'bowl' && !spots.bowl) {
      // Stand just left of the bowl on screen, facing it.
      const st = screenStep(-1, 0.36);
      spots.bowl = [p.u + st.du, p.v + st.dv];
    }
    if (item.essential === 'toilet' && !spots.toilet) spots.toilet = [p.u, p.v];
    if (item.id === 'toy_basket' || item.id === 'toy_chest') spots.toys = [p.u + 0.45, p.v + 0.45];
  }
  return spots;
}
