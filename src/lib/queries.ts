import { fnError } from './fnError';
import { type MutateOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { orderWaiting, toWaiting, type WaitingChat } from './replyNow';
import { useEffect, useRef } from 'react';
import { useAuth } from './auth';
import { filterIds, isFiltered, type InboxFilter } from './inboxFilter';
import { signUrls, supabase } from './supabase';
import { resolveRecipient } from './media';

/* ───────────────────────── Types ───────────────────────── */

export interface Conversation {
  id: string;
  status: string;
  assignee_id: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread_count: number;
  lead_id: string | null;
  deal_id: string | null;
  entity_type: string | null;
  priority: string | null;
  inbox_contacts: { id: string; name: string | null; phone: string | null; email: string | null } | null;
  leads: { name: string | null; status: string | null; assigned_to: string | null } | null;
  whatsapp_connections: { id: string; name: string | null; label: string | null; status?: string | null } | null;
  inbox_channels: { channel_type: string | null } | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_type: 'contact' | 'agent' | 'bot' | 'system' | string;
  content: string | null;
  content_type: string | null;
  status: string | null;
  is_private: boolean | null;
  created_at: string;
  attachments: { url?: string; file_name?: string; name?: string; type?: string; mime_type?: string }[] | null;
  metadata: { hidden?: boolean; transcript?: string; error_detail?: string; media?: { url?: string; storedUrl?: string; mimetype?: string; seconds?: number; fileName?: string }; error?: string } | null;
  _media?: string | null;
  _optimistic?: boolean;
}

export interface Lead {
  id: string;
  name: string | null;
  full_name?: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  status: string | null;
  priority: string | null;
  source: string | null;
  country: string | null;
  nationality?: string | null;
  lead_score: number | null;
  assigned_to: string | null;
  created_at: string;
  notes?: string | null;
  interested_major?: string | null;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: string | null;
  status: string;
  lead_id: string | null;
  leads?: { name: string | null; phone: string | null } | null;
}

const PAGE = 30;
const CONV_SELECT = 'id, status, assignee_id, last_message_at, last_message_preview, unread_count, lead_id, deal_id, entity_type, priority, inbox_contacts(id, name, phone, email), leads(name, status, assigned_to), whatsapp_connections!whatsapp_connection_id(id, name, label, status), inbox_channels(channel_type)';

const clean = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim();

/* ───────────────────────── Inbox ───────────────────────── */

export type InboxTab = 'all' | 'mine' | 'unassigned' | 'unread' | 'hot' | 'waiting';
export type InboxAudience = 'students' | 'agents';

export type InboxChannel = 'all' | 'whatsapp' | 'email';
/** The customers who wrote last, today's and readiest first. A customer put off until later is left out until his time comes. */
export async function waitingChats(assignee: string | null): Promise<WaitingChat[]> {
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const found: WaitingChat[] = [];
  for (let from = 0; from < 3000; from += 500) {
    let q = supabase.from('inbox_conversations')
      .select('id, agent_id, assignee_id, metadata, last_message_at, inbox_contacts(name, phone), inbox_messages(sender_type, content, created_at)')
      .gte('last_message_at', since).neq('status', 'closed').neq('status', 'resolved')
      .or(`snoozed_until.is.null,snoozed_until.lt.${new Date().toISOString()}`)
      .is('metadata->>merged_into', null).is('metadata->>internal', null)
      .not('inbox_messages.is_private', 'is', true)
      .order('last_message_at', { ascending: false }).order('id')
      .order('created_at', { ascending: false, referencedTable: 'inbox_messages' })
      .limit(1, { referencedTable: 'inbox_messages' })
      .range(from, from + 499);
    if (assignee) q = q.eq('assignee_id', assignee);
    const { data, error } = await q;
    if (error) throw error;
    for (const r of data || []) { const w = toWaiting(r); if (w && !w.closing) found.push(w); }
    if ((data || []).length < 500) break;
  }
  return orderWaiting(found).slice(0, 60);
}

export function useWaitingChats() {
  const { userId, inboxScope } = useAuth();
  return useQuery({ queryKey: ['waiting-chats', userId, inboxScope], enabled: !!userId, queryFn: () => waitingChats(inboxScope === 'all' ? null : userId!) });
}

/** Replies this person sent since midnight. */
export function useMyRepliesToday() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['my-replies-today', userId], enabled: !!userId,
    queryFn: async () => {
      const from = new Date(); from.setHours(0, 0, 0, 0);
      const { count, error } = await supabase.from('inbox_messages').select('id', { count: 'exact', head: true })
        .eq('sender_id', userId!).eq('sender_type', 'agent').not('is_private', 'is', true).gte('created_at', from.toISOString());
      if (error) throw error;
      return count || 0;
    },
  });
}

export function useConversations(tab: InboxTab, audience: InboxAudience, search: string, channel: InboxChannel = 'all', filter: InboxFilter = {}) {
  const { userId, inboxScope } = useAuth();
  const restricted = inboxScope !== 'all';
  return useInfiniteQuery({
    queryKey: ['conversations', tab, audience, search, userId, restricted, channel, filter],
    enabled: !!userId,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (isFiltered(filter)) {
        // the server picks and orders the chats; the rows are read here in pages, with the person's own access
        const ids = (await filterIds(filter, { tab, audience, channel, q: clean(search) })).ids.slice(pageParam, pageParam + PAGE);
        if (!ids.length) return [];
        const { data, error } = await supabase.from('inbox_conversations').select(CONV_SELECT).in('id', ids);
        if (error) throw error;
        return ((data || []) as unknown as Conversation[]).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      }
      let q = supabase
        .from('inbox_conversations')
        .select(channel === 'email' ? CONV_SELECT.replace('inbox_channels(channel_type)', 'inbox_channels!inner(channel_type)') : CONV_SELECT)
        .neq('status', 'closed')
        .is('metadata->>merged_into', null)
        .is('metadata->>internal', null)
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .range(pageParam, pageParam + PAGE - 1);
      q = audience === 'agents' ? q.eq('entity_type', 'agency') : q.or('entity_type.is.null,entity_type.neq.agency');
      if (channel === 'email') q = q.eq('inbox_channels.channel_type', 'email');
      if (channel === 'whatsapp') q = q.not('whatsapp_connection_id', 'is', null);
      if (restricted || tab === 'mine') q = q.eq('assignee_id', userId!);
      if (tab === 'unassigned') q = q.is('assignee_id', null);
      if (tab === 'unread') q = q.gt('unread_count', 0);
      // snoozed conversations come back by themselves when the time is up (or when searched)
      if (!clean(search)) q = q.or(`snoozed_until.is.null,snoozed_until.lt.${new Date().toISOString()}`);
      let hot: string[] = [];
      if (tab === 'hot') {
        // most serious customers first (bot lead score ≥ 50 in the last 3 weeks)
        if (pageParam > 0) return [];
        const { data: ids } = await supabase.rpc('app_hot_conversation_ids', { p_min: 50, p_limit: 60 });
        hot = (ids || []) as string[];
        if (!hot.length) return [];
        q = q.in('id', hot);
      }
      if (tab === 'waiting') {
        // the customer wrote last, whether or not somebody opened the chat; today's and readiest customers first
        if (pageParam > 0) return [];
        hot = (await waitingChats(restricted ? userId! : null)).map((w) => w.id);
        if (!hot.length) return [];
        q = q.in('id', hot);
      }
      const term = clean(search);
      if (term) {
        const digits = term.replace(/\D/g, '');
        let cq = supabase.from('inbox_contacts').select('id').limit(150);
        cq = digits.length >= 4 ? cq.or(`name.ilike.%${term}%,phone.ilike.%${digits}%`) : cq.ilike('name', `%${term}%`);
        const { data: contacts, error: failed182 } = await cq;
        if (failed182) throw failed182;
        const ids = (contacts || []).map((c: { id: string }) => c.id);
        q = ids.length ? q.or(`contact_id.in.(${ids.join(',')}),last_message_preview.ilike.%${term}%`) : q.ilike('last_message_preview', `%${term}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      const out = (data || []) as unknown as Conversation[];
      if (hot.length) out.sort((a, b) => hot.indexOf(a.id) - hot.indexOf(b.id));
      return out;
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
  });
}

/** Refetch inbox lists when any conversation changes (debounced). */
export function useInboxRealtime() {
  const qc = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const ch = supabase
      .channel('m-inbox-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations' }, () => {
        if (timer.current) return; // already scheduled: this change rides along (no reset, so updates never starve)
        // A busy inbox changes every second: batch the changes so the list refreshes at most every ~2.5s.
        timer.current = setTimeout(() => {
          timer.current = null;
          qc.invalidateQueries({ queryKey: ['conversations'] });
          qc.invalidateQueries({ queryKey: ['unread-total'] });
          qc.invalidateQueries({ queryKey: ['inbox-signals'] });
        }, 2500);
      })
      .subscribe();
    return () => { if (timer.current) clearTimeout(timer.current); supabase.removeChannel(ch); };
  }, [qc]);
}

export function useUnreadTotal() {
  const { userId, inboxScope } = useAuth();
  return useQuery({
    queryKey: ['unread-total', userId, inboxScope],
    enabled: !!userId,
    queryFn: async () => {
      let q = supabase.from('inbox_conversations').select('id', { count: 'exact', head: true })
        .neq('status', 'closed').gt('unread_count', 0).is('metadata->>merged_into', null)
        .or('entity_type.is.null,entity_type.neq.agency');
      q = inboxScope === 'all' ? q.or(`assignee_id.eq.${userId},assignee_id.is.null`) : q.eq('assignee_id', userId!);
      const { count, error: failed228 } = await q;
      if (failed228) throw failed228;
      return count || 0;
    },
  });
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: ['conversation', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('inbox_conversations').select(CONV_SELECT).eq('id', id).maybeSingle();
      if (error) throw error;
      return data as unknown as Conversation | null;
    },
  });
}

const mediaUrlOf = (m: Message) => m.metadata?.media?.storedUrl || m.metadata?.media?.url || m.attachments?.[0]?.url || null;

async function withMedia(rows: Message[]): Promise<Message[]> {
  const signed = await signUrls(rows.map(mediaUrlOf));
  return rows.map((m) => {
    const raw = mediaUrlOf(m);
    return { ...m, _media: raw ? signed.get(raw) || (raw.startsWith('http') && !raw.includes('/authenticated/') ? raw : null) : null };
  });
}

/** Newest first (the chat list is inverted). */
export function useMessages(conversationId: string) {
  const qc = useQueryClient();
  const key = ['messages', conversationId];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inbox_messages')
        .select('id, conversation_id, sender_type, content, content_type, status, is_private, created_at, attachments, metadata')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false })
        .limit(150);
      if (error) throw error;
      return withMedia(((data || []) as Message[]).filter((m) => !m.metadata?.hidden));
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel(`m-thread-${conversationId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_messages', filter: `conversation_id=eq.${conversationId}` }, async (payload) => {
        const row = payload.new as Message;
        if (!row?.id || row.metadata?.hidden) return;
        if (payload.eventType === 'UPDATE') {
          qc.setQueryData<Message[]>(key, (old) => (old || []).map((m) => (m.id === row.id ? { ...m, status: row.status, content: row.content, metadata: row.metadata } : m)));
          return;
        }
        if (payload.eventType !== 'INSERT') return;
        const [msg] = await withMedia([row]);
        qc.setQueryData<Message[]>(key, (old) => {
          const list = (old || []).filter((m) => !(m._optimistic && m.content === row.content && row.sender_type !== 'contact'));
          return list.some((m) => m.id === row.id) ? list : [msg, ...list];
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  return query;
}

export function useMarkRead(conversationId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async () => {
      await supabase.from('inbox_conversations').update({ unread_count: 0 }).eq('id', conversationId);
      if (userId) {
        await supabase.from('crm_notifications').update({ is_read: true })
          .eq('user_id', userId).eq('type', 'whatsapp_message').eq('is_read', false)
          .eq('payload->>conversation_id', conversationId);
      }
    },
    onSuccess: () => {
      qc.setQueriesData<InfiniteData<Conversation[]>>({ queryKey: ['conversations'] }, (old) =>
        old ? { ...old, pages: old.pages.map((p) => p.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c))) } : old);
      qc.invalidateQueries({ queryKey: ['unread-total'] });
    },
  });
}

/** Same flow as the website: save the message, then hand it to the WhatsApp bridge. */
export interface SendTextVars { conversationId: string; userId: string | null; text: string; isPrivate: boolean; clientId?: string }

/**
 * Sends a text message. Used as the default for the 'send-text' mutation, so a message written
 * offline is kept (even if the app is closed) and sent as soon as the connection is back.
 */
/** Replies to an email conversation from the mailbox it came in on (threaded on the last inbound email). */
async function sendEmailReply(conversationId: string, text: string) {
  const { data: conv, error: failed327 } = await supabase.from('inbox_conversations')
    .select('subject, channel_id, inbox_contacts(email)').eq('id', conversationId).single();
  if (failed327) throw failed327;
  const cv = conv as unknown as { subject: string | null; channel_id: string | null; inbox_contacts: { email: string | null } | null } | null;
  const { data: last, error: failed330 } = await supabase.from('email_messages')
    .select('id, email_account_id, from_email, subject').eq('inbox_conversation_id', conversationId)
    .eq('direction', 'inbound').order('received_at', { ascending: false }).limit(1).maybeSingle();
  if (failed330) throw failed330;
  const l = last as { id: string; email_account_id: string; from_email: string | null; subject: string | null } | null;
  let accountId = l?.email_account_id ?? null;
  if (!accountId && cv?.channel_id) {
    const { data: acc, error: failed336 } = await supabase.from('email_accounts').select('id').eq('inbox_channel_id', cv.channel_id).maybeSingle();
    if (failed336) throw failed336;
    accountId = (acc as { id: string } | null)?.id ?? null;
  }
  const to = l?.from_email || cv?.inbox_contacts?.email;
  if (!accountId || !to) throw new Error('مفيش إيميل للعميل أو صندوق مربوط بالمحادثة');
  const base = (l?.subject || cv?.subject || '').trim();
  const subject = !base ? 'StudyLim' : /^re:/i.test(base) ? base : `Re: ${base}`;
  const { data, error } = await supabase.functions.invoke('email-send', {
    body: { account_id: accountId, conversation_id: conversationId, to: [to], subject, body_text: text, in_reply_to_email_id: l?.id ?? undefined },
  });
  const r = data as { ok?: boolean; error?: string } | null;
  if (error || r?.error) throw await fnError(error, data, 'فشل إرسال الإيميل');
}

export async function sendText({ conversationId, userId, text, isPrivate, clientId }: SendTextVars) {
      const { data: conv, error: failed351 } = await supabase.from('inbox_conversations')
        .select('id, inbox_contacts(phone), inbox_channels(channel_type)').eq('id', conversationId).single();
      if (failed351) throw failed351;
      const c = conv as unknown as { inbox_contacts: { phone: string | null } | null; inbox_channels: { channel_type: string | null } | null } | null;
      const phone = !isPrivate ? await resolveRecipient(conversationId) : null;
      // Email conversations reply through the CRM mailbox (email-send logs the message itself).
      if (!isPrivate && c?.inbox_channels?.channel_type === 'email') { await sendEmailReply(conversationId, text); return; }
      const viaWhatsApp = !isPrivate && !!phone && (c?.inbox_channels?.channel_type ?? 'whatsapp') === 'whatsapp';
      // The id travels with the queued message, so a retry finds the row of the first attempt instead of
      // storing and sending the message a second time.
      const tmp = viaWhatsApp ? `tmp_${clientId || `${Date.now()}_${Math.random().toString(36).slice(2)}`}` : null;

      let id: string | null = null;
      if (tmp && clientId) {
        const { data: prior, error: failed364 } = await supabase.from('inbox_messages').select('id, external_id, status, created_at')
          .eq('conversation_id', conversationId).or(`external_id.eq.${tmp},metadata->>tmp_external_id.eq.${tmp}`).limit(1).maybeSingle();
        if (failed364) throw failed364;
        const p = prior as { id: string; external_id: string | null; status: string | null; created_at: string } | null;
        if (p) {
          // Already went out: the WhatsApp echo replaced the tmp id, or the first attempt wrote "sent".
          if (!p.external_id?.startsWith('tmp_') || ['sent', 'delivered', 'read'].includes(p.status || '')) return;
          // Give a send that may have gone out a moment to echo back before trying again.
          const age = Date.now() - new Date(p.created_at).getTime();
          if (age < 90_000) await new Promise((r) => setTimeout(r, 90_000 - age));
          const { data: again, error: failed373 } = await supabase.from('inbox_messages').select('external_id, status').eq('id', p.id).maybeSingle();
          if (failed373) throw failed373;
          const a = again as { external_id: string | null; status: string | null } | null;
          if (a && (!a.external_id?.startsWith('tmp_') || ['sent', 'delivered', 'read'].includes(a.status || ''))) return;
          id = p.id;
        }
      }

      if (!id) {
        const { data: inserted, error } = await supabase.from('inbox_messages').insert({
          conversation_id: conversationId, content: text, content_type: 'text', sender_type: 'agent', sender_id: userId,
          is_private: isPrivate, attachments: [], status: viaWhatsApp ? 'pending' : 'sent', external_id: tmp,
        }).select('id').single();
        if (error) throw error;
        id = (inserted as { id: string }).id;
      }
      if (!isPrivate) {
        void supabase.from('inbox_conversations').update({ last_message_at: new Date().toISOString(), last_message_preview: text.slice(0, 200) }).eq('id', conversationId);
      }
      if (!viaWhatsApp) return;

      const { data: res, error: invErr } = await supabase.functions.invoke('whatsapp-bridge-proxy', {
        body: { conversation_id: conversationId, action: 'sendByConversation', send_type: 'text', data: { number: phone!, text } },
      });
      const r = res as { _upstream_ok?: boolean; error?: string; message?: string; normalized_message_id?: string; key?: { id?: string } } | null;
      const failed = invErr || r?._upstream_ok === false;
      if (failed) {
        const msg = invErr?.message || r?.error || r?.message || 'فشل الإرسال';
        await supabase.from('inbox_messages').update({ status: 'failed', metadata: { tmp_external_id: tmp, error: msg, failed_at: new Date().toISOString() } }).eq('id', id);
        throw new Error(msg);
      }
      const waId = r?.normalized_message_id || r?.key?.id || tmp;
      // If the echo got here first it already holds this WhatsApp id: writing it again would break the unique index.
      const { error: upErr } = await supabase.from('inbox_messages').update({ status: 'sent', external_id: waId, metadata: { tmp_external_id: tmp, evolution_message_id: waId, sent_at: new Date().toISOString() } }).eq('id', id);
      if (upErr) await supabase.from('inbox_messages').update({ status: 'sent', metadata: { tmp_external_id: tmp, evolution_message_id: waId, sent_at: new Date().toISOString() } }).eq('id', id);
    }

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['messages', conversationId];
  const m = useMutation<void, Error, SendTextVars>({
    mutationKey: ['send-text'],
    mutationFn: sendText,
    onMutate: ({ text, isPrivate }) => {
      const optimistic: Message = {
        id: `opt-${Date.now()}`, conversation_id: conversationId, sender_type: 'agent', content: text, content_type: 'text',
        status: 'pending', is_private: isPrivate, created_at: new Date().toISOString(), attachments: [], metadata: null, _optimistic: true,
      };
      qc.setQueryData<Message[]>(key, (old) => [optimistic, ...(old || [])]);
    },
    onError: () => qc.invalidateQueries({ queryKey: key }),
  });
  // The conversation and sender travel with the message, so a send queued offline can finish after a restart.
  return { ...m, mutate: (v: { text: string; isPrivate: boolean }, opts?: MutateOptions<void, Error, SendTextVars>) => m.mutate({ ...v, conversationId, userId, clientId: `${Date.now()}_${Math.random().toString(36).slice(2)}` }, opts) };
}

export function useConversationActions(conversationId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['conversation', conversationId] });
    qc.invalidateQueries({ queryKey: ['conversations'] });
  };
  return {
    setStatus: useMutation({
      mutationFn: async (status: 'open' | 'resolved') => {
        const { error } = await supabase.from('inbox_conversations').update({ status }).eq('id', conversationId);
        if (error) throw error;
      },
      onSuccess: refresh,
    }),
    assignToMe: useMutation({
      mutationFn: async () => {
        const { error } = await supabase.rpc('inbox_assign_conversation', { _conversation_id: conversationId, _assignee: userId });
        if (error) throw new Error(error.message);
      },
      onSuccess: refresh,
    }),
  };
}

export function useCannedResponses() {
  return useQuery({
    queryKey: ['canned'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error: failed459 } = await supabase.from('inbox_canned_responses').select('id, short_code, content_ar, content_en, category, audio_url, created_by').eq('is_active', true).order('category').limit(400);
      if (failed459) throw failed459;
      return ((data || []) as { id: string; short_code: string | null; content_ar: string | null; content_en: string | null; category: string | null; audio_url: string | null; created_by: string | null }[])
        .map((r) => ({ id: r.id, title: r.short_code, content: r.content_ar || r.content_en || '', category: r.category, audio: r.audio_url || null, by: r.created_by }))
        .filter((r) => r.content || r.audio);
    },
  });
}

/* ───────────────────────── Leads ───────────────────────── */

export type LeadOwner = 'all' | 'mine' | 'unassigned';
export function useLeads(status: string | null, search: string, owner: LeadOwner) {
  const { userId } = useAuth();
  return useInfiniteQuery({
    queryKey: ['leads', status, search, owner, userId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let q = supabase.from('leads')
        .select('id, name, full_name, phone, whatsapp, email, status, priority, source, country, lead_score, assigned_to, created_at')
        .is('merged_into', null).is('deleted_at', null)
        .order('created_at', { ascending: false })
        .range(pageParam, pageParam + PAGE - 1);
      // Lost customers are listed only when asked for: under their own stage, or in a search.
      if (status) q = q.eq('status', status); else if (!clean(search)) q = q.neq('status', 'lost');
      if (owner === 'mine' && userId) q = q.eq('assigned_to', userId);
      if (owner === 'unassigned') q = q.is('assigned_to', null);
      const term = clean(search);
      if (term) {
        const digits = term.replace(/\D/g, '');
        q = digits.length >= 4 ? q.or(`phone.ilike.%${digits}%,whatsapp.ilike.%${digits}%,name.ilike.%${term}%`) : q.or(`name.ilike.%${term}%,email.ilike.%${term}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as Lead[];
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
  });
}

export function useLeadCounts(owner: LeadOwner) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['lead-counts', owner, userId],
    queryFn: async () => {
      const keys = ['new', 'contacted', 'interested', 'not_responding', 'qualified', 'converted', 'lost'];
      const out: Record<string, number> = {};
      await Promise.all(keys.map(async (k) => {
        let q = supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', k).is('merged_into', null).is('deleted_at', null);
        if (owner === 'mine' && userId) q = q.eq('assigned_to', userId);
        if (owner === 'unassigned') q = q.is('assigned_to', null);
        const { count, error: failed509 } = await q;
        if (failed509) throw failed509;
        out[k] = count || 0;
      }));
      return out;
    },
  });
}

export function useLead(id: string) {
  return useQuery({
    queryKey: ['lead', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('leads').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data as Lead | null;
    },
  });
}

export function useLeadConversation(leadId: string) {
  return useQuery({
    queryKey: ['lead-conv', leadId],
    queryFn: async () => {
      const { data, error: failed532 } = await supabase.from('inbox_conversations').select('id').eq('lead_id', leadId)
        .is('metadata->>merged_into', null).order('last_message_at', { ascending: false, nullsFirst: false }).limit(1);
      if (failed532) throw failed532;
      return (data?.[0] as { id: string } | undefined)?.id ?? null;
    },
  });
}

/** Writes that may be made without a connection: their data travels with them, so they still go out after a restart. */
export interface LeadStatusVars { leadId: string; status: string }
export async function saveLeadStatus({ leadId, status }: LeadStatusVars) {
  const { data, error } = await supabase.from('leads').update({ status }).eq('id', leadId).select('id');
  if (error) throw error;
  // The database answers "nothing changed", not an error, when the customer belongs to a colleague.
  if (!data?.length) throw new Error('العميل مع زميل تاني، أو مالكش صلاحية تعدّله.');
}
export function useUpdateLeadStatus(leadId: string) {
  const qc = useQueryClient();
  const m = useMutation<void, Error, LeadStatusVars>({
    mutationKey: ['lead-status'],
    mutationFn: saveLeadStatus,
    onMutate: ({ status }) => { qc.setQueryData<Lead | null>(['lead', leadId], (old) => (old ? { ...old, status } : old));
      qc.setQueriesData<Conversation | null>({ queryKey: ['conversation'] }, (old) => (old?.lead_id === leadId && old.leads ? { ...old, leads: { ...old.leads, status } } : old));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lead', leadId] });
      qc.invalidateQueries({ queryKey: ['conversation'] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['lead-counts'] });
    },
    onError: () => { qc.invalidateQueries({ queryKey: ['lead', leadId] }); qc.invalidateQueries({ queryKey: ['conversation'] }); },
  });
  return { ...m, mutate: (status: string, opts?: MutateOptions<void, Error, LeadStatusVars>) => m.mutate({ leadId, status }, opts) };
}

/* ───────────────────────── Tasks ───────────────────────── */

export function useMyTasks() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['tasks', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('crm_tasks')
        .select('id, title, description, due_date, priority, status, lead_id, leads(name, phone)')
        .eq('assigned_to', userId!)
        .not('status', 'in', '(done,completed,cancelled)')
        .order('due_date', { ascending: true, nullsFirst: false })
        .limit(300);
      if (error) throw error;
      return (data || []) as unknown as Task[];
    },
  });
}

export interface TaskDoneVars { id: string; userId: string | null; at: string }
export async function saveTaskDone({ id, userId, at }: TaskDoneVars) {
  const { error } = await supabase.from('crm_tasks').update({ status: 'done', completed_at: at, completed_by: userId }).eq('id', id);
  if (error) throw error;
}
export function useCompleteTask() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const m = useMutation<void, Error, TaskDoneVars>({
    mutationKey: ['task-done'],
    mutationFn: saveTaskDone,
    onMutate: ({ id }) => {
      qc.setQueryData<Task[]>(['tasks', userId], (old) => (old || []).filter((t) => t.id !== id));
      qc.setQueriesData<{ id: string }[]>({ queryKey: ['lead-tasks'] }, (old) => (Array.isArray(old) ? old.filter((t) => t.id !== id) : old));
    },
    onError: () => { qc.invalidateQueries({ queryKey: ['tasks'] }); qc.invalidateQueries({ queryKey: ['lead-tasks'] }); },
  });
  return { ...m, mutate: (id: string, opts?: MutateOptions<void, Error, TaskDoneVars>) => m.mutate({ id, userId, at: new Date().toISOString() }, opts) };
}

/** Waiting-since (customer wrote last) and bot lead score for the visible conversations. */
export interface InboxSignal { waiting: string | null; score: number | null; intent: string | null }
export function useInboxSignals(ids: string[]) {
  const key = ids.slice(0, 80).join(',');
  return useQuery({
    queryKey: ['inbox-signals', key],
    enabled: ids.length > 0,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_inbox_signals', { p_ids: ids.slice(0, 80) });
      if (error) throw error;
      return (data || {}) as Record<string, InboxSignal>;
    },
  });
}

/** Long-press actions from the inbox list: mark solved, or snooze for a few hours. */
export function useQuickConversationAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action, until }: { id: string; action: 'resolve' | 'snooze'; until?: Date }) => {
      const patch = action === 'resolve' ? { status: 'resolved' } : { snoozed_until: (until ?? new Date(Date.now() + 3 * 3600_000)).toISOString() };
      const { error } = await supabase.from('inbox_conversations').update(patch).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id }) => {
      // drop the row right away; the refetch brings the truth
      qc.setQueriesData<InfiniteData<Conversation[]>>({ queryKey: ['conversations'] }, (old) =>
        old ? { ...old, pages: old.pages.map((p) => p.filter((c) => c.id !== id)) } : old);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
}
