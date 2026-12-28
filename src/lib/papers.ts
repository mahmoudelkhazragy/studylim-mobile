import { supabase } from './supabase';

/** What Gemini read on one photographed paper. Everything it could not read is absent. */
export interface PaperData {
  kind: 'passport' | 'diploma' | 'transcript' | 'national_id' | 'personal_photo' | 'other';
  full_name?: string; nationality?: string; passport_number?: string; date_of_birth?: string; passport_expiry?: string; gender?: string; father_name?: string; mother_name?: string;
  country?: string; graduation_year?: string; grade?: string; grade_max?: string;
}
const KINDS = ['passport', 'diploma', 'transcript', 'national_id', 'personal_photo', 'other'];
const PROMPT = 'You read photographed papers of one student for a university admissions office. Say what the paper is and copy what is printed on it. Reply with JSON only: {"kind": "passport | diploma | transcript | national_id | personal_photo | other", "full_name": "in Latin letters exactly as printed, given names then surname; leave out if the paper has it only in another script", "nationality": "country name in English (passport only)", "passport_number": "", "date_of_birth": "YYYY-MM-DD", "passport_expiry": "YYYY-MM-DD", "gender": "male|female", "father_name": "only if printed", "mother_name": "only if printed", "country": "country that issued the certificate, in English", "graduation_year": "YYYY", "grade": "the overall average, percentage, total marks or GPA printed on the paper, digits only", "grade_max": "the maximum it is out of, digits only: 100 for a percentage, else the printed maximum"}. On a passport trust the MRZ lines most. "diploma" is a secondary-school or university certificate, "transcript" a list of subjects with marks. Never work out an average yourself, never guess: leave out every field you cannot read. For a plain photo of a person answer {"kind": "personal_photo"} only.';

/** A mark and what it is out of → percent. Only for marks out of 20 or more: a GPA out of 4 has no fixed percentage. */
export function percentOf(grade?: string, max?: string): number | null {
  const n = Number(String(grade ?? '').replace(',', '.')), m = Number(String(max ?? '').replace(',', '.'));
  if (!(n > 0) || !(m >= 20) || n > m) return null;
  return Math.round((n / m) * 1000) / 10;
}

export function cleanPaper(raw: string): PaperData {
  const j = JSON.parse((raw.match(/\{[\s\S]*\}/) || ['{}'])[0]) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(j)) {
    const s = typeof v === 'number' ? String(v) : typeof v === 'string' ? v.trim() : '';
    if (s && !/^(unknown|n\/a|null|none|-)$/i.test(s)) out[k] = s;
  }
  for (const k of ['date_of_birth', 'passport_expiry']) if (out[k] && !/^\d{4}-\d{2}-\d{2}$/.test(out[k])) delete out[k];
  return { ...out, kind: (KINDS.includes(out.kind) ? out.kind : 'other') as PaperData['kind'] };
}

export async function readPaper(base64: string, mime = 'image/jpeg'): Promise<PaperData> {
  const { data, error } = await supabase.functions.invoke('ai-gateway-proxy', {
    body: {
      feature_key: 'agent_paper_reader', temperature: 0, max_tokens: 1500,
      messages: [
        { role: 'system', content: PROMPT },
        { role: 'user', content: [{ type: 'text', text: 'Read this paper.' }, { type: 'image_url', image_url: { url: `data:${mime};base64,${base64}` } }] },
      ],
    },
  });
  const d = data as { choices?: { message?: { content?: string } }[]; error?: string } | null;
  if (error || d?.error) throw new Error(d?.error || 'unreadable');
  return cleanPaper(d?.choices?.[0]?.message?.content || '');
}

const words = (s?: string) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
/** Two spellings of one person share at least two names; a certificate of somebody else does not. */
export const sameName = (a?: string, b?: string): boolean => {
  const x = words(a), y = words(b);
  if (x.length < 2 || y.length < 2) return true;
  return x.filter((w) => y.some((v) => v === w || (w.length > 4 && v.length > 4 && v.slice(0, 4) === w.slice(0, 4)))).length >= Math.min(2, x.length, y.length);
};

export interface FromPapers { name?: string; nationality?: string; passport_number?: string; date_of_birth?: string; gender?: string; father_name?: string; mother_name?: string; high_school_gpa?: string }
export type PaperWarning = 'names_differ' | 'passport_expired' | 'passport_expires_soon';
/** All the papers of one student → the form. The passport comes first for who he is, the certificate for his grade. */
export function mergePapers(papers: PaperData[], now = new Date()): { form: FromPapers; warnings: PaperWarning[] } {
  const by = (k: PaperData['kind']) => papers.filter((p) => p.kind === k);
  const pass = by('passport')[0], school = [...by('diploma'), ...by('transcript')], all = [...by('passport'), ...by('national_id'), ...school];
  const first = (k: keyof PaperData) => all.map((p) => p[k]).find(Boolean) as string | undefined;
  const graded = school.find((p) => percentOf(p.grade, p.grade_max) !== null) || school.find((p) => p.grade);
  const pct = graded && percentOf(graded.grade, graded.grade_max);
  const form: FromPapers = {
    name: first('full_name'), nationality: pass?.nationality, passport_number: pass?.passport_number, date_of_birth: first('date_of_birth'),
    gender: /^(male|female)$/.test(first('gender') || '') ? first('gender') : undefined, father_name: first('father_name'), mother_name: first('mother_name'),
    high_school_gpa: pct ? `${pct}%` : graded?.grade ? `${graded.grade}${graded.grade_max ? ` / ${graded.grade_max}` : ''}` : undefined,
  };
  const warnings: PaperWarning[] = [];
  if (pass?.full_name && school.some((p) => p.full_name && !sameName(p.full_name, pass.full_name))) warnings.push('names_differ');
  if (pass?.passport_expiry) {
    const left = new Date(pass.passport_expiry).getTime() - now.getTime();
    if (left < 0) warnings.push('passport_expired'); else if (left < 365 * 86400_000) warnings.push('passport_expires_soon');
  }
  return { form: Object.fromEntries(Object.entries(form).filter(([, v]) => v)) as FromPapers, warnings };
}
