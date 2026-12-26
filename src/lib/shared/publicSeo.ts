// What the public pages say about themselves: titles, descriptions and headings.
//
// One file for both copies of a page: the visitor's (src/lib/publicSeo.ts re-exports this) and the one search engines
// get (bot-prerender). Every figure is worked out from the live row it is given, so a price that changes in the
// dashboard changes here too; nothing below is stored. No imports from the browser or from Deno.

export type SeoLocale = "ar" | "en" | "tr" | "ru" | "fa" | "tk" | "uz";

/** From October on, students plan for next year's intake. */
export const seoYear = (now: Date = new Date()): number => now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);

/** The universities StudyLim works on first, in the owner's order. */
export const CORE_UNIVERSITIES = [
  { slug: "biruni-university", country: "turkey", ar: "جامعة البيروني", en: "Biruni University", tr: "Biruni Üniversitesi" },
  { slug: "istanbul-aydin-university", country: "turkey", ar: "جامعة اسطنبول ايدن", en: "Istanbul Aydin University", tr: "İstanbul Aydın Üniversitesi" },
  { slug: "istanbul-gelisim-university", country: "turkey", ar: "جامعة اسطنبول جيليشيم", en: "Istanbul Gelisim University", tr: "İstanbul Gelişim Üniversitesi" },
  { slug: "bahcesehir-university", country: "turkey", ar: "جامعة بهتشه شهير", en: "Bahcesehir University", tr: "Bahçeşehir Üniversitesi" },
  { slug: "istinye-university", country: "turkey", ar: "جامعة استينيا", en: "Istinye University", tr: "İstinye Üniversitesi" },
  { slug: "istanbul-medipol-university", country: "turkey", ar: "جامعة اسطنبول ميديبول", en: "Istanbul Medipol University", tr: "İstanbul Medipol Üniversitesi" },
  { slug: "istanbul-atlas-university", country: "turkey", ar: "جامعة اسطنبول أطلس", en: "Istanbul Atlas University", tr: "İstanbul Atlas Üniversitesi" },
  { slug: "final-international-university", country: "north-cyprus", ar: "جامعة فاينال الدولية", en: "Final International University", tr: "Uluslararası Final Üniversitesi" },
] as const;
const CORE_ORDER = new Map<string, number>(CORE_UNIVERSITIES.map((u, i) => [u.slug, i]));
export const isCoreUniversity = (slug?: string | null): boolean => CORE_ORDER.has(slug || "");
/** 0 to 7 for the core universities, 99 for the rest. */
export const coreRank = (slug?: string | null): number => CORE_ORDER.get(slug || "") ?? 99;

/**
 * The majors Arab students ask about most. `key` is the hub page (/study/turkey/<key with dashes>), `short` the name
 * that fits in a search result, `guide` the article that explains the major.
 */
export const CORE_MAJORS = [
  { key: "medicine", ar: "الطب", short: "الطب", en: "Medicine", guide: "best-private-medicine-universities-turkey" },
  { key: "dentistry", ar: "طب الأسنان", short: "طب الأسنان", en: "Dentistry", guide: "best-private-universities-for-dentistry-in-turkey" },
  { key: "pharmacy", ar: "الصيدلة", short: "الصيدلة", en: "Pharmacy", guide: "study-pharmacy-in-turkey" },
  { key: "nursing", ar: "التمريض", short: "التمريض", en: "Nursing", guide: "best-medical-majors-in-turkey" },
  { key: "physical therapy and rehabilitation", ar: "العلاج الطبيعي وإعادة التأهيل", short: "العلاج الطبيعي", en: "Physiotherapy", guide: "best-medical-majors-in-turkey" },
  { key: "psychology", ar: "علم النفس", short: "علم النفس", en: "Psychology", guide: null },
  { key: "computer engineering", ar: "هندسة الحاسوب", short: "هندسة الحاسوب", en: "Computer Engineering", guide: "study-engineering-in-turkey" },
  { key: "software engineering", ar: "هندسة البرمجيات", short: "هندسة البرمجيات", en: "Software Engineering", guide: "study-engineering-in-turkey" },
  { key: "artificial intelligence engineering", ar: "هندسة الذكاء الاصطناعي", short: "هندسة الذكاء الاصطناعي", en: "AI Engineering", guide: "study-engineering-in-turkey" },
  { key: "biomedical engineering", ar: "الهندسة الطبية الحيوية", short: "الهندسة الطبية", en: "Biomedical Engineering", guide: "study-engineering-in-turkey" },
  { key: "civil engineering", ar: "الهندسة المدنية", short: "الهندسة المدنية", en: "Civil Engineering", guide: "study-engineering-in-turkey" },
  { key: "architecture", ar: "الهندسة المعمارية", short: "الهندسة المعمارية", en: "Architecture", guide: "study-engineering-in-turkey" },
  { key: "business administration", ar: "إدارة الأعمال", short: "إدارة الأعمال", en: "Business Administration", guide: null },
  { key: "law", ar: "القانون", short: "القانون", en: "Law", guide: null },
  { key: "political science and international relations", ar: "العلوم السياسية والعلاقات الدولية", short: "العلوم السياسية", en: "Political Science and International Relations", guide: null },
] as const;
/** Also a main major, but without a page of its own: it shares the name above. */
const EXTRA_MAJORS: Record<string, { short: string; en: string }> = {
  "العلوم السياسية والإدارة العامة": { short: "الإدارة العامة", en: "Political Science and Public Administration" },
};
const mainMajor = (nameAr?: string | null) => {
  const n = (nameAr || "").trim();
  return CORE_MAJORS.find((m) => m.ar === n) || EXTRA_MAJORS[n] || null;
};
export const majorPath = (key: string, country = "turkey"): string =>
  `/study/${country}/${key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;

// ── Small helpers ──────────────────────────────────────────────────────────

/** Arabic counted words, as [one, two, 3–10, 100 and the like, 11–99 when it is written differently]: "4 جامعات خاصة", "15 جامعة خاصة", "15 برنامجًا". */
export const AR_UNIVERSITIES = ["جامعة خاصة واحدة", "جامعتين خاصتين", "جامعات خاصة", "جامعة خاصة"] as const;
export const AR_BACHELORS = ["برنامج بكالوريوس واحد", "برنامجي بكالوريوس", "برامج بكالوريوس", "برنامج بكالوريوس"] as const;
export const AR_PROGRAMS = ["برنامج واحد", "برنامجين", "برامج", "برنامج", "برنامجًا"] as const;
export const AR_SCHOLARSHIPS = ["منحة واحدة", "منحتان", "منح", "منحة"] as const;
export function arCount(value: number, w: readonly [string, string, string, string, string?]): string {
  if (value === 1) return w[0];
  if (value === 2) return w[1];
  const last = value % 100;
  return `${value.toLocaleString("en-US")} ${last >= 3 && last <= 10 ? w[2] : last > 10 && w[4] ? w[4] : w[3]}`;
}

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", TRY: "₺" };
/** 21,000$ in Arabic text, $21,000 elsewhere. */
export function seoMoney(value: number | string | null | undefined, currency?: string | null, locale: SeoLocale = "ar"): string {
  const n = Number(value);
  if (!isFinite(n) || n <= 0) return "";
  const c = (currency || "USD").toUpperCase();
  const s = SYMBOL[c] || `${c} `;
  const f = Math.round(n).toLocaleString("en-US");
  return locale === "ar" || locale === "fa" ? `${f}${s}` : `${s}${f}`;
}

export type DegreeKey = "bachelor" | "associate" | "master" | "phd";
/** majors.degree holds Arabic words ("ماجستير بدون أطروحة"). */
export function degreeKey(raw?: string | null): DegreeKey | null {
  const d = (raw || "").toLowerCase();
  if (/ماجستير|master|yüksek/.test(d)) return "master";
  if (/دكتور|phd|doctor|doktora/.test(d)) return "phd";
  if (/دبلوم|associate|önlisans/.test(d)) return "associate";
  if (/بكالوريوس|bachelor|lisans/.test(d)) return "bachelor";
  return null;
}
/** A master's or a PhD is priced as one total for the whole programme; the other degrees per year. */
export const isWholeProgrammePrice = (degree?: string | null): boolean => ["master", "phd"].includes(degreeKey(degree) || "");

/** "بالتركية", "بالإنجليزية", "30% بالإنجليزية"; empty when the language is unknown or mixed. */
export function studyLanguage(raw: string | null | undefined, locale: SeoLocale): string {
  const v = (raw || "").trim().toLowerCase();
  const part = /(\d+)\s*%/.exec(v)?.[1];
  const en = /[إا]نجليزي|english/.test(v), tr = /ترك|turkish|türk/.test(v), ar = /عربي|arabic/.test(v);
  if (Number(en) + Number(tr) + Number(ar) !== 1) return "";
  const word = (locale === "ar" ? ["بالإنجليزية", "بالتركية", "بالعربية"] : locale === "tr" ? ["İngilizce", "Türkçe", "Arapça"] : ["English", "Turkish", "Arabic"])[en ? 0 : tr ? 1 : 2];
  return part && part !== "100" ? `${part}% ${word}` : word;
}

/** The first text that fits a search result, else the shortest. */
export function firstFit(options: string[], max = 60): string {
  const list = options.map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
  return list.find((t) => t.length <= max) || list.sort((a, b) => a.length - b.length)[0] || "";
}
/** Sentences are added while they fit; the first one always stays. An array is one sentence in several lengths. */
export function joinWhileFits(sentences: Array<string | string[] | false | null | undefined>, max = 158): string {
  let out = "";
  for (const s of sentences) {
    if (!s) continue;
    const fits = (Array.isArray(s) ? s : [s]).find((x) => x && (!out || `${out} ${x}`.length <= max));
    if (fits) out = out ? `${out} ${fits}` : fits;
  }
  return out;
}

// ── Programmes ─────────────────────────────────────────────────────────────

export interface ProgramFacts {
  /** majors.name, always the Arabic one: it says whether this is a main major. */
  nameAr?: string | null;
  /** Name in the language of the page. */
  name: string;
  university: string;
  universitySlug?: string | null;
  city?: string | null;
  degree?: string | null;
  language?: string | null;
  duration?: number | null;
  price?: number | null;
  discountedPrice?: number | null;
  cashPrice?: number | null;
  currency?: string | null;
  scholarshipPrice?: number | null;
  scholarshipCurrency?: string | null;
}

/** A programme the site is built around: a main major, bachelor, at one of the core universities. */
export const isMainProgram = (f: Pick<ProgramFacts, "nameAr" | "universitySlug" | "degree">): boolean =>
  degreeKey(f.degree) === "bachelor" && isCoreUniversity(f.universitySlug) && !!mainMajor(f.nameAr);

/** The programmes to keep in Google when the site narrows down: every bachelor's at a core university, and the main majors everywhere. */
export const isFocusProgram = (f: Pick<ProgramFacts, "nameAr" | "universitySlug" | "degree">): boolean =>
  degreeKey(f.degree) === "bachelor" && (isCoreUniversity(f.universitySlug) || !!mainMajor(f.nameAr));

/** What a student pays at best, and why: in cash, or after the discount. Null when that is the plain price. */
export function bestPrice(f: Pick<ProgramFacts, "price" | "discountedPrice" | "cashPrice">): { value: number; why: "cash" | "discount" } | null {
  const [price, discount, cash] = [f.price, f.discountedPrice, f.cashPrice].map((x) => { const v = Number(x); return isFinite(v) && v > 0 ? v : Infinity; });
  const value = Math.min(discount, cash);
  return value < price && value < Infinity ? { value, why: cash <= discount ? "cash" : "discount" } : null;
}

/** "<major> <language> في <university> 2027: السعر والمنحة", in the longest form that fits a search result. */
function buildTitle(major: string, f: ProgramFacts, locale: SeoLocale, year: number): string {
  const lang = studyLanguage(f.language, locale), sch = !!f.scholarshipPrice;
  if (locale === "ar") {
    const m = `${major}${lang ? ` ${lang}` : ""}`, u = f.university;
    // "جامعة جيليشيم" is what students write; "اسطنبول" goes first when the title gets long.
    const names = [u, u.replace(/^جامعة\s+اسطنبول\s+/, "جامعة "), u.replace(/^جامعة\s+(اسطنبول\s+)?/, "")];
    const what = sch ? ["السعر والمنحة والقبول", "السعر والمنحة"] : ["الرسوم وشروط القبول", "السعر والقبول"];
    return firstFit([...names.flatMap((x) => what.map((w) => `${m} في ${x} ${year}: ${w}`)), ...names.map((x) => `${m} في ${x} ${year}`), `${m} في ${u}`]);
  }
  if (locale === "en") {
    const m = `${major}${lang ? ` in ${lang}` : ""}`;
    const what = sch ? ["Fees, Scholarship & Admission", "Fees & Scholarship"] : ["Fees & Admission", "Fees"];
    return firstFit([
      ...what.map((w) => `${m} at ${f.university} ${year}: ${w}`),
      `${m} at ${f.university} ${year}`,
      ...what.map((w) => `${m} at ${f.university.replace(/ University$/, "")} ${year}: ${w}`),
      `${m} at ${f.university}`,
    ]);
  }
  return firstFit([`${major}${lang ? ` (${lang})` : ""} - ${f.university} | StudyLim`, `${major} - ${f.university} | StudyLim`, `${major} - ${f.university}`]);
}

/** Title for a main programme; null for every other one (its stored title stays). */
export function programTitle(f: ProgramFacts, locale: SeoLocale, year = seoYear()): string | null {
  if (!isMainProgram(f) || !f.university || (locale !== "ar" && locale !== "en")) return null;
  return buildTitle(mainMajor(f.nameAr)![locale === "ar" ? "short" : "en"], f, locale, year);
}

/** Title for a programme whose stored title is missing or out of date. */
export function plainProgramTitle(f: ProgramFacts, locale: SeoLocale, year = seoYear()): string | null {
  if (!f.name || !f.university) return null;
  const word = DEGREE_IN_TITLE[degreeKey(f.degree) || ""]?.[locale === "ar" || locale === "tr" ? locale : "en"] || "";
  const bare = f.name.replace(/^(ماجستير|دكتوراه|دبلوم)\s+/, "");
  return buildTitle(`${locale === "tr" ? `${bare}${word}` : `${word}${bare}`}${thesisWord(f, locale)}`, f, locale, year);
}
/** The same master's is often offered twice, with and without a thesis: say which one this is. */
function thesisWord(f: ProgramFacts, locale: SeoLocale): string {
  if (degreeKey(f.degree) !== "master" || /أطروحة|thesis|tezli|tezsiz/i.test(f.name)) return "";
  const without = /بدون|non|tezsiz/i.test(f.degree || "");
  if (!without && !/مع|thesis|tezli/i.test(f.degree || "")) return "";
  if (locale === "ar") return without ? " بدون أطروحة" : " مع أطروحة";
  if (locale === "tr") return without ? " (tezsiz)" : " (tezli)";
  return without ? " (non-thesis)" : " (with thesis)";
}
const DEGREE_IN_TITLE: Record<string, { ar: string; en: string; tr: string }> = {
  master: { ar: "ماجستير ", en: "Master's in ", tr: " Yüksek Lisans" },
  phd: { ar: "دكتوراه ", en: "PhD in ", tr: " Doktora" },
  associate: { ar: "دبلوم ", en: "Associate degree in ", tr: " Ön Lisans" },
};

/** One or two sentences with today's price. Works for every programme, in Arabic and English. */
export function programDescription(f: ProgramFacts, locale: SeoLocale): string | null {
  if (!f.name || !f.university || (locale !== "ar" && locale !== "en")) return null;
  const lang = studyLanguage(f.language, locale);
  const whole = isWholeProgrammePrice(f.degree);
  const price = seoMoney(f.price, f.currency, locale), low = bestPrice(f);
  const best = low ? seoMoney(low.value, f.currency, locale) : "";
  const sch = seoMoney(f.scholarshipPrice, f.scholarshipCurrency || f.currency, locale);
  const key = degreeKey(f.degree);
  if (locale === "ar") {
    const deg = key === "master" ? "ماجستير " : key === "phd" ? "دكتوراه " : key === "associate" ? "دبلوم " : "";
    const bare = f.name.replace(/^(ماجستير|دكتوراه|دبلوم)\s+/, "");
    const years = f.duration ? `، ${f.duration === 1 ? "سنة واحدة" : f.duration === 2 ? "سنتان" : Number.isInteger(Number(f.duration)) ? `${f.duration} سنوات` : `${f.duration} سنة`}` : "";
    return joinWhileFits([
      `${deg}${bare}${thesisWord(f, locale)}${lang ? ` ${lang}` : ""} في ${f.university}${years}.`,
      price && `الرسوم ${price} ${whole ? "للبرنامج كله" : "سنويًا"}${best ? `، و${low!.why === "cash" ? "بالدفع النقدي" : "بعد الخصم"} ${best}` : ""}${sch ? `، وبالمنحة ${sch} لكل سنوات الدراسة` : ""}.`,
      ["شروط القبول والأوراق المطلوبة والتقديم المجاني مع StudyLim.", "قدّم مجانًا مع StudyLim."],
    ]);
  }
  const deg = key === "master" ? "Master's in " : key === "phd" ? "PhD in " : key === "associate" ? "Associate degree in " : "";
  const years = f.duration ? `, ${f.duration} ${Number(f.duration) === 1 ? "year" : "years"}` : "";
  return joinWhileFits([
    `${deg}${f.name}${thesisWord(f, locale)}${lang ? ` in ${lang}` : ""} at ${f.university}${years}.`,
    price && `Tuition ${price} ${whole ? "for the whole programme" : "per year"}${best ? `, ${best} ${low!.why === "cash" ? "paid in cash" : "after discount"}` : ""}${sch ? `, or ${sch} for all study years with the scholarship` : ""}.`,
    ["Admission requirements, documents and free application with StudyLim.", "Apply free with StudyLim."],
  ]);
}

/**
 * A stored text that no longer matches the row: it names a price the programme does not have today, or an intake that
 * is closed. Such a text is replaced by one worked out from the row.
 */
export function isOutdatedText(text: string | null | undefined, f: ProgramFacts, year = seoYear()): boolean {
  const t = (text || "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  if (!t) return false;
  const known = [f.price, f.discountedPrice, f.cashPrice, f.scholarshipPrice].map(Number).filter((n) => n > 0);
  const money = /(?:[$€]\s?(\d[\d.,]{2,}))|(?:(\d[\d.,]{2,})\s?(?:\$|€|usd|eur|دولار|يورو|dolar|euro))/gi;
  for (const m of t.matchAll(money)) {
    const n = Number((m[1] || m[2]).replace(/[.,](?=\d{3}(\D|$))/g, "").replace(/[.,]+$/, ""));
    if (n >= 100 && known.length && !known.some((k) => Math.abs(k - n) <= Math.max(1, k * 0.005))) return true;
  }
  // "2026" on its own or "2026-2027" for a bachelor's in Turkey; spring 2026-2027 is still open elsewhere.
  return new RegExp(`(^|\\D)${year - 1}(?!\\s*[-/–]\\s*${year})(\\D|$)`).test(t);
}

/**
 * What a programme page says in a search result: the stored texts while they are right, else worked out from the row.
 * Null means there is nothing right to say here and the caller uses its own plain sentence.
 */
export function programSeo(f: ProgramFacts, stored: { title?: string | null; description?: string | null }, locale: SeoLocale): { title: string | null; description: string | null } {
  const keep = (text?: string | null) => (text && !isOutdatedText(text, f) ? text : null);
  const kept = keep(stored.description);
  return {
    title: programTitle(f, locale) || keep(stored.title) || plainProgramTitle(f, locale),
    description: (isMainProgram(f) || !kept ? programDescription(f, locale) : null) || kept,
  };
}

// ── Scholarships ───────────────────────────────────────────────────────────

export interface ScholarshipFacts {
  title: string;
  /** Title in Arabic and language of study as the system has them: the English and Turkish names are made from these. */
  titleAr?: string | null;
  language?: string | null;
  degree?: string | null;
  university?: string | null;
  price?: number | null;
  originalPrice?: number | null;
  currency?: string | null;
  annualFee?: number | null;
  allInclusive?: boolean;
  deadline?: string | null;
}

/**
 * "منحة الطب البشري بالإنجليزية في جامعة البيروني". Titles were typed in many ways (with or without "منحة", the
 * university, the year, the word "جزئية"), so those parts are taken out and added once.
 * Uses nothing outside itself: vite-plugin-route-boot writes it into index.html for the first paint.
 */
export function scholarshipName(title: string, university?: string | null): string {
  const both = /((ال)?[إا]نجليزي\S*\s*(أو|او|و|،)?\s*\S*ترك\S*)|(\S*ترك\S*\s*(أو|او|و|،)?\s*\S*[إا]نجليزي\S*)/;
  const names: Record<string, string> = { "طب": "الطب", "طب بشري": "الطب البشري", "طب أسنان": "طب الأسنان", "صيدلة": "الصيدلة" };
  let lang = "";
  const say = (x: string) => { if (!lang) lang = x; return " "; };
  let what = ` ${(title || "").replace(/20\d\d\s*[-/]\s*20\d\d|20\d\d/g, " ")} `
    .replace(/(^|\s)[-–]?\s*باللغ(ة|تين)\s+/g, " - ");
  if (both.test(what)) what = what.replace(both, () => say("بالإنجليزية أو التركية"));
  what = what
    .replace(/(^|[\s-–])البرامج\s+(ال)?[إا]نجليزية?(?=\s|$)/, () => ` جميع البرامج ${say("بالإنجليزية")}`)
    .replace(/(^|[\s-–])(ال)?[إا]نجليزية?(?=\s|$)/, () => say("بالإنجليزية"))
    .replace(/(^|[\s-–])(ال)?تركية?(?=\s|$)/, () => say("بالتركية"));
  what = what.split(/\s+[-–]\s+|^\s*[-–]\s+|\s+[-–]\s*$/)
    .map((p) => p.trim().replace(/^(ال)?منحة\s*/, "").trim())
    .filter((p) => p && !(university && /^جامعة\s/.test(p)))
    .join(" - ")
    .replace(/(دراسية\s+)?جزئية/g, " ")
    .replace(/(تغطي|تشمل)\s+(جميع|كل)\s+سنوات\s+الدراسة/g, " ")
    .replace(/بكالو?ريوس/g, " ")
    .replace(/^\s*(لكل|كل|جميع)\s+(التخصصات|البرامج)\s*$/, " ")
    .replace(/\s*[.،,]\s*/g, "، ").replace(/\s+/g, " ").replace(/^[\s\-–،]+|[\s\-–،]+$/g, "")
    .replace(/^لطب/, "طب").replace(/^ل(?=[^\s]{3})(?!غة|جميع)/, (m, i, s) => (/^لل/.test(s) ? "ا" : m));
  what = names[what] || what.replace(/،\s*هندسة\s+/g, " و").replace(/ و(?=ال)/g, " و").replace(/،\s*/g, " و");
  if (!what || /^(لكل|كل|جميع)\s+(التخصصات|البرامج)$/.test(what)) what = "جميع التخصصات";
  return `منحة ${what}${lang ? ` ${lang}` : ""}${university ? ` في ${university}` : ""}`;
}

/** Majors a scholarship is written for, as they stand in the Arabic titles. */
const SCHOLARSHIP_MAJORS: Record<string, { en: string; tr: string }> = {
  "الطب": { en: "Medicine", tr: "Tıp" }, "الطب البشري": { en: "Medicine", tr: "Tıp" }, "طب الأسنان": { en: "Dentistry", tr: "Diş Hekimliği" }, "الصيدلة": { en: "Pharmacy", tr: "Eczacılık" },
  "التمريض": { en: "Nursing", tr: "Hemşirelik" }, "العلاج الطبيعي وإعادة التأهيل": { en: "Physiotherapy and Rehabilitation", tr: "Fizyoterapi ve Rehabilitasyon" }, "العلاج الطبيعي": { en: "Physiotherapy", tr: "Fizyoterapi" },
  "هندسة الكمبيوتر": { en: "Computer Engineering", tr: "Bilgisayar Mühendisliği" }, "هندسة الحاسوب": { en: "Computer Engineering", tr: "Bilgisayar Mühendisliği" },
  "هندسة البرمجيات": { en: "Software Engineering", tr: "Yazılım Mühendisliği" }, "البرمجيات": { en: "Software Engineering", tr: "Yazılım Mühendisliği" },
  "هندسة الطيران": { en: "Aerospace Engineering", tr: "Havacılık ve Uzay Mühendisliği" }, "الطيران": { en: "Aerospace Engineering", tr: "Havacılık ve Uzay Mühendisliği" },
  "تصميم الألعاب": { en: "Game Design", tr: "Oyun Tasarımı" }, "الهندسة": { en: "Engineering", tr: "Mühendislik" }, "إدارة الأعمال": { en: "Business Administration", tr: "İşletme" },
  "علم النفس": { en: "Psychology", tr: "Psikoloji" }, "القانون": { en: "Law", tr: "Hukuk" }, "العلوم الصحية": { en: "Health Sciences", tr: "Sağlık Bilimleri" },
};
/**
 * The parts of the same name in English or Turkish, made from the Arabic title, the language of study and the degree.
 * Null when a major in it is not known here.
 */
function scholarshipParts(l: "en" | "tr", titleAr: string, language?: string | null, degree?: string | null): { majors: string[]; all: boolean; lang: string; both: boolean; degree: string } | null {
  const full = scholarshipName(titleAr, "س").replace(/ في س$/, "").replace(/^منحة /, "");
  const spoken = / (بالإنجليزية أو التركية|بالإنجليزية|بالتركية)$/.exec(full)?.[1] || "";
  const said = language || spoken, en = /إنجليز/.test(said), tr = /ترك/.test(said);
  const lang = l === "en" ? (en && tr ? "English or Turkish" : en ? "English" : tr ? "Turkish" : "") : (en && tr ? "İngilizce veya Türkçe" : en ? "İngilizce" : tr ? "Türkçe" : "");
  const what = full.slice(0, full.length - (spoken ? spoken.length + 1 : 0)).trim();
  const level = { associate: { en: "Associate Degree", tr: "Ön Lisans" }, master: { en: "Master's", tr: "Yüksek Lisans" }, phd: { en: "PhD", tr: "Doktora" }, bachelor: { en: "", tr: "" } }[degreeKey(degree) || "bachelor"][l];
  if (/^(جميع|كل) (التخصصات|البرامج)$/.test(what)) return { majors: [], all: true, lang, both: en && tr, degree: level };
  const pieces = SCHOLARSHIP_MAJORS[what] ? [what] : what.split(/ و(?=ال|طب |هندسة |تصميم |إدارة |علم )/);
  const majors = pieces.map((p) => SCHOLARSHIP_MAJORS[p.trim()]?.[l] || "");
  return majors.length && majors.every(Boolean) ? { majors, all: false, lang, both: en && tr, degree: level } : null;
}
const andJoin = (x: string[], and: string) => (x.length > 1 ? `${x.slice(0, -1).join(", ")} ${and} ${x[x.length - 1]}` : x[0] || "");

/** Heading and title of a scholarship in English or Turkish. The language of study stays in the title: often it is all that tells two scholarships apart. */
function scholarshipNamesIn(l: "en" | "tr", f: ScholarshipFacts, year: number): { h1: string; title: string } | null {
  const p = f.titleAr && f.university ? scholarshipParts(l, f.titleAr, f.language, f.degree) : null;
  if (!p) return null;
  const u = f.university!, deg = p.degree ? `${p.degree} ` : "";
  const few = (p.majors.length > 2 ? p.majors.slice(0, 1) : p.majors).map((m) => m.replace(/ (and Rehabilitation|ve Rehabilitasyon)$/, ""));
  const names = (x: string[]) => andJoin(x, l === "en" ? "and" : "ve");
  const h1 = l === "en"
    ? p.all ? `${deg ? `${deg}Scholarship` : "Scholarship"} for All Programs at ${u}${p.lang ? ` (in ${p.lang})` : ""}` : `${names(p.majors)} ${deg}Scholarship at ${u}${p.lang ? ` (in ${p.lang})` : ""}`
    : `${u} ${p.all ? "Tüm Programlar" : names(p.majors)} ${deg}Bursu${p.lang ? ` (${p.lang})` : ""}`;
  const short = (lang: boolean) => l === "en"
    ? `${u} ${p.all ? "" : `${names(few)} `}${deg}Scholarship${lang && p.lang ? ` (${p.lang})` : ""} ${year}`
    : `${u} ${p.all ? "" : `${names(few)} `}${deg}Bursu${lang && p.lang ? ` (${p.lang})` : ""} ${year}`;
  return { h1, title: firstFit([`${h1} ${year} | StudyLim`, `${h1} ${year}`, ...(p.both ? [short(true), short(false)] : [short(true)])]) };
}

export function scholarshipSeo(f: ScholarshipFacts, locale: SeoLocale, year = seoYear()): { title: string; h1: string; description: string } | null {
  const price = seoMoney(f.price, f.currency, locale), was = Number(f.originalPrice) > Number(f.price) ? seoMoney(f.originalPrice, f.currency, locale) : "";
  const fee = seoMoney(f.annualFee, f.currency, locale);
  if (locale === "ar") {
    const degree = { associate: " للدبلوم", master: " للماجستير", phd: " للدكتوراه", bachelor: "" }[degreeKey(f.degree) || "bachelor"];
    const h1 = scholarshipName(f.title, f.university).replace(/( بالإنجليزية| بالتركية| في جامعة |$)/, (m) => `${degree}${m}`);
    const short = (t: string) => t.replace(/ وإعادة التأهيل/, "").replace(/ في جامعة (اسطنبول )?/, " في جامعة ");
    return {
      h1,
      title: firstFit([
        `${h1} ${year} | StudyLim`, `${h1} ${year}`, `${short(h1)} ${year}`, `${short(h1).replace(/ (بالإنجليزية أو التركية|بالإنجليزية|بالتركية)/, "")} ${year}`,
      ]),
      description: joinWhileFits([
        `${h1}${price ? `: ${price} لكل سنوات الدراسة${was ? ` بدلًا من ${was}` : ""}` : ""}${fee ? `، ورسوم سنوية ${fee}` : f.allInclusive ? "، شاملة كل الرسوم" : ""}.`,
        ["الشروط وآخر موعد والتقديم المجاني مع StudyLim.", "قدّم مجانًا مع StudyLim."],
      ]),
    };
  }
  if (!f.university || (locale !== "en" && locale !== "tr")) return null;
  const own = scholarshipNamesIn(locale, f, year);
  if (locale === "tr") {
    return own && {
      ...own,
      description: joinWhileFits([
        `${own.h1}${price ? `: tüm eğitim yılları için ${price}${was ? ` (${was} yerine)` : ""}` : ""}${fee ? `, yıllık ${fee} ek ücret` : f.allInclusive ? ", tüm ücretler dahil" : ""}.`,
        "Şartlar, son başvuru tarihi ve StudyLim ile ücretsiz başvuru.",
      ]),
    };
  }
  const clean = f.title.replace(/20\d\d\s*[-/]\s*20\d\d|20\d\d/g, " ").replace(/scholarship(s)?/gi, " ").replace(/\s+/g, " ").replace(/^[\s\-–|]+|[\s\-–|]+$/g, "");
  const h1 = own?.h1 || `${clean} Scholarship at ${f.university}`.replace(/\s+/g, " ").trim();
  return {
    h1,
    title: own?.title || firstFit([`${h1} ${year} | StudyLim`, `${h1} ${year}`, h1]),
    description: joinWhileFits([
      `${h1}${price ? `: ${price} for all study years${was ? ` instead of ${was}` : ""}` : ""}${fee ? `, plus ${fee} yearly fees` : f.allInclusive ? ", all fees included" : ""}.`,
      "Conditions, deadline and free application with StudyLim.",
    ]),
  };
}

// ── The site's own pages ───────────────────────────────────────────────────

export interface SiteCounts { universities: number; programs: number; scholarships?: number }
/** Shown until the live count is known. */
export const SITE_COUNTS: SiteCounts = { universities: 56, programs: 7500, scholarships: 47 };
const n = (x: number) => x.toLocaleString("en-US");
/** 7,558 → "7,500+": a round figure that stays true between two updates. */
export const roundDown = (x: number): string => (x >= 1000 ? `${n(Math.floor(x / 100) * 100)}+` : x >= 100 ? `${Math.floor(x / 10) * 10}+` : String(x));

export type SitePage = "home" | "programs" | "universities" | "scholarships" | "blog" | "turkey" | "north-cyprus" | "offer";
export interface PageCopy { title: string; description: string; h1: string }

/** Title, description and heading of the site's main pages. Languages without their own text get the English one. */
export function pageCopy(page: SitePage, locale: SeoLocale, counts: SiteCounts = SITE_COUNTS, year = seoYear()): PageCopy {
  const u = n(counts.universities), p = roundDown(counts.programs), s = n(counts.scholarships || 0);
  const ar: Record<SitePage, PageCopy> = {
    home: {
      title: `الدراسة في تركيا وقبرص الشمالية ${year} | StudyLim`,
      description: `ابحث عن تخصصك في ${u} جامعة و${p} برنامج في تركيا وقبرص الشمالية، بالأسعار والمنح وشروط القبول. التسجيل والاستشارة مجانًا مع StudyLim (ستديليم).`,
      h1: `ادرس في تركيا وقبرص الشمالية مع StudyLim`,
    },
    programs: {
      title: `التخصصات الجامعية في تركيا وقبرص ${year}: ${p} برنامج`,
      description: `ابحث في ${p} برنامج في ${u} جامعة: السعر السنوي، ولغة الدراسة، والمدة، وسعر المنحة لكل سنوات الدراسة. قارن وقدّم مجانًا مع StudyLim.`,
      h1: "التخصصات والبرامج الدراسية",
    },
    universities: {
      title: `الجامعات الخاصة في تركيا وقبرص الشمالية ${year}`,
      description: `${arCount(counts.universities, AR_UNIVERSITIES)} في تركيا وقبرص الشمالية: التخصصات والأسعار والمنح في كل جامعة. قارن بينها وقدّم مجانًا مع StudyLim.`,
      h1: "الجامعات في تركيا وقبرص الشمالية",
    },
    scholarships: {
      title: `المنح الدراسية في تركيا وقبرص ${year} | StudyLim`,
      description: `${arCount(counts.scholarships || 0, AR_SCHOLARSHIPS)} في الجامعات الخاصة: سعر واحد لكل سنوات الدراسة، مع التخصص ولغة الدراسة وآخر موعد لكل منحة. قدّم مجانًا مع StudyLim.`,
      h1: `المنح الدراسية في تركيا وقبرص ${year}`,
    },
    blog: {
      title: `أدلة الدراسة في تركيا وقبرص الشمالية ${year}`,
      description: "أسعار التخصصات، وشروط القبول، والأوراق، والإقامة، وسنة اللغة: أدلة عملية للطلاب العرب يكتبها فريق StudyLim من بيانات الجامعات.",
      h1: "أدلة الدراسة في تركيا وقبرص الشمالية",
    },
    turkey: {
      title: `الدراسة في تركيا ${year}: الجامعات والأسعار والمنح`,
      description: `الدراسة في الجامعات الخاصة في تركيا: التخصصات والأسعار السنوية والمنح وشروط القبول والأوراق والإقامة الطلابية. قدّم مجانًا مع StudyLim.`,
      h1: `الدراسة في تركيا ${year}`,
    },
    "north-cyprus": {
      title: `الدراسة في قبرص الشمالية ${year}: الجامعات والأسعار`,
      description: `الدراسة في قبرص الشمالية: الجامعات والتخصصات والأسعار باليورو والمنح، وما الذي تسأل عنه في الاعتراف بالشهادة. قدّم مجانًا مع StudyLim.`,
      h1: `الدراسة في قبرص الشمالية ${year}`,
    },
    offer: {
      title: `احسب تكلفة الدراسة في تركيا ${year} | عرضك في دقيقة`,
      description: "اكتب تخصصك ومعدلك، وشاهد الجامعات المناسبة بأسعارها السنوية والمنح المتاحة والإجمالي حتى التخرج.",
      h1: "عرضك في دقيقة",
    },
  };
  const en: Record<SitePage, PageCopy> = {
    home: {
      title: `Study in Turkey & North Cyprus ${year} | StudyLim`,
      description: `Find your major at ${u} universities in Turkey and North Cyprus: ${p} programs with fees, scholarships and requirements. Apply free with StudyLim.`,
      h1: "Study in Turkey and North Cyprus with StudyLim",
    },
    programs: {
      title: `${p} University Programs in Turkey & North Cyprus ${year}`,
      description: `Search ${p} programs at ${u} universities by fee, language, duration and scholarship price. Compare and apply free with StudyLim.`,
      h1: "Programs and majors",
    },
    universities: {
      title: `Private Universities in Turkey & North Cyprus ${year}`,
      description: `${u} private universities in Turkey and North Cyprus with their programs, fees and scholarships. Compare them and apply free with StudyLim.`,
      h1: "Universities in Turkey and North Cyprus",
    },
    scholarships: {
      title: `Scholarships in Turkey and North Cyprus ${year} | StudyLim`,
      description: `${s} scholarships at private universities: one price for all study years, with the field, language and deadline of each. Apply free with StudyLim.`,
      h1: `Scholarships in Turkey and North Cyprus ${year}`,
    },
    blog: {
      title: `Study Guides: Turkey and North Cyprus ${year} | StudyLim`,
      description: "Program fees, admission requirements, documents, residence permit and language year: practical guides written by the StudyLim team from university data.",
      h1: "Guides to studying in Turkey and North Cyprus",
    },
    turkey: {
      title: `Study in Turkey ${year}: Universities, Fees, Scholarships`,
      description: "Private universities in Turkey: majors, yearly fees, scholarships, requirements, documents and the student residence permit. Apply free with StudyLim.",
      h1: `Study in Turkey ${year}`,
    },
    "north-cyprus": {
      title: `Study in North Cyprus ${year}: Universities and Fees`,
      description: "Study in North Cyprus: universities, majors, fees in euros and scholarships, and what to ask about recognition at home. Apply free with StudyLim.",
      h1: `Study in North Cyprus ${year}`,
    },
    offer: {
      title: `Cost of Studying in Turkey ${year}: Your Offer in a Minute`,
      description: "Enter your major and grade to see matching universities with yearly fees, scholarships and the total until graduation.",
      h1: "Your offer in a minute",
    },
  };
  const tr: Record<SitePage, PageCopy> = {
    home: {
      title: `Türkiye ve Kuzey Kıbrıs'ta Üniversite ${year} | StudyLim`,
      description: `Türkiye ve Kuzey Kıbrıs'ta ${u} üniversite ve ${p} program: ücretler, burslar ve kabul şartları. StudyLim ile ücretsiz başvuru.`,
      h1: "StudyLim ile Türkiye ve Kuzey Kıbrıs'ta oku",
    },
    programs: {
      title: `Vakıf Üniversiteleri Bölümleri ve Ücretleri ${year}`,
      description: `${u} üniversitede ${p} program: yıllık ücret, eğitim dili, süre ve burslu fiyat. Karşılaştır, StudyLim ile ücretsiz başvur.`,
      h1: "Bölümler ve programlar",
    },
    universities: {
      title: `Türkiye ve Kuzey Kıbrıs Vakıf Üniversiteleri ${year}`,
      description: `Türkiye ve Kuzey Kıbrıs'ta ${u} vakıf üniversitesi: bölümler, ücretler ve burslar. Karşılaştır, StudyLim ile ücretsiz başvur.`,
      h1: "Türkiye ve Kuzey Kıbrıs üniversiteleri",
    },
    scholarships: {
      title: `Türkiye ve Kuzey Kıbrıs Bursları ${year} | StudyLim`,
      description: `Vakıf üniversitelerinde ${s} burs: tüm eğitim yılları için tek fiyat, bölüm, dil ve son başvuru tarihi. StudyLim ile ücretsiz başvur.`,
      h1: `Türkiye ve Kuzey Kıbrıs Bursları ${year}`,
    },
    turkey: {
      title: `Türkiye'de Üniversite Okumak ${year}: Ücretler ve Burslar`,
      description: "Türkiye'deki vakıf üniversiteleri: bölümler, yıllık ücretler, burslar, kabul şartları ve öğrenci ikameti. StudyLim ile ücretsiz başvur.",
      h1: `Türkiye'de üniversite okumak ${year}`,
    },
    blog: {
      title: `Türkiye ve Kuzey Kıbrıs Eğitim Rehberleri ${year}`,
      description: "Bölüm ücretleri, kabul şartları, belgeler, ikamet izni ve hazırlık yılı: StudyLim ekibinin üniversite verileriyle yazdığı pratik rehberler.",
      h1: "Türkiye ve Kuzey Kıbrıs eğitim rehberleri",
    },
    offer: {
      title: `Türkiye'de Okuma Maliyeti ${year}: Bir Dakikada Teklif`,
      description: "Bölümünü ve notunu yaz; uygun üniversiteleri yıllık ücretleri, bursları ve mezuniyete kadar toplam maliyetiyle gör.",
      h1: "Teklifin bir dakikada",
    },
    "north-cyprus": {
      title: `Kuzey Kıbrıs'ta Üniversite Okumak ${year}: Ücretler`,
      description: "Kuzey Kıbrıs üniversiteleri: bölümler, euro cinsinden ücretler ve burslar. StudyLim ile ücretsiz başvur.",
      h1: `Kuzey Kıbrıs'ta üniversite okumak ${year}`,
    },
  };
  return (locale === "ar" ? ar[page] : locale === "tr" ? tr[page] : en[page]);
}

/** Until the live count is known: universities and open bachelor's programs per country. */
export const COUNTRY_SIZE = { turkey: { universities: 47, programs: 2000 }, "north-cyprus": { universities: 9, programs: 500 } } as const;
/** The country as the database writes it: the lists filter by this word. */
export const COUNTRY_DB_NAME = { turkey: "تركيا", "north-cyprus": "شمال قبرص" } as const;
export type ListedCountry = keyof typeof COUNTRY_SIZE;
export const isListedCountry = (c?: string | null): c is keyof typeof COUNTRY_SIZE => c === "turkey" || c === "north-cyprus";

/** /programs/turkey, /universities/north-cyprus: the lists of one country. */
export function countryListCopy(kind: "programs" | "universities", country: "turkey" | "north-cyprus", locale: SeoLocale, universities: number, programs: number, year = seoYear()): PageCopy {
  const u = n(universities), p = roundDown(programs);
  if (locale === "ar") {
    const c = country === "turkey" ? "تركيا" : "قبرص الشمالية";
    return kind === "programs"
      ? { title: `تخصصات الجامعات الخاصة في ${c} ${year} وأسعارها`, h1: `تخصصات الجامعات الخاصة في ${c}`, description: `${p} برنامج بكالوريوس في ${arCount(universities, AR_UNIVERSITIES)} في ${c}: أقل سعر سنوي في التخصصات المطلوبة، وصفحة لكل تخصص. قارن وقدّم مجانًا مع StudyLim.` }
      : { title: firstFit([`الجامعات الخاصة في ${c} ${year}: الأسعار والتخصصات`, `الجامعات الخاصة في ${c} ${year}`]), h1: `الجامعات الخاصة في ${c}`, description: `${arCount(universities, AR_UNIVERSITIES)} في ${c}، مع المدينة وعدد برامج البكالوريوس وأقل سعر سنوي في كل جامعة. قارن وقدّم مجانًا مع StudyLim.` };
  }
  if (locale === "tr") {
    const c = country === "turkey" ? "Türkiye" : "Kuzey Kıbrıs";
    return kind === "programs"
      ? { title: `${c} Vakıf Üniversitesi Bölümleri ve Ücretleri ${year}`, h1: `${c}: vakıf üniversitesi bölümleri`, description: `${c}'de ${u} vakıf üniversitesinde ${p} lisans programı, ücretler ve burslar. StudyLim ile ücretsiz başvur.` }
      : { title: `${c} Vakıf Üniversiteleri ${year}: Ücretler ve Bölümler`, h1: `${c} vakıf üniversiteleri`, description: `${c}'de ${u} vakıf üniversitesi: şehir, lisans programı sayısı ve en düşük yıllık ücret. StudyLim ile ücretsiz başvur.` };
  }
  const c = country === "turkey" ? "Turkey" : "North Cyprus";
  return kind === "programs"
    ? { title: `Majors and Fees at Private Universities in ${c} ${year}`, h1: `Majors at private universities in ${c}`, description: `${p} bachelor's programs at ${u} private universities in ${c}: the lowest yearly price of the main majors. Apply free with StudyLim.` }
    : { title: `Private Universities in ${c} ${year}: Fees and Majors`, h1: `Private universities in ${c}`, description: `${u} private universities in ${c} with their city, number of bachelor's programs and lowest yearly price. Compare and apply free with StudyLim.` };
}
