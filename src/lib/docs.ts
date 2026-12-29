import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './auth';
import { uploadPrivateFile, type Picked } from './media';
import type { Message } from './queries';
import { signUrls, supabase } from './supabase';

/* Same document types and categories as the website's "link document" dialog. */
export const DOC_TYPES: { value: string; label: string }[] = [
  { value: 'passport', label: 'جواز السفر' },
  { value: 'personal_photo', label: 'صورة شخصية' },
  { value: 'high_school_certificate', label: 'شهادة الثانوية' },
  { value: 'high_school_transcript', label: 'كشف درجات الثانوية' },
  { value: 'institute_certificate', label: 'شهادة المعهد' },
  { value: 'institute_transcript', label: 'كشف درجات المعهد' },
  { value: 'bachelor_certificate', label: 'شهادة البكالوريوس' },
  { value: 'bachelor_transcript', label: 'كشف درجات البكالوريوس' },
  { value: 'master_certificate', label: 'شهادة الماجستير' },
  { value: 'master_transcript', label: 'كشف درجات الماجستير' },
  { value: 'language_certificate', label: 'شهادة اللغة' },
  { value: 'id_card', label: 'بطاقة الهوية' },
  { value: 'residence_permit', label: 'إقامة' },
  { value: 'visa', label: 'تأشيرة' },
  { value: 'financial_proof', label: 'إثبات مالي' },
  { value: 'recommendation_letter', label: 'خطاب توصية' },
  { value: 'motivation_letter', label: 'خطاب الدافع' },
  { value: 'other', label: 'أخرى' },
];
export const docLabel = (v: string) => DOC_TYPES.find((d) => d.value === v)?.label || v;

/** Documents a bachelor applicant normally needs — used to show what is missing. */
export const CORE_DOCS = ['passport', 'personal_photo', 'high_school_certificate', 'high_school_transcript'];

export const CATEGORY: Record<string, string> = {
  passport: 'identity', personal_photo: 'identity', id_card: 'identity',
  high_school_certificate: 'academic', high_school_transcript: 'academic', institute_certificate: 'academic', institute_transcript: 'academic', bachelor_certificate: 'academic', bachelor_transcript: 'academic',
  master_certificate: 'academic', master_transcript: 'academic', language_certificate: 'language',
  residence_permit: 'visa', visa: 'visa', financial_proof: 'financial',
};

export interface LeadDoc { id: string; doc_type: string; file_name: string | null; file_url: string; status: string | null; created_at: string; source: string | null; _signed?: string | null }

export function useLeadDocuments(leadId: string) {
  return useQuery({
    queryKey: ['lead-docs', leadId],
    queryFn: async () => {
      const { data, error: failed46 } = await supabase.from('lead_documents').select('id, doc_type, file_name, file_url, status, created_at, source')
        .eq('lead_id', leadId).or('is_current.is.null,is_current.eq.true').order('created_at', { ascending: false }).limit(100);
      if (failed46) throw failed46;
      const rows = (data || []) as LeadDoc[];
      const signed = await signUrls(rows.map((r) => r.file_url));
      return rows.map((r) => ({ ...r, _signed: signed.get(r.file_url) || (r.file_url.startsWith('http') && !r.file_url.includes('/authenticated/') ? r.file_url : null) }));
    },
  });
}

export function useUploadLeadDocument(leadId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async ({ file, docType }: { file: Picked; docType: string }) => {
      const up = await uploadPrivateFile(file, `lead-docs/${leadId}`);
      const { error } = await supabase.from('lead_documents').insert({
        lead_id: leadId, doc_type: docType, category: CATEGORY[docType] || 'other', file_url: up.ref, file_name: file.name,
        file_size: up.size, uploaded_by: userId, status: 'uploaded', source: 'mobile',
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lead-docs', leadId] }),
  });
}

const attachmentOf = (m: Message) => {
  const a = m.attachments?.[0];
  const url = m.metadata?.media?.storedUrl || a?.url || m.metadata?.media?.url || null;
  return url ? { url, name: m.metadata?.media?.fileName || a?.file_name || a?.name || null, mime: m.metadata?.media?.mimetype || a?.mime_type || null } : null;
};
export const hasAttachment = (m: Message) => !!attachmentOf(m);

/** Link a file the student sent on WhatsApp to their documents (same tables as the website). */
export function useAssignChatDocument(conversationId: string, leadId?: string | null) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async ({ m, docType }: { m: Message; docType: string }) => {
      if (!leadId) throw new Error('المحادثة مش مربوطة بعميل');
      const a = attachmentOf(m);
      if (!a) throw new Error('الرسالة مافيهاش ملف');
      const { error } = await supabase.from('chat_document_assignments').insert({
        message_id: m.id, conversation_id: conversationId, attachment_index: 0, file_url: a.url, file_name: a.name, file_type: a.mime,
        doc_type: docType, target_type: 'lead', target_id: leadId, assigned_by: userId, source: 'chat',
      });
      if (error) throw error;
      const { error: e2 } = await supabase.from('lead_documents').insert({
        lead_id: leadId, doc_type: docType, category: CATEGORY[docType] || 'other', file_url: a.url, file_name: a.name,
        uploaded_by: userId, status: 'uploaded', source: 'chat',
      });
      if (e2) throw e2;
    },
    onSuccess: () => { if (leadId) qc.invalidateQueries({ queryKey: ['lead-docs', leadId] }); },
  });
}

/* ── Voice → text (same edge function as the website) ── */

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function useTranscribe(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: Message) => {
      if (!m._media) throw new Error('الملف الصوتي غير متاح');
      const res = await fetch(m._media);
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 15 * 1024 * 1024) throw new Error('الرسالة الصوتية طويلة جداً');
      const mimeType = (m.metadata?.media?.mimetype || res.headers.get('content-type') || 'audio/ogg').split(';')[0];
      const { data, error } = await supabase.functions.invoke('transcribe-audio', { body: { audioBase64: toBase64(buf), mimeType, language: 'ar' } });
      const text = (data as { text?: string } | null)?.text?.trim();
      if (error || !text) throw new Error('تعذر تحويل الصوت لنص');
      const { data: row, error: failed123 } = await supabase.from('inbox_messages').select('metadata').eq('id', m.id).maybeSingle();
      if (failed123) throw failed123;
      const meta = { ...(((row as { metadata?: Record<string, unknown> } | null)?.metadata) || {}), transcript: text };
      await supabase.from('inbox_messages').update({ metadata: meta }).eq('id', m.id);
      return text;
    },
    onSuccess: (text, m) => {
      qc.setQueryData<Message[]>(['messages', conversationId], (old) => (old || []).map((x) => (x.id === m.id ? { ...x, metadata: { ...(x.metadata || {}), transcript: text } } : x)));
    },
  });
}

/* ── Duplicates & merge ── */

export interface DupLead { id: string; name: string | null; phone: string | null; status: string | null; created_at: string; assigned_to: string | null }

export function useDuplicateLeads(leadId: string, phone?: string | null, email?: string | null) {
  return useQuery({
    queryKey: ['lead-dups', leadId, phone, email],
    enabled: !!(phone || email),
    queryFn: async () => {
      const digits = (phone || '').replace(/\D/g, '').slice(-9);
      const ors = [digits.length >= 7 ? `phone.ilike.%${digits}%` : null, digits.length >= 7 ? `whatsapp.ilike.%${digits}%` : null, email ? `email.eq.${email}` : null].filter(Boolean).join(',');
      if (!ors) return [] as DupLead[];
      const { data, error: failed146 } = await supabase.from('leads').select('id, name, phone, status, created_at, assigned_to')
        .is('merged_into', null).is('deleted_at', null).neq('id', leadId).or(ors).limit(10);
      if (failed146) throw failed146;
      return (data || []) as DupLead[];
    },
  });
}

export function useMergeLeads() {
  const qc = useQueryClient();
  return useMutation({
    /** keep = the record that stays; drop = merged into it. Same RPC as the website. */
    mutationFn: async ({ keep, drop }: { keep: string; drop: string }) => {
      const { error } = await supabase.rpc('merge_leads', { p_winner: keep, p_loser: drop });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['leads'] }); qc.invalidateQueries({ queryKey: ['lead'] }); qc.invalidateQueries({ queryKey: ['lead-dups'] }); },
  });
}

/* ── Tracking link (same edge function as the website) ── */

export async function sendTrackingLink(dealId: string, leadId: string) {
  const { data, error } = await supabase.functions.invoke('send-tracking-message', { body: { deal_id: dealId, lead_id: leadId } });
  const d = data as { success?: boolean; error?: string; skipped?: string } | null;
  if (error || d?.error) throw new Error(d?.error || error?.message || 'تعذر إرسال رابط التتبع');
  return d;
}

/* ── Lead → deal (same RPC and follow-ups as the website's "Convert lead" dialog) ── */

export async function convertLeadToDeal(leadId: string, selections: { university_id: string; major_id: string }[], assignedTo: string | null) {
  const { data, error } = await supabase.rpc('convert_lead_to_deal', { p_lead_id: leadId, p_selections: selections, p_assigned_to: assignedTo });
  if (error) throw new Error(error.message);
  const res = data as { deal_id?: string; created?: boolean } | null;
  const dealId = res?.deal_id;
  if (!dealId) throw new Error('لم يتم إنشاء الصفقة');
  // Carry the lead's documents over to the deal (best effort, like the website).
  try {
    const { data: docs, error: failed184 } = await supabase.from('lead_documents').select('doc_type, file_url, file_name, file_size, uploaded_by, status').eq('lead_id', leadId);
    if (failed184) throw failed184;
    for (const d of (docs || []) as Record<string, unknown>[]) {
      await supabase.from('crm_deal_documents').insert({ deal_id: dealId, doc_type: d.doc_type, file_url: d.file_url, file_name: d.file_name, file_size: d.file_size, uploaded_by: d.uploaded_by, status: (d.status as string) || 'uploaded', source: 'lead_conversion' });
    }
  } catch { /* non-blocking */ }
  // Same automation the website fires (tracking-link rule on submission).
  void supabase.functions.invoke('run-automations', { body: { trigger_event: 'status_changed', entity_type: 'deal', entity_id: dealId, payload: { old_status: 'draft', new_status: 'submitted' } } }).catch(() => undefined);
  return { dealId, created: res?.created !== false };
}
