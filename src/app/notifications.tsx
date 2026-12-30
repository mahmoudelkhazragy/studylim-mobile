import { ui } from '@/lib/uiText';
import { FlashList } from '@shopify/flash-list';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Chip, Empty, Icon, Loading, T, Tap, type IconName } from '@/components/ui';
import { useMarkNotificationsRead, useNotifications, type AppNotification } from '@/lib/crmQueries';
import { listTime } from '@/lib/format';
import { colors } from '@/lib/theme';

const ICON: Record<string, [IconName, string]> = {
  whatsapp_message: ['logo-whatsapp', colors.whatsapp],
  new_lead: ['person-add', colors.info],
  lead_assigned: ['person-add', colors.brand],
  inbox_unanswered: ['time', colors.warning],
  inbox_handoff: ['hand-left', colors.warning],
  deal_stage_change: ['briefcase', '#7E22CE'],
  after_sales_reminder: ['alarm', colors.warning],
  after_sales_assigned: ['clipboard', colors.brand],
  papers_ready: ['document-attach', colors.danger],
  operational_alert: ['warning', colors.danger],
  agency_request: ['business', colors.danger],
  agency_joined: ['business', colors.success],
  escalation: ['alert-circle', colors.danger],
};

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function open(n: AppNotification) {
  const p = (n.payload || {}) as Record<string, unknown>;
  if (p.agency_requests || n.type === 'agency_request') return router.push('/agents');
  if (p.case_id) return router.push(`/station/${String(p.case_id)}`);
  if (p.agent_id && !p.agency_application_id && !p.agent_student_id) return router.push(`/agents/${String(p.agent_id)}`);
  if (p.agency_application_id) return router.push(`/agents/application/${String(p.agency_application_id)}`);
  if (p.agent_student_id && n.type === 'agency_page_student') return router.push(`/agent-student/${String(p.agent_student_id)}`);
  if (p.agent_student_id) return router.push(`/agents/student/${String(p.agent_student_id)}`);
  const conv = (p.conversation_id as string) || (n.entity_type === 'conversation' ? n.entity_id : null);
  if (conv) return router.push(`/chat/${conv}`);
  const lead = (p.lead_id as string) || (n.entity_type === 'lead' ? n.entity_id : null);
  if (lead) return router.push(`/lead/${lead}`);
  const deal = (p.deal_id as string) || (n.entity_type === 'deal' ? n.entity_id : null);
  if (deal) return router.push(`/deal/${deal}`);
  const id = n.link?.match(UUID)?.[0];
  if (id && n.link?.includes('lead')) return router.push(`/lead/${id}`);
  if (id && n.link?.includes('inbox')) return router.push(`/chat/${id}`);
}

export default function Notifications() {
  const q = useNotifications();
  const markRead = useMarkNotificationsRead();
  const [all, setAll] = useState(false);
  const rows = useMemo(() => (q.data || []).filter((n) => all || n.type !== 'whatsapp_message'), [q.data, all]);
  const unread = (q.data || []).filter((n) => !n.is_read).length;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{
        title: ui('الإشعارات'),
        headerRight: () => unread ? <Tap onPress={() => markRead.mutate(undefined)} hitSlop={8}><T w="semibold" size={14} color={colors.brand}>قراءة الكل</T></Tap> : null,
      }} />
      <View style={s.filters}>
        <Chip label="المهمة" active={!all} onPress={() => setAll(false)} />
        <Chip label="الكل (مع رسائل واتساب)" active={all} onPress={() => setAll(true)} />
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(n) => n.id}
          renderItem={({ item: n }) => {
            const [icon, color] = ICON[n.type] || ['notifications', colors.brand];
            return (
              <Tap onPress={() => { if (!n.is_read) markRead.mutate([n.id]); open(n); }} style={[s.row, !n.is_read && { backgroundColor: colors.selected }]}>
                <View style={[s.icon, { backgroundColor: `${color}1A` }]}><Icon name={icon} size={20} color={color} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T w={n.is_read ? 'medium' : 'bold'} size={14.5} numberOfLines={2}>{n.title}</T>
                  {n.message ? <T size={13} color={colors.muted} numberOfLines={2}>{n.message}</T> : null}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <T size={11.5} color={colors.faint}>{listTime(n.created_at)}</T>
                  {!n.is_read ? <View style={s.dot} /> : null}
                </View>
              </Tap>
            );
          }}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={<Empty icon="notifications-off-outline" title="لا توجد إشعارات" />}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 8, padding: 12, backgroundColor: colors.card },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card, alignItems: 'center' },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brand },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 70 },
});
