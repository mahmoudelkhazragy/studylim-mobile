/* Pure text builders (no network, no React) — unit-tested in src/lib/__tests__. */
import type { AgentOffer } from './agents';

/* Offer message in the agent's language. Agent prices are for the agent only; the student price is shown as the public one. */
export type OfferLang = 'ar' | 'en' | 'fa' | 'tr' | 'fr';
const money = (n: number | null, cur: string) => (n == null ? '—' : `${Math.round(n).toLocaleString('en')} ${cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur}`);
const T: Record<OfferLang, { hi: (n: string) => string; intro: string; agent: string; student: string; full: string; link: string; outro: string }> = {
  ar: { hi: (n) => `مرحبًا ${n}،`, intro: 'يسعدنا نشارككم أحدث منح StudyLim المتاحة لطلابكم:', agent: 'سعر الوكيل', student: 'سعر الطالب', full: 'السعر الأصلي', link: 'التفاصيل', outro: 'المنح محدودة المقاعد. ابعتوا لنا بيانات الطالب ونحجز له مباشرة.' },
  en: { hi: (n) => `Hello ${n},`, intro: 'Here are the latest StudyLim scholarships available for your students:', agent: 'Agent price', student: 'Student price', full: 'Original fee', link: 'Details', outro: 'Seats are limited. Send us the student\'s documents and we will reserve the seat right away.' },
  fa: { hi: (n) => `سلام ${n}،`, intro: 'جدیدترین بورسیه‌های StudyLim برای دانشجویان شما:', agent: 'قیمت نماینده', student: 'قیمت دانشجو', full: 'شهریه اصلی', link: 'جزئیات', outro: 'ظرفیت محدود است. مدارک دانشجو را بفرستید تا همان لحظه رزرو کنیم.' },
  tr: { hi: (n) => `Merhaba ${n},`, intro: 'Öğrencileriniz için güncel StudyLim burs fırsatları:', agent: 'Acente fiyatı', student: 'Öğrenci fiyatı', full: 'Normal ücret', link: 'Detaylar', outro: 'Kontenjan sınırlıdır. Öğrencinin evraklarını gönderin, hemen yer ayıralım.' },
  fr: { hi: (n) => `Bonjour ${n},`, intro: 'Voici les dernières bourses StudyLim disponibles pour vos étudiants :', agent: 'Prix agent', student: 'Prix étudiant', full: 'Frais normaux', link: 'Détails', outro: 'Places limitées. Envoyez-nous les documents de l\'étudiant et nous réservons sa place immédiatement.' },
};
export function buildOfferMessage(lang: OfferLang, agentName: string, offers: AgentOffer[], showStudentPrice: boolean) {
  const t = T[lang];
  const title = (o: AgentOffer) => (lang === 'ar' ? o.title : lang === 'fa' ? o.title_fa || o.title_en : lang === 'tr' ? o.title_tr || o.title_en : o.title_en) || o.title;
  const uni = (o: AgentOffer) => (lang === 'ar' ? o.university_ar || o.university : o.university || o.university_ar) || '';
  const url = (o: AgentOffer) => o.url.replace(/studylim\.com\/[a-z]{2}\//, `studylim.com/${lang === 'fr' ? 'en' : lang}/`);
  const lines = offers.map((o) => [
    `🎓 *${uni(o)}*${o.degree ? ` · ${o.degree}` : ''}`,
    `${title(o)}`,
    `• ${t.agent}: *${money(o.agent_price, o.currency)}*`,
    showStudentPrice ? `• ${t.student}: ${money(o.student_price, o.currency)}` : null,
    o.full_price ? `• ${t.full}: ~${money(o.full_price, o.currency)}~` : null,
    `${t.link}: ${url(o)}`,
  ].filter(Boolean).join('\n'));
  return [t.hi(agentName), '', t.intro, '', lines.join('\n\n'), '', t.outro].join('\n');
}

/** Rough duration of an agent campaign at the server's hard cap of one message per minute. */
export function campaignEta(n: number) {
  if (n < 60) return `حوالي ${n} دقيقة`;
  const h = Math.ceil(n / 60);
  return h < 24 ? `حوالي ${h} ساعة` : `حوالي ${Math.ceil(h / 24)} يوم`;
}
