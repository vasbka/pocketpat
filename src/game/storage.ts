import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameState } from './types';

const KEY = 'pocketpaws/save/v1';

export async function loadGame(): Promise<GameState | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    return parsed.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveGame(state: GameState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Saving is best effort in the prototype.
  }
}

export async function clearGame(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
