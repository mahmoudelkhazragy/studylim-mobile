import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { useAuth } from './auth';
import { supabase } from './supabase';

/* The agencies' students, for our own team. Reads and writes go straight to the tables: the database's row rules decide
 * who sees what (the administrator and the agents manager see all), the same rules the website's admin panel works with. */

const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? x[0] ?? null : x ?? null);
interface Named { name: string | null; name_en: string | null }

/** all: every agency's students. work: may open files, review them and move applications (all, or only the agencies the person is responsible for). */
export interface StudentRights { all: boolean; view: boolean; work: boolean }
/** Holds our own direct students in the same tables; it is not an agency. The server shows them only to who may see every file. */
export const OWN_STUDENTS = '42cc8575-b031-43a1-ba7d-a7b17d71d455';
/** Names of the agencies this person is responsible for: the agencies table itself may be closed to them. */
async function agencyNames() {
  const { data } = await supabase.rpc('app_agency_names');
  return new Map(((data || []) as { id: string; name: string }[]).map((a) => [a.id, a.name]));
}
export function useStudentRights() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['agency-student-rights', userId],
    enabled: !!userId,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<StudentRights> => {
      const { data, error } = await supabase.rpc('app_agency_rights');
      if (error) throw error;
      const r = (data || {}) as { admin?: boolean; all?: boolean; view?: boolean; own?: boolean };
      return { all: !!r.all, view: !!(r.all || r.view || r.own), work: !!(r.all || r.own) };
    },
  });
}

/* ───────── List ───────── */

export type StudentFilter = 'missing' | 'payment' | 'docs' | 'waiting' | 'none';
export interface AgencyStudent {
  id: string; name: string; nationality: string | null; phone: string | null; agentId: string; agent: string;
  apps: number; stage: string | null; program: string | null; university: string | null; at: string;
  missing: boolean; payment: boolean; docs: number; waiting: boolean;
}
export interface RawApp { id: string; stage: string; created_at: string; stage_updated_at: string | null; required_payment_amount: number | null; payment_status: string | null; major?: Named | Named[] | null; uni?: Named | Named[] | null }
export interface RawStudent {
  id: string; name: string; nationality: string | null; phone: string | null; created_at: string; agent_id: string; agent: { name: string } | { name: string }[] | null;
  apps: RawApp[] | null; docs: { doc_type: string; status: string | null; is_current: boolean | null; created_at: string }[] | null;
}
const DONE = ['closed', 'rejected'];
const paid = (s: string | null) => s === 'paid' || s === 'confirmed';
export const isAcceptance = (type: string) => /acceptance|offer_letter/.test(type);
export const toReview = (d: { doc_type: string; status: string | null; is_current?: boolean | null }) => d.is_current !== false && !isAcceptance(d.doc_type) && (!d.status || d.status === 'pending' || d.status === 'uploaded');

/** One line of the list. `lastSender`: who wrote last in each application's conversation. */
export function toStudent(s: RawStudent, lastSender: Map<string, string>): AgencyStudent {
  const when = (a: RawApp) => a.stage_updated_at || a.created_at;
  const apps = [...(s.apps || [])].sort((a, b) => Number(DONE.includes(a.stage)) - Number(DONE.includes(b.stage)) || when(b).localeCompare(when(a)));
  const main = apps[0], major = one(main?.major), uni = one(main?.uni), open = apps.filter((a) => !DONE.includes(a.stage));
  return {
    id: s.id, name: s.name, nationality: s.nationality, phone: s.phone, agentId: s.agent_id, agent: s.agent_id === OWN_STUDENTS ? 'طلابنا' : one(s.agent)?.name || '—',
    apps: apps.length, stage: main?.stage ?? null, program: major?.name || major?.name_en || null, university: uni?.name || uni?.name_en || null,
    at: [s.created_at, ...apps.map(when), ...(s.docs || []).map((d) => d.created_at)].sort().pop()!,
    missing: open.some((a) => a.stage === 'missing_documents'), payment: open.some((a) => !!a.required_payment_amount && !paid(a.payment_status)),
    docs: (s.docs || []).filter(toReview).length, waiting: apps.some((a) => lastSender.get(a.id) === 'agent'),
  };
}
export const matches = (s: AgencyStudent, f: StudentFilter | null) => !f || (f === 'none' ? !s.apps : f === 'docs' ? s.docs > 0 : s[f]);
const plain = (x: string | null) => (x || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
export function searchStudents(rows: AgencyStudent[], q: string) {
  const w = plain(q).trim(), digits = q.replace(/\D/g, '');
  if (!w) return rows;
  return rows.filter((s) => [s.name, s.agent, s.program, s.university].some((x) => plain(x).includes(w)) || (digits.length >= 4 && (s.phone || '').replace(/\D/g, '').includes(digits)));
}

export function useAgencyStudents(agentId?: string) {
  return useQuery({
    queryKey: ['agency-students', agentId || 'all'],
    queryFn: async () => {
      let q = supabase.from('agent_students').select('id,name,nationality,phone,created_at,agent_id,agent:agents(name),apps:agent_applications(id,stage,created_at,stage_updated_at,required_payment_amount,payment_status,major:majors(name,name_en),uni:universities(name,name_en)),docs:student_documents(doc_type,status,is_current,created_at)')
        .order('created_at', { ascending: false }).limit(1000);
      if (agentId) q = q.eq('agent_id', agentId);
      const [names, students, messages] = await Promise.all([agencyNames(), q, supabase.from('application_messages').select('application_id,sender_role,created_at').order('created_at', { ascending: false }).limit(1000)]);
      if (students.error) throw students.error;
      const last = new Map<string, string>();
      for (const m of (messages.data || []) as { application_id: string; sender_role: string }[]) if (!last.has(m.application_id)) last.set(m.application_id, m.sender_role);
      return ((students.data || []) as unknown as RawStudent[]).map((s) => toStudent({ ...s, agent: s.agent || (names.has(s.agent_id) ? { name: names.get(s.agent_id)! } : null) }, last)).sort((a, b) => b.at.localeCompare(a.at));
    },
  });
}

/* ───────── One student ───────── */

export interface StudentDoc { id: string; doc_type: string; file_name: string | null; file_url: string; status: string | null; reviewer_note: string | null; created_at: string; is_current: boolean | null }
export interface StudentFile {
  student: Record<string, string | null> & { id: string; name: string; agent_id: string };
  agent: { id: string; name: string; whatsapp_normalized: string | null } | null;
  apps: (RawApp & { application_number: string | null; degree: string | null; missing_docs_custom_note: string | null; required_payment_currency: string | null; major: Named | null; uni: Named | null })[];
  docs: StudentDoc[];
}
export function useAgencyStudent(id: string) {
  return useQuery({
    queryKey: ['agency-student', id],
    enabled: !!id,
    queryFn: async (): Promise<StudentFile | null> => {
      const { data, error } = await supabase.from('agent_students').select('*,agent:agents(id,name,whatsapp_normalized),apps:agent_applications(id,stage,created_at,stage_updated_at,required_payment_amount,required_payment_currency,payment_status,application_number,degree,missing_docs_custom_note,major:majors(name,name_en),uni:universities(name,name_en)),docs:student_documents(id,doc_type,file_name,file_url,status,reviewer_note,created_at,is_current)').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { agent, apps, docs, ...student } = data as unknown as StudentFile['student'] & { agent: StudentFile['agent'] | StudentFile['agent'][]; apps: StudentFile['apps']; docs: StudentDoc[] };
      return {
        student: student as unknown as StudentFile['student'], agent: one(agent) || (await agencyNames().then((n) => (n.has(student.agent_id) ? { id: student.agent_id, name: n.get(student.agent_id)!, whatsapp_normalized: null } : null))),
        apps: [...(apps || [])].map((a) => ({ ...a, major: one(a.major), uni: one(a.uni) })).sort((a, b) => Number(DONE.includes(a.stage)) - Number(DONE.includes(b.stage)) || b.created_at.localeCompare(a.created_at)),
        docs: (docs || []).filter((d) => d.is_current !== false).sort((a, b) => b.created_at.localeCompare(a.created_at)),
      };
    },
  });
}

/** Where a stored file is: a full address of our storage, or a bare path in the agencies' folder. */
export function filePlace(url: string): { bucket: string; path: string } | null {
  const m = /\/storage\/v1\/object\/(?:public\/|authenticated\/|sign\/)?([^/]+)\/([^?]+)/.exec(url);
  if (m) { try { return { bucket: m[1], path: decodeURIComponent(m[2]) }; } catch { return { bucket: m[1], path: m[2] }; } }
  return /^[a-z]+:\/\//i.test(url) ? null : { bucket: 'agent-documents', path: url };
}
/** The server checks the person's right to this file and writes down who opened it, then the address works for ten minutes. */
export async function openableUrl(table: 'student_documents' | 'application_stage_files', id: string): Promise<string> {
  const { data: url, error: refused } = await supabase.rpc('app_agency_open_file', { p_table: table, p_id: id });
  if (refused || !url) throw new Error(refused?.code === '42501' ? 'حسابك معندوش صلاحية يفتح الملف ده.' : 'تعذر فتح الملف، جرّب تاني.');
  const p = filePlace(String(url));
  if (!p) throw new Error('الملف ده مش موجود على السيرفر.');
  const { data, error } = await supabase.storage.from(p.bucket).createSignedUrl(p.path, 600);
  if (error || !data?.signedUrl) throw new Error('الملف مش موجود على السيرفر، اطلب من الوكيل يرفعه تاني.');
  return data.signedUrl;
}
export function useFileOpens(studentId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['agency-opens', studentId],
    enabled: enabled && !!studentId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agency_opens', { p_student: studentId });
      if (error) throw error;
      return (data || []) as { at: string; who: string; doc_type: string | null }[];
    },
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => { for (const k of ['agency-students', 'agency-student', 'agency-app', 'agency-opens']) qc.invalidateQueries({ queryKey: [k] }); };
}
/** The row rules answer a forbidden change with "nothing changed", not with an error. */
const changed = (r: { data: unknown[] | null; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
  if (!r.data?.length) throw new Error('حسابك معندوش صلاحية للتعديل ده.');
};

export function useReviewDoc() {
  const refresh = useRefresh();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (v: { id: string; ok: boolean; note?: string }) => changed(await supabase.from('student_documents')
      .update({ status: v.ok ? 'approved' : 'rejected', reviewer_note: v.ok ? null : v.note?.trim() || null, reviewed_by: userId, reviewed_at: new Date().toISOString() }).eq('id', v.id).select('id')),
    onSuccess: refresh,
  });
}

/* ───────── One application ───────── */

/** Stages a person moves an application to; "missing documents" has its own form. */
export const STAFF_STAGES = ['submitted', 'submitted_to_university', 'under_university_review', 'conditional_acceptance', 'waiting_confirmation', 'payment_pending', 'payment_confirmed', 'final_acceptance', 'registration', 'rejected', 'closed'];
export const MISSING_DOCS: { key: string; label: string }[] = [
  { key: 'passport', label: 'جواز السفر' }, { key: 'personal_photo', label: 'صورة شخصية' }, { key: 'diploma', label: 'الشهادة الدراسية' }, { key: 'transcript', label: 'كشف الدرجات' }, { key: 'diploma_translation', label: 'ترجمة الشهادة' },
  { key: 'equivalency', label: 'معادلة الشهادة' }, { key: 'language_cert', label: 'شهادة اللغة' }, { key: 'birth_certificate', label: 'شهادة الميلاد' }, { key: 'motivation_letter', label: 'خطاب الدافع' }, { key: 'recommendation_letter', label: 'رسالة التوصية' },
  { key: 'cv', label: 'السيرة الذاتية' }, { key: 'residence_proof', label: 'إثبات سكن' }, { key: 'other', label: 'مستند آخر' },
];
/** What the agency reads in its app: it shows this note, not the separate list. */
export const missingNote = (labels: string[], note: string) => `مطلوب: ${labels.join('، ')}${note.trim() ? `\n${note.trim()}` : ''}`.slice(0, 1000);

export interface AgencyApp {
  id: string; stage: string; agent_id: string; student_id: string; application_number: string | null; degree: string | null; intake_term: string | null; missing_docs_custom_note: string | null; outcome_note: string | null;
  required_payment_amount: number | null; required_payment_currency: string | null; required_payment_deadline: string | null; payment_status: string | null;
  student: string; agent: string; major: Named | null; uni: Named | null;
  missing: { id: string; document_label: string | null; document_key: string; is_received: boolean | null }[];
  history: { id: string; from_stage: string | null; to_stage: string; notes: string | null; created_at: string; changed_by: string | null }[];
  messages: { id: string; sender_role: string; message: string; created_at: string }[];
  files: { id: string; table: 'student_documents' | 'application_stage_files'; doc_type: string; file_name: string | null; file_url: string; created_at: string }[];
}
export function useAgencyApp(id: string) {
  return useQuery({
    queryKey: ['agency-app', id],
    enabled: !!id,
    refetchInterval: 60_000,
    queryFn: async (): Promise<AgencyApp | null> => {
      const [app, missing, history, messages, stageFiles, letters] = await Promise.all([
        supabase.from('agent_applications').select('id,stage,agent_id,student_id,application_number,degree,intake_term,missing_docs_custom_note,outcome_note,required_payment_amount,required_payment_currency,required_payment_deadline,payment_status,student:agent_students(name),agent:agents(name),major:majors(name,name_en),uni:universities(name,name_en)').eq('id', id).maybeSingle(),
        supabase.from('application_missing_documents').select('id,document_label,document_key,is_received').eq('application_id', id).order('created_at'),
        supabase.from('application_stage_history').select('id,from_stage,to_stage,notes,created_at,changed_by').eq('application_id', id).order('created_at', { ascending: false }),
        supabase.from('application_messages').select('id,sender_role,message,created_at').eq('application_id', id).order('created_at'),
        supabase.from('application_stage_files').select('id,doc_type,file_name,file_url,created_at,is_current').eq('application_id', id),
        supabase.from('student_documents').select('id,doc_type,file_name,file_url,created_at,is_current').eq('scope', 'application').eq('scope_id', id),
      ]);
      const broken = [app, missing, history, messages, stageFiles, letters].find((r) => r.error);
      if (broken) throw broken.error;
      if (!app.data) return null;
      const a = app.data as unknown as Omit<AgencyApp, 'student' | 'agent'> & { student: { name: string } | null; agent: { name: string } | null };
      const files = [...(stageFiles.data || []).map((f) => ({ ...f, table: 'application_stage_files' })), ...(letters.data || []).filter((d) => isAcceptance(String(d.doc_type))).map((f) => ({ ...f, table: 'student_documents' }))] as (AgencyApp['files'][number] & { is_current: boolean | null })[];
      return {
        ...a, student: one(a.student)?.name || '—', agent: one(a.agent)?.name || (await agencyNames()).get(a.agent_id) || '—', major: one(a.major), uni: one(a.uni),
        missing: (missing.data || []) as AgencyApp['missing'], history: (history.data || []) as AgencyApp['history'], messages: (messages.data || []) as AgencyApp['messages'],
        files: files.filter((f) => f.is_current !== false).sort((x, y) => y.created_at.localeCompare(x.created_at)),
      };
    },
  });
}

export function useMoveStage(app: AgencyApp | null | undefined) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (v: { stage: string; note?: string }) => {
      if (!app) return;
      const note = v.note?.trim() || null, wasMissing = app.stage === 'missing_documents';
      changed(await supabase.from('agent_applications').update({
        stage: v.stage, ...(v.stage === 'rejected' || v.stage === 'closed' ? { outcome_note: note } : {}),
        ...(wasMissing ? { missing_docs_resolved: true, missing_docs_resolved_at: new Date().toISOString(), missing_docs_custom_note: null } : {}),
      }).eq('id', app.id).select('id'));
    },
    onSuccess: refresh,
  });
}

export function useRequestDocs(app: AgencyApp | null | undefined) {
  const refresh = useRefresh();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (v: { keys: string[]; note: string }) => {
      if (!app) return;
      const docs = MISSING_DOCS.filter((d) => v.keys.includes(d.key)), waiting = new Set(app.missing.filter((m) => !m.is_received).map((m) => m.document_key));
      changed(await supabase.from('agent_applications').update({
        stage: 'missing_documents', missing_docs_requested_at: new Date().toISOString(), missing_docs_requested_by: userId, missing_docs_custom_note: missingNote(docs.map((d) => d.label), v.note), missing_docs_resolved: false, missing_docs_resolved_at: null,
      }).eq('id', app.id).select('id'));
      const rows = docs.filter((d) => !waiting.has(d.key)).map((d) => ({ application_id: app.id, document_key: d.key, document_label: d.label }));
      if (rows.length) { const { error } = await supabase.from('application_missing_documents').insert(rows); if (error) throw error; }
    },
    onSuccess: refresh,
  });
}

export function useReceived() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (v: { id: string; received: boolean }) => changed(await supabase.from('application_missing_documents').update({ is_received: v.received, received_at: v.received ? new Date().toISOString() : null }).eq('id', v.id).select('id')),
    onSuccess: refresh,
  });
}

export function useStaffAppMessage(id: string) {
  const refresh = useRefresh();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase.from('application_messages').insert({ application_id: id, sender_id: userId, sender_role: 'admin', message: text.trim().slice(0, 4000) });
      if (error) throw error;
    },
    onSuccess: refresh,
  });
}

export interface Commission { id: string; status: string; agent_payable_amount: number | null; currency: string | null; notes: string | null }
/** The agency's commission on one application; empty for whoever may not see money. */
export function useAppCommission(id: string) {
  return useQuery({
    queryKey: ['agency-app', id, 'commission'], enabled: !!id,
    queryFn: async () => {
      const { data, error: failed272 } = await supabase.from('agent_commissions').select('id,status,agent_payable_amount,currency,notes').eq('application_id', id).order('created_at', { ascending: false }).limit(1);
      if (failed272) throw failed272;
      return ((data || [])[0] ?? null) as Commission | null;
    },
  });
}
export function useDecideCommission() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (v: { id: string; approve: boolean; amount: number | null }) => {
      const { error } = await supabase.rpc('app_commission_decide', { p_id: v.id, p_approve: v.approve, p_amount: v.amount });
      if (error) throw new Error(/forbidden/.test(error.message) ? 'حسابك معندوش صلاحية للتعديل ده.' : error.message);
    },
    onSuccess: refresh,
  });
}

const LETTER_FROM: Record<string, string[]> = {
  conditional_acceptance: ['submitted', 'submitted_to_university', 'under_university_review', 'missing_documents'],
  final_acceptance: ['submitted', 'submitted_to_university', 'under_university_review', 'missing_documents', 'conditional_acceptance', 'waiting_confirmation', 'payment_pending', 'payment_confirmed'],
};
/** The stage a letter moves the application to, or null when it is already past it. */
export const stageAfterLetter = (type: string, stage: string) => (LETTER_FROM[type]?.includes(stage) ? type : null);

/** Uploads the university's letter and moves the application, like the website does. */
export function useUploadLetter(app: AgencyApp | null | undefined) {
  const refresh = useRefresh();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (v: { type: 'conditional_acceptance' | 'final_acceptance'; uri: string; name: string; mime: string }) => {
      if (!app) return;
      const bytes = await new File(v.uri).arrayBuffer();
      if (!bytes.byteLength) throw new Error('الملف فاضي');
      const path = `application/${app.id}/${Date.now()}_${v.name.replace(/[^\w.-]+/g, '_').slice(-80)}`;
      const up = await supabase.storage.from('deal-documents').upload(path, bytes, { contentType: v.mime, upsert: false });
      if (up.error) throw up.error;
      const next = stageAfterLetter(v.type, app.stage);
      if (next) changed(await supabase.from('agent_applications').update({ stage: next }).eq('id', app.id).select('id'));
      const old = app.files.filter((f) => f.table === 'student_documents' && f.doc_type === v.type).map((f) => f.id);
      // Saved as the student's paper first and tied to the application after: a letter inserted on an application makes the
      // database pick the stage by itself, and it sent applications past payment back to an earlier stage.
      const { data: row, error } = await supabase.from('student_documents').insert({
        student_id: app.student_id, agent_id: app.agent_id, doc_type: v.type, file_name: v.name, file_url: supabase.storage.from('deal-documents').getPublicUrl(path).data.publicUrl, file_size: bytes.byteLength, mime_type: v.mime,
        status: 'approved', uploaded_by: userId, category: 'acceptance', scope: 'student', is_current: true,
      }).select('id').single();
      if (error) throw error;
      const tied = await supabase.from('student_documents').update({ scope: 'application', scope_id: app.id }).eq('id', (row as { id: string }).id).select('id');
      changed(tied);
      if (old.length) await supabase.from('student_documents').update({ is_current: false }).in('id', old);
    },
    onSuccess: refresh,
  });
}
