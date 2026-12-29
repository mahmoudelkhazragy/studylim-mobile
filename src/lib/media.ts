import { File } from 'expo-file-system';
import { PRIVATE_BUCKET, SUPABASE_URL, supabase } from './supabase';

const MARKER = `/storage/v1/object/authenticated/${PRIVATE_BUCKET}/`;
const SEND_TTL = 7 * 24 * 3600; // WhatsApp fetches the file from a signed URL

export type OutgoingKind = 'image' | 'document' | 'audio';

export interface Picked {
  uri: string;
  name: string;
  mime: string;
  kind: OutgoingKind;
}

const extOf = (name: string, mime: string) =>
  (name.match(/\.([a-z0-9]{2,5})$/i)?.[1] || mime.split('/')[1]?.split(';')[0] || 'bin').toLowerCase();

const pathOf = (ref: string) => decodeURIComponent(ref.slice(ref.indexOf(MARKER) + MARKER.length).split(/[?#]/)[0]);

/** Upload a local file to private storage; returns the stored ref (like the website) and a signed URL. */
export async function uploadPrivateFile(p: Picked, folder = 'inbox') {
  const bytes = await new File(p.uri).arrayBuffer();
  if (!bytes.byteLength) throw new Error('الملف فاضي أو غير قابل للقراءة');
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extOf(p.name, p.mime)}`;
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(path, bytes, { contentType: p.mime, upsert: false });
  if (error) throw error;
  const ref = `${SUPABASE_URL}${MARKER}${path}`;
  const { data } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(path, SEND_TTL);
  if (!data?.signedUrl) throw new Error('تعذر تجهيز رابط الملف');
  return { ref, signedUrl: data.signedUrl, size: bytes.byteLength, bytes };
}

interface BridgeResult {
  _upstream_ok?: boolean; _upstream_status?: number; error?: string; message?: string; normalized_message_id?: string;
  key?: { id?: string }; response?: { message?: unknown };
}

export class BridgeError extends Error {
  detail: string;
  constructor(message: string, detail: string) { super(message); this.detail = detail; }
}

async function bridge(conversationId: string, send_type: 'text' | 'media' | 'audio', data: Record<string, unknown>) {
  const { data: res, error } = await supabase.functions.invoke('whatsapp-bridge-proxy', {
    body: { conversation_id: conversationId, action: 'sendByConversation', send_type, data },
  });
  const r = res as BridgeResult | null;
  if (error || r?._upstream_ok === false) {
    // Keep WhatsApp's full answer (Evolution puts the reason in response.message).
    const why = r?.response?.message ? JSON.stringify(r.response.message) : '';
    const detail = `${send_type} ${r?._upstream_status ?? ''} ${r?.error || r?.message || error?.message || ''} ${why}`.trim();
    throw new BridgeError(r?.error || r?.message || error?.message || 'فشل الإرسال على واتساب', detail.slice(0, 600));
  }
  return r?.normalized_message_id || r?.key?.id || null;
}

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Hand a file to WhatsApp. First by link (like the website); if WhatsApp's server refuses the link,
 * send the file contents themselves (base64), which does not depend on it fetching our storage.
 */
async function deliver(conversationId: string, number: string, kind: OutgoingKind, url: string, mime: string, fileName: string, caption: string, getBytes: () => Promise<ArrayBuffer>) {
  const errors: string[] = [];
  const tries: (() => Promise<string | null>)[] = [];
  const media = (m: string) => bridge(conversationId, 'media', { number, mediatype: kind, media: m, mimetype: mime.split(';')[0], fileName, ...(caption && kind !== 'audio' ? { caption } : {}) });
  let b64: string | null = null;
  const base64 = async () => (b64 ??= toBase64(await getBytes()));
  if (kind === 'audio') tries.push(() => bridge(conversationId, 'audio', { number, audio: url }));
  tries.push(() => media(url));
  if (kind === 'audio') tries.push(async () => bridge(conversationId, 'audio', { number, audio: await base64() }));
  tries.push(async () => media(await base64()));
  for (const t of tries) {
    try { return await t(); } catch (e) { errors.push(e instanceof BridgeError ? e.detail : String(e)); }
  }
  throw new BridgeError('واتساب رفض الملف', errors.join(' | ').slice(0, 1500));
}

/**
 * Who to address on WhatsApp — same rules as the server's sender (wa-send.ts):
 * WhatsApp "LID" contacts have no real number and must be addressed by their full JID (…@lid).
 */
export async function resolveRecipient(conversationId: string): Promise<string | null> {
  const { data: cv, error: failed90 } = await supabase.from('inbox_conversations').select('metadata, contact_id, lead_id, inbox_contacts(phone, external_id)').eq('id', conversationId).maybeSingle();
  if (failed90) throw failed90;
  const c = cv as { metadata?: { remoteJid?: string } | null; lead_id?: string | null; inbox_contacts?: { phone?: string | null; external_id?: string | null } | null } | null;
  const jid = String(c?.metadata?.remoteJid || '');
  if (jid.endsWith('@lid')) return jid;
  if (jid.endsWith('@s.whatsapp.net')) return jid.split('@')[0];
  const ext = String(c?.inbox_contacts?.external_id || '');
  if (ext.endsWith('@lid')) return ext;
  const phone = (c?.inbox_contacts?.phone || '').replace(/[^0-9]/g, '');
  if (phone.length >= 8) return phone;
  if (c?.lead_id) {
    const { data: lead, error: failed100 } = await supabase.from('leads').select('phone, whatsapp').eq('id', c.lead_id).maybeSingle();
    if (failed100) throw failed100;
    const p = ((lead as { whatsapp?: string | null; phone?: string | null } | null)?.whatsapp || (lead as { phone?: string | null } | null)?.phone || '').replace(/[^0-9]/g, '');
    if (p.length >= 8) return p;
  }
  return null;
}

const labelFor = (kind: OutgoingKind, name: string) => (kind === 'audio' ? '[رسالة صوتية]' : kind === 'image' ? '[صورة]' : `[ملف] ${name}`);

async function deliverAndRecord(id: string, conversationId: string, _phone: string, kind: OutgoingKind, url: string, mime: string, name: string, caption: string, media: Record<string, unknown>, getBytes: () => Promise<ArrayBuffer>) {
  try {
    const number = await resolveRecipient(conversationId);
    if (!number) throw new BridgeError('مفيش رقم واتساب للمحادثة دي', 'no recipient');
    const waId = await deliver(conversationId, number, kind, url, mime, name, caption, getBytes);
    await supabase.from('inbox_messages').update({ status: 'sent', external_id: waId, metadata: { media, fromMe: true, evolution_message_id: waId, sent_at: new Date().toISOString() } }).eq('id', id);
  } catch (e) {
    const detail = e instanceof BridgeError ? e.detail : String(e);
    await supabase.from('inbox_messages').update({ status: 'failed', metadata: { media, fromMe: true, error: e instanceof Error ? e.message : String(e), error_detail: detail, failed_at: new Date().toISOString() } }).eq('id', id);
    throw e;
  }
}

/** Send a file / photo / voice note to the conversation's WhatsApp, saving it in the thread first. */
export async function sendMedia(conversationId: string, phone: string, p: Picked, caption = '') {
  const { data: auth } = await supabase.auth.getSession();
  const up = await uploadPrivateFile(p);
  const label = labelFor(p.kind, p.name);
  const media = { storedUrl: up.ref, mimetype: p.mime, fileName: p.name };
  const { data: row, error } = await supabase.from('inbox_messages').insert({
    conversation_id: conversationId,
    content: caption || label,
    content_type: p.kind === 'audio' ? 'ptt' : p.kind,
    sender_type: 'agent',
    sender_id: auth.session?.user.id ?? null,
    is_private: false,
    status: 'pending',
    attachments: [{ url: up.ref, file_name: p.name, type: p.kind === 'document' ? 'file' : p.kind, mime_type: p.mime, size: up.size }],
    metadata: { media, fromMe: true },
  }).select('id').single();
  if (error) throw error;
  const id = (row as { id: string }).id;
  void supabase.from('inbox_conversations').update({ last_message_at: new Date().toISOString(), last_message_preview: caption || label }).eq('id', conversationId);
  await deliverAndRecord(id, conversationId, phone, p.kind, up.signedUrl, p.mime, p.name, caption, media, async () => up.bytes);
}

type Resendable = {
  id: string; conversation_id: string; content: string | null; content_type: string | null;
  attachments: { url?: string; file_name?: string; mime_type?: string }[] | null;
  metadata: { media?: { storedUrl?: string; mimetype?: string; fileName?: string } } | null;
};

export const isMediaMessage = (m: Resendable) => !!(m.metadata?.media?.storedUrl || m.attachments?.[0]?.url);

/** Retry a failed photo / file / voice message: the stored file goes out again on the same message. */
export async function resendMedia(m: Resendable, phone: string) {
  const ref = m.metadata?.media?.storedUrl || m.attachments?.[0]?.url;
  if (!ref || !ref.includes(MARKER)) throw new Error('الملف الأصلي غير متاح لإعادة الإرسال');
  const mime = m.metadata?.media?.mimetype || m.attachments?.[0]?.mime_type || 'application/octet-stream';
  const name = m.metadata?.media?.fileName || m.attachments?.[0]?.file_name || 'file';
  const kind: OutgoingKind = m.content_type === 'ptt' || m.content_type === 'audio' || mime.startsWith('audio/') ? 'audio' : m.content_type === 'image' || mime.startsWith('image/') ? 'image' : 'document';
  const { data } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(pathOf(ref), SEND_TTL);
  if (!data?.signedUrl) throw new Error('تعذر تجهيز رابط الملف');
  const signed = data.signedUrl;
  await supabase.from('inbox_messages').update({ status: 'pending' }).eq('id', m.id);
  const caption = m.content && !/^\[/.test(m.content) ? m.content : '';
  await deliverAndRecord(m.id, m.conversation_id, phone, kind, signed, mime, name, caption, { storedUrl: ref, mimetype: mime, fileName: name }, async () => (await fetch(signed)).arrayBuffer());
}
