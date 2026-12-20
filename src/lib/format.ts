import { isAr, lang, t } from './i18n';
const TZ = 'Europe/Istanbul';
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/** Calendar parts in Istanbul time (Hermes has Intl, but we keep the output Arabic + Latin digits). */
function parts(d: Date) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short', hour12: false });
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(d)) p[x.type] = x.value;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, wd };
}

export const dayKey = (iso: string) => { const p = parts(new Date(iso)); return `${p.y}-${p.m}-${p.d}`; };

const intl = (iso: string, o: Intl.DateTimeFormatOptions) => {
  try { return new Intl.DateTimeFormat(lang, { timeZone: TZ, ...o }).format(new Date(iso)); } catch { return new Date(iso).toISOString().slice(0, 10); }
};

export function timeOnly(iso: string) {
  if (!isAr) return intl(iso, { hour: '2-digit', minute: '2-digit', hour12: false });
  const p = parts(new Date(iso));
  const h12 = p.h % 12 || 12;
  return `${h12}:${String(p.min).padStart(2, '0')} ${p.h < 12 ? 'ص' : 'م'}`;
}

export function dayLabel(iso: string) {
  const now = parts(new Date());
  const p = parts(new Date(iso));
  const today = Date.UTC(now.y, now.m - 1, now.d);
  const that = Date.UTC(p.y, p.m - 1, p.d);
  const diff = Math.round((today - that) / 86400000);
  if (diff === 0) return t('اليوم');
  if (diff === 1) return t('أمس');
  if (!isAr) return diff < 7 ? intl(iso, { weekday: 'long' }) : intl(iso, { day: 'numeric', month: 'short', ...(p.y !== now.y ? { year: 'numeric' } : {}) });
  if (diff < 7) return AR_DAYS[p.wd];
  return `${p.d} ${AR_MONTHS[p.m - 1]}${p.y !== now.y ? ` ${p.y}` : ''}`;
}

/** WhatsApp-style list time: time today, "أمس", weekday, or date. */
export function listTime(iso?: string | null) {
  if (!iso) return '';
  const label = dayLabel(iso);
  return label === t('اليوم') ? timeOnly(iso) : label;
}

export function dateShort(iso?: string | null) {
  if (!iso) return '';
  if (!isAr) return intl(iso, { day: 'numeric', month: 'short' });
  const p = parts(new Date(iso));
  return `${p.d} ${AR_MONTHS[p.m - 1]}`;
}

export function relativeDue(iso?: string | null): { text: string; overdue: boolean } {
  if (!iso) return { text: 'بدون موعد', overdue: false };
  const ms = new Date(iso).getTime() - Date.now();
  const overdue = ms < 0;
  const label = dayLabel(iso);
  if (label === t('اليوم')) return { text: `اليوم ${timeOnly(iso)}`, overdue };
  return { text: overdue ? `متأخرة · ${label}` : dateShort(iso), overdue };
}

export const initials = (name: string) => {
  const t = name.trim().replace(/^\+/, '');
  if (!t) return '؟';
  const w = t.split(/\s+/).filter(Boolean);
  return (w[0]?.[0] || '') + (w.length > 1 ? w[1][0] : '');
};

export const digitsOnly = (p?: string | null) => (p || '').replace(/[^0-9]/g, '');

/**
 * A dialable phone number, or '' for WhatsApp "LID" contacts whose stored number is an internal id
 * (15+ digits, not a real phone). Real international numbers are at most 13 digits in practice.
 */
export const realPhone = (p?: string | null) => { const d = digitsOnly(p); return d.length >= 8 && d.length <= 13 ? d : ''; };
