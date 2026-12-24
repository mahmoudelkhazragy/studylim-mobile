import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { StageBadge } from '@/components/AgentBits';
import { Avatar, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { useMyStudents } from '@/lib/agentPortal';
import { dayLabel } from '@/lib/format';
import { colors, radius } from '@/lib/theme';
import { t } from '@/lib/i18n';

export default function AgentStudents() {
  const [q, setQ] = useState('');
  const list = useMyStudents(q);
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ headerRight: () => (
        <Tap onPress={() => router.push('/agent-student/new')} hitSlop={8} style={{ marginHorizontal: 16 }}><Icon name="person-add-outline" size={24} color={colors.brand} /></Tap>
      ) }} />
      <View style={{ padding: 12, paddingBottom: 4 }}><SearchBar value={q} onChange={setQ} placeholder={t('اسم الطالب أو رقم الجواز أو التليفون')} /></View>
      {list.isLoading ? <Loading /> : (
        <FlatList
          data={list.data || []}
          keyExtractor={(x) => x.id}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => { list.refetch(); }} />}
          contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: 100 }}
          ListEmptyComponent={<Empty icon="people-outline" title={q ? t('مفيش نتايج') : t('لسه ما سجلتش طلاب')} hint={q ? undefined : t('اضغط + فوق وصوّر جواز الطالب')} />}
          renderItem={({ item }) => (
            <Tap style={s.row} onPress={() => router.push(`/agent-student/${item.id}`)}>
              <Avatar name={item.name} size={42} />
              <View style={{ flex: 1, gap: 3 }}>
                <T w="semibold" size={15} numberOfLines={1}>{item.name}</T>
                <T size={12.5} color={colors.muted} numberOfLines={1}>{[item.nationality, item.apps ? t('{0} طلب', item.apps) : t('بدون طلبات'), dayLabel(item.at)].filter(Boolean).join(' · ')}</T>
              </View>
              {item.stage ? <StageBadge stage={item.stage} /> : null}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  fab: { position: 'absolute', bottom: 20, end: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: 18, height: 50 },
});
