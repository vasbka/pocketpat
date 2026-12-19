/** The player's choices for how the room itself looks. */

export interface RoomStyle {
  wall: WallColorId;
  pattern: WallPatternId;
  floor: FloorId;
  window: WindowId;
}

export const WALL_COLORS = {
  cream: { name: 'Cream', base: '#FBEFDC', trim: '#FFFDF8' },
  peach: { name: 'Peach', base: '#F7D9C4', trim: '#FFF6EE' },
  sage: { name: 'Sage', base: '#D9E6D3', trim: '#F8FBF5' },
  sky: { name: 'Sky', base: '#D6E5F2', trim: '#F7FBFF' },
  lilac: { name: 'Lilac', base: '#E6DBF0', trim: '#FBF8FF' },
  butter: { name: 'Butter', base: '#F8EBB8', trim: '#FFFCEE' },
  rose: { name: 'Rose', base: '#F5D3D8', trim: '#FFF5F6' },
} as const;
export type WallColorId = keyof typeof WALL_COLORS;

export const WALL_PATTERNS = {
  plain: { name: 'Plain' },
  dots: { name: 'Dots' },
  stripes: { name: 'Stripes' },
  panels: { name: 'Wood panels' },
  paws: { name: 'Paw prints' },
} as const;
export type WallPatternId = keyof typeof WALL_PATTERNS;

export const FLOORS = {
  honey: { name: 'Honey planks', kind: 'planks', a: '#E7B98C', b: '#DFAE80', line: '#C4875F' },
  oak: { name: 'Light oak', kind: 'planks', a: '#F0D7B4', b: '#E8CCA6', line: '#CDA57C' },
  walnut: { name: 'Walnut', kind: 'planks', a: '#B98563', b: '#AF7A59', line: '#8C5C40' },
  tiles: { name: 'Checker tiles', kind: 'tiles', a: '#FBF1E3', b: '#EFC9B3', line: '#D9B39C' },
  carpet: { name: 'Soft carpet', kind: 'carpet', a: '#CFDCC6', b: '#C5D3BB', line: '#A8BC9C' },
} as const;
export type FloorId = keyof typeof FLOORS;

export const WINDOWS = {
  classic: { name: 'Curtains' },
  arched: { name: 'Arched' },
  round: { name: 'Round' },
  tall: { name: 'Tall French' },
  shutters: { name: 'Shutters' },
} as const;
export type WindowId = keyof typeof WINDOWS;

export const DEFAULT_STYLE: RoomStyle = { wall: 'cream', pattern: 'dots', floor: 'honey', window: 'classic' };

/** Mixes two #rrggbb colours; t = 0 gives a, 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const c = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t);
  return `#${((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1)}`;
}
