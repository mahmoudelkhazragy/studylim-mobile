import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// Same project as the website (public anon key; access is enforced by RLS + RBAC).
export const SUPABASE_URL = 'https://api.studylim.com';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk4NTAxNDgwLCJleHAiOjE5NTYxODE0ODB9.mEOZpmysHzkdooMAbMIaQda-wH44vJwSj0TNlM4Xq7I';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/* ── Private files (documents, voice notes, images received on WhatsApp) ── */
export const PRIVATE_BUCKET = 'private-files';
const MARKER = `/storage/v1/object/authenticated/${PRIVATE_BUCKET}/`;

export const isPrivateRef = (url: unknown): url is string => typeof url === 'string' && url.includes(MARKER);
const pathFromRef = (url: string) => decodeURIComponent(url.slice(url.indexOf(MARKER) + MARKER.length).split(/[?#]/)[0]);

/** Turn private storage refs into signed URLs (one batched call). Unknown/public URLs pass through. */
export async function signUrls(urls: (string | null | undefined)[]): Promise<Map<string, string>> {
  const refs = [...new Set(urls.filter(isPrivateRef))];
  const out = new Map<string, string>();
  if (!refs.length) return out;
  const { data } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrls(refs.map(pathFromRef), 6 * 3600);
  (data || []).forEach((row, i) => { if (row?.signedUrl) out.set(refs[i], row.signedUrl); });
  return out;
}
