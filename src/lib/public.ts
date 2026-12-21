import { useQuery } from '@tanstack/react-query';
import { isRTL, lang, locCols } from './i18n';
import { supabase } from './supabase';

export const SITE = 'https://studylim.com';
export const WHATSAPP = '905555535385';
export const waLink = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
export const applyUrl = (programId?: string, universityId?: string | null) =>
  `${SITE}/${lang}/apply${programId ? `?program=${programId}&university=${universityId || ''}` : ''}`;

export interface Article { id: string; title: string; slug: string; excerpt: string | null; cover_image_url: string | null; og_image_url?: string | null; content_img?: string | null; category: string | null; published_at: string | null; reading_time_minutes: number | null; author_name: string | null }

export function useArticles(limit = 50) {
  return useQuery({
    queryKey: ['articles', limit],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('articles')
        .select(`id, title, slug, excerpt, cover_image_url, og_image_url, category, published_at, reading_time_minutes, author_name, content, title_en, excerpt_en${locCols('title', 'excerpt')}`)
        .eq('is_published', true).order('published_at', { ascending: false, nullsFirst: false }).limit(limit);
      if (error) throw error;
      // Lists only need a picture from the body, not the whole article.
      // Outside Arabic, skip articles that have no translation yet instead of showing them in Arabic.
      const rows = (data || []) as unknown as (Article & { content?: string | null } & Record<string, unknown>)[];
      return rows.filter((a) => lang === 'ar' || a[`title_${lang}`] || a.title_en).map(({ content, ...a }) => ({ ...a, content_img: firstImage(content) }));
    },
  });
}

export function useArticle(slug: string) {
  return useQuery({
    queryKey: ['article', slug],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('articles')
        .select(`id, title, slug, excerpt, content, cover_image_url, category, published_at, reading_time_minutes, author_name, faqs, title_en, content_en${locCols('title', 'content')}`)
        .eq('slug', slug).eq('is_published', true).maybeSingle();
      if (error) throw error;
      return data as (Article & { content: string | null; faqs: { question?: string; answer?: string; q?: string; a?: string }[] | null }) | null;
    },
  });
}

export interface FeaturedUni { id: string; name: string; city: string | null; country: string | null; logo_url: string | null; cover_image_url: string | null; min_price: number | null; majors_count: number | null; discount_percentage: number | null }

export function useFeaturedUniversities() {
  return useQuery({
    queryKey: ['featured-unis'],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from('universities').select(`id, name, name_en${locCols('name')}, city, country, logo_url, cover_image_url, min_price, majors_count, discount_percentage`)
        .order('is_featured', { ascending: false }).order('majors_count', { ascending: false, nullsFirst: false }).limit(12);
      return (data || []) as unknown as FeaturedUni[];
    },
  });
}

export const firstImage = (html?: string | null) => html?.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] || null;
export const articleImage = (a: { cover_image_url?: string | null; og_image_url?: string | null; content_img?: string | null }) => a.cover_image_url || a.og_image_url || a.content_img || null;

/** HTML page for an article, styled like the app (RTL, app font sizes, light/dark). */
export function articleHtml(title: string, body: string, dark: boolean) {
  const bg = dark ? '#0E1515' : '#FFFFFF', fg = dark ? '#E8F0EF' : '#0F2424', mut = dark ? '#9AB0AF' : '#647676', link = dark ? '#3FA3A0' : '#1D5A5A', line = dark ? '#263434' : '#E2E8E8';
  return `<!doctype html><html dir="${isRTL ? 'rtl' : 'ltr'}" lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;padding:16px 18px 48px;background:${bg};color:${fg};font-family:-apple-system,'Noto Naskh Arabic','Segoe UI',Tahoma,sans-serif;font-size:17px;line-height:1.85;word-wrap:break-word}
h1{font-size:24px;line-height:1.45;margin:4px 0 14px}h2{font-size:20px;margin:26px 0 8px}h3{font-size:18px;margin:20px 0 6px}
a{color:${link}}img{max-width:100%;height:auto;border-radius:12px}table{width:100%;border-collapse:collapse;font-size:15px;display:block;overflow-x:auto}
td,th{border:1px solid ${line};padding:8px}blockquote{margin:12px 0;padding:8px 14px;border-inline-start:4px solid ${link};color:${mut}}ul,ol{padding-inline-start:22px}</style></head>
<body><h1>${title.replace(/</g, '&lt;')}</h1>${body}</body></html>`;
}

export function useCatalogCounts() {
  return useQuery({
    queryKey: ['catalog-counts'],
    staleTime: 6 * 3600_000,
    queryFn: async () => {
      const head = { count: 'exact' as const, head: true };
      const [u, m, sc] = await Promise.all([
        supabase.from('universities').select('id', head),
        supabase.from('majors').select('id', head).or('is_available.is.null,is_available.eq.true'),
        supabase.from('scholarships').select('id', head).eq('is_active', true),
      ]);
      return { universities: u.count || 0, programs: m.count || 0, scholarships: sc.count || 0 };
    },
  });
}

export type LeadForm = 'program_finder' | 'contact_form' | 'homepage_lead_form';

/** Sends a form to the same lead pipeline as the website's forms (short-lived capture token, no captcha). */
export async function submitLead(form: LeadForm, payload: { name: string; phone?: string; email?: string; interest?: string; notes?: string; major_interest?: string; country_interest?: string; degree_interest?: string; context?: Record<string, unknown> }) {
  const tok = await supabase.functions.invoke('issue-capture-token', { body: { form } });
  const token = (tok.data as { token?: string } | null)?.token;
  if (!token) throw new Error('token');
  const { data, error } = await supabase.functions.invoke('public-lead-capture', {
    body: { form, token, ...payload, source_url: `app://studylim/${form}`, context: { ...(payload.context || {}), app: 'mobile', app_language: lang } },
  });
  if (error) {
    let code = '';
    try { code = (await (error as { context?: Response }).context?.json())?.error || ''; } catch { /* ignore */ }
    throw new Error(code || error.message);
  }
  return data as { ok?: boolean; lead_id?: string };
}
