import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** Programs and universities the visitor saved (on this device), and up to 3 programs to compare. */
export interface SavedState { programs: string[]; universities: string[]; compare: string[] }

const KEY = 'studylim.saved.v1';
let state: SavedState = { programs: [], universities: [], compare: [] };
const subs = new Set<() => void>();
const emit = () => { subs.forEach((f) => f()); AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined); };

AsyncStorage.getItem(KEY).then((v) => { if (v) { try { state = { ...state, ...JSON.parse(v) }; subs.forEach((f) => f()); } catch { /* ignore */ } } }).catch(() => undefined);

export function useSaved() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);
}

export const MAX_COMPARE = 3;

export function toggleSaved(kind: 'programs' | 'universities', id: string) {
  const list = state[kind];
  state = { ...state, [kind]: list.includes(id) ? list.filter((x) => x !== id) : [id, ...list] };
  emit();
}

/** Returns false when the compare list is already full. */
export function toggleCompare(id: string): boolean {
  if (state.compare.includes(id)) { state = { ...state, compare: state.compare.filter((x) => x !== id) }; emit(); return true; }
  if (state.compare.length >= MAX_COMPARE) return false;
  state = { ...state, compare: [...state.compare, id] };
  emit();
  return true;
}

export function clearCompare() { state = { ...state, compare: [] }; emit(); }
