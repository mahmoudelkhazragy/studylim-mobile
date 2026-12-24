import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Usage events stored in our own database (app_events) — no paid analytics service.
 * Events are batched and sent every 20 s, when 20 are queued, or when the app goes to the background.
 * Names are snake_case (e.g. "agent_offer_opened"); props stay small and never contain message text.
 */
type Ev = { name: string; props?: Record<string, string | number | boolean | null>; screen?: string; at: string; v?: string; p: string };
const queue: Ev[] = [];
const version = Constants.expoConfig?.version;
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!queue.length) return;
  const batch = queue.splice(0, 50);
  try {
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return; // events are only kept for signed-in users
    const { error } = await supabase.rpc('app_track', { p_events: batch });
    if (error) throw error;
  } catch {
    if (queue.length < 200) queue.unshift(...batch); // retry later, but never grow without bound
  }
}

export function track(name: string, props?: Ev['props'], screen?: string) {
  queue.push({ name, props, screen, at: new Date().toISOString(), v: version, p: Platform.OS });
  if (queue.length >= 20) flush();
  else if (!timer) timer = setTimeout(flush, 20_000);
}

AppState.addEventListener('change', (st) => { if (st !== 'active') flush(); });
