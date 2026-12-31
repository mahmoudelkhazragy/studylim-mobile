import type { IconName } from '@/components/ui';
import { t } from './i18n';

/** Whose turn it is on an application: the agency, our team, the university, or nobody any more. */
export type Turn = 'you' | 'us' | 'university' | 'done';
export interface NextStep { who: Turn; title: string; icon: IconName; action?: 'papers' | 'programs' | 'message' }
type Payment = { amount?: number | null; status?: string | null } | null | undefined;

const YOU = ['missing_documents', 'docs_pending', 'draft', 'conditional_acceptance', 'waiting_confirmation', 'payment_pending'];
const OVER = ['closed', 'rejected', 'registration', 'enrolled'];
const ACCEPTED = ['conditional_acceptance', 'waiting_confirmation', 'payment_pending', 'accepted', 'final_acceptance', 'payment_confirmed', 'registration', 'enrolled'];

export const owes = (p: Payment) => !!p?.amount && p.status !== 'paid';

/** One sentence that says what happens now, so nobody has to know what a stage means. */
export function nextStep(stage: string | null | undefined, payment?: Payment): NextStep {
  const s = stage || '';
  if (s === 'closed') return { who: 'done', title: t('الطلب اتقفل'), icon: 'lock-closed-outline' };
  if (s === 'rejected') return { who: 'you', title: t('الجامعة رفضت. قدّم على برنامج تاني'), icon: 'refresh-outline', action: 'programs' };
  if (s === 'registration' || s === 'enrolled') return { who: 'done', title: t('الطالب اتسجل في الجامعة 🎉'), icon: 'checkmark-done-outline' };
  if (s === 'missing_documents' || s === 'docs_pending' || s === 'draft') return { who: 'you', title: t('ارفع الورق الناقص'), icon: 'cloud-upload-outline', action: 'papers' };
  if (s === 'payment_pending' || owes(payment)) return { who: 'you', title: t('كمّل الدفع المطلوب عشان المقعد يتحجز'), icon: 'card-outline' };
  if (s === 'conditional_acceptance' || s === 'waiting_confirmation') return { who: 'you', title: t('القبول وصل. راجعه مع الطالب وأكّد لنا'), icon: 'ribbon-outline', action: 'message' };
  if (s === 'submitted_to_university' || s === 'under_university_review') return { who: 'university', title: t('مستنيين رد الجامعة'), icon: 'hourglass-outline' };
  if (s === 'payment_confirmed') return { who: 'us', title: t('الدفع وصل، وبنطلّع القبول النهائي'), icon: 'document-text-outline' };
  if (s === 'final_acceptance' || s === 'accepted') return { who: 'us', title: t('القبول النهائي جاهز، وبنجهّز التسجيل'), icon: 'school-outline' };
  return { who: 'us', title: t('بنراجع الورق ونبعته للجامعة'), icon: 'eye-outline' };
}

export type Group = 'all' | 'you' | 'working' | 'accepted' | 'none' | 'over';
export interface Grouped { apps: number; stage: string | null; stages?: string[] | null; needs?: boolean | null }

/** Which filters of the students' list a student belongs to; one with several applications can be in more than one. */
export function inGroup(x: Grouped, g: Group): boolean {
  const stages = x.stages?.length ? x.stages : x.stage ? [x.stage] : [];
  if (g === 'all') return true;
  if (g === 'none') return !x.apps;
  if (g === 'you') return x.needs ?? stages.some((s) => YOU.includes(s));
  if (g === 'accepted') return stages.some((s) => ACCEPTED.includes(s));
  if (g === 'over') return stages.length > 0 && stages.every((s) => s === 'closed' || s === 'rejected');
  return stages.some((s) => !OVER.includes(s));
}
export const GROUPS: { key: Group; label: string }[] = [
  { key: 'all', label: t('الكل') }, { key: 'you', label: t('محتاج منك') }, { key: 'working', label: t('شغالة') },
  { key: 'accepted', label: t('قبول') }, { key: 'none', label: t('من غير طلب') }, { key: 'over', label: t('انتهت') },
];

/** The papers every application starts with, and the older names the same paper was saved under. */
export const CORE_PAPERS: { type: string; also: string[] }[] = [
  { type: 'passport', also: [] }, { type: 'diploma', also: ['certificate'] }, { type: 'transcript', also: [] }, { type: 'personal_photo', also: ['photo'] },
];
/** A paper sent back counts as missing until a new copy is up. */
export const missingPapers = (docs: { type: string; status?: string | null }[]) =>
  CORE_PAPERS.filter((c) => !docs.some((d) => (d.type === c.type || c.also.includes(d.type)) && d.status !== 'rejected' && d.status !== 'needs_replacement')).map((c) => c.type);
