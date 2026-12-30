import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProgramCard, UniLogo } from '@/components/Programs';
import { Cover } from '@/components/Visual';
import { Badge, Button, Card, Chip, Empty, Icon, Loading, SearchBar, T, Tap, type IconName } from '@/components/ui';
import { DEGREES, money, universityUrl, usePrograms, useGallery, useUniversity, useUniversityScholarships } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { isAr, lang, loc, t, tv, schTitle } from '@/lib/i18n';
import { useCampuses, useUniversityContent } from '@/lib/content';
import { FaqList, RichText } from '@/components/RichText';
import { waLink } from '@/lib/public';
import { toggleSaved, useSaved } from '@/lib/saved';
import { useAuth } from '@/lib/auth';
import { colors, radius } from '@/lib/theme';

type Tab = 'overview' | 'programs' | 'scholarships' | 'photos';

function Fact({ icon, label, value }: { icon: IconName; label: string; value?: string | number | null }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <View style={s.fact}>
      <Icon name={icon} size={18} color={colors.brand} />
      <T size={13.5} color={colors.muted} style={{ flex: 1 }}>{label}</T>
      <T w="semibold" size={14}>{String(value)}</T>
    </View>
  );
}

const list = (v: unknown) => (Array.isArray(v) ? (v as unknown[]).map(String).filter(Boolean) : []);

export default function UniversityDetail() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { session, role } = useAuth();
  const staff = !!session && role === 'staff';
  const uni = useUniversity(rawId);
  const u = uni.data;
  const id = u?.id || '';
  const [tab, setTab] = useState<Tab>('overview');
  const [search, setSearch] = useState('');
  const [degree, setDegree] = useState<string | null>(null);
  const deferred = useDeferredValue(search);
  const q = usePrograms({ search: deferred, degree: degree ? [degree] : [], universityId: id || '00000000-0000-0000-0000-000000000000', country: [], language: [], maxPrice: null });
  const sch = useUniversityScholarships(id || null);
  const gal = useGallery(id || null);
  const ucq = useUniversityContent(id || null);
  const uc = ucq.data, campuses = useCampuses(id || null).data;
  const saved = useSaved();
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);

  if (uni.isLoading) return <Loading />;
  if (!u) return <Empty icon="business-outline" title={t('الجامعة غير موجودة')} />;
  const url = universityUrl(u);
  const name = loc(u, 'name');
  const desc = isAr ? loc(u, 'description') : (loc(u, 'description') !== (u as { description?: string | null }).description ? loc(u, 'description') : '');
  const photos = gal.data || [];
  const tabs: [Tab, string][] = [['overview', t('نظرة عامة')], ['programs', t('البرامج')], ['scholarships', t('المنح')], ...(photos.length ? [['photos', t('الصور')] as [Tab, string]] : [])];
  const isSaved = saved.universities.includes(u.id);

  const header = (
    <View>
      <Cover uri={u.cover_image_url} seed={u.id} style={{ height: 190 }} overlay />
      <View style={[s.head, { marginTop: -36 }]}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <UniLogo url={u.logo_url} size={64} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w="bold" size={18}>{name}</T>
            <T size={13} color={colors.muted}>{[tv(u.city), countryLabel(u.country), u.established_year ? t('تأسست {0}', u.established_year) : null].filter(Boolean).join(' · ')}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {u.majors_count ? <Badge label={t('{0} برنامج', u.majors_count)} fg={colors.brand} bg={colors.brandSoft} /> : null}
          {u.min_price ? <Badge label={t('من {0} إلى {1}', money(u.min_price), money(u.max_price))} fg={colors.text} bg={colors.bg} /> : null}
          {u.discount_percentage ? <Badge label={t('خصم {0}%', u.discount_percentage)} fg={colors.warning} bg={colors.warningSoft} /> : null}
          {u.ranking ? <Badge label={t('تصنيف {0}', u.ranking)} fg="#2F6F9F" bg={colors.infoSoft} /> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {tabs.map(([k, l]) => <Chip key={k} label={l} active={tab === k} onPress={() => setTab(k)} />)}
        </ScrollView>
      </View>
    </View>
  );

  const overview = (
    <View style={{ paddingHorizontal: 12, gap: 12 }}>
      {uc?.about || desc ? <Card><RichText text={uc?.about || desc} fold={700} /></Card> : null}
      <Card style={{ paddingVertical: 4 }}>
        <Fact icon="location-outline" label={t('المدينة')} value={[tv(u.city), countryLabel(u.country)].filter(Boolean).join(' · ')} />
        <Fact icon="calendar-outline" label={t('سنة التأسيس')} value={u.established_year} />
        <Fact icon="people-outline" label={t('عدد الطلاب')} value={u.students_count ? u.students_count.toLocaleString('en-US') : null} />
        <Fact icon="school-outline" label={t('عدد البرامج')} value={u.majors_count} />
        <Fact icon="cash-outline" label={t('الرسوم السنوية')} value={u.min_price ? t('من {0} إلى {1}', money(u.min_price), money(u.max_price)) : null} />
        <Fact icon="language-outline" label={t('لغة الدراسة')} value={tv(u.language)} />
        <Fact icon="trophy-outline" label={t('التصنيف')} value={u.ranking} />
      </Card>
      {campuses?.list.length || campuses?.calendar ? (
        <Card style={{ gap: 4 }}>
          {campuses.list.length ? <T w="semibold">{t('فروع الجامعة')}</T> : null}
          {campuses.list.map((c) => (
            <Tap key={c.id} accessibilityRole="link" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 52, paddingVertical: 6 }} onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([u.name_en || u.name, c.name, c.address].filter(Boolean).join(', '))}`)}>
              <Icon name="location-outline" size={20} color={colors.brand} />
              <View style={{ flex: 1 }}><T w="medium" size={14.5}>{(lang === 'ar' ? c.name_ar : lang === 'tr' ? c.name_tr : null) || c.name}</T>{c.address ? <T raw size={12.5} color={colors.muted}>{c.address}</T> : null}</View>
              <Icon name="map-outline" size={18} color={colors.faint} />
            </Tap>
          ))}
          {campuses.calendar ? <Tap accessibilityRole="link" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 48 }} onPress={() => Linking.openURL(campuses.calendar!)}><Icon name="calendar-outline" size={20} color={colors.brand} /><T w="semibold" size={14.5} color={colors.brand}>{t('التقويم الأكاديمي الرسمي')}</T></Tap> : null}
        </Card>
      ) : null}
      {list(u.accreditations).length ? (
        <Card style={{ gap: 6 }}>
          <T w="semibold">{t('الاعتمادات')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{list(u.accreditations).map((a) => <Badge key={a} label={a} fg={colors.brand} bg={colors.brandSoft} />)}</View>
        </Card>
      ) : null}
      {list(u.features).length ? (
        <Card style={{ gap: 6 }}>
          <T w="semibold">{t('مميزات الجامعة')}</T>
          {list(u.features).map((f) => <View key={f} style={{ flexDirection: 'row', gap: 8 }}><Icon name="checkmark-circle" size={18} color={colors.success} /><T size={14} style={{ flex: 1 }}>{f}</T></View>)}
        </Card>
      ) : null}
      {photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {photos.slice(0, 8).map((g) => <Tap key={g.id} onPress={() => setTab('photos')}><Image source={g.image_url} style={{ width: 180, height: 120, borderRadius: radius.md }} contentFit="cover" /></Tap>)}
        </ScrollView>
      ) : null}
      {([
        [t('مميزات الجامعة'), uc?.advantages || ''],
        [t('شروط القبول'), uc?.admission || ''],
        [t('الرسوم والدفع'), uc?.fees || ''],
        [t('الحياة الجامعية'), uc?.campus || ''],
        [t('السكن'), uc?.housing || ''],
        [t('التصنيف'), uc?.ranking || ''],
      ] as [string, string][]).filter(([, v]) => v).map(([title, body]) => (
        <View key={title} style={{ gap: 6 }}><T w="bold" size={16}>{title}</T><Card><RichText text={body} fold={450} /></Card></View>
      ))}
      {uc?.faqs.length ? <View style={{ gap: 6 }}><T w="bold" size={16}>{t('الأسئلة الشائعة')}</T><Card style={{ paddingVertical: 2 }}><FaqList items={uc.faqs} /></Card></View> : null}
      <Tap onPress={() => setTab('programs')} style={s.more}>
        <Icon name="school" size={20} color={colors.brand} />
        <T w="semibold" color={colors.brand} style={{ flex: 1 }}>{t('تصفح كل برامج الجامعة')}</T>
      </Tap>
      {url ? <Button title={t('صفحة الجامعة على الموقع')} icon="open-outline" variant="ghost" onPress={() => Linking.openURL(url)} /> : null}
    </View>
  );

  const scholarships = (
    <View style={{ paddingHorizontal: 12, gap: 10 }}>
      {sch.isLoading ? <Loading /> : !(sch.data || []).length ? <Empty icon="ribbon-outline" title={t('مفيش منح معلنة للجامعة دي حالياً')} hint={t('كلّم مستشار، أحياناً فيه خصومات مش منشورة.')} /> : null}
      {(sch.data || []).map((x) => (
        <Tap key={x.id} onPress={() => router.push(`/scholarship/${x.id}`)} style={s.sch}>
          <View style={s.pct}><T w="bold" size={18} color="#fff" style={{ lineHeight: 22 }}>{x.discount_percentage}%</T></View>
          <View style={{ flex: 1, gap: 2 }}>
            <T w="semibold" size={14.5} numberOfLines={2}>{schTitle(x)}</T>
            <T size={12.5} color={colors.muted}>{[tv(x.degree), tv(x.language)].filter(Boolean).join(' · ')}</T>
            {x.discounted_price ? <T size={13} w="bold" color={colors.brand}>{t('{0} لكل سنوات الدراسة', money(x.discounted_price, x.currency))}</T> : null}
          </View>
          <Icon name={isAr ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.faint} />
        </Tap>
      ))}
    </View>
  );

  const gallery = (
    <View style={{ paddingHorizontal: 12, gap: 10 }}>
      {photos.map((g) => (
        <View key={g.id} style={{ gap: 4 }}>
          <Image source={g.image_url} style={{ width: '100%', aspectRatio: 16 / 10, borderRadius: radius.lg }} contentFit="cover" />
          {(isAr ? g.alt_text : g.alt_text_en || g.alt_text) ? <T size={12.5} color={colors.muted}>{isAr ? g.alt_text : g.alt_text_en || g.alt_text}</T> : null}
        </View>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: name || t('الجامعة'), headerRight: () => (
        <Tap onPress={() => toggleSaved('universities', u.id)} hitSlop={8}><Icon name={isSaved ? 'heart' : 'heart-outline'} size={23} color={isSaved ? colors.danger : colors.brand} /></Tap>
      ) }} />
      <FlashList
        data={tab === 'programs' ? rows : []}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <View style={{ paddingHorizontal: 12, paddingVertical: 5 }}><ProgramCard p={item} onPress={() => router.push(`/program/${item.id}`)} /></View>}
        onEndReached={() => { if (tab === 'programs' && q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <View>
            {header}
            {tab === 'overview' ? overview : null}
            {tab === 'scholarships' ? scholarships : null}
            {tab === 'photos' ? gallery : null}
            {tab === 'programs' ? (
              <View style={{ paddingHorizontal: 12, gap: 8, marginBottom: 4 }}>
                <SearchBar value={search} onChange={setSearch} placeholder={t('ابحث في برامج الجامعة')} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  <Chip label={t('كل الدرجات')} active={!degree} onPress={() => setDegree(null)} />
                  {DEGREES.map((d) => <Chip key={d} label={tv(d)} active={degree === d} onPress={() => setDegree(degree === d ? null : d)} />)}
                </ScrollView>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={tab !== 'programs' ? null : q.isLoading ? <Loading /> : <Empty icon="school-outline" title={t('لا توجد برامج')} />}
        ListFooterComponent={q.isFetchingNextPage && tab === 'programs' ? <Loading /> : <View style={{ height: staff ? 24 : 100 }} />}
        keyboardDismissMode="on-drag"
      />
      {!staff ? (
        <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <Button title={t('قدّم الآن')} icon="document-text" onPress={() => router.push({ pathname: '/apply', params: { university: u.id } })} style={{ flex: 1 }} />
          <Button title={t('استشارة')} icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(t('السلام عليكم، عايز أعرف عن {0}', name)))} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  head: { gap: 10, padding: 14, backgroundColor: colors.card, marginBottom: 10, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  more: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.brandSoft, borderRadius: radius.lg, padding: 14 },
  sch: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  pct: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', start: 0, end: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingTop: 10, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
