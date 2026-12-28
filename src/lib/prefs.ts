import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { InboxFilter } from './inboxFilter';

/**
 * Device settings read synchronously at launch (before any screen or style is built),
 * so the language, layout direction and colours are right from the first frame.
 */
export interface Prefs { lang?: string; theme?: 'light' | 'dark' | 'system'; chosenLang?: boolean; inboxFilters?: { name: string; filter: InboxFilter }[] }

const KEY = 'studylim.prefs';
let cache: Prefs | null = null;

function file() { return new File(Paths.document, 'studylim-prefs.json'); }

export function readPrefs(): Prefs {
  if (cache) return cache;
  try {
    if (Platform.OS === 'web') cache = JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}');
    else { const f = file(); cache = f.exists ? JSON.parse(f.textSync() || '{}') : {}; }
  } catch { cache = {}; }
  return cache as Prefs;
}

export function writePrefs(patch: Partial<Prefs>) {
  cache = { ...readPrefs(), ...patch };
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, JSON.stringify(cache));
    else { const f = file(); if (!f.exists) f.create(); f.writeSync(JSON.stringify(cache)); }
  } catch { /* best effort */ }
}
