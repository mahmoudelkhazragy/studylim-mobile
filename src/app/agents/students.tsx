import { FlashList } from '@shopify/flash-list';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { StageBadge } from '@/components/AgentBits';
import { Avatar, Badge, Chip, Empty, Loading, SearchBar, T, Tap } from '@/components/ui';
import { matches, searchStudents, useAgencyStudents, useStudentRights, type AgencyStudent, type StudentFilter } from '@/lib/agencyStudents';
import { dateShort } from '@/lib/format';
import { colors } from '@/lib/theme';
import { useBottomSpace } from '@/lib/useBottomSpace';

const FILTERS: [StudentFilter, string][] = [['waiting', 'رسالة مستنية رد'], ['docs', 'مستندات للمراجعة'], ['missing', 'ناقص أوراق'], ['payment', 'مستني دفع'], ['none', 'بدون طلب']];

const Row = memo(function Row({ s, showAgent }: { s: AgencyStudent; showAgent: boolean }) {
  return (
    <Tap onPress={() => router.push(`/agents/student/${s.id}`)} style={st.row}>
      <Avatar name={s.name} size={44} />
      <View style={{ flex: 1, gap: 4 }}>
        <T w="semibold" numberOfLines={1}>{s.name}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{[showAgent ? s.agent : s.nationality, s.program, s.university].filter(Boolean).join(' · ') || '—'}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          <StageBadge stage={s.stage} />
          {s.waiting ? <Badge label="مستني رد" fg={colors.danger} bg={colors.dangerSoft} /> : null}
          {s.docs ? <Badge label={`${s.docs} للمراجعة`} fg={colors.warning} bg={colors.warningSoft} /> : null}
          {s.payment ? <Badge label="مستني دفع" fg={colors.info} bg={colors.infoSoft} /> : null}
        </View>
      </View>
      <T size={11.5} color={colors.faint}>{dateShort(s.at)}</T>
    </Tap>
  );
});

export default function AgencyStudents() {
  const { agent } = useLocalSearchParams<{ agent?: string }>();
  const rights = useStudentRights();
  const q = useAgencyStudents(agent);
  const bottom = useBottomSpace(12);
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const [filter, setFilter] = useState<StudentFilter | null>(null);
  const [by, setBy] = useState<string | null>(null);
  const all = useMemo(() => q.data || [], [q.data]);
  const agents = useMemo(() => {
    const n = new Map<string, { name: string; n: number }>();
    for (const s of all) n.set(s.agentId, { name: s.agent, n: (n.get(s.agentId)?.n || 0) + 1 });
    return [...n].sort((a, b) => b[1].n - a[1].n);
  }, [all]);
  const rows = useMemo(() => searchStudents(all.filter((s) => matches(s, filter) && (!by || s.agentId === by)), deferred), [all, filter, by, deferred]);

  if (rights.isLoading || q.isLoading) return <Loading />;
  if (rights.data && !rights.data.view) return <Empty icon="lock-closed-outline" title="معندكش صلاحية تشوف طلاب الوكلاء" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: agent && all[0] ? `طلاب ${all[0].agent}` : 'طلاب الوكلاء' }} />
      <View style={st.head}>
        <SearchBar value={search} onChange={setSearch} placeholder="اسم الطالب أو الوكيل أو الرقم" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="الكل" count={all.length} active={!filter} onPress={() => setFilter(null)} />
          {FILTERS.map(([k, l]) => <Chip key={k} label={l} count={all.filter((s) => matches(s, k)).length} active={filter === k} onPress={() => setFilter(filter === k ? null : k)} />)}
        </ScrollView>
        {!agent && agents.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="كل الوكلاء" active={!by} onPress={() => setBy(null)} />
            {agents.map(([id, a]) => <Chip key={id} label={a.name} count={a.n} active={by === id} onPress={() => setBy(by === id ? null : id)} />)}
          </ScrollView>
        ) : null}
      </View>
      <FlashList
        data={rows}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <Row s={item} showAgent={!agent} />}
        contentContainerStyle={{ paddingBottom: bottom }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
        ListEmptyComponent={<Empty icon="school-outline" title={q.isError ? 'تعذر تحميل الطلاب' : 'مفيش طلاب هنا'} hint={q.isError ? 'اسحب الشاشة لتحت تجرب تاني' : undefined} />}
      />
    </View>
  );
}

const st = StyleSheet.create({
  head: { padding: 12, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
