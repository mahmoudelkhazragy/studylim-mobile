import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { countryLabel, LEAD_STAGES, PRIORITY, sourceLabel, stageOf } from '@/lib/crm';
import { dateShort, digitsOnly } from '@/lib/format';
import { useLeadCounts, useLeads, type Lead } from '@/lib/queries';
import { colors } from '@/lib/theme';

const Row = memo(function Row({ l }: { l: Lead }) {
  const name = (l.full_name || l.name || '').trim() || (l.phone ? `+${digitsOnly(l.phone)}` : 'بدون اسم');
  const st = stageOf(l.status);
  const pr = l.priority ? PRIORITY[l.priority] : null;
  const wa = digitsOnly(l.whatsapp || l.phone);
  const meta = [countryLabel(l.country), sourceLabel(l.source), dateShort(l.created_at)].filter(Boolean).join(' · ');
  return (
    <Tap onPress={() => router.push(`/lead/${l.id}`)} style={s.row}>
      <Avatar name={name} size={46} />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T w="semibold" size={15.5} numberOfLines={1} style={{ flexShrink: 1 }}>{name}</T>
          {pr && l.priority === 'high' ? <Icon name="flame" size={14} color={pr.fg} /> : null}
        </View>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{meta}</T>
        <Badge label={st.label} fg={st.fg} bg={st.bg} />
      </View>
      {wa ? (
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Tap onPress={() => Linking.openURL(`tel:+${wa}`)} style={s.action} hitSlop={4}><Icon name="call" size={18} color={colors.brand} /></Tap>
          <Tap onPress={() => Linking.openURL(`https://wa.me/${wa}`)} style={s.action} hitSlop={4}><Icon name="logo-whatsapp" size={19} color={colors.whatsapp} /></Tap>
        </View>
      ) : null}
    </Tap>
  );
});

export default function Leads() {
  const [status, setStatus] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const q = useLeads(status, deferred, mine);
  const counts = useLeadCounts(mine);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الرقم أو البريد" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="عملائي" active={mine} onPress={() => setMine(!mine)} />
          <View style={{ width: 1, backgroundColor: colors.border, marginHorizontal: 2 }} />
          <Chip label="الكل" active={!status} onPress={() => setStatus(null)} />
          {LEAD_STAGES.map((st) => (
            <Chip key={st.key} label={st.label} count={counts.data?.[st.key]} active={status === st.key} onPress={() => setStatus(status === st.key ? null : st.key)} />
          ))}
        </ScrollView>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => <Row l={item} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); counts.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 24 }} />}
          ListEmptyComponent={<Empty icon="people-outline" title={q.isError ? 'تعذر تحميل العملاء' : 'لا يوجد عملاء هنا'} />}
          keyboardDismissMode="on-drag"
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card },
  action: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 74 },
});
