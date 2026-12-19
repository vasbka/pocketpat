import type { ServerArt } from '../pet/art';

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
