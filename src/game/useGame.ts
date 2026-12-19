import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { act, catchUp, HOUR, newGame, resolveEvent, tick } from './engine';
import type { ServerArt } from '../pet/art';
import { clearGame, loadGame, saveGame } from './storage';
import { buy, type BuyResult } from './home';
import type { ActionKey, AwaySummary, EventOutcome, GameState, NewPetOptions, Reaction } from './types';

/** How many in-game ms pass per real ms. 1 = real time. */
export const SPEEDS = [1, 60, 600] as const;

export function useGame() {
  const [state, setState] = useState<GameState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [away, setAway] = useState<AwaySummary | null>(null);
  const [outcome, setOutcome] = useState<EventOutcome | null>(null);
  const [levelUp, setLevelUp] = useState(0);
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = state;

  const update = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    void saveGame(next);
  }, []);

  const resume = useCallback(
    (s: GameState) => {
      const res = catchUp(s, Date.now());
      if (res.summary) setAway(res.summary);
      update(res.state);
    },
    [update],
  );

  // Load the save and catch up on time spent away.
  useEffect(() => {
    void loadGame().then((saved) => {
      if (saved) resume(saved);
      setLoaded(true);
    });
  }, [resume]);

  // Catch up again whenever the app comes back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && stateRef.current) resume(stateRef.current);
    });
    return () => sub.remove();
  }, [resume]);

  // The live game loop: one tick per second.
  useEffect(() => {
    if (!state) return;
    const id = setInterval(() => {
      const cur = stateRef.current;
      if (!cur) return;
      const now = Date.now();
      const res = tick(cur, (now - cur.lastTick) * speed, now);
      update(res.state);
    }, 1000);
    return () => clearInterval(id);
  }, [state === null, speed, update]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(
    (opts: NewPetOptions) => {
      update(newGame(opts, Date.now()));
    },
    [update],
  );

  const doAction = useCallback(
    (action: ActionKey) => {
      const cur = stateRef.current;
      if (!cur) return null;
      const res = act(cur, action, Date.now());
      setReaction({ ...res.reaction });
      if (res.leveledUp) setLevelUp((n) => n + 1);
      update(res.state);
      return {
        ...res,
        coins: res.state.coins - cur.coins,
        hearts: res.state.hearts - cur.hearts,
        asleep: res.state.pet.asleep,
      };
    },
    [update],
  );

  const choose = useCallback(
    (idx: number) => {
      const cur = stateRef.current;
      if (!cur) return;
      const res = resolveEvent(cur, idx);
      if (!res) return;
      setOutcome(res.outcome);
      if (res.leveledUp) setLevelUp((n) => n + 1);
      update(res.state);
    },
    [update],
  );

  /** Gives the pet its own drawn art (or drops it, with null). */
  const setArt = useCallback(
    (art: ServerArt | null, artId: string | null, photoUri?: string) => {
      const cur = stateRef.current;
      if (cur) update({ ...cur, pet: { ...cur.pet, art, artId, photoUri: photoUri ?? cur.pet.photoUri } });
    },
    [update],
  );

  /** Applies a change to the game (room edits and the like); null means it wasn't allowed. */
  const apply = useCallback(
    (fn: (s: GameState) => GameState | null) => {
      const cur = stateRef.current;
      const next = cur && fn(cur);
      if (!next) return false;
      update(next);
      return true;
    },
    [update],
  );

  const buyItem = useCallback(
    (id: string): BuyResult => {
      const cur = stateRef.current;
      if (!cur) return { ok: false, reason: 'unknown' };
      const res = buy(cur, id);
      if (res.ok) update(res.state);
      return res;
    },
    [update],
  );

  /** Debug: force a random event on the next tick. */
  const triggerEvent = useCallback(() => {
    const cur = stateRef.current;
    if (cur) update({ ...cur, nextEventIn: 0, pet: { ...cur.pet, asleep: false } });
  }, [update]);

  /** Debug: pretend the app was closed for `hours`. */
  const skipTime = useCallback(
    (hours: number) => {
      const cur = stateRef.current;
      if (cur) resume({ ...cur, lastTick: cur.lastTick - hours * HOUR });
    },
    [resume],
  );

  const reset = useCallback(async () => {
    await clearGame();
    stateRef.current = null;
    setState(null);
    setAway(null);
    setOutcome(null);
  }, []);

  return {
    state,
    loaded,
    speed,
    setSpeed,
    reaction,
    clearReaction: () => setReaction(null),
    away,
    dismissAway: () => setAway(null),
    outcome,
    dismissOutcome: () => setOutcome(null),
    levelUp,
    start,
    doAction,
    choose,
    triggerEvent,
    setArt,
    apply,
    buyItem,
    skipTime,
    reset,
  };
}

export type Game = ReturnType<typeof useGame>;
