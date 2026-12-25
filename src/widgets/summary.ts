import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';

/** Numbers shown on the home-screen widget (Android and iOS). Cached so the widget never shows blank. */
export interface WidgetSummary { role: 'staff' | 'agent' | 'none'; at: string; unread?: number; mine?: number; tasks?: number; active?: number; missing?: number; accepted?: number }
const KEY = 'studylim.widget.summary.v1';

export async function loadSummary(fresh = true): Promise<WidgetSummary> {
  if (fresh) {
    try {
      const { data: s } = await supabase.auth.getSession();
      if (s.session) {
        const { data, error } = await supabase.rpc('app_widget_summary');
        if (!error && data) {
          await AsyncStorage.setItem(KEY, JSON.stringify(data));
          return data as WidgetSummary;
        }
      } else {
        return { role: 'none', at: new Date().toISOString() };
      }
    } catch { /* offline: fall back to the cache */ }
  }
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) || '') as WidgetSummary; } catch { return { role: 'none', at: new Date().toISOString() }; }
}
