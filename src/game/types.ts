import type { ServerArt } from '../pet/art';
import type { RoomStyle } from '../room/styles';
import type { Wall } from '../room/space';

export type NeedKey = 'hunger' | 'energy' | 'fun' | 'hygiene' | 'affection';

export type Needs = Record<NeedKey, number>;

export type TraitKey =
  | 'lazy'
  | 'playful'
  | 'curious'
  | 'affectionate'
  | 'independent'
  | 'foodie'
  | 'mischievous'
  | 'intelligent'
  | 'brave'
  | 'shy';

export type Traits = Record<TraitKey, number>;

export type Species = 'dog' | 'cat' | 'rabbit' | 'hamster' | 'bird';

export type ActionKey = 'feed' | 'sleep' | 'play' | 'bathe' | 'cuddle';

export type Mood =
  | 'ecstatic'
  | 'happy'
  | 'content'
  | 'hungry'
  | 'sleepy'
  | 'bored'
  | 'dirty'
  | 'lonely'
  | 'sleeping';

export type Spot = 'bed' | 'sofa' | 'bowl' | 'toys' | 'rug' | 'window';

export interface LogEntry {
  at: number;
  text: string;
}

export interface Pet {
  name: string;
  species: Species;
  photoUri: string | null;
  /** This pet's own drawn art from the pet-art server; the Bichon stands in when missing. */
  art?: ServerArt | null;
  /** The server's id for this pet's drawing. */
  artId?: string | null;
  traits: Traits;
  needs: Needs;
  asleep: boolean;
  level: number;
  xp: number;
  spot: Spot;
  /** Remembers the last bath refusal so the second try works. */
  bathRefusedAt: number;
}

export interface GameState {
  version: 1;
  pet: Pet;
  coins: number;
  hearts: number;
  createdAt: number;
  lastTick: number;
  /** Game-time ms until the next random event roll. */
  nextEventIn: number;
  pendingEventId: string | null;
  log: LogEntry[];
  seenEvents: string[];
  /** The pet's room: its look and the furniture in it. Missing until the player designs it. */
  home?: HomeState;
}

/** One bought item standing in the room. */
export interface PlacedItem {
  uid: string;
  id: string;
  /** Floor position (floor and rug items), metres on the floor plan. */
  u: number;
  v: number;
  /** Wall items: which wall, how far along it and how high (centre), metres. */
  wall?: Wall;
  s?: number;
  h?: number;
}

export interface HomeState {
  style: RoomStyle;
  items: PlacedItem[];
  /** Bought items that are not in the room right now. */
  stored: string[];
  /** Where the window's centre is along the left wall, metres. */
  windowAt: number;
  nextUid: number;
}

export interface Reaction {
  text: string;
  emoji: string;
  ok: boolean;
}

export interface EventChoice {
  label: string;
  /** Returns the outcome text and effects for this pet. */
  resolve: (pet: Pet, rand: () => number) => EventOutcome;
}

export interface EventOutcome {
  text: string;
  coins?: number;
  hearts?: number;
  xp?: number;
  needs?: Partial<Needs>;
  traits?: Partial<Traits>;
}

export interface GameEvent {
  id: string;
  emoji: string;
  /** Use {name} for the pet's name. */
  text: string;
  choices: EventChoice[];
  /** Traits that make this event more likely. */
  weightTraits?: TraitKey[];
}

export interface NewPetOptions {
  name: string;
  species: Species;
  photoUri: string | null;
  traits: TraitKey[];
  art?: ServerArt | null;
  artId?: string | null;
}

export interface AwaySummary {
  hours: number;
  caretaker: boolean;
  happenings: string[];
  coinsFound: number;
}
