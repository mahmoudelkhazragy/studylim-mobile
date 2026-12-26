import { useSyncExternalStore } from 'react';
import type { WaitingChat } from './replyNow';

/**
 * Advisor mode: the waiting customers one after the other. The list is fixed when the round starts, so nobody jumps in
 * front while the counsellor is writing; people who write meanwhile come in the next round.
 */
export interface Round { chats: WaitingChat[]; at: number; replied: number; later: number; skipped: number }
export type Step = 'replied' | 'later' | 'skipped';

const EMPTY: Round = { chats: [], at: 0, replied: 0, later: 0, skipped: 0 };
let round: Round = EMPTY;
const listeners = new Set<() => void>();
const set = (r: Round) => { round = r; listeners.forEach((f) => f()); };

export const startRound = (chats: WaitingChat[]) => set({ ...EMPTY, chats });
export const endRound = () => set({ ...round, chats: [], at: 0 });
/** Counts what was done with this customer and gives the next one, or null at the end. */
export function nextInRound(step: Step): WaitingChat | null {
  const at = round.at + 1;
  set({ ...round, at, [step]: round[step] + 1 });
  return round.chats[at] ?? null;
}
export const useRound = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => round, () => round);

/** Tomorrow at ten in the morning, on the counsellor's clock. */
export function tomorrowMorning(now = new Date()): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return d;
}
