/**
 * The soft plush furniture catalogue: 30 items, painted in the same style as the pet.
 * Images are cut-outs on transparency; `aspect` is width / height of the image.
 * Prices are placeholders until the economy is tuned (0 = starter item).
 */
import type { ImageSourcePropType } from 'react-native';

/* eslint-disable @typescript-eslint/no-require-imports */

export type FurnitureSlot = 'floor' | 'wall' | 'rug';

export interface FurnitureItem {
  id: string;
  name: string;
  slot: FurnitureSlot;
  price: number;
  aspect: number;
  image: ImageSourcePropType;
}

export const FURNITURE: FurnitureItem[] = [
  { id: 'pet_bed', name: 'Plush pet bed', slot: 'floor', price: 0, aspect: 1.217, image: require('../../assets/furniture/pet_bed.webp') },
  { id: 'sofa', name: 'Peach sofa', slot: 'floor', price: 120, aspect: 1.017, image: require('../../assets/furniture/sofa.webp') },
  { id: 'food_bowl_full', name: 'Peach food bowl', slot: 'floor', price: 0, aspect: 1.238, image: require('../../assets/furniture/food_bowl_full.webp') },
  { id: 'floor_lamp', name: 'Sage floor lamp', slot: 'floor', price: 60, aspect: 0.377, image: require('../../assets/furniture/floor_lamp.webp') },
  { id: 'rug_round', name: 'Braided rug', slot: 'rug', price: 40, aspect: 1.616, image: require('../../assets/furniture/rug_round.webp') },
  { id: 'plant_tall', name: 'Leafy plant', slot: 'floor', price: 35, aspect: 0.606, image: require('../../assets/furniture/plant_tall.webp') },
  { id: 'toy_basket', name: 'Toy basket', slot: 'floor', price: 0, aspect: 1.110, image: require('../../assets/furniture/toy_basket.webp') },
  { id: 'armchair', name: 'Peach armchair', slot: 'floor', price: 90, aspect: 0.903, image: require('../../assets/furniture/armchair.webp') },
  { id: 'stool', name: 'Cream stool', slot: 'floor', price: 25, aspect: 0.850, image: require('../../assets/furniture/stool.webp') },
  { id: 'side_table', name: 'Round side table', slot: 'floor', price: 30, aspect: 0.932, image: require('../../assets/furniture/side_table.webp') },
  { id: 'bookshelf', name: 'Little bookshelf', slot: 'floor', price: 70, aspect: 0.692, image: require('../../assets/furniture/bookshelf.webp') },
  { id: 'water_bowl', name: 'Water bowl', slot: 'floor', price: 15, aspect: 1.138, image: require('../../assets/furniture/water_bowl.webp') },
  { id: 'cat_tree', name: 'Cat tree', slot: 'floor', price: 110, aspect: 0.692, image: require('../../assets/furniture/cat_tree.webp') },
  { id: 'dog_house', name: 'Dog house', slot: 'floor', price: 150, aspect: 1.060, image: require('../../assets/furniture/dog_house.webp') },
  { id: 'pouf', name: 'Knitted pouf', slot: 'floor', price: 45, aspect: 1.245, image: require('../../assets/furniture/pouf.webp') },
  { id: 'toy_chest', name: 'Toy chest', slot: 'floor', price: 80, aspect: 1.115, image: require('../../assets/furniture/toy_chest.webp') },
  { id: 'wardrobe', name: 'Sage wardrobe', slot: 'floor', price: 130, aspect: 0.673, image: require('../../assets/furniture/wardrobe.webp') },
  { id: 'coffee_table', name: 'Coffee table', slot: 'floor', price: 55, aspect: 1.373, image: require('../../assets/furniture/coffee_table.webp') },
  { id: 'beanbag', name: 'Beanbag', slot: 'floor', price: 65, aspect: 1.046, image: require('../../assets/furniture/beanbag.webp') },
  { id: 'cactus', name: 'Tiny cactus', slot: 'floor', price: 20, aspect: 0.689, image: require('../../assets/furniture/cactus.webp') },
  { id: 'standing_mirror', name: 'Standing mirror', slot: 'floor', price: 75, aspect: 0.602, image: require('../../assets/furniture/standing_mirror.webp') },
  { id: 'tv_stand', name: 'Retro TV', slot: 'floor', price: 140, aspect: 0.823, image: require('../../assets/furniture/tv_stand.webp') },
  { id: 'fireplace', name: 'Cosy fireplace', slot: 'floor', price: 200, aspect: 0.945, image: require('../../assets/furniture/fireplace.webp') },
  { id: 'rocking_horse', name: 'Rocking horse', slot: 'floor', price: 95, aspect: 1.022, image: require('../../assets/furniture/rocking_horse.webp') },
  { id: 'wall_picture', name: 'Hills picture', slot: 'wall', price: 30, aspect: 0.997, image: require('../../assets/furniture/wall_picture.webp') },
  { id: 'wall_shelf', name: 'Wall shelf', slot: 'wall', price: 35, aspect: 1.327, image: require('../../assets/furniture/wall_shelf.webp') },
  { id: 'wall_clock', name: 'Wall clock', slot: 'wall', price: 30, aspect: 0.998, image: require('../../assets/furniture/wall_clock.webp') },
  { id: 'wall_mirror', name: 'Round mirror', slot: 'wall', price: 40, aspect: 0.997, image: require('../../assets/furniture/wall_mirror.webp') },
  { id: 'window', name: 'Curtained window', slot: 'wall', price: 60, aspect: 1.088, image: require('../../assets/furniture/window.webp') },
  { id: 'fairy_lights', name: 'Fairy lights', slot: 'wall', price: 25, aspect: 1.203, image: require('../../assets/furniture/fairy_lights.webp') },
];

/** Extra images that go with catalogue items (bed front rim, empty bowl). */
export const FURNITURE_PARTS = {
  bedFront: require('../../assets/furniture/pet_bed_front.webp') as ImageSourcePropType,
  bowlEmpty: require('../../assets/furniture/food_bowl_empty.webp') as ImageSourcePropType,
};

export const furnitureById = (id: string) => FURNITURE.find((f) => f.id === id);
