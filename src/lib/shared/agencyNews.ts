/**
 * What an agency is told about its students (crm_notifications, type "agency_news"; written in Arabic by the database),
 * said in the reader's language. The same file serves the site and the app.
 */
const WORDS: Record<string, Record<string, string>> = {
  message: { ar: '{0}: رسالة من StudyLim', en: '{0}: message from StudyLim', tr: '{0}: StudyLim’den mesaj', ru: '{0}: сообщение от StudyLim', fa: '{0}: پیام از StudyLim', tk: '{0}: StudyLim-den hat', uz: '{0}: StudyLim’dan xabar' },
  paper_back: { ar: '{0}: مستند يحتاج إلى استبدال', en: '{0}: a paper needs replacing', tr: '{0}: yenilenmesi gereken belge var', ru: '{0}: документ нужно заменить', fa: '{0}: یک مدرک باید جایگزین شود', tk: '{0}: resminamany çalyşmaly', uz: '{0}: hujjatni almashtirish kerak' },
  file: { ar: '{0}: ملف جديد من الجامعة', en: '{0}: new file from the university', tr: '{0}: üniversiteden yeni dosya', ru: '{0}: новый файл от университета', fa: '{0}: فایل جدید از دانشگاه', tk: '{0}: uniwersitetden täze faýl', uz: '{0}: universitetdan yangi fayl' },
  commission: { ar: '{0}: تم اعتماد العمولة {1}', en: '{0}: commission approved, {1}', tr: '{0}: komisyon onaylandı, {1}', ru: '{0}: комиссия утверждена, {1}', fa: '{0}: کمیسیون تأیید شد، {1}', tk: '{0}: komissiýa tassyklandy, {1}', uz: '{0}: komissiya tasdiqlandi, {1}' },
  payout: { ar: 'تم تحويل عمولتك: {1}', en: 'Your commission was sent: {1}', tr: 'Komisyonunuz gönderildi: {1}', ru: 'Ваша комиссия переведена: {1}', fa: 'کمیسیون شما واریز شد: {1}', tk: 'Komissiýaňyz geçirildi: {1}', uz: 'Komissiyangiz oʻtkazildi: {1}' },
  contract_ok: { ar: 'تم اعتماد عقدك ✅', en: 'Your contract is approved ✅', tr: 'Sözleşmeniz onaylandı ✅', ru: 'Ваш договор утверждён ✅', fa: 'قرارداد شما تأیید شد ✅', tk: 'Şertnamaňyz tassyklandy ✅', uz: 'Shartnomangiz tasdiqlandi ✅' },
  contract_fix: { ar: 'عقدك يحتاج إلى تعديل', en: 'Your contract needs a change', tr: 'Sözleşmenizde düzeltme gerekiyor', ru: 'В договор нужно внести изменения', fa: 'قرارداد شما نیاز به اصلاح دارد', tk: 'Şertnamaňyzda düzediş gerek', uz: 'Shartnomangizga tuzatish kerak' },
};

export function agencyNews(payload: Record<string, unknown> | null | undefined, language: string, stage: (key: string) => string): string | null {
  const p = payload || {}, event = String(p.event || ''), student = String(p.student || '');
  if (event === 'stage' && p.stage) return [student, stage(String(p.stage))].filter(Boolean).join(': ');
  const w = WORDS[event];
  if (!w) return null;
  const money = p.amount ? `${Number(p.amount).toLocaleString('en-US')} ${p.currency || 'USD'}` : '';
  return (w[language] || w.en).replace('{0}', student).replace('{1}', money).replace(/^: /, '').trim();
}
