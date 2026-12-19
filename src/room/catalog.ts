/**
 * What can be bought for the room, with real sizes in metres so everything sits
 * in the room at the right scale. Pure data (no images) so game logic and tests
 * can use it; the painted images are in src/game/furniture.ts.
 */
import type { Species } from '../game/types';

/** The three things every pet needs first. */
export type Essential = 'bed' | 'bowl' | 'toilet';
export const ESSENTIALS: Essential[] = ['bed', 'bowl', 'toilet'];

export type ShopSection = 'essentials' | 'furniture' | 'decor' | 'wall';

export interface CatalogItem {
  id: string;
  name: string;
  price: number;
  section: ShopSection;
  /** Which of the essentials this item counts as. */
  essential?: Essential;
  /** Only suggested for these species (still buyable by everyone). */
  for?: Species[];
  /** floor: stands on the floor. rug: lies flat, the pet walks over it. wall: hangs on a wall. */
  slot: 'floor' | 'rug' | 'wall';
  /** Width of the picture in metres when it stands at the front of the room. */
  size: number;
  /** Floor footprint along u and v, metres (floor and rug items). */
  fp?: [number, number];
  /** Where the floor point sits inside the picture, as a fraction of its height (from the top). */
  anchorY?: number;
  /** Height of the item's centre on the wall, metres (wall items). */
  mount?: number;
  /** The pet can walk into it (bed, litter box), so it does not block walking. */
  enter?: boolean;
  /** Drawn in code in true perspective instead of a painted picture. */
  vector?: 'litter_box' | 'potty_pad';
  /** Where the item likes to go when first bought (floor plan, metres). */
  prefer?: [number, number];
}

const F = (o: CatalogItem) => o;

export const CATALOG: CatalogItem[] = [
  // Essentials
  F({ id: 'pet_bed', name: 'Plush pet bed', price: 40, section: 'essentials', essential: 'bed', slot: 'floor', size: 1.2, fp: [1.0, 1.0], anchorY: 0.7, enter: true, prefer: [1.2, 0.9] }),
  F({ id: 'dog_house', name: 'Dog house', price: 90, section: 'essentials', essential: 'bed', for: ['dog'], slot: 'floor', size: 1.1, fp: [0.95, 0.95], anchorY: 0.9, enter: true, prefer: [1.0, 0.8] }),
  F({ id: 'cat_tree', name: 'Cat tree with nook', price: 90, section: 'essentials', essential: 'bed', for: ['cat'], slot: 'floor', size: 0.85, fp: [0.6, 0.6], anchorY: 0.95, enter: true, prefer: [0.7, 0.7] }),
  F({ id: 'food_bowl_full', name: 'Peach food bowl', price: 20, section: 'essentials', essential: 'bowl', slot: 'floor', size: 0.42, fp: [0.36, 0.36], anchorY: 0.82, prefer: [3.4, 1.0] }),
  F({ id: 'potty_pad', name: 'Potty pad', price: 25, section: 'essentials', essential: 'toilet', for: ['dog'], slot: 'rug', size: 0.8, fp: [0.7, 0.7], vector: 'potty_pad', prefer: [0.6, 3.6] }),
  F({ id: 'litter_box', name: 'Litter box', price: 25, section: 'essentials', essential: 'toilet', for: ['cat'], slot: 'floor', size: 0.7, fp: [0.62, 0.48], vector: 'litter_box', enter: true, prefer: [0.6, 3.6] }),

  // Furniture
  F({ id: 'water_bowl', name: 'Water bowl', price: 15, section: 'furniture', slot: 'floor', size: 0.38, fp: [0.34, 0.34], anchorY: 0.82, prefer: [3.0, 0.8] }),
  F({ id: 'toy_basket', name: 'Toy basket', price: 35, section: 'furniture', slot: 'floor', size: 0.55, fp: [0.5, 0.45], anchorY: 0.88, prefer: [0.6, 2.4] }),
  F({ id: 'sofa', name: 'Peach sofa', price: 120, section: 'furniture', slot: 'floor', size: 1.6, fp: [0.9, 1.5], anchorY: 0.93, prefer: [0.6, 2.2] }),
  F({ id: 'armchair', name: 'Peach armchair', price: 90, section: 'furniture', slot: 'floor', size: 1.0, fp: [0.8, 0.8], anchorY: 0.93, prefer: [2.6, 0.6] }),
  F({ id: 'beanbag', name: 'Beanbag', price: 65, section: 'furniture', slot: 'floor', size: 0.9, fp: [0.75, 0.75], anchorY: 0.9 }),
  F({ id: 'pouf', name: 'Knitted pouf', price: 45, section: 'furniture', slot: 'floor', size: 0.6, fp: [0.5, 0.5], anchorY: 0.88 }),
  F({ id: 'stool', name: 'Cream stool', price: 25, section: 'furniture', slot: 'floor', size: 0.45, fp: [0.4, 0.4], anchorY: 0.92 }),
  F({ id: 'coffee_table', name: 'Coffee table', price: 55, section: 'furniture', slot: 'floor', size: 1.1, fp: [0.7, 0.9], anchorY: 0.85 }),
  F({ id: 'side_table', name: 'Round side table', price: 30, section: 'furniture', slot: 'floor', size: 0.55, fp: [0.45, 0.45], anchorY: 0.93 }),
  F({ id: 'bookshelf', name: 'Little bookshelf', price: 70, section: 'furniture', slot: 'floor', size: 0.9, fp: [0.4, 0.85], anchorY: 0.95, prefer: [0.3, 1.5] }),
  F({ id: 'wardrobe', name: 'Sage wardrobe', price: 130, section: 'furniture', slot: 'floor', size: 1.1, fp: [0.55, 1.0], anchorY: 0.96, prefer: [0.35, 1.2] }),
  F({ id: 'toy_chest', name: 'Toy chest', price: 80, section: 'furniture', slot: 'floor', size: 0.85, fp: [0.5, 0.8], anchorY: 0.88 }),
  F({ id: 'tv_stand', name: 'Retro TV', price: 140, section: 'furniture', slot: 'floor', size: 0.9, fp: [0.55, 0.85], anchorY: 0.95, prefer: [0.35, 2.0] }),
  F({ id: 'fireplace', name: 'Cosy fireplace', price: 200, section: 'furniture', slot: 'floor', size: 1.4, fp: [0.5, 1.3], anchorY: 0.95, prefer: [0.3, 1.8] }),
  F({ id: 'rocking_horse', name: 'Rocking horse', price: 95, section: 'furniture', slot: 'floor', size: 0.85, fp: [0.7, 0.5], anchorY: 0.9 }),
  F({ id: 'standing_mirror', name: 'Standing mirror', price: 75, section: 'furniture', slot: 'floor', size: 0.6, fp: [0.4, 0.4], anchorY: 0.96 }),

  // Plants, lamps and rugs
  F({ id: 'rug_round', name: 'Braided rug', price: 40, section: 'decor', slot: 'rug', size: 2.3, fp: [1.9, 1.9], prefer: [2.6, 2.6] }),
  F({ id: 'floor_lamp', name: 'Sage floor lamp', price: 60, section: 'decor', slot: 'floor', size: 0.55, fp: [0.35, 0.35], anchorY: 0.97, prefer: [0.35, 0.35] }),
  F({ id: 'plant_tall', name: 'Leafy plant', price: 35, section: 'decor', slot: 'floor', size: 0.8, fp: [0.5, 0.5], anchorY: 0.96, prefer: [4.6, 0.4] }),
  F({ id: 'cactus', name: 'Tiny cactus', price: 20, section: 'decor', slot: 'floor', size: 0.4, fp: [0.3, 0.3], anchorY: 0.95 }),

  // Wall decor
  F({ id: 'wall_picture', name: 'Hills picture', price: 30, section: 'wall', slot: 'wall', size: 0.6, mount: 1.65 }),
  F({ id: 'wall_clock', name: 'Wall clock', price: 30, section: 'wall', slot: 'wall', size: 0.45, mount: 1.95 }),
  F({ id: 'wall_mirror', name: 'Round mirror', price: 40, section: 'wall', slot: 'wall', size: 0.6, mount: 1.6 }),
  F({ id: 'wall_shelf', name: 'Wall shelf', price: 35, section: 'wall', slot: 'wall', size: 0.8, mount: 1.5 }),
  F({ id: 'fairy_lights', name: 'Fairy lights', price: 25, section: 'wall', slot: 'wall', size: 1.4, mount: 2.3 }),
];

export const catalogItem = (id: string) => CATALOG.find((c) => c.id === id);

/** Coins a new player starts with: enough for the three essentials and a little left over. */
export const STARTING_COINS = 120;
