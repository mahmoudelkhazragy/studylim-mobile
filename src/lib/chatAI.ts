import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';
import type { Message } from './queries';

/* Bot draft + conversation summary (written by the WhatsApp bot into inbox_ai_suggestions). */

export interface ConversationAI {
  draft: { id: string; at: string; messages: string[]; handoff: boolean } | null;
  summary: { at: string; text: string | null; score: number | null; intent: string | null; language: string | null; slots: Record<string, string> | null } | null;
}

export function useConversationAI(conversationId: string, enabled: boolean, lastInboundAt?: string | null) {
  return useQuery({
    queryKey: ['conversation-ai', conversationId, lastInboundAt || ''],
    enabled: enabled && !!conversationId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_conversation_ai', { p_conversation_id: conversationId });
      if (error) throw error;
      return data as ConversationAI;
    },
  });
}

const SLOT_LABELS: Record<string, string> = {
  nationality: 'الجنسية', residence_country: 'بلد الإقامة', degree: 'الدرجة', major: 'التخصص', grade: 'المعدل',
  certificate_type: 'نوع الشهادة', graduation_year: 'سنة التخرج', study_language: 'لغة الدراسة', start_term: 'بداية الدراسة',
  university_interest: 'الجامعة', budget_fits: 'الميزانية مناسبة', passport: 'الجواز', is_parent: 'ولي أمر', finished_high_school: 'خلص الثانوية',
};
const INTENTS: Record<string, string> = {
  not_interested: 'مش مهتم حاليًا', ready_to_apply: 'جاهز يقدّم', price_inquiry: 'بيسأل عن الأسعار', info: 'بيستفسر',
  handoff: 'محتاج موظف', documents: 'بيبعت أوراق',
};

/** Known facts only ("unknown" / empty dropped), labelled in Arabic. */
export function summarySlots(slots: Record<string, string> | null | undefined) {
  return Object.entries(slots || {})
    .filter(([, v]) => v && v !== 'unknown' && v !== 'null')
    .map(([k, v]) => ({ label: SLOT_LABELS[k] || k, value: v === 'true' || v === 'yes' ? 'نعم' : v === 'false' || v === 'no' ? 'لا' : String(v) }));
}
export const intentLabel = (i?: string | null) => (i ? INTENTS[i] || i.replace(/_/g, ' ') : '');

/* Translation (ai-crm-assist action "translate"). */

export type TransLang = 'ar' | 'en' | 'fa' | 'tr' | 'fr' | 'ru' | 'ur' | 'uz' | 'tk';
export const LANG_NAMES: Record<TransLang, string> = { ar: 'العربي', en: 'الإنجليزي', fa: 'الفارسي', tr: 'التركي', fr: 'الفرنسي', ru: 'الروسي', ur: 'الأردو', uz: 'الأوزبكي', tk: 'التركماني' };

const ARABIC = /[\u0600-\u06FF]/;
const LETTER = /\p{L}/u;
/** A message worth translating to Arabic: has letters, mostly not Arabic script (Persian/Urdu share the script, see below). */
export function needsArabic(text: string) {
  const t = text.trim();
  if (t.length < 2 || !LETTER.test(t)) return false;
  if (!ARABIC.test(t)) return true;
  // Persian / Urdu: Arabic script with their own letters (پ چ ژ گ ک ی ٹ ڈ ڑ ں ے)
  return /[پچژگکیٹڈڑںے]/.test(t) && !/[ةىي]/.test(t);
}
export const isArabicText = (t: string) => ARABIC.test(t) && !needsArabic(t);

export async function translateTexts(texts: { id: string; text: string }[], target: TransLang) {
  const { data, error } = await supabase.functions.invoke('ai-crm-assist', { body: { action: 'translate', target, texts } });
  const d = data as { translations?: { id: string; text: string; source_lang?: string }[]; error?: string } | null;
  if (error || d?.error) throw new Error(d?.error || error?.message || 'تعذرت الترجمة');
  return d?.translations || [];
}

/** A message that somebody who works in `target` cannot read. Languages in Latin letters cannot be told apart here, so only another script counts for them. */
export function needsTranslation(text: string, target: TransLang) {
  if (target === 'ar') return needsArabic(text);
  const t = text.trim();
  if (t.length < 2 || !LETTER.test(t)) return false;
  if (target === 'fa' || target === 'ur') return !(ARABIC.test(t) && needsArabic(t));
  if (target === 'ru') return !/[\u0400-\u04FF]/.test(t);
  return ARABIC.test(t) || /[\u0400-\u04FF]/.test(t);
}

export interface Translations { map: Record<string, string>; lang?: string }
/** Translations into the reader's language of what he cannot read, on both sides of the chat, keyed by message id. */
export function useMessageTranslations(conversationId: string, messages: Message[] | undefined, on: boolean, target: TransLang) {
  const todo = (messages || [])
    .filter((m) => m.sender_type !== 'system' && !m.is_private && m.content && !/^\s*\[[^\]]*\]\s*$/.test(m.content) && needsTranslation(m.content, target))
    .slice(0, 20)
    .map((m) => ({ id: m.id, text: m.content as string, theirs: m.sender_type === 'contact' }));
  return useQuery<Translations>({
    queryKey: ['translations', conversationId, target, todo.map((t) => t.id).join(',')],
    enabled: on && todo.length > 0,
    staleTime: Infinity,
    gcTime: 24 * 3600_000,
    placeholderData: (prev, q) => (q?.queryKey[1] === conversationId && q?.queryKey[2] === target ? prev : undefined),
    queryFn: async () => {
      const out = await translateTexts(todo.map(({ id, text }) => ({ id, text })), target);
      const map: Record<string, string> = {};
      let lang: string | undefined;
      for (const t of out) {
        const src = todo.find((x) => x.id === t.id);
        if (src && t.text.trim() && t.text.trim() !== src.text.trim()) map[t.id] = t.text.trim();
        if (!lang && src?.theirs && t.source_lang) lang = t.source_lang.toLowerCase().slice(0, 2);
      }
      return { map, lang };
    },
  });
}

/** The customer's language: a non-Arabic language detected in their messages wins, then the bot summary. */
export function customerLang(summaryLang?: string | null, detected?: string): TransLang | null {
  if (detected && detected !== 'ar' && detected in LANG_NAMES) return detected as TransLang;
  const s = (summaryLang || '').toLowerCase();
  const byName: [string, TransLang][] = [['turkmen', 'tk'], ['arab', 'ar'], ['engl', 'en'], ['pers', 'fa'], ['farsi', 'fa'], ['turk', 'tr'], ['fren', 'fr'], ['russ', 'ru'], ['urdu', 'ur'], ['uzbek', 'uz']];
  const hit = byName.find(([k]) => s.includes(k));
  if (hit) return hit[1];
  return detected && detected in LANG_NAMES ? (detected as TransLang) : null;
}

/** What is still missing to apply for this lead: profile facts (lead row or what the bot learned) and core documents. */
export function profileGaps(lead: Record<string, unknown>, slots: Record<string, string> | null | undefined, docTypes: string[]) {
  const known = (k: string) => { const v = slots?.[k]; return !!v && v !== 'unknown' && v !== 'null'; };
  const has = (...keys: string[]) => keys.some((k) => { const v = lead[k]; return typeof v === 'string' ? !!v.trim() : v != null; });
  const checks: [string, boolean][] = [
    ['الجنسية', has('nationality', 'nationality_id') || known('nationality')],
    ['الدرجة', has('degree_interest') || known('degree')],
    ['التخصص', has('major_id', 'major_interest') || known('major')],
    ['المعدل', has('gpa') || known('grade')],
    ['صورة الجواز', docTypes.includes('passport') || known('passport')],
    ['الشهادة', docTypes.some((d) => /certificate|diploma|transcript/.test(d))],
  ];
  const missing = checks.filter(([, ok]) => !ok).map(([l]) => l);
  return { missing, pct: Math.round(((checks.length - missing.length) / checks.length) * 100) };
}
