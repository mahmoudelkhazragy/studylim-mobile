import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Chip, Empty, Icon, Loading, T, Tap, UnreadDot } from '@/components/ui';
import { useAgentInbox, useAgentMeta, type AgentInboxRow } from '@/lib/agents';
import { listTime } from '@/lib/format';
import { colors } from '@/lib/theme';

const FILTERS: [string, string][] = [['all', 'الكل'], ['unread', 'غير مقروء'], ['waiting', 'مستني رد'], ['whatsapp', 'واتساب'], ['email', 'إيميل']];

function Row({ r }: { r: AgentInboxRow }) {
  return (
    <Tap onPress={() => router.push(`/chat/${r.conversation_id}`)} style={s.row}>
      <Avatar name={r.agent_name} size={46} />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={r.channel === 'email' ? 'mail' : 'logo-whatsapp'} size={14} color={r.channel === 'email' ? colors.info : colors.whatsapp} />
          <T w={r.unread ? 'bold' : 'semibold'} size={15} style={{ flex: 1 }} numberOfLines={1}>{r.agent_name}</T>
          <T size={11.5} color={colors.faint}>{listTime(r.at)}</T>
        </View>
        <T size={13} color={r.unread ? colors.text : colors.muted} numberOfLines={2}>{r.subject && r.channel === 'email' ? `${r.subject} — ` : ''}{r.preview || ''}</T>
        <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
          {r.waiting ? <Badge label="مستني رد" fg={colors.warning} bg={colors.warningSoft} /> : null}
          {r.country ? <Badge label={r.country} fg={colors.muted} bg={colors.bg} /> : null}
          {r.owner_name ? <Badge label={r.owner_name} fg={colors.info} bg={colors.infoSoft} /> : null}
          <View style={{ flex: 1 }} />
          {r.unread ? <UnreadDot count={r.unread} /> : null}
        </View>
      </View>
    </Tap>
  );
}

/** Conversations with partner agencies only (WhatsApp + email), separate from the students' inbox. */
export default function AgentInbox() {
  const meta = useAgentMeta();
  const allowed = meta.data?.scope === 'all' || meta.data?.scope === 'own';
  const [filter, setFilter] = useState('all');
  const q = useAgentInbox(filter, allowed);
  if (meta.isLoading) return <Loading />;
  if (!allowed) return <Empty icon="lock-closed-outline" title="معندكش صلاحية تشوف محادثات الوكلاء" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={s.head}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map(([k, l]) => <Chip key={k} label={l} active={filter === k} onPress={() => setFilter(k)} />)}
        </ScrollView>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlatList
          data={q.data || []}
          keyExtractor={(r) => r.conversation_id}
          renderItem={({ item }) => <Row r={item} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={<Empty icon="chatbubbles-outline" title={q.isError ? 'تعذر تحميل المحادثات' : 'مفيش محادثات هنا'} />}
          ListFooterComponent={<View style={{ height: 40 }} />}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 74 },
});
