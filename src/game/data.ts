import type { ActionKey, GameEvent, NeedKey, Species, Spot, TraitKey } from './types';

export const NEEDS: { key: NeedKey; label: string; emoji: string; color: string }[] = [
  { key: 'hunger', label: 'Hunger', emoji: '🍗', color: '#F4A259' },
  { key: 'energy', label: 'Energy', emoji: '⚡', color: '#F6D55C' },
  { key: 'fun', label: 'Fun', emoji: '🎾', color: '#8BC34A' },
  { key: 'hygiene', label: 'Hygiene', emoji: '🛁', color: '#5BC0EB' },
  { key: 'affection', label: 'Love', emoji: '💕', color: '#F28CB1' },
];

/** Points lost per in-game hour while awake. */
export const DECAY_PER_HOUR: Record<NeedKey, number> = {
  hunger: 8,
  energy: 6,
  fun: 10,
  hygiene: 4,
  affection: 7,
};

export const TRAITS: { key: TraitKey; label: string; emoji: string; blurb: string }[] = [
  { key: 'lazy', label: 'Lazy', emoji: '😴', blurb: 'Loves sleeping and comfy furniture' },
  { key: 'playful', label: 'Playful', emoji: '🤪', blurb: 'Always bringing you toys' },
  { key: 'curious', label: 'Curious', emoji: '🧐', blurb: 'Finds unusual things' },
  { key: 'affectionate', label: 'Affectionate', emoji: '🥰', blurb: 'Asks for attention a lot' },
  { key: 'independent', label: 'Independent', emoji: '😎', blurb: 'Happy on their own' },
  { key: 'foodie', label: 'Foodie', emoji: '🍔', blurb: 'Lives for snacks' },
  { key: 'mischievous', label: 'Mischievous', emoji: '😈', blurb: 'Causes funny chaos' },
  { key: 'intelligent', label: 'Intelligent', emoji: '🧠', blurb: 'Learns faster' },
  { key: 'brave', label: 'Brave', emoji: '🦁', blurb: 'Fearless explorer' },
  { key: 'shy', label: 'Shy', emoji: '🥺', blurb: 'Takes time to warm up' },
];

export const SPECIES: { key: Species; label: string; emoji: string; sound: string }[] = [
  { key: 'dog', label: 'Dog', emoji: '🐶', sound: 'Woof!' },
  { key: 'cat', label: 'Cat', emoji: '🐱', sound: 'Meow!' },
  { key: 'rabbit', label: 'Rabbit', emoji: '🐰', sound: '*nose wiggle*' },
  { key: 'hamster', label: 'Hamster', emoji: '🐹', sound: 'Squeak!' },
  { key: 'bird', label: 'Bird', emoji: '🐦', sound: 'Tweet!' },
];

export const ACTIONS: { key: ActionKey; label: string; emoji: string }[] = [
  { key: 'feed', label: 'Feed', emoji: '🍗' },
  { key: 'play', label: 'Play', emoji: '🎾' },
  { key: 'bathe', label: 'Bathe', emoji: '🛁' },
  { key: 'cuddle', label: 'Cuddle', emoji: '🤗' },
  { key: 'sleep', label: 'Sleep', emoji: '🌙' },
];

export const STAGES: { name: string; emoji: string; from: number }[] = [
  { name: 'Baby', emoji: '🍼', from: 1 },
  { name: 'Toddler', emoji: '🧸', from: 6 },
  { name: 'Junior', emoji: '🎾', from: 11 },
  { name: 'Teenager', emoji: '🎒', from: 21 },
  { name: 'Adult', emoji: '🐾', from: 36 },
  { name: 'Expert', emoji: '🏆', from: 51 },
  { name: 'Legendary', emoji: '👑', from: 76 },
];

/** Where things sit in the room, as fractions of the room's width and height. */
export const SPOTS: Record<Spot, { x: number; y: number; emoji: string; label: string }> = {
  window: { x: 0.2, y: 0.18, emoji: '🪟', label: 'window' },
  bed: { x: 0.18, y: 0.72, emoji: '🛏️', label: 'bed' },
  sofa: { x: 0.78, y: 0.42, emoji: '🛋️', label: 'sofa' },
  bowl: { x: 0.82, y: 0.8, emoji: '🥣', label: 'food bowl' },
  toys: { x: 0.5, y: 0.82, emoji: '🧸', label: 'toy box' },
  rug: { x: 0.5, y: 0.55, emoji: '🟫', label: 'rug' },
};

export const AWAY_HAPPENINGS: string[] = [
  '{name} napped in a sunbeam for three hours.',
  '{name} barked at a very suspicious leaf.',
  '{name} made friends with a pigeon at the window.',
  '{name} hid a sock somewhere. Nobody knows where.',
  '{name} practiced looking cute in the mirror.',
  '{name} rearranged the toy box. It is now "organized".',
  '{name} chased their own tail and won.',
  '{name} found a coin under the sofa!',
  '{name} watched the rain and thought deep thoughts.',
  '{name} tried to open the fridge. Almost succeeded.',
];

export const CARETAKER_LINES: string[] = [
  'Grandma Biscuit the caretaker kept {name} fed and cozy while you were away.',
  '{name} went on a little vacation at the caretaker\'s cottage and came back with stories.',
];

const pick = <T,>(arr: T[], rand: () => number): T => arr[Math.floor(rand() * arr.length)];

export const EVENTS: GameEvent[] = [
  {
    id: 'sock',
    emoji: '🧦',
    text: '{name} stole your sock and refuses to give it back!',
    weightTraits: ['mischievous', 'playful'],
    choices: [
      {
        label: 'Play tug-of-war',
        resolve: (p) => ({
          text: `${p.name} growls happily and wins. The sock is now a toy forever.`,
          needs: { fun: 25 },
          xp: 15,
          traits: { playful: 2 },
        }),
      },
      {
        label: 'Trade it for a treat',
        resolve: (p) => ({
          text: `${p.name} drops the sock instantly. A true negotiator.`,
          needs: { hunger: 10 },
          coins: 5,
          xp: 10,
          traits: { foodie: 2 },
        }),
      },
      {
        label: 'Ignore it',
        resolve: (p, r) =>
          r() < 0.5
            ? { text: `${p.name} brings the sock back, confused nobody chased them.`, xp: 5, traits: { mischievous: -1 } }
            : { text: `${p.name} buries the sock in the plant pot. Classic.`, needs: { hygiene: -10 }, xp: 5, traits: { mischievous: 2 } },
      },
    ],
  },
  {
    id: 'flowerpot',
    emoji: '🪴',
    text: 'CRASH! {name} knocked a flowerpot off the table and is staring at you.',
    weightTraits: ['mischievous', 'curious'],
    choices: [
      {
        label: 'Clean up together',
        resolve: (p) => ({
          text: `${p.name} "helps" by rolling in the soil. Bath time soon.`,
          needs: { hygiene: -20, fun: 10 },
          xp: 12,
        }),
      },
      {
        label: 'Gentle "no"',
        resolve: (p) =>
          p.traits.shy > 50
            ? { text: `${p.name} hides behind the sofa, very sorry.`, needs: { affection: -5 }, xp: 10, traits: { mischievous: -2 } }
            : { text: `${p.name} gives you the most innocent look in history.`, xp: 10, traits: { mischievous: -1 } },
      },
      {
        label: 'Take a photo first',
        resolve: (p) => ({
          text: `Perfect shot. ${p.name} poses next to the evidence.`,
          hearts: 1,
          xp: 8,
        }),
      },
    ],
  },
  {
    id: 'box',
    emoji: '📦',
    text: '{name} climbed into an empty cardboard box and won\'t come out.',
    weightTraits: ['lazy', 'curious'],
    choices: [
      {
        label: 'Let them nap',
        resolve: (p) => ({ text: `${p.name} falls asleep instantly. Best bed ever.`, needs: { energy: 30 }, xp: 8, traits: { lazy: 2 } }),
      },
      {
        label: 'Draw windows on it',
        resolve: (p) => ({ text: `The box is now ${p.name}'s castle. Royalty.`, needs: { fun: 20 }, xp: 12, hearts: 1 }),
      },
    ],
  },
  {
    id: 'mirror',
    emoji: '🪞',
    text: '{name} just discovered their reflection in the mirror!',
    weightTraits: ['curious', 'brave'],
    choices: [
      {
        label: 'Introduce them',
        resolve: (p) =>
          p.traits.brave > 50
            ? { text: `${p.name} challenges the stranger. It's a draw.`, needs: { fun: 15 }, xp: 15, traits: { brave: 2 } }
            : { text: `${p.name} sniffs politely. A new friend!`, needs: { fun: 10, affection: 10 }, xp: 12 },
      },
      {
        label: 'Cover the mirror',
        resolve: (p) => ({ text: `${p.name} checks behind the cover for 10 minutes.`, xp: 8, traits: { curious: 2 } }),
      },
    ],
  },
  {
    id: 'gift',
    emoji: '🎁',
    text: '{name} brings you a mysterious gift and drops it at your feet.',
    weightTraits: ['affectionate', 'curious'],
    choices: [
      {
        label: 'Open it',
        resolve: (p, r) => {
          const found = pick(['a shiny coin', 'a very old cookie', 'a feather', 'a tiny crown (!)'], r);
          return { text: `It's ${found}. ${p.name} is extremely proud.`, coins: 15, hearts: 1, xp: 12 };
        },
      },
      {
        label: 'Praise them a lot',
        resolve: (p) => ({ text: `${p.name} wiggles with pride.`, needs: { affection: 20 }, hearts: 2, xp: 10, traits: { affectionate: 2 } }),
      },
    ],
  },
  {
    id: 'pizza',
    emoji: '🍕',
    text: '{name} sat on your phone and accidentally ordered 50 virtual pizzas.',
    weightTraits: ['mischievous', 'foodie'],
    choices: [
      {
        label: 'Throw a pizza party',
        resolve: (p) => ({ text: `${p.name} eats slice after slice. Zero regrets.`, needs: { hunger: 40, fun: 20, hygiene: -15 }, coins: -10, xp: 20, traits: { foodie: 3 } }),
      },
      {
        label: 'Cancel the order',
        resolve: (p) => ({ text: `${p.name} watches the delivery driver leave. Devastated.`, needs: { fun: -10 }, xp: 8 }),
      },
    ],
  },
  {
    id: 'breakfast',
    emoji: '🍳',
    text: '{name} is trying to cook breakfast. There is flour everywhere.',
    weightTraits: ['foodie', 'intelligent'],
    choices: [
      {
        label: 'Help them cook',
        resolve: (p) =>
          p.traits.intelligent > 50
            ? { text: `Against all odds, ${p.name} made a decent pancake!`, needs: { hunger: 25 }, xp: 20, coins: 5, traits: { intelligent: 2 } }
            : { text: `${p.name} made... something. You both eat it bravely.`, needs: { hunger: 15, fun: 15 }, xp: 15 },
      },
      {
        label: 'Gently take over',
        resolve: (p) => ({ text: `${p.name} supervises from the counter. Head chef energy.`, needs: { hunger: 20 }, xp: 10 }),
      },
    ],
  },
  {
    id: 'vacuum',
    emoji: '🤖',
    text: 'The robot vacuum turned on. {name} is NOT okay with this.',
    weightTraits: ['shy', 'brave'],
    choices: [
      {
        label: 'Comfort them',
        resolve: (p) => ({ text: `${p.name} hides in your arms until it's over.`, needs: { affection: 20 }, hearts: 1, xp: 10, traits: { shy: 1 } }),
      },
      {
        label: 'Encourage bravery',
        resolve: (p) =>
          p.traits.brave > 40
            ? { text: `${p.name} chases the vacuum away. Hero of the house!`, needs: { fun: 20 }, xp: 18, traits: { brave: 3, shy: -2 } }
            : { text: `${p.name} takes one step forward, then two back. Progress!`, xp: 12, traits: { brave: 2 } },
      },
    ],
  },
  {
    id: 'redecorate',
    emoji: '🛋️',
    text: '{name} secretly redecorated the room. The cushions are... somewhere.',
    weightTraits: ['mischievous', 'independent'],
    choices: [
      {
        label: 'Love the new look',
        resolve: (p) => ({ text: `${p.name} accepts your compliments as an interior designer.`, needs: { fun: 15, affection: 10 }, xp: 12, traits: { independent: 1 } }),
      },
      {
        label: 'Put it all back',
        resolve: (p) => ({ text: `${p.name} watches you, already planning the next redesign.`, xp: 8, traits: { mischievous: 1 } }),
      },
    ],
  },
  {
    id: 'zoomies',
    emoji: '💨',
    text: '{name} suddenly has the zoomies! Laps around the room at full speed.',
    weightTraits: ['playful'],
    choices: [
      {
        label: 'Join the zoomies',
        resolve: (p) => ({ text: `You and ${p.name} collapse on the rug, exhausted and happy.`, needs: { fun: 30, energy: -15 }, hearts: 1, xp: 15 }),
      },
      {
        label: 'Watch and cheer',
        resolve: (p) => ({ text: `${p.name} does a victory lap just for you.`, needs: { fun: 15 }, xp: 10 }),
      },
    ],
  },
];
