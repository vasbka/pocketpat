/**
 * The living room scene: the room drawn in true perspective (RoomShell), the
 * player's furniture standing on the floor plan, the animated 2.5D pet walking
 * around it, effects, and stroking to pet. The room is wider than the screen:
 * swipe to look around, and the camera follows the pet when it walks off.
 * One requestAnimationFrame loop drives the pet's brain and pushes the result
 * into Animated values.
 */
import { forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, PanResponder, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { idleThought } from '../../game/engine';
import { canPlace, footprint, petSpots, WINDOW_SHAPE } from '../../game/home';
import type { HomeState, Pet, PlacedItem } from '../../game/types';
import { PetBrain, type Command, type Effect } from '../../pet/brain';
import { makePuppetValues, Puppet } from '../../pet/Puppet';
import { useArt } from '../../pet/art';
import type { PoseName } from '../../pet/rig';
import { FURNITURE_PARTS, furnitureById } from '../../game/furniture';
import { catalogItem } from '../../room/catalog';
import { FloorNav, project, projectWall, ROOM, unprojectFloor, unprojectWall, type Rect, type Wall } from '../../room/space';
import { RoomShell } from './RoomShell';
import { vectorItem } from './VectorItem';
import { makeView, ppm, px, toPx, type RoomView } from './view';

/** Metres of pet per source pixel of the pet art: about 0.6 m from paws to the top of the head. */
const PET_M = 0.6 / 840;

export interface LivingRoomHandle {
  command: (c: Command) => void;
  popup: (text: string) => void;
}

interface Props {
  pet: Pet;
  home: HomeState;
  /** Arrange mode: drag furniture and the window around. */
  arrange?: boolean;
  onMove?: (uid: string, to: Partial<PlacedItem>) => void;
  onMoveWindow?: (s: number) => void;
  onStore?: (uid: string) => void;
  /** Called while the player strokes the pet, at most every 1.5 s. */
  onPet: () => void;
  /** Space the top HUD covers, so the camera keeps the pet below it. */
  topInset?: number;
}

interface Drawn {
  key: string;
  uid?: string;
  /** Distance from the camera, for sorting against the pet (bigger = further back). */
  z: number;
  x: number;
  y: number;
  w: number;
  h: number;
  node: (bowlFill: number) => ReactNode;
}

const snap = (n: number) => Math.round(n * 10) / 10;

/** Lays out one placed item as a picture in the room. */
function drawItem(p: PlacedItem, view: RoomView, out: Drawn[]) {
  const item = catalogItem(p.id);
  if (!item) return;
  if (item.slot === 'wall') return; // wall items are drawn separately
  if (item.vector) {
    const vi = vectorItem(item.vector, p.u, p.v, view);
    const z = item.slot === 'rug' ? 1e6 - 1 : project(p.u + 0.2, p.v + 0.2).z;
    out.push({ key: p.uid, uid: p.uid, z, ...vi.box, node: () => vi.element });
    return;
  }
  const art = furnitureById(p.id);
  if (!art) return;
  const k = ppm(view, p.u, p.v);
  const [X, Y] = toPx(view, p.u, p.v);
  if (item.slot === 'rug' && item.fp) {
    // The painted rug is stretched over its footprint as the camera sees it.
    const c = [toPx(view, p.u - item.fp[0] / 2, p.v - item.fp[1] / 2), toPx(view, p.u + item.fp[0] / 2, p.v - item.fp[1] / 2), toPx(view, p.u + item.fp[0] / 2, p.v + item.fp[1] / 2), toPx(view, p.u - item.fp[0] / 2, p.v + item.fp[1] / 2)];
    const x0 = Math.min(...c.map((q) => q[0]));
    const x1 = Math.max(...c.map((q) => q[0]));
    const y0 = Math.min(...c.map((q) => q[1]));
    const y1 = Math.max(...c.map((q) => q[1]));
    out.push({ key: p.uid, uid: p.uid, z: 1e6, x: x0, y: y0, w: x1 - x0, h: y1 - y0, node: () => <Image source={art.image} style={styles.fill} resizeMode="stretch" /> });
    return;
  }
  const w = item.size * k;
  const h = w / art.aspect;
  const box = { x: X - w / 2, y: Y - h * (item.anchorY ?? 0.92), w, h };
  const fp = item.fp ?? [0.4, 0.4];
  if (p.id === 'pet_bed') {
    // The bed is split so the pet can lie inside it: the back, then the front rim over the pet.
    out.push({ key: p.uid, uid: p.uid, z: project(p.u, p.v).z + 0.3, ...box, node: () => <Image source={art.image} style={styles.fill} resizeMode="contain" /> });
    out.push({ key: `${p.uid}-rim`, z: project(p.u + fp[0] / 2, p.v + fp[1] / 2).z, ...box, node: () => <Image source={FURNITURE_PARTS.bedFront} style={styles.fill} resizeMode="contain" /> });
    return;
  }
  const isBowl = p.id === 'food_bowl_full';
  out.push({
    key: p.uid,
    uid: p.uid,
    z: project(p.u, p.v).z,
    ...box,
    node: (fill) =>
      isBowl && fill <= 0 ? <Image source={FURNITURE_PARTS.bowlEmpty} style={styles.fill} resizeMode="contain" /> : <Image source={art.image} style={styles.fill} resizeMode="contain" />,
  });
}

/** Where and how a wall item is drawn: a front-facing picture squeezed and sheared onto its wall. */
function wallBox(p: PlacedItem, view: RoomView) {
  const item = catalogItem(p.id)!;
  const art = furnitureById(p.id);
  const aspect = art?.aspect ?? 1;
  const wall = p.wall!;
  const half = item.size / 2;
  const a = px(view, projectWall(wall, p.s! - half, p.h!, 0.03));
  const b = px(view, projectWall(wall, p.s! + half, p.h!, 0.03));
  const c = px(view, projectWall(wall, p.s!, p.h!, 0.03));
  const k = view.S / projectWall(wall, p.s!, p.h!).z;
  const w = Math.abs(b[0] - a[0]);
  const h = (item.size / aspect) * k;
  return { x: c[0] - w / 2, y: c[1] - h / 2, w, h, skew: skewAlong(a, b), art };
}

/** The skewY angle that lays a picture along the wall line through screen points a and b. */
function skewAlong(a: [number, number], b: [number, number]) {
  const [l, r] = a[0] < b[0] ? [a, b] : [b, a];
  return Math.atan((r[1] - l[1]) / Math.max(0.001, r[0] - l[0]));
}

function isNight() {
  const h = new Date().getHours();
  return h < 7 || h >= 20;
}

export const LivingRoom = forwardRef<LivingRoomHandle, Props>(function LivingRoom(
  { pet, home, arrange = false, onMove, onMoveWindow, onStore, onPet, topInset = 0 },
  ref,
) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const view = useMemo(() => (box.w ? makeView(box.w, box.h, topInset * 0.6) : null), [box.w, box.h, topInset]);
  const art = useArt();
  const artRef = useRef(art);
  artRef.current = art;

  // The furniture's footprints block walking; beds and litter boxes can be walked into.
  const nav = useMemo(() => {
    const blockers: Rect[] = [];
    for (const p of home.items) {
      const item = catalogItem(p.id);
      if (!item || item.slot !== 'floor' || item.enter) continue;
      const r = footprint(p, item);
      if (r) blockers.push(r);
    }
    return new FloorNav(blockers);
  }, [home.items]);
  const spots = useMemo(() => petSpots(home), [home]);

  const brain = useMemo(() => new PetBrain(pet.traits, { asleep: pet.asleep, spots, nav }), []); // eslint-disable-line react-hooks/exhaustive-deps
  brain.traits = pet.traits;
  brain.energy = pet.needs.energy;
  useEffect(() => brain.setRoom(spots, nav), [brain, spots, nav]);

  const values = useMemo(makePuppetValues, []);
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const scaleX = useRef(new Animated.Value(1)).current;
  const scaleY = useRef(new Animated.Value(1)).current;
  const depth = useRef(new Animated.Value(1)).current;
  const shadow = useRef(new Animated.Value(1)).current;
  const headY = useRef(new Animated.Value(0)).current;
  const ball = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const panX = useRef(new Animated.Value(0)).current;

  const [pose, setPose] = useState<PoseName>(pet.asleep ? 'sleep' : 'q34');
  const [happy, setHappy] = useState(false);
  const [effect, setEffect] = useState<Effect>(null);
  const [layer, setLayer] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const [bowlFill, setBowlFill] = useState(0);
  const [popups, setPopups] = useState<{ id: number; text: string }[]>([]);
  const [drag, setDrag] = useState<{ uid: string; to: Partial<PlacedItem>; ok: boolean } | null>(null);
  const [winDrag, setWinDrag] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (!arrange) setSelected(null);
  }, [arrange]);

  // Items as drawn, with the one being dragged shown where the finger is.
  const shownItems = useMemo(
    () => home.items.map((p) => (drag && p.uid === drag.uid ? { ...p, ...drag.to } : p)),
    [home.items, drag],
  );
  const drawn = useMemo(() => {
    if (!view) return [];
    const out: Drawn[] = [];
    for (const p of shownItems) drawItem(p, view, out);
    return out.sort((a, b) => b.z - a.z);
  }, [shownItems, view]);
  const drawnRef = useRef(drawn);
  drawnRef.current = drawn;

  // Camera: where the room picture sits under the screen, sideways.
  const cam = useRef({ x: 0, target: 0, start: 0, userAt: -Infinity, init: false, min: 0 });
  const live = useRef({ pose, happy, effect, layer, view, box });
  live.current = { ...live.current, view, box };

  useEffect(() => {
    if (!view) return;
    const c = cam.current;
    c.min = Math.min(0, box.w - view.W);
    if (!c.init) {
      // Start looking at the pet.
      const [x] = toPx(view, brain.u, brain.v);
      c.x = c.target = Math.max(c.min, Math.min(0, box.w / 2 - x));
      c.init = true;
    }
    c.x = Math.max(c.min, Math.min(0, c.x));
    panX.setValue(c.x);
  }, [view, box.w, brain, panX]);

  useImperativeHandle(ref, () => ({
    command: (cmd) => {
      if (cmd === 'feed') setBowlFill(1);
      cam.current.userAt = -Infinity; // let the camera follow the pet again
      brain.command(cmd);
    },
    popup: (text) => {
      const id = Date.now() + Math.random();
      setPopups((p) => [...p.slice(-3), { id, text }]);
      setTimeout(() => setPopups((p) => p.filter((x) => x.id !== id)), 1400);
    },
  }));

  // Keep the brain in step with the game: naps and wake-ups can come from the engine.
  useEffect(() => {
    if (pet.asleep && !brain.asleep) brain.command('sleep');
    if (!pet.asleep && brain.asleep) brain.command('wake');
  }, [pet.asleep, brain]);

  const petRef = useRef(pet);
  petRef.current = pet;
  const onPetRef = useRef(onPet);
  onPetRef.current = onPet;

  // The frame loop.
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let bubbleTimer: ReturnType<typeof setTimeout> | undefined;
    let thoughtAt = 8;
    let clock = 0;
    const loop = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      clock += dt;
      const L = live.current;
      const V = L.view;
      if (!V) {
        raf = requestAnimationFrame(loop);
        return;
      }
      const f = brain.update(dt);
      const m0 = ppm(V, ROOM.A / 2, ROOM.B / 2);
      const d = ppm(V, f.u, f.v) / m0;
      const k = m0 * PET_M;
      const [X, Y] = toPx(V, f.u, f.v);
      pos.setValue({ x: X, y: Y });
      depth.setValue(d);
      scaleX.setValue(d * f.facing * f.sx);
      scaleY.setValue(d * f.sy);
      shadow.setValue(f.shadow);
      values.oy.setValue(f.oy);
      values.head.setValue(f.head);
      values.earL.setValue(f.earL);
      values.earR.setValue(f.earR);
      values.tail.setValue(f.tail);
      values.legBN.setValue(f.legBN);
      values.legBF.setValue(f.legBF);
      values.legFN.setValue(f.legFN);
      values.legFF.setValue(f.legFF);
      values.blink.setValue(f.blink);
      const p = artRef.current.poses[f.pose];
      headY.setValue(-(p.ground - p.headTop) * k * d * f.sy + f.oy * k * d);
      if (f.effect === 'ball') {
        const [bx, by] = toPx(V, f.ball[0], f.ball[1]);
        ball.setValue({ x: bx, y: by });
      }

      // Camera: follow the pet when it leaves the middle of the screen, unless the player just swiped.
      const c = cam.current;
      const bw = L.box.w;
      if (now / 1000 - c.userAt > 4) {
        const sx = X + c.x;
        if (sx < bw * 0.22 || sx > bw * 0.78) c.target = Math.max(c.min, Math.min(0, bw / 2 - X));
        const nx = c.x + (c.target - c.x) * Math.min(1, dt * 2.2);
        if (Math.abs(nx - c.x) > 0.05) {
          c.x = nx;
          panX.setValue(nx);
        }
      }
      // "Come here" means the front of what the player is looking at.
      const fp = unprojectFloor((bw / 2 - c.x - V.ox) / V.S, (L.box.h * 0.8 - V.oy) / V.S);
      if (fp) brain.front = [Math.max(0.4, Math.min(ROOM.A - 0.4, fp.u)), Math.max(0.4, Math.min(ROOM.B - 0.4, fp.v))];

      if (f.pose !== L.pose) setPose((L.pose = f.pose));
      if (f.happy !== L.happy) setHappy((L.happy = f.happy));
      if (f.effect !== L.effect) {
        if (L.effect === 'food') setBowlFill(0);
        setEffect((L.effect = f.effect));
      }
      const pz = project(f.u, f.v).z;
      const lay = drawnRef.current.filter((pr) => pr.z > pz).length;
      if (lay !== L.layer) setLayer((L.layer = lay));

      // Speech: things the brain says, plus the odd idle thought.
      let say = brain.speech;
      brain.speech = null;
      if (!say && clock > thoughtAt) {
        thoughtAt = clock + 10 + Math.random() * 8;
        if (brain.activity === 'stand' || brain.activity === 'sit' || brain.activity === 'sleep') say = idleThought(petRef.current);
      }
      if (say) {
        setBubble(say);
        if (bubbleTimer) clearTimeout(bubbleTimer);
        bubbleTimer = setTimeout(() => setBubble(null), 2600);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      if (bubbleTimer) clearTimeout(bubbleTimer);
    };
  }, [brain]); // eslint-disable-line react-hooks/exhaustive-deps

  // Swiping the room sideways.
  const roomPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
        onPanResponderGrant: () => {
          const c = cam.current;
          c.start = c.x;
          c.userAt = Infinity;
          setSelected(null);
        },
        onPanResponderMove: (_, g) => {
          const c = cam.current;
          c.x = c.target = Math.max(c.min, Math.min(0, c.start + g.dx));
          panX.setValue(c.x);
        },
        onPanResponderRelease: () => {
          cam.current.userAt = performance.now() / 1000;
        },
        onPanResponderTerminate: () => {
          cam.current.userAt = performance.now() / 1000;
        },
      }),
    [panX],
  );
  // Stroking: press on the pet and move your finger over it.
  const strokeRef = useRef({ dist: 0, lastX: 0, lastY: 0, lastPet: 0 });
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const s = strokeRef.current;
          s.dist = 0;
          s.lastX = e.nativeEvent.pageX;
          s.lastY = e.nativeEvent.pageY;
          if (brain.activity === 'sleep') {
            setBubble('Zzz... *sleepy mumble*');
            return;
          }
          brain.setStroking(true);
        },
        onPanResponderMove: (e) => {
          if (brain.activity === 'sleep') return;
          const s = strokeRef.current;
          const { pageX, pageY } = e.nativeEvent;
          s.dist += Math.hypot(pageX - s.lastX, pageY - s.lastY);
          s.lastX = pageX;
          s.lastY = pageY;
          const now = Date.now();
          if (s.dist > 120 && now - s.lastPet > 1500) {
            s.dist = 0;
            s.lastPet = now;
            onPetRef.current();
          }
        },
        onPanResponderRelease: () => {
          const s = strokeRef.current;
          const now = Date.now();
          // A quick pat counts too.
          if (brain.activity === 'petted' && now - s.lastPet > 1500) {
            s.lastPet = now;
            onPetRef.current();
          }
          brain.setStroking(false);
        },
        onPanResponderTerminate: () => brain.setStroking(false),
      }),
    [brain],
  );

  // Dragging furniture in arrange mode.
  const homeRef = useRef(home);
  homeRef.current = home;
  const dragRef = useRef<{ uid: string; start: [number, number]; to: Partial<PlacedItem>; ok: boolean; moved: boolean } | null>(null);
  // One gesture handler per item, kept across renders so a drag survives the re-renders it causes.
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const itemPans = useRef(new Map<string, ReturnType<typeof PanResponder.create>>()).current;
  const itemPan = (uid: string) => {
    const existing = itemPans.get(uid);
    if (existing) return existing;
    const current = () => homeRef.current.items.find((i) => i.uid === uid);
    const made = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const V = live.current.view!;
        const p = current();
        if (!p) return;
        const item = catalogItem(p.id)!;
        const start = item.slot === 'wall' ? px(V, projectWall(p.wall!, p.s!, p.h!)) : toPx(V, p.u, p.v);
        dragRef.current = { uid: p.uid, start, to: {}, ok: true, moved: false };
      },
      onPanResponderMove: (_, g) => {
        const D = dragRef.current;
        const V = live.current.view;
        const p = current();
        if (!D || !V || !p) return;
        if (Math.hypot(g.dx, g.dy) > 6) D.moved = true;
        if (!D.moved) return;
        const x = (D.start[0] + g.dx - V.ox) / V.S;
        const y = (D.start[1] + g.dy - V.oy) / V.S;
        const item = catalogItem(p.id)!;
        let to: Partial<PlacedItem> | null = null;
        if (item.slot === 'wall') {
          const corner = project(0, 0).x;
          const wall: Wall = x < corner ? 'left' : 'right';
          const w = unprojectWall(wall, x, y);
          if (w) to = { wall, s: snap(w.s), h: snap(w.h) };
        } else {
          const f = unprojectFloor(x, y);
          if (f) to = { u: snap(f.u), v: snap(f.v) };
        }
        if (!to) return;
        D.to = to;
        D.ok = canPlace(homeRef.current, { ...p, ...to }, p.uid);
        setDrag({ uid: p.uid, to, ok: D.ok });
      },
      onPanResponderRelease: () => {
        const D = dragRef.current;
        dragRef.current = null;
        setDrag(null);
        if (!D) return;
        if (!D.moved) {
          setSelected((s) => (s === uid ? null : uid));
          return;
        }
        if (D.ok) onMoveRef.current?.(uid, D.to);
      },
      onPanResponderTerminate: () => {
        dragRef.current = null;
        setDrag(null);
      },
    });
    itemPans.set(uid, made);
    return made;
  };

  const winStart = useRef(0);
  const winDragRef = useRef<number | null>(null);
  const onMoveWindowRef = useRef(onMoveWindow);
  onMoveWindowRef.current = onMoveWindow;
  const windowPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          winStart.current = homeRef.current.windowAt;
        },
        onPanResponderMove: (_, g) => {
          const V = live.current.view;
          if (!V) return;
          const win = WINDOW_SHAPE[homeRef.current.style.window];
          const c = px(V, projectWall('left', winStart.current, (win.sill + win.top) / 2));
          const w = unprojectWall('left', (c[0] + g.dx - V.ox) / V.S, (c[1] - V.oy) / V.S);
          if (w) setWinDrag((winDragRef.current = Math.max(win.w / 2 + 0.25, Math.min(ROOM.A - win.w / 2 - 0.25, snap(w.s)))));
        },
        onPanResponderRelease: () => {
          if (winDragRef.current != null) onMoveWindowRef.current?.(winDragRef.current);
          winDragRef.current = null;
          setWinDrag(null);
        },
        onPanResponderTerminate: () => {
          winDragRef.current = null;
          setWinDrag(null);
        },
      }),
    [],
  );

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const night = isNight();
  const m0 = view ? ppm(view, ROOM.A / 2, ROOM.B / 2) : 0;
  const k = m0 * PET_M;
  const M = (m: number) => m * m0; // metres to pixels at the middle of the room

  const petNode = (
    <Animated.View
      key="pet"
      pointerEvents={arrange ? 'none' : 'box-none'}
      style={[styles.anchor, { transform: [{ translateX: pos.x }, { translateY: pos.y }] }]}
    >
      <Animated.View style={[styles.anchor, { transform: [{ scaleX: depth }, { scaleY: depth }] }]}>
        <Animated.View
          style={{
            position: 'absolute',
            left: -M(0.32),
            top: -M(0.04),
            width: M(0.64),
            height: M(0.08),
            borderRadius: M(0.32),
            backgroundColor: 'rgba(90,55,35,0.22)',
            transform: [{ scaleX: shadow }, { scaleY: shadow }],
          }}
        />
      </Animated.View>
      <Animated.View style={[styles.anchor, { transform: [{ scaleX }, { scaleY }] }]}>
        {k > 0 && <Puppet pose={pose} happy={happy} k={k} values={values} art={art} />}
      </Animated.View>
      {/* touch target for stroking */}
      <Animated.View style={[styles.anchor, { transform: [{ scaleX: depth }, { scaleY: depth }] }]}>
        <View {...pan.panHandlers} style={{ position: 'absolute', left: -M(0.32), top: -M(0.6), width: M(0.64), height: M(0.64) }} />
      </Animated.View>
    </Animated.View>
  );

  const propNode = (d: Drawn) => {
    const p = d.uid ? shownItems.find((i) => i.uid === d.uid) : undefined;
    const dragging = drag && d.uid === drag.uid;
    return (
      <View
        key={d.key}
        pointerEvents={arrange && p ? 'auto' : 'none'}
        {...(arrange && p ? itemPan(p.uid).panHandlers : {})}
        style={{
          position: 'absolute',
          left: d.x,
          top: d.y,
          width: d.w,
          height: d.h,
          opacity: dragging && !drag.ok ? 0.55 : 1,
        }}
      >
        {d.node(bowlFill)}
      </View>
    );
  };

  /** Footprints shown on the floor while arranging. */
  const footprints = () => {
    if (!view) return null;
    return (
      <Svg width={view.W} height={view.H} style={StyleSheet.absoluteFill} pointerEvents="none">
        {shownItems.map((p) => {
          const r = footprint(p);
          if (!r) return null;
          const q = [toPx(view, r.u0, r.v0), toPx(view, r.u1, r.v0), toPx(view, r.u1, r.v1), toPx(view, r.u0, r.v1)];
          const active = drag?.uid === p.uid;
          const sel = selected === p.uid;
          return (
            <Polygon
              key={p.uid}
              points={q.map((c) => c.join(',')).join(' ')}
              fill={active ? (drag!.ok ? 'rgba(120,200,120,0.35)' : 'rgba(230,90,80,0.35)') : sel ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.22)'}
              stroke={active ? (drag!.ok ? '#5FA35F' : '#D9534F') : '#FFFFFF'}
              strokeWidth={1.5}
              strokeDasharray={active || sel ? undefined : '5,4'}
            />
          );
        })}
      </Svg>
    );
  };

  const selItem = selected ? shownItems.find((i) => i.uid === selected) : undefined;
  const selDrawn = selected ? drawn.find((d) => d.uid === selected) : undefined;
  const selWall = selItem?.wall && view ? wallBox(selItem, view) : null;
  const selAt = selDrawn ? { x: selDrawn.x + selDrawn.w / 2, y: selDrawn.y } : selWall ? { x: selWall.x + selWall.w / 2, y: selWall.y } : null;

  const windowAt = winDrag ?? home.windowAt;
  const win = WINDOW_SHAPE[home.style.window];
  const winHandle = view
    ? (() => {
        const a = px(view, projectWall('left', windowAt - win.w / 2, win.top));
        const b = px(view, projectWall('left', windowAt + win.w / 2, win.sill));
        return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
      })()
    : null;

  return (
    <View style={styles.room} onLayout={onLayout}>
      {view && (
        <Animated.View style={{ position: 'absolute', left: 0, top: box.h - view.H, width: view.W, height: view.H, transform: [{ translateX: panX }] }}>
          <View style={StyleSheet.absoluteFill} {...roomPan.panHandlers}>
            <RoomShell view={view} style={home.style} windowAt={windowAt} night={night} />
          </View>
          {home.items
            .filter((p) => p.wall)
            .map((p0) => {
              const p = shownItems.find((i) => i.uid === p0.uid)!;
              const wb = wallBox(p, view);
              if (!wb.art) return null;
              const dragging = drag?.uid === p.uid;
              return (
                <View
                  key={p.uid}
                  pointerEvents={arrange ? 'auto' : 'none'}
                  {...(arrange ? itemPan(p.uid).panHandlers : {})}
                  style={{
                    position: 'absolute',
                    left: wb.x,
                    top: wb.y,
                    width: wb.w,
                    height: wb.h,
                    opacity: dragging && !drag.ok ? 0.55 : 1,
                    transform: [{ skewY: `${wb.skew}rad` }],
                    borderWidth: arrange && (selected === p.uid || dragging) ? 2 : 0,
                    borderColor: dragging && !drag.ok ? '#D9534F' : '#FFFFFF',
                  }}
                >
                  <Image source={wb.art.image} style={styles.fill} resizeMode="stretch" />
                </View>
              );
            })}
          {/* the real pet's photo, framed on the right wall */}
          <PhotoFrame view={view} photoUri={pet.photoUri} avatar={art.avatar} />

          <Shadows view={view} items={shownItems} />
          {arrange && footprints()}
          {drawn.slice(0, layer).map(propNode)}
          {petNode}
          {drawn.slice(layer).map(propNode)}

          {arrange && winHandle && (
            <View
              {...windowPan.panHandlers}
              style={[styles.winHandle, { left: winHandle.x, top: winHandle.y, width: winHandle.w, height: winHandle.h }, winDrag != null && { borderStyle: 'solid' }]}
            />
          )}
          {arrange && selItem && selAt && (
            <Pressable
              onPress={() => {
                onStore?.(selItem.uid);
                setSelected(null);
              }}
              style={[styles.storeBtn, { left: selAt.x - 60, top: Math.max(4, selAt.y - 40) }]}
              accessibilityRole="button"
            >
              <Text style={styles.storeText}>📦 Put away</Text>
            </Pressable>
          )}

          {effect === 'ball' && (
            <Animated.View pointerEvents="none" style={[styles.anchor, { transform: [{ translateX: ball.x }, { translateY: ball.y }] }]}>
              <View style={[styles.ball, { width: M(0.13), height: M(0.13), left: -M(0.065), top: -M(0.13), borderRadius: M(0.065) }]} />
            </Animated.View>
          )}

          {/* effects and speech follow the pet's head */}
          <Animated.View
            pointerEvents="none"
            style={[styles.anchor, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { translateY: headY }] }]}
          >
            {effect && effect !== 'ball' && effect !== 'food' && <Fx kind={effect} u={M(0.0055)} />}
            {popups.map((p) => (
              <Popup key={p.id} text={p.text} u={M(0.0055)} />
            ))}
            {bubble && (
              <View style={[styles.bubble, { bottom: 10 }]}>
                <Text style={styles.bubbleText}>{bubble}</Text>
                <View style={styles.bubbleTail} />
              </View>
            )}
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
});

/** Soft contact shadows under the furniture, lying on the floor in perspective. */
const Shadows = memo(function Shadows({ view, items }: { view: RoomView; items: PlacedItem[] }) {
  return (
    <Svg width={view.W} height={view.H} style={StyleSheet.absoluteFill} pointerEvents="none">
      {items.map((p) => {
        const item = catalogItem(p.id);
        if (!item?.fp || item.slot !== 'floor' || item.vector) return null;
        const ru = item.fp[0] * 0.46;
        const rv = item.fp[1] * 0.46;
        const ring = Array.from({ length: 24 }, (_, i) => {
          const t = (i / 24) * Math.PI * 2;
          return toPx(view, p.u + Math.cos(t) * ru, p.v + Math.sin(t) * rv).map((n) => n.toFixed(1)).join(',');
        });
        return <Polygon key={p.uid} points={ring.join(' ')} fill="#5A3B2B" opacity={0.13} />;
      })}
    </Svg>
  );
});

/** The real pet's photo in a frame on the right wall, drawn onto the wall in perspective. */
function PhotoFrame({ view, photoUri, avatar }: { view: RoomView; photoUri: string | null; avatar: number | { uri: string } | object }) {
  const s = 0.75;
  const h = 1.75;
  const half = 0.24;
  const a = px(view, projectWall('right', s - half, h, 0.03));
  const b = px(view, projectWall('right', s + half, h, 0.03));
  const c = px(view, projectWall('right', s, h, 0.03));
  const k = view.S / projectWall('right', s, h).z;
  const w = Math.abs(b[0] - a[0]);
  const fh = 0.56 * k;
  const skew = skewAlong(a, b);
  return (
    <View
      pointerEvents="none"
      style={[styles.frame, { left: c[0] - w / 2, top: c[1] - fh / 2, width: w, height: fh, borderWidth: Math.max(2, 0.035 * k), transform: [{ skewY: `${skew}rad` }] }]}
    >
      {photoUri ? <Image source={{ uri: photoUri }} style={styles.frameImg} /> : <Image source={avatar as never} style={[styles.frameImg, { resizeMode: 'contain' }]} />}
    </View>
  );
}

/** Floating effects above the pet's head. */
function Fx({ kind, u }: { kind: Exclude<Effect, null>; u: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    t.setValue(0);
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: kind === 'zz' ? 2400 : 1500, easing: Easing.linear, useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, [kind, t]);

  if (kind === 'sweat') {
    return <Text style={{ position: 'absolute', left: 24 * u, top: -6 * u, fontSize: 20 * u }}>💦</Text>;
  }

  const items =
    kind === 'zz'
      ? [
          { ch: 'z', x: -30, size: 22, delay: 0 },
          { ch: 'z', x: -14, size: 16, delay: 0.5 },
          { ch: 'Z', x: -40, size: 26, delay: 0.25 },
        ]
      : kind === 'hearts'
        ? [
            { ch: '💗', x: 40, size: 22, delay: 0 },
            { ch: '💕', x: -62, size: 18, delay: 0.4 },
            { ch: '💗', x: -8, size: 14, delay: 0.7 },
          ]
        : [
            { ch: '🫧', x: -44, size: 22, delay: 0 },
            { ch: '🫧', x: 30, size: 26, delay: 0.3 },
            { ch: '🫧', x: -10, size: 18, delay: 0.6 },
            { ch: '🫧', x: 50, size: 16, delay: 0.15 },
          ];

  return (
    <>
      {items.map((it, i) => {
        const p = Animated.modulo(Animated.add(t, it.delay), 1);
        const rise = kind === 'bubbles' ? 70 : 60;
        return (
          <Animated.Text
            key={i}
            style={{
              position: 'absolute',
              left: it.x * u,
              top: (kind === 'bubbles' ? 70 : kind === 'hearts' ? -34 : 0) * u,
              fontSize: it.size * u,
              fontWeight: '800',
              color: '#5B7BD5',
              opacity: p.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, -rise * u] }) }],
            }}
          >
            {it.ch}
          </Animated.Text>
        );
      })}
    </>
  );
}

function Popup({ text, u }: { text: string; u: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [t]);
  return (
    <Animated.Text
      style={[
        styles.popup,
        {
          fontSize: 15 * Math.max(1, u),
          opacity: t.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) }],
        },
      ]}
    >
      {text}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, overflow: 'hidden', backgroundColor: '#FBEBDD' },
  anchor: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  frame: {
    position: 'absolute',
    borderColor: '#B98A64',
    backgroundColor: '#FFF8F0',
    borderRadius: 4,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  frameImg: { width: '100%', height: '100%' },
  fill: { width: '100%', height: '100%' },
  ball: { position: 'absolute', backgroundColor: '#F26B5B', borderWidth: 1.5, borderColor: '#8f7262' },
  bubble: {
    position: 'absolute',
    left: -90,
    width: 180,
    alignItems: 'center',
  },
  bubbleText: {
    backgroundColor: 'white',
    color: '#4A3A33',
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    overflow: 'hidden',
    textAlign: 'center',
    shadowColor: '#7A4B2A',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  bubbleTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: 'white',
  },
  winHandle: { position: 'absolute', borderWidth: 2, borderColor: 'white', borderStyle: 'dashed', borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.12)' },
  storeBtn: { position: 'absolute', width: 120, alignItems: 'center', backgroundColor: 'white', borderRadius: 999, paddingVertical: 7, shadowColor: '#7A4B2A', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  storeText: { fontWeight: '800', color: '#4A3A33', fontSize: 13 },
  popup: { position: 'absolute', left: -60, width: 120, top: -20, textAlign: 'center', fontWeight: '900', color: '#7E57C2', textShadowColor: 'white', textShadowRadius: 4 },
});
