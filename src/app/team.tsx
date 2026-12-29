import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Grid, Kpi, PeriodBar } from '@/components/Stats';
import { Avatar, Badge, Card, Empty, Loading, SectionTitle, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useTeamLive, useTeamStats, type Period } from '@/lib/stats';
import { colors } from '@/lib/theme';

export default function Team() {
  const { inboxScope } = useAuth();
  const allowed = inboxScope === 'all';
  const [period, setPeriod] = useState<Period>('7d');
  const q = useTeamStats(period, allowed);
  const live = useTeamLive(allowed);
  if (!allowed) return <Empty icon="lock-closed-outline" title="الشاشة دي للمديرين بس" />;
  const d = q.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}>
      <PeriodBar value={period} onChange={setPeriod} />
      <Grid>
        <Kpi icon="person-outline" label="عملاء بدون مسؤول" value={d?.unassignedLeads} tone={d?.unassignedLeads ? 'warning' : 'success'} onPress={() => router.push({ pathname: '/leads', params: { owner: 'unassigned' } })} />
        <Kpi icon="chatbubbles-outline" label="محادثات بدون مسؤول" value={d?.unassignedConvs} tone={d?.unassignedConvs ? 'warning' : 'success'} onPress={() => router.push({ pathname: '/(tabs)', params: { tab: 'unassigned' } })} />
        <Kpi icon="time-outline" label="محادثات مستنية رد أكتر من ٣٠ دقيقة" value={d?.waitingLong} tone={d?.waitingLong ? 'danger' : 'success'} onPress={() => router.push({ pathname: '/(tabs)', params: { tab: 'unread' } })} />
      </Grid>
      <SectionTitle>الفريق</SectionTitle>
      {q.isLoading ? <Loading /> : (
        <Card style={{ paddingVertical: 4 }}>
          {(d?.rows || []).map((r, i) => (
            <View key={r.id} style={[s.row, i === (d?.rows.length || 0) - 1 && { borderBottomWidth: 0 }]}>
              <Avatar name={r.name} size={40} />
              <View style={{ flex: 1, gap: 4 }}>
                <T w="semibold" size={15}>{r.name}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                  <Badge label={`${r.openLeads} عميل مفتوح`} fg={colors.brand} bg={colors.brandSoft} />
                  {r.waiting ? <Badge label={`${r.waiting} مستني رد`} fg={colors.warning} bg={colors.warningSoft} /> : null}
                  {r.overdue ? <Badge label={`${r.overdue} مهمة متأخرة`} fg={colors.danger} bg={colors.dangerSoft} /> : null}
                  {(() => {
                    const l = live.data?.[r.id];
                    const seen = l?.last_seen ? (Date.now() - new Date(l.last_seen).getTime()) / 60000 : null;
                    return (
                      <>
                        {seen !== null && seen < 10 ? <Badge label="🟢 أونلاين" fg={colors.success} bg={colors.successSoft} /> : seen !== null && seen < 24 * 60 ? <Badge label={`آخر ظهور ${seen < 60 ? `${Math.round(seen)} د` : `${Math.round(seen / 60)} س`}`} fg={colors.muted} bg={colors.chip} /> : null}
                        {l?.replies ? <Badge label={`${l.replies} رد النهارده`} fg={colors.info} bg={colors.infoSoft} /> : null}
                        {l?.avg_min != null ? <Badge label={`متوسط الرد ${l.avg_min < 60 ? `${l.avg_min} د` : `${Math.round(l.avg_min / 60)} س`}`} fg={l.avg_min <= 15 ? colors.success : l.avg_min <= 60 ? colors.warning : colors.danger} bg={l.avg_min <= 15 ? colors.successSoft : l.avg_min <= 60 ? colors.warningSoft : colors.dangerSoft} /> : null}
                      </>
                    );
                  })()}
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T w="bold" size={16} color={colors.success}>{r.converted}</T>
                <T size={11} color={colors.muted}>تحويل · {r.newLeads} جديد</T>
              </View>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
