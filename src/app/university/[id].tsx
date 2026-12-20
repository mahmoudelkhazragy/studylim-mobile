import { FlashList } from '@shopify/flash-list';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { ProgramCard, UniLogo } from '@/components/Programs';
import { Cover } from '@/components/Visual';
import { Badge, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { DEGREES, money, universityUrl, usePrograms, useUniversity } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { colors, radius } from '@/lib/theme';

export default function UniversityDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uni = useUniversity(id);
  const [search, setSearch] = useState('');
  const [degree, setDegree] = useState<string | null>(null);
  const deferred = useDeferredValue(search);
  const q = usePrograms({ search: deferred, degree, universityId: id, country: null, language: null, maxPrice: null });
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  const u = uni.data;
  const url = u ? universityUrl(u) : null;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: u?.name || 'الجامعة' }} />
      <FlashList
        data={rows}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <View style={{ paddingHorizontal: 12, paddingVertical: 5 }}><ProgramCard p={item} onPress={() => router.push(`/program/${item.id}`)} /></View>}
        onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={u ? (
          <View>
          <Cover uri={u.cover_image_url} seed={u.id} style={{ height: 190 }} overlay />
          <View style={[s.head, { marginTop: -36, borderTopLeftRadius: 24, borderTopRightRadius: 24 }]}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <UniLogo url={u.logo_url} size={64} />
              <View style={{ flex: 1, gap: 2 }}>
                <T w="bold" size={18}>{u.name}</T>
                <T size={13} color={colors.muted}>{[u.city, countryLabel(u.country) || u.country, u.established_year ? `تأسست ${u.established_year}` : null].filter(Boolean).join(' · ')}</T>
              </View>
              {url ? <Tap onPress={() => Linking.openURL(url)} hitSlop={8}><Icon name="open-outline" size={22} color={colors.brand} /></Tap> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {u.majors_count ? <Badge label={`${u.majors_count} برنامج`} fg={colors.brand} bg={colors.brandSoft} /> : null}
              {u.min_price ? <Badge label={`من ${money(u.min_price)} إلى ${money(u.max_price)}`} fg={colors.text} bg={colors.bg} /> : null}
              {u.discount_percentage ? <Badge label={`خصم ${u.discount_percentage}%`} fg={colors.warning} bg={colors.warningSoft} /> : null}
              {u.ranking ? <Badge label={`تصنيف ${u.ranking}`} fg="#2F6F9F" bg={colors.infoSoft} /> : null}
            </View>
            <SearchBar value={search} onChange={setSearch} placeholder="ابحث في برامج الجامعة" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Chip label="كل الدرجات" active={!degree} onPress={() => setDegree(null)} />
              {DEGREES.map((d) => <Chip key={d} label={d} active={degree === d} onPress={() => setDegree(degree === d ? null : d)} />)}
            </ScrollView>
          </View>
          </View>
        ) : uni.isLoading ? <Loading /> : null}
        ListEmptyComponent={q.isLoading ? <Loading /> : <Empty icon="school-outline" title="لا توجد برامج" />}
        ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 24 }} />}
        keyboardDismissMode="on-drag"
      />
    </View>
  );
}

const s = StyleSheet.create({
  head: { gap: 10, padding: 14, backgroundColor: colors.card, marginBottom: 8, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
});
