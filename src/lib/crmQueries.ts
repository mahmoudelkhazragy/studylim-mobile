import { useMutation, useQuery, useQueryClient, type MutateOptions, onlineManager } from '@tanstack/react-query';
import { useAuth } from './auth';
import { supabase } from './supabase';

/* ───────── Team ───────── */

export interface StaffMember { id: string; name: string }

/** Sales staff who can own leads / conversations (admins + counselors), like the website's reassign list. */
export function useStaff() {
  return useQuery({
    queryKey: ['staff'],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data: holders, error: failed15 } = await supabase.rpc('role_holders', { _roles: ['admin', 'counselor'] });
      if (failed15) throw failed15;
      const ids = [...new Set(((holders || []) as { user_id: string }[]).map((h) => h.user_id))];
      if (!ids.length) return [] as StaffMember[];
      const { data: profiles, error: failed18 } = await supabase.from('user_profiles').select('user_id, full_name, email, is_active').in('user_id', ids);
      if (failed18) throw failed18;
      return ((profiles || []) as { user_id: string; full_name: string | null; email: string | null; is_active: boolean | null }[])
        .filter((p) => p.is_active !== false)
        .map((p) => ({ id: p.user_id, name: p.full_name || p.email?.split('@')[0] || '—' }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    },
  });
}

export function useStaffName() {
  const { data = [] } = useStaff();
  return (id?: string | null) => (id ? data.find((s) => s.id === id)?.name || 'موظف' : 'بدون مسؤول');
}

/* ───────── Conversation extras ───────── */

function useInvalidateConversation(conversationId: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['conversation', conversationId] });
    qc.invalidateQueries({ queryKey: ['conversations'] });
    qc.invalidateQueries({ queryKey: ['conv-meta', conversationId] });
  };
}

export function useConversationMeta(conversationId: string) {
  return useQuery({
    queryKey: ['conv-meta', conversationId],
    queryFn: async () => {
      const { data, error: failed47 } = await supabase.from('inbox_conversations').select('metadata, tags, priority, whatsapp_connection_id').eq('id', conversationId).maybeSingle();
      if (failed47) throw failed47;
      return (data || {}) as { metadata?: Record<string, unknown>; tags?: string[] | null; priority?: string | null; whatsapp_connection_id?: string | null };
    },
  });
}

export function useAssignConversation(conversationId: string, _leadId?: string | null) {
  const done = useInvalidateConversation(conversationId);
  const qc = useQueryClient();
  return useMutation({
    /** Server-side rules (same as the website's permissions): staff can claim an unowned chat and hand over their own. */
    mutationFn: async (userId: string | null) => {
      const { error } = await supabase.rpc('inbox_assign_conversation', { _conversation_id: conversationId, _assignee: userId });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { done(); qc.invalidateQueries({ queryKey: ['leads'] }); qc.invalidateQueries({ queryKey: ['lead'] }); qc.invalidateQueries({ queryKey: ['unread-total'] }); },
  });
}

export function useMarkUnread(conversationId: string) {
  const done = useInvalidateConversation(conversationId);
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('inbox_conversations').update({ unread_count: 1 }).eq('id', conversationId);
      if (error) throw error;
    },
    onSuccess: done,
  });
}

export function useToggleConversationBot(conversationId: string) {
  const done = useInvalidateConversation(conversationId);
  return useMutation({
    mutationFn: async (on: boolean) => {
      const { data, error: failed81 } = await supabase.from('inbox_conversations').select('metadata').eq('id', conversationId).maybeSingle();
      if (failed81) throw failed81;
      const meta = { ...(((data as { metadata?: Record<string, unknown> } | null)?.metadata) || {}), auto_reply_enabled: on };
      const { error } = await supabase.from('inbox_conversations').update({ metadata: meta }).eq('id', conversationId);
      if (error) throw error;
    },
    onSuccess: done,
  });
}

export function useSetConversationFields(conversationId: string) {
  const done = useInvalidateConversation(conversationId);
  return useMutation({
    mutationFn: async (patch: { tags?: string[]; priority?: string | null }) => {
      const { error } = await supabase.from('inbox_conversations').update(patch).eq('id', conversationId);
      if (error) throw error;
    },
    onSuccess: done,
  });
}

export interface Connection { id: string; name: string | null; label: string | null; phone_number: string | null; status: string | null; instance_name?: string | null }

export function useSwitchableConnections(currentId?: string | null) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['switchable-connections', userId, currentId],
    enabled: !!userId,
    queryFn: async () => {
      const [{ data: assigned, error: noNumbers }, { data: isAdmin }] = await Promise.all([
        supabase.from('whatsapp_connection_users').select('connection_id').eq('assignment_type', 'user').eq('assignment_id', userId!).eq('can_send', true).eq('can_switch', true),
        supabase.rpc('has_role', { _user_id: userId!, _role: 'admin' }),
      ]);
      if (noNumbers) throw noNumbers;
      let q = supabase.from('whatsapp_connections').select('id, name, label, phone_number, status, instance_name').eq('is_active', true).order('priority', { ascending: false });
      const ids = ((assigned || []) as { connection_id: string }[]).map((a) => a.connection_id);
      if (!isAdmin) { if (!ids.length) return [] as Connection[]; q = q.in('id', ids); }
      const { data, error: failed116 } = await q;
      if (failed116) throw failed116;
      return ((data || []) as Connection[]).filter((c) => c.id !== currentId);
    },
  });
}

export function useSwitchConnection(conversationId: string, leadId?: string | null, fromId?: string | null) {
  const done = useInvalidateConversation(conversationId);
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (to: Connection) => {
      const { data, error: failed127 } = await supabase.from('inbox_conversations').select('metadata').eq('id', conversationId).maybeSingle();
      if (failed127) throw failed127;
      const meta = { ...(((data as { metadata?: Record<string, unknown> } | null)?.metadata) || {}), instance: to.instance_name || undefined, connection_id: to.id };
      const { error } = await supabase.from('inbox_conversations').update({ whatsapp_connection_id: to.id, metadata: meta }).eq('id', conversationId);
      if (error) throw error;
      if (leadId) await supabase.from('leads').update({ current_whatsapp_connection_id: to.id }).eq('id', leadId);
      await supabase.from('whatsapp_channel_events').insert({
        event_type: 'number_switched', lead_id: leadId || null, conversation_id: conversationId, from_connection_id: fromId || null,
        to_connection_id: to.id, performed_by: userId, reason: 'mobile app', metadata: { new_instance: to.instance_name },
      });
    },
    onSuccess: done,
  });
}

export interface ConvNote { id: string; content: string; created_at: string; created_by: string | null }
export function useConversationNotes(conversationId: string) {
  return useQuery({
    queryKey: ['conv-notes', conversationId],
    queryFn: async () => {
      const { data, error: failed146 } = await supabase.from('inbox_conversation_notes').select('id, content, created_at, created_by').eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(100);
      if (failed146) throw failed146;
      return (data || []) as ConvNote[];
    },
  });
}
export function useAddConversationNote(conversationId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.from('inbox_conversation_notes').insert({ conversation_id: conversationId, content, created_by: userId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conv-notes', conversationId] }),
  });
}

/* ───────── AI assistant (same edge function as the website) ───────── */

export type AIMode = 'suggest_reply' | 'rewrite_professional' | 'rewrite_friendly' | 'summarize';

export async function runAI(mode: AIMode, conversationId: string, messages: { sender_type: string; content: string | null; created_at: string; content_type?: string | null }[], draft = '', hint = '') {
  const formatted = messages.slice(0, 30).reverse().map((m) => ({
    role: m.sender_type === 'contact' ? 'customer' : 'agent',
    content: m.content || '',
    timestamp: m.created_at,
    is_voice: m.content_type === 'ptt' || m.content_type === 'audio',
  }));
  const body: Record<string, unknown> = { action: mode, messages: formatted, conversation_id: conversationId, draft, language: 'ar' };
  if (hint.trim()) body.user_hint = hint.trim();
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await supabase.functions.invoke('ai-crm-assist', { body });
    const d = data as { result?: string; error?: string } | null;
    if (!error && !d?.error && d?.result) return d.result;
    if (attempt === 1) throw new Error(d?.error || error?.message || 'تعذر الحصول على اقتراح');
  }
  return '';
}

/* ───────── Leads: assign, create, edit, timeline, tasks ───────── */

function useInvalidateLead(leadId?: string) {
  const qc = useQueryClient();
  return () => {
    if (leadId) qc.invalidateQueries({ queryKey: ['lead', leadId] });
    qc.invalidateQueries({ queryKey: ['leads'] });
    qc.invalidateQueries({ queryKey: ['lead-counts'] });
    qc.invalidateQueries({ queryKey: ['conversations'] });
  };
}

export function useAssignLead(leadId: string) {
  const done = useInvalidateLead(leadId);
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (to: string | null) => {
      const { error } = await supabase.from('leads').update({ assigned_to: to }).eq('id', leadId);
      if (error) throw error;
      await supabase.from('crm_activities').insert({ lead_id: leadId, type: 'assigned', title: to === userId ? 'استلم العميل من التطبيق' : 'تم تغيير المسؤول من التطبيق', created_by: userId, payload: { assigned_to: to } });
    },
    onSuccess: done,
  });
}

export interface LeadInput {
  name: string; phone: string; email?: string; nationality?: string; country_interest?: string; degree_interest?: string;
  major_interest?: string; language_interest?: string; source?: string; notes?: string; priority?: string; assignToMe?: boolean;
}

export function useCreateLead() {
  const done = useInvalidateLead();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (v: LeadInput) => {
      const phone = v.phone.replace(/[^0-9+]/g, '');
      if (phone.replace(/\D/g, '').length >= 7) {
        const digits = phone.replace(/\D/g, '').slice(-9);
        const { data: dup } = await supabase.from('leads').select('id, name').is('merged_into', null).is('deleted_at', null).or(`phone.ilike.%${digits}%,whatsapp.ilike.%${digits}%`).limit(1);
        if (dup && dup.length) {
          const err = new Error(`الرقم مسجل بالفعل باسم ${(dup[0] as { name: string }).name}`) as Error & { leadId?: string };
          err.leadId = (dup[0] as { id: string }).id;
          throw err;
        }
      }
      const { data, error } = await supabase.from('leads').insert({
        name: v.name.trim(), full_name: v.name.trim(), phone, whatsapp: phone, email: v.email?.trim() || null,
        nationality: v.nationality || null, country_interest: v.country_interest || null, degree_interest: v.degree_interest || null,
        major_interest: v.major_interest || null, language_interest: v.language_interest || null, source: v.source || 'manual',
        notes: v.notes || null, priority: v.priority || 'medium', status: 'new', assigned_to: v.assignToMe ? userId : null,
      }).select('id').single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    onSuccess: done,
  });
}

export function useUpdateLead(leadId: string) {
  const done = useInvalidateLead(leadId);
  return useMutation({
    mutationFn: async (patch: Record<string, unknown>) => {
      const { error } = await supabase.from('leads').update(patch).eq('id', leadId);
      if (error) throw error;
    },
    onSuccess: done,
  });
}

export interface Activity { id: string; type: string; title: string | null; description: string | null; created_at: string; created_by: string | null }
export function useLeadActivities(leadId: string) {
  return useQuery({
    queryKey: ['lead-activities', leadId],
    queryFn: async () => {
      const { data, error: failed259 } = await supabase.from('crm_activities').select('id, type, title, description, created_at, created_by').eq('lead_id', leadId).order('created_at', { ascending: false }).limit(50);
      if (failed259) throw failed259;
      return (data || []) as Activity[];
    },
  });
}

export interface ActivityVars { leadId: string; userId: string | null; type: 'note' | 'call' | 'whatsapp' | 'meeting'; title: string; description?: string; at: string }
export async function saveActivity(v: ActivityVars) {
  const type = v.type === 'call' ? 'call_logged' : v.type === 'whatsapp' ? 'whatsapp_sent' : 'note';
  const { error } = await supabase.from('crm_activities').insert({ lead_id: v.leadId, type, title: v.title, description: v.description || null, created_by: v.userId, created_at: v.at });
  if (error) throw error;
  await supabase.from('leads').update({ last_activity_at: v.at }).eq('id', v.leadId);
}
/** A note or a logged call. Without a connection it waits in the app and goes out by itself later, with its real time. */
export function useAddActivity(leadId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const m = useMutation<void, Error, ActivityVars>({
    mutationKey: ['add-activity'],
    mutationFn: saveActivity,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lead-activities', leadId] }),
  });
  return {
    ...m,
    mutate: (v: Pick<ActivityVars, 'type' | 'title' | 'description'>, opts?: MutateOptions<void, Error, ActivityVars>) => {
      const vars = { ...v, leadId, userId, at: new Date().toISOString() };
      m.mutate(vars, opts);
      if (!onlineManager.isOnline()) opts?.onSuccess?.(undefined, vars, undefined, undefined as never);
    },
  };
}

export interface LeadTask { id: string; title: string; due_date: string | null; status: string; priority: string | null }
export function useLeadTasks(leadId: string) {
  return useQuery({
    queryKey: ['lead-tasks', leadId],
    queryFn: async () => {
      const { data, error: failed296 } = await supabase.from('crm_tasks').select('id, title, due_date, status, priority').eq('lead_id', leadId).order('due_date', { ascending: true, nullsFirst: false }).limit(50);
      if (failed296) throw failed296;
      return (data || []) as LeadTask[];
    },
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (v: { title: string; due: Date | null; leadId?: string | null; priority?: string; description?: string; assignee?: string | null }) => {
      const { error } = await supabase.from('crm_tasks').insert({
        title: v.title, description: v.description || null, due_date: v.due ? v.due.toISOString() : null, lead_id: v.leadId || null,
        priority: v.priority || 'medium', status: 'open', assigned_to: v.assignee || userId, created_by: userId, task_type: 'general',
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tasks'] }); qc.invalidateQueries({ queryKey: ['lead-tasks'] }); },
  });
}

/* ───────── Deals ───────── */

export const DEAL_STAGES: { key: string; label: string; fg: string; bg: string }[] = [
  { key: 'draft', label: 'مسودة', fg: '#475569', bg: '#EEF2F6' },
  { key: 'docs_pending', label: 'بانتظار المستندات', fg: '#B45309', bg: '#FEF3C7' },
  { key: 'submitted', label: 'مُرسل', fg: '#1D4ED8', bg: '#E6EEFF' },
  { key: 'under_review', label: 'قيد المراجعة', fg: '#0369A1', bg: '#E0F2FE' },
  { key: 'waiting_missing_docs', label: 'وثائق ناقصة', fg: '#C2410C', bg: '#FFEDD5' },
  { key: 'conditional_acceptance', label: 'قبول مشروط', fg: '#7E22CE', bg: '#F3E8FF' },
  { key: 'payment_pending', label: 'بانتظار الدفع', fg: '#A16207', bg: '#FEF9C3' },
  { key: 'tuition_paid', label: 'تم دفع الرسوم', fg: '#047857', bg: '#D1FAE5' },
  { key: 'accepted', label: 'مقبول', fg: '#15803D', bg: '#DCFCE7' },
  { key: 'enrolled', label: 'مسجل', fg: '#166534', bg: '#BBF7D0' },
  { key: 'rejected', label: 'مرفوض', fg: '#B91C1C', bg: '#FEE2E2' },
  { key: 'lost', label: 'خسارة', fg: '#B91C1C', bg: '#FEE2E2' },
];
export const dealStage = (k?: string | null) => DEAL_STAGES.find((s) => s.key === k) || { key: k || '', label: k || '—', fg: '#475569', bg: '#EEF2F6' };

export interface Deal {
  id: string; stage: string; deal_title: string | null; tracking_number: string | null; next_step: string | null; notes: string | null;
  net_tuition: number | null; tuition_total: number | null; payment_status: string | null; assigned_to: string | null; lead_id: string;
  updated_at: string; is_urgent: boolean | null; doc_completeness: number | null;
  leads: { name: string | null; phone: string | null } | null;
  universities: { name: string | null } | null;
  majors: { name: string | null; degree: string | null } | null;
}

const DEAL_SELECT = 'id, stage, deal_title, tracking_number, next_step, notes, net_tuition, tuition_total, payment_status, assigned_to, lead_id, updated_at, is_urgent, doc_completeness, leads(name, phone, custom_fields), universities:selected_university_id(name), majors:selected_program_id(name, degree)';

export function useDeals(stage: string | null, mine: boolean, search: string) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['deals', stage, mine, search, userId],
    queryFn: async () => {
      let q = supabase.from('crm_deals').select(DEAL_SELECT).order('updated_at', { ascending: false }).limit(200);
      if (stage) q = q.eq('stage', stage);
      else q = q.not('stage', 'in', '(lost,rejected)');
      if (mine && userId) q = q.eq('assigned_to', userId);
      const t = search.replace(/[%,()*\\]/g, ' ').trim();
      if (t) q = q.or(`deal_title.ilike.%${t}%,tracking_number.ilike.%${t}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as Deal[];
    },
  });
}

export function useLeadDeals(leadId: string) {
  return useQuery({
    queryKey: ['lead-deals', leadId],
    queryFn: async () => {
      const { data, error: failed368 } = await supabase.from('crm_deals').select(DEAL_SELECT).eq('lead_id', leadId).order('updated_at', { ascending: false });
      if (failed368) throw failed368;
      return (data || []) as unknown as Deal[];
    },
  });
}

export function useDeal(id: string) {
  return useQuery({
    queryKey: ['deal', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('crm_deals').select(DEAL_SELECT).eq('id', id).maybeSingle();
      if (error) throw error;
      return data as unknown as Deal | null;
    },
  });
}

export function useUpdateDeal(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Record<string, unknown>) => {
      const { error } = await supabase.from('crm_deals').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deal', id] }); qc.invalidateQueries({ queryKey: ['deals'] }); qc.invalidateQueries({ queryKey: ['lead-deals'] }); },
  });
}

export function useCreateDeal() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (v: { leadId: string; programId?: string | null; universityId?: string | null; title?: string }) => {
      const { data, error } = await supabase.from('crm_deals').insert({
        lead_id: v.leadId, selected_program_id: v.programId || null, selected_university_id: v.universityId || null,
        deal_title: v.title || null, stage: 'draft', assigned_to: userId,
      }).select('id').single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deals'] }); qc.invalidateQueries({ queryKey: ['lead-deals'] }); },
  });
}

/* ───────── Notifications ───────── */

export interface AppNotification { id: string; type: string; title: string; message: string | null; link: string | null; is_read: boolean; created_at: string; payload: Record<string, unknown> | null; entity_type: string | null; entity_id: string | null }

export function useNotifications() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['notifications', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error: failed422 } = await supabase.from('crm_notifications').select('id, type, title, message, link, is_read, created_at, payload, entity_type, entity_id')
        .eq('user_id', userId!).neq('status', 'resolved').order('created_at', { ascending: false }).limit(100);
      if (failed422) throw failed422;
      return (data || []) as AppNotification[];
    },
  });
}

export function useUnreadNotifications() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['notifications-unread', userId],
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error: failed436 } = await supabase.from('crm_notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId!).eq('is_read', false);
      if (failed436) throw failed436;
      return count || 0;
    },
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (ids?: string[]) => {
      let q = supabase.from('crm_notifications').update({ is_read: true }).eq('user_id', userId!).eq('is_read', false);
      if (ids?.length) q = q.in('id', ids);
      await q;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['notifications-unread'] }); },
  });
}
