/**
 * The living room scene: illustrated room, depth-sorted furniture, the animated
 * 2.5D pet, effects, and stroking to pet. One requestAnimationFrame loop drives
 * the pet's brain and pushes the result into Animated values.
 */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, PanResponder, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { idleThought } from '../../game/engine';
import type { Pet } from '../../game/types';
import { PetBrain, depthScale, ROOM_H, ROOM_W, type Command, type Effect } from '../../pet/brain';
import { makePuppetValues, Puppet } from '../../pet/Puppet';
import { useArt } from '../../pet/art';
import type { PoseName } from '../../pet/rig';
import { FURNITURE_PARTS, furnitureById } from '../../game/furniture';
import { RoomBackground, WALL_SLOPE } from './RoomArt';

/** Room units per source pixel of the pet art: about 170 units tall up front. */
const PET_UNITS = 0.2;

export interface LivingRoomHandle {
  command: (c: Command) => void;
  popup: (text: string) => void;
}

interface Props {
  pet: Pet;
  /** Called while the player strokes the pet, at most every 1.5 s. */
  onPet: () => void;
}

interface Prop {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where the prop's (x, y) sits inside it, as a fraction of its size. */
  anchor: [number, number];
  /** Depth used for sorting against the pet, if not y. */
  z?: number;
  render: (bowlFill: number) => ReactNode;
}

/** A painted furniture cut-out from the catalogue, filling its prop box. */
const art = (id: string, stretch = false) => {
  const item = furnitureById(id);
  if (!item) return null;
  return <Image source={item.image} style={styles.fill} resizeMode={stretch ? 'stretch' : 'contain'} />;
};
/** Height in room units for an item `w` units wide, keeping the art's proportions. */
const hOf = (id: string, w: number) => w / (furnitureById(id)?.aspect ?? 1);

const PROPS: Prop[] = [
  // the rug lies flat on the floor, so it always sits under the pet
  { key: 'rug', x: 200, y: 426, w: 262, h: 112, anchor: [0.5, 0.5], z: -1, render: () => art('rug_round', true) },
  { key: 'lamp', x: 172, y: 214, w: 50, h: hOf('floor_lamp', 50), anchor: [0.5, 0.97], render: () => art('floor_lamp') },
  { key: 'sofa', x: 268, y: 296, w: 150, h: hOf('sofa', 150), anchor: [0.5, 0.95], render: () => art('sofa') },
  { key: 'bed', x: 96, y: 352, w: 172, h: hOf('pet_bed', 172), anchor: [0.5, 0.7], z: 340, render: () => art('pet_bed') },
  {
    key: 'bedRim',
    x: 96,
    y: 352,
    w: 172,
    h: hOf('pet_bed', 172),
    anchor: [0.5, 0.7],
    z: 362,
    render: () => <Image source={FURNITURE_PARTS.bedFront} style={styles.fill} resizeMode="contain" />,
  },
  { key: 'toys', x: 352, y: 384, w: 74, h: hOf('toy_basket', 74), anchor: [0.5, 0.9], render: () => art('toy_basket') },
  {
    key: 'bowl',
    x: 304,
    y: 474,
    w: 66,
    h: hOf('food_bowl_full', 66),
    anchor: [0.5, 0.85],
    render: (f) =>
      f > 0 ? art('food_bowl_full') : <Image source={FURNITURE_PARTS.bowlEmpty} style={styles.fill} resizeMode="contain" />,
  },
  { key: 'plant', x: 46, y: 512, w: 104, h: hOf('plant_tall', 104), anchor: [0.5, 0.96], render: () => art('plant_tall') },
];

/**
 * Front-facing wall decor, skewed onto the left or right wall of the corner.
 * (x, y) is the item's centre in room units.
 */
interface WallItem {
  id: string;
  x: number;
  y: number;
  w: number;
  wall: 'left' | 'right';
}

const WALL_ITEMS: WallItem[] = [
  { id: 'window', x: 78, y: 92, w: 112, wall: 'left' },
  { id: 'wall_clock', x: 340, y: 60, w: 52, wall: 'right' },
];
const skewOf = (wall: 'left' | 'right') => `${(Math.atan(wall === 'left' ? -WALL_SLOPE.left : WALL_SLOPE.right) * 180) / Math.PI}deg`;

function isNight() {
  const h = new Date().getHours();
  return h < 7 || h >= 20;
}

export const LivingRoom = forwardRef<LivingRoomHandle, Props>(function LivingRoom({ pet, onPet }, ref) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  // Crop a sliver off each side on narrow phones so the room fills more of the screen.
  const u = box.w ? Math.min(box.w / (ROOM_W - 24), box.h / ROOM_H) : 0;
  const offX = (box.w - ROOM_W * u) / 2;
  const offY = box.h - ROOM_H * u;
  const k = u * PET_UNITS;
  const art = useArt();
  const artRef = useRef(art);
  artRef.current = art;

  const brain = useMemo(() => new PetBrain(pet.traits, { asleep: pet.asleep }), []); // eslint-disable-line react-hooks/exhaustive-deps
  brain.traits = pet.traits;
  brain.energy = pet.needs.energy;

  const values = useMemo(makePuppetValues, []);
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const scaleX = useRef(new Animated.Value(1)).current;
  const scaleY = useRef(new Animated.Value(1)).current;
  const depth = useRef(new Animated.Value(1)).current;
  const shadow = useRef(new Animated.Value(1)).current;
  const headY = useRef(new Animated.Value(0)).current;
  const ball = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  const [pose, setPose] = useState<PoseName>(pet.asleep ? 'sleep' : 'q34');
  const [happy, setHappy] = useState(false);
  const [effect, setEffect] = useState<Effect>(null);
  const [layer, setLayer] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const [bowlFill, setBowlFill] = useState(0);
  const [popups, setPopups] = useState<{ id: number; text: string }[]>([]);

  const live = useRef({ pose, happy, effect, layer, u, k, offX, offY });
  live.current = { ...live.current, u, k, offX, offY };

  useImperativeHandle(ref, () => ({
    command: (c) => {
      if (c === 'feed') setBowlFill(1);
      brain.command(c);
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
      const f = brain.update(dt);
      const d = depthScale(f.y);
      pos.setValue({ x: L.offX + f.x * L.u, y: L.offY + f.y * L.u });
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
      headY.setValue(-(p.ground - p.headTop) * L.k * d * f.sy + f.oy * L.k * d);
      if (f.effect === 'ball') ball.setValue({ x: L.offX + f.ball[0] * L.u, y: L.offY + f.ball[1] * L.u });

      if (f.pose !== L.pose) setPose((L.pose = f.pose));
      if (f.happy !== L.happy) setHappy((L.happy = f.happy));
      if (f.effect !== L.effect) {
        if (L.effect === 'food') setBowlFill(0);
        setEffect((L.effect = f.effect));
      }
      const lay = PROPS.filter((pr) => (pr.z ?? pr.y) < f.y).length;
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

  const petRef = useRef(pet);
  petRef.current = pet;
  const onPetRef = useRef(onPet);
  onPetRef.current = onPet;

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

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const petNode = (
    <Animated.View
      key="pet"
      pointerEvents="box-none"
      style={[styles.anchor, { transform: [{ translateX: pos.x }, { translateY: pos.y }] }]}
    >
      <Animated.View style={[styles.anchor, { transform: [{ scaleX: depth }, { scaleY: depth }] }]}>
        <Animated.View
          style={{
            position: 'absolute',
            left: -60 * u,
            top: -7 * u,
            width: 120 * u,
            height: 14 * u,
            borderRadius: 60 * u,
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
        <View {...pan.panHandlers} style={{ position: 'absolute', left: -85 * u, top: -175 * u, width: 170 * u, height: 180 * u }} />
      </Animated.View>
    </Animated.View>
  );

  const propNode = (pr: Prop) => (
    <View
      key={pr.key}
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: offX + (pr.x - pr.w * pr.anchor[0]) * u,
        top: offY + (pr.y - pr.h * pr.anchor[1]) * u,
        width: pr.w * u,
        height: pr.h * u,
      }}
    >
      {pr.render(bowlFill)}
    </View>
  );

  const sorted = [...PROPS].sort((a, b) => (a.z ?? a.y) - (b.z ?? b.y));
  const night = isNight();

  return (
    <View style={styles.room} onLayout={onLayout}>
      {u > 0 && (
        <>
          <View style={{ position: 'absolute', left: offX, top: 0, width: ROOM_W * u, height: box.h }} pointerEvents="none">
            <RoomBackground night={night} dim={pet.asleep} extra={offY / u} />
          </View>
          {WALL_ITEMS.map((it) => {
            const item = furnitureById(it.id);
            if (!item) return null;
            const h = it.w / item.aspect;
            return (
              <Image
                key={it.id}
                source={item.image}
                resizeMode="contain"
                style={{
                  position: 'absolute',
                  left: offX + (it.x - it.w / 2) * u,
                  top: offY + (it.y - h / 2) * u,
                  width: it.w * u,
                  height: h * u,
                  transform: [{ skewY: skewOf(it.wall) }],
                }}
              />
            );
          })}
          {/* the real pet's photo, framed on the right wall */}
          <View
            pointerEvents="none"
            style={[styles.frame, { left: offX + 228 * u, top: offY + 70 * u, width: 58 * u, height: 66 * u, borderWidth: 4 * u, transform: [{ skewY: skewOf('right') }] }]}
          >
            {pet.photoUri ? (
              <Image source={{ uri: pet.photoUri }} style={styles.frameImg} />
            ) : (
              <Image source={art.avatar} style={[styles.frameImg, { resizeMode: 'contain' }]} />
            )}
          </View>

          {sorted.slice(0, layer).map(propNode)}
          {petNode}
          {sorted.slice(layer).map(propNode)}

          {effect === 'ball' && (
            <Animated.View pointerEvents="none" style={[styles.anchor, { transform: [{ translateX: ball.x }, { translateY: ball.y }] }]}>
              <View style={[styles.ball, { width: 22 * u, height: 22 * u, left: -11 * u, top: -22 * u, borderRadius: 11 * u }]} />
            </Animated.View>
          )}

          {/* effects and speech follow the pet's head */}
          <Animated.View
            pointerEvents="none"
            style={[styles.anchor, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { translateY: headY }] }]}
          >
            {effect && effect !== 'ball' && effect !== 'food' && <Fx kind={effect} u={u} />}
            {popups.map((p) => (
              <Popup key={p.id} text={p.text} u={u} />
            ))}
            {bubble && (
              <View style={[styles.bubble, { bottom: 10 * u }]}>
                <Text style={styles.bubbleText}>{bubble}</Text>
                <View style={styles.bubbleTail} />
              </View>
            )}
          </Animated.View>
        </>
      )}
    </View>
  );
});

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
  popup: { position: 'absolute', left: -60, width: 120, top: -20, textAlign: 'center', fontWeight: '900', color: '#7E57C2', textShadowColor: 'white', textShadowRadius: 4 },
});
