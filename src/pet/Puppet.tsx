/**
 * Draws the layered 2.5D pet. Every pose is mounted once and only the current
 * one is visible, so pose swaps never wait for an image to load. Motion comes
 * from Animated values that the room's frame loop sets directly, so animating
 * does not re-render React.
 */
import { memo } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { FUR, HAPPY_HEAD, LINE, POSES, type Layer, type PoseName } from './rig';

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

function PoseView({ name, k, values, happy, visible }: { name: PoseName; k: number; values: PuppetValues; happy: boolean; visible: boolean }) {
  const pose = POSES[name];
  const headHasPivot = pose.layers.some((l) => l.name === 'head');
  const showHappy = happy && name === 'front';

  const renderLayer = (l: Layer) => {
    const src = l.name === 'head' && showHappy ? HAPPY_HEAD : l.src;
    const image = (origin: [number, number]) => (
      <Image
        source={src}
        fadeDuration={0}
        style={{ position: 'absolute', left: (l.at[0] - origin[0]) * k, top: (l.at[1] - origin[1]) * k, width: l.size[0] * k, height: l.size[1] * k }}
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
        style={{ position: 'absolute', left: l.pivot[0] * k, top: l.pivot[1] * k, width: 0, height: 0, transform: [{ rotate: rad(v) }] }}
      >
        {image(l.pivot)}
        {l.name === 'head' && pose.eyes && !showHappy && <Lids eyes={pose.eyes} k={k} origin={l.pivot} blink={values.blink} />}
      </Animated.View>
    );
  };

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
      {pose.layers.map(renderLayer)}
    </View>
  );
}

/** The puppet is drawn with its feet at (0, 0) of the parent. */
export const Puppet = memo(function Puppet({ pose, happy, k, values }: Props) {
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ translateY: Animated.multiply(values.oy, k) }] }}>
      {(Object.keys(POSES) as PoseName[]).map((name) => (
        <PoseView key={name} name={name} k={k} values={values} happy={happy} visible={name === pose} />
      ))}
    </Animated.View>
  );
});
