import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { SPOTS } from '../game/data';
import { idleThought, MOOD_INFO, moodOf, speciesInfo, stageFor } from '../game/engine';
import type { Pet, Reaction } from '../game/types';
import { colors, nativeDriver } from './theme';

interface Props {
  pet: Pet;
  reaction: Reaction | null;
  onReactionShown: () => void;
}

const PET_SIZE = 76;

export function Room({ pet, reaction, onReactionShown }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const bob = useRef(new Animated.Value(0)).current;
  const jump = useRef(new Animated.Value(0)).current;
  const [bubble, setBubble] = useState<string | null>(null);
  const placed = useRef(false);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  // Walk to the current spot.
  useEffect(() => {
    if (!size.w) return;
    const s = SPOTS[pet.spot];
    const target = { x: s.x * size.w - PET_SIZE / 2, y: s.y * size.h - PET_SIZE / 2 - 18 };
    if (!placed.current) {
      pos.setValue(target);
      placed.current = true;
      return;
    }
    Animated.timing(pos, { toValue: target, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }).start();
  }, [pet.spot, size.w, size.h, pos]);

  // Idle breathing / bobbing.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: pet.asleep ? 1800 : 700, useNativeDriver: nativeDriver }),
        Animated.timing(bob, { toValue: 0, duration: pet.asleep ? 1800 : 700, useNativeDriver: nativeDriver }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pet.asleep, bob]);

  // Show a reaction, with a little hop when it's a happy one.
  useEffect(() => {
    if (!reaction) return;
    setBubble(`${reaction.emoji} ${reaction.text}`);
    if (reaction.ok) {
      Animated.sequence([
        Animated.timing(jump, { toValue: 1, duration: 160, useNativeDriver: nativeDriver }),
        Animated.spring(jump, { toValue: 0, friction: 3, useNativeDriver: nativeDriver }),
      ]).start();
    } else {
      Animated.sequence(
        [8, -8, 6, -6, 0].map((v) => Animated.timing(jump, { toValue: v / 40, duration: 60, useNativeDriver: nativeDriver })),
      ).start();
    }
    const id = setTimeout(() => {
      setBubble(null);
      onReactionShown();
    }, 3500);
    return () => clearTimeout(id);
  }, [reaction]); // eslint-disable-line react-hooks/exhaustive-deps

  // Say something on its own from time to time.
  const petRef = useRef(pet);
  petRef.current = pet;
  useEffect(() => {
    let hide: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      const thought = `💭 ${idleThought(petRef.current)}`;
      setBubble((cur) => cur ?? thought);
      hide = setTimeout(() => setBubble((cur) => (cur === thought ? null : cur)), 3500);
    }, 9000);
    return () => {
      clearInterval(id);
      if (hide) clearTimeout(hide);
    };
  }, []);

  const mood = MOOD_INFO[moodOf(pet)];
  const sp = speciesInfo(pet.species);
  const stage = stageFor(pet.level);
  const scale = 0.8 + Math.min(pet.level, 40) / 100; // grows a little as it levels up

  const translateY = Animated.add(
    bob.interpolate({ inputRange: [0, 1], outputRange: [0, pet.asleep ? 2 : -4] }),
    jump.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 0, -26], extrapolate: 'clamp' }),
  );
  const translateX = jump.interpolate({ inputRange: [-1, 0, 1], outputRange: [-40, 0, 0], extrapolate: 'clamp' });

  return (
    <View style={styles.room} onLayout={onLayout}>
      <View style={styles.wall}>
        <View style={styles.wallpaper} />
      </View>
      <View style={styles.floor} />

      {/* Photo frame of the real pet */}
      <View style={styles.frame}>
        {pet.photoUri ? <Image source={{ uri: pet.photoUri }} style={styles.frameImg} /> : <Text style={{ fontSize: 26 }}>{sp.emoji}</Text>}
      </View>

      {size.w > 0 &&
        Object.entries(SPOTS).map(([key, s]) =>
          key === 'rug' ? (
            <View key={key} style={[styles.rug, { left: s.x * size.w - 70, top: s.y * size.h - 22 }]} />
          ) : (
            <Text key={key} style={[styles.furniture, { left: s.x * size.w - 28, top: s.y * size.h - 30 }]}>
              {s.emoji}
            </Text>
          ),
        )}

      {size.w > 0 && (
        <Animated.View style={[styles.pet, { transform: [...pos.getTranslateTransform(), { translateY }, { translateX }] }]}>
          <View style={{ alignItems: 'center', transform: [{ scale }] }}>
            <Text style={[styles.petEmoji, pet.asleep && { opacity: 0.85 }]}>{sp.emoji}</Text>
            <View style={styles.moodBadge}>
              <Text style={{ fontSize: 16 }}>{mood.emoji}</Text>
            </View>
            {pet.asleep && <Text style={styles.zzz}>💤</Text>}
          </View>
        </Animated.View>
      )}

      {bubble && (
        <View style={styles.bubble} pointerEvents="none">
          <Text style={styles.bubbleText}>{bubble}</Text>
        </View>
      )}

      <View style={styles.stageTag}>
        <Text style={styles.stageText}>
          {stage.emoji} {stage.name} · {mood.label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { height: 300, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.wall },
  wall: { position: 'absolute', left: 0, right: 0, top: 0, height: '45%', backgroundColor: colors.wall },
  wallpaper: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 10, backgroundColor: '#F6CBA8' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%', backgroundColor: colors.floor },
  frame: {
    position: 'absolute',
    left: '46%',
    top: 18,
    width: 54,
    height: 54,
    borderRadius: 8,
    borderWidth: 4,
    borderColor: '#A0703F',
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  frameImg: { width: '100%', height: '100%' },
  furniture: { position: 'absolute', fontSize: 46 },
  rug: { position: 'absolute', width: 140, height: 44, borderRadius: 70, backgroundColor: '#D9826B', opacity: 0.55 },
  pet: { position: 'absolute', left: 0, top: 0, width: PET_SIZE, height: PET_SIZE, alignItems: 'center', justifyContent: 'center' },
  petEmoji: { fontSize: 58 },
  moodBadge: { position: 'absolute', right: -10, top: -6, backgroundColor: 'white', borderRadius: 14, paddingHorizontal: 3 },
  zzz: { position: 'absolute', left: -16, top: -14, fontSize: 20 },
  bubble: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 84,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 14,
    padding: 10,
  },
  bubbleText: { color: colors.ink, fontSize: 14, textAlign: 'center' },
  stageTag: { position: 'absolute', left: 10, bottom: 8, backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  stageText: { fontSize: 12, color: colors.ink, fontWeight: '600' },
});
