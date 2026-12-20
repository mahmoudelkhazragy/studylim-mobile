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

/** Upload a local file to private storage; returns the stored ref (like the website) and a signed URL. */
export async function uploadPrivateFile(p: Picked, folder = 'inbox') {
  const bytes = await new File(p.uri).arrayBuffer();
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extOf(p.name, p.mime)}`;
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(path, bytes, { contentType: p.mime, upsert: false });
  if (error) throw error;
  const ref = `${SUPABASE_URL}${MARKER}${path}`;
  const { data } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(path, SEND_TTL);
  if (!data?.signedUrl) throw new Error('تعذر تجهيز رابط الملف');
  return { ref, signedUrl: data.signedUrl, size: bytes.byteLength };
}

interface BridgeResult { _upstream_ok?: boolean; error?: string; message?: string; normalized_message_id?: string; key?: { id?: string } }

async function bridge(conversationId: string, send_type: 'text' | 'media' | 'audio', data: Record<string, unknown>) {
  const { data: res, error } = await supabase.functions.invoke('whatsapp-bridge-proxy', {
    body: { conversation_id: conversationId, action: 'sendByConversation', send_type, data },
  });
  const r = res as BridgeResult | null;
  if (error || r?._upstream_ok === false) throw new Error(r?.error || r?.message || error?.message || 'فشل الإرسال على واتساب');
  return r?.normalized_message_id || r?.key?.id || null;
}

/** Send a file / photo / voice note to the conversation's WhatsApp, saving it in the thread first. */
export async function sendMedia(conversationId: string, phone: string, p: Picked, caption = '') {
  const { data: auth } = await supabase.auth.getSession();
  const up = await uploadPrivateFile(p);
  const label = p.kind === 'audio' ? '[رسالة صوتية]' : p.kind === 'image' ? '[صورة]' : `[ملف] ${p.name}`;
  const { data: row, error } = await supabase.from('inbox_messages').insert({
    conversation_id: conversationId,
    content: caption || label,
    content_type: p.kind === 'audio' ? 'audio' : p.kind,
    sender_type: 'agent',
    sender_id: auth.session?.user.id ?? null,
    is_private: false,
    status: 'pending',
    attachments: [{ url: up.ref, file_name: p.name, type: p.kind === 'document' ? 'file' : p.kind, mime_type: p.mime, size: up.size }],
    metadata: { media: { storedUrl: up.ref, mimetype: p.mime, fileName: p.name }, fromMe: true },
  }).select('id').single();
  if (error) throw error;
  const id = (row as { id: string }).id;
  void supabase.from('inbox_conversations').update({ last_message_at: new Date().toISOString(), last_message_preview: caption || label }).eq('id', conversationId);

  const number = phone.replace(/[^0-9]/g, '');
  try {
    let waId: string | null;
    if (p.kind === 'audio') {
      try {
        waId = await bridge(conversationId, 'audio', { number, audio: up.signedUrl });
      } catch {
        waId = await bridge(conversationId, 'media', { number, mediatype: 'audio', media: up.signedUrl, mimetype: p.mime, fileName: p.name });
      }
    } else {
      waId = await bridge(conversationId, 'media', {
        number, mediatype: p.kind, media: up.signedUrl, mimetype: p.mime, fileName: p.name, ...(caption ? { caption } : {}),
      });
    }
    await supabase.from('inbox_messages').update({ status: 'sent', external_id: waId, metadata: { media: { storedUrl: up.ref, mimetype: p.mime, fileName: p.name }, fromMe: true, evolution_message_id: waId, sent_at: new Date().toISOString() } }).eq('id', id);
  } catch (e) {
    await supabase.from('inbox_messages').update({ status: 'failed', metadata: { media: { storedUrl: up.ref, mimetype: p.mime, fileName: p.name }, error: e instanceof Error ? e.message : String(e) } }).eq('id', id);
    throw e;
  }
}
