// The one offer document: programmes and scholarships on A4, for the website, the inbox, the agent portal and the app.
//
// This file makes the pages as HTML of fixed size, so every place prints the same thing. The app prints it with
// expo-print; the site turns each page into a page of a PDF (src/utils/offerPdf.ts). No imports, so it can be copied
// to the app as it is. A price is shown only when the system has it, in its own currency, with what it covers.

export type OfferLang = "ar" | "en" | "tr" | "ru" | "fa" | "tk" | "uz";

export interface OfferItem {
  /** The programme or the scholarship, in the reader's language. */
  name: string;
  university: string;
  city?: string | null;
  degree?: string | null;
  language?: string | null;
  years?: number | null;
  /** Data address of the university's logo; without one its first letter is drawn. */
  logo?: string | null;
  link?: string | null;
  /** universities.internal_priority: 1 to 8 are the core universities. */
  priority?: number | string | null;
  /** A master's or a PhD: the listed price is for the whole programme. */
  whole?: boolean;
  currency?: string | null;
  price?: number | null;
  discounted?: number | null;
  cash?: number | null;
  prepFee?: number | null;
  deposit?: number | null;
  deadline?: string | null;
  scholarship?: { price: number; original?: number | null; currency?: string | null; annualFee?: number | null; allInclusive?: boolean } | null;
}

export interface OfferSheet {
  lang: OfferLang;
  items: OfferItem[];
  student?: string | null;
  /** The major or another word that names the offer, for the title and the file name. */
  subject?: string | null;
  kind?: "programs" | "scholarships";
  brand: { name: string; logo?: string | null; phone?: string | null; email?: string | null; site?: string | null; address?: string | null };
  /** Picture of the QR code, and what it opens. */
  qr?: string | null;
  qrOpens?: "offer" | "whatsapp";
  reference?: string | null;
  now?: Date;
}

type Words = Record<"title" | "grants" | "to" | "date" | "valid" | "ref" | "allYears" | "instead" | "year" | "yearNo" | "whole" | "cash" | "cashWhole" | "yearly" | "all" | "prep" | "first" | "total" | "deadline" | "lowest" | "count" | "scan" | "scanWa" | "note" | "page" | "years1" | "years2" | "years" | "file", string>;
const W: Record<OfferLang, Words> = {
  ar: { title: "عرضك الدراسي", grants: "المنح المتاحة", to: "إلى", date: "الأسعار يوم", valid: "العرض سارٍ حتى", ref: "رقم العرض", allYears: "بالمنحة لكل سنوات الدراسة", instead: "بدل", year: "في السنة", yearNo: "بدون منحة في السنة", whole: "للبرنامج كله", cash: "نقدًا في السنة", cashWhole: "نقدًا للبرنامج كله", yearly: "رسوم سنوية مع المنحة", all: "شاملة كل الرسوم", prep: "سنة اللغة إن احتجتها", first: "الدفعة الأولى", total: "الإجمالي حتى التخرج", deadline: "آخر موعد", lowest: "أقل سعر", count: "البرامج: {p} · الجامعات: {u}", scan: "امسح الكود لترى العرض بأسعاره المحدّثة", scanWa: "امسح الكود للتواصل على واتساب", note: "سعر المنحة مبلغ واحد لكل سنوات الدراسة، حسب المقاعد المتاحة. نؤكد لك السعر قبل أي دفع.", page: "صفحة {x} من {y}", years1: "سنة واحدة", years2: "سنتان", years: "{n} سنوات", file: "عرض" },
  en: { title: "Your study offer", grants: "Scholarships open now", to: "For", date: "Prices on", valid: "Offer valid until", ref: "Offer no.", allYears: "With scholarship, all study years", instead: "instead of", year: "per year", yearNo: "Per year without scholarship", whole: "Whole programme", cash: "Per year in cash", cashWhole: "Whole programme in cash", yearly: "Yearly fees with scholarship", all: "All fees included", prep: "Language year if you need it", first: "First payment", total: "Total until graduation", deadline: "Deadline", lowest: "Lowest price", count: "Programmes: {p} · Universities: {u}", scan: "Scan to see this offer with today's prices", scanWa: "Scan to contact us on WhatsApp", note: "A scholarship price is one amount for all study years, while seats last. We confirm the price before any payment.", page: "Page {x} of {y}", years1: "1 year", years2: "2 years", years: "{n} years", file: "Offer" },
  tr: { title: "Eğitim teklifiniz", grants: "Açık burslar", to: "Kime", date: "Fiyat tarihi", valid: "Teklif geçerlilik tarihi", ref: "Teklif no", allYears: "Bursla tüm eğitim yılları", instead: "yerine", year: "yıllık", yearNo: "Burssuz yıllık", whole: "Programın tamamı", cash: "Peşin yıllık", cashWhole: "Peşin, programın tamamı", yearly: "Bursla yıllık harç", all: "Tüm ücretler dahil", prep: "Gerekirse hazırlık yılı", first: "İlk ödeme", total: "Mezuniyete kadar toplam", deadline: "Son tarih", lowest: "En düşük fiyat", count: "Program: {p} · Üniversite: {u}", scan: "Güncel fiyatlarla görmek için kodu okutun", scanWa: "WhatsApp için kodu okutun", note: "Burs fiyatı tüm eğitim yılları için tek tutardır, kontenjan sınırlıdır. Ödemeden önce fiyatı teyit ederiz.", page: "Sayfa {x} / {y}", years1: "1 yıl", years2: "2 yıl", years: "{n} yıl", file: "Teklif" },
  ru: { title: "Ваше предложение", grants: "Открытые стипендии", to: "Для", date: "Цены на", valid: "Действует до", ref: "Номер", allYears: "Со стипендией за все годы", instead: "вместо", year: "в год", yearNo: "В год без стипендии", whole: "Вся программа", cash: "Наличными в год", cashWhole: "Наличными за всю программу", yearly: "Ежегодный сбор со стипендией", all: "Все сборы включены", prep: "Языковой год при необходимости", first: "Первый платёж", total: "Всего до выпуска", deadline: "Срок", lowest: "Самая низкая цена", count: "Программы: {p} · Университеты: {u}", scan: "Отсканируйте, чтобы увидеть актуальные цены", scanWa: "Отсканируйте для связи в WhatsApp", note: "Цена со стипендией — одна сумма за все годы обучения, пока есть места. Мы подтверждаем цену до оплаты.", page: "Стр. {x} из {y}", years1: "1 год", years2: "2 года", years: "{n} лет", file: "Offer" },
  fa: { title: "پیشنهاد تحصیلی شما", grants: "بورسیه‌های موجود", to: "برای", date: "قیمت‌ها در", valid: "اعتبار تا", ref: "شماره", allYears: "با بورسیه برای همه سال‌ها", instead: "به جای", year: "در سال", yearNo: "سالانه بدون بورسیه", whole: "کل دوره", cash: "نقدی در سال", cashWhole: "نقدی برای کل دوره", yearly: "هزینه سالانه با بورسیه", all: "شامل همه هزینه‌ها", prep: "سال زبان در صورت نیاز", first: "پرداخت اول", total: "مجموع تا فارغ‌التحصیلی", deadline: "مهلت", lowest: "کمترین قیمت", count: "برنامه‌ها: {p} · دانشگاه‌ها: {u}", scan: "برای دیدن قیمت‌های به‌روز اسکن کنید", scanWa: "برای واتس‌اپ اسکن کنید", note: "قیمت بورسیه یک مبلغ برای همه سال‌های تحصیل است و به ظرفیت بستگی دارد. قیمت را پیش از پرداخت تأیید می‌کنیم.", page: "صفحه {x} از {y}", years1: "۱ سال", years2: "۲ سال", years: "{n} سال", file: "Offer" },
  tk: { title: "Okuw teklibiňiz", grants: "Açyk stipendiýalar", to: "Kime", date: "Bahalar", valid: "Teklip möhleti", ref: "Belgi", allYears: "Stipendiýa bilen ähli ýyllar", instead: "ýerine", year: "ýylda", yearNo: "Stipendiýasyz ýylda", whole: "Tutuş programma", cash: "Nagt ýylda", cashWhole: "Nagt, tutuş programma", yearly: "Stipendiýa bilen ýyllyk töleg", all: "Ähli tölegler girýär", prep: "Gerek bolsa dil ýyly", first: "Ilkinji töleg", total: "Gutarýança jemi", deadline: "Soňky möhlet", lowest: "Iň pes baha", count: "Programma: {p} · Uniwersitet: {u}", scan: "Täze bahalar üçin kody okadyň", scanWa: "WhatsApp üçin kody okadyň", note: "Stipendiýa bahasy ähli okuw ýyllary üçin bir tölegdir. Tölegden öň bahany tassyklaýarys.", page: "Sahypa {x} / {y}", years1: "1 ýyl", years2: "2 ýyl", years: "{n} ýyl", file: "Offer" },
  uz: { title: "O‘qish taklifingiz", grants: "Ochiq grantlar", to: "Kimga", date: "Narxlar sanasi", valid: "Taklif muddati", ref: "Raqam", allYears: "Grant bilan barcha yillar", instead: "o‘rniga", year: "yiliga", yearNo: "Grantsiz yiliga", whole: "Butun dastur", cash: "Naqd yiliga", cashWhole: "Naqd, butun dastur", yearly: "Grant bilan yillik to‘lov", all: "Barcha to‘lovlar kiritilgan", prep: "Kerak bo‘lsa til yili", first: "Birinchi to‘lov", total: "Bitirguncha jami", deadline: "Oxirgi muddat", lowest: "Eng past narx", count: "Dastur: {p} · Universitet: {u}", scan: "Yangi narxlar uchun kodni skanerlang", scanWa: "WhatsApp uchun kodni skanerlang", note: "Grant narxi barcha o‘qish yillari uchun bitta summa. To‘lovdan oldin narxni tasdiqlaymiz.", page: "{x} / {y} sahifa", years1: "1 yil", years2: "2 yil", years: "{n} yil", file: "Offer" },
};

const CAPTION: Record<OfferLang, string[]> = {
  ar: ["دي الجامعات والأسعار المتاحة{s}. شوفها على راحتك، وقولي أنسب واحدة ليك ونكمل عليها", "جمعت لك الخيارات المتاحة{s} في ملف واحد: كل جامعة ورسومها. أي جامعة أقرب لك؟", "هنا الجامعات المتاحة{s} ورسوم كل واحدة. لو محتار بين اتنين نقارنهم سوا", "الملف فيه الخيارات المتاحة{s} والرسوم السنوية لكل جامعة. اختار اللي يناسبك ونبدأ فيها"],
  en: ["Here are the universities and prices{s}. Take your time, and tell me which one suits you best"],
  tr: ["Üniversiteler ve ücretler burada{s}. İnceleyin, size en uygun olanı yazın"],
  ru: ["Здесь университеты и цены{s}. Посмотрите и напишите, какой вариант вам ближе"],
  fa: ["دانشگاه‌ها و هزینه‌ها{s} اینجاست. ببینید و بگویید کدام برایتان مناسب‌تر است"],
  tk: ["Uniwersitetler we bahalar{s} şu ýerde. Göz aýlaň we özüňize laýygyny ýazyň"],
  uz: ["Universitetlar va narxlar{s} shu yerda. Ko‘rib chiqing va sizga qulayini yozing"],
};
const ABOUT: Record<OfferLang, string> = { ar: " لتخصص {x}", en: " for {x}", tr: " ({x})", ru: " ({x})", fa: " برای {x}", tk: " ({x})", uz: " ({x})" };
/** What is written with the file: one person to another. No name, because a contact's name is often a number or a row of pictures. */
export function offerCaption(lang: OfferLang, subject?: string | null, turn = Date.now()): string {
  const list = CAPTION[lang] ?? CAPTION.ar, x = (subject || "").trim();
  return list[Math.abs(Math.floor(turn)) % list.length].replace("{s}", x ? ABOUT[lang].replace("{x}", x) : "");
}
/** The contact's name when it is one: not a number and not only pictures. */
export const realName = (name?: string | null): string => {
  const n = (name || "").replace(/[^\p{L}\p{M}\p{Zs}'.-]/gu, " ").replace(/\s+/g, " ").trim();
  return !/\d{5,}/.test(name || "") && (n.match(/\p{L}/gu) || []).length >= 2 ? n : "";
};

/** The words of one language, for the server's own drawing of the document (offer-picture.ts). */
export const offerWords = (lang: OfferLang): Words => W[lang];

const SIGN: Record<string, string> = { USD: "$", EUR: "€", TRY: "₺", GBP: "£", MYR: "RM " };
const num = (v: unknown): number => { const n = Number(v); return isFinite(n) && n > 0 ? n : 0; };
const money = (v: number, c?: string | null) => `${SIGN[(c || "USD").toUpperCase()] ?? `${c} `}${Math.round(v).toLocaleString("en-US")}`;
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const rtl = (l: OfferLang) => l === "ar" || l === "fa";
const day = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
/** Days an offer stands: a month. The prices are confirmed before any payment in any case. */
export const OFFER_DAYS = 30;

export interface OfferCard { main: { label: string; value: string; instead?: string; note?: string; grant: boolean }; cells: Array<{ label: string; value: string }> }

/** What one card says about money. */
export function offerCard(x: OfferItem, lang: OfferLang): OfferCard {
  const w = W[lang], m = (v: number, c = x.currency) => money(v, c), cells: OfferCard["cells"] = [];
  const price = num(x.price), low = num(x.discounted), cash = num(x.cash), s = x.scholarship && num(x.scholarship.price) ? x.scholarship : null;
  const listed = low && (!price || low < price) ? low : price;
  const years = num(x.years) && Number.isInteger(Number(x.years)) ? Number(x.years) : 0;
  let main: OfferCard["main"];
  if (s) {
    const fee = num(s.annualFee), c = s.currency || x.currency;
    main = { label: w.allYears, value: m(s.price, c), instead: num(s.original) > s.price ? `${w.instead} ${m(num(s.original), c)}` : undefined, note: s.allInclusive ? w.all : undefined, grant: true };
    if (fee) cells.push({ label: w.yearly, value: m(fee, c) });
    if (fee && years) cells.push({ label: w.total, value: m(s.price + fee * years, c) });
    if (listed) cells.push({ label: x.whole ? w.whole : w.yearNo, value: m(listed) });
    if (cash && cash !== listed) cells.push({ label: x.whole ? w.cashWhole : w.cash, value: m(cash) });
  } else {
    const best = Math.min(...[listed, cash].filter(Boolean));
    const isCash = !!cash && best === cash && cash !== listed;
    main = { label: isCash ? (x.whole ? w.cashWhole : w.cash) : x.whole ? w.whole : w.year, value: isFinite(best) ? m(best) : "—", instead: price > best ? `${w.instead} ${m(price)}` : undefined, grant: false };
    if (isCash && listed && listed !== price) cells.push({ label: x.whole ? w.whole : w.year, value: m(listed) });
  }
  if (num(x.prepFee)) cells.push({ label: w.prep, value: m(num(x.prepFee)) });
  if (num(x.deposit)) cells.push({ label: w.first, value: m(num(x.deposit)) });
  if (x.deadline) cells.push({ label: w.deadline, value: String(x.deadline).slice(0, 10).split("-").reverse().join("/") });
  return { main, cells: cells.slice(0, 6) };
}

const least = (x: OfferItem) => {
  const eur = (c?: string | null) => ((c || "USD").toUpperCase() === "EUR" ? 1.15 : 1);
  const s = x.scholarship && num(x.scholarship.price) ? num(x.scholarship.price) * eur(x.scholarship.currency || x.currency) : 0;
  return s || Math.min(...[x.price, x.discounted, x.cash].map(num).filter(Boolean), Infinity) * (x.whole ? 1 : num(x.years) || 4) * eur(x.currency);
};
/** Bachelor before master's, then the core universities first in the owner's order, then what has a scholarship, then the price. */
export const orderOffer = (items: OfferItem[]): OfferItem[] => {
  const p = (x: OfferItem) => num(x.priority) || 99;
  return [...items].sort((a, b) => Number(!!a.whole) - Number(!!b.whole) || p(a) - p(b) || Number(!!b.scholarship) - Number(!!a.scholarship) || least(a) - least(b));
};

/** "عرض طب الأسنان - أحمد.pdf" */
export function offerFileName(o: Pick<OfferSheet, "lang" | "subject" | "student" | "kind">): string {
  const w = W[o.lang], clean = (s?: string | null) => (s || "").replace(/[^\p{L}\p{N} _.-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 50);
  const student = realName(o.student), head = o.kind === "scholarships" ? w.grants : [w.file, clean(o.subject) || "StudyLim"].join(" ");
  return `${[head, clean(student)].filter(Boolean).join(" - ")}.pdf`;
}

export const OFFER_PAGE = { width: 794, height: 1123 };
const FIRST = 5, NEXT = 6;

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
.of-page{position:relative;width:794px;height:1123px;overflow:hidden;background:#fff;color:#0F2A33;font-family:Cairo,'Noto Sans Arabic','Segoe UI',Tahoma,sans-serif;font-size:14px;line-height:1.5;page-break-after:always;break-after:page}
.of-page:last-child{page-break-after:auto;break-after:auto}
.of-head{height:196px;padding:26px 40px 0;border-top:10px solid #006E7B;display:flex;justify-content:space-between}
.of-logo{height:44px;width:210px;background-repeat:no-repeat;background-size:contain;background-position:var(--side) center}
.of-brand{font-size:26px;font-weight:700;color:#006E7B;line-height:44px}
.of-title{font-size:26px;font-weight:700;margin-top:6px;line-height:1.35;max-height:36px;overflow:hidden}
.of-meta{color:#48606A;margin-top:2px;font-size:13px;line-height:1.5;white-space:nowrap}.of-meta b{color:#0F2A33}
.of-qr{width:150px;text-align:center;font-size:11.5px;line-height:1.35;color:#48606A}.of-qr img{width:104px;height:104px;display:block;margin:0 auto 4px}
.of-small{height:44px;padding:0 40px;border-top:10px solid #006E7B;display:flex;justify-content:space-between;align-items:center;color:#48606A;font-size:12.5px}
.of-list{padding:0 40px}
.of-card{height:154px;margin-bottom:12px;border:1px solid #D5E0E3;border-radius:12px;overflow:hidden;background:#fff}
.of-card.of-flat{height:96px}
.of-top{display:flex;height:94px}
.of-uni{width:76px;padding:16px 0 0;text-align:center}
.of-uni i{display:block;width:52px;height:52px;margin:0 auto;border-radius:10px;background-color:#EAF5F6;background-size:contain;background-repeat:no-repeat;background-position:center;font-style:normal;font-weight:700;font-size:22px;line-height:52px;color:#006E7B}
.of-what{flex:1;min-width:0;padding:12px 0}
.of-name{font-size:17px;font-weight:700;line-height:1.35;max-height:46px;overflow:hidden}.of-name.of-long{font-size:14.5px}
.of-where{color:#48606A;font-size:13px;height:20px;overflow:hidden}
.of-main{width:212px;padding:10px 14px;text-align:center;background:#EAF5F6}
.of-main.of-grant{background:#FFF1BD}
.of-main small{display:block;font-size:12px;line-height:1.35}.of-main strong{display:block;font-size:25px;line-height:1.35;font-weight:700}.of-main em{display:block;font-style:normal;font-size:12px;color:#48606A;line-height:1.35}
.of-cells{display:flex;height:58px;border-top:1px solid #D5E0E3}
.of-cells div{flex:1;padding:7px 8px 0;text-align:center;border-inline-start:1px solid #E6EEF0}.of-cells div:first-child{border:0}
.of-cells small{display:block;font-size:11px;color:#48606A;line-height:1.4;white-space:nowrap;overflow:hidden}.of-cells b{display:block;font-size:15px;line-height:1.45}
.of-note{margin:4px 40px 0;font-size:12.5px;color:#48606A}
.of-foot{position:absolute;left:0;right:0;bottom:0;height:52px;padding:0 40px;background:#006E7B;color:#fff;display:flex;justify-content:space-between;align-items:center;font-size:12.5px}
`;

const ltr = (s: string) => `<bdi dir="ltr">${esc(s)}</bdi>`;

function card(x: OfferItem, o: OfferSheet): string {
  const w = W[o.lang], c = offerCard(x, o.lang), n = num(x.years);
  const years = n ? (n === 1 ? w.years1 : n === 2 ? w.years2 : w.years.replace("{n}", String(n))) : "";
  const logo = x.logo ? `<i style="background-color:#fff;background-image:url('${x.logo}')"></i>` : `<i>${esc((x.university.replace(/^(?:جامعة\s+)?(?:ال)?/, "") || "S").slice(0, 1))}</i>`;
  const price = (s: string) => s.replace(/[$€₺£]\s?[\d,]+|RM [\d,]+/g, (v) => ltr(v));
  return `<div class="of-card${c.cells.length ? "" : " of-flat"}"><div class="of-top"><div class="of-uni">${logo}</div><div class="of-what"><div class="of-name${x.name.length > 44 ? " of-long" : ""}">${esc(x.name)}</div>`
    + `<div class="of-where">${esc([x.university, x.city].filter(Boolean).join(" · "))}</div><div class="of-where">${[esc(x.degree || ""), x.language ? `<b>${esc(x.language)}</b>` : "", esc(years)].filter(Boolean).join(" · ")}</div></div>`
    + `<div class="of-main${c.main.grant ? " of-grant" : ""}"><small>${esc(c.main.label)}</small><strong>${ltr(c.main.value)}</strong>${c.main.instead ? `<em>${price(esc(c.main.instead))}</em>` : ""}${c.main.note ? `<em>${esc(c.main.note)}</em>` : ""}</div></div>`
    + (!c.cells.length ? "</div>" : `<div class="of-cells">${c.cells.map((k) => `<div><small>${esc(k.label)}</small><b>${ltr(k.value)}</b></div>`).join("")}</div></div>`);
}

/** The pages, each a fixed A4 sheet, and the style they share. */
export function offerPages(sheet: OfferSheet): { css: string; pages: string[] } {
  const o = { ...sheet, student: realName(sheet.student) };
  const w = W[o.lang], now = o.now ?? new Date(), until = new Date(now.getTime() + OFFER_DAYS * 86_400_000), items = orderOffer(o.items);
  const groups: OfferItem[][] = [items.slice(0, FIRST)];
  for (let i = FIRST; i < items.length; i += NEXT) groups.push(items.slice(i, i + NEXT));
  const universities = new Set(items.map((x) => x.university)).size;
  const heading = o.kind === "scholarships" ? w.grants : o.subject ? `${w.title}: ${o.subject}` : w.title;
  const contact = [o.brand.phone && ltr(o.brand.phone), o.brand.email && ltr(o.brand.email.toLowerCase()), o.brand.site && ltr(o.brand.site)].filter(Boolean).join(" &nbsp;·&nbsp; ");
  const meta = [`${esc(w.date)} <b>${ltr(day(now))}</b>`, `${esc(w.valid)} <b>${ltr(day(until))}</b>`, o.reference && `${esc(w.ref)} <b>${ltr(o.reference)}</b>`].filter(Boolean).join(" &nbsp;·&nbsp; ");
  const mark = o.brand.logo ? `<div class="of-logo" style="background-image:url('${o.brand.logo}')"></div>` : `<div class="of-brand">${esc(o.brand.name)}</div>`;
  const pages = groups.map((g, i) => {
    const top = i === 0
      ? `<div class="of-head"><div>${mark}<div class="of-title">${esc(heading)}</div>${o.student ? `<div class="of-meta">${esc(w.to)} <b>${esc(o.student)}</b></div>` : ""}${o.kind === "scholarships" ? "" : `<div class="of-meta">${esc(w.count.replace("{p}", String(items.length)).replace("{u}", String(universities)))}</div>`}<div class="of-meta">${meta}</div></div>`
        + `${o.qr ? `<div class="of-qr"><img src="${o.qr}" alt="">${esc(o.qrOpens === "whatsapp" ? w.scanWa : w.scan)}</div>` : ""}</div>`
      : `<div class="of-small"><span>${esc(o.brand.name)}</span><span>${o.reference ? ltr(o.reference) : ""}</span></div>`;
    return `<section class="of-page" dir="${rtl(o.lang) ? "rtl" : "ltr"}" lang="${o.lang}" style="--side:${rtl(o.lang) ? "right" : "left"}">${top}<div class="of-list" style="padding-top:${i === 0 ? 6 : 14}px">${g.map((x) => card(x, o)).join("")}</div>`
      + `${i === 0 ? `<p class="of-note">${esc(w.note)}</p>` : ""}<div class="of-foot"><span>${contact}</span><span>${esc(w.page.replace("{x}", String(i + 1)).replace("{y}", String(groups.length)))}</span></div></section>`;
  });
  return { css: CSS, pages };
}

/** An iPhone and an iPad draw a printed page at 0.8 of its size, so there the paper is asked for at 0.8 too; asked for at
 *  full size, a fifth of its width and height stayed empty. */
export const IOS_PAPER = { width: 636, height: 899 };

/** The whole document, for a printer of HTML (the app). `fonts` is extra CSS with the font faces. A sheet of paper is
 *  1122.5 points high: one point more would add an empty page after each. The pages take the width of the paper. */
export function offerDocument(o: OfferSheet, fonts = ""): string {
  const { css, pages } = offerPages(o);
  return `<!doctype html><html lang="${o.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=794"><style>${fonts}@page{size:A4;margin:0}html,body{margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}${css}.of-page{width:100%;height:1122px}</style></head><body>${pages.join("")}</body></html>`;
}
