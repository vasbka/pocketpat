import {
  AWAY_HAPPENINGS,
  CARETAKER_LINES,
  DECAY_PER_HOUR,
  EVENTS,
  SPECIES,
  STAGES,
  TRAITS,
} from './data';
import type {
  ActionKey,
  AwaySummary,
  EventOutcome,
  GameEvent,
  GameState,
  Mood,
  NeedKey,
  Needs,
  Pet,
  Reaction,
  Species,
  Spot,
  TraitKey,
  Traits,
} from './types';

export const HOUR = 60 * 60 * 1000;
export const MAX_LEVEL = 100;
/** Needs never drop below this while a caretaker is looking after the pet. */
const CARETAKER_FLOOR = 35;
/** Absences longer than this hand the pet to the caretaker. */
const CARETAKER_AFTER = 24 * HOUR;
/** In-game time between random event rolls. */
const EVENT_MIN = 20 * 60 * 1000;
const EVENT_MAX = 60 * 60 * 1000;

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const fill = (s: string, pet: Pet) => s.replaceAll('{name}', pet.name);

export function xpForLevel(level: number): number {
  return 40 + level * 20;
}

export function stageFor(level: number) {
  let stage = STAGES[0];
  for (const s of STAGES) if (level >= s.from) stage = s;
  return stage;
}

export function speciesInfo(species: Species) {
  return SPECIES.find((s) => s.key === species) ?? SPECIES[0];
}

/** Builds a trait profile: picked traits are strong, the rest are low and random. */
export function makeTraits(picked: TraitKey[], rand: () => number = Math.random): Traits {
  const strengths = [90, 75, 60];
  const traits = {} as Traits;
  for (const t of TRAITS) {
    const idx = picked.indexOf(t.key);
    traits[t.key] = idx >= 0 ? strengths[idx] ?? 55 : Math.round(10 + rand() * 30);
  }
  return traits;
}

export function newGame(
  opts: { name: string; species: Species; photoUri: string | null; traits: TraitKey[] },
  now: number,
): GameState {
  return {
    version: 1,
    pet: {
      name: opts.name.trim() || 'Buddy',
      species: opts.species,
      photoUri: opts.photoUri,
      traits: makeTraits(opts.traits),
      needs: { hunger: 70, energy: 80, fun: 60, hygiene: 90, affection: 60 },
      asleep: false,
      level: 1,
      xp: 0,
      spot: 'rug',
      bathRefusedAt: 0,
    },
    coins: 50,
    hearts: 0,
    createdAt: now,
    lastTick: now,
    nextEventIn: 3 * 60 * 1000,
    pendingEventId: null,
    log: [{ at: now, text: `${opts.name.trim() || 'Buddy'} arrived in a cardboard box with a blanket, a toy and a welcome letter.` }],
    seenEvents: [],
  };
}

/** Per-need decay multiplier from personality. */
function decayMultiplier(key: NeedKey, t: Traits): number {
  const w = (v: number) => v / 100;
  switch (key) {
    case 'hunger':
      return 1 + 0.3 * w(t.foodie);
    case 'energy':
      return 1 + 0.3 * w(t.playful) - 0.2 * w(t.lazy);
    case 'fun':
      return 1 + 0.3 * w(t.playful) + 0.2 * w(t.curious) - 0.2 * w(t.lazy);
    case 'affection':
      return 1 + 0.3 * w(t.affectionate) - 0.3 * w(t.independent);
    default:
      return 1;
  }
}

/** Advances needs by `ms` of game time. Pure; returns new needs. */
export function decayNeeds(pet: Pet, ms: number, floor = 0): Needs {
  const hours = ms / HOUR;
  const next = { ...pet.needs };
  for (const key of Object.keys(next) as NeedKey[]) {
    let delta = -DECAY_PER_HOUR[key] * decayMultiplier(key, pet.traits) * hours;
    if (key === 'energy' && pet.asleep) delta = 25 * hours; // resting recharges
    if (pet.asleep && key !== 'energy') delta *= 0.4; // sleeping slows everything else
    next[key] = clamp(Math.max(Math.min(pet.needs[key], floor), next[key] + delta));
  }
  return next;
}

export function moodOf(pet: Pet): Mood {
  if (pet.asleep) return 'sleeping';
  const n = pet.needs;
  const lowest = (Object.keys(n) as NeedKey[]).reduce((a, b) => (n[a] <= n[b] ? a : b));
  if (n[lowest] < 30) {
    return ({ hunger: 'hungry', energy: 'sleepy', fun: 'bored', hygiene: 'dirty', affection: 'lonely' } as const)[lowest];
  }
  const avg = (n.hunger + n.energy + n.fun + n.hygiene + n.affection) / 5;
  if (avg >= 80) return 'ecstatic';
  if (avg >= 60) return 'happy';
  return 'content';
}

export const MOOD_INFO: Record<Mood, { emoji: string; label: string }> = {
  ecstatic: { emoji: '🤩', label: 'Over the moon' },
  happy: { emoji: '😊', label: 'Happy' },
  content: { emoji: '🙂', label: 'Content' },
  hungry: { emoji: '😋', label: 'Hungry' },
  sleepy: { emoji: '🥱', label: 'Sleepy' },
  bored: { emoji: '😒', label: 'Bored' },
  dirty: { emoji: '🤢', label: 'Feeling grubby' },
  lonely: { emoji: '🥺', label: 'Lonely' },
  sleeping: { emoji: '😴', label: 'Sleeping' },
};

/** Things the pet says on its own, depending on mood. */
export function idleThought(pet: Pet, rand: () => number = Math.random): string {
  const m = moodOf(pet);
  const lines: Record<Mood, string[]> = {
    ecstatic: ['Best. Day. Ever!', 'I love it here!', speciesInfo(pet.species).sound],
    happy: ['*tail wag*', 'Life is good.', 'What are we doing next?'],
    content: ['Hmm...', '*stretches*', 'Is it snack time?'],
    hungry: ['My tummy is rumbling...', '*stares at the food bowl*', 'Food? Food. FOOD.'],
    sleepy: ['*big yawn*', 'So... sleepy...', 'Can we nap?'],
    bored: ['Play with me!', '*drops a toy at your feet*', 'Sooo bored.'],
    dirty: ['I rolled in something.', '*scratch scratch*', 'Is that smell me?'],
    lonely: ['Hey... notice me?', '*nudges your hand*', 'Hug please?'],
    sleeping: ['Zzz...', '*dreams of chasing squirrels*', '*tiny snore*'],
  };
  const options = lines[m];
  return options[Math.floor(rand() * options.length)];
}

function gainXp(state: GameState, amount: number): { state: GameState; leveledUp: boolean } {
  const pet = { ...state.pet };
  const bonus = 1 + (pet.traits.intelligent / 100) * 0.3;
  pet.xp += Math.round(amount * bonus);
  let leveledUp = false;
  while (pet.level < MAX_LEVEL && pet.xp >= xpForLevel(pet.level)) {
    pet.xp -= xpForLevel(pet.level);
    pet.level += 1;
    leveledUp = true;
  }
  let next: GameState = { ...state, pet };
  if (leveledUp) {
    const stage = stageFor(pet.level);
    const stageUp = stage.from === pet.level;
    next = addLog(
      { ...next, coins: next.coins + 10 * pet.level },
      stageUp
        ? `${pet.name} grew into a ${stage.name}! ${stage.emoji}`
        : `${pet.name} reached level ${pet.level}!`,
    );
  }
  return { state: next, leveledUp };
}

function nudgeTraits(t: Traits, changes: Partial<Traits>): Traits {
  const next = { ...t };
  for (const [k, v] of Object.entries(changes) as [TraitKey, number][]) next[k] = clamp(next[k] + v, 0, 100);
  return next;
}

export function addLog(state: GameState, text: string): GameState {
  return { ...state, log: [{ at: Date.now(), text }, ...state.log].slice(0, 50) };
}

const SPOT_FOR_ACTION: Record<ActionKey, Spot> = {
  feed: 'bowl',
  play: 'toys',
  bathe: 'rug',
  cuddle: 'sofa',
  sleep: 'bed',
};

export interface ActionResult {
  state: GameState;
  reaction: Reaction;
  leveledUp: boolean;
}

/** Applies a care action. The pet can refuse depending on needs and personality. */
export function act(state: GameState, action: ActionKey, now: number, rand: () => number = Math.random): ActionResult {
  const pet = state.pet;
  const t = pet.traits;
  const n = pet.needs;
  const refuse = (text: string, emoji: string): ActionResult => ({ state, reaction: { text, emoji, ok: false }, leveledUp: false });

  if (pet.asleep && action !== 'sleep') {
    return refuse(`${pet.name} is fast asleep. Shh!`, '💤');
  }

  let needs: Needs = { ...n };
  let traitNudge: Partial<Traits> = {};
  let xp = 0;
  let coins = 0;
  let hearts = 0;
  let text = '';
  let emoji = '';
  let asleep = pet.asleep;
  let spot = SPOT_FOR_ACTION[action];
  let bathRefusedAt = pet.bathRefusedAt;

  switch (action) {
    case 'feed': {
      if (n.hunger > 92) return refuse(`${pet.name} sniffs the bowl and walks away. Too full!`, '🙅');
      if (t.foodie < 40 && rand() < 0.15) return refuse(`${pet.name} pushes the broccoli out of the bowl. Not today.`, '🥦');
      const gain = 30 + (t.foodie / 100) * 15;
      needs.hunger = clamp(n.hunger + gain);
      xp = 8;
      coins = 2;
      traitNudge = { foodie: 0.5 };
      text = t.foodie > 60 ? `${pet.name} inhales the food and licks the bowl clean!` : `${pet.name} munches happily.`;
      emoji = '😋';
      break;
    }
    case 'play': {
      if (n.energy < 15) return refuse(`${pet.name} flops over. Too tired to play.`, '🥱');
      const gain = 30 + (t.playful / 100) * 15 - (t.lazy / 100) * 10;
      needs.fun = clamp(n.fun + gain);
      needs.energy = clamp(n.energy - 12);
      needs.hunger = clamp(n.hunger - 5);
      needs.hygiene = clamp(n.hygiene - 5);
      xp = 12;
      coins = 3;
      traitNudge = { playful: 0.5, lazy: -0.3 };
      text = t.playful > 60 ? `${pet.name} brings the ball back again. And again. And again!` : `${pet.name} chases the ball around the room.`;
      emoji = '🎾';
      break;
    }
    case 'bathe': {
      if (n.hygiene > 95) return refuse(`${pet.name} is already squeaky clean.`, '✨');
      const hideChance = (t.shy / 100) * 0.4 + (t.mischievous / 100) * 0.3;
      const recentlyRefused = now - pet.bathRefusedAt < 2 * 60 * 1000;
      if (!recentlyRefused && rand() < hideChance) {
        return {
          state: { ...state, pet: { ...pet, bathRefusedAt: now, spot: 'sofa' } },
          reaction: { text: `${pet.name} heard the word "bath" and hid under the sofa! Try again.`, emoji: '🙈', ok: false },
          leveledUp: false,
        };
      }
      bathRefusedAt = 0;
      needs.hygiene = 100;
      needs.fun = clamp(n.fun - (t.shy > 50 ? 10 : 0));
      xp = 10;
      coins = 2;
      traitNudge = { shy: -0.3 };
      text = recentlyRefused ? `Caught! ${pet.name} gets scrubbed and smells amazing now.` : `${pet.name} splashes around in the bubbles.`;
      emoji = '🫧';
      break;
    }
    case 'cuddle': {
      const gain = 25 + (t.affectionate / 100) * 20 - (t.independent / 100) * 10;
      needs.affection = clamp(n.affection + gain);
      needs.fun = clamp(n.fun + 5);
      xp = 6;
      hearts = n.affection < 70 ? 2 : 1;
      traitNudge = { affectionate: 0.5, shy: -0.2 };
      text = t.independent > 60 ? `${pet.name} tolerates exactly four seconds of hugging. Then purrs anyway.` : `${pet.name} melts into your arms.`;
      emoji = '🥰';
      break;
    }
    case 'sleep': {
      if (pet.asleep) {
        asleep = false;
        text = `${pet.name} wakes up and stretches.`;
        emoji = '🌅';
        spot = 'rug';
        break;
      }
      if (n.energy > 85) return refuse(`${pet.name} is wide awake and wants to do something!`, '👀');
      asleep = true;
      xp = 4;
      traitNudge = { lazy: 0.3 };
      // Sometimes the pet ignores the bed you bought and takes the sofa.
      spot = t.lazy > 50 && rand() < 0.5 ? 'sofa' : 'bed';
      text = spot === 'sofa' ? `${pet.name} ignores the bed and falls asleep on the sofa.` : `${pet.name} curls up in bed.`;
      emoji = '😴';
      break;
    }
  }

  let next: GameState = {
    ...state,
    coins: state.coins + coins,
    hearts: state.hearts + hearts,
    pet: { ...pet, needs, asleep, spot, bathRefusedAt, traits: nudgeTraits(t, traitNudge) },
  };
  const xpRes = gainXp(next, xp);
  next = xpRes.state;
  return { state: next, reaction: { text, emoji, ok: true }, leveledUp: xpRes.leveledUp };
}

/** Picks the next random event, weighted by personality and novelty. */
export function pickEvent(state: GameState, rand: () => number = Math.random): GameEvent {
  const weights = EVENTS.map((e) => {
    let w = 1;
    for (const t of e.weightTraits ?? []) w += state.pet.traits[t] / 50;
    if (!state.seenEvents.includes(e.id)) w *= 1.5;
    if (state.seenEvents[state.seenEvents.length - 1] === e.id) w = 0.01;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < EVENTS.length; i++) {
    r -= weights[i];
    if (r <= 0) return EVENTS[i];
  }
  return EVENTS[EVENTS.length - 1];
}

export function eventById(id: string | null): GameEvent | undefined {
  return EVENTS.find((e) => e.id === id);
}

export function eventText(e: GameEvent, pet: Pet): string {
  return fill(e.text, pet);
}

export function resolveEvent(
  state: GameState,
  choiceIdx: number,
  rand: () => number = Math.random,
): { state: GameState; outcome: EventOutcome; leveledUp: boolean } | null {
  const e = eventById(state.pendingEventId);
  if (!e || !e.choices[choiceIdx]) return null;
  const outcome = e.choices[choiceIdx].resolve(state.pet, rand);
  const needs = { ...state.pet.needs };
  for (const [k, v] of Object.entries(outcome.needs ?? {}) as [NeedKey, number][]) needs[k] = clamp(needs[k] + v);
  let next: GameState = {
    ...state,
    pendingEventId: null,
    coins: Math.max(0, state.coins + (outcome.coins ?? 0)),
    hearts: state.hearts + (outcome.hearts ?? 0),
    seenEvents: [...state.seenEvents, e.id].slice(-20),
    pet: { ...state.pet, needs, traits: nudgeTraits(state.pet.traits, outcome.traits ?? {}) },
  };
  next = addLog(next, outcome.text);
  const xpRes = gainXp(next, outcome.xp ?? 0);
  return { state: xpRes.state, outcome, leveledUp: xpRes.leveledUp };
}

/** Lets the pet live a little on its own: wander, nap when tired, wake when rested. */
function autonomy(state: GameState, rand: () => number): GameState {
  const pet = state.pet;
  if (pet.asleep && pet.needs.energy >= 100) {
    return addLog({ ...state, pet: { ...pet, asleep: false, spot: 'rug' } }, `${pet.name} woke up fully rested.`);
  }
  if (!pet.asleep && pet.needs.energy < 12) {
    const spot: Spot = pet.traits.lazy > 50 ? 'sofa' : 'bed';
    return addLog({ ...state, pet: { ...pet, asleep: true, spot } }, `${pet.name} was so tired they fell asleep on the ${spot}.`);
  }
  if (!pet.asleep && rand() < 0.08) {
    const spots: Spot[] = ['window', 'sofa', 'rug', 'toys', 'bowl', 'bed'];
    return { ...state, pet: { ...pet, spot: spots[Math.floor(rand() * spots.length)] } };
  }
  return state;
}

/**
 * Advances the world by `gameMs` (live play). Rolls random events.
 * Returns the new state and the event that fired, if any.
 */
export function tick(state: GameState, gameMs: number, now: number, rand: () => number = Math.random): { state: GameState; event: GameEvent | null } {
  let next: GameState = { ...state, lastTick: now, pet: { ...state.pet, needs: decayNeeds(state.pet, gameMs) } };
  next = autonomy(next, rand);
  let event: GameEvent | null = null;
  if (!next.pendingEventId && !next.pet.asleep) {
    const remaining = next.nextEventIn - gameMs;
    if (remaining <= 0) {
      event = pickEvent(next, rand);
      next = { ...next, pendingEventId: event.id, nextEventIn: EVENT_MIN + rand() * (EVENT_MAX - EVENT_MIN) };
    } else {
      next = { ...next, nextEventIn: remaining };
    }
  }
  return { state: next, event };
}

/**
 * Catches up after the app was closed. The pet never dies: after a long absence
 * a caretaker keeps needs above a floor, and the pet always has stories to tell.
 */
export function catchUp(state: GameState, now: number, rand: () => number = Math.random): { state: GameState; summary: AwaySummary | null } {
  const away = now - state.lastTick;
  if (away < 0) return { state: { ...state, lastTick: now }, summary: null };
  const caretaker = away > CARETAKER_AFTER;
  const pet = state.pet;

  // Simulate in one-hour chunks so naps start and end along the way.
  let sim: GameState = state;
  let left = away;
  while (left > 0) {
    const step = Math.min(left, HOUR);
    sim = { ...sim, pet: { ...sim.pet, needs: decayNeeds(sim.pet, step, caretaker ? CARETAKER_FLOOR : 0) } };
    sim = autonomy(sim, () => 1); // no wandering during catch-up, just naps
    left -= step;
  }
  let next: GameState = { ...sim, lastTick: now, nextEventIn: Math.min(sim.nextEventIn, 60 * 1000) };

  const hours = away / HOUR;
  if (hours < 0.25) return { state: next, summary: null };

  const happeningsCount = Math.min(4, 1 + Math.floor(hours / 3));
  const pool = [...AWAY_HAPPENINGS];
  const happenings: string[] = [];
  if (caretaker) happenings.push(fill(CARETAKER_LINES[Math.floor(rand() * CARETAKER_LINES.length)], pet));
  for (let i = 0; i < happeningsCount && pool.length; i++) {
    const [line] = pool.splice(Math.floor(rand() * pool.length), 1);
    happenings.push(fill(line, pet));
  }
  const coinsFound = Math.round(Math.min(hours, 24) * (2 + (pet.traits.curious / 100) * 3));
  next = { ...next, coins: next.coins + coinsFound };
  for (const h of happenings) next = addLog(next, h);
  return { state: next, summary: { hours, caretaker, happenings, coinsFound } };
}

export function traitList(t: Traits) {
  return TRAITS.map((info) => ({ ...info, value: Math.round(t[info.key]) })).sort((a, b) => b.value - a.value);
}
