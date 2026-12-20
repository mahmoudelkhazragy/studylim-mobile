import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { EMPTY_FILTERS, ProgramCard, ProgramFilterBar, UniLogo } from '@/components/Programs';
import { Badge, Chip, Empty, Loading, SearchBar, T, Tap } from '@/components/ui';
import { money, usePrograms, useScholarships, useUniversities, useCountries, type Scholarship, type University } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { dateShort } from '@/lib/format';
import { colors, radius } from '@/lib/theme';

type Seg = 'programs' | 'universities' | 'scholarships';

export default function Catalog() {
  const [seg, setSeg] = useState<Seg>('programs');
  return (
    <View style={{ flex: 1 }}>
      <View style={s.seg}>
        {([['programs', 'البرامج'], ['universities', 'الجامعات'], ['scholarships', 'المنح']] as [Seg, string][]).map(([k, l]) => (
          <Tap key={k} onPress={() => setSeg(k)} style={[s.segBtn, seg === k && s.segOn]}>
            <T w="semibold" size={14} color={seg === k ? colors.brand : colors.muted}>{l}</T>
          </Tap>
        ))}
      </View>
      {seg === 'programs' ? <ProgramsList /> : seg === 'universities' ? <UniversitiesList /> : <ScholarshipsList />}
    </View>
  );
}

function ProgramsList() {
  const [f, setF] = useState(EMPTY_FILTERS);
  const deferred = useDeferredValue(f);
  const q = usePrograms(deferred);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  return (
    <>
      <View style={s.head}><ProgramFilterBar f={f} set={setF} /></View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <View style={s.item}><ProgramCard p={item} onPress={() => router.push(`/program/${item.id}`)} /></View>}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 24 }} />}
          ListEmptyComponent={<Empty icon="school-outline" title={q.isError ? 'تعذر تحميل البرامج' : 'لا توجد برامج بهذه المواصفات'} />}
          keyboardDismissMode="on-drag"
        />
      )}
    </>
  );
}

function UniRow({ u }: { u: University }) {
  return (
    <Tap onPress={() => router.push(`/university/${u.id}`)} style={s.card}>
      <UniLogo url={u.logo_url} size={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" size={15} numberOfLines={2}>{u.name}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{[u.city, countryLabel(u.country) || u.country].filter(Boolean).join(' · ')}</T>
        <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
          {u.majors_count ? <Badge label={`${u.majors_count} برنامج`} fg={colors.brand} bg={colors.brandSoft} /> : null}
          {u.discount_percentage ? <Badge label={`خصم ${u.discount_percentage}%`} fg={colors.warning} bg={colors.warningSoft} /> : null}
        </View>
      </View>
      {u.min_price ? <View style={{ alignItems: 'flex-end' }}><T size={11} color={colors.muted}>يبدأ من</T><T w="bold" color={colors.brand}>{money(u.min_price)}</T></View> : null}
    </Tap>
  );
}

function UniversitiesList() {
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState<string | null>(null);
  const deferred = useDeferredValue(search);
  const { data: countries = [] } = useCountries();
  const q = useUniversities(deferred, country);
  return (
    <>
      <View style={s.head}>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث باسم الجامعة أو المدينة" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 8 }}>
          <Chip label="الكل" active={!country} onPress={() => setCountry(null)} />
          {countries.map((c) => <Chip key={c} label={countryLabel(c) || c} active={country === c} onPress={() => setCountry(country === c ? null : c)} />)}
        </ScrollView>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={q.data || []}
          keyExtractor={(u) => u.id}
          renderItem={({ item }) => <View style={s.item}><UniRow u={item} /></View>}
          ListEmptyComponent={<Empty icon="business-outline" title="لا توجد جامعات" />}
          ListFooterComponent={<View style={{ height: 24 }} />}
          keyboardDismissMode="on-drag"
        />
      )}
    </>
  );
}

function ScholarshipRow({ x }: { x: Scholarship }) {
  return (
    <View style={[s.card, { flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T w="semibold" size={15} style={{ flex: 1 }} numberOfLines={2}>{x.title}</T>
        <Badge label={`${x.discount_percentage}%`} fg="#fff" bg={colors.gold} />
      </View>
      <T size={12.5} color={colors.muted}>{[x.universities?.name, countryLabel(x.country) || x.country, x.degree, x.language].filter(Boolean).join(' · ')}</T>
      {x.short_description ? <T size={13.5} numberOfLines={3}>{x.short_description}</T> : null}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        {x.discounted_price ? <T w="bold" color={colors.brand}>{money(x.discounted_price, x.currency)}</T> : null}
        {x.original_price ? <T size={12} color={colors.faint} style={{ textDecorationLine: 'line-through' }}>{money(x.original_price, x.currency)}</T> : null}
        {x.deadline ? <T size={12} color={colors.danger} style={{ marginStart: 'auto' }}>آخر موعد {dateShort(x.deadline)}</T> : null}
      </View>
    </View>
  );
}

function ScholarshipsList() {
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const q = useScholarships(deferred);
  return (
    <>
      <View style={s.head}><SearchBar value={search} onChange={setSearch} placeholder="ابحث في المنح" /></View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={q.data || []}
          keyExtractor={(x) => x.id}
          renderItem={({ item }) => <View style={s.item}><ScholarshipRow x={item} /></View>}
          ListEmptyComponent={<Empty icon="ribbon-outline" title="لا توجد منح فعالة" />}
          ListFooterComponent={<View style={{ height: 24 }} />}
        />
      )}
    </>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: colors.card, paddingHorizontal: 12, gap: 4 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  segOn: { borderBottomColor: colors.brand },
  head: { padding: 12, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  item: { paddingHorizontal: 12, paddingVertical: 5 },
  card: { flexDirection: 'row', gap: 12, padding: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
});
