/**
 * Client for the pet-art server (server/app.py), which turns a photo into the
 * pet's own drawn art. The Tripo key stays on the server; the app only knows
 * the server's address (EXPO_PUBLIC_PET_API_URL).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image, Platform } from 'react-native';
import { artUrls, type ServerArt } from '../pet/art';

export const PET_API_URL = (process.env.EXPO_PUBLIC_PET_API_URL ?? '').replace(/\/$/, '');
const APP_TOKEN = process.env.EXPO_PUBLIC_PET_API_TOKEN ?? '';

/** Whether the app can draw pets from photos (a server is configured). */
export const canDrawPets = PET_API_URL.length > 0;

export type DrawStage = 'queued' | 'looking' | 'painting' | 'cutting';

export interface DrawJob {
  id: string;
  status: 'queued' | 'working' | 'done' | 'failed';
  stage: DrawStage | null;
  error: string | null;
  photoIssue: string | null;
  redrawsLeft: number;
  versions: { n: number; passed: boolean | null; art: ServerArt }[];
}

export class PetArtError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function call(path: string, init?: RequestInit): Promise<DrawJob> {
  let res: Response;
  try {
    res = await fetch(PET_API_URL + path, {
      ...init,
      headers: { ...(APP_TOKEN ? { 'X-App-Token': APP_TOKEN } : {}), ...(init?.headers ?? {}) },
    });
  } catch (e) {
    const why = e instanceof Error && e.message ? ` (${e.message})` : '';
    throw new PetArtError(`Can't reach the pet painter. Check your connection.${why}`);
  }
  if (!res.ok) {
    let msg = `The pet painter said no (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (typeof body.detail === 'string') msg = body.detail[0].toUpperCase() + body.detail.slice(1) + '.';
    } catch {
      // keep the generic message
    }
    throw new PetArtError(msg, res.status);
  }
  return (await res.json()) as DrawJob;
}

const DEVICE_KEY = 'pocketpaws/device';

/** A random id for this install, so the server can cap drawings per device. */
async function deviceId(): Promise<string> {
  const saved = await AsyncStorage.getItem(DEVICE_KEY);
  if (saved) return saved;
  const id = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  await AsyncStorage.setItem(DEVICE_KEY, id);
  return id;
}

/** Uploads the photo and starts the first drawing. */
export async function startDrawing(photoUri: string, species: string): Promise<DrawJob> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(photoUri)).blob();
    form.append('photo', blob, 'photo.jpg');
  } else {
    // React Native's own FormData file part: { uri, name, type }.
    form.append('photo', { uri: photoUri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  }
  form.append('device', await deviceId());
  form.append('species', species);
  if (Platform.OS === 'web') return call('/v1/pets', { method: 'POST', body: form });
  // Expo's global fetch (expo/fetch) can't send { uri } file parts, so the upload
  // goes through React Native's XMLHttpRequest, which streams the file from disk.
  return new Promise<DrawJob>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', PET_API_URL + '/v1/pets');
    if (APP_TOKEN) xhr.setRequestHeader('X-App-Token', APP_TOKEN);
    xhr.timeout = 120_000;
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // not JSON
      }
      if (xhr.status >= 200 && xhr.status < 300 && body) return resolve(body as DrawJob);
      const detail = (body as { detail?: unknown } | null)?.detail;
      reject(new PetArtError(typeof detail === 'string' ? detail : `The pet painter said no (${xhr.status}).`, xhr.status));
    };
    xhr.onerror = () => reject(new PetArtError("Can't reach the pet painter. Check your connection."));
    xhr.ontimeout = () => reject(new PetArtError('Uploading the photo took too long. Try again on a better connection.'));
    xhr.send(form);
  });
}

export const getDrawing = (id: string) => call(`/v1/pets/${id}`);

/** The one free redraw, or another try after a failed first drawing. */
export const redraw = (id: string) => call(`/v1/pets/${id}/redraw`, { method: 'POST' });

/** Loads every image of an art set so the pet never pops in. */
export async function prefetchArt(art: ServerArt): Promise<void> {
  await Promise.all(artUrls(art).map((u) => Image.prefetch(u).catch(() => false)));
}

const DRAFT_KEY = 'pocketpaws/draft';

/** A pet waiting for its drawing, so closing the app mid-drawing doesn't lose it. */
export interface Draft {
  name: string;
  species: string;
  photoUri: string;
  traits: string[];
  artId: string | null;
}

export async function loadDraft(): Promise<Draft | null> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export async function saveDraft(d: Draft | null): Promise<void> {
  if (d) await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  else await AsyncStorage.removeItem(DRAFT_KEY);
}
