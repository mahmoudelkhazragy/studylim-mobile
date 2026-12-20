import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Chip, Empty, Loading, SearchBar, T, Tap, UnreadDot } from '@/components/ui';
import { contactName, stageOf } from '@/lib/crm';
import { listTime } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { useConversations, type Conversation, type InboxAudience, type InboxTab } from '@/lib/queries';
import { colors } from '@/lib/theme';

const TABS: { key: InboxTab; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'mine', label: 'محادثاتي' },
  { key: 'unread', label: 'غير مقروءة' },
  { key: 'unassigned', label: 'بدون مسؤول' },
];

function preview(c: Conversation) {
  const p = (c.last_message_preview || '').trim();
  if (!p) return '…';
  if (/^\[(voice|audio|رسالة صوتية)/i.test(p) || p === '[رسالة صوتية]') return '🎤 رسالة صوتية';
  if (/^\[(image|صورة)/i.test(p)) return '📷 صورة';
  return p.replace(/\s+/g, ' ');
}

const Row = memo(function Row({ c, me }: { c: Conversation; me: string | null }) {
  const name = contactName(c);
  const unread = c.unread_count > 0;
  const stage = c.leads?.status ? stageOf(c.leads.status) : null;
  const disconnected = c.whatsapp_connections?.status && c.whatsapp_connections.status !== 'connected';
  return (
    <Tap onPress={() => router.push(`/chat/${c.id}`)} style={s.row}>
      <Avatar name={name} size={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={s.line}>
          <T w={unread ? 'bold' : 'semibold'} size={16} numberOfLines={1} style={{ flex: 1 }}>{name}</T>
          <T size={12} color={unread ? colors.whatsapp : colors.faint} w={unread ? 'semibold' : 'regular'}>{listTime(c.last_message_at)}</T>
        </View>
        <View style={s.line}>
          <T size={14} color={unread ? colors.text : colors.muted} numberOfLines={1} style={{ flex: 1 }}>{preview(c)}</T>
          {unread ? <UnreadDot count={c.unread_count} /> : null}
        </View>
        <View style={[s.line, { gap: 6, marginTop: 2 }]}>
          {stage ? <Badge label={stage.label} fg={stage.fg} bg={stage.bg} /> : null}
          {c.assignee_id === me ? <Badge label="لي" fg={colors.brand} bg={colors.brandSoft} /> : !c.assignee_id ? <Badge label="بدون مسؤول" fg={colors.warning} bg={colors.warningSoft} /> : null}
          {c.status === 'resolved' ? <Badge label="تم الحل" fg={colors.success} bg={colors.successSoft} /> : null}
          {disconnected ? <Badge label="الرقم مفصول" fg={colors.danger} bg={colors.dangerSoft} /> : null}
        </View>
      </View>
    </Tap>
  );
});

export default function Inbox() {
  const { userId, inboxScope } = useAuth();
  const [tab, setTab] = useState<InboxTab>('all');
  const [audience, setAudience] = useState<InboxAudience>('students');
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const q = useConversations(tab, audience, deferred);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  const tabs = inboxScope === 'all' ? TABS : TABS.filter((t) => t.key !== 'unassigned' && t.key !== 'mine');

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الرقم أو نص الرسالة" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {tabs.map((t) => <Chip key={t.key} label={t.label} active={tab === t.key} onPress={() => setTab(t.key)} />)}
          <View style={{ width: 1, backgroundColor: colors.border, marginHorizontal: 4 }} />
          <Chip label="الطلاب" active={audience === 'students'} onPress={() => setAudience('students')} />
          <Chip label="الوكلاء" active={audience === 'agents'} onPress={() => setAudience('agents')} />
        </ScrollView>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <Row c={item} me={userId} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 24 }} />}
          ListEmptyComponent={q.isError
            ? <Empty icon="cloud-offline-outline" title="تعذر تحميل المحادثات" hint="اسحب للأسفل للمحاولة مرة أخرى" />
            : <Empty icon="chatbubbles-outline" title={search ? 'لا توجد نتائج' : 'لا توجد محادثات هنا'} hint={tab === 'unread' ? 'كل الرسائل مقروءة 👌' : undefined} />}
          keyboardDismissMode="on-drag"
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card, alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 80 },
});

