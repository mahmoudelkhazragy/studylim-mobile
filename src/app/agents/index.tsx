import { FlashList } from '@shopify/flash-list';
import { router, Stack } from 'expo-router';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { AGENT_STATUS, toneColors, useAgentMeta, useAgents, type AgentRow } from '@/lib/agents';
import { dateShort } from '@/lib/format';
import { colors } from '@/lib/theme';


const Row = memo(function Row({ a }: { a: AgentRow }) {
  const st = AGENT_STATUS[a.status] || { label: a.status, tone: 'muted' as const };
  const c = toneColors(st.tone);
  return (
    <Tap onPress={() => router.push(`/agents/${a.id}`)} style={s.row}>
      <Avatar name={a.name} size={46} />
      <View style={{ flex: 1, gap: 4 }}>
        <T w="semibold" size={15} numberOfLines={1}>{a.name}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>
          {[a.country, a.city, a.agent_code].filter(Boolean).join(' · ') || '—'}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          <Badge label={st.label} fg={c.fg} bg={c.bg} />
          {a.students ? <Badge label={`${a.students} طالب`} fg={colors.brand} bg={colors.brandSoft} /> : null}
          {a.owner_name ? <Badge label={a.owner_name} fg={colors.info} bg={colors.infoSoft} /> : <Badge label="بدون مسؤول" fg={colors.warning} bg={colors.warningSoft} />}
        </View>
      </View>
      <T size={11.5} color={colors.faint}>{a.last_contact_at ? dateShort(a.last_contact_at) : ''}</T>
    </Tap>
  );
});

const STATUS_FILTERS: [string | null, string][] = [[null, 'كل الحالات'], ['active', 'نشط'], ['imported_no_login', 'بدون حساب'], ['pending', 'قيد المراجعة'], ['archived', 'الأرشيف']];

export default function Agents() {
  const meta = useAgentMeta();
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const [status, setStatus] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const scope = meta.data?.scope;
  const allowed = scope === 'all' || scope === 'own';
  const q = useAgents({ search: deferred, status, country, owner }, allowed);
  const rows = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  const total = q.data?.pages[0]?.total;

  if (meta.isLoading) return <Loading />;
  if (!allowed) return <Empty icon="lock-closed-outline" title="معندكش صلاحية تشوف الوكلاء" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{
        title: scope === 'all' ? 'الوكلاء' : 'وكلائي',
        headerRight: meta.data?.can_bulk ? () => (
          <Tap onPress={() => router.push('/agents/campaign')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="megaphone-outline" size={21} color={colors.brand} />
            <T size={13} w="semibold" color={colors.brand}>رسالة جماعية</T>
          </Tap>
        ) : undefined,
      }} />
      <View style={s.head}>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الرقم أو الكود أو الإيميل" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {scope === 'all' ? (
            <>
              <Chip label="كل الوكلاء" active={!owner} onPress={() => setOwner(null)} />
              <Chip label="وكلائي" active={owner === 'me'} onPress={() => setOwner(owner === 'me' ? null : 'me')} />
              <Chip label="بدون مسؤول" active={owner === 'none'} onPress={() => setOwner(owner === 'none' ? null : 'none')} fg={colors.warning} />
              <View style={s.div} />
            </>
          ) : null}
          {STATUS_FILTERS.map(([k, l]) => <Chip key={l} label={l} active={status === k} onPress={() => setStatus(k)} />)}
        </ScrollView>
        {meta.data?.countries?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="كل الدول" active={!country} onPress={() => setCountry(null)} />
            {meta.data.countries.slice(0, 15).map((c) => <Chip key={c} label={c} active={country === c} onPress={() => setCountry(country === c ? null : c)} />)}
          </ScrollView>
        ) : null}
        {total !== undefined ? <T size={12} color={colors.muted}>{total} وكيل</T> : null}
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(a) => a.id}
          renderItem={({ item }) => <Row a={item} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 96 }} />}
          ListEmptyComponent={<Empty icon="business-outline" title={q.isError ? 'تعذر تحميل الوكلاء' : scope === 'own' ? 'مفيش وكلاء مسؤول عنهم لسه' : 'مفيش وكلاء هنا'} />}
          keyboardDismissMode="on-drag"
        />
      )}
      {meta.data?.can_create ? (
        <Tap onPress={() => router.push('/agents/edit')} style={s.fab}>
          <Icon name="add" size={22} color="#fff" />
          <T w="semibold" size={14} color="#fff">وكيل جديد</T>
        </Tap>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card },
  div: { width: 1, backgroundColor: colors.border, marginHorizontal: 2 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 74 },
  fab: { position: 'absolute', end: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.brand, paddingHorizontal: 18, height: 50, borderRadius: 25, elevation: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
});
