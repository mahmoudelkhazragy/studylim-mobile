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
