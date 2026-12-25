import * as DocumentPicker from 'expo-document-picker';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { colors } from './theme';

/* ───────── Types ───────── */

export interface Mailbox { id: string; email: string; display_name: string; purpose: string | null; signature_html: string | null; can_send: boolean; is_default: boolean }
export type Folder = 'inbox' | 'sent' | 'failed' | 'scheduled' | 'drafts';
export interface EmailRow {
  id: string; conversation_id: string | null; account_email: string; direction: 'inbound' | 'outbound'; from_email: string | null; from_name: string | null;
  to_emails: string[] | null; subject: string | null; snippet: string; at: string; send_status: string | null; failure_reason: string | null; has_attachments: boolean;
}
export interface EmailAttachment { id: string; name: string; mime: string | null; size: number | null }
export interface EmailMessage {
  id: string; account_id: string; account_email: string; direction: 'inbound' | 'outbound'; from_email: string | null; from_name: string | null;
  to_emails: string[] | null; cc_emails: string[] | null; subject: string | null; body_html: string | null; body_text: string | null; at: string;
  send_status: string | null; failure_reason: string | null; attachments: EmailAttachment[];
}
export interface ScheduledEmail { id: string; account_email: string; to_emails: string[]; subject: string; send_at: string; status: string; error: string | null; conversation_id: string | null }
export interface Draft { id: string; account_id: string | null; to_emails: string[] | null; cc_emails: string[] | null; subject: string | null; body_text: string | null; body_html: string | null; in_reply_to_email_id: string | null; updated_at: string }
export interface Template { id: string; kind: 'template' | 'snippet'; name: string; subject: string | null; body_html: string | null; body_text: string | null }
export interface UploadedAttachment { id: string; file_name: string; size_bytes: number | null }

const PAGE = 40;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const splitEmails = (s: string) => s.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
export const validEmail = (s: string) => EMAIL_RE.test(s);
export const htmlToText = (h: string) =>
  h.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();
export const textToHtml = (t: string) =>
  `<div dir="auto">${t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!)).replace(/\n/g, '<br/>')}</div>`;
export const reSubject = (s: string | null | undefined, kind: 'reply' | 'forward' = 'reply') => {
  const base = (s || '').trim();
  const pre = kind === 'reply' ? 'Re: ' : 'Fwd: ';
  if (!base) return kind === 'reply' ? 'Re:' : 'Fwd:';
  return new RegExp(`^${kind === 'reply' ? 're' : 'fwd?'}:`, 'i').test(base) ? base : pre + base;
};

/* ───────── Queries ───────── */

export function useMailboxes() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['mailboxes', userId], enabled: !!userId, staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_my_mailboxes');
      if (error) throw error;
      return (data || []) as Mailbox[];
    },
  });
}

export function useEmailFolder(folder: Folder, account: string | null, search: string) {
  const { userId } = useAuth();
  return useInfiniteQuery({
    queryKey: ['email-folder', folder, account, search, userId],
    enabled: !!userId && (folder === 'inbox' || folder === 'sent' || folder === 'failed'),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('app_email_folder', { p_folder: folder, p_account: account, p_search: search.trim() || null, p_offset: pageParam, p_limit: PAGE });
      if (error) throw error;
      return (data || []) as EmailRow[];
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
  });
}

export function useScheduledEmails(enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['email-scheduled', userId], enabled: !!userId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_email_scheduled_list');
      if (error) throw error;
      return (data || []) as ScheduledEmail[];
    },
  });
}

export function useDrafts(enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['email-drafts', userId], enabled: !!userId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from('email_drafts')
        .select('id, account_id, to_emails, cc_emails, subject, body_text, body_html, in_reply_to_email_id, updated_at')
        .eq('user_id', userId!).order('updated_at', { ascending: false }).limit(100);
      if (error) throw error;
      return (data || []) as Draft[];
    },
  });
}

export function useEmailThread(conversationId: string | undefined) {
  return useQuery({
    queryKey: ['email-thread', conversationId], enabled: !!conversationId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_email_thread', { p_conversation: conversationId });
      if (error) throw error;
      return (data || []) as EmailMessage[];
    },
  });
}

export function useEmailTemplates() {
  return useQuery({
    queryKey: ['email-templates'], staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_email_templates');
      if (error) throw error;
      return (data || []) as Template[];
    },
  });
}

/* ───────── Actions ───────── */

export async function openAttachment(id: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('email-fetch-attachment', { body: { attachment_id: id } });
  const d = data as { url?: string; signed_url?: string; error?: string } | null;
  const url = d?.url || d?.signed_url;
  if (error || !url) throw new Error(d?.error || error?.message || 'تعذر فتح المرفق');
  return url;
}

/** Picks files and uploads them as outbound attachments (max 20MB each). */
export async function pickAndUploadAttachments(userId: string): Promise<UploadedAttachment[]> {
  const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
  if (res.canceled) return [];
  const out: UploadedAttachment[] = [];
  for (const f of res.assets) {
    if ((f.size ?? 0) > 20 * 1024 * 1024) throw new Error(`الملف ${f.name} أكبر من 20MB`);
    const ext = (f.name.split('.').pop() || 'bin').toLowerCase();
    const path = `${userId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
    const body = await (await fetch(f.uri)).arrayBuffer();
    const { error: upErr } = await supabase.storage.from('email-attachments').upload(path, body, { contentType: f.mimeType || 'application/octet-stream', upsert: false });
    if (upErr) throw new Error(`فشل رفع ${f.name}`);
    const { data, error } = await supabase.from('email_outbound_attachments')
      .insert({ user_id: userId, storage_path: path, file_name: f.name, mime_type: f.mimeType || null, size_bytes: f.size ?? null })
      .select('id, file_name, size_bytes').single();
    if (error) throw error;
    out.push(data as UploadedAttachment);
  }
  return out;
}

export interface OutgoingEmail {
  account_id: string; conversation_id?: string | null; to: string[]; cc?: string[]; subject: string; text: string;
  attachment_ids?: string[]; in_reply_to_email_id?: string | null; draft_id?: string | null;
}

/** Finds or opens the CRM conversation for a new email to someone (so replies thread into the inbox). */
export async function startEmailConversation(account: string, email: string, subject: string, name?: string): Promise<string> {
  const { data, error } = await supabase.rpc('app_email_start_conversation', { p_account: account, p_email: email, p_name: name ?? null, p_subject: subject });
  if (error) throw new Error(error.message.includes('invalid email') ? 'الإيميل مش صحيح' : error.message);
  return data as string;
}

export async function sendEmailNow(m: OutgoingEmail) {
  let conv = m.conversation_id ?? null;
  if (!conv && m.to.length === 1 && !m.in_reply_to_email_id) conv = await startEmailConversation(m.account_id, m.to[0], m.subject);
  const { data, error } = await supabase.functions.invoke('email-send', {
    body: {
      account_id: m.account_id, conversation_id: conv, to: m.to, cc: m.cc ?? [], subject: m.subject,
      body_html: textToHtml(m.text), body_text: m.text, attachment_ids: m.attachment_ids ?? [],
      in_reply_to_email_id: m.in_reply_to_email_id ?? undefined, draft_id: m.draft_id ?? undefined,
    },
  });
  const r = data as { ok?: boolean; error?: string } | null;
  if (error || r?.ok === false || r?.error) throw new Error(r?.error || error?.message || 'فشل إرسال الإيميل');
  return conv;
}

export async function scheduleEmail(m: OutgoingEmail, sendAt: Date) {
  let conv = m.conversation_id ?? null;
  if (!conv && m.to.length === 1 && !m.in_reply_to_email_id) conv = await startEmailConversation(m.account_id, m.to[0], m.subject);
  const { error } = await supabase.rpc('app_email_schedule', {
    p_account: m.account_id, p_conversation: conv, p_to: m.to, p_cc: m.cc ?? [], p_subject: m.subject,
    p_html: textToHtml(m.text), p_text: m.text, p_attachments: m.attachment_ids ?? [], p_in_reply: m.in_reply_to_email_id ?? null,
    p_send_at: sendAt.toISOString(),
  });
  if (error) throw new Error(error.message.includes('future') ? 'اختار وقت في المستقبل' : error.message);
  if (m.draft_id) await supabase.from('email_drafts').delete().eq('id', m.draft_id);
}

export async function saveDraft(userId: string, d: { id?: string | null; account_id: string | null; to: string[]; cc: string[]; subject: string; text: string; in_reply_to_email_id?: string | null }) {
  const row = {
    user_id: userId, account_id: d.account_id, to_emails: d.to, cc_emails: d.cc, subject: d.subject, body_text: d.text,
    body_html: textToHtml(d.text), in_reply_to_email_id: d.in_reply_to_email_id ?? null, updated_at: new Date().toISOString(),
  };
  if (d.id) { await supabase.from('email_drafts').update(row).eq('id', d.id); return d.id; }
  const { data } = await supabase.from('email_drafts').insert(row).select('id').single();
  return (data as { id: string } | null)?.id ?? null;
}

export async function cancelScheduled(id: string) {
  const { error } = await supabase.from('email_scheduled').update({ status: 'cancelled' }).eq('id', id).eq('status', 'scheduled');
  if (error) throw error;
}

export async function retryFailed(emailMessageId: string) {
  const { data, error } = await supabase.functions.invoke('email-send', { body: { retry_email_message_id: emailMessageId } });
  const r = data as { ok?: boolean; error?: string } | null;
  if (error || r?.ok === false || r?.error) throw new Error(r?.error || error?.message || 'فشلت إعادة الإرسال');
}

/** Drafts or polishes an email with AI. `brief` = what to say (any language); `current` = text to improve. */
export async function aiWriteEmail(opts: { brief?: string; current?: string; language: 'ar' | 'en' | 'tr'; context?: string }): Promise<{ subject?: string; text: string }> {
  const lang = { ar: 'Arabic (clear Modern Standard, warm)', en: 'English', tr: 'Turkish' }[opts.language];
  const { data, error } = await supabase.functions.invoke('ai-gateway-proxy', {
    body: {
      feature_key: 'email_compose', temperature: 0.4, max_tokens: 900,
      messages: [
        { role: 'system', content: `You write professional emails for StudyLim, a study-abroad consultancy in Istanbul (universities in Turkey, Northern Cyprus, Malaysia). Write in ${lang}. Be concise, polite and specific. Never invent prices, dates or scholarship amounts: if they are needed and not given, leave a clear [placeholder]. Reply with JSON only: {"subject": "...", "body": "plain text email with line breaks, no signature"}.` },
        { role: 'user', content: [opts.context ? `Conversation context:\n${opts.context}` : '', opts.brief ? `What the email should say:\n${opts.brief}` : '', opts.current ? `Improve this draft (keep its meaning):\n${opts.current}` : ''].filter(Boolean).join('\n\n') },
      ],
    },
  });
  const d = data as { choices?: { message?: { content?: string } }[]; error?: string } | null;
  if (error || d?.error) throw new Error('الكتابة بالذكاء الاصطناعي مش متاحة دلوقتي');
  const raw = d?.choices?.[0]?.message?.content || '';
  try {
    const j = JSON.parse((raw.match(/\{[\s\S]*\}/) || ['{}'])[0]) as { subject?: string; body?: string };
    if (j.body) return { subject: j.subject, text: j.body.trim() };
  } catch { /* fall through */ }
  return { text: raw.trim() };
}

export function useInvalidateEmail() {
  const qc = useQueryClient();
  return () => {
    for (const k of ['email-folder', 'email-scheduled', 'email-drafts', 'email-thread', 'conversations', 'messages']) qc.invalidateQueries({ queryKey: [k] });
  };
}

/* ───────── Campaigns ───────── */

export type Audience = 'agents' | 'leads';
export interface CampaignRow {
  id: string; name: string; audience: Audience; status: string; account_email: string | null; total: number; sent: number; failed: number;
  opened: number; clicked: number; bounced: number; unsub: number; pending: number; per_minute: number; scheduled_at: string | null; created_at: string; paused_reason: string | null;
}
export interface CampaignDetail {
  campaign: Record<string, unknown> & { id: string; name: string; status: string; audience: Audience; email_subject: string; email_body_html: string | null; body_text: string | null;
    total_recipients: number; sent_count: number; failed_count: number; opened_count: number; clicked_count: number; bounced_count: number; unsub_count: number;
    per_minute: number; scheduled_at: string | null; paused_reason: string | null; account_email: string | null; filters: Record<string, unknown> };
  by_status: Record<string, number>;
  recent: { email: string; name: string | null; status: string; at: string | null; opened_at: string | null; clicked_at: string | null; bounced_at: string | null; unsubscribed_at: string | null; error: string | null }[];
  warmup: { daily_cap: number; sent_today: number };
}

export function useCampaigns() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['email-campaigns', userId], enabled: !!userId, refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_email_campaigns');
      if (error) throw error;
      return (data || []) as CampaignRow[];
    },
  });
}

export function useCampaign(id: string | undefined) {
  return useQuery({
    queryKey: ['email-campaign', id], enabled: !!id, refetchInterval: 20_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_email_campaign', { p_id: id });
      if (error) throw error;
      return data as CampaignDetail;
    },
  });
}

export async function audienceCount(audience: Audience, filters: Record<string, unknown>) {
  const { data, error } = await supabase.rpc('app_email_campaign_audience', { p_audience: audience, p_filters: filters });
  if (error) throw new Error(error.message.includes('forbidden') ? 'مش عندك صلاحية الحملات' : error.message);
  return data as { total: number; sample: { email: string; name: string | null }[]; daily_cap: number };
}

export function useCreateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { name: string; account: string; audience: Audience; filters: Record<string, unknown>; subject: string; text: string; perMinute: number; scheduledAt: Date | null; launch: boolean }) => {
      const { data, error } = await supabase.rpc('app_email_campaign_create', {
        p_name: v.name, p_account: v.account, p_audience: v.audience, p_filters: v.filters, p_subject: v.subject,
        p_html: textToHtml(v.text), p_text: v.text, p_per_minute: v.perMinute, p_scheduled_at: v.scheduledAt?.toISOString() ?? null, p_launch: v.launch,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['email-campaigns'] }),
  });
}

export async function campaignAction(id: string, action: 'launch' | 'pause' | 'resume' | 'cancel') {
  const { data, error } = await supabase.rpc('app_email_campaign_action', { p_id: id, p_action: action });
  if (error) throw error;
  return data as string;
}

/** Days until the warm-up reaches a given daily volume (the server starts at 40/day and grows ~35% a day). */
export const warmupHint = (total: number, cap: number) =>
  total <= cap ? 'هتتبعت النهارده' : `هتتوزع على حوالي ${Math.max(2, Math.ceil(Math.log(total / Math.max(cap, 1)) / Math.log(1.35)) + 1)} أيام بسبب تسخين السيرفر`;

export interface CampaignOptions { tiers: { id: string; name: string }[]; agent_countries: string[]; agent_statuses: string[]; lead_statuses: string[]; lead_countries: string[]; daily_cap: number }
export function useCampaignOptions() {
  return useQuery({
    queryKey: ['email-campaign-options'], staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_email_campaign_options');
      if (error) throw error;
      return data as CampaignOptions;
    },
  });
}

export const CAMPAIGN_STATUS: Record<string, { label: string; fg: string; bg: string }> = {
  draft: { label: 'مسودة', fg: colors.muted, bg: colors.bg },
  sending: { label: 'بتتبعت', fg: colors.success, bg: colors.successSoft },
  paused: { label: 'متوقفة', fg: colors.warning, bg: colors.warningSoft },
  completed: { label: 'خلصت', fg: colors.brand, bg: colors.brandSoft },
  cancelled: { label: 'اتلغت', fg: colors.danger, bg: colors.dangerSoft },
};
export const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '—');
