/**
 * A pet's art set: one Pose per PoseName, plus a small avatar. The built-in Bichon
 * is the stand-in; pets drawn from a photo get their art from the pet-art server
 * (server/pipeline.py writes art.json in the same pixel units as the Bichon rig).
 */
import { createContext, useContext } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { HAPPY_EYES, HAPPY_HEAD, POSES, type Layer, type LayerName, type Pose, type PoseName } from './rig';

export interface PetArt {
  poses: Record<PoseName, Pose>;
  avatar: ImageSourcePropType;
  /** Closed happy eyes over the front pose's head, when the art has them. */
  happyEyes?: typeof HAPPY_EYES;
}

export const BICHON_ART: PetArt = { poses: POSES, avatar: HAPPY_HEAD, happyEyes: HAPPY_EYES };

/** The art.json the server sends, with image URLs. Kept as-is in the save. */
export interface ServerArt {
  version: 1;
  avatar: string;
  poses: Partial<
    Record<
      'q34' | 'front' | 'side' | 'sleep' | 'play',
      {
        ground: number;
        centerX: number;
        headTop: number;
        layers: { name: LayerName; src: string; at: [number, number]; size: [number, number]; pivot?: [number, number] }[];
        blink?: { src: string; at: [number, number]; size: [number, number] };
      }
    >
  >;
}

/** Turns the server's art into a full PetArt, filling poses the sheet doesn't have. */
export function artFromServer(s: ServerArt): PetArt {
  const conv = (p: NonNullable<ServerArt['poses']['q34']>): Pose => ({
    ground: p.ground,
    centerX: p.centerX,
    headTop: p.headTop,
    layers: p.layers.map((l): Layer => ({ name: l.name, src: { uri: l.src }, at: l.at, size: l.size, pivot: l.pivot })),
    blink: p.blink && { src: { uri: p.blink.src }, at: p.blink.at, size: p.blink.size },
  });
  const q34 = conv(s.poses.q34!);
  const get = (k: keyof ServerArt['poses'], fallback: Pose) => (s.poses[k] ? conv(s.poses[k]!) : fallback);
  const play = get('play', q34);
  return {
    poses: {
      q34,
      front: get('front', q34),
      side: get('side', q34),
      sleep: get('sleep', q34),
      play,
      // No leap or eating drawings yet: the leap is the standing pose in the air,
      // and the low play crouch reads as nosing into the bowl.
      jump: q34,
      eat: play,
    },
    avatar: { uri: s.avatar },
  };
}

/** Every image URL in an art set, for prefetching. */
export function artUrls(s: ServerArt): string[] {
  const urls = [s.avatar];
  for (const p of Object.values(s.poses)) {
    if (!p) continue;
    for (const l of p.layers) urls.push(l.src);
    if (p.blink) urls.push(p.blink.src);
  }
  return urls;
}

export const ArtContext = createContext<PetArt>(BICHON_ART);
export const useArt = () => useContext(ArtContext);
