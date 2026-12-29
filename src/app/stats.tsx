import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { Grid, Kpi, PeriodBar } from '@/components/Stats';
import { SectionTitle, T } from '@/components/ui';
import { useMyStats, type Period } from '@/lib/stats';
import { colors } from '@/lib/theme';

export default function MyStats() {
  const [period, setPeriod] = useState<Period>('7d');
  const q = useMyStats(period);
  const d = q.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}>
      <PeriodBar value={period} onChange={setPeriod} />
      <SectionTitle>محتاج تتحرك فيه دلوقتي</SectionTitle>
      <Grid>
        <Kpi icon="chatbubble-ellipses" label="محادثات مستنية ردك" value={d?.waiting} tone={d?.waiting ? 'warning' : 'success'} onPress={() => router.push({ pathname: '/(tabs)', params: { tab: 'mine' } })} />
        <Kpi icon="alarm" label="مهام متأخرة" value={d?.overdue} tone={d?.overdue ? 'danger' : 'success'} onPress={() => router.push('/tasks')} />
      </Grid>
      <SectionTitle>شغلك في الفترة</SectionTitle>
      <Grid>
        <Kpi icon="person-add" label="عملاء جدد اتعينوا لك" value={d?.newLeads} tone="info" />
        <Kpi icon="hand-left" label="ليدز استلمتها من التطبيق" value={d?.claimed} />
        <Kpi icon="call" label="مكالمات وتواصل مسجّل" value={d?.activities} />
        <Kpi icon="checkmark-done" label="مهام خلصتها" value={d?.tasksDone} tone="success" />
        <Kpi icon="paper-plane" label="رسائل بعتها من التطبيق" value={d?.messagesSent} />
        <Kpi icon="trophy" label="عملاء اتحولوا لطلاب" value={d?.converted} tone="success" />
      </Grid>
      <SectionTitle>حمل الشغل الحالي</SectionTitle>
      <Grid>
        <Kpi icon="people" label="عملاء مفتوحين معاك" value={d?.openLeads} onPress={() => router.push({ pathname: '/leads', params: { owner: 'mine' } })} />
        <Kpi icon="briefcase" label="صفقات نشطة" value={d?.activeDeals} />
        <Kpi icon="ribbon" label="قبول أو دفع أو تسجيل" value={d?.wonDeals} tone="success" hint="خلال الفترة" />
      </Grid>
      <T size={12} color={colors.faint}>الأرقام بتتحسب من نفس بيانات لوحة التحكم. «رسائل بعتها» بتحسب اللي اتبعت من التطبيق بس.</T>
    </ScrollView>
  );
}
