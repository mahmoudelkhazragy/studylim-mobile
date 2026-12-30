/* The same words as the website (src/lib/aftersales/words.ts there): stages, services, papers, and the panel the agency reads. Change both together. */
/** Words of the registration station. Seven languages where a student or an agency reads them; Arabic for staff goes through uiText(). */
export type Lang = 'ar' | 'en' | 'tr' | 'ru' | 'fa' | 'tk' | 'uz';
type Words = Record<Lang, string>;
const w = (ar: string, en: string, tr: string, ru: string, fa: string, tk: string, uz: string): Words => ({ ar, en, tr, ru, fa, tk, uz });

export const CASE_STAGES = ['paid', 'in_contact', 'preparing_documents', 'no_answer', 'visa_applied', 'visa_rejected', 'visa_accepted', 'arrived', 'pre_registration', 'registered', 'next_semester', 'failed'] as const;
export type CaseStage = (typeof CASE_STAGES)[number];
export const STAGE_WORDS: Record<CaseStage, Words> = {
  paid: w('دفع الطالب', 'Student paid', 'Öğrenci ödedi', 'Студент оплатил', 'دانشجو پرداخت کرد', 'Talyp töledi', 'Talaba to‘ladi'),
  in_contact: w('جاري التواصل', 'In contact', 'İletişimde', 'На связи', 'در تماس', 'Habarlaşylýar', 'Aloqada'),
  preparing_documents: w('تجهيز الأوراق', 'Preparing papers', 'Belgeler hazırlanıyor', 'Подготовка документов', 'آماده‌سازی مدارک', 'Resminamalar taýýarlanýar', 'Hujjatlar tayyorlanmoqda'),
  no_answer: w('لا يرد', 'No answer', 'Cevap yok', 'Не отвечает', 'پاسخ نمی‌دهد', 'Jogap ýok', 'Javob yo‘q'),
  visa_applied: w('قدّم على التأشيرة', 'Visa applied', 'Vizeye başvuruldu', 'Подано на визу', 'درخواست ویزا', 'Wiza ýüz tutuldy', 'Vizaga topshirildi'),
  visa_rejected: w('التأشيرة مرفوضة', 'Visa refused', 'Vize reddedildi', 'В визе отказано', 'ویزا رد شد', 'Wiza ret edildi', 'Viza rad etildi'),
  visa_accepted: w('التأشيرة مقبولة', 'Visa granted', 'Vize onaylandı', 'Виза одобрена', 'ویزا صادر شد', 'Wiza berildi', 'Viza berildi'),
  arrived: w('وصل الطالب', 'Arrived', 'Öğrenci geldi', 'Студент прибыл', 'دانشجو رسید', 'Talyp geldi', 'Talaba keldi'),
  pre_registration: w('تسجيل مبدئي', 'Pre-registration', 'Ön kayıt', 'Предварительная регистрация', 'ثبت‌نام اولیه', 'Deslapky hasaba alyş', 'Dastlabki ro‘yxat'),
  registered: w('تم التسجيل', 'Registered', 'Kayıt tamamlandı', 'Зачислен', 'ثبت‌نام شد', 'Hasaba alyndy', 'Ro‘yxatdan o‘tdi'),
  next_semester: w('مؤجل للفصل القادم', 'Moved to next term', 'Sonraki döneme alındı', 'Перенесено на следующий семестр', 'موکول به ترم بعد', 'Indiki möwsüme geçirildi', 'Keyingi semestrga o‘tkazildi'),
  failed: w('لم يتم التسجيل', 'Not registered', 'Kayıt olmadı', 'Не зачислен', 'ثبت‌نام نشد', 'Hasaba alynmady', 'Ro‘yxatdan o‘tmadi'),
};
export const SERVICE_STATUSES = ['requested', 'awaiting_payment', 'assigned', 'documents_needed', 'under_review', 'appointment_set', 'submitted', 'awaiting_decision', 'completed', 'rejected', 'blocked', 'cancelled', 'not_requested'] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];
export const SERVICE_WORDS: Record<ServiceStatus, Words> = {
  not_requested: w('غير مطلوبة', 'Not requested', 'İstenmedi', 'Не требуется', 'درخواست نشده', 'Soralmady', 'So‘ralmagan'),
  requested: w('مطلوبة', 'Requested', 'İstendi', 'Запрошено', 'درخواست شده', 'Soraldy', 'So‘ralgan'),
  awaiting_payment: w('في انتظار الدفع', 'Awaiting payment', 'Ödeme bekleniyor', 'Ожидает оплаты', 'در انتظار پرداخت', 'Tölege garaşylýar', 'To‘lov kutilmoqda'),
  assigned: w('استلمها موظف', 'Being handled', 'İşlemde', 'В работе', 'در حال پیگیری', 'Işde', 'Ishda'),
  documents_needed: w('محتاجة أوراق', 'Papers needed', 'Belge gerekli', 'Нужны документы', 'مدارک لازم است', 'Resminama gerek', 'Hujjat kerak'),
  under_review: w('تحت المراجعة', 'Under review', 'İnceleniyor', 'На проверке', 'در حال بررسی', 'Barlanýar', 'Tekshirilmoqda'),
  appointment_set: w('الموعد محدد', 'Appointment set', 'Randevu alındı', 'Назначена встреча', 'نوبت تعیین شد', 'Duşuşyk bellendi', 'Uchrashuv belgilandi'),
  submitted: w('تم التقديم', 'Submitted', 'Başvuruldu', 'Подано', 'ارسال شد', 'Tabşyryldy', 'Topshirildi'),
  awaiting_decision: w('في انتظار القرار', 'Awaiting decision', 'Karar bekleniyor', 'Ожидает решения', 'در انتظار نتیجه', 'Karara garaşylýar', 'Qaror kutilmoqda'),
  completed: w('تمت', 'Completed', 'Tamamlandı', 'Завершено', 'انجام شد', 'Tamamlandy', 'Yakunlandi'),
  rejected: w('مرفوضة', 'Refused', 'Reddedildi', 'Отказано', 'رد شد', 'Ret edildi', 'Rad etildi'),
  cancelled: w('ملغية', 'Cancelled', 'İptal edildi', 'Отменено', 'لغو شد', 'Ýatyryldy', 'Bekor qilindi'),
  blocked: w('متوقفة', 'On hold', 'Beklemede', 'Приостановлено', 'متوقف', 'Saklandy', 'To‘xtatildi'),
};
export const PAPER_STATUSES = ['missing', 'received', 'under_review', 'approved', 'rejected', 'waived'] as const;
export type PaperStatus = (typeof PAPER_STATUSES)[number];
export const PAPER_WORDS: Record<PaperStatus, Words> = {
  missing: w('مطلوبة منك', 'Needed from you', 'Sizden bekleniyor', 'Нужно от вас', 'از شما لازم است', 'Sizden gerek', 'Sizdan kerak'),
  received: w('وصلتنا', 'Received', 'Alındı', 'Получено', 'دریافت شد', 'Gelip gowuşdy', 'Qabul qilindi'),
  under_review: w('تحت المراجعة', 'Under review', 'İnceleniyor', 'На проверке', 'در حال بررسی', 'Barlanýar', 'Tekshirilmoqda'),
  approved: w('مقبولة', 'Accepted', 'Kabul edildi', 'Принято', 'تأیید شد', 'Kabul edildi', 'Qabul qilindi'),
  rejected: w('مرفوضة', 'Not accepted', 'Kabul edilmedi', 'Не принято', 'رد شد', 'Kabul edilmedi', 'Qabul qilinmadi'),
  waived: w('مش مطلوبة', 'Not needed', 'Gerekli değil', 'Не требуется', 'لازم نیست', 'Gerek däl', 'Kerak emas'),
};
export const PANEL_WORDS = {
  title: w('بعد القبول', 'After acceptance', 'Kabulden sonra', 'После зачисления', 'پس از پذیرش', 'Kabuldan soň', 'Qabuldan keyin'),
  papers: w('الأوراق', 'Papers', 'Belgeler', 'Документы', 'مدارک', 'Resminamalar', 'Hujjatlar'),
  soon: w('هنبعتلك قايمة الأوراق بعد ما نراجعها.', 'We will show the list of papers once we have checked it.', 'Belge listesini kontrol ettikten sonra göstereceğiz.', 'Список документов появится после проверки.', 'فهرست مدارک پس از بررسی نمایش داده می‌شود.', 'Resminamalaryň sanawy barlanandan soň görkeziler.', 'Hujjatlar ro‘yxati tekshirilgach ko‘rsatiladi.'),
  appointment: w('الموعد', 'Appointment', 'Randevu', 'Встреча', 'نوبت', 'Duşuşyk', 'Uchrashuv'),
  due: w('المطلوب قبل', 'Due by', 'Son tarih', 'Срок', 'مهلت', 'Möhleti', 'Muddat'),
  official: w('الموقع الرسمي', 'Official site', 'Resmî site', 'Официальный сайт', 'سایت رسمی', 'Resmi sahypa', 'Rasmiy sayt'),
  checked: w('آخر مراجعة', 'Last checked', 'Son kontrol', 'Последняя проверка', 'آخرین بررسی', 'Soňky barlag', 'Oxirgi tekshiruv'),
  optional: w('اختيارية', 'Optional', 'İsteğe bağlı', 'Необязательно', 'اختیاری', 'Hökman däl', 'Ixtiyoriy'),
  secret: w('ما تبعتلناش كلمة سر e-Devlet أو البنك. تدخل على حسابك بنفسك.', 'Never send us your e-Devlet or bank password. You sign in yourself.', 'e-Devlet veya banka şifrenizi bize göndermeyin. Girişi kendiniz yaparsınız.', 'Не присылайте нам пароль e-Devlet или банка. Входите сами.', 'رمز e-Devlet یا بانک را برای ما نفرستید. خودتان وارد شوید.', 'e-Devlet ýa-da bank parolyňyzy bize ibermäň. Özüňiz giriň.', 'e-Devlet yoki bank parolini bizga yubormang. O‘zingiz kiring.'),
} satisfies Record<string, Words>;

/** mirrors after_sales_next() in the database, which has the last word */
export function nextStages(stage: CaseStage): CaseStage[] {
  const map: Partial<Record<CaseStage, CaseStage[]>> = {
    paid: ['in_contact', 'no_answer', 'preparing_documents'], in_contact: ['preparing_documents', 'no_answer', 'visa_applied', 'arrived', 'pre_registration'], no_answer: ['in_contact', 'preparing_documents'],
    preparing_documents: ['visa_applied', 'arrived', 'pre_registration', 'no_answer'], visa_applied: ['visa_accepted', 'visa_rejected', 'no_answer'], visa_rejected: ['visa_applied', 'preparing_documents'],
    visa_accepted: ['arrived', 'no_answer'], arrived: ['pre_registration', 'registered'], pre_registration: ['registered'], next_semester: ['in_contact', 'preparing_documents'], failed: ['in_contact'],
  };
  const out = [...(map[stage] ?? [])];
  return ['registered', 'next_semester', 'failed'].includes(stage) ? out : [...out, 'next_semester', 'failed'];
}
export const needsReason = (s: CaseStage) => s === 'failed' || s === 'next_semester' || s === 'visa_rejected';
/** guides exist in three languages; the others read the English one */
export const pick = (o: Record<string, unknown>, base: string, lang: Lang): string => String(o[`${base}_${lang}`] || (lang === 'ar' ? '' : o[`${base}_en`]) || o[`${base}_ar`] || '');

const ERR: Record<string, string> = {
  step_not_allowed: 'الخطوة دي مش بعد المرحلة الحالية.', reason_needed: 'اكتب السبب الأول.', papers_missing: 'لسه فيه أوراق تسجيل مش متراجعة. اقبلها أو اكتب ليه مش مطلوبة.', appointment_needed: 'حدد تاريخ الموعد الأول.',
  no_passwords_here: 'ممنوع حفظ كلمات السر هنا. الطالب يدخل على حسابه بنفسه.', not_allowed: 'مش من صلاحياتك.', package_not_offered: 'الباقة مش متاحة للبيع.', bad_amount: 'المبلغ مش مظبوط. راجع المتبقي.', price_needs_manager: 'تغيير السعر للمدير بس.', paper_of_another_student: 'الورقة دي لطالب تاني.',
};
export const staffError = (e: unknown): string => { const m = String((e as { message?: string })?.message ?? e); const k = Object.keys(ERR).find((x) => m.includes(x)); return k ? ERR[k] : 'حصلت مشكلة ولم يتحفظ. جرّب تاني.'; };
