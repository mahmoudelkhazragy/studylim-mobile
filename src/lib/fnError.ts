/** Server words → what the employee should read. The first match wins. */
const KNOWN: [RegExp, string][] = [
  [/no send permission|Forbidden/i, 'مش عندك صلاحية إرسال من الصندوق ده. اطلبها من الأدمن أو اختار صندوق تاني.'],
  [/^Unauthorized$/i, 'انتهت الجلسة. اخرج وادخل تاني.'],
  [/not active for sending|SMTP not configured|App password not set/i, 'الصندوق ده مش متظبط للإرسال. راجع إعدادات الإيميل.'],
  [/invalid recipient/i, 'إيميل المستلم مش صحيح.'],
  [/EAUTH|authentication failed|535/i, 'سيرفر الإيميل رفض كلمة سر الصندوق.'],
  [/ETIMEDOUT|ECONNREFUSED|ESOCKET|timeout/i, 'سيرفر الإيميل مش بيرد دلوقتي. جرّب كمان شوية.'],
  [/55[0-4]/, 'سيرفر المستلم رفض الإيميل.'],
];
export const sayError = (raw: string): string => {
  const hit = KNOWN.find(([re]) => re.test(raw));
  return hit ? hit[1] : raw;
};

/** The reason a server function gave. supabase-js itself only says "non-2xx status code" and keeps the answer aside. */
export async function fnError(error: unknown, data: unknown, fallback: string): Promise<Error> {
  let raw = (data as { error?: string } | null)?.error || '';
  const answer = (error as { context?: Partial<Response> } | null)?.context;
  if (!raw && typeof answer?.json === 'function') {
    try { raw = ((await answer.json()) as { error?: string })?.error || ''; } catch { /* not JSON */ }
  }
  if (!raw && /fetch|network/i.test((error as Error)?.message || '')) return new Error('مفيش اتصال بالإنترنت. جرّب تاني.');
  return new Error(raw ? sayError(raw) : fallback);
}
