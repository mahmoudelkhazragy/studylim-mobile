import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import type { NewStudent, PickedDoc, ProgramHit } from './agentPortal';

/** A student half typed in: kept on this phone only, for a week, until he is registered or thrown away. */
export interface StudentDraft { form: NewStudent; docs: PickedDoc[]; programs: ProgramHit[]; step: number; at: number }
const KEY = (user: string) => `studylim.student-draft.${user}`;
const WEEK = 7 * 24 * 3600_000;

export const worthKeeping = (d: Pick<StudentDraft, 'form' | 'docs' | 'programs'>) =>
  d.docs.length > 0 || d.programs.length > 0 || Object.entries(d.form).some(([k, v]) => k !== 'student_type' && String(v).trim() !== '');

export async function saveDraft(user: string, d: Omit<StudentDraft, 'at'>) {
  if (worthKeeping(d)) await AsyncStorage.setItem(KEY(user), JSON.stringify({ ...d, at: Date.now() }));
  else await AsyncStorage.removeItem(KEY(user));
}
export const dropDraft = (user: string) => AsyncStorage.removeItem(KEY(user));
export async function readDraft(user: string): Promise<StudentDraft | null> {
  const raw = await AsyncStorage.getItem(KEY(user));
  if (!raw) return null;
  const d = JSON.parse(raw) as StudentDraft;
  if (!d?.form || Date.now() - d.at > WEEK) { await dropDraft(user); return null; }
  // The phone may have emptied the camera's temporary folder since.
  const docs = (d.docs || []).filter((x) => { try { return new File(x.uri).exists; } catch { return false; } });
  return { ...d, docs, programs: d.programs || [], step: d.step || 0 };
}
