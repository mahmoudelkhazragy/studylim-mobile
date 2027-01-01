import { tv } from './i18n';
import { colors } from './theme';

export type LeadStatus = 'new' | 'contacted' | 'interested' | 'not_responding' | 'qualified' | 'converted' | 'lost';

export const LEAD_STAGES: { key: LeadStatus; label: string; fg: string; bg: string }[] = [
  { key: 'new', label: 'جديد', fg: '#1D4ED8', bg: '#E6EEFF' },
  { key: 'contacted', label: 'تم التواصل', fg: '#0369A1', bg: '#E0F2FE' },
  { key: 'interested', label: 'مهتم', fg: '#B45309', bg: '#FEF3C7' },
  { key: 'not_responding', label: 'لا يرد', fg: '#C2410C', bg: '#FFEDD5' },
  { key: 'qualified', label: 'مؤهل', fg: '#7E22CE', bg: '#F3E8FF' },
  { key: 'converted', label: 'تم التحويل', fg: colors.success, bg: colors.successSoft },
  { key: 'lost', label: 'خسارة', fg: colors.danger, bg: colors.dangerSoft },
];
export const stageOf = (k?: string | null) => LEAD_STAGES.find((s) => s.key === k) || { key: (k || 'new') as LeadStatus, label: k || '—', fg: colors.muted, bg: colors.bg };

/** Stages for the quick bar in a chat: where he is now first, the rest in their usual order. */
export const stagesFrom = (now?: string | null) => [...LEAD_STAGES.filter((s) => s.key === now), ...LEAD_STAGES.filter((s) => s.key !== now)];

export const PRIORITY: Record<string, { label: string; fg: string }> = {
  high: { label: 'عالية', fg: colors.danger },
  medium: { label: 'متوسطة', fg: colors.warning },
  low: { label: 'منخفضة', fg: colors.muted },
};

const SOURCE_AR: Record<string, string> = {
  website: 'الموقع', web: 'الموقع', whatsapp: 'واتساب', referral: 'إحالة', apply_wizard: 'معالج التقديم', form: 'نموذج',
  facebook: 'فيسبوك', instagram: 'إنستغرام', tiktok: 'تيك توك', google: 'جوجل', manual: 'يدوي', import: 'استيراد', agent: 'وكيل',
  email: 'البريد', phone: 'هاتف', chatbot: 'البوت', bot: 'البوت',
};
export const sourceLabel = (s?: string | null) => (s ? SOURCE_AR[s.toLowerCase()] || s : '');

const COUNTRY_AR: Record<string, string> = {
  turkey: 'تركيا', 'northern cyprus': 'شمال قبرص', cyprus: 'قبرص', syria: 'سوريا', egypt: 'مصر', iraq: 'العراق', jordan: 'الأردن',
  yemen: 'اليمن', libya: 'ليبيا', lebanon: 'لبنان', palestine: 'فلسطين', 'saudi arabia': 'السعودية', kuwait: 'الكويت', qatar: 'قطر',
  oman: 'عُمان', bahrain: 'البحرين', uae: 'الإمارات', sudan: 'السودان', algeria: 'الجزائر', morocco: 'المغرب', tunisia: 'تونس',
  somalia: 'الصومال', iran: 'إيران', afghanistan: 'أفغانستان', malaysia: 'ماليزيا',
};
export const countryLabel = (c?: string | null) => (c ? tv(COUNTRY_AR[c.toLowerCase().trim()] || c) : '');

/** Same rules as the website: lead name, then a real contact name, then the phone. */
export function contactName(conv: { leads?: { name?: string | null } | null; inbox_contacts?: { name?: string | null; phone?: string | null; email?: string | null } | null }): string {
  const bad = (n?: string | null) => {
    if (!n) return true;
    const t = n.trim();
    if (t.length < 2 || ['WhatsApp Lead', '.', '-', '..', '...'].includes(t)) return true;
    if (/^\+?[\d\s\-()]+$/.test(t)) return true;
    return /^[.\-_~!@#$%^&*()+=?]+$/.test(t);
  };
  if (!bad(conv.leads?.name)) return conv.leads!.name!.trim();
  if (!bad(conv.inbox_contacts?.name)) return conv.inbox_contacts!.name!.trim();
  const ph = conv.inbox_contacts?.phone;
  return ph ? `+${ph.replace(/[^0-9]/g, '')}` : conv.inbox_contacts?.email || 'جهة اتصال';
}
