/**
 * The living room backdrop: a painted soft plush room corner (two walls meeting at
 * CORNER, wooden floor), seen from above at three-quarters like a dollhouse, with
 * light and night overlays on top. Wall decor is drawn on top as props.
 * Room units: 400 x 520. The painting covers x 0..400, y -194..520, so tall phones
 * still see wall above the room's usual top edge.
 */
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

/* eslint-disable @typescript-eslint/no-require-imports */
const ROOM_ART = require('../../../assets/room/living_room.webp');

/** Painted area in room units. */
const ART_TOP = -194;
const ART_H = 520 - ART_TOP;
/** The colour at the top of the painted wall, used above it on very tall screens. */
const WALL_TOP = '#FCF4E3';

/** Where the two walls meet the floor, and how steeply each wall's base line falls away. */
export const CORNER = { x: 167, y: 170 } as const;
export const WALL_SLOPE = { left: 0.563, right: 0.652 } as const;

/** `extra` is how many units of wall to show above the room's usual top edge. */
export function RoomBackground({ night, dim, extra = 0 }: { night: boolean; dim: boolean; extra?: number }) {
  const top = -Math.ceil(extra) - 2;
  const glow = night || dim;
  const [w, setW] = useState(0);
  return (
    <View style={styles.box} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && <Image source={ROOM_ART} style={[styles.art, { width: w, height: (w * ART_H) / 400 }]} resizeMode="stretch" />}
      <Svg style={StyleSheet.absoluteFill} viewBox={`0 ${top} 400 ${520 - top}`} preserveAspectRatio="xMidYMax slice">
        <Defs>
          <RadialGradient id="lamp" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#FFE3A3" stopOpacity={glow ? 0.75 : 0.35} />
            <Stop offset="1" stopColor="#FFE3A3" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="vignette" cx="0.5" cy="0.45" r="0.75">
            <Stop offset="0.6" stopColor="#5a3b2b" stopOpacity={0} />
            <Stop offset="1" stopColor="#5a3b2b" stopOpacity={0.22} />
          </RadialGradient>
        </Defs>
        {/* warm pool of light around the floor lamp (the lamp itself is a furniture prop) */}
        <Ellipse cx={175} cy={150} rx={70} ry={70} fill="url(#lamp)" />
        {glow && <Rect x={0} y={top} width={400} height={520 - top} fill="#1F2A55" opacity={night ? 0.28 : 0.16} />}
        {glow && <Ellipse cx={175} cy={120} rx={90} ry={90} fill="url(#lamp)" />}
        <Rect x={0} y={top} width={400} height={520 - top} fill="url(#vignette)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, backgroundColor: WALL_TOP },
  art: { position: 'absolute', left: 0, bottom: 0 },
});
