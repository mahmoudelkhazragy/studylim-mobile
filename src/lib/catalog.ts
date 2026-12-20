import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';

export interface Program {
  id: string;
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
  universities: { id: string; name: string; name_en: string | null; city: string | null; country: string | null; logo_url: string | null; slug: string | null; cover_image_url?: string | null } | null;
}

export interface University {
  id: string;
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
  description: string | null;
  cover_image_url?: string | null;
}

export interface ProgramFilters {
  search: string;
  country: string | null;
  degree: string | null;
  language: string | null;
  maxPrice: number | null;
  universityId?: string | null;
  scholarshipOnly?: boolean;
  /** Specialisation picked from the full list (a field of study or a whole faculty). */
  topic?: { kind: 'field' | 'faculty'; id: string; label: string } | null;
}

export const DEGREES = ['بكالوريوس', 'دبلوم', 'ماجستير مع أطروحة', 'ماجستير بدون أطروحة', 'دكتوراه'];
export const LANGUAGES = ['تركي', 'إنجليزي', '30% إنجليزي', 'عربي'];
export const PRICE_CAPS = [2000, 3000, 5000, 8000, 12000];

const PROGRAM_SELECT = 'id, name, name_en, degree, language, duration, price, discounted_price, cash_price, price_currency, tuition_term, has_scholarship, scholarship_percentage, faculty, country, city_en, description, requirements, deposit_fee, prep_school_fee, slug, universities!majors_university_id_fkey(id, name, name_en, city, country, logo_url, slug, cover_image_url)';
const PAGE = 30;
const clean = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim();

export function useCountries() {
  return useQuery({
    queryKey: ['catalog-countries'],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from('universities').select('country').limit(1000);
      const counts = new Map<string, number>();
      for (const r of (data || []) as { country: string }[]) counts.set(r.country, (counts.get(r.country) || 0) + 1);
      return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    },
  });
}

export function usePrograms(f: ProgramFilters) {
  return useInfiniteQuery({
    queryKey: ['programs', f],
    initialPageParam: 0,
    staleTime: 5 * 60_000,
    queryFn: async ({ pageParam }) => {
      let q = supabase.from('majors').select(PROGRAM_SELECT)
        .or('is_available.is.null,is_available.eq.true')
        .order('price', { ascending: true, nullsFirst: false })
        .range(pageParam, pageParam + PAGE - 1);
      const term = clean(f.search);
      if (term) q = q.or(`name.ilike.%${term}%,name_en.ilike.%${term}%,faculty.ilike.%${term}%,department.ilike.%${term}%`);
      if (f.degree) q = q.eq('degree', f.degree);
      if (f.language) q = q.eq('language', f.language);
      if (f.maxPrice) q = q.lte('price', f.maxPrice);
      if (f.universityId) q = q.eq('university_id', f.universityId);
      if (f.scholarshipOnly) q = q.eq('has_scholarship', true);
      if (f.topic) q = q.eq(f.topic.kind === 'field' ? 'field_id' : 'faculty_id', f.topic.id);
      if (f.country) {
        const { data: unis } = await supabase.from('universities').select('id').eq('country', f.country).limit(500);
        const ids = (unis || []).map((u: { id: string }) => u.id);
        if (!ids.length) return [];
        q = q.in('university_id', ids);
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as Program[];
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
  });
}

export interface TopicOption { kind: 'field' | 'faculty'; id: string; name_ar: string | null; name_en: string | null; programs: number }

/** Every specialisation and faculty that has programs, with counts (for the picker). */
export function useTaxonomy() {
  return useQuery({
    queryKey: ['catalog-taxonomy'],
    staleTime: 6 * 3600_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('catalog_taxonomy');
      if (error) throw error;
      return ((data || []) as TopicOption[]).map((t) => ({ ...t, programs: Number(t.programs) })).sort((a, b) => b.programs - a.programs);
    },
  });
}

export function useProgram(id: string) {
  return useQuery({
    queryKey: ['program', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('majors').select(PROGRAM_SELECT).eq('id', id).maybeSingle();
      if (error) throw error;
      return data as unknown as Program | null;
    },
  });
}

export function useUniversities(search: string, country: string | null) {
  return useQuery({
    queryKey: ['universities', search, country],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      let q = supabase.from('universities').select('id, name, name_en, country, city, logo_url, min_price, max_price, majors_count, ranking, established_year, discount_percentage, language, slug, description, cover_image_url')
        .order('is_featured', { ascending: false }).order('name').limit(200);
      const term = clean(search);
      if (term) q = q.or(`name.ilike.%${term}%,name_en.ilike.%${term}%,city.ilike.%${term}%`);
      if (country) q = q.eq('country', country);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as University[];
    },
  });
}

export function useUniversity(id: string) {
  return useQuery({
    queryKey: ['university', id],
    queryFn: async () => {
      const { data } = await supabase.from('universities').select('id, name, name_en, country, city, logo_url, min_price, max_price, majors_count, ranking, established_year, discount_percentage, language, slug, description, cover_image_url').eq('id', id).maybeSingle();
      return data as University | null;
    },
  });
}

export interface Scholarship {
  id: string; title: string; country: string; discount_percentage: number; deadline: string | null; degree: string | null; language: string | null;
  original_price: number | null; discounted_price: number | null; currency: string | null; short_description: string | null; badge_text: string | null; card_image_url?: string | null;
  universities: { name: string; cover_image_url?: string | null } | null;
}

export function useScholarships(search: string) {
  return useQuery({
    queryKey: ['scholarships', search],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      let q = supabase.from('scholarships').select('id, title, country, discount_percentage, deadline, degree, language, original_price, discounted_price, currency, short_description, badge_text, card_image_url, universities(name, cover_image_url)')
        .eq('is_active', true).order('priority', { ascending: false }).limit(200);
      const term = clean(search);
      if (term) q = q.or(`title.ilike.%${term}%,country.ilike.%${term}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as Scholarship[];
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

export const effectivePrice = (p: Program) => p.discounted_price || p.price;

export function programLine(p: Program) {
  const uni = p.universities?.name || '';
  const price = effectivePrice(p);
  const before = p.discounted_price && p.price && p.discounted_price < p.price ? ` (بدل ${money(p.price, p.price_currency)})` : '';
  return `🎓 ${p.name}${p.degree ? ` — ${p.degree}` : ''}\n🏛 ${uni}${p.universities?.city ? ` · ${p.universities.city}` : ''}\n🗣 ${p.language || '—'}${p.duration ? ` · ${p.duration} سنوات` : ''}\n💰 ${money(price, p.price_currency)} سنوياً${before}${p.has_scholarship && p.scholarship_percentage ? `\n⭐ منحة ${p.scholarship_percentage}%` : ''}`;
}

export function scholarshipLine(x: Scholarship) {
  return `⭐ ${x.title}\n🏛 ${[x.universities?.name, x.country].filter(Boolean).join(' · ')}\n🎓 ${[x.degree, x.language].filter(Boolean).join(' · ') || '—'}\n💰 خصم ${x.discount_percentage}%${x.discounted_price ? ` — ${money(x.discounted_price, x.currency)} بدل ${money(x.original_price, x.currency)}` : ''}${x.deadline ? `\n⏳ آخر موعد: ${x.deadline.slice(0, 10)}` : ''}`;
}

export function offerText(programs: Program[], studentName?: string, scholarships: Scholarship[] = []) {
  const head = `📋 عرض ${programs.length ? 'البرامج الدراسية' : 'المنح الدراسية'} من StudyLim${studentName ? `\nمُعد خصيصاً لـ: ${studentName}` : ''}`;
  const body = programs.map((p, i) => `${i + 1}) ${programLine(p)}`).join('\n\n');
  const sch = scholarships.length ? `${programs.length ? '\n\n— المنح المتاحة —\n\n' : ''}${scholarships.map((x, i) => `${i + 1}) ${scholarshipLine(x)}`).join('\n\n')}` : '';
  return `${head}\n\n${body}${sch}\n\nالأسعار سنوية وقابلة للتغيير حسب سياسة الجامعة. للتسجيل أو أي استفسار رد على الرسالة دي 🌟`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** Branded A4 HTML for expo-print → PDF. */
export function offerHtml(programs: Program[], studentName?: string, scholarships: Scholarship[] = []) {
  const rows = programs.map((p, i) => {
    const price = effectivePrice(p);
    const old = p.discounted_price && p.price && p.discounted_price < p.price ? `<s>${money(p.price, p.price_currency)}</s>` : '';
    return `<tr><td class="n">${i + 1}</td><td><b>${esc(p.name)}</b><div class="m">${esc(p.universities?.name || '')}${p.universities?.city ? ` · ${esc(p.universities.city)}` : ''}</div></td>
      <td>${esc(p.degree || '—')}</td><td>${esc(p.language || '—')}</td><td>${p.duration ? `${p.duration} سنوات` : '—'}</td>
      <td class="p">${old}<b>${money(price, p.price_currency)}</b>${p.has_scholarship && p.scholarship_percentage ? `<div class="s">منحة ${p.scholarship_percentage}%</div>` : ''}</td></tr>`;
  }).join('');
  const schRows = scholarships.map((x, i) => `<tr><td class="n">${i + 1}</td><td><b>${esc(x.title)}</b><div class="m">${esc([x.universities?.name, x.country].filter(Boolean).join(' · '))}</div></td>
      <td>${esc(x.degree || '—')}</td><td>${esc(x.language || '—')}</td><td>${x.deadline ? esc(x.deadline.slice(0, 10)) : '—'}</td>
      <td class="p"><div class="s">خصم ${x.discount_percentage}%</div>${x.discounted_price ? `${x.original_price ? `<s>${money(x.original_price, x.currency)}</s>` : ''}<b>${money(x.discounted_price, x.currency)}</b>` : ''}</td></tr>`).join('');
  const date = new Date().toISOString().slice(0, 10);
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 16mm 12mm; }
    body { font-family: -apple-system, 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif; color:#0F2424; font-size: 11pt; }
    .head { display:flex; justify-content:space-between; align-items:center; border-bottom: 3px solid #1D5A5A; padding-bottom: 10px; margin-bottom: 14px; }
    .brand { font-size: 22pt; font-weight: 800; color:#1D5A5A; letter-spacing: 1px; }
    .brand small { display:block; font-size: 9pt; color:#C8A24A; letter-spacing: 3px; }
    h1 { font-size: 15pt; margin: 0 0 4px; } .sub { color:#647676; font-size: 10pt; }
    table { width:100%; border-collapse: collapse; margin-top: 10px; }
    th { background:#1D5A5A; color:#fff; font-weight:600; padding:8px 6px; font-size: 9.5pt; text-align:right; }
    td { padding:8px 6px; border-bottom:1px solid #E2E8E8; vertical-align: top; font-size: 10pt; }
    tr:nth-child(even) td { background:#F4F7F7; }
    .n { color:#93A3A3; width: 18px; } .m { color:#647676; font-size: 9pt; margin-top: 2px; }
    .p b { color:#1D5A5A; font-size: 11pt; } .p s { color:#93A3A3; display:block; font-size: 9pt; } .s { color:#C77700; font-size: 9pt; font-weight:600; }
    .foot { margin-top: 18px; padding-top: 10px; border-top: 1px solid #E2E8E8; color:#647676; font-size: 9pt; line-height: 1.7; }
  </style></head><body>
    <div class="head"><div><h1>${programs.length ? 'عرض البرامج الدراسية' : 'عرض المنح الدراسية'}</h1><div class="sub">${studentName ? `مُعد لـ: ${esc(studentName)} · ` : ''}${date}</div></div>
      <div class="brand">STUDYLIM<small>STUDY ABROAD</small></div></div>
    ${programs.length ? `<table><thead><tr><th></th><th>البرنامج والجامعة</th><th>الدرجة</th><th>اللغة</th><th>المدة</th><th>الرسوم السنوية</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
    ${scholarships.length ? `<h2 style="font-size:13pt;margin:18px 0 0;color:#1D5A5A">المنح الدراسية</h2><table><thead><tr><th></th><th>المنحة والجامعة</th><th>الدرجة</th><th>اللغة</th><th>آخر موعد</th><th>الخصم والرسوم</th></tr></thead><tbody>${schRows}</tbody></table>` : ''}
    <div class="foot">الأسعار سنوية بالدولار ما لم يُذكر غير ذلك، وقد تتغير حسب سياسة الجامعة وقت التسجيل.<br/>
      StudyLim — studylim.com · واتساب: +90 555 553 53 85 · info@studylim.com</div>
  </body></html>`;
}

const COUNTRY_SLUG: Record<string, string> = { 'تركيا': 'turkey', 'شمال قبرص': 'north-cyprus', 'قبرص': 'north-cyprus', 'ماليزيا': 'malaysia' };
const countrySlug = (c?: string | null) => (c ? COUNTRY_SLUG[c] || c.toLowerCase().replace(/\s+/g, '-') : 'turkey');
export const programUrl = (p: Program) => (p.slug ? `https://studylim.com/ar/programs/${countrySlug(p.universities?.country || p.country)}/${p.slug}` : null);
export const universityUrl = (u: { slug: string | null; country: string | null }) => (u.slug ? `https://studylim.com/ar/universities/${countrySlug(u.country)}/${u.slug}` : null);
