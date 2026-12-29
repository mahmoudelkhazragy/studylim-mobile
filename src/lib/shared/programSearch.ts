/**
 * Finds the departments a visitor means when he types a major in his own words: "طب", "صيدله", "الهندسه المدنيه",
 * "برمجه", "pharmacy", "diş hekimliği". Used by the programme and university search.
 *
 * 1. Same words after removing spelling differences (ال، الهمزات، ة/ه، ى/ي، Turkish letters).
 * 2. The synonym list kept by the team (ai_major_synonyms): the typed text must BE one of the words of an entry,
 *    so short entries such as "ai" or "ce" never match inside other words.
 * 3. One wrong letter in a word of four letters or more.
 * The first step that finds something wins, so exact words are never mixed with guesses.
 */
export interface MajorSynonym { base_major: string; synonyms: string[] | null; /** The word means this major and nothing else: "بشري" is medicine, not human resources. */ only?: boolean }

const TURKISH: Record<string, string> = { ı: 'i', İ: 'i', ş: 's', ğ: 'g', ç: 'c', ö: 'o', ü: 'u', â: 'a', î: 'i' };
/** Words people add around a major. */
const FILLER = new Set(['تخصص', 'قسم', 'كليه', 'دراسه', 'ادرس', 'اريد', 'عايز', 'بدي', 'جامعه', 'منحه', 'بكالوريوس', 'ماجستير', 'دكتوراه', 'دبلوم', 'program', 'department', 'faculty', 'study', 'of', 'and', 'the', 've', 'bolumu', 'اختصاص', 'اختصاصات', 'تخصصات', 'specialization', 'specialty', 'major', 'majors', 'degree']);

export const normalizeMajor = (text: string): string =>
  (text || '')
    .toLowerCase()
    // Arabic letters first: NFKD would split "أ" into two characters.
    .replace(/[أإآٱ]/g, 'ا').replace(/[یې]/g, 'ي').replace(/ک/g, 'ك').replace(/\u200c/g, ' ').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0655\u0670\u0640]/g, '')
    .replace(/[ıİşğçöüâî]/g, (c) => TURKISH[c] ?? c)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Different words for the same thing in our department names. */
const SAME: Record<string, string> = {
  كمبيوتر: 'حاسوب', حاسب: 'حاسوب', حاسبات: 'حاسوب', حاسوبيه: 'حاسوب', محاماه: 'قانون', محامي: 'قانون', فندقه: 'فنادق', صيدليه: 'صيدله', سيبرانيه: 'سيبراني',
  كهرباء: 'كهربا', كهربه: 'كهربا', مختبرات: 'مختبر', مخابر: 'مختبر', مخبر: 'مختبر', سنان: 'اسنان', طبيب: 'طب', اطباء: 'طب', سايبر: 'سيبراني', محاسبه: 'محاسبه', باطبيعي: 'طبيعي',
};
/** What students say and our names do not contain. Read together with the team's list (ai_major_synonyms). */
const SPOKEN: MajorSynonym[] = [
  { base_major: 'الطب', synonyms: ['بشري', 'طب بشري', 'دكتور', 'طبيب', 'human medicine', 'general medicine'], only: true },
  { base_major: 'مختبرات طبية', synonyms: ['تحاليل', 'تحاليل طبية', 'تحاليل مخبرية', 'معمل', 'معامل طبية', 'مختبر', 'laboratory', 'lab'] },
  { base_major: 'تقنيات التصوير الطبي', synonyms: ['تصوير طبي', 'أشعة', 'الاشعة', 'اشعه', 'تصوير شعاعي', 'تقني اشعة', 'radiology', 'x ray', 'radyoloji'] },
  { base_major: 'ربان', synonyms: ['قبطان', 'كابتن سفينة', 'ملاحة بحرية', 'captain', 'kaptan'] },
  { base_major: 'صحة الفم والأسنان', synonyms: ['مساعد طبيب اسنان', 'مساعد اسنان', 'مساعدة اسنان'] },
  { base_major: 'هندسة كهربائية', synonyms: ['كهرباء', 'هندسة كهرباء', 'كهربا', 'electrical'] },
  { base_major: 'هندسة البرمجيات', synonyms: ['software', 'software engineering', 'سوفتوير', 'سوفت وير', 'مبرمج'] },
  { base_major: 'هندسة الحاسوب', synonyms: ['computer', 'كمبيوتر', 'cs', 'computer science', 'علوم حاسوب', 'علوم كمبيوتر'] },
  { base_major: 'العلاقات الدولية', synonyms: ['دبلوماسية', 'علاقات دبلوماسية'] },
  { base_major: 'إدارة اللوجستيات', synonyms: ['لوجستك', 'لوجستيك', 'logistics', 'سلاسل امداد', 'سلاسل الامداد'] },
  { base_major: 'إدارة الطيران', synonyms: ['مطارات', 'ادارة مطارات', 'aviation'] },
  { base_major: 'الطيران', synonyms: ['طيار', 'كابتن طيار', 'pilot', 'pilotage', 'طيران مدني'] },
  { base_major: 'خدمات مقصورة الطيران', synonyms: ['مضيف طيران', 'مضيفة طيران', 'مضيفة', 'ضيافة جوية', 'cabin crew'] },
  { base_major: 'العمارة الداخلية', synonyms: ['ديكور', 'تصميم ديكور', 'هندسة ديكور', 'انتيريور', 'interior design'] },
  { base_major: 'التغذية وعلم التغذية', synonyms: ['دايت', 'اخصائي تغذية', 'nutrition'] },
  { base_major: 'تركيبات الأسنان', synonyms: ['تعويضات سنية', 'تعويضات اسنان', 'فني اسنان', 'مخبر اسنان', 'dental technology', 'dental prosthesis'] },
  { base_major: 'العلاج الطبيعي', synonyms: ['علاج فيزيائي', 'معالجة فيزيائية', 'فيزيائي', 'physical therapy', 'physiotherapy'] },
  { base_major: 'هندسة الحاسوب', synonyms: ['هندسة معلوماتية', 'informatics engineering'], only: true },
  { base_major: 'القبالة', synonyms: ['توليد', 'قابلة', 'قابلة قانونية', 'midwifery'] },
  { base_major: 'الإلهيات', synonyms: ['شريعة', 'شريعة اسلامية', 'علوم شرعية', 'علوم اسلامية', 'theology', 'ilahiyat'] },
  { base_major: 'هندسة البترول', synonyms: ['نفط', 'هندسة نفط', 'petroleum engineering', 'petroleum'] },
  { base_major: 'إدارة الأعمال', synonyms: ['business', 'business administration', 'بزنس', 'management'] },
  { base_major: 'تصميم الأزياء', synonyms: ['خياطة', 'ازياء', 'تصميم ازياء', 'fashion', 'fashion design'] },
  { base_major: 'الإعلام الجديد', synonyms: ['new media', 'media'] },
  { base_major: 'جراحة الفم والفكين', synonyms: ['maxillofacial', 'جراحة فكين', 'جراحة وجه وفكين', 'وجه وفكين'] },
  { base_major: 'الطب البيطري', synonyms: ['بيطرة', 'بيطري', 'veterinary', 'veterinary medicine'] },
  { base_major: 'الهندسة المدنية', synonyms: ['civil', 'civil engineering', 'مدني'] },
  { base_major: 'الهندسة الميكانيكية', synonyms: ['mechanical', 'mechanical engineering', 'ميكانيك سيارات'] },
  { base_major: 'هندسة الميكاترونكس', synonyms: ['mechatronics', 'mechatronics engineering', 'روبوتات', 'robotics'] },
  { base_major: 'القانون', synonyms: ['law', 'محاماة', 'hukuk'] },
  { base_major: 'الهندسة المعمارية', synonyms: ['عمارة', 'architecture', 'معمار', 'mimarlik'] },
];

/** The majors most students ask for, in our own names, in English and in Turkish; they come first while typing. */
const WANTED: [string, string, string][] = [
  ['الطب', 'Medicine', 'Tıp'], ['طب الأسنان', 'Dentistry', 'Diş Hekimliği'], ['الصيدلة', 'Pharmacy', 'Eczacılık'], ['التمريض', 'Nursing', 'Hemşirelik'],
  ['العلاج الطبيعي وإعادة التأهيل', 'Physiotherapy and Rehabilitation', 'Fizyoterapi ve Rehabilitasyon'], ['هندسة الحاسوب', 'Computer Engineering', 'Bilgisayar Mühendisliği'], ['هندسة البرمجيات', 'Software Engineering', 'Yazılım Mühendisliği'],
  ['هندسة الذكاء الاصطناعي', 'Artificial Intelligence Engineering', 'Yapay Zeka Mühendisliği'], ['الهندسة المدنية', 'Civil Engineering', 'İnşaat Mühendisliği'], ['الهندسة المعمارية', 'Architecture', 'Mimarlık'],
  ['الهندسة الكهربائية والإلكترونية', 'Electrical and Electronics Engineering', 'Elektrik Elektronik Mühendisliği'], ['الهندسة الميكانيكية', 'Mechanical Engineering', 'Makine Mühendisliği'], ['الهندسة الصناعية', 'Industrial Engineering', 'Endüstri Mühendisliği'],
  ['إدارة الأعمال', 'Business Administration', 'İşletme'], ['علم النفس', 'Psychology', 'Psikoloji'], ['القانون', 'Law', 'Hukuk'], ['العلوم السياسية والعلاقات الدولية', 'Political Science and International Relations', 'Siyaset Bilimi ve Uluslararası İlişkiler'],
  ['العلاقات الدولية', 'International Relations', 'Uluslararası İlişkiler'], ['التغذية وعلم التغذية', 'Nutrition and Dietetics', 'Beslenme ve Diyetetik'], ['الاقتصاد', 'Economics', 'Ekonomi'],
  ['العمارة الداخلية والتصميم البيئي', 'Interior Architecture', 'İç Mimarlık'], ['التصميم الجرافيكي', 'Graphic Design', 'Grafik Tasarım'], ['الأمن السيبراني', 'Cyber Security', 'Siber Güvenlik'], ['القبالة', 'Midwifery', 'Ebelik'],
  ['صحة الفم والأسنان', 'Oral Health', 'Ağız ve Diş Sağlığı'], ['التخدير', 'Anesthesia', 'Anestezi'], ['تقنيات التصوير الطبي', 'Medical Imaging', 'Tıbbi Görüntüleme'], ['المختبرات الطبية', 'Medical Laboratory', 'Tıbbi Laboratuvar'],
  ['الطيران', 'Aviation', 'Havacılık'], ['إدارة الطيران', 'Aviation Management', 'Havacılık Yönetimi'], ['التجارة الدولية والمالية', 'International Trade and Finance', 'Uluslararası Ticaret ve Finans'],
  ['الإعلام الجديد والاتصال', 'New Media and Communication', 'Yeni Medya ve İletişim'], ['العلاقات العامة والإعلان', 'Public Relations and Advertising', 'Halkla İlişkiler ve Reklamcılık'], ['الصحافة', 'Journalism', 'Gazetecilik'],
  ['اللغة الإنجليزية وآدابها', 'English Language and Literature', 'İngiliz Dili ve Edebiyatı'], ['هندسة الميكاترونكس', 'Mechatronics Engineering', 'Mekatronik Mühendisliği'], ['الهندسة الطبية الحيوية', 'Biomedical Engineering', 'Biyomedikal Mühendisliği'],
  ['فن الطهي وفنون الطهي', 'Culinary Arts', 'Gastronomi'], ['الطب البيطري', 'Veterinary Medicine', 'Veterinerlik'], ['علم الاجتماع', 'Sociology', 'Sosyoloji'],
];
/** The same majors in Russian, Persian, Turkmen and Uzbek: whatever language is typed, the same departments answer. */
const WANTED_OTHER: Record<string, string[]> = {
  'الطب': ['Медицина', 'پزشکی', 'Lukmançylyk', 'Tibbiyot'],
  'طب الأسنان': ['Стоматология', 'دندانپزشکی', 'Stomatologiýa', 'Stomatologiya'],
  'الصيدلة': ['Фармация', 'داروسازی', 'Farmasiýa', 'Farmatsiya'],
  'التمريض': ['Сестринское дело', 'پرستاری', 'Şepagat uýasy', 'Hamshiralik ishi', 'Медсестринское дело'],
  'العلاج الطبيعي وإعادة التأهيل': ['Физиотерапия и реабилитация', 'فیزیوتراپی و توانبخشی', 'Fizioterapiýa', 'Fizioterapiya'],
  'هندسة الحاسوب': ['Компьютерная инженерия', 'مهندسی کامپیوتر', 'Kompýuter inženerligi', 'Kompyuter muhandisligi'],
  'هندسة البرمجيات': ['Программная инженерия', 'مهندسی نرم افزار', 'Programma üpjünçiligi inženerligi', 'Dasturiy injiniring'],
  'هندسة الذكاء الاصطناعي': ['Искусственный интеллект', 'هوش مصنوعی', 'Emeli aň', 'Sunʼiy intellekt'],
  'الهندسة المدنية': ['Гражданское строительство', 'مهندسی عمران', 'Raýat gurluşygy', 'Qurilish muhandisligi'],
  'الهندسة المعمارية': ['Архитектура', 'معماری', 'Arhitektura', 'Arxitektura'],
  'الهندسة الكهربائية والإلكترونية': ['Электротехника и электроника', 'مهندسی برق و الکترونیک', 'Elektrik we elektronika inženerligi', 'Elektr va elektronika muhandisligi'],
  'الهندسة الميكانيكية': ['Машиностроение', 'مهندسی مکانیک', 'Mehanika inženerligi', 'Mexanika muhandisligi'],
  'الهندسة الصناعية': ['Промышленная инженерия', 'مهندسی صنایع', 'Senagat inženerligi', 'Sanoat muhandisligi'],
  'إدارة الأعمال': ['Бизнес-администрирование', 'مدیریت بازرگانی', 'Biznes dolandyryşy', 'Biznes boshqaruvi', 'Деловое администрирование', 'مدیریت کسب و کار'],
  'علم النفس': ['Психология', 'روانشناسی', 'Psihologiýa', 'Psixologiya'],
  'القانون': ['Юриспруденция', 'حقوق', 'Hukuk', 'Huquqshunoslik'],
  'العلوم السياسية والعلاقات الدولية': ['Политология и международные отношения', 'علوم سیاسی و روابط بین الملل', 'Syýasy ylymlar we halkara gatnaşyklary', 'Siyosatshunoslik va xalqaro munosabatlar'],
  'العلاقات الدولية': ['Международные отношения', 'روابط بین الملل', 'Halkara gatnaşyklary', 'Xalqaro munosabatlar'],
  'التغذية وعلم التغذية': ['Питание и диетология', 'تغذیه و رژیم درمانی', 'Iýmitleniş we dietologiýa', 'Ovqatlanish va dietologiya'],
  'الاقتصاد': ['Экономика', 'اقتصاد', 'Ykdysadyýet', 'Iqtisodiyot'],
  'العمارة الداخلية والتصميم البيئي': ['Дизайн интерьера', 'معماری داخلی', 'Içerki arhitektura', 'Interyer dizayni'],
  'التصميم الجرافيكي': ['Графический дизайн', 'طراحی گرافیک', 'Grafiki dizaýn', 'Grafik dizayn'],
  'الأمن السيبراني': ['Кибербезопасность', 'امنیت سایبری', 'Kiberhowpsuzlyk', 'Kiberxavfsizlik'],
  'القبالة': ['Акушерство', 'مامایی', 'Göbekenelik', 'Akusherlik'],
  'صحة الفم والأسنان': ['Гигиена полости рта', 'بهداشت دهان و دندان', 'Agyz we diş saglygy', 'Ogʻiz va tish salomatligi'],
  'التخدير': ['Анестезия', 'بیهوشی', 'Anesteziýa', 'Anesteziya'],
  'تقنيات التصوير الطبي': ['Медицинская визуализация', 'تصویربرداری پزشکی', 'Lukmançylyk şekillendirişi', 'Tibbiy tasvirlash'],
  'المختبرات الطبية': ['Медицинская лаборатория', 'آزمایشگاه پزشکی', 'Lukmançylyk barlaghanasy', 'Tibbiy laboratoriya'],
  'الطيران': ['Авиация', 'هوانوردی', 'Awiasiýa', 'Aviatsiya'],
  'إدارة الطيران': ['Управление авиацией', 'مدیریت هوانوردی', 'Awiasiýa dolandyryşy', 'Aviatsiya boshqaruvi'],
  'التجارة الدولية والمالية': ['Международная торговля и финансы', 'تجارت بین الملل و مالی', 'Halkara söwda we maliýe', 'Xalqaro savdo va moliya'],
  'الإعلام الجديد والاتصال': ['Новые медиа и коммуникации', 'رسانه های نوین و ارتباطات', 'Täze media we aragatnaşyk', 'Yangi media va kommunikatsiya'],
  'العلاقات العامة والإعلان': ['Связи с общественностью и реклама', 'روابط عمومی و تبلیغات', 'Jemgyýetçilik gatnaşyklary we mahabat', 'Jamoatchilik bilan aloqalar va reklama'],
  'الصحافة': ['Журналистика', 'روزنامه نگاری', 'Žurnalistika', 'Jurnalistika'],
  'اللغة الإنجليزية وآدابها': ['Английский язык и литература', 'زبان و ادبیات انگلیسی', 'Iňlis dili we edebiýaty', 'Ingliz tili va adabiyoti'],
  'هندسة الميكاترونكس': ['Мехатроника', 'مهندسی مکاترونیک', 'Mehatronika', 'Mexatronika'],
  'الهندسة الطبية الحيوية': ['Биомедицинская инженерия', 'مهندسی پزشکی', 'Biomedisina inženerligi', 'Biotibbiyot muhandisligi'],
  'فن الطهي وفنون الطهي': ['Кулинарное искусство', 'آشپزی', 'Aşpezlik sungaty', 'Oshpazlik sanʼati'],
  'الطب البيطري': ['Ветеринария', 'دامپزشکی', 'Weterinariýa', 'Veterinariya'],
  'علم الاجتماع': ['Социология', 'جامعه شناسی', 'Sosiologiýa', 'Sotsiologiya'],
};
const NAMED: MajorSynonym[] = WANTED.map(([ar, en, tr]) => ({ base_major: ar, synonyms: [en, tr, ...(WANTED_OTHER[ar] ?? [])] }));

/** A whole field in one phrase. */
const FIELDS: [string[], string[]][] = [
  [['طبيه', 'علوم صحيه', 'علوم طبيه', 'مجال طبي', 'طبي', 'صحي', 'صحيه', 'health', 'medical', 'health sciences'],
    ['التمريض', 'العلاج الطبيعي', 'التغذية', 'القبالة', 'التخدير', 'المختبرات الطبية', 'التصوير الطبي', 'صحة الفم والأسنان', 'البصريات', 'السمع', 'الإسعافات الأولية', 'العلاج الوظيفي']],
];

const stripWord = (w: string): string => {
  let x = w;
  if (/^و(ال)?\p{L}{3,}/u.test(x)) x = x.replace(/^و(?=ال)/, '');
  if (/^لل\p{L}{2,}/u.test(x)) x = x.slice(2);
  if (/^ال\p{L}{2,}/u.test(x)) x = x.slice(2);
  return SAME[x] ?? x;
};
const words = (text: string): string[] => normalizeMajor(text).split(' ').filter(Boolean).map(stripWord);

const near = (a: string, b: string): boolean => {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
};
/** "سيبراني" also finds "السيبرانية", "هندس" finds "هندسة". */
const wordHit = (typed: string, word: string): boolean =>
  typed === word || (typed.length >= 4 && word.startsWith(typed)) || (word.length >= 4 && typed.startsWith(word) && typed.length - word.length <= 2);

/** The words of every name, worked out once per list. */
const splitNames = new WeakMap<string[], { d: string; w: string[] }[]>();
const splitGroups = new WeakMap<object, string[][][]>();
const namesOf = (departments: string[]) => {
  let list = splitNames.get(departments);
  if (!list) splitNames.set(departments, (list = departments.map((d) => ({ d, w: words(d.replace(/\([^)]*\)/g, ' ')) }))));
  return list;
};
const splitWords = new WeakMap<string[], Set<string>>();
const vocabulary = (departments: string[]) => {
  let v = splitWords.get(departments);
  if (!v) splitWords.set(departments, (v = new Set(namesOf(departments).flatMap((x) => x.w))));
  return v;
};
const groupsOf = (synonyms: MajorSynonym[]) => {
  let g = splitGroups.get(synonyms);
  if (!g) splitGroups.set(synonyms, (g = synonyms.map((s) => [s.base_major, ...(s.synonyms ?? [])].filter(Boolean).map((x) => words(x).filter((w) => !FILLER.has(w))).filter((x) => x.length))));
  return g;
};

/** The departments of a wanted major, worked out once per list. */
const families = new WeakMap<string[], { synonyms: unknown; of: Map<string, string[]> }>();
const JOINING = new Set(['و', 'we', 'va', 'и', 've', 'and']);
const bareKeys = new Map<string, string>();
const bareKey = (text: string): string => {
  let k = bareKeys.get(text);
  if (k === undefined) { k = words(text).filter((w) => !FILLER.has(w) && !JOINING.has(w)).join(' '); if (bareKeys.size < 5000) bareKeys.set(text, k); }
  return k;
};

export function findDepartments(term: string, synonyms: MajorSynonym[] | null | undefined, departments: string[], alone = false): string[] {
  const typed = words(term).filter((w) => !FILLER.has(w));
  if (typed.length === 0) return [];
  const key = typed.join(' ');
  const list = namesOf(departments);
  const field = FIELDS.find(([said]) => said.includes(key));
  if (field) return [...new Set(field[1].flatMap((m) => findDepartments(m, null, departments)))];
  const allWords = (q: string[], hit: (a: string, b: string) => boolean) =>
    list.filter(({ w }) => q.every((t) => w.some((x) => hit(t, x)))).map(({ d }) => d);

  const found = new Set<string>();
  const only = SPOKEN.find((s, i) => s.only && groupsOf(SPOKEN)[i].some((g) => g.join(' ') === key));
  if (only && words(only.base_major).join(' ') !== key) return findDepartments(only.base_major, null, departments);
  // A name of a major in any language is that major: "Business Administration", "İşletme" and "إدارة الأعمال" give the same
  // departments, so the same programmes and the same prices.
  if (!alone) {
    const wanted = bareKey(term), group = NAMED.find((s) => [s.base_major, ...(s.synonyms ?? [])].some((n) => bareKey(n) === wanted));
    if (group) {
      let kept = families.get(departments);
      if (!kept || kept.synonyms !== synonyms) families.set(departments, (kept = { synonyms, of: new Map() }));
      let all = kept.of.get(group.base_major);
      if (!all) kept.of.set(group.base_major, (all = [...new Set([group.base_major, ...(group.synonyms ?? [])].flatMap((n) => findDepartments(n, synonyms, departments, true)))]));
      return [...all];
    }
  }
  // One short word ("طب") means the department itself; its longer namesakes come through the synonym list.
  if (typed.length > 1 || typed[0].length >= 4) allWords(typed, wordHit).forEach((d) => found.add(d));
  else list.filter(({ w }) => w.join(' ') === key).forEach(({ d }) => found.add(d));

  const groups = [...groupsOf(SPOKEN), ...groupsOf(NAMED), ...(synonyms ? groupsOf(synonyms) : [])];
  const said = (same: (g: string) => boolean) => { for (const group of groups) if (group.some((g) => same(g.join(' ')))) addGroup(group); };
  const addGroup = (group: string[][]) => {
    for (const g of group) {
      if (g.join(' ') === key && g.length === 1 && g[0].length < 4) continue;
      if (g.length > 1) allWords(g, wordHit).forEach((d) => found.add(d));
      else list.filter(({ w }) => w.length === 1 && wordHit(g[0] ?? '', w[0])).forEach(({ d }) => found.add(d));
    }
  };
  said((g) => g === key);
  if (found.size === 0) allWords(typed, near).forEach((d) => found.add(d));
  // "pharmcy": one wrong letter in another name of the major.
  if (found.size === 0 && key.length >= 5) said((g) => near(g, key));
  return [...found];
}

/** Values picked from the list stay as they are (with their spelling twins); typed words are looked up. */
export function resolveMajors(values: string[], synonyms: MajorSynonym[] | null | undefined, departments: string[]): { departments: string[]; unknown: string[] } {
  const known = new Set(departments);
  const out = new Set<string>();
  const unknown: string[] = [];
  for (const v of values.flatMap((x) => x.split('||')).map((x) => x.trim()).filter(Boolean)) {
    if (known.has(v)) {
      const key = normalizeMajor(v);
      departments.forEach((d) => { if (normalizeMajor(d) === key) out.add(d); });
      continue;
    }
    const hits = findMajors(v, synonyms, departments);
    // The value itself always stays in: a department missing from the list must never disappear from the results.
    if (hits.length) [v, ...hits].forEach((d) => out.add(d)); else unknown.push(v);
  }
  return { departments: [...out], unknown };
}

/** ILIKE pattern of the typed words that ignores the same spelling differences ("_" stands for any one letter). */
export const majorPattern = (term: string): string =>
  '%' + term.replace(/[^\p{L}\p{N} ]+/gu, ' ').trim().split(/\s+/)
    .map((w) => (/^ال\p{L}{2,}/u.test(w) ? w.slice(2) : w).replace(/[اأإآىيةهؤئء]/g, '_')).join('%') + '%';

const keyCache = new Map<string, string>();
/** The text without spelling differences: "الهندسه المدنيه" and "هندسة مدنية" give the same key. */
export const majorKey = (text: string): string => {
  let k = keyCache.get(text);
  if (k === undefined) { k = words(text).join(' '); keyCache.set(text, k); }
  return k;
};

/** How well a list option (its names and synonyms) fits the typed text: 1 = the same, 0 = not at all. */
export const optionScore = (names: string[], typed: string): number => {
  const s = majorKey(typed);
  if (!s) return 1;
  const q = s.split(' ');
  let best = 0;
  for (const name of names) {
    const k = majorKey(name);
    if (k === s) return 1;
    if (best < 0.8 && k.startsWith(s)) best = 0.8;
    else if (best < 0.6 && q.every((t) => k.split(' ').some((w) => w.startsWith(t) || wordHit(t, w)))) best = 0.6;
    else if (best < 0.5 && s.length > 2 && k.includes(s)) best = 0.5;
  }
  return best;
};

/** Name -> every other way people call that major, from the team's synonym list. */
export const synonymIndex = (synonyms: MajorSynonym[] | null | undefined): Map<string, string[]> => {
  const index = new Map<string, string[]>();
  for (const e of synonyms ?? []) {
    const group = [e.base_major, ...(e.synonyms ?? [])].filter(Boolean);
    for (const g of group) index.set(majorKey(g), [...(index.get(majorKey(g)) ?? []), ...group]);
  }
  return index;
};

/* ───────────────────────── One box: major, university, language, degree, city ───────────────────────── */

/**
 * How students write a university besides its own name. `also`: other spellings, shown on the university's page so that
 * Google finds the page under them too. `short`: what only the search understands.
 */
export const UNIVERSITY_SPELLINGS: Record<string, { also: string[]; short?: string[] }> = {
  'biruni-university': { also: ['بيروني', 'بروني'], short: ['biruni', 'beruni'] },
  'istanbul-aydin-university': { also: ['أيدن', 'إسطنبول آيدن', 'ايدين'], short: ['aydin', 'iau'] },
  'istanbul-gelisim-university': { also: ['غيليشيم', 'جلشيم', 'كليشم'], short: ['gelisim', 'gelishim', 'جليشيم', 'غليشيم', 'كليشيم', 'قليشيم'] },
  'bahcesehir-university': { also: ['باهتشه شهير', 'بهجة شهير', 'بهتشي شهير'], short: ['bahcesehir', 'bau', 'باهجة شهير', 'باهشه شهير', 'بهشه شهير'] },
  'istinye-university': { also: ['استينيه', 'إسطينيا', 'اسطنية'], short: ['istinye', 'isu', 'ايستينيا', 'استنيا', 'استينا'] },
  'istanbul-medipol-university': { also: ['مديبول', 'ميدبول', 'ميدي بول'], short: ['medipol', 'imu'] },
  'istanbul-atlas-university': { also: ['أطلس', 'اطلاس'], short: ['atlas'] },
  'final-international-university': { also: ['فينال', 'فاينل'], short: ['final', 'fiu', 'فاينال'] },
  altinbas: { also: ['التنباش', 'ألتينباش', 'التين باش'], short: ['altinbas', 'kemerburgaz'] },
  'antalya-bilim-university': { also: ['أنطاليا بيلم', 'انطاليا للعلوم'], short: ['antalya bilim'] },
  'ankara-bilim-university': { also: ['أنقرة بيلم', 'انقرة للعلوم'], short: ['ankara bilim'] },
  'ostim-technical-university': { also: ['اوستيم', 'أوستم'], short: ['ostim'] },
  'istanbul-commerce-university': { also: ['إسطنبول تجارت', 'اسطنبول للتجارة'], short: ['istanbul ticaret', 'istanbul commerce'] },
  'istanbul-galata-university': { also: ['جالاتا', 'غلاطة'], short: ['galata', 'غلطة', 'جلطة'] },
  'ibn-khaldun-university': { also: ['إبن خلدون'], short: ['ibn haldun', 'ibn khaldun'] },
  'atilim-university': { also: ['أتيليم', 'اتلم'], short: ['atilim'] },
  'arel-university': { also: ['أريل', 'آرال', 'اريل'], short: ['arel', 'ارل'] },
  'izmir-university-of-economics-university': { also: ['إزمير للاقتصاد', 'ازمير ايكونومي'], short: ['izmir ekonomi', 'izmir economics', 'izmir university of economics'] },
  'istanbul-okan-university': { also: ['أوكان', 'اوقان'], short: ['okan'] },
  'istanbul-bilgi-university': { also: ['بيلغي', 'بلجي'], short: ['bilgi'] },
  'istanbul-topkapi-university': { also: ['توبكابي', 'طوب كابي'], short: ['topkapi', 'توب قابي'] },
  'istanbul-sabahattin-zaim-university': { also: ['صباح الدين زعيم', 'صباح زعيم'], short: ['sabahattin zaim', 'zaim', 'izu', 'صباح الدين'] },
  'istanbul-kultur-university': { also: ['كولتر', 'كلتور', 'إسطنبول الثقافة'], short: ['kultur'] },
  'istanbul-kent-university': { also: ['إسطنبول كنت', 'اسطنبول كينت'], short: ['kent'] },
  'uskudar-university': { also: ['أوسكودار', 'اسكودار', 'أسكودار'], short: ['uskudar'] },
  'esenyurt-university': { also: ['إسنيورت', 'ايسنيورت'], short: ['esenyurt'] },
  'gulf-university': { also: ['هاليتش', 'خليج', 'هاليج'], short: ['halic', 'haliç', 'هالتش'] },
  'near-east-university': { also: ['الشرق الادنى', 'نير ايست'], short: ['near east', 'neu', 'yakin dogu'] },
  'fatih-sultan-mehmet-vakif-university': { also: ['السلطان محمد الفاتح', 'محمد الفاتح', 'الفاتح'], short: ['fatih sultan mehmet', 'fatih sultan', 'fsmvu', 'فاتح سلطان'] },
  'ozyegin-university': { also: ['أوزيجين', 'أوزيغين', 'اوزيين'], short: ['ozyegin'] },
  'isik-university': { also: ['إيشيك', 'اشك', 'ايشيك'], short: ['isik'] },
  'bahcesehir-cyprus-university': { also: ['باهتشه شهير قبرص', 'بهجة شهير قبرص'], short: ['bahcesehir cyprus', 'bahcesehir kibris', 'قبرص بهتشه شهير'] },
  'beykoz-university': { also: ['بيكوذ', 'باي كوز'], short: ['beykoz'] },
  'beykent-university': { also: ['بيكنت', 'بايكنت', 'بيكانت'], short: ['beykent', 'باي كنت'] },
  'ted-university': { also: ['تي إي دي'], short: ['ted'] },
  'gedik-university': { also: ['جيديك', 'غيديك'], short: ['gedik', 'كيديك', 'قديك'] },
  'girne-american-university': { also: ['كيرينيا الأمريكية', 'جيرني الأمريكية'], short: ['girne american', 'gau', 'american university of girne', 'الامريكية في قبرص'] },
  'hasan-kalyoncu-university': { also: ['حسن كاليونكو', 'حسن قليونجو'], short: ['hasan kalyoncu', 'kalyoncu'] },
  'dogus-university': { also: ['دوغوس', 'دوجوش'], short: ['dogus', 'دوكوش', 'دوغش'] },
  'sabanc-university': { also: ['سابانجي', 'صابانجي'], short: ['sabanci'] },
  'eastern-mediterranean': { also: ['شرق المتوسط', 'شرق البحر المتوسط'], short: ['eastern mediterranean', 'emu', 'dogu akdeniz', 'البحر المتوسط'] },
  'fenerbahce-university': { also: ['فنربخشة', 'فنربهتشه', 'فنار باهتشه'], short: ['fenerbahce', 'فناربخشه'] },
  'kadirhas-university': { also: ['قادر خاص', 'كادير هاس'], short: ['kadir has', 'قدير هاس'] },
  'cyprus-international-university': { also: ['قبرص العالمية', 'الدولية قبرص'], short: ['cyprus international', 'ciu', 'uluslararasi kibris'] },
  'cyprus-aydin-university': { also: ['أيدن قبرص', 'قبرص أيدن'], short: ['cyprus aydin', 'kibris aydin'] },
  'cyprus-university-of-health-and-social-sciences': { also: ['قبرص للعلوم الصحية', 'قبرص الصحية'], short: ['cyprus health', 'قبرص للصحة', 'kibris saglik'] },
  'koc-university': { also: ['كوج', 'كوش'], short: ['koc'] },
  'kocaeli-university-of-health-and-technology': { also: ['كوجايلي للصحة', 'كوجالي الصحية'], short: ['kocaeli saglik', 'kocaeli health'] },
  'kyrenia-university': { also: ['جامعة كيرنيا', 'جامعة جيرنه'], short: ['university of kyrenia', 'girne universitesi', 'kyrenia university'] },
  'lokman-hekim-university': { also: ['لقمان حكيم', 'لوكمان هكيم'], short: ['lokman hekim'] },
  'maltepe-university': { also: ['مالتيبي', 'مالتبة', 'مال تبه'], short: ['maltepe'] },
  'mudanya-university': { also: ['مودنيا'], short: ['mudanya'] },
  'ankara-medipol-university': { also: ['أنقرة ميديبول', 'مديبول أنقرة'], short: ['ankara medipol', 'medipol ankara'] },
  'nisantasi-university': { also: ['نيشانتاشي', 'نشانتاشي', 'نيشان طاشي'], short: ['nisantasi'] },
  'yeditepe-university': { also: ['يديتبه', 'يدي تيبي', 'يدي تبه'], short: ['yeditepe', '7 تبه'] },
  'yeni-yuzyil-university': { also: ['يني يوزيول', 'يني يوز يل'], short: ['yeni yuzyil'] },
};

export interface SearchUniversity { id: string; slug: string | null; name: string; name_en?: string | null; name_tr?: string | null; city?: string | null; country_slug?: string | null }
export interface SearchLists { universities: SearchUniversity[]; departments: string[]; synonyms: MajorSynonym[] | null | undefined }
/** What a visitor asked for, in our own words. Lists hold values exactly as they are in the database. */
export interface SearchMeaning {
  universityIds: string[]; cities: string[]; country: 'turkey' | 'north-cyprus' | null;
  languages: string[]; degrees: string[]; scholarship: boolean;
  /** The words that name the major, and our departments for them. Words without a department are a major we do not know. */
  major: string; departments: string[];
}

const GENERIC = new Set(['جامعه', 'جامعات', 'university', 'universitesi', 'universite', 'uni']);
const LINKS = new Set(['of', 'the', 'and', 've']);
const SMALL = new Set(['في', 'من', 'على', 'مع', 'او', 'و', 'ب', 'سعر', 'اسعار', 'رسوم', 'تكلفه', 'تكاليف', 'كم', 'ارخص', 'افضل', 'احسن', 'خاصه', 'لغه', 'باللغه', 'in', 'at', 'for', 'price', 'prices', 'fees', 'cost', 'best', 'cheapest', 'ucret', 'ucretleri', 'fiyat']);
const LANGUAGE_WORDS: [RegExp, string][] = [
  [/^(بال?)?(ان[جكقغ]ل[يى]?ز[يى]?ه?)$|^(english|ingilizce|ingiliz)$/, 'إنجليزي'],
  [/^(بال?)?(ترك[يى]ه?)$|^(turkish|turkce)$/, 'تركي'],
  [/^(بال)?(عربي|عربيه)$|^(arabic|arapca)$/, 'عربي'],
];
const DEGREE_WORDS: [RegExp, string[]][] = [
  [/^(بكالوريوس|بكلوريوس|بكالريوس|بكالوريس|ليسانس|اجازه|bachelor|bachelors|lisans)$/, ['بكالوريوس']],
  [/^(ماجستير|ماجيستير|ماستر|master|masters|msc|mba)$/, ['ماجستير مع أطروحة', 'ماجستير بدون أطروحة']],
  [/^(دكتوراه|دكتوراة|phd|doctorate|doktora)$/, ['دكتوراه']],
  [/^(دبلوم|دبلومه|دبلوما|معهد|associate|onlisans|diploma)$/, ['دبلوم']],
];
const GRANT = /^(ال)?(منحه|منح|منحتي|scholarship|scholarships|burs|burslu)$/;
const PLACES: [string, 'turkey' | 'north-cyprus'][] = [
  ['تركيا', 'turkey'], ['turkey', 'turkey'], ['turkiye', 'turkey'],
  ['شمالقبرص', 'north-cyprus'], ['قبرصشماليه', 'north-cyprus'], ['قبرصتركيه', 'north-cyprus'], ['قبرص', 'north-cyprus'], ['northcyprus', 'north-cyprus'], ['cyprus', 'north-cyprus'], ['kuzeykibris', 'north-cyprus'], ['kibris', 'north-cyprus'],
];
const CITY_WORDS: [RegExp, RegExp][] = [
  [/^(اسطنبول|استانبول|اصطنبول|ستانبول|istanbul)$/, /سطنبول/], [/^(انقره|انقرا|ankara)$/, /نقر/], [/^(ازمير|izmir)$/, /زمير/], [/^(انطاليا|antalya)$/, /نطاليا/],
  [/^(بورصه|bursa)$/, /بورص/], [/^(كيرينيا|كيرنيا|girne|kyrenia)$/, /كيرينيا/], [/^(نيقوسيا|لفكوشا|lefkosa|nicosia)$/, /لفكوشا|نيقوسيا/], [/^(فاماغوستا|غازيماغوسا|famagusta|gazimagusa)$/, /فاماغوستا/],
  [/^(غازيعنتاب|عنتاب|gaziantep)$/, /عنتاب/], [/^(كوجالي|كوجايلي|kocaeli)$/, /كوجالي/],
];

/** The bones of a word: without the letters that spellings of a foreign name differ in. "ميديبول" and "مديبول" are the same. */
const bones = (w: string): string => (/[\u0600-\u06FF]/.test(w)
  ? w.replace(/[اويهع]/g, '').replace(/[غقك]/g, 'ج').replace(/ص/g, 'س').replace(/ط/g, 'ت').replace(/ض/g, 'د').replace(/(.)\1+/g, '$1')
  : w.replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1'));

const spellingCache = new WeakMap<SearchUniversity[], { exact: Map<string, string>; bones: Map<string, string | null> }>();
const universityIndex = (list: SearchUniversity[]) => {
  let index = spellingCache.get(list);
  if (index) return index;
  index = { exact: new Map(), bones: new Map() };
  const bare = (s: string) => words(s).filter((w) => !GENERIC.has(w) && !LINKS.has(w));
  const add = (key: string, id: string) => { if (key.length > 1 && !index!.exact.has(key)) index!.exact.set(key, id); };
  for (const u of list) {
    const s = UNIVERSITY_SPELLINGS[u.slug || ''];
    for (const n of [u.name, u.name_en, u.name_tr, ...(s?.also ?? []), ...(s?.short ?? [])]) if (n) add(bare(n).join(''), u.id);
  }
  // "اسطنبول ميديبول" is called "ميديبول"; what is left must not be an ordinary word ("تجارية").
  for (const u of list) for (const n of [u.name, u.name_en, u.name_tr]) {
    const w = bare(n || '');
    if (w.length === 2 && /^(اسطنبول|istanbul)$/.test(w[0]) && !/^(تجاريه|commerce|ticaret|kent)$/.test(w[1])) add(w[1], u.id);
  }
  for (const [key, id] of index.exact) {
    const b = bones(key);
    if (b.length >= 4) index.bones.set(b, index.bones.has(b) && index.bones.get(b) !== id ? null : id);
  }
  spellingCache.set(list, index);
  return index;
};

/** One typed word. `cut`: "or", "and", a comma or a slash stands before it; `sep` is how that was written. */
interface BoxWord { typed: string; raw: string; w: string; cut: boolean; sep: string }
function splitBox(text: string, departments: string[]): BoxWord[] {
  const known = vocabulary(departments);
  const plain = (text || '').replace(/[\u064B-\u0655\u0670\u0640]/g, '');
  // What stands in brackets is a remark: "طب أسنان (تقويم)".
  const main = plain.replace(/\([^)]*\)/g, ' ').trim() || plain;
  const out: BoxWord[] = [];
  let sep = '';
  for (const raw of main.replace(/[\/|,،;+&_]/g, ' | ').split(/[^\p{L}\p{N}%|]+/u).filter(Boolean)) {
    if (/^(\||او|أو|و|or|and|ve|veya)$/i.test(raw)) { sep = raw === '|' ? ' / ' : ` ${raw} `; continue; }
    // "والهندسة", "وطب": "and" written into the word.
    const joined = /^و(?=ال\p{L}{3,})/u.test(raw) || (/^و\p{L}{2,}/u.test(raw) && !known.has(words(raw).join('')) && known.has(words(raw.slice(1)).join('')));
    const typed = joined ? raw.slice(1) : raw, w = words(typed).join('');
    if (!w) continue;
    out.push({ typed, raw, w, cut: out.length > 0 && (joined || !!sep), sep: sep || ' ' });
    sep = '';
  }
  return out;
}
const boxText = (list: BoxWord[]): string => list.map((x, i) => (i ? x.sep : '') + x.raw).join('');
/** "طب أسنان أو صيدلة" is two majors, "العلوم السياسية والعلاقات الدولية" is one. */
function findIn(list: BoxWord[], synonyms: MajorSynonym[] | null | undefined, departments: string[], forgive = false): string[] {
  const look = (x: BoxWord[]) => {
    const said = x.filter((v) => !FILLER.has(v.w) && !SMALL.has(v.w)).map((v) => v.typed).join(' ');
    return said ? findDepartments(said, synonyms, departments) : [];
  };
  const whole = look(list);
  if (whole.length || list.length < 2) return whole;
  if (list.some((x, i) => i && x.cut)) {
    const parts: BoxWord[][] = [];
    list.forEach((x, i) => { if (!i || x.cut) parts.push([x]); else parts[parts.length - 1].push(x); });
    const each = [...new Set(parts.flatMap(look))];
    if (each.length) return each;
  }
  if (!forgive) return [];
  // One word nobody knows must not hide the major: "طب أسنان ترك".
  const good = list.filter((x) => look([x]).length > 0);
  return good.length && good.length < list.length ? look(good) : [];
}
/** Our departments for one or more majors in a visitor's words. */
export const findMajors = (text: string, synonyms: MajorSynonym[] | null | undefined, departments: string[]): string[] => findIn(splitBox(text, departments), synonyms, departments, true);

/** Reads one box of text: "اسنان تركي البيروني" -> dentistry, Turkish, Biruni. */
export function readSearch(text: string, lists: SearchLists): SearchMeaning {
  const out: SearchMeaning = { universityIds: [], cities: [], country: null, languages: [], degrees: [], scholarship: false, major: '', departments: [] };
  let rest = splitBox(text, lists.departments);
  if (!rest.length) return out;
  const find = (list: BoxWord[], forgive = false) => findIn(list, lists.synonyms, lists.departments, forgive);
  const { exact, bones: loose } = universityIndex(lists.universities);

  // Degree and scholarship words are never part of a major's name.
  rest = rest.filter(({ w }) => {
    const d = DEGREE_WORDS.find(([r]) => r.test(w));
    if (d) { out.degrees.push(...d[1]); return false; }
    if (GRANT.test(w)) { out.scholarship = true; return false; }
    return true;
  });
  // The whole text is a major already: "ترجمة انجليزي", "bilgi güvenliği".
  const isMajor = (list: BoxWord[]) => list.length > 0 && find(list).length > 0;
  const uniSaid = rest.some((x) => GENERIC.has(x.w));
  if (!uniSaid && isMajor(rest) && !(rest.length === 1 && exact.has(rest[0].w))) {
    out.departments = find(rest);
    out.major = boxText(rest);
    return out;
  }
  rest = rest.filter(({ w }) => {
    const l = LANGUAGE_WORDS.find(([r]) => r.test(w));
    if (l && !out.languages.includes(l[1])) out.languages.push(l[1]);
    return !l;
  });

  /** Takes the words that are a university (or a place) out of the text; the longest name first. */
  const take = (look: (key: string, span: BoxWord[]) => boolean, longest: number) => {
    for (let n = Math.min(longest, rest.length); n > 0; n--) for (let i = 0; i + n <= rest.length; i++) {
      const span = rest.slice(i, i + n);
      if (!look(span.map((x) => x.w).join(''), span)) continue;
      rest = [...rest.slice(0, i), ...rest.slice(i + n)];
      i--;
    }
  };
  const named = (id: string | null | undefined) => { if (!id) return false; if (!out.universityIds.includes(id)) out.universityIds.push(id); return true; };
  const city = (w: string) => CITY_WORDS.find(([r]) => r.test(w));
  rest = rest.filter((x) => !GENERIC.has(x.w) && !LINKS.has(x.w));
  // "كيرينيا" alone is the town; "جامعة كيرينيا" is the university.
  take((key, span) => (uniSaid || !(span.length === 1 && city(key))) && named(exact.get(key)), 5);
  take((key) => { const p = PLACES.find(([k]) => k === key); if (p) out.country = p[1]; return !!p; }, 2);
  take((key) => {
    const c = city(key);
    if (!c) return false;
    for (const u of lists.universities) if (u.city && c[1].test(u.city) && !out.cities.includes(u.city)) out.cities.push(u.city);
    return true;
  }, 2);

  out.departments = find(rest);
  if (!out.departments.length && rest.length) {
    // A name written another way: the same bones, or one wrong letter.
    const before = rest;
    take((key) => key.length >= 4 && (named(loose.get(bones(key))) || [...exact].some(([k, id]) => k.length >= 5 && near(key, k) && named(id))), 3);
    out.departments = find(rest, true);
    if (!out.departments.length && rest.some((x) => !SMALL.has(x.w) && !FILLER.has(x.w)) && !out.universityIds.length) rest = before;
  }
  out.major = boxText(rest.filter((x) => !SMALL.has(x.w) && !FILLER.has(x.w)));
  return out;
}

const pairs = (s: string) => { const x = ` ${s} `, set = new Set<string>(); for (let i = 0; i < x.length - 1; i++) set.add(x.slice(i, i + 2)); return set; };
/** All the names of a wanted major in the seven languages, for the name typed in one of them; else the word itself. */
export const namesOfMajor = (typed: string): string[] => {
  const k = bareKey(typed), g = NAMED.find((s) => [s.base_major, ...(s.synonyms ?? [])].some((n) => bareKey(n) === k));
  return g ? [g.base_major, ...(g.synonyms ?? [])] : [typed];
};

/** The departments whose names look most like the typed words; for "did you mean". `departments` come in order of size. */
export function closestDepartments(typed: string, departments: string[], n = 4): string[] {
  const q = pairs(majorKey(typed));
  if (q.size < 3) return [];
  const seen = new Set<string>();
  return departments.map((d, i) => {
    const k = majorKey(d.replace(/\([^)]*\)/g, ' ')), p = pairs(k);
    let same = 0;
    q.forEach((x) => { if (p.has(x)) same++; });
    return { d, k, i, s: (2 * same) / (q.size + p.size) };
  }).filter((x) => x.s >= 0.45).sort((a, b) => b.s - a.s || a.i - b.i).filter((x) => !seen.has(x.k) && !!seen.add(x.k)).slice(0, n).map((x) => x.d);
}

export interface Suggestion { kind: 'major' | 'university'; label: string; value: string }
/** The names the box offers in the reader's language. */
export const popularMajors = (language: string): string[] => WANTED.map((m) => m[language === 'ar' ? 0 : language === 'tr' ? 2 : 1]);

/** What the box offers while typing: majors first (the most wanted on top), then universities. */
export function suggestions(typed: string, lists: SearchLists, name: (u: SearchUniversity) => string = (u) => u.name, n = 7, language = 'ar'): Suggestion[] {
  const s = majorKey(typed);
  if (s.length < 2) return [];
  const seen = new Set<string>();
  const index = lists.synonyms ? synonymIndexOf(lists.synonyms) : new Map<string, string[]>();
  const spoken = synonymIndexOf(SPOKEN);
  // Our department names are Arabic: other readers are offered the wanted majors in their language.
  const wanted = language === 'ar' ? WANTED.filter((m) => lists.departments.includes(m[0])) : WANTED;
  const places = new Map(wanted.map((m, i) => [m[0], i]));
  const names = [...wanted.map((m) => m[0]), ...(language === 'ar' ? lists.departments.filter((d) => !places.has(d)) : [])];
  const label = (d: string) => WANTED[places.get(d) ?? -1]?.[language === 'tr' ? 2 : 1] ?? d;
  const majors = names
    .map((d, i) => ({ d, i, s: optionScore([d, ...(places.has(d) ? WANTED.find((m) => m[0] === d)! : []), ...(index.get(majorKey(d)) ?? []), ...(spoken.get(majorKey(d)) ?? [])], typed) }))
    .filter((x) => x.s >= 0.6 && !/\(/.test(x.d)).sort((a, b) => (places.get(a.d) ?? 999) - (places.get(b.d) ?? 999) || b.s - a.s || a.d.length - b.d.length || a.i - b.i)
    .filter((x) => { const k = majorKey(x.d); return !seen.has(k) && !!seen.add(k); })
    .slice(0, n).map((x): Suggestion => ({ kind: 'major', label: language === 'ar' ? x.d : label(x.d), value: x.d }));
  const joined = s.replace(/ /g, '');
  const { exact } = universityIndex(lists.universities);
  const ids = new Set([...exact].filter(([k]) => k.startsWith(joined)).map(([, id]) => id));
  const unis = lists.universities.filter((u) => ids.has(u.id)).slice(0, 3).map((u): Suggestion => ({ kind: 'university', label: name(u), value: u.id }));
  return [...majors.slice(0, n - unis.length), ...unis];
}
const indexCache = new WeakMap<object, Map<string, string[]>>();
const synonymIndexOf = (s: MajorSynonym[]) => { let i = indexCache.get(s); if (!i) indexCache.set(s, (i = synonymIndex(s))); return i; };

/** Every other name of a major: what students say, English and Turkish, and the team's list. */
export const otherNames = (major: string, synonyms: MajorSynonym[] | null | undefined): string[] => {
  const k = majorKey(major);
  return [...(synonymIndexOf(SPOKEN).get(k) ?? []), ...(synonymIndexOf(NAMED).get(k) ?? []), ...(synonyms ? synonymIndexOf(synonyms).get(k) ?? [] : [])];
};

export interface RankRow { id: string; degree: string | null; priority?: string | number | null; grant: boolean; price: number | null }
const DEGREE_ORDER = ['بكالوريوس', 'دبلوم', 'ماجستير مع أطروحة', 'ماجستير بدون أطروحة', 'دكتوراه'];
/** The order of the results: bachelor first, then the core universities in the owner's order, then programmes with a
 *  scholarship, then the lower price. */
export const rankPrograms = <T extends RankRow>(rows: T[]): T[] => {
  const deg = (x: T) => { const i = DEGREE_ORDER.indexOf(x.degree || ''); return i < 0 ? 9 : i; };
  const pri = (x: T) => (x.priority ? Number(x.priority) || 99 : 99);
  const price = (x: T) => (x.price && x.price > 0 ? x.price : Infinity);
  return [...rows].sort((a, b) => deg(a) - deg(b) || pri(a) - pri(b) || Number(b.grant) - Number(a.grant) || (price(a) === price(b) ? 0 : price(a) - price(b)) || (a.id < b.id ? -1 : 1));
};

/* ───────────────────────── Searching a list that is already on the screen ───────────────────────── */
const textWords = (texts: (string | null | undefined)[]) => texts.flatMap((t) => words(t || ''));
const typedWords = (typed: string) => words(typed).filter((w) => !FILLER.has(w) && !SMALL.has(w) && !GENERIC.has(w) && !LINKS.has(w));
const hits = (t: string, list: string[]) => list.some((w) => w.startsWith(t) || wordHit(t, w));
/** Every typed word is in one of the texts; spelling differences do not count. */
export const textFits = (texts: (string | null | undefined)[], typed: string): boolean => {
  const list = textWords(texts);
  return typedWords(typed).every((t) => hits(t, list));
};
/** All the ways a university is written. */
export const universityNames = (u: { slug?: string | null; name?: string | null; name_en?: string | null; name_tr?: string | null } | null | undefined): string[] => {
  const s = UNIVERSITY_SPELLINGS[u?.slug || ''];
  return [u?.name, u?.name_en, u?.name_tr, ...(s?.also ?? []), ...(s?.short ?? [])].filter(Boolean) as string[];
};
/** "ميدي بول" and "ميديبول" are one name, so the names are compared without spaces too. */
export const universityFits = (u: { slug?: string | null; name?: string | null; name_en?: string | null; name_tr?: string | null; city?: string | null }, typed: string): boolean => {
  const joined = typedWords(typed).join('');
  return !joined || textFits([...universityNames(u), u.city], typed) || universityNames(u).some((n) => words(n).filter((w) => !GENERIC.has(w)).join('').includes(joined));
};
/** Rows whose texts fit. A row "for all programmes" also fits a major that no row names ("تمريض"). */
export function filterRows<T>(rows: T[], typed: string, texts: (row: T) => (string | null | undefined)[], forAll: (row: T) => boolean): T[] {
  const q = typedWords(typed);
  if (!q.length) return rows;
  const lists = rows.map((r) => textWords(texts(r)));
  const unknown = new Set(q.filter((t) => !lists.some((l) => hits(t, l))));
  return rows.filter((r, i) => q.every((t) => hits(t, lists[i]) || (unknown.has(t) && forAll(r))));
}

/** What a scholarship is, for the search: facts, never its written title. */
export interface ScholarshipFacts { universityId?: string | null; language?: string | null; degree?: string | null; country?: string | null; city?: string | null;
  /** Departments of the programmes it covers (scholarships.departments, kept by the database). */ departments?: string[] | null; texts: (string | null | undefined)[] }
const TEACHES: [string, RegExp][] = [['إنجليزي', /[إا]نجليزي|english/i], ['تركي', /ترك|turk|türk/i], ['عربي', /عرب|arab/i]];
/**
 * The scholarships a typed text asks for. A major is looked up in the programmes each scholarship covers. The titles used to be
 * searched: they differ from language to language, so "إدارة الأعمال" gave one Aydın scholarship and "Business" another.
 */
export function findScholarships<T>(rows: T[], typed: string, lists: SearchLists, facts: (row: T) => ScholarshipFacts): T[] {
  if (!typed.trim()) return rows;
  const m = readSearch(typed, lists), majors = new Set(m.departments);
  const understood = majors.size || m.universityIds.length || m.cities.length || m.country || m.languages.length || m.degrees.length || m.scholarship;
  // Nothing we know: the words themselves, as the reader sees them.
  if (!understood || (m.major && !majors.size)) return rows.filter((r) => textFits(facts(r).texts, typed));
  const places = new Map(lists.universities.map((u) => [u.id, u]));
  return rows.filter((r) => {
    const f = facts(r), u = places.get(f.universityId || '');
    if (m.universityIds.length && !m.universityIds.includes(f.universityId || '')) return false;
    if (m.cities.length && !m.cities.includes(u?.city || f.city || '')) return false;
    if (m.country && u?.country_slug !== m.country) return false;
    if (m.degrees.length && f.degree && !m.degrees.includes(f.degree)) return false;
    if (m.languages.length && f.language && !m.languages.some((l) => (TEACHES.find(([k]) => k === l)?.[1] ?? new RegExp(l)).test(f.language!))) return false;
    return !majors.size || !!f.departments?.some((d) => majors.has(d));
  });
}

// The team's list of names (ai_major_synonyms) also holds universities, degrees and words such as "أرخص". None of them is a
// major; taken for one, "البيروني" or "أرخص" became the name of a programme that does not exist.
const NOT_A_MAJOR = /^\s*(?:ال)?(?:جامع[ةه]|[أا]رخص|[أا]فضل|[أا]حسن|خصوم|خصم|منح|بدون|قبرص|شمال قبرص|تركيا|ماليزيا|بكالوريوس|ماجستير|دكتوراه|دبلوم|سنة لغة|سنة تحضيري|تحضيري)/;
export const isMajorName = (x: { base_major?: string | null } | null | undefined): boolean => !!x?.base_major && !NOT_A_MAJOR.test(x.base_major);
