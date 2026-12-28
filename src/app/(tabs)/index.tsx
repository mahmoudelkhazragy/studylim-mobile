import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { ChatView } from '../chat/[id]';
import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Chip, Empty, Loading, SearchBar, T, Tap, UnreadDot } from '@/components/ui';
import { ActionSheet } from '@/components/Sheet';
import { contactName, stageOf } from '@/lib/crm';
import { listTime } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { useConversations, useInboxSignals, useQuickConversationAction, type Conversation, type InboxAudience, type InboxChannel, type InboxSignal, type InboxTab } from '@/lib/queries';
import { colors } from '@/lib/theme';
import { ui } from '@/lib/uiText';
import { InboxFilterSheet } from '@/components/InboxFilters';
import { filterCount, isFiltered, type InboxFilter } from '@/lib/inboxFilter';
import { Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Icon } from '@/components/ui';

const TABS: { key: InboxTab; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'waiting', label: 'مستنيين رد' },
  { key: 'mine', label: 'محادثاتي' },
  { key: 'unread', label: 'غير مقروءة' },
  { key: 'unassigned', label: 'بدون مسؤول' },
  { key: 'hot', label: '🔥 سخن' },
];

/** "مستني ١٢ د" — the colour turns amber after 15 minutes and red after an hour. */
function Waiting({ since }: { since: string }) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(since).getTime()) / 60000));
  if (mins > 7 * 24 * 60) return null;
  const label = mins < 60 ? `${mins} د` : mins < 24 * 60 ? `${Math.round(mins / 60)} س` : `${Math.round(mins / 1440)} يوم`;
  const tone = mins < 15 ? { fg: colors.success, bg: colors.successSoft } : mins < 60 ? { fg: colors.warning, bg: colors.warningSoft } : { fg: colors.danger, bg: colors.dangerSoft };
  return <Badge label={`⏱ مستني ${label}`} fg={tone.fg} bg={tone.bg} />;
}

function preview(c: Conversation) {
  const p = (c.last_message_preview || '').trim();
  if (!p) return '…';
  if (/^\[(voice|audio|رسالة صوتية)/i.test(p) || p === '[رسالة صوتية]') return ui('🎤 رسالة صوتية');
  if (/^\[(image|صورة)/i.test(p)) return ui('📷 صورة');
  return p.replace(/\s+/g, ' ');
}

const Row = memo(function Row({ c, me, onOpen, onMore, selected, sig }: { c: Conversation; me: string | null; onOpen: (id: string) => void; onMore: (c: Conversation) => void; selected?: boolean; sig?: InboxSignal }) {
  const name = contactName(c);
  const unread = c.unread_count > 0;
  const stage = c.leads?.status ? stageOf(c.leads.status) : null;
  const disconnected = c.whatsapp_connections?.status && c.whatsapp_connections.status !== 'connected';
  return (
    <Tap onPress={() => onOpen(c.id)} onLongPress={() => onMore(c)} delayLongPress={450} style={[s.row, selected && { backgroundColor: colors.selected }]}>
      <Avatar name={name} size={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={s.line}>
          <T raw w={unread ? 'bold' : 'semibold'} size={16} numberOfLines={1} style={{ flex: 1 }}>{ui(name)}</T>
          <T size={12} color={unread ? colors.whatsapp : colors.faint} w={unread ? 'semibold' : 'regular'}>{listTime(c.last_message_at)}</T>
        </View>
        <View style={s.line}>
          <T size={14} color={unread ? colors.text : colors.muted} raw numberOfLines={1} style={{ flex: 1 }}>{preview(c)}</T>
          {unread ? <UnreadDot count={c.unread_count} /> : null}
        </View>
        <View style={[s.line, { gap: 6, marginTop: 2 }]}>
          {sig?.waiting && c.status !== 'resolved' ? <Waiting since={sig.waiting} /> : null}
          {sig?.score != null && sig.score >= 50 ? <Badge label={`🔥 ${Math.round(sig.score)}`} fg={colors.danger} bg={colors.dangerSoft} /> : null}
          {stage ? <Badge label={stage.label} fg={stage.fg} bg={stage.bg} /> : null}
          {c.assignee_id === me ? <Badge label="لي" fg={colors.brand} bg={colors.brandSoft} /> : !c.assignee_id ? <Badge label="بدون مسؤول" fg={colors.warning} bg={colors.warningSoft} /> : null}
          {c.status === 'resolved' ? <Badge label="تم الحل" fg={colors.success} bg={colors.successSoft} /> : null}
          {disconnected ? <Badge label="الرقم مفصول" fg={colors.danger} bg={colors.dangerSoft} /> : null}
          {c.inbox_channels?.channel_type === 'email' ? <Badge label="✉️ إيميل" fg={colors.brand} bg={colors.brandSoft} /> : null}
        </View>
      </View>
    </Tap>
  );
});

export default function Inbox() {
  const { userId, inboxScope } = useAuth();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<InboxTab>('all');
  useEffect(() => { if (params.tab && ['all', 'waiting', 'mine', 'unassigned', 'unread', 'hot'].includes(params.tab)) setTab(params.tab as InboxTab); }, [params.tab]);
  const [audience, setAudience] = useState<InboxAudience>('students');
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const [channel, setChannel] = useState<InboxChannel>('all');
  const [filter, setFilter] = useState<InboxFilter>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const nFilters = filterCount(filter);
  const q = useConversations(tab, audience, deferred, channel, filter);
  // The spinner shows only for a pull by hand; live updates refresh the list quietly in the background.
  const [pulling, setPulling] = useState(false);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  const quick = useQuickConversationAction();
  // Solve and snooze sit behind a long press. As swipes they caught the finger of somebody who only wanted to scroll.
  const [more, setMore] = useState<Conversation | null>(null);
  const act = (id: string, action: 'resolve' | 'snooze') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    quick.mutate({ id, action }, { onError: (e) => Alert.alert('ما اتعملش', e instanceof Error ? e.message : '') });
  };
  const signals = useInboxSignals(useMemo(() => rows.slice(0, 80).map((r) => r.id), [rows]));
  const tabs = inboxScope === 'all' ? TABS : TABS.filter((t) => t.key !== 'unassigned' && t.key !== 'mine');
  const { width } = useWindowDimensions();
  const split = width >= 860; // iPad / tablets: list + conversation side by side
  const [openId, setOpenId] = useState<string | null>(null);
  const onOpen = (cid: string) => (split ? setOpenId(cid) : router.push(`/chat/${cid}`));

  const list = (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}><SearchBar value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الرقم أو نص الرسالة" /></View>
          <Tap onPress={() => setFilterOpen(true)} style={[s.filter, isFiltered(filter) && { backgroundColor: colors.brand, borderColor: colors.brand }]} accessibilityLabel="فلترة">
            <Icon name="options-outline" size={21} color={isFiltered(filter) ? '#fff' : colors.brand} />
            {nFilters ? <View style={s.filterN}><T w="bold" size={11} style={{ lineHeight: 15 }} color="#0F2A33">{nFilters}</T></View> : null}
          </Tap>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {tabs.map((t) => <Chip key={t.key} label={t.label} active={tab === t.key} onPress={() => setTab(t.key)} />)}
          <View style={{ width: 1, backgroundColor: colors.border, marginHorizontal: 4 }} />
          <Chip label="الطلاب" active={audience === 'students'} onPress={() => setAudience('students')} />
          <Chip label="الوكلاء" active={audience === 'agents'} onPress={() => setAudience('agents')} />
          <View style={{ width: 1, backgroundColor: colors.border, marginHorizontal: 4 }} />
          <Chip label="واتساب" active={channel === 'whatsapp'} onPress={() => setChannel(channel === 'whatsapp' ? 'all' : 'whatsapp')} />
          <Chip label="إيميل" active={channel === 'email'} onPress={() => setChannel(channel === 'email' ? 'all' : 'email')} />
          <Chip label="✉️ صندوق الإيميل" onPress={() => router.push('/mail')} />
        </ScrollView>
      </View>
      {tab === 'waiting' && rows.length ? (
        <Tap onPress={() => router.push('/advisor')} style={s.advisor}>
          <Icon name="play-circle" size={22} color="#fff" />
          <T w="semibold" color="#fff" style={{ flex: 1 }}>ابدأ الرد عليهم واحد ورا التاني</T>
        </Tap>
      ) : null}
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => (
            <Row c={item} me={userId} onOpen={onOpen} onMore={setMore} selected={split && item.id === openId} sig={signals.data?.[item.id]} />
          )}
          extraData={`${openId}-${signals.dataUpdatedAt}`}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={async () => { setPulling(true); try { await q.refetch(); } finally { setPulling(false); } }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 24 }} />}
          ListEmptyComponent={q.isError
            ? <Empty icon="cloud-offline-outline" title="تعذر تحميل المحادثات" hint="اسحب للأسفل للمحاولة مرة أخرى" />
            : <Empty icon="chatbubbles-outline" title={search || nFilters ? 'لا توجد نتائج' : 'لا توجد محادثات هنا'} hint={tab === 'unread' ? 'كل الرسائل مقروءة 👌' : tab === 'waiting' ? 'مفيش حد مستني رد من آخر ١٤ يوم' : tab === 'hot' ? 'مفيش عملاء جديين مستنيين دلوقتي' : undefined} />}
          keyboardDismissMode="on-drag"
        />
      )}
      <InboxFilterSheet visible={filterOpen} value={filter} scope={{ tab, audience, channel, q: deferred }} onClose={() => setFilterOpen(false)} onApply={setFilter} />
      <ActionSheet
        visible={!!more}
        onClose={() => setMore(null)}
        title={more ? contactName(more) : undefined}
        actions={more ? [
          { icon: 'checkmark-done-circle-outline', label: 'تم الحل', color: colors.success, hidden: more.status === 'resolved', onPress: () => act(more.id, 'resolve') },
          { icon: 'time-outline', label: 'أجّل ٣ ساعات', hint: 'بترجع لوحدها بعد ٣ ساعات، أو أول ما العميل يكتب', color: colors.warning, onPress: () => act(more.id, 'snooze') },
        ] : []}
      />
    </View>
  );

  if (!split) return list;
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ width: Math.min(420, Math.round(width * 0.38)), borderEndWidth: StyleSheet.hairlineWidth, borderEndColor: colors.border }}>{list}</View>
      <View style={{ flex: 1 }}>
        {openId ? <ChatView key={openId} id={openId} embedded /> : <Empty icon="chatbubbles-outline" title="اختار محادثة من القائمة" />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  filter: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  filterN: { position: 'absolute', top: -5, end: -5, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FDCA15' },
  advisor: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginVertical: 10, paddingHorizontal: 16, minHeight: 48, borderRadius: 12, backgroundColor: colors.brand },
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card, alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 80 },
});

