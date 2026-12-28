import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { Picked } from './media';
import { supabase } from './supabase';

const MIME: Record<string, string> = { m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', webm: 'audio/webm', caf: 'audio/x-caf', ogg: 'audio/ogg', mp3: 'audio/mpeg' };
export const audioExt = (uri: string) => { const e = uri.split(/[?#]/)[0].split('.').pop()?.toLowerCase() || ''; return e in MIME ? e : 'm4a'; };
export const audioMime = (uri: string) => MIME[audioExt(uri)];

/** Keeps a recording next to the ones made on the website, where both sides can play it. Returns its address. */
export async function uploadCannedVoice(uri: string): Promise<string> {
  const bytes = await new File(uri).arrayBuffer();
  if (!bytes.byteLength) throw new Error('التسجيل فاضي، جرّب تاني');
  const path = `canned-audio/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${audioExt(uri)}`;
  const { error } = await supabase.storage.from('uploads').upload(path, bytes, { contentType: audioMime(uri), upsert: false });
  if (error) throw error;
  return supabase.storage.from('uploads').getPublicUrl(path).data.publicUrl;
}

/** A saved voice reply as a file that can be sent like a fresh recording. */
export async function cannedVoiceFile(url: string): Promise<Picked> {
  const name = `voice-${Date.now()}.${audioExt(url)}`;
  if (Platform.OS === 'web') return { uri: url, name, mime: audioMime(url), kind: 'audio' };
  const f = await File.downloadFileAsync(url, new File(Paths.cache, name));
  return { uri: f.uri, name, mime: audioMime(url), kind: 'audio' };
}
