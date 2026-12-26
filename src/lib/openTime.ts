import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

const loadedAt = Date.now();
let done = false;
/** How long the app took to open, once per start: from the start of the process when the phone tells us, else from the start of our code.
 *  Kept with the website's speed numbers (web_vitals_history, metric "app_open"). No name, no id. */
export function recordOpenTime(): void {
  if (done || __DEV__ || Platform.OS === 'web') return;
  done = true;
  const perf = (globalThis as { performance?: { now?: () => number; rnStartupTiming?: { startTime?: number } } }).performance;
  const from = perf?.rnStartupTiming?.startTime, sinceStart = from && perf?.now ? perf.now() - from : null;
  const ms = Math.round(sinceStart && sinceStart > 0 ? sinceStart : Date.now() - loadedAt);
  // A start in the background and an opening hours later is not an opening time.
  if (ms <= 0 || ms > 60_000) return;
  void supabase.from('web_vitals_history').insert({ metric_name: 'app_open', metric_value: ms, rating: ms <= 2500 ? 'good' : ms <= 4000 ? 'needs-improvement' : 'poor', page_url: `/app/${Constants.expoConfig?.version || ''}`, device_type: Platform.OS })
    .then(() => undefined, () => undefined);
}
