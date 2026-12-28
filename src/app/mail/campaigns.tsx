import { ui } from '@/lib/uiText';
import { useBottomSpace } from '@/lib/useBottomSpace';
import { router, Stack } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Card, Empty, Icon, Loading, T, Tap } from '@/components/ui';
import { listTime } from '@/lib/format';
import { CAMPAIGN_STATUS, pct, useCampaigns, type CampaignRow } from '@/lib/email';
import { colors } from '@/lib/theme';


function Row({ c }: { c: CampaignRow }) {
  const st = CAMPAIGN_STATUS[c.status] ?? CAMPAIGN_STATUS.draft;
  const progress = c.total ? (c.sent + c.failed) / c.total : 0;
  return (
    <Tap onPress={() => router.push(`/mail/campaign/${c.id}`)}>
      <Card style={{ gap: 8 }}>
        <View style={s.line}>
          <T w="bold" size={15.5} numberOfLines={1} style={{ flex: 1 }}>{c.name}</T>
          <Badge label={st.label} fg={st.fg} bg={st.bg} />
        </View>
        <T size={12.5} color={colors.muted}>{c.audience === 'agents' ? 'الوكلاء' : 'العملاء'} · {c.account_email} · {listTime(c.created_at)}</T>
        <View style={s.bar}><View style={[s.fill, { width: `${Math.round(progress * 100)}%` }]} /></View>
        <View style={[s.line, { gap: 14 }]}>
          <T size={12.5}>اتبعت {c.sent}/{c.total}</T>
          <T size={12.5} color={colors.muted}>فتح {pct(c.opened, c.sent)}</T>
          <T size={12.5} color={colors.muted}>ضغط {pct(c.clicked, c.sent)}</T>
          {c.bounced ? <T size={12.5} color={colors.danger}>ارتد {c.bounced}</T> : null}
        </View>
        {c.paused_reason && c.status === 'paused' ? <T size={12} color={colors.warning}>{c.paused_reason}</T> : null}
      </Card>
    </Tap>
  );
}

export default function Campaigns() {
  const bottom = useBottomSpace(20);
  const q = useCampaigns();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: ui('حملات الإيميل') }} />
      {q.isLoading ? <Loading /> : q.isError ? (
        <Empty icon="lock-closed-outline" title="مش متاحة" hint={(q.error as Error).message.includes('forbidden') ? 'الحملات محتاجة صلاحية الحملات' : 'اسحب للتحديث'} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={false} onRefresh={() => { void q.refetch(); }} tintColor={colors.brand} />}>
          {!q.data?.length ? <Empty icon="megaphone-outline" title="مفيش حملات لسه" hint="ابعت عروض ورسايل للوكلاء أو العملاء بالإيميل، وتابع مين فتح ومين ضغط" /> : q.data.map((c) => <Row key={c.id} c={c} />)}
        </ScrollView>
      )}
      <Tap onPress={() => router.push('/mail/campaign-new')} style={[s.fab, { bottom }]}>
        <Icon name="add" size={22} color="#fff" />
        <T w="bold" color="#fff">حملة جديدة</T>
      </Tap>
    </View>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.brand },
  fab: { position: 'absolute', bottom: 24, end: 18, backgroundColor: colors.brand, borderRadius: 28, paddingHorizontal: 18, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 4, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
});
