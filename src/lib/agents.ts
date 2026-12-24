import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './auth';
import { supabase } from './supabase';
import { colors } from './theme';

/* Agents (partner agencies) management for staff.
 * Every read and write goes through SECURITY DEFINER RPCs that re-check RBAC on
 * the server (app_agent_*): hiding a button here is UX only, never security. */

export type AgentScope = 'all' | 'own' | 'none';

export interface AgentRow {
  id: string; name: string; company: string | null; country: string | null; city: string | null; status: string;
  email: string | null; whatsapp: string | null; agent_code: string | null; owner_id: string | null; owner_name: string | null;
  last_contact_at: string | null; students: number; has_login: boolean;
  language: string | null; next_follow_up_at: string | null; unread: number;
}

export interface AgentMeta {
  scope: AgentScope; can_create: boolean; can_bulk: boolean;
  owners: { id: string; name: string }[] | null; tiers: { id: string; name: string }[] | null; countries: string[] | null;
}

export interface AgentDetail {
  scope: AgentScope; can_edit: boolean; can_archive: boolean; can_manage_login: boolean; can_create_login: boolean; can_bulk: boolean;
  agent: {
    id: string; name: string; company: string | null; contact_person: string | null; email: string | null; phone: string | null;
    whatsapp: string | null; country: string | null; city: string | null; status: string; agent_code: string | null; website: string | null;
    tier_id: string | null; tier_name: string | null; owner_id: string | null; owner_name: string | null; created_at: string;
    last_contact_at: string | null; commission_rate: number | null; commission_type: string | null; language: string | null;
    next_follow_up_at: string | null; social_links: Record<string, string> | null; alt_emails: string[] | null; alt_phones: string[] | null;
    original_name: string | null;
    enrichment: {
      at: string; confidence: string; applied: string[] | null; evidence: string | null; not_found?: boolean;
      sources: { title: string | null; uri: string }[] | null;
      suggested: Partial<Record<'email' | 'website' | 'phone' | 'whatsapp' | 'city' | 'address' | 'instagram' | 'facebook' | 'linkedin', string | null>> | null;
    } | null;
  };
  login: { user_id: string; active: boolean; role: string; email: string | null }[] | null;
  stats: { students: number; commissions_total: number; commissions_pending: number };
  students: { id: string; name: string; status: string | null; nationality: string | null; created_at: string }[] | null;
  notes: { id: string; content: string; created_at: string; by: string | null }[] | null;
  timeline: { type: string; title: string; content: string | null; at: string; by: string | null }[] | null;
  conversations: { id: string; channel: string | null; preview: string | null; at: string | null; unread: number; subject: string | null }[] | null;
}

export const AGENT_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'muted' | 'danger' }> = {
  active: { label: 'نشط', tone: 'success' },
  imported_no_login: { label: 'بدون حساب دخول', tone: 'muted' },
  pending: { label: 'قيد المراجعة', tone: 'warning' },
  suspended: { label: 'موقوف', tone: 'danger' },
  archived: { label: 'مؤرشف', tone: 'danger' },
};

export function useAgentMeta() {
  const { role } = useAuth();
  return useQuery({
    queryKey: ['agent-meta'],
    enabled: role === 'staff',
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_meta');
      if (error) throw error;
      return data as AgentMeta;
    },
  });
}

export interface AgentFilters { search: string; status: string | null; country: string | null; owner: string | null }
const PAGE = 30;

export function useAgents(f: AgentFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['agents', f],
    enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('app_agents_list', {
        p_search: f.search.trim() || null, p_status: f.status, p_country: f.country, p_owner: f.owner, p_limit: PAGE, p_offset: pageParam,
      });
      if (error) throw error;
      return data as { scope: AgentScope; total: number; items: AgentRow[] };
    },
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.items.length, 0);
      return last.items.length === PAGE && loaded < last.total ? loaded : undefined;
    },
  });
}

export function useAgent(id: string) {
  return useQuery({
    queryKey: ['agent', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_detail', { p_id: id });
      if (error) throw error;
      return data as AgentDetail;
    },
  });
}

function useRefreshAgents() {
  const qc = useQueryClient();
  return (id?: string) => {
    qc.invalidateQueries({ queryKey: ['agents'] });
    if (id) qc.invalidateQueries({ queryKey: ['agent', id] });
  };
}

export interface AgentFormValues {
  id?: string; name: string; company: string; contact_person: string; whatsapp: string; email: string;
  country: string; city: string; tier_id: string; owner_id: string; language: string;
}

const SAVE_ERRORS: Record<string, string> = {
  name_required: 'اسم الوكيل مطلوب.',
  whatsapp_required: 'رقم الواتساب مطلوب ولازم يكون كامل بكود الدولة.',
  forbidden: 'معندكش صلاحية للإجراء ده.',
  not_found: 'الوكيل مش موجود.',
};
export function agentErrorText(e: unknown) {
  const m = e instanceof Error ? e.message : String(e ?? '');
  const key = Object.keys(SAVE_ERRORS).find((k) => m.includes(k));
  return key ? SAVE_ERRORS[key] : m || 'حصل خطأ، جرّب تاني.';
}

export class DuplicateAgentError extends Error {
  constructor(public agentId: string, public agentName: string) { super(`فيه وكيل بنفس الرقم أو الإيميل: ${agentName}`); }
}

export function useSaveAgent() {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: async ({ values, force }: { values: AgentFormValues; force?: boolean }) => {
      const { data, error } = await supabase.rpc('app_agent_save', { p: { ...values, force: !!force } });
      if (error) throw error;
      const r = data as { ok: boolean; id?: string; duplicate?: { id: string; name: string } };
      if (!r.ok && r.duplicate) throw new DuplicateAgentError(r.duplicate.id, r.duplicate.name);
      return r.id as string;
    },
    onSuccess: (id) => refresh(id),
  });
}

export function useArchiveAgent(id: string) {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: async (archive: boolean) => {
      const { error } = await supabase.rpc('app_agent_archive', { p_id: id, p_archive: archive });
      if (error) throw error;
    },
    onSuccess: () => refresh(id),
  });
}

export function useAddAgentNote(id: string) {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.rpc('app_agent_add_note', { p_agent: id, p_content: content });
      if (error) throw error;
    },
    onSuccess: () => refresh(id),
  });
}

async function callFn<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) msg = j.error; } catch { /* keep message */ }
    throw new Error(msg);
  }
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as T;
}

/** Portal login for an agency (existing edge function). Returns the generated temporary password once. */
export function useCreateAgentLogin(id: string) {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: (v: { email: string; full_name: string }) =>
      callFn<{ success: boolean; email: string; temp_password: string }>('create-agent-user', { agent_id: id, email: v.email, full_name: v.full_name, role: 'owner' }),
    onSuccess: () => refresh(id),
  });
}

export function useToggleAgentLogin(id: string) {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: (v: { user_id: string; activate: boolean }) =>
      callFn('manage-agent-account', { action: v.activate ? 'activate' : 'suspend', user_id: v.user_id }),
    onSuccess: () => refresh(id),
  });
}

export const toneColors = (tone: 'success' | 'warning' | 'muted' | 'danger') => ({
  success: { fg: colors.success, bg: colors.successSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  muted: { fg: colors.muted, bg: colors.bg },
}[tone]);

/** Opens (or creates) the agent's WhatsApp conversation and returns its id, so the normal chat screen can send. */
export function useOpenAgentWhatsApp(id: string) {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_open_whatsapp', { p_agent: id });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => refresh(id),
  });
}

export interface CampaignFilters { status: string | null; country: string | null; owner: string | null; search: string }

export function useCampaignTargets(f: CampaignFilters, enabled: boolean) {
  return useQuery({
    queryKey: ['agent-campaign-targets', f],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agents_bulk_targets', {
        p_status: f.status, p_country: f.country, p_owner: f.owner, p_search: f.search.trim() || null,
      });
      if (error) throw error;
      return data as { count: number; ids: string[] };
    },
  });
}

export interface AgentCampaign {
  id: string; name: string | null; status: string; total: number; sent: number; failed: number; created_at: string | null;
  finished_at: string | null; next_run_at: string | null; preview: string | null; by: string | null; paused: boolean;
}

export function useAgentCampaigns(enabled = true) {
  return useQuery({
    queryKey: ['agent-campaigns'],
    enabled,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_campaigns', { p_limit: 20 });
      if (error) throw error;
      return (data || []) as AgentCampaign[];
    },
  });
}

/** Queues a WhatsApp campaign to the given agents. The server sends at most one message per minute. */
export function useSendAgentCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { ids: string[]; message: string; name: string }) =>
      callFn<{ jobId: string | null; total: number }>('send-agent-bulk-message', {
        recipients: v.ids.map((id) => ({ id })), message: v.message, campaign_name: v.name,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agent-campaigns'] }),
  });
}

const OPEN_ERRORS: Record<string, string> = {
  no_whatsapp: 'الوكيل ملوش رقم واتساب.',
  no_whatsapp_connection: 'مفيش رقم واتساب شغال في النظام دلوقتي.',
};
export function openErrorText(e: unknown) {
  const m = e instanceof Error ? e.message : String(e ?? '');
  const key = Object.keys(OPEN_ERRORS).find((k) => m.includes(k));
  return key ? OPEN_ERRORS[key] : agentErrorText(e);
}

/* ───────── Dashboard, inbox, offers, follow-ups, enrichment ───────── */

export interface AgentsDashboard {
  scope: AgentScope; total: number; active: number; no_owner: number; mine: number; follow_up_due: number; never_contacted: number;
  new_week: number; students_total: number; unread_convs: number; missing_email: number; suggestions: number;
  by_language: Record<string, number> | null; top_countries: { c: string; n: number }[] | null;
}

export function useAgentsDashboard(enabled = true) {
  return useQuery({
    queryKey: ['agents-dashboard'],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agents_dashboard');
      if (error) throw error;
      return data as AgentsDashboard;
    },
  });
}

export interface AgentInboxRow {
  conversation_id: string; agent_id: string; agent_name: string; country: string | null; language: string | null; channel: string;
  preview: string | null; at: string | null; unread: number; status: string; owner_name: string | null; subject: string | null; waiting: boolean | null;
}

export function useAgentInbox(filter: string, enabled = true) {
  return useQuery({
    queryKey: ['agent-inbox', filter],
    enabled,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_inbox', { p_filter: filter, p_limit: 100 });
      if (error) throw error;
      return (data || []) as AgentInboxRow[];
    },
  });
}

export interface AgentOffer {
  id: string; slug: string; title: string; title_en: string | null; title_fa: string | null; title_tr: string | null;
  university: string | null; university_ar: string | null; degree: string | null; country: string | null;
  student_price: number | null; full_price: number | null; agent_price: number | null; custom_price: boolean; currency: string; url: string;
}

export function useAgentOffers(agentId: string) {
  return useQuery({
    queryKey: ['agent-offers', agentId],
    enabled: !!agentId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_offers', { p_agent: agentId });
      if (error) throw error;
      return (data || []) as AgentOffer[];
    },
  });
}

export function useAssignAgents() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { ids: string[]; owner: string | null }) => {
      const { data, error } = await supabase.rpc('app_agents_assign', { p_ids: v.ids, p_owner: v.owner });
      if (error) throw error;
      return data as { updated: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      qc.invalidateQueries({ queryKey: ['agent'] });
      qc.invalidateQueries({ queryKey: ['agents-dashboard'] });
    },
  });
}

export function useAgentFollowUp(id: string) {
  const refresh = useRefreshAgents();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { at: string | null; note?: string }) => {
      const { error } = await supabase.rpc('app_agent_set_followup', { p_agent: id, p_at: v.at, p_note: v.note || null });
      if (error) throw error;
    },
    onSuccess: () => { refresh(id); qc.invalidateQueries({ queryKey: ['agents-dashboard'] }); },
  });
}

export function useEnrichAgent(id: string) {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: () => callFn<{ results: { applied?: string[]; confidence?: string; error?: string }[] }>('agent-enrich', { agent_id: id }),
    onSuccess: () => refresh(id),
  });
}

export function useApplySuggestion(id: string) {
  const refresh = useRefreshAgents();
  return useMutation({
    mutationFn: async (fields: string[]) => {
      const { error } = await supabase.rpc('app_agent_apply_suggestion', { p_agent: id, p_fields: fields });
      if (error) throw error;
    },
    onSuccess: () => refresh(id),
  });
}

/* Offer message in the agent's language. Agent prices are for the agent only; the student price is shown as the public one. */
export type OfferLang = 'ar' | 'en' | 'fa' | 'tr' | 'fr';
const money = (n: number | null, cur: string) => (n == null ? '—' : `${Math.round(n).toLocaleString('en')} ${cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur}`);
const T: Record<OfferLang, { hi: (n: string) => string; intro: string; agent: string; student: string; full: string; link: string; outro: string }> = {
  ar: { hi: (n) => `مرحبًا ${n}،`, intro: 'يسعدنا نشارككم أحدث منح StudyLim المتاحة لطلابكم:', agent: 'سعر الوكيل', student: 'سعر الطالب', full: 'السعر الأصلي', link: 'التفاصيل', outro: 'المنح محدودة المقاعد. ابعتوا لنا بيانات الطالب ونحجز له مباشرة.' },
  en: { hi: (n) => `Hello ${n},`, intro: 'Here are the latest StudyLim scholarships available for your students:', agent: 'Agent price', student: 'Student price', full: 'Original fee', link: 'Details', outro: 'Seats are limited. Send us the student\'s documents and we will reserve the seat right away.' },
  fa: { hi: (n) => `سلام ${n}،`, intro: 'جدیدترین بورسیه‌های StudyLim برای دانشجویان شما:', agent: 'قیمت نماینده', student: 'قیمت دانشجو', full: 'شهریه اصلی', link: 'جزئیات', outro: 'ظرفیت محدود است. مدارک دانشجو را بفرستید تا همان لحظه رزرو کنیم.' },
  tr: { hi: (n) => `Merhaba ${n},`, intro: 'Öğrencileriniz için güncel StudyLim burs fırsatları:', agent: 'Acente fiyatı', student: 'Öğrenci fiyatı', full: 'Normal ücret', link: 'Detaylar', outro: 'Kontenjan sınırlıdır. Öğrencinin evraklarını gönderin, hemen yer ayıralım.' },
  fr: { hi: (n) => `Bonjour ${n},`, intro: 'Voici les dernières bourses StudyLim disponibles pour vos étudiants :', agent: 'Prix agent', student: 'Prix étudiant', full: 'Frais normaux', link: 'Détails', outro: 'Places limitées. Envoyez-nous les documents de l\'étudiant et nous réservons sa place immédiatement.' },
};
export function buildOfferMessage(lang: OfferLang, agentName: string, offers: AgentOffer[], showStudentPrice: boolean) {
  const t = T[lang];
  const title = (o: AgentOffer) => (lang === 'ar' ? o.title : lang === 'fa' ? o.title_fa || o.title_en : lang === 'tr' ? o.title_tr || o.title_en : o.title_en) || o.title;
  const uni = (o: AgentOffer) => (lang === 'ar' ? o.university_ar || o.university : o.university || o.university_ar) || '';
  const url = (o: AgentOffer) => o.url.replace(/studylim\.com\/[a-z]{2}\//, `studylim.com/${lang === 'fr' ? 'en' : lang}/`);
  const lines = offers.map((o) => [
    `🎓 *${uni(o)}*${o.degree ? ` · ${o.degree}` : ''}`,
    `${title(o)}`,
    `• ${t.agent}: *${money(o.agent_price, o.currency)}*`,
    showStudentPrice ? `• ${t.student}: ${money(o.student_price, o.currency)}` : null,
    o.full_price ? `• ${t.full}: ~${money(o.full_price, o.currency)}~` : null,
    `${t.link}: ${url(o)}`,
  ].filter(Boolean).join('\n'));
  return [t.hi(agentName), '', t.intro, '', lines.join('\n\n'), '', t.outro].join('\n');
}
