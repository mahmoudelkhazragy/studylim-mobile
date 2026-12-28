import { getLocales } from 'expo-localization';
import * as Updates from 'expo-updates';
import { Alert, I18nManager, Platform } from 'react-native';
import { readPrefs, writePrefs } from './prefs';
import { STRINGS } from './strings';

export type Lang = 'ar' | 'en' | 'tr' | 'ru' | 'fa' | 'tk' | 'uz';
export const LANGS: { code: Lang; label: string; rtl: boolean }[] = [
  { code: 'ar', label: 'العربية', rtl: true },
  { code: 'en', label: 'English', rtl: false },
  { code: 'tr', label: 'Türkçe', rtl: false },
  { code: 'ru', label: 'Русский', rtl: false },
  { code: 'fa', label: 'فارسی', rtl: true },
  { code: 'tk', label: 'Türkmençe', rtl: false },
  { code: 'uz', label: 'Oʻzbekcha', rtl: false },
];

function initialLang(): Lang {
  const saved = readPrefs().lang as Lang | undefined;
  if (saved && LANGS.some((l) => l.code === saved)) return saved;
  return phoneLang() || 'en';
}

/** The first of the phone's languages that the app has. */
function phoneLang(): Lang | undefined {
  for (const l of getLocales()) { const hit = LANGS.find((x) => x.code === l.languageCode); if (hit) return hit.code; }
  return undefined;
}
export const phoneLanguageKnown = () => !!phoneLang();

/** Fixed for the whole run: changing the language reloads the app (layout direction needs it). */
export const lang: Lang = initialLang();
export const isRTL = LANGS.find((l) => l.code === lang)!.rtl;
export const isAr = lang === 'ar';
/** Points "forward" (toward the end of the line) in either direction. */
export const chevron = isRTL ? 'chevron-back' : 'chevron-forward';
export const chevronBack = isRTL ? 'chevron-forward' : 'chevron-back';

// Make the native layout direction match the language.
if (Platform.OS !== 'web') {
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== isRTL) {
    I18nManager.forceRTL(isRTL);
    Updates.reloadAsync().catch(() => undefined);
  }
}

/** Translate an Arabic UI string; `{0}`, `{1}`… are replaced by the extra arguments. */
export function t(ar: string, ...args: (string | number | null | undefined)[]): string {
  const out = isAr ? ar : STRINGS[ar]?.[lang as Exclude<Lang, 'ar'>] || STRINGS[ar]?.en || ar;
  return args.length ? out.replace(/\{(\d)\}/g, (_: string, i: string) => String(args[Number(i)] ?? '')) : out;
}

/** A data value stored in Arabic (degree, language, country, city): "إنجليزي, تركي" → "English, Turkish". */
export function tv(v?: string | null): string {
  if (!v) return '';
  if (isAr) return v;
  const whole = STRINGS[v]?.[lang as Exclude<Lang, 'ar'>];
  if (whole) return whole;
  const parts = v.split(/\s*[,،]\s*/).map((x) => x.trim()).filter(Boolean);
  return [...new Set(parts.map((x) => x.split(' أو ').map((y) => t(y)).join(' / ')))].join(', ');
}

/** Hide a value that exists only in Arabic when the app is in another language (e.g. free-text admin fields). */
export const noArabic = (v?: string | null) => (!v ? '' : isAr || !/[\u0600-\u06FF]/.test(v) ? v : '');

/** A content field in the app language: name_tr → name_en → name. */
export function loc<T extends object>(row: T | null | undefined, field: string): string {
  if (!row) return '';
  const r = row as Record<string, unknown>;
  const v = (k: string) => (typeof r[k] === 'string' && (r[k] as string).trim() ? (r[k] as string) : null);
  if (isAr) return v(field) || '';
  return v(`${field}_${lang}`) || v(`${field}_en`) || v(field) || '';
}

/** Extra columns to select for the app language (e.g. ", name_tr"). */
export const locCols = (...fields: string[]) => (isAr || lang === 'en' ? '' : fields.map((f) => `, ${f}_${lang}`).join(''));

/** Website path prefix for this language. */
export const siteLang = lang;

export async function setLanguage(code: Lang) {
  writePrefs({ lang: code, chosenLang: true });
  if (code === lang) return;
  const rtl = LANGS.find((l) => l.code === code)!.rtl;
  if (Platform.OS === 'web') { globalThis.location?.reload(); return; }
  I18nManager.forceRTL(rtl);
  try { await Updates.reloadAsync(); }
  catch { Alert.alert('StudyLim', t('اقفل التطبيق وافتحه تاني عشان اللغة تتغير.')); }
}

export async function reloadApp() {
  if (Platform.OS === 'web') { globalThis.location?.reload(); return; }
  try { await Updates.reloadAsync(); } catch { Alert.alert('StudyLim', t('اقفل التطبيق وافتحه تاني عشان التغيير يتطبق.')); }
}

export const hasChosenLanguage = () => !!readPrefs().chosenLang;

const UNI_WORD = /(university|universit|üniversite|университет|دانشگاه|uniwersitet|universiteti|جامعة)/i;
/** Scholarship titles in other languages were generated as "<University> N - <programs> - <language> - 2026".
 *  The university is shown next to the title, so drop it, the counter and the stale year. */
export function schTitle<R extends object>(x: R | null | undefined): string {
  let v = loc(x, 'title') || '';
  const parts = v.split(/\s+-\s+/);
  if (parts.length > 1 && UNI_WORD.test(parts[0])) parts.shift();
  if (parts.length > 1 && /^\s*20\d\d\s*$/.test(parts[parts.length - 1])) parts.pop();
  v = parts.join(' - ').trim();
  return v;
}

const ARTICLE_CATS: Record<string, string> = { 'seo-engine': 'أدلة الدراسة', guide: 'أدلة الدراسة', guides: 'أدلة الدراسة', news: 'أخبار', universities: 'جامعات' };
/** Article category in the app language; internal pipeline tags (seo-engine) map to a real category. */
export function articleCategory(c?: string | null): string {
  if (!c) return '';
  const ar = ARTICLE_CATS[c.toLowerCase()] || c;
  if (!/[\u0600-\u06FF]/.test(ar)) return '';
  return t(ar);
}
