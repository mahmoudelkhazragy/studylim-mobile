import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Keeps the last crashes on the device (shown in Account → "سجل الأعطال" for the team).
 * When a Sentry DSN is added as EXPO_PUBLIC_SENTRY_DSN, the same reports are also sent there.
 */
const KEY = 'studylim.errors.v1';
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || '';

export interface ErrorReport { at: string; where: string; message: string; stack?: string; version?: string; platform: string }

export async function reportError(e: unknown, where = 'app') {
  const err = e instanceof Error ? e : new Error(String(e));
  const r: ErrorReport = { at: new Date().toISOString(), where, message: err.message.slice(0, 500), stack: err.stack?.slice(0, 2000), version: Constants.expoConfig?.version, platform: Platform.OS };
  try {
    const prev = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]') as ErrorReport[];
    await AsyncStorage.setItem(KEY, JSON.stringify([r, ...prev].slice(0, 20)));
  } catch { /* ignore */ }
  if (DSN) sendToSentry(r).catch(() => undefined);
}

export async function recentErrors(): Promise<ErrorReport[]> {
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]'); } catch { return []; }
}

/** Minimal Sentry envelope over HTTPS (no native SDK needed). */
async function sendToSentry(r: ErrorReport) {
  const m = DSN.match(/^https:\/\/([^@]+)@([^/]+)\/(\d+)$/);
  if (!m) return;
  const [, key, host, project] = m;
  const eventId = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const event = { event_id: eventId, timestamp: r.at, platform: 'javascript', level: 'error', release: `studylim@${r.version}`, tags: { where: r.where, os: r.platform }, exception: { values: [{ type: 'Error', value: r.message, stacktrace: undefined }] }, extra: { stack: r.stack } };
  const body = `${JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify(event)}`;
  await fetch(`https://${host}/api/${project}/envelope/?sentry_key=${key}&sentry_version=7`, { method: 'POST', body });
}

// Uncaught JS errors outside React rendering.
const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } };
if (g.ErrorUtils) {
  const prev = g.ErrorUtils.getGlobalHandler();
  g.ErrorUtils.setGlobalHandler((e, fatal) => { reportError(e, fatal ? 'fatal' : 'global'); prev(e, fatal); });
}
