import { offerCaption, offerWords, type OfferLang } from './shared/offerSheet';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { isRTL, lang, loc, locCols, t, tv } from './i18n';
import { findScholarships, majorPattern, rankPrograms, readSearch, universityFits, universityNames, type MajorSynonym, type RankRow, type SearchLists, type SearchUniversity } from './majorSearch';
import { supabase } from './supabase';

export interface Program {
  id: string;
  university_id?: string | null;
  description_en?: string | null;
  name: string;
  name_en: string | null;
  degree: string | null;
  language: string | null;
  duration: number | null;
  price: number | null;
  discounted_price: number | null;
  cash_price: number | null;
  price_currency: string | null;
  tuition_term: string | null;
  has_scholarship: boolean | null;
  scholarship_percentage: number | null;
  faculty: string | null;
  country: string | null;
  city_en: string | null;
  description: string | null;
  requirements: string | null;
  deposit_fee: number | null;
  prep_school_fee: number | null;
  slug: string | null;
  scholarship_programs?: { scholarships: RawScholarship | null }[] | null;
  universities: { id: string; name: string; name_en: string | null; city: string | null; country: string | null; logo_url: string | null; slug: string | null; cover_image_url?: string | null } | null;
}

interface RawScholarship { id: string; is_active: boolean | null; original_price: number | null; discounted_price: number | null; currency: string | null; tags: string[] | null; language?: string | null }
export interface ProgramScholarship { id: string; price: number; original: number | null; currency: string; annualFee: number | null; allInclusive: boolean }

const LANG_WORDS = [/عرب|arab/i, /[إا]نجليزي|english|ingiliz/i, /ترك|turk|türk/i];
function languageFit(offer?: string | null, program?: string | null): number {
  const s = LANG_WORDS.filter((r) => r.test(offer || ''));
  const q = LANG_WORDS.filter((r) => r.test(program || ''));
  if (!s.length || !q.length) return 1;
  if (!q.some((r) => s.includes(r))) return 0;
  return s.length === q.length ? 2 : 1;
}

/** The programme's scholarship: one total for all study years. With several, the cheapest one. Tags: annual_fee:890, all_inclusive. */
export function programScholarship(p: Program): ProgramScholarship | null {
  let best: ProgramScholarship | null = null;
  let bestFit = -1;
  for (const { scholarships: x } of p.scholarship_programs || []) {
    if (!x || x.is_active === false || !x.discounted_price) continue;
    // An offer written for the programme's own language comes before a general one or one for another language.
    const fit = languageFit(x.language, p.language);
    // Another teaching language: that price is not this programme's.
    if (fit === 0) continue;
    if (best && (fit < bestFit || (fit === bestFit && best.price <= x.discounted_price))) continue;
    bestFit = fit;
    const fee = (x.tags || []).map((k) => /^annual_fee:(\d+)$/.exec(k)?.[1]).find(Boolean);
    best = {
      id: x.id, price: x.discounted_price, currency: x.currency || 'USD', annualFee: fee ? Number(fee) : null, allInclusive: !!x.tags?.includes('all_inclusive'),
      original: x.original_price && x.original_price > x.discounted_price ? x.original_price : null,
    };
  }
  return best;
}

/** "€4,000 for all study years + €990 yearly fees" */
export function scholarshipTerms(x: ProgramScholarship): string {
  const extra = x.annualFee ? ` ${t('+ {0} رسوم سنوية', money(x.annualFee, x.currency))}` : x.allInclusive ? ` (${t('شاملة كل الرسوم')})` : '';
  return `${t('{0} لكل سنوات الدراسة', money(x.price, x.currency))}${extra}`;
}

export interface University {
  id: string;
  features?: unknown;
  accreditations?: unknown;
  students_count?: number | null;
  website_url?: string | null;
  description_en?: string | null;
  name: string;
  name_en: string | null;
  country: string;
  city: string;
  logo_url: string | null;
  min_price: number | null;
  max_price: number | null;
  majors_count: number | null;
  ranking: number | null;
  established_year: number | null;
  discount_percentage: number | null;
  language: string | null;
  slug: string | null;
  country_slug?: string | null;
  internal_priority?: string | null;
  description: string | null;
  cover_image_url?: string | null;
}

export interface ProgramFilters {
  search: string;
  /** Each of these takes several choices; an empty list means all. */
  country: string[];
  degree: string[];
  language: string[];
  maxPrice: number | null;
  /** One university fixed by the screen (the website's apply form). */
  universityId?: string | null;
  universities?: { id: string; label: string }[];
  scholarshipOnly?: boolean;
  /** Specialisations picked from the full list (a field of study or a whole faculty). */
  topics?: Topic[];
}
export interface Topic { kind: 'field' | 'faculty'; id: string; label: string }


export const DEGREES = ['بكالوريوس', 'دبلوم', 'ماجستير مع أطروحة', 'ماجستير بدون أطروحة', 'دكتوراه'];
export const LANGUAGES = ['تركي', 'إنجليزي', '30% إنجليزي', 'عربي'];
export const PRICE_CAPS = [2000, 3000, 5000, 8000, 12000];

const PROGRAM_SELECT = `id, name, name_en${locCols('name', 'description')}, description_en, degree, language, duration, price, discounted_price, cash_price, price_currency, tuition_term, has_scholarship, scholarship_percentage, faculty, country, city_en, description, requirements, deposit_fee, prep_school_fee, slug, university_id, universities!majors_university_id_fkey(id, name, name_en${locCols('name')}, city, country, logo_url, slug, cover_image_url, internal_priority), scholarship_programs(scholarships(id, is_active, original_price, discounted_price, currency, tags, language)), faculty_ref:faculty_canonical!majors_faculty_id_fkey(name_ar, name_en${locCols('name')})`;
const PAGE = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const UNI_COLS = `id, name, name_en${locCols('name', 'description')}, description_en, country, city, logo_url, min_price, max_price, majors_count, ranking, established_year, discount_percentage, language, slug, country_slug, internal_priority, description, cover_image_url, features, accreditations, students_count, website_url`;
const clean = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim();

/** Everything the search needs: department names, their other names, and the universities with the core ones first. */
type ListedUniversity = SearchUniversity & { country: string | null; internal_priority: string | null };
let searchLists: Promise<SearchLists & { universities: ListedUniversity[] }> | null = null;
const LISTS_KEY = `studylim.search.v1:${lang}`;
/** The lists of yesterday serve the first search at once; older than six hours, new ones are fetched behind it. */
export const loadSearchLists = () => (searchLists ??= (async () => {
  try {
    const kept = JSON.parse((await AsyncStorage.getItem(LISTS_KEY)) || 'null') as { at: number; lists: SearchLists & { universities: ListedUniversity[] } } | null;
    if (kept?.lists?.departments?.length && Date.now() - kept.at < 48 * 3600_000) {
      if (Date.now() - kept.at > 6 * 3600_000) setTimeout(() => { fetchSearchLists().then((l) => { searchLists = Promise.resolve(l); }).catch(() => undefined); }, 3000);
      return kept.lists;
    }
  } catch { /* unreadable: fetch */ }
  return fetchSearchLists();
})().catch((e) => { searchLists = null; throw e; }));

async function fetchSearchLists(): Promise<SearchLists & { universities: ListedUniversity[] }> {
  const page = (n: number) => supabase.rpc('get_distinct_major_departments').order('department').range(n * 1000, n * 1000 + 999);
  const [d, d2, syn, uni] = await Promise.all([
    page(0), page(1), // about 1,400 names; the server returns at most 1,000 rows a time
    supabase.from('ai_major_synonyms').select('base_major, synonyms').eq('is_active', true),
    supabase.from('universities').select(`id, slug, name, name_en, name_tr${lang === 'ar' || lang === 'en' || lang === 'tr' ? '' : `, name_${lang}`}, city, country, country_slug, internal_priority`).order('internal_priority', { ascending: true, nullsFirst: false }).order('name').limit(500),
  ]);
  // Kept for hours, so half an answer must never be kept as the whole list.
  const broken = [d, d2, syn, uni].find((r) => r.error);
  if (broken) throw broken.error;
  const lists = {
    departments: ([...(d.data || []), ...(d2.data || [])] as { department: string | null }[]).map((x) => x.department).filter(Boolean) as string[],
    synonyms: (syn.data || []) as MajorSynonym[],
    universities: (uni.data || []) as unknown as ListedUniversity[],
  };
  AsyncStorage.setItem(LISTS_KEY, JSON.stringify({ at: Date.now(), lists })).catch(() => undefined);
  return lists;
}

export const useSearchLists = (enabled = true) => useQuery({ queryKey: ['search-lists'], enabled, staleTime: Infinity, queryFn: loadSearchLists });

/** Ids of the universities a typed name means, in any spelling. */
export const universityIdsOf = async (typed: string): Promise<string[]> => (await loadSearchLists()).universities.filter((u) => universityFits(u, typed)).map((u) => u.id);

const MAX_NAMED = 45;
/** The words that found nothing, for the team's list on the website (Programmes page). Never a phone number or an address. */
const missed = new Set<string>();
let missedTimer: ReturnType<typeof setTimeout> | undefined;
const logMissed = (typed: string) => {
  const text = typed.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (__DEV__ || text.length < 2 || missed.has(text) || /\d{5,}|[٠-٩]{5,}|@/.test(text)) return;
  // Only what the student stopped at, not every half-written word on the way.
  clearTimeout(missedTimer);
  missedTimer = setTimeout(() => {
    missed.add(text);
    void supabase.from('web_vitals_history').insert({ metric_name: 'search_zero', metric_value: 0, rating: lang, page_url: `/app/programs?q=${text}`, device_type: 'app' }).then(() => undefined, () => undefined);
  }, 2500);
};

const NAME_COLS = ['name', 'name_en', 'name_tr', 'name_ru', 'name_fa', 'name_tk', 'name_uz'];
/** A major outside our lists, in any of the seven languages: the departments of the programmes that carry the name. */
async function departmentsNamed(term: string): Promise<string[]> {
  const like = majorPattern(term);
  if (like.length < 5) return [];
  const { data } = await supabase.from('majors').select('department').eq('status', 'open').or(NAME_COLS.map((c) => `${c}.ilike.${like}`).join(',')).limit(500);
  return [...new Set((data || []).map((x) => (x as { department: string | null }).department).filter(Boolean) as string[])];
}

/** The filters and the typed text ("اسنان تركي البيروني") on any query of programmes. Null = nothing can match. */
async function programQuery(f: ProgramFilters): Promise<((select: string, count?: boolean) => any) | null> {
  const term = clean(f.search);
  const lists = term || f.country.length ? await loadSearchLists() : null;
  const m = term && lists ? readSearch(f.search, lists) : null;
  let ids: string[] | null = null;
  const only = (next: string[]) => { ids = ids ? ids.filter((x) => next.includes(x)) : next; };
  if (f.universityId) only([f.universityId]);
  if (f.universities?.length) only(f.universities.map((u) => u.id));
  if (f.country.length && lists) only((lists.universities as ListedUniversity[]).filter((u) => f.country.includes(u.country || '')).map((u) => u.id));
  if (m && lists) {
    if (m.universityIds.length) only(m.universityIds);
    if (m.cities.length) only(lists.universities.filter((u) => m.cities.includes(u.city || '')).map((u) => u.id));
    if (m.country) only(lists.universities.filter((u) => u.country_slug === m.country).map((u) => u.id));
  }
  if (ids && !(ids as string[]).length) return null;
  const grants = !!f.scholarshipOnly || !!m?.scholarship;
  const departments = m?.departments.length ? m.departments : m?.major ? await departmentsNamed(m.major) : [];
  return (select, count) => {
    let q = supabase.from('majors').select(grants ? select.replace(/scholarship_programs\(scholarships\(/, 'scholarship_programs!inner(scholarships!inner(') : select, count ? { count: 'exact' } : undefined).eq('status', 'open') as any;
    if (grants) q = q.eq('scholarship_programs.scholarships.is_active', true);
    if (departments.length && departments.length <= MAX_NAMED) q = q.in('department', departments);
    else if (m?.major) {
      // A wide word ("هندسة" is in 80 departments) or a major we do not list: look for the words themselves.
      const like = majorPattern(m.major);
      if (like.length > 3) q = q.or([...NAME_COLS, 'department'].map((c) => `${c}.ilike.${like}`).join(','));
    }
    if (f.degree.length) q = q.in('degree', f.degree); else if (m?.degrees.length) q = q.in('degree', m.degrees);
    if (f.language.length) q = q.in('language', f.language); else if (m?.languages.length) q = q.in('language', m.languages);
    if (f.maxPrice) q = q.lte('price', f.maxPrice);
    if (f.topics?.length) {
      const of = (kind: 'field' | 'faculty') => f.topics!.filter((x) => x.kind === kind).map((x) => x.id);
      q = q.or([['field_id', of('field')] as const, ['faculty_id', of('faculty')] as const].filter(([, l]) => l.length).map(([c, l]) => `${c}.in.(${l.join(',')})`).join(','));
    }
    if (ids) q = q.in('university_id', ids);
    return q;
  };
}

const RANK_COLS = 'id, degree, price, discounted_price, cash_price, universities!majors_university_id_fkey(internal_priority), scholarship_programs(scholarships(is_active))';
type RankSource = { id: string; degree: string | null; price: number | null; discounted_price: number | null; cash_price: number | null; universities: { internal_priority: string | null } | null; scholarship_programs: { scholarships: { is_active: boolean | null } | null }[] | null };
const RANKED = 3000;
const ranked = new Map<string, { at: number; ids: Promise<string[] | null> }>();
/** Every id the filters give, best first: bachelor, the core universities, a scholarship, the price. Null = too many to sort here. */
const rankedIds = (f: ProgramFilters): Promise<string[] | null> => {
  const key = JSON.stringify(f), had = ranked.get(key);
  if (had && Date.now() - had.at < 5 * 60_000) return had.ids;
  const ids = (async () => {
    const make = await programQuery(f);
    if (!make) return [];
    const page = (from: number, count = false) => make(RANK_COLS, count).order('id').range(from, from + 999);
    const first = await page(0, true);
    if (first.error) throw first.error;
    if ((first.count ?? 0) > RANKED) return null;
    const more = await Promise.all(Array.from({ length: Math.max(0, Math.ceil((first.count ?? 0) / 1000) - 1) }, (_, i) => page((i + 1) * 1000)));
    const broken = more.find((r) => r.error);
    if (broken) throw broken.error;
    const rows = [first, ...more].flatMap((r) => (r.data || []) as RankSource[]).map((r): RankRow => ({
      id: r.id, degree: r.degree, priority: r.universities?.internal_priority, grant: !!r.scholarship_programs?.some((x) => x.scholarships?.is_active), price: r.cash_price || r.discounted_price || r.price,
    }));
    if (!rows.length && f.search.trim()) logMissed(f.search);
    return rankPrograms(rows).map((r) => r.id);
  })();
  ranked.set(key, { at: Date.now(), ids });
  ids.catch(() => ranked.delete(key));
  if (ranked.size > 30) ranked.delete([...ranked.keys()][0]);
  return ids;
};

/** The best programmes for a typed text and filters, `limit` at a time. */
export async function findPrograms(f: ProgramFilters, from = 0, limit = PAGE): Promise<Program[]> {
  clearTimeout(missedTimer);
  const filtered = !!(f.search.trim() || f.country.length || f.universityId || f.universities?.length || f.topics?.length || f.scholarshipOnly || f.maxPrice || (f.degree.length && f.language.length));
  const ids = filtered ? await rankedIds(f) : null;
  if (ids) {
    const wanted = ids.slice(from, from + limit);
    if (!wanted.length) return [];
    const { data, error } = await supabase.from('majors').select(PROGRAM_SELECT).in('id', wanted);
    if (error) throw error;
    const byId = new Map(((data || []) as unknown as Program[]).map((p) => [p.id, p]));
    return wanted.map((id) => byId.get(id)).filter(Boolean) as Program[];
  }
  const make = await programQuery(f);
  if (!make) return [];
  const { data, error } = await make(PROGRAM_SELECT).order('degree').order('universities(internal_priority)', { ascending: true, nullsFirst: false }).order('discounted_price', { ascending: true, nullsFirst: false }).order('id').range(from, from + limit - 1);
  if (error) throw error;
  return (data || []) as unknown as Program[];
}

export function useCountries() {
  return useQuery({
    queryKey: ['catalog-countries'],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data, error: failed286 } = await supabase.from('universities').select('country').limit(1000);
      if (failed286) throw failed286;
      const counts = new Map<string, number>();
      for (const r of (data || []) as { country: string }[]) counts.set(r.country, (counts.get(r.country) || 0) + 1);
      return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    },
  });
}

/** The typed text once the finger rests: one search per word, not one per letter. */
export function useSettled(text: string, ms = 350): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => { const id = setTimeout(() => setSettled(text), text ? ms : 0); return () => clearTimeout(id); }, [text, ms]);
  return settled;
}

export function usePrograms(typed: ProgramFilters) {
  const search = useSettled(typed.search);
  const f = { ...typed, search };
  return useInfiniteQuery({
    queryKey: ['programs', f],
    initialPageParam: 0,
    staleTime: 5 * 60_000,
    queryFn: ({ pageParam }) => findPrograms(f, pageParam),
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
  });
}

export interface TopicOption { kind: 'field' | 'faculty'; id: string; name_ar: string | null; name_en: string | null; programs: number; label: string }

/** Every specialisation and faculty that has programs, with counts (for the picker). */
export function useTaxonomy() {
  return useQuery({
    queryKey: ['catalog-taxonomy', lang],
    staleTime: 6 * 3600_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('catalog_taxonomy');
      if (error) throw error;
      // Names in the app language (the RPC returns Arabic and English only).
      const names = new Map<string, string>();
      if (lang !== 'ar' && lang !== 'en') {
        const [f, s] = await Promise.all([
          supabase.from('faculty_canonical').select(`id, name_${lang}`),
          supabase.from('fields_of_study').select(`id, name_${lang}`),
        ]);
        for (const r of [...(f.data || []), ...(s.data || [])] as unknown as Record<string, string | null>[]) {
          const v = r[`name_${lang}`];
          if (r.id && v) names.set(r.id, v);
        }
      }
      return ((data || []) as TopicOption[])
        .map((x) => ({ ...x, programs: Number(x.programs), label: (lang === 'ar' ? x.name_ar : names.get(x.id) || x.name_en) || x.name_ar || x.name_en || '' }))
        .sort((a, b) => b.programs - a.programs);
    },
  });
}

export function useProgram(id: string) {
  return useQuery({
    queryKey: ['program', id],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      // Links from the website carry the slug instead of the id.
      const { data, error } = await supabase.from('majors').select(PROGRAM_SELECT).eq(UUID.test(id) ? 'id' : 'slug', id).limit(1).maybeSingle();
      if (error) throw error;
      return data as unknown as Program | null;
    },
  });
}

export function useUniversities(search: string, country: string | null) {
  return useQuery({
    queryKey: ['universities', country],
    staleTime: 10 * 60_000,
    // The typed name is looked up in the rows already here: any spelling finds the university.
    select: useCallback((rows: University[]) => (search.trim() ? rows.filter((u) => universityFits(u, search)) : rows), [search]),
    queryFn: async () => {
      let q = supabase.from('universities').select(UNI_COLS)
        .order('internal_priority', { ascending: true, nullsFirst: false }).order('name').limit(200);
      if (country) q = q.eq('country', country);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as University[];
    },
  });
}

export function useUniversity(id: string) {
  return useQuery({
    queryKey: ['university', id],
    queryFn: async () => {
      const { data, error: failed376 } = await supabase.from('universities').select(UNI_COLS).eq(UUID.test(id) ? 'id' : 'slug', id).limit(1).maybeSingle();
      if (failed376) throw failed376;
      return data as unknown as University | null;
    },
  });
}

export interface Scholarship {
  id: string; title: string; country: string; discount_percentage: number; deadline: string | null; degree: string | null; language: string | null;
  original_price: number | null; discounted_price: number | null; currency: string | null; tags?: string[] | null; short_description: string | null; badge_text: string | null; card_image_url?: string | null;
  universities: { id?: string; name: string; name_en?: string | null; cover_image_url?: string | null; logo_url?: string | null } | null;
  university_id?: string | null;
  /** Departments of the programmes it covers; kept by the database. */
  departments?: string[] | null;
}

export const SCH_COLS = `id, title, title_en${locCols('title')}, country, discount_percentage, deadline, degree, language, original_price, discounted_price, currency, tags, departments, short_description, badge_text, card_image_url, university_id, universities(id, slug, name, name_en, name_tr${lang === 'tr' ? '' : locCols('name')}, cover_image_url, logo_url, internal_priority)`;

/** By the programmes each scholarship covers, never by its written title: the same answer in every language. */
export const filterScholarships = (rows: Scholarship[], typed: string, lists: SearchLists): Scholarship[] => findScholarships(rows, typed, lists, (x) => ({
  universityId: x.university_id || x.universities?.id, language: x.language, degree: x.degree, country: x.country, departments: x.departments,
  texts: [x.title, (x as { title_en?: string | null }).title_en, x.language, x.degree, x.country, ...universityNames(x.universities)],
}));

export function useScholarships(search: string) {
  const lists = useSearchLists(!!search.trim()).data;
  return useQuery({
    queryKey: ['scholarships'],
    staleTime: 10 * 60_000,
    select: useCallback((rows: Scholarship[]) => (search.trim() && lists ? filterScholarships(rows, search, lists) : rows), [search, lists]),
    queryFn: async () => {
      const { data, error } = await supabase.from('scholarships').select(SCH_COLS)
        .eq('is_active', true).order('priority', { ascending: false }).limit(200);
      if (error) throw error;
      return (data || []) as unknown as Scholarship[];
    },
  });
}

export function useProgramsByIds(ids: string[]) {
  return useQuery({
    queryKey: ['programs-by-id', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('majors').select(PROGRAM_SELECT).in('id', ids);
      if (error) throw error;
      const rows = (data || []) as unknown as Program[];
      return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as Program[];
    },
  });
}

export function useUniversitiesByIds(ids: string[]) {
  return useQuery({
    queryKey: ['unis-by-id', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('universities').select(UNI_COLS).in('id', ids);
      if (error) throw error;
      return (data || []) as unknown as University[];
    },
  });
}

export interface ScholarshipDetail extends Scholarship {
  description: string | null; requirements: string | null; long_description: string | null; documents_required: unknown; notes: string | null;
  intake: string | null; start_date: string | null; seats_available: number | null; scholarship_type: string | null; city: string | null; program_id: string | null;
  majors_covered: string[] | null;
}

export function useScholarship(id: string) {
  return useQuery({
    queryKey: ['scholarship', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('scholarships')
        .select(`${SCH_COLS}, description, description_en${locCols('description', 'requirements')}, requirements, requirements_en, long_description, documents_required, notes, intake, start_date, seats_available, scholarship_type, city, program_id, majors_covered`)
        .eq(UUID.test(id) ? 'id' : 'slug', id).limit(1).maybeSingle();
      if (error) throw error;
      return data as unknown as ScholarshipDetail | null;
    },
  });
}

export function useUniversityScholarships(universityId?: string | null) {
  return useQuery({
    queryKey: ['uni-scholarships', universityId],
    enabled: !!universityId,
    queryFn: async () => {
      const { data, error: failed463 } = await supabase.from('scholarships').select(SCH_COLS).eq('is_active', true).eq('university_id', universityId as string).order('priority', { ascending: false });
      if (failed463) throw failed463;
      return (data || []) as unknown as Scholarship[];
    },
  });
}

export function useGallery(universityId?: string | null) {
  return useQuery({
    queryKey: ['uni-gallery', universityId],
    enabled: !!universityId,
    staleTime: 3600_000,
    queryFn: async () => {
      const { data, error: failed475 } = await supabase.from('university_gallery').select('id, image_url, alt_text, alt_text_en').eq('university_id', universityId as string).order('sort_order');
      if (failed475) throw failed475;
      return (data || []) as { id: string; image_url: string; alt_text: string | null; alt_text_en: string | null }[];
    },
  });
}

/* ── Formatting & offer text ── */

const CUR: Record<string, string> = { USD: '$', EUR: '€', TRY: '₺', GBP: '£' };
export function money(n: number | null | undefined, cur?: string | null) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  const sym = CUR[(cur || 'USD').toUpperCase()] || `${cur} `;
  return `${sym}${Math.round(Number(n)).toLocaleString('en-US')}`;
}

/** Bachelor and associate prices are yearly; a master's or a PhD price is one total for the whole programme. */
export const isPostgraduate = (degree?: string | null) => /ماجستير|دكتوراه/.test(degree || '');
export const feeLabel = (p: { degree?: string | null }) => (isPostgraduate(p.degree) ? t('رسوم البرنامج كله') : t('الرسوم السنوية'));
export const feeUnit = (p: { degree?: string | null }) => (isPostgraduate(p.degree) ? t('للبرنامج كله') : t('سنوياً'));

export const effectivePrice = (p: Program) => p.discounted_price || p.price;

const yrs = (n: number) => t('{0} سنوات', n);
const uniName = (p: Program) => loc(p.universities, 'name');
const cityOf = (p: Program) => tv(p.universities?.city);

export function programLine(p: Program) {
  const sch = programScholarship(p);
  const price = effectivePrice(p);
  const before = p.discounted_price && p.price && p.discounted_price < p.price ? ` (${t('بدل {0}', money(p.price, p.price_currency))})` : '';
  return `🎓 ${loc(p, 'name')}${p.degree ? ` — ${tv(p.degree)}` : ''}\n🏛 ${uniName(p)}${cityOf(p) ? ` · ${cityOf(p)}` : ''}\n🗣 ${tv(p.language) || '—'}${p.duration ? ` · ${yrs(p.duration)}` : ''}\n💰 ${money(price, p.price_currency)} ${feeUnit(p)}${before}${sch ? `\n⭐ ${t('سعر المنحة')}: ${scholarshipTerms(sch)}${sch.original ? ` (${t('بدل {0}', money(sch.original, sch.currency))})` : ''}` : ''}`;
}

export function scholarshipLine(x: Scholarship) {
  return `⭐ ${loc(x, 'title')}\n🏛 ${[loc(x.universities, 'name'), tv(x.country)].filter(Boolean).join(' · ')}\n🎓 ${[tv(x.degree), tv(x.language)].filter(Boolean).join(' · ') || '—'}\n💰 ${t('خصم {0}%', x.discount_percentage)}${x.discounted_price ? ` — ${t('{0} لكل سنوات الدراسة', money(x.discounted_price, x.currency))} ${t('بدل {0}', money(x.original_price, x.currency))}` : ''}${x.deadline ? `\n⏳ ${t('آخر موعد: {0}', x.deadline.slice(0, 10))}` : ''}`;
}

/** The major, when the whole offer is about one. */
export const oneMajor = (programs: Program[]): string | null => {
  const names = new Set(programs.map((p) => loc(p, 'name')));
  return names.size === 1 ? [...names][0] : null;
};

/** The offer as a message: written as one person to another, with the prices first in what follows. */
export function offerText(programs: Program[], _studentName?: string, scholarships: Scholarship[] = []) {
  const body = programs.map((p, i) => `${i + 1}) ${programLine(p)}`).join('\n\n');
  const sch = scholarships.length ? `${programs.length ? `\n\n— ${t('المنح المتاحة')} —\n\n` : ''}${scholarships.map((x, i) => `${i + 1}) ${scholarshipLine(x)}`).join('\n\n')}` : '';
  return `${offerCaption(lang as OfferLang, oneMajor(programs))}\n\n${body}${sch}\n\n${offerWords(lang as OfferLang).note}`;
}

const COUNTRY_SLUG: Record<string, string> = { 'تركيا': 'turkey', 'شمال قبرص': 'north-cyprus', 'قبرص': 'north-cyprus', 'ماليزيا': 'malaysia' };
const countrySlug = (c?: string | null) => (c ? COUNTRY_SLUG[c] || c.toLowerCase().replace(/\s+/g, '-') : 'turkey');
export const programUrl = (p: Program) => (p.slug ? `https://studylim.com/${lang}/programs/${countrySlug(p.universities?.country || p.country)}/${p.slug}` : null);
export const universityUrl = (u: { slug: string | null; country: string | null }) => (u.slug ? `https://studylim.com/${lang}/universities/${countrySlug(u.country)}/${u.slug}` : null);
