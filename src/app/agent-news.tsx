import { FlashList } from '@shopify/flash-list';
import { router, Stack } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Empty, Icon, Loading, T, Tap, type IconName } from '@/components/ui';
import { agencyPlace } from '@/lib/agencyPlace';
import { STAGES } from '@/lib/agentPortal';
import { useMarkNotificationsRead, useNotifications } from '@/lib/crmQueries';
import { listTime } from '@/lib/format';
import { lang, t } from '@/lib/i18n';
import { agencyNews } from '@/lib/shared/agencyNews';
import { colors } from '@/lib/theme';

const ICON: Record<string, IconName> = { stage: 'school', message: 'chatbubble-ellipses', paper_back: 'alert-circle', file: 'document-attach', commission: 'wallet', payout: 'wallet' };

/** Everything the agency was told about its students, newest first. */
export default function AgencyNews() {
  const q = useNotifications(), read = useMarkNotificationsRead();
  const rows = q.data || [], unread = rows.some((n) => !n.is_read);
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t('الإشعارات'), headerRight: () => unread ? <Tap onPress={() => read.mutate(undefined)} hitSlop={8} style={{ marginEnd: 14 }}><T w="semibold" size={14} color={colors.brand}>{t('قراءة الكل')}</T></Tap> : null }} />
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(n) => n.id}
          renderItem={({ item: n }) => {
            const event = String(n.payload?.event || ''), color = event === 'paper_back' ? colors.danger : colors.brand;
            return (
              <Tap onPress={() => { if (!n.is_read) read.mutate([n.id]); router.push(agencyPlace({ ...n.payload, type: n.type })); }} style={[s.row, !n.is_read && { backgroundColor: colors.selected }]}>
                <View style={[s.icon, { backgroundColor: `${color}1A` }]}><Icon name={ICON[event] || 'notifications'} size={20} color={color} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T w={n.is_read ? 'medium' : 'bold'} size={14.5} numberOfLines={2}>{(n.type === 'agency_news' && agencyNews(n.payload, lang, (k) => STAGES[k]?.label || k)) || n.title}</T>
                  {n.message ? <T size={13} color={colors.muted} numberOfLines={2}>{n.message}</T> : null}
                </View>
                <T size={11.5} color={colors.faint}>{listTime(n.created_at)}</T>
              </Tap>
            );
          }}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={<Empty icon="notifications-off-outline" title={t('لا توجد إشعارات')} />}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card, alignItems: 'center' },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 70 },
});
