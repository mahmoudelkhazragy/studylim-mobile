// What the text sections of a programme page say, for the visitor's page and for the copy search engines read.
//
// The texts were written once, in 2025 and 2026, and repeat the prices and dates of that day in up to ten sections of one
// page. The page itself shows today's price, deposit, preparatory year and scholarship from the programme's row, so here:
//   - a sentence or a list line that names an amount of money, or an intake that has closed, is left out;
//   - a heading that is left without text goes with it, and so does a passage about fees outside the fee section;
//   - what an earlier section of the page has already said is not said again;
//   - plain heading lines become headings, and texts stored as a list become a list.
// The stored texts stay as they are. No look-behind in the expressions: an older iPhone could not load the file.
import { bestPrice, degreeKey, isWholeProgrammePrice, type SeoLocale, seoMoney, seoYear, studyLanguage } from "./publicSeo";

/** Sections in the order of the page. */
export const PROGRAM_TEXT_ORDER = [
  "hero_summary", "long_description", "why_choose", "academic_highlights", "university_advantages", "what_students_study", "key_modules",
  "internship_info", "admission_requirements", "required_documents", "important_notes", "tuition_notes", "payment_notes", "installment_notes",
  "career_outcomes", "target_audience", "cta_subtitle",
] as const;
export type ProgramTextField = typeof PROGRAM_TEXT_ORDER[number];

const FEE_FIELDS = new Set<string>(["tuition_notes", "payment_notes", "installment_notes"]);

const latinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

const CURRENCY = "(?:[$€₺]|دولار|دلار|يورو|یورو|ليرة|لیره|(?:(?:u\\.?s\\.?|american|abd|amerikan|amerika|aqsh)\\s+)?(?:usd|eur(?:os?)?(?![a-z])|dollar|dolar|avro|lira)|доллар|евро|лир|ýewro|yevro|(?:tl|try)(?![a-z]))";
const AMOUNT = "\\d(?:[\\d.,٬]*\\d)?";
const MONEY = new RegExp(`(?:[$€₺]|usd|eur)\\s?\\**\\s?${AMOUNT}|${AMOUNT}\\s*\\**\\s*(?:\\(\\s*)?${CURRENCY}`, "i");
const SAME_PRICE = /نفس(?:ه|ها)?\s+(?:هو\s+)?(?:السعر|القيمة|المبلغ|الرسوم|سعر|قيمة)|(?:المبلغ|السعر|القيمة)\s+نفس|هذا المبلغ|هذه الرسوم|هذه القيمة|بهذا السعر|هذا السعر|same (?:price|amount|fee)|this (?:amount|price|fee)\b|these fees|aynı (?:fiyat|ücret|tutar)|bu (?:tutar|ücret|fiyat|miktar)|эта (?:сумма|цена)|та же (?:сумма|цена)|این مبلغ|این هزینه|همان مبلغ/i;
const RANKED = /ترتيب|تصنيف|المرتبة|مرتبة|اعتماد|تأسس|افتت|rank|accredit|webometrics|founded|establish|opened in|\bqs\b|sıralam|sırada|akredit|kuruld|kuruluş|рейтинг|основан[аоы]? в|аккредит|رتبه|تأسیس|reýting|esasland|reyting|tashkil/i;
const PERCENT_OFF = /(?:\d\s*\**\s*[%٪]|[%٪]\s*\**\s*\d)/;
const OFF_WORD = /خصم|تخفيض|منحة|منحًا|منحاً|المنح|discount|scholarship|reduction|waiver|indirim|\bburs|скидк|стипенди|تخفیف|بورس|arzanlad|stipendi|chegirma/i;

const TERM = /خريف|ربيع|الفصل|العام (?:الأكاديمي|الدراسي|الجامعي)|التقديم|التسجيل|القبول|\bfall\b|spring|autumn|intake|semester|academic year|admission|\bgüz|bahar|dönem|kayıt|başvuru|осен|весен|семестр|پاییز|بهار|ترم|نیمسال/i;

/** An academic year or a date that is over: 2026 on its own once pupils apply for 2027. "2026-2027" still counts. */
function closedDate(s: string, year: number): boolean {
  const years = [...s.matchAll(/(?:^|[^\d.,/$€-])(20[12]\d)(?!\d|[.,]\d)(?:\s*[/–-]\s*(20[12]\d))?/g)].flatMap((m) => [Number(m[1]), m[2] ? Number(m[2]) : 0]).filter(Boolean);
  return years.some((y) => y >= 2023) && years.every((y) => y < year) && (TERM.test(s) || !RANKED.test(s));
}

// What a writing assistant says before it starts, still standing in some of the texts, and greetings that say nothing.
const GREETING = /^\s*(?:here (?:is|are)|işte|вот|إليكم?\s+\d|فيما يلي\s+\d)(?=\s)|\d\s*[-–]\s*\d+\s+(?:key|compelling|important|potential|main|essential|strong|reasons|أسباب|مواد|وحدات|نقاط|مقررات|ملاحظات)|^\s*(?:certainly|sure|okay|of course|absolutely|elbette|tabii(?: ki)?|конечно|albatta|elbetde|بالتأكيد|بالطبع|البته|حتم[اًا]+)\s*[,،!:]|here (?:is|are) the requested|strict instructions|أهل[اًا]*\s+بكم?\s+في StudyLim|مرحب[اًا]*\s+بكم?\s+في StudyLim|(?:يسعدنا|يسرنا)\s+أن\s+نقدم|نقدم\s+لكم?\s+(?:هنا\s+)?معلومات\s+شاملة|welcome to studylim|(?:pleased|happy|delighted) to (?:present|provide|offer) (?:you )?(?:with )?(?:comprehensive|detailed)|studylim['’]e hoş geldiniz/i;

function outdated(line: string, year: number): boolean {
  const s = latinDigits(line);
  return MONEY.test(s) || SAME_PRICE.test(s) || closedDate(s, year) || (PERCENT_OFF.test(s) && OFF_WORD.test(s));
}

const ITEM = /^\s*(?:[-•*▪●·]|\d{1,2}[.)])\s+/;
const MARKED = /^\s*#{1,6}\s+/;
const BOLD_LINE = /^\s*\*\*[^*]+\*\*\s*:?\s*$/;
// "رسوم" is also a drawing: animation, computer graphics, technical drawing.
const FEE_HEAD = /رسوم(?!\s*(?:ال)?(?:متحرك|كرتون|توضيح|بيان|حاسوب|كمبيوتر|جرافيك|هندس|تعبير|معمار|فني|رقمي))|تكلفة|تكاليف|أسعار|السعر|سعر |التفاصيل المالية|تفاصيل مالية|المعلومات المالية|الجوانب المالية|خيارات الدفع|طرق الدفع|التقسيط|\bfees?\b|tuition|\bcosts?\b|\bpric(?:e|es|ing)\b|payment|financial (?:details|information|aspects|overview)|ücret(?!siz)|maliyet|ödeme|fiyat|стоимост|оплат|плат[аыу]|расход|هزینه|شهریه|پرداخت|قیمت|töleg|to[ʻ'‘’]lov|narx|kontrakt/i;
const FEE_WORD = /رسوم|الدفع|تسديد|سداد|قسط|أقساط|السكن|التأمين|المعيشة|الكتب|\bfees?\b|\bpay|instal|tuition|accommodation|insurance|living|ücret(?!siz)|ödeme|öden|taksit|konaklama|sigorta|оплат|рассрочк|плат[аыу]|شهریه|پرداخت|اقساط|töleg|to[ʻ'‘’]lov/i;

/** "Tuition fees: …" as a line of a list. */
const FEE_LABEL = /^\s*(?:[-•*▪●·]|\d{1,2}[.)])\s+\**\s*(?:(?:ال)?(?:رسوم|تكلفة|تكاليف|أسعار|سعر)(?=\s)(?!\s*(?:ال)?(?:متحرك|كرتون|توضيح|بيان|حاسوب|كمبيوتر|جرافيك|هندس|تعبير|معمار|فني|رقمي))|tuition|fees?\b|costs?\b|price|payment|deposit|registration fee|university fee|(?:öğrenim |eğitim )?ücret(?!siz)|ödeme|maliyet|depozito|стоимост|оплат|шахри|شهریه|هزینه|پیش.?پرداخت)[^:：.]{0,60}[:：]/i;

/** Sentences of one paragraph, each with the space that follows it. */
function sentences(paragraph: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (let i = 0; i < paragraph.length; i++) {
    if (!/[.!?؟]/.test(paragraph[i])) continue;
    while (i + 1 < paragraph.length && /[.!?؟»")*]/.test(paragraph[i + 1])) i++;
    if (i + 1 < paragraph.length && !/\s/.test(paragraph[i + 1])) continue;
    // "Dr. X", "e.g. X" and "1. X" are not the end of a sentence.
    if (/(?:^|\s)(?:dr|prof|e\.g|i\.e|vs|no|st|mr|ms|د|أ|ا|م|\d{1,2})\.$/i.test(paragraph.slice(from, i + 1))) continue;
    while (i + 1 < paragraph.length && /\s/.test(paragraph[i + 1])) i++;
    out.push(paragraph.slice(from, i + 1));
    from = i + 1;
  }
  if (from < paragraph.length) out.push(paragraph.slice(from));
  return out;
}

const words = (s: string) => new Set(
  s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/[!-/:-@[-`{-~«»“”‘’،؛؟…–—•·]/g, " ").split(/\s+/)
    .map((w) => w.replace(/^(?:وال|بال|كال|فال|ال|لل)(?=.{2})/, "")).filter((w) => w.length > 2),
);

/** The sentences a page has shown so far. */
export class Said {
  private list: Set<string>[] = [];
  /** True when nearly all words of the sentence stood in one sentence shown before; a new sentence is noted. */
  repeats(sentence: string): boolean {
    const w = words(sentence);
    if (w.size < 6) return false;
    for (const s of this.list) {
      const smaller = Math.min(s.size, w.size);
      if (smaller < 0.6 * Math.max(s.size, w.size)) continue;
      let both = 0;
      for (const x of w) if (s.has(x)) both++;
      if (both >= 0.8 * smaller) return true;
    }
    this.list.push(w);
    return false;
  }
}

/** A stored value as text: a list of lines becomes a list, an entry with a title and a description one line. */
export function storedText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value.map(storedText).map((s) => s.trim()).filter(Boolean).map((s) => (ITEM.test(s) || MARKED.test(s) || s.includes("\n") ? s : `- ${s}`)).join("\n");
  }
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    const title = storedText(o.title ?? o.name ?? o.label ?? ""), text = storedText(o.description ?? o.text ?? o.value ?? "");
    return [title, text].filter(Boolean).join(": ");
  }
  return String(value);
}

/** Tags become the plain marks of the texts; what was left of a data block is not a text for readers. */
function plainMarks(s: string): string {
  let t = s.replace(/```([a-z]*)\s*([\s\S]*?)(?:```|$)/gi, (_m, kind, body) => (/html|markdown|^$/i.test(kind) && !/"\w+"\s*:/.test(body) ? body : ""));
  if ((t.match(/"[\w ]{2,30}"\s*:/g) || []).length > 1) return "";
  if (/<\/?[a-z][^>]*>/i.test(t)) {
    t = t.replace(/\s*<li[^>]*>\s*/gi, "\n- ").replace(/\s*<h[1-6][^>]*>/gi, "\n\n### ").replace(/<\/(?:h[1-6]|p|ul|ol|div)>/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?(?:strong|b)>/gi, "**").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  }
  return t;
}

/** An earlier correction wrote "this major" over the name of the major, also where only the programme fits. */
const thisProgramme = (s: string) =>
  s.replace(/(^|[\s«"(])([وبلف]{0,2})(?:برنامج\s+)?(?:(?:بكالوريوس|ماجستير|دكتوراه|دبلوم)\s+)["«]?هذا التخصص["»]?(?![\u0621-\u064A])/g, "$1$2هذا البرنامج")
    .replace(/(^|[\s«"(])([وبلف]{0,2})برنامج\s+["«]?هذا التخصص["»]?(?![\u0621-\u064A])/g, "$1$2هذا البرنامج");

interface Block { head: string; level: number; lines: string[] }

function blocksOf(text: string): Block[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: Block[] = [{ head: "", level: 0, lines: [] }];
  const nextText = (i: number) => lines.slice(i + 1).find((x) => x.trim()) || "";
  lines.forEach((raw, i) => {
    const line = /^[\s*_=-]{3,}$/.test(raw) ? "" : raw.trim();
    if (!line) { blocks[blocks.length - 1].lines.push(""); return; }
    const marks = line.match(/^(#{1,6})\s+(.*)$/);
    const alone = !(lines[i - 1] || "").trim();
    const plain = alone && !ITEM.test(line) && line.length <= 120 && line.split(/\s+/).length > 1 && !/[.،,;؛…!]\**$/.test(line) && !/[.!]\s/.test(line)
      && !!nextText(i) && !(/[:：]\**$/.test(line) && !BOLD_LINE.test(line));
    // "1. A rich environment" on a line of its own with its text below, or "2. General conditions:" above a list.
    const numbered = /^\d{1,2}[.)]\s+\S/.test(line) && line.length <= 120 && !/[.،,;؛]\**$/.test(line) && !!nextText(i) && !/^\s*\d{1,2}[.)]/.test(nextText(i))
      && (/[:：]\**$/.test(line) ? ITEM.test(nextText(i)) : alone && !(lines[i + 1] || "").trim() && !ITEM.test(nextText(i)));
    if (marks || (alone && BOLD_LINE.test(line) && nextText(i)) || plain || numbered) {
      const head = (marks ? marks[2] : line).replace(/^\d{1,2}[.)]\s+/, "").replace(/\*\*/g, "").replace(/\s*[:：]\s*$/, "").replace(/^هذا التخصص\s*[:：]\s*/, "").trim();
      blocks.push({ head, level: marks ? Math.max(2, Math.min(4, marks[1].length)) : 3, lines: [] });
    } else blocks[blocks.length - 1].lines.push(line);
  });
  return blocks;
}

/** One section of the page: `field` decides what belongs in it, `said` is what the page has shown before it. */
export function sectionText(raw: unknown, field: string, said: Said = new Said(), year = seoYear()): string {
  const fees = FEE_FIELDS.has(field);
  const blocks = blocksOf(thisProgramme(plainMarks(storedText(raw))));
  const kept: Block[] = [];
  for (const b of blocks) {
    if (!fees && b.head && FEE_HEAD.test(b.head)) continue;
    const lines: string[] = [];
    for (const line of b.lines) {
      if (!line) { lines.push(""); continue; }
      if (ITEM.test(line)) {
        if (!outdated(line, year) && !GREETING.test(line) && (fees ? FEE_WORD.test(line) : !FEE_LABEL.test(line))) lines.push(line);
        continue;
      }
      const left = sentences(line).filter((s) => !outdated(s, year) && !GREETING.test(s) && (!fees || FEE_WORD.test(s)) && !(/[.!]\**\s*$/.test(s) && said.repeats(s))).join("").trim();
      if (left) lines.push(left);
    }
    // "…the following:" without what followed it.
    const out = lines.filter((l, i) => {
      if (!/[:：]\**$/.test(l)) return true;
      if (!fees && !ITEM.test(l) && FEE_HEAD.test(l)) return false;
      const next = lines.slice(i + 1).find(Boolean);
      return !!next && (ITEM.test(l) ? ITEM.test(next) : ITEM.test(next) || !/[:：]\**$/.test(next));
    });
    const text = out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (text || b.head) kept.push({ ...b, lines: text ? [text] : [] });
  }
  // A heading stays while there is text under it, or a smaller heading with text.
  const full = kept.filter((b, i) => b.lines.length || (b.level < 3 && kept.slice(i + 1).some((x, j, rest) => x.lines.length && x.level > b.level && rest.slice(0, j).every((y) => y.level > b.level))));
  // The section has a heading of its own: the first one in the text says the same again.
  if (full.length && full[0].head) full[0] = { ...full[0], head: "" };
  const text = full.map((b) => [b.head && !fees ? `### ${b.head}` : "", ...b.lines].filter(Boolean).join("\n")).filter(Boolean).join("\n\n");
  return text.replace(/\n{3,}/g, "\n\n").trim();
}

/** All sections of one page, in the page's order, so that a later section does not repeat an earlier one. */
export function programTexts(raw: Partial<Record<ProgramTextField, unknown>>, year = seoYear()): Partial<Record<ProgramTextField, string>> {
  const said = new Said();
  const out: Partial<Record<ProgramTextField, string>> = {};
  for (const f of PROGRAM_TEXT_ORDER) if (raw[f] != null && raw[f] !== "") out[f] = sectionText(raw[f], f, said, year);
  return out;
}

/** A title or a button text: some are stored with a whole article in them. Only a short first line counts, without prices. */
export function shortText(raw: unknown, max: number, year = seoYear()): string {
  const first = thisProgramme(plainMarks(storedText(raw))).split("\n").map((l) => l.trim()).find(Boolean) || "";
  const line = first.replace(/^#{1,6}\s+/, "").replace(/\*\*/g, "").replace(/\s*[:：]$/, "").trim();
  return line && line.length <= max && !outdated(line, year) ? line : "";
}

/** The questions of a programme that are still true. */
export function currentQuestions<T extends { question: string; answer: string }>(faqs: T[], year = seoYear()): T[] {
  return faqs.filter((f) => !outdated(f.question, year) && !sentences(f.answer).some((s) => outdated(s, year)));
}

// ── Questions ──────────────────────────────────────────────────────────────

export interface ProgramQuestionFacts {
  name: string; university: string; degree?: string | null; language?: string | null;
  price?: number | null; discountedPrice?: number | null; cashPrice?: number | null; currency?: string | null;
  deposit?: number | null; prepFee?: number | null;
  scholarship?: { price: number; currency?: string | null; annualFee?: number | null; allInclusive?: boolean } | null;
}
export interface TextQuestion { question: string; answer: string }

/** What students ask first, answered from the programme's row. Arabic, English and Turkish. */
export function programQuestions(f: ProgramQuestionFacts, locale: string): TextQuestion[] {
  if (!["ar", "en", "tr"].includes(locale) || !f.name || !f.university || !(Number(f.price) > 0)) return [];
  const l = locale as SeoLocale, m = (v: number, c = f.currency) => seoMoney(v, c, l);
  const low = bestPrice(f), whole = isWholeProgrammePrice(f.degree), s = f.scholarship;
  const lang = /\d/.test(f.language || "") ? "" : studyLanguage(f.language, l).replace(/^ب/, "");
  const deposit = Number(f.deposit) > 0 ? m(f.deposit!) : "", prep = Number(f.prepFee) > 0 ? m(f.prepFee!) : "";
  const school = degreeKey(f.degree) === "bachelor";
  const out: TextQuestion[] = [];
  const add = (question: string, ...answer: Array<string | false | null | undefined | 0>) => out.push({ question, answer: answer.filter(Boolean).join(" ") });
  if (l === "ar") {
    add(`كم رسوم ${f.name} في ${f.university}؟`, `الرسوم ${m(f.price!)} ${whole ? "للبرنامج كله" : "في السنة"}${low ? `، و${low.why === "cash" ? "بالدفع النقدي" : "بعد الخصم"} ${m(low.value)}` : ""}.`,
      s && `وبالمنحة ${m(s.price, s.currency)} لكل سنوات الدراسة${s.allInclusive ? " شاملة كل الرسوم" : s.annualFee ? ` + ${m(s.annualFee, s.currency)} رسوم سنوية` : ""}، حسب المقاعد المتاحة.`);
    if (school) add("ما أقل معدل للقبول؟", "60% في الثانوية. القرار للجامعة، وقد تطلب معدلًا أعلى في الطب وطب الأسنان وبعض التخصصات.");
    if (prep) add("هل أحتاج إلى سنة تحضيرية؟", `لا، إذا كانت معك شهادة${lang ? ` في ${lang}` : " لغة"} تقبلها الجامعة أو نجحت في اختبار اللغة عندها. وإلا تدرس سنة تحضيرية رسومها ${prep}.`);
    if (deposit) add("كم أدفع لتثبيت المقعد؟", `العربون ${deposit}، ويُدفع بعد وصول القبول المبدئي.`);
  } else if (l === "tr") {
    add(`${f.university} ${f.name} ücreti ne kadar?`, `Ücret ${whole ? "programın tamamı için" : "yıllık"} ${m(f.price!)}${low ? `, ${low.why === "cash" ? "peşin ödemede" : "indirimle"} ${m(low.value)}` : ""}.`,
      s && `Bursla tüm eğitim yılları için ${m(s.price, s.currency)}${s.annualFee ? ` + yıllık ${m(s.annualFee, s.currency)}` : ""}; kontenjan sınırlıdır.`);
    if (school) add("Kabul için en düşük not ortalaması nedir?", "Lise ortalaması en az %60. Karar üniversitenindir; tıp, diş hekimliği ve bazı bölümler daha yüksek ortalama isteyebilir.");
    if (prep) add("Hazırlık sınıfı zorunlu mu?", `Üniversitenin kabul ettiği bir dil belgeniz varsa veya dil sınavını geçerseniz hayır. Aksi halde hazırlık yılı ücreti ${prep}.`);
    if (deposit) add("Kayıt için ne kadar ön ödeme yapılır?", `Ön ödeme ${deposit}; ön kabulden sonra ödenir.`);
  } else {
    add(`How much does ${f.name} cost at ${f.university}?`, `Tuition is ${m(f.price!)} ${whole ? "for the whole programme" : "per year"}${low ? `, or ${m(low.value)} ${low.why === "cash" ? "paid in cash" : "after discount"}` : ""}.`,
      s && `With the scholarship it is ${m(s.price, s.currency)} for all study years${s.allInclusive ? ", all fees included" : s.annualFee ? ` plus ${m(s.annualFee, s.currency)} in yearly fees` : ""}, while seats last.`);
    if (school) add("What is the lowest grade for admission?", "60% in high school. The university decides, and may ask for a higher grade for medicine, dentistry and some other majors.");
    if (prep) add("Do I need a preparatory year?", `Not if you have a${lang ? `n accepted ${lang}` : " language"} certificate${lang ? "" : " the university accepts"} or pass the university's language exam. Otherwise the preparatory year costs ${prep}.`);
    if (deposit) add("How much do I pay to keep my seat?", `The deposit is ${deposit}, paid after the initial acceptance arrives.`);
  }
  return out;
}

// Stored questions that the live ones answer.
const ANSWERED_LIVE = /رسوم|تكلفة|تكاليف الدراسة|سعر|كم (?:تكلف|يكلف|تبلغ|يبلغ|المبلغ)|عربون|وديعة|إيداع|دفعة أولى|تحضيري|معدل|منح[ةا]|tuition|\bfees?\b|\bcost|\bprice|deposit|prep(?:aratory)?\b|grade|\bgpa\b|average|scholarship|ücret(?!siz)|maliyet|fiyat|depozito|hazırlık|ortalama|\bburs/i;
/** The live questions first, then the stored ones that are still true and not answered yet. */
export function programFaqs(f: ProgramQuestionFacts, stored: TextQuestion[], locale: string, max = 8): TextQuestion[] {
  const live = programQuestions(f, locale);
  return [...live, ...currentQuestions(stored).filter((q) => !(live.length && ANSWERED_LIVE.test(q.question)))].slice(0, max);
}

/** The stored questions of one language. */
export function storedQuestions(faqs: unknown, locale: string): TextQuestion[] {
  return (Array.isArray(faqs) ? faqs : []).map((q: any) => ({ question: storedText(q?.question?.[locale]).trim(), answer: storedText(q?.answer?.[locale]).trim() })).filter((q) => q.question && q.answer);
}
