import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { supabase } from './supabase';
import { track } from './analytics';
import { findPrograms } from './catalog';
import { siteLang, t } from './i18n';

/* ───────── The agency's own app: home, students, applications, wallet, referrals ───────── */

export const STAGES: Record<string, { label: string; tone: 'info' | 'warn' | 'good' | 'bad' | 'muted'; step: number }> = {
  submitted: { label: t('استلمنا الطلب'), tone: 'info', step: 1 },
  draft: { label: t('مسودة'), tone: 'muted', step: 1 },
  docs_pending: { label: t('مستنيين المستندات'), tone: 'warn', step: 1 },
  ready_for_review: { label: t('بنراجع الورق'), tone: 'info', step: 1 },
  ready_for_submission: { label: t('جاهز للإرسال للجامعة'), tone: 'info', step: 1 },
  submitted_to_university: { label: t('اتبعت للجامعة'), tone: 'info', step: 2 },
  under_university_review: { label: t('الجامعة بتراجعه'), tone: 'info', step: 3 },
  missing_documents: { label: t('مستندات ناقصة'), tone: 'warn', step: 2 },
  conditional_acceptance: { label: t('قبول مشروط'), tone: 'good', step: 4 },
  waiting_confirmation: { label: t('مستني تأكيد الطالب'), tone: 'info', step: 4 },
  payment_pending: { label: t('مستني الدفع'), tone: 'warn', step: 5 },
  accepted: { label: t('قبول نهائي'), tone: 'good', step: 5 },
  registration: { label: t('اتسجل في الجامعة'), tone: 'good', step: 6 },
  final_acceptance: { label: t('قبول نهائي'), tone: 'good', step: 5 },
  payment_confirmed: { label: t('الدفع اتأكد'), tone: 'good', step: 6 },
  rejected: { label: t('مرفوض'), tone: 'bad', step: 0 },
  closed: { label: t('مقفول'), tone: 'muted', step: 0 },
};
export const stageOf = (s?: string | null) => (s && STAGES[s]) || { label: s ? s.replace(/_/g, ' ') : t('بدون طلب'), tone: 'muted' as const, step: 0 };
export const JOURNEY = ['submitted', 'submitted_to_university', 'under_university_review', 'conditional_acceptance', 'payment_confirmed', 'final_acceptance', 'registration'];
const JOURNEY_ALIAS: Record<string, string> = { draft: 'submitted', docs_pending: 'submitted', ready_for_review: 'submitted', ready_for_submission: 'submitted', waiting_confirmation: 'conditional_acceptance', payment_pending: 'conditional_acceptance', accepted: 'final_acceptance', enrolled: 'registration' };
/** Where a stage stands on the line the agency sees; stages without a dot of their own count as the last dot passed. */
export const journeyIndex = (stage: string) => JOURNEY.indexOf(JOURNEY_ALIAS[stage] || stage);

export interface AgentHome {
  agent: { id: string; name: string; company: string | null; code: string | null; logo: string | null; slug: string | null; country: string | null; phone?: string | null; email?: string | null;
    tier: { name: string; name_en: string | null; color: string | null; share: number | null } | null; manager: { name: string } | null };
  counts: { students: number; applications: number; active: number; accepted: number; paid: number; missing_docs: number };
  stages: Record<string, number>;
  money: { due: number; paid: number; currency: string };
  attention: AppBrief[];
  recent: AppBrief[];
  news: { id: string; title: string; content: string; at: string }[];
  is_owner?: boolean;
}
export interface AppBrief { id: string; student: string; stage: string; at: string; note?: string | null; program: string | null; university: string | null }

const loadAgentHome = async () => {
  const { data, error } = await supabase.rpc('app_agent_home');
  if (error) throw error;
  return data as AgentHome;
};
export function useAgentHome() {
  return useQuery({ queryKey: ['agent-home'], queryFn: loadAgentHome });
}
/** Whose name, logo and phone an agency's own offer carries. Never ours: without the agency's details there is no file. */
export async function agencyBrand(qc: QueryClient) {
  const { agent } = await qc.fetchQuery({ queryKey: ['agent-home'], queryFn: loadAgentHome, staleTime: 5 * 60_000 });
  return { name: agent.company || agent.name, logo: await agencyLogoUrl(agent.logo), phone: agent.phone, email: agent.email };
}

/** The agency's own logo lives in its private folder; documents and posters need an address that opens. */
export async function agencyLogoUrl(logo: string | null | undefined): Promise<string | null> {
  if (!logo) return null;
  if (/^https?:/.test(logo)) return logo;
  const { data } = await supabase.storage.from('agent-documents').createSignedUrl(logo, 3600);
  return data?.signedUrl || null;
}
export function useAgencyLogo(logo: string | null | undefined) {
  return useQuery({ queryKey: ['agency-logo', logo], enabled: !!logo, staleTime: 30 * 60_000, queryFn: () => agencyLogoUrl(logo) });
}
export function useUploadAgencyLogo(agentId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (img: { base64: string; mime: string }) => {
      if (!agentId) throw new Error('agent');
      const bytes = Uint8Array.from(atob(img.base64), (c) => c.charCodeAt(0));
      // A new name every time, so no phone keeps showing the old picture.
      const path = `${agentId}/logo-${Date.now()}.${img.mime.includes('png') ? 'png' : 'jpg'}`;
      const { error } = await supabase.storage.from('agent-documents').upload(path, bytes, { contentType: img.mime, upsert: false });
      if (error) throw error;
      const { data, error: e2 } = await supabase.from('agents').update({ logo_url: path }).eq('id', agentId).select('id');
      if (e2) throw e2;
      if (!data?.length) throw new Error(t('صاحب الوكالة بس هو اللي يقدر يغيّر الشعار'));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agent-home'] }),
  });
}

/** What a new agency still has to do, in order. Null when everything is done. */
export function firstSteps(d: { logo: string | null; students: number; applications: number; signed: boolean; canSign: boolean }) {
  const steps = [
    { key: 'logo' as const, done: !!d.logo },
    ...(d.canSign || d.signed ? [{ key: 'contract' as const, done: d.signed }] : []),
    { key: 'student' as const, done: d.students > 0 },
    { key: 'application' as const, done: d.applications > 0 },
  ];
  const next = steps.find((x) => !x.done)?.key;
  return next ? { steps, next, count: steps.filter((x) => x.done).length } : null;
}

/** The page this student's family opens, under the agency's name. */
export function useFollowLink(studentId: string) {
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_follow_link', { p_student: studentId });
      if (error) throw error;
      const d = data as { token: string; opens: number; last_opened_at: string | null };
      return { ...d, url: `https://studylim.com/${pageLang}/follow/${d.token}` };
    },
  });
}
// The agency's pages are written in these languages; the others read English.
const pageLang = ['ar', 'en', 'tr', 'fa', 'ru'].includes(siteLang) ? siteLang : 'en';
export const officeUrl = (slug: string | null | undefined) => (slug ? `https://studylim.com/${pageLang}/o/${slug}` : null);

export interface StudentRow { id: string; name: string; nationality: string | null; phone: string | null; created_at: string; apps: number; stage: string | null; at: string }
export function useMyStudents(search: string) {
  return useQuery({
    queryKey: ['agent-students', search.trim()],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_students', { p_search: search.trim(), p_limit: 300 });
      if (error) throw error;
      return (data || []) as StudentRow[];
    },
  });
}

export interface StudentApp {
  id: string; stage: string; at: string; number: string | null; program: string | null; program_ar: string | null; degree: string | null;
  university: string | null; university_ar: string | null; logo: string | null; missing_note: string | null;
  payment: { amount: number; currency: string | null; deadline: string | null; status: string | null } | null;
}
export interface StudentDetail {
  student: Record<string, string | null> & { id: string; name: string };
  applications: StudentApp[];
  documents: { id: string; type: string; name: string; status: string | null; note: string | null; at: string }[];
}
export function useMyStudent(id: string) {
  return useQuery({
    queryKey: ['agent-student', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_student', { p_id: id });
      if (error) throw error;
      return data as StudentDetail;
    },
  });
}

export interface AppDetail extends Omit<StudentApp, 'payment' | 'at'> {
  student_id: string; student: string; intake: string | null; outcome_note: string | null;
  payment: { amount: number; currency: string | null; deadline: string | null; instructions: string | null; status: string | null } | null;
  history: { from: string | null; to: string; note: string | null; at: string }[];
  letters?: { id: string; type: string; name: string | null; path: string; at: string }[];
  messages: { id: string; role: string; text: string; at: string; mine: boolean }[];
  files: { id: string; stage: string | null; type: string; name: string; path: string; status: string | null; note: string | null; at: string }[];
}
export function useMyApplication(id: string) {
  return useQuery({
    queryKey: ['agent-app', id],
    enabled: !!id,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [{ data, error }, letters] = await Promise.all([
        supabase.rpc('app_agent_application', { p_id: id }),
        supabase.from('student_documents').select('id,doc_type,file_name,file_url,created_at,is_current').eq('scope', 'application').eq('scope_id', id).order('created_at', { ascending: false }),
      ]);
      if (error) throw error;
      const rows = (letters.data || []) as { id: string; doc_type: string; file_name: string | null; file_url: string; created_at: string; is_current: boolean | null }[];
      return { ...(data as AppDetail), letters: rows.filter((r) => r.is_current !== false).map((r) => ({ id: r.id, type: r.doc_type, name: r.file_name, path: r.file_url, at: r.created_at })) };
    },
  });
}

/** One of the student's papers, to look at again after sending it. */
export async function studentPaperUrl(id: string): Promise<string> {
  const { data } = await supabase.from('student_documents').select('file_url').eq('id', id).maybeSingle();
  const address = (data as { file_url?: string } | null)?.file_url;
  if (!address) throw new Error(t('تعذر فتح الملف'));
  return agencyFileUrl(address);
}

/** Opens a file the agency may see: its own folder directly, letters uploaded by our team through the server's check. */
export async function agencyFileUrl(address: string): Promise<string> {
  const m = /\/storage\/v1\/object\/(?:public\/|authenticated\/|sign\/)?([^/]+)\/([^?]+)/.exec(address);
  const bucket = m ? m[1] : 'agent-documents', path = m ? decodeURIComponent(m[2]) : address;
  const direct = await supabase.storage.from(bucket).createSignedUrl(path, 600);
  if (direct.data?.signedUrl) return direct.data.signedUrl;
  const { data } = await supabase.functions.invoke('get-signed-url', { body: { bucket, filePath: path } });
  const url = (data as { signedUrl?: string } | null)?.signedUrl;
  if (!url) throw new Error(t('تعذر فتح الملف'));
  return url;
}

export function useSendAppMessage(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase.rpc('app_agent_app_message', { p_id: id, p_text: text });
      if (error) throw error;
      track('agent_app_message', {}, 'agent-app');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agent-app', id] }),
  });
}

export interface Wallet {
  commissions: { id: string; student: string | null; amount: number; currency: string | null; status: string; due: string | null; paid: string | null; at: string }[];
  payouts: { id: string; amount: number; currency: string | null; status: string; date: string | null; ref: string | null; at: string }[];
}
export function useWallet() {
  return useQuery({
    queryKey: ['agent-wallet'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_wallet');
      if (error) throw error;
      return data as Wallet;
    },
  });
}

export interface Referrals { wa: string | null; total: number; month: number; recent: { name: string | null; status: string | null; at: string }[] }
export function useReferrals() {
  return useQuery({
    queryKey: ['agent-referrals'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_referrals');
      if (error) throw error;
      return data as Referrals;
    },
  });
}

/** A WhatsApp link to StudyLim carrying the agent code; the database credits the agent when the customer writes. */
export function referralLink(wa: string | null, code: string | null, lang: 'ar' | 'en' = 'ar') {
  if (!wa || !code) return null;
  const text = lang === 'ar'
    ? `مرحبًا، أريد الدراسة في الخارج عن طريق StudyLim (كود الشريك: ${code})`
    : `Hello, I want to study abroad with StudyLim (partner code: ${code})`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
}

/* ───────── Programs to apply to ───────── */

export interface ProgramHit { id: string; name: string; name_en: string | null; degree: string | null; language: string | null; university_id: string; university: string; country: string | null }
export function useProgramSearch(q: string) {
  return useInfiniteQuery({
    queryKey: ['agent-program-search', q.trim()],
    initialPageParam: 0,
    getNextPageParam: (last: ProgramHit[], all) => (last.length === 30 ? all.length * 30 : undefined),
    queryFn: async ({ pageParam }) => {
      const rows = await findPrograms({ search: q, country: [], degree: [], language: [], maxPrice: null }, pageParam, 30);
      return rows.map((r) => ({
        id: r.id, name: r.name, name_en: r.name_en, degree: r.degree, language: r.language, university_id: r.university_id || r.universities?.id || '',
        university: r.universities?.name_en || r.universities?.name || '', country: r.universities?.country || null,
      }));
    },
  });
}

/* ───────── New student: passport reading, save, documents, applications ───────── */

export interface NewStudent {
  name: string; email: string; phone: string; nationality: string; passport_number: string; date_of_birth: string;
  father_name: string; mother_name: string; gender: string; high_school_gpa: string; student_type: 'new' | 'transfer'; transfer_from_university: string; notes: string;
}
export interface PickedDoc { type: string; uri: string; name: string; mime: string }

export const DOC_TYPES = [
  { value: 'passport', label: t('جواز السفر') },
  { value: 'diploma', label: t('شهادة الثانوية / التخرج') },
  { value: 'transcript', label: t('كشف الدرجات') },
  { value: 'personal_photo', label: t('صورة شخصية') },
  { value: 'national_id', label: t('البطاقة / الهوية') },
  { value: 'other', label: t('ورق تاني') },
];

export async function uploadStudentDoc(agentId: string, studentId: string, doc: PickedDoc) {
  const bytes = await new File(doc.uri).arrayBuffer();
  if (!bytes.byteLength) throw new Error(t('الملف فاضي'));
  const safe = doc.name.replace(/[^\w.\-]+/g, '_').slice(-80);
  const path = `${agentId}/${studentId}/${doc.type}-${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from('agent-documents').upload(path, bytes, { contentType: doc.mime, upsert: false });
  if (error) throw error;
  const { data: auth } = await supabase.auth.getSession();
  const { error: e2 } = await supabase.from('student_documents').insert({
    student_id: studentId, agent_id: agentId, doc_type: doc.type, file_name: doc.name, file_url: path, file_size: bytes.byteLength,
    mime_type: doc.mime, uploaded_by: auth.session?.user.id ?? null,
  });
  if (e2) throw e2;
}

/** Same steps as the website wizard: student row → documents → one RPC that creates the lead, deal and applications → notify. */
export function useCreateStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ agentId, form, docs, programs }: { agentId: string; form: NewStudent; docs: PickedDoc[]; programs: ProgramHit[] }) => {
      const { data: auth } = await supabase.auth.getSession();
      const { data: st, error } = await supabase.from('agent_students').insert({
        agent_id: agentId, created_by: auth.session?.user.id ?? null,
        name: form.name.trim(), email: form.email.trim() || null, phone: form.phone.trim() || null,
        nationality: form.nationality.trim() || null, passport_number: form.passport_number.trim() || null,
        date_of_birth: form.date_of_birth.trim() || null, father_name: form.father_name.trim() || null, mother_name: form.mother_name.trim() || null,
        gender: form.gender || null, high_school_gpa: form.high_school_gpa.trim() || null, student_type: form.student_type,
        transfer_from_university: form.student_type === 'transfer' ? form.transfer_from_university.trim() || null : null,
        notes: form.notes.trim() || null,
      }).select('id').single();
      if (error) throw error;
      const studentId = (st as { id: string }).id;
      const failedDocs: string[] = [];
      for (const d of docs) {
        try { await uploadStudentDoc(agentId, studentId, d); } catch { failedDocs.push(d.name); }
      }
      let created = 0, appError: string | null = null;
      if (programs.length) {
        const { data: rows, error: e2 } = await supabase.rpc('agent_create_student_applications', {
          p_student: studentId, p_majors: programs.map((p) => ({ majorId: p.id, universityId: p.university_id })),
        });
        // The student is saved already: an error here must not send the agency back to the form to save him twice.
        if (e2) appError = t('اتسجل الطالب بس الطلبات ما اتعملتش: {0}', e2.message);
        const list = (rows || []) as { application_id: string; reused: boolean }[];
        created = list.length;
        await Promise.allSettled(list.filter((r) => r.application_id && !r.reused).map((r) => supabase.functions.invoke('notify-application', { body: { application_id: r.application_id } })));
      }
      track('agent_student_created', { programs: programs.length, docs: docs.length }, 'agent-new-student');
      return { studentId, created, failedDocs, appError };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agent-students'] });
      qc.invalidateQueries({ queryKey: ['agent-home'] });
    },
  });
}

export function useAddApplications(studentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (programs: ProgramHit[]) => {
      const { data: rows, error } = await supabase.rpc('agent_create_student_applications', {
        p_student: studentId, p_majors: programs.map((p) => ({ majorId: p.id, universityId: p.university_id })),
      });
      if (error) throw error;
      const list = (rows || []) as { application_id: string; reused: boolean }[];
      await Promise.allSettled(list.filter((r) => r.application_id && !r.reused).map((r) => supabase.functions.invoke('notify-application', { body: { application_id: r.application_id } })));
      return list.length;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agent-student', studentId] });
      qc.invalidateQueries({ queryKey: ['agent-home'] });
      qc.invalidateQueries({ queryKey: ['agent-students'] });
    },
  });
}

export function useUploadDoc(agentId: string | undefined, studentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (doc: PickedDoc) => {
      if (!agentId) throw new Error(t('حساب الوكالة مش جاهز'));
      await uploadStudentDoc(agentId, studentId, doc);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agent-student', studentId] }),
  });
}

/** States of commissions and payouts, on the wallet and on the statement. */
export const MONEY_STATUS: Record<string, string> = { requested: t('اتطلب الصرف'), pending: t('قيد المراجعة'), approved: t('معتمدة'), due: t('مستحقة'), eligible: t('مستحقة'), paid: t('اتصرفت'), completed: t('اتصرفت'), cancelled: t('ملغية'), rejected: t('مرفوضة') };

export const money = (n: number | null | undefined, cur?: string | null) =>
  `${Math.round(Number(n || 0)).toLocaleString('en-US')} ${cur || 'USD'}`;

export interface TierProgress {
  paid: number; year: number;
  assigned: { name: string; name_en: string | null; color: string | null } | null;
  earned: { name: string; name_en: string | null; min: number } | null;
  next: { name: string; name_en: string | null; min: number; left: number } | null;
  /** The general rate, a share of the tuition actually paid; the owner's only. The signed contract decides. */
  rate?: number | null;
  levels: { name: string; name_en: string | null; min: number; color: string | null; rate?: number | null }[];
}
export function useTierProgress(enabled = true) {
  return useQuery({
    queryKey: ['agent-tier'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_tier_progress');
      if (error) throw error;
      return data as TierProgress;
    },
  });
}

/** Below 60% a bachelor's is possible in Turkey only (owner rule). Returns the number when it can read one. */
export function gradePercent(v: string): number | null {
  const m = v.replace(/,/g, '.').match(/(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?/);
  if (!m) return null;
  const n = Number(m[1]), max = m[2] ? Number(m[2]) : 100;
  // "3.2 / 4" or a bare 3.2 is a GPA: there is no fixed percentage for it.
  if (max < 20 || (!m[2] && n <= 5)) return null;
  return n > 0 && n <= max ? Math.round((n / max) * 1000) / 10 : null;
}

export interface Team { is_owner: boolean; agent_id: string; members: { user_id: string; name: string | null; email: string | null; role: string; active: boolean; me: boolean; students: number }[] }
export function useTeam() {
  return useQuery({
    queryKey: ['agent-team'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_team');
      if (error) throw error;
      return data as Team;
    },
  });
}
export function useAddStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ agentId, name, email }: { agentId: string; name: string; email: string }) => {
      const { data, error } = await supabase.functions.invoke('create-agent-user', { body: { agent_id: agentId, role: 'staff', full_name: name.trim(), email: email.trim().toLowerCase() } });
      const d = data as { success?: boolean; temp_password?: string; error?: string } | null;
      if (d?.error) throw new Error(d.error);
      if (error || !d?.success) {
        let msg = error?.message || t('ما اتعملش');
        try { const ctx = (error as unknown as { context?: Response })?.context; const j = ctx ? await ctx.json() : null; if (j?.error) msg = j.error; } catch { /* keep */ }
        throw new Error(msg);
      }
      track('agent_staff_added', {}, 'agent-team');
      return d.temp_password || '';
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agent-team'] }),
  });
}
export function useSetMemberActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, active }: { userId: string; active: boolean }) => {
      const { error } = await supabase.rpc('app_agent_member_set_active', { p_user: userId, p_active: active });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agent-team'] }),
  });
}

export function useRequestPayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_request_payout', { p_note: null });
      if (error) {
        if (/payout_already_requested/.test(error.message)) throw new Error(t('عندك طلب صرف مفتوح بالفعل، وفريقنا بيراجعه.'));
        if (/nothing_due/.test(error.message)) throw new Error(t('لسه مفيش عمولة معتمدة للصرف.'));
        throw error;
      }
      track('agent_payout_requested', {}, 'agent-account');
      return data as { amount: number; currency: string };
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['agent-wallet'] }); qc.invalidateQueries({ queryKey: ['agent-home'] }); },
  });
}

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** A one-page account statement (commissions + transfers) for the agency, as HTML for expo-print. */
export function statementHtml(agency: { name: string; code: string | null }, w: Wallet, rtl: boolean) {
  const row = (cells: unknown[]) => `<tr>${cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`;
  const d = (x: string | null) => (x ? x.slice(0, 10) : '');
  return `<!DOCTYPE html><html dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1f2937;padding:28px;font-size:12px}
    h1{font-size:20px;margin:0 0 4px} .muted{color:#6b7280} table{width:100%;border-collapse:collapse;margin:10px 0 22px}
    th,td{border-bottom:1px solid #e5e7eb;padding:7px 6px;text-align:start} th{background:#f3f4f6;font-weight:600}
    h2{font-size:14px;margin:18px 0 4px}</style></head><body>
    <h1>StudyLim — ${esc(t('كشف حساب'))}</h1>
    <div class="muted">${esc(agency.name)}${agency.code ? ` · ${esc(agency.code)}` : ''} · ${new Date().toISOString().slice(0, 10)}</div>
    <h2>${esc(t('عمولة'))}</h2>
    <table><tr><th>${esc(t('الطالب'))}</th><th>${esc(t('الحالة'))}</th><th>${esc(t('التاريخ'))}</th><th>${esc(t('المبلغ'))}</th></tr>
    ${w.commissions.map((c) => row([c.student || '', MONEY_STATUS[c.status] || c.status, d(c.paid || c.due || c.at), money(c.amount, c.currency)])).join('') || row([t('مفيش'), '', '', ''])}</table>
    <h2>${esc(t('تحويل'))}</h2>
    <table><tr><th>${esc(t('المرجع'))}</th><th>${esc(t('الحالة'))}</th><th>${esc(t('التاريخ'))}</th><th>${esc(t('المبلغ'))}</th></tr>
    ${w.payouts.map((p) => row([p.ref || '', MONEY_STATUS[p.status] || p.status, d(p.date || p.at), money(p.amount, p.currency)])).join('') || row([t('مفيش'), '', '', ''])}</table>
    <div class="muted">İNGAZ DANIŞMANLIK İÇ VE DIŞ TİCARET LTD. ŞTİ. · studylim.com</div></body></html>`;
}
