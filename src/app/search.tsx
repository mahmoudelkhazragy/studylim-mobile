import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ProgramCard, UniLogo } from '@/components/Programs';
import { Cover } from '@/components/Visual';
import { Empty, Icon, Loading, SearchBar, SectionTitle, T, Tap } from '@/components/ui';
import { SCH_COLS, UNI_COLS, type Program, type Scholarship, type University } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { chevron, loc, locCols, t, tv, schTitle } from '@/lib/i18n';
import { articleImage, type Article } from '@/lib/public';
import { supabase } from '@/lib/supabase';
import { colors, radius } from '@/lib/theme';

const clean = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim();
const PROG = `id, name, name_en${locCols('name')}, degree, language, duration, price, discounted_price, price_currency, has_scholarship, scholarship_percentage, country, slug, universities!majors_university_id_fkey(id, name, name_en${locCols('name')}, city, country, logo_url)`;

/** One search across programs, universities, scholarships and articles. */
export default function Search() {
  const [q, setQ] = useState('');
  const term = clean(useDeferredValue(q));
  const r = useQuery({
    queryKey: ['global-search', term],
    enabled: term.length >= 2,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const like = `%${term}%`;
      const [p, u, sc, a] = await Promise.all([
        supabase.from('majors').select(PROG).or(`name.ilike.${like},name_en.ilike.${like},faculty.ilike.${like}`).or('is_available.is.null,is_available.eq.true').order('price', { ascending: true, nullsFirst: false }).limit(12),
        supabase.from('universities').select(UNI_COLS).or(`name.ilike.${like},name_en.ilike.${like},city.ilike.${like}`).limit(8),
        supabase.from('scholarships').select(SCH_COLS).eq('is_active', true).or(`title.ilike.${like},title_en.ilike.${like}`).limit(6),
        supabase.from('articles').select(`id, title, slug, excerpt, cover_image_url, og_image_url, category, published_at, reading_time_minutes, author_name, title_en${locCols('title')}`).eq('is_published', true).or(`title.ilike.${like},title_en.ilike.${like},excerpt.ilike.${like}`).limit(6),
      ]);
      return {
        programs: (p.data || []) as unknown as Program[],
        universities: (u.data || []) as unknown as University[],
        scholarships: (sc.data || []) as unknown as Scholarship[],
        articles: (a.data || []) as unknown as Article[],
      };
    },
  });
  const d = r.data;
  const total = d ? d.programs.length + d.universities.length + d.scholarships.length + d.articles.length : 0;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t('بحث') }} />
      <View style={{ padding: 12, paddingBottom: 4 }}><SearchBar value={q} onChange={setQ} placeholder={t('ابحث عن تخصص، جامعة، منحة أو مقال…')} /></View>
      <ScrollView contentContainerStyle={{ padding: 12, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {term.length < 2 ? <Empty icon="search" title={t('اكتب كلمتين عشان تبدأ')} hint={t('مثلاً: طب أسنان، Bahçeşehir، منحة 50%')} /> : null}
        {r.isFetching && !d ? <Loading /> : null}
        {d && !total ? <Empty icon="search" title={t('مفيش نتائج')} hint={t('جرّب كلمة تانية أو اسأل المساعد الذكي.')} /> : null}
        {d?.universities.length ? (
          <View style={{ gap: 8 }}>
            <SectionTitle>{t('الجامعات')}</SectionTitle>
            {d.universities.map((u) => (
              <Tap key={u.id} onPress={() => router.push(`/university/${u.id}`)} style={s.row}>
                <UniLogo url={u.logo_url} size={44} />
                <View style={{ flex: 1 }}><T w="semibold">{loc(u, 'name')}</T><T size={12.5} color={colors.muted}>{[tv(u.city), countryLabel(u.country)].filter(Boolean).join(' · ')}</T></View>
                <Icon name={chevron} size={18} color={colors.faint} />
              </Tap>
            ))}
          </View>
        ) : null}
        {d?.programs.length ? (
          <View style={{ gap: 8 }}>
            <SectionTitle>{t('البرامج')}</SectionTitle>
            {d.programs.map((p) => <ProgramCard key={p.id} p={p} onPress={() => router.push(`/program/${p.id}`)} />)}
            <Tap onPress={() => router.push({ pathname: '/catalog', params: { q: term } })}><T w="semibold" color={colors.brand}>{t('كل البرامج اللي فيها "{0}"', term)}</T></Tap>
          </View>
        ) : null}
        {d?.scholarships.length ? (
          <View style={{ gap: 8 }}>
            <SectionTitle>{t('المنح')}</SectionTitle>
            {d.scholarships.map((x) => (
              <Tap key={x.id} onPress={() => router.push(`/scholarship/${x.id}`)} style={s.row}>
                <View style={s.pct}><T w="bold" color="#fff">{x.discount_percentage}%</T></View>
                <View style={{ flex: 1 }}><T w="semibold" numberOfLines={2}>{schTitle(x)}</T><T size={12.5} color={colors.muted}>{loc(x.universities, 'name')}</T></View>
              </Tap>
            ))}
          </View>
        ) : null}
        {d?.articles.length ? (
          <View style={{ gap: 8 }}>
            <SectionTitle>{t('المقالات')}</SectionTitle>
            {d.articles.map((a) => (
              <Tap key={a.id} onPress={() => router.push(`/article/${a.slug}`)} style={s.row}>
                <Cover uri={articleImage(a)} seed={a.id} icon="newspaper" style={{ width: 72, height: 54, borderRadius: radius.md }} />
                <T w="semibold" size={14} numberOfLines={2} style={{ flex: 1 }}>{loc(a, 'title')}</T>
              </Tap>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  pct: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
});
