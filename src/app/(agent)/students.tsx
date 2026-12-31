import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { StageBadge } from '@/components/AgentBits';
import { Avatar, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { useMyStudents } from '@/lib/agentPortal';
import { GROUPS, inGroup, type Group } from '@/lib/agencyStep';
import { dayLabel } from '@/lib/format';
import { colors, radius } from '@/lib/theme';
import { t } from '@/lib/i18n';

export default function AgentStudents() {
  const [q, setQ] = useState('');
  const list = useMyStudents(q);
  // The filter lives in the address, so the home screen's numbers open the list on exactly what they count.
  const { show = 'all' } = useLocalSearchParams<{ show?: Group }>();
  const all = list.data || [];
  const tabs = GROUPS.map((g) => ({ ...g, n: all.filter((x) => inGroup(x, g.key)).length })).filter((g) => g.key === 'all' || g.n > 0 || g.key === show);
  const rows = all.filter((x) => inGroup(x, show));
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 12, paddingBottom: 4 }}><SearchBar value={q} onChange={setQ} placeholder={t('اسم الطالب أو رقم الجواز أو التليفون')} /></View>
      {all.length && tabs.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 6, gap: 8 }}>
          {tabs.map((g) => <Chip key={g.key} label={g.label} count={g.n} active={show === g.key} onPress={() => router.setParams({ show: g.key })} />)}
        </ScrollView>
      ) : null}
      {list.isLoading ? <Loading /> : (
        <FlatList
          data={rows}
          keyExtractor={(x) => x.id}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => { list.refetch(); }} />}
          contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: 100 }}
          ListEmptyComponent={<Empty icon="people-outline" title={q || all.length ? t('مفيش نتايج') : t('لسه ما سجلتش طلاب')} hint={q || all.length ? undefined : t('اضغط «طالب جديد» وصوّر جواز الطالب')} />}
          renderItem={({ item }) => (
            <Tap style={s.row} onPress={() => router.push(`/agent-student/${item.id}`)}>
              <Avatar name={item.name} size={42} />
              <View style={{ flex: 1, gap: 3 }}>
                <T w="semibold" size={15} numberOfLines={1}>{item.name}</T>
                <T size={12.5} color={colors.muted} numberOfLines={1}>{[item.nationality, item.apps ? t('{0} طلب', item.apps) : t('بدون طلبات'), dayLabel(item.at)].filter(Boolean).join(' · ')}</T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                {item.stage ? <StageBadge stage={item.stage} /> : null}
                {inGroup(item, 'you') ? <View style={s.you}><Icon name="alert-circle" size={14} color={colors.warning} /><T size={11.5} w="semibold" color={colors.warning}>{t('محتاج منك')}</T></View> : null}
              </View>
            </Tap>
          )}
        />
      )}
      <Tap style={s.fab} onPress={() => router.push('/agent-student/new')}>
        <Icon name="camera" size={22} color="#fff" />
        <T w="semibold" color="#fff">{t('طالب جديد')}</T>
      </Tap>
    </View>
  );
}

const s = StyleSheet.create({
  you: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  fab: { position: 'absolute', bottom: 20, end: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: 18, height: 50 },
});
