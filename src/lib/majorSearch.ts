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
export interface MajorSynonym { base_major: string; synonyms: string[] | null }

const TURKISH: Record<string, string> = { ı: 'i', İ: 'i', ş: 's', ğ: 'g', ç: 'c', ö: 'o', ü: 'u', â: 'a', î: 'i' };
/** Words people add around a major. */
const FILLER = new Set(['تخصص', 'قسم', 'كليه', 'دراسه', 'ادرس', 'اريد', 'عايز', 'بدي', 'جامعه', 'منحه', 'بكالوريوس', 'ماجستير', 'دكتوراه', 'دبلوم', 'program', 'department', 'faculty', 'study', 'of', 'and', 'the', 've', 'bolumu']);

export const normalizeMajor = (text: string): string =>
  (text || '')
    .toLowerCase()
    // Arabic letters first: NFKD would split "أ" into two characters.
    .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0655\u0670\u0640]/g, '')
    .replace(/[ıİşğçöüâî]/g, (c) => TURKISH[c] ?? c)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Different words for the same thing in our department names. */
const SAME: Record<string, string> = {
  كمبيوتر: 'حاسوب', حاسب: 'حاسوب', حاسبات: 'حاسوب', حاسوبيه: 'حاسوب', محاماه: 'قانون', محامي: 'قانون', فندقه: 'فنادق', صيدليه: 'صيدله', سيبرانيه: 'سيبراني',
};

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

export function findDepartments(term: string, synonyms: MajorSynonym[] | null | undefined, departments: string[]): string[] {
  const typed = words(term).filter((w) => !FILLER.has(w));
  if (typed.length === 0) return [];
  const key = typed.join(' ');
  const list = departments.map((d) => ({ d, w: words(d.replace(/\([^)]*\)/g, ' ')) }));
  const allWords = (q: string[], hit: (a: string, b: string) => boolean) =>
    list.filter(({ w }) => q.every((t) => w.some((x) => hit(t, x)))).map(({ d }) => d);

  const found = new Set<string>();
  // One short word ("طب") means the department itself; its longer namesakes come through the synonym list.
  if (typed.length > 1 || typed[0].length >= 4) allWords(typed, wordHit).forEach((d) => found.add(d));
  else list.filter(({ w }) => w.join(' ') === key).forEach(({ d }) => found.add(d));

  for (const s of synonyms ?? []) {
    const group = [s.base_major, ...(s.synonyms ?? [])].filter(Boolean).map((x) => words(x));
    if (!group.some((g) => g.join(' ') === key)) continue;
    for (const g of group) {
      if (g.join(' ') === key && g.length === 1 && g[0].length < 4) continue;
      if (g.length > 1) allWords(g, wordHit).forEach((d) => found.add(d));
      else list.filter(({ w }) => w.length === 1 && wordHit(g[0] ?? '', w[0])).forEach(({ d }) => found.add(d));
    }
  }
  if (found.size === 0) allWords(typed, near).forEach((d) => found.add(d));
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
    const hits = findDepartments(v, synonyms, departments);
    if (hits.length) hits.forEach((d) => out.add(d)); else unknown.push(v);
  }
  return { departments: [...out], unknown };
}

/** ILIKE pattern of the typed words that ignores the same spelling differences ("_" stands for any one letter). */
export const majorPattern = (term: string): string =>
  '%' + term.replace(/[^\p{L}\p{N} ]+/gu, ' ').trim().split(/\s+/)
    .map((w) => (/^ال\p{L}{2,}/u.test(w) ? w.slice(2) : w).replace(/[اأإآىيةهؤئء]/g, '_')).join('%') + '%';
