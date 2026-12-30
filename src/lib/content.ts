import { useQuery } from '@tanstack/react-query';
import { lang } from './i18n';
import { currentQuestions, programTexts } from './shared/programText';
import { supabase } from './supabase';

/**
 * Long-form, per-language content written for the website (program, university and scholarship pages).
 * Every field is { ar, en, tr, ru, fa, tk, uz }; we show the app language, then English, then Arabic.
 */
type L10n = Record<string, unknown> | null | undefined;

export function pick(j: L10n): string {
  if (!j || typeof j !== 'object') return '';
  const v = (j as Record<string, unknown>)[lang] ?? (j as Record<string, unknown>).en ?? (j as Record<string, unknown>).ar;
  return typeof v === 'string' ? v.trim() : '';
}

export interface Faq { q: string; a: string }

export interface ProgramContent {
  title: string; summary: string; about: string; why: string; study: string; admission: string; documents: string;
  careers: string; fees: string; notes: string; faqs: Faq[];
}

export function useProgramContent(programId?: string | null) {
  return useQuery({
    queryKey: ['program-content', programId, lang],
    enabled: !!programId,
    staleTime: 6 * 3600_000,
    queryFn: async (): Promise<ProgramContent | null> => {
      const { data, error: failed31 } = await supabase.from('program_extended_content')
        .select('h1, hero_summary, long_description, why_choose, what_students_study, admission_requirements, required_documents, career_outcomes, tuition_notes, important_notes, faqs, publish_status')
        .eq('program_id', programId as string).maybeSingle();
      if (failed31) throw failed31;
      if (!data) return null;
      const d = data as Record<string, L10n | unknown[]>;
      const faqs = (Array.isArray(d.faqs) ? d.faqs : []).map((f) => {
        const x = f as { question?: L10n; answer?: L10n };
        return { q: pick(x.question), a: pick(x.answer) };
      }).filter((f) => f.q && f.a);
      // The same rules as the website: old prices and closed dates written in the texts are left out, the page shows today's.
      const x = programTexts({
        hero_summary: pick(d.hero_summary as L10n), long_description: pick(d.long_description as L10n), why_choose: pick(d.why_choose as L10n),
        what_students_study: pick(d.what_students_study as L10n), admission_requirements: pick(d.admission_requirements as L10n), required_documents: pick(d.required_documents as L10n),
        career_outcomes: pick(d.career_outcomes as L10n), tuition_notes: pick(d.tuition_notes as L10n), important_notes: pick(d.important_notes as L10n),
      });
      return {
        title: pick(d.h1 as L10n), summary: x.hero_summary || '', about: x.long_description || '', why: x.why_choose || '', study: x.what_students_study || '',
        admission: x.admission_requirements || '', documents: x.required_documents || '', careers: x.career_outcomes || '', fees: x.tuition_notes || '', notes: x.important_notes || '',
        faqs: currentQuestions(faqs.map((f) => ({ question: f.q, answer: f.a }))).map((f) => ({ q: f.question, a: f.answer })),
      };
    },
  });
}

export interface Campus { id: string; name: string; name_ar: string | null; name_tr: string | null; address: string | null }
/** The university's campuses, and its official calendar. */
export function useCampuses(universityId?: string | null) {
  return useQuery({
    queryKey: ['campuses', universityId], enabled: !!universityId, staleTime: 6 * 3600_000,
    queryFn: async () => {
      const [c, e] = await Promise.all([
        supabase.from('campuses').select('id,name,name_ar,name_tr,address').eq('university_id', universityId as string).eq('is_active', true).eq('is_public', true).order('is_default', { ascending: false }).order('name'),
        supabase.from('university_extended_info').select('academic_calendar_url').eq('university_id', universityId as string).maybeSingle(),
      ]);
      if (c.error) throw c.error; if (e.error) throw e.error;
      return { list: (c.data || []) as Campus[], calendar: (e.data as { academic_calendar_url: string | null } | null)?.academic_calendar_url || null };
    },
  });
}

export interface UniversityContent {
  about: string; advantages: string; admission: string; fees: string; campus: string; housing: string; experience: string; ranking: string; faqs: Faq[];
}

export function useUniversityContent(universityId?: string | null) {
  return useQuery({
    queryKey: ['university-content', universityId, lang],
    enabled: !!universityId,
    staleTime: 6 * 3600_000,
    queryFn: async (): Promise<UniversityContent | null> => {
      const cols = Array.from(new Set([`content_${lang}`, 'content_en', 'content_ar'])).join(', ');
      const { data, error: failed66 } = await supabase.from('university_extended_info').select(cols).eq('university_id', universityId as string).maybeSingle();
      if (failed66) throw failed66;
      if (!data) return null;
      const row = data as unknown as Record<string, Record<string, unknown> | null>;
      const c = row[`content_${lang}`] || row.content_en || row.content_ar;
      if (!c) return null;
      const s = (k: string) => (typeof c[k] === 'string' ? (c[k] as string).trim() : '');
      const faqs = (Array.isArray(c.faq) ? c.faq : []).map((f) => {
        const x = f as { question?: string; answer?: string };
        return { q: x.question || '', a: x.answer || '' };
      }).filter((f) => f.q && f.a);
      return {
        about: s('about'), advantages: s('advantages'), admission: s('admission_requirements'), fees: s('fees_overview'),
        campus: s('campus_life') || s('campus_facilities'), housing: s('housing_detail'), experience: s('student_experience'), ranking: s('ranking_info'), faqs,
      };
    },
  });
}

export interface ScholarshipContent { about: string; benefits: string[]; eligibility: string[]; steps: string[]; faqs: Faq[] }

const list = (j: L10n): string[] => {
  if (!j || typeof j !== 'object') return [];
  const v = (j as Record<string, unknown>)[lang] ?? (j as Record<string, unknown>).en ?? (j as Record<string, unknown>).ar;
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : '')).filter(Boolean);
  if (typeof v === 'string') return v.split('\n').map((x) => x.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean);
  return [];
};

export function useScholarshipContent(scholarshipId?: string | null) {
  return useQuery({
    queryKey: ['scholarship-content', scholarshipId, lang],
    enabled: !!scholarshipId,
    staleTime: 6 * 3600_000,
    queryFn: async (): Promise<ScholarshipContent | null> => {
      const { data, error: failed100 } = await supabase.from('scholarship_extended_content')
        .select('detailed_description, benefits, eligibility_criteria, application_process, faq').eq('scholarship_id', scholarshipId as string).maybeSingle();
      if (failed100) throw failed100;
      if (!data) return null;
      const d = data as Record<string, L10n>;
      const fj = d.faq as Record<string, unknown> | null;
      const fv = fj ? (fj[lang] ?? fj.en ?? fj.ar) : null;
      const faqs = (Array.isArray(fv) ? fv : []).map((f) => {
        const x = f as { question?: string; answer?: string };
        return { q: x.question || '', a: x.answer || '' };
      }).filter((f) => f.q && f.a);
      return { about: pick(d.detailed_description), benefits: list(d.benefits), eligibility: list(d.eligibility_criteria), steps: list(d.application_process), faqs };
    },
  });
}
