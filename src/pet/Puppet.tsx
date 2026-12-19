/**
 * Draws the layered 2.5D pet. Every pose is mounted once and only the current
 * one is visible, so pose swaps never wait for an image to load. Motion comes
 * from Animated values that the room's frame loop sets directly, so animating
 * does not re-render React.
 */
import { memo, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import type { PetArt } from './art';
import { FUR, LINE, type Layer, type PoseName } from './rig';

export interface PuppetValues {
  oy: Animated.Value;
  head: Animated.Value;
  earL: Animated.Value;
  earR: Animated.Value;
  tail: Animated.Value;
  legBN: Animated.Value;
  legBF: Animated.Value;
  legFN: Animated.Value;
  legFF: Animated.Value;
  blink: Animated.Value;
}

export function makePuppetValues(): PuppetValues {
  const v = () => new Animated.Value(0);
  return { oy: v(), head: v(), earL: v(), earR: v(), tail: v(), legBN: v(), legBF: v(), legFN: v(), legFF: v(), blink: v() };
}

const rad = (v: Animated.Value) => v.interpolate({ inputRange: [-10, 10], outputRange: ['-10rad', '10rad'] });

interface Props {
  pose: PoseName;
  happy: boolean;
  /** Screen pixels per source pixel. */
  k: number;
  values: PuppetValues;
  art: PetArt;
}

function Lids({ eyes, k, origin, blink }: { eyes: [number, number, number, number][]; k: number; origin: [number, number]; blink: Animated.Value }) {
  const lineOpacity = blink.interpolate({ inputRange: [0, 0.6, 0.65, 1], outputRange: [0, 0, 1, 1] });
  return (
    <>
      {eyes.map(([x, y, rx, ry], i) => (
        <View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: (x - rx - origin[0]) * k,
            top: (y - ry - origin[1]) * k,
            width: rx * 2 * k,
            height: ry * 2 * k,
            borderRadius: rx * k,
            overflow: 'hidden',
          }}
        >
          <Animated.View
            style={{
              width: '100%',
              backgroundColor: FUR,
              height: blink.interpolate({ inputRange: [0, 1], outputRange: [0, ry * 2 * k + 1] }),
            }}
          />
          <Animated.View
            style={{
              position: 'absolute',
              left: rx * 0.22 * k,
              right: rx * 0.22 * k,
              top: ry * 0.2 * k,
              height: ry * 1.1 * k,
              borderBottomWidth: Math.max(1.5, 6 * k),
              borderColor: LINE,
              borderBottomLeftRadius: rx * k,
              borderBottomRightRadius: rx * k,
              opacity: lineOpacity,
            }}
          />
        </View>
      ))}
    </>
  );
}

function PoseView({ name, k, values, happy, visible, art }: { name: PoseName; k: number; values: PuppetValues; happy: boolean; visible: boolean; art: PetArt }) {
  const pose = art.poses[name];
  const headHasPivot = pose.layers.some((l) => l.name === 'head');
  const HAPPY_EYES = art.happyEyes;
  const showHappy = happy && name === 'front' && !!HAPPY_EYES;

  const isEar = (l: Layer) => l.name === 'earL' || l.name === 'earR';

  /** Draws a layer, rotating around its pivot; `origin` is the parent's pivot. */
  const renderLayer = (l: Layer, origin: [number, number] = [0, 0], children?: ReactNode) => {
    const src = l.src;
    const image = (o: [number, number]) => (
      <Image
        source={src}
        fadeDuration={0}
        style={{ position: 'absolute', left: (l.at[0] - o[0]) * k, top: (l.at[1] - o[1]) * k, width: l.size[0] * k, height: l.size[1] * k }}
      />
    );
    if (!l.pivot) {
      return (
        <View key={l.name} style={StyleSheet.absoluteFill} pointerEvents="none">
          {image([0, 0])}
          {l.name === 'body' && !headHasPivot && pose.eyes && <Lids eyes={pose.eyes} k={k} origin={[0, 0]} blink={values.blink} />}
        </View>
      );
    }
    const v = values[l.name as keyof PuppetValues];
    return (
      <Animated.View
        key={l.name}
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (l.pivot[0] - origin[0]) * k,
          top: (l.pivot[1] - origin[1]) * k,
          width: 0,
          height: 0,
          transform: [{ rotate: rad(v) }],
        }}
      >
        {children}
        {image(l.pivot)}
        {l.name === 'head' && pose.eyes && !showHappy && <Lids eyes={pose.eyes} k={k} origin={l.pivot} blink={values.blink} />}
        {l.name === 'head' && showHappy && HAPPY_EYES && (
          <Image
            source={HAPPY_EYES.src}
            fadeDuration={0}
            style={{
              position: 'absolute',
              left: (HAPPY_EYES.at[0] - l.pivot[0]) * k,
              top: (HAPPY_EYES.at[1] - l.pivot[1]) * k,
              width: HAPPY_EYES.size[0] * k,
              height: HAPPY_EYES.size[1] * k,
            }}
          />
        )}
      </Animated.View>
    );
  };

  // Ears ride on the head, so turning the head never pulls them apart.
  const head = pose.layers.find((l) => l.name === 'head');
  const ears = pose.layers.filter(isEar);
  const rest = pose.layers.filter((l) => l !== head && !(head && isEar(l)));

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -pose.centerX * k,
        top: -pose.ground * k,
        width: 1200 * k,
        height: 1000 * k,
        opacity: visible ? 1 : 0,
      }}
    >
      {rest.map((l) => renderLayer(l))}
      {head && renderLayer(head, [0, 0], ears.map((e) => renderLayer(e, head.pivot)))}
      {pose.blink && (
        <Animated.Image
          source={pose.blink.src}
          fadeDuration={0}
          style={{
            position: 'absolute',
            left: pose.blink.at[0] * k,
            top: pose.blink.at[1] * k,
            width: pose.blink.size[0] * k,
            height: pose.blink.size[1] * k,
            opacity: values.blink.interpolate({ inputRange: [0, 0.5, 0.55, 1], outputRange: [0, 0, 1, 1] }),
          }}
        />
      )}
    </View>
  );
}

/** The puppet is drawn with its feet at (0, 0) of the parent. */
export const Puppet = memo(function Puppet({ pose, happy, k, values, art }: Props) {
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ translateY: Animated.multiply(values.oy, k) }] }}>
      {(Object.keys(art.poses) as PoseName[]).map((name) => (
        <PoseView key={name} name={name} k={k} values={values} happy={happy} visible={name === pose} art={art} />
      ))}
    </Animated.View>
  );
});
