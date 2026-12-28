import { supabase } from './supabase';

/** What the filter sheet of the inbox can ask for. The server (app_inbox_filter) applies it and the person's own access. */
export interface InboxFilter {
  status?: ('open' | 'resolved' | 'snoozed')[];
  stage?: string[];
  /** staff ids, and 'none' for chats with nobody in charge */
  assignee?: string[];
  last_by?: 'contact' | 'bot' | 'team';
  days?: number;
  country?: string[];
  major?: string[];
  grade_min?: number;
  score_min?: number;
  docs?: 'yes';
  ad?: 'yes';
  deal?: 'yes' | 'no';
  bot?: 'on' | 'off';
  sort?: 'waiting' | 'score';
}
export type FilterKey = keyof InboxFilter;

/** How many separate things are being filtered on; the order of the list is not one of them. */
export const filterCount = (f: InboxFilter) => (Object.keys(f) as FilterKey[]).filter((k) => k !== 'sort' && isSet(f[k])).length;
export const isFiltered = (f: InboxFilter) => filterCount(f) > 0 || !!f.sort;
const isSet = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '');

/** Tap on a choice that allows several: adds it, or takes it out again. */
export function toggleMany<K extends 'status' | 'stage' | 'country' | 'major' | 'assignee'>(f: InboxFilter, k: K, v: string): InboxFilter {
  const now = (f[k] || []) as string[];
  const next = now.includes(v) ? now.filter((x) => x !== v) : [...now, v];
  const out = { ...f, [k]: next };
  if (!next.length) delete out[k];
  return out;
}
/** Tap on a choice of which only one can be on. */
export function toggleOne<K extends FilterKey>(f: InboxFilter, k: K, v: InboxFilter[K]): InboxFilter {
  const out = { ...f };
  if (f[k] === v) delete out[k]; else out[k] = v;
  return out;
}

export interface FilterScope { tab: string; audience: string; channel: string; q?: string }
export async function filterIds(f: InboxFilter, scope: FilterScope): Promise<{ total: number; ids: string[] }> {
  const { data, error } = await supabase.rpc('app_inbox_filter', { p: { ...f, tab: scope.tab, audience: scope.audience, channel: scope.channel, q: scope.q || '' } });
  if (error) throw error;
  return data as { total: number; ids: string[] };
}

export const COUNTRIES = [
  ['SY', '🇸🇾 سوريا'], ['SA', '🇸🇦 السعودية'], ['TR', '🇹🇷 تركيا'], ['AE', '🇦🇪 الإمارات'], ['QA', '🇶🇦 قطر'], ['EG', '🇪🇬 مصر'], ['IQ', '🇮🇶 العراق'], ['KW', '🇰🇼 الكويت'],
  ['JO', '🇯🇴 الأردن'], ['LB', '🇱🇧 لبنان'], ['YE', '🇾🇪 اليمن'], ['SD', '🇸🇩 السودان'], ['MA', '🇲🇦 المغرب'], ['DZ', '🇩🇿 الجزائر'], ['LY', '🇱🇾 ليبيا'], ['OM', '🇴🇲 عُمان'], ['BH', '🇧🇭 البحرين'],
  ['IR', '🇮🇷 إيران'], ['AF', '🇦🇫 أفغانستان'], ['AZ', '🇦🇿 أذربيجان'], ['UZ', '🇺🇿 أوزبكستان'], ['KZ', '🇰🇿 كازاخستان'], ['TM', '🇹🇲 تركمانستان'], ['RU', '🇷🇺 روسيا'],
] as const;
export const MAJORS = [['medicine', 'طب بشري'], ['dentistry', 'طب أسنان'], ['pharmacy', 'صيدلة'], ['engineering', 'هندسة'], ['health', 'تمريض وعلوم صحية'], ['business', 'إدارة واقتصاد']] as const;
