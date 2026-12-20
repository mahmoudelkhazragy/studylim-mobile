import { lang } from './i18n';
import { fetch as expoFetch } from 'expo/fetch';
import { Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase';

export interface ChatMsg { role: 'user' | 'assistant'; content: string }

const CHAT_URL = `${SUPABASE_URL}/functions/v1/ai-chat`;

/** Same assistant as the website's (ai-chat edge function); streams the answer as it is written. */
export async function askAssistant(message: string, history: ChatMsg[], sessionId: string, onChunk: (t: string) => void, signal?: AbortSignal) {
  const f = Platform.OS === 'web' ? fetch : (expoFetch as unknown as typeof fetch);
  const resp = await f(CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_ANON_KEY}`, apikey: SUPABASE_ANON_KEY, 'x-source': 'mobile_app' },
    body: JSON.stringify({ message, language: lang, sessionId, channel: 'website', conversationHistory: history.slice(-12), pageContext: { url: '/mobile-app' } }),
    signal,
  });
  if (!resp.ok) {
    if (resp.status === 429) throw new Error('المساعد عليه ضغط دلوقتي، جرّب بعد دقيقة.');
    throw new Error('تعذر الوصول للمساعد، حاول تاني.');
  }
  const type = resp.headers.get('Content-Type') || '';
  if (type.includes('application/json') || !resp.body) {
    const data = (await resp.json().catch(() => ({}))) as Record<string, string>;
    const reply = data.answer || data.reply || data.message || data.response || '';
    if (reply) onChunk(reply);
    return;
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf('\n')) !== -1) {
      let line = buf.slice(0, nl); buf = buf.slice(nl + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (!line.startsWith('data: ')) continue;
      const json = line.slice(6).trim();
      if (json === '[DONE]') return;
      try {
        const chunk = JSON.parse(json).choices?.[0]?.delta?.content;
        if (chunk) onChunk(chunk);
      } catch { buf = `${line}\n${buf}`; break; }
    }
  }
}
