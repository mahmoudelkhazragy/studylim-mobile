import { isRTL } from '@/lib/i18n';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Button, Card, Empty, Loading, SectionTitle, T } from '@/components/ui';
import { listTime } from '@/lib/format';
import { CAMPAIGN_STATUS, campaignAction, htmlToText, pct, useCampaign } from '@/lib/email';
import { colors } from '@/lib/theme';

function Stat({ label, value, sub, tone = colors.text }: { label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <View style={s.stat}>
      <T w="bold" size={20} color={tone}>{value}</T>
      <T size={12} color={colors.muted}>{label}</T>
      {sub ? <T size={11.5} color={colors.faint}>{sub}</T> : null}
    </View>
  );
}

const R_STATUS: Record<string, { label: string; fg: string; bg: string }> = {
  pending: { label: 'في الانتظار', fg: colors.muted, bg: colors.bg },
  sent: { label: 'اتبعت', fg: colors.success, bg: colors.successSoft },
  failed: { label: 'فشل', fg: colors.danger, bg: colors.dangerSoft },
  bounced: { label: 'ارتد', fg: colors.danger, bg: colors.dangerSoft },
  skipped: { label: 'اتشال', fg: colors.muted, bg: colors.bg },
  cancelled: { label: 'اتلغى', fg: colors.muted, bg: colors.bg },
  unsubscribed: { label: 'ألغى الاشتراك', fg: colors.warning, bg: colors.warningSoft },
};

export default function CampaignDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useCampaign(id);
  const [busy, setBusy] = useState(false);
  if (q.isLoading) return <Loading />;
  if (!q.data?.campaign) return <Empty icon="mail-outline" title="الحملة مش موجودة" />;
  const { campaign: c, by_status: bs, recent, warmup } = q.data;
  const st = CAMPAIGN_STATUS[c.status] ?? CAMPAIGN_STATUS.draft;
  const pending = bs.pending ?? 0;
  const progress = c.total_recipients ? (c.total_recipients - pending) / c.total_recipients : 0;

  const act = (action: 'launch' | 'pause' | 'resume' | 'cancel', confirm?: string) => {
    const go = async () => {
      setBusy(true);
      try { await campaignAction(c.id, action); await q.refetch(); } catch (e) { Alert.alert('ما اتنفذش', (e as Error).message); } finally { setBusy(false); }
    };
    if (confirm) Alert.alert(confirm, undefined, [{ text: 'رجوع', style: 'cancel' }, { text: 'تأكيد', style: action === 'cancel' ? 'destructive' : 'default', onPress: go }]);
    else void go();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => { void q.refetch(); }} tintColor={colors.brand} />}>
      <Stack.Screen options={{ title: c.name }} />
      <Card style={{ gap: 8 }}>
        <View style={s.line}>
          <T w="bold" size={17} style={{ flex: 1 }}>{c.name}</T>
          <Badge label={st.label} fg={st.fg} bg={st.bg} />
        </View>
        <T size={13} color={colors.muted}>{c.audience === 'agents' ? 'الوكلاء' : 'العملاء'} · من {c.account_email} · {c.per_minute} في الدقيقة</T>
        <View style={s.bar}><View style={[s.fill, { width: `${Math.round(progress * 100)}%` }]} /></View>
        <T size={12.5} color={colors.muted}>{c.total_recipients - pending} من {c.total_recipients} اتعالجوا{pending ? ` · فاضل ${pending} (حوالي ${Math.ceil(pending / Math.max(1, c.per_minute))} دقيقة)` : ''}</T>
        {c.status === 'paused' && c.paused_reason ? <T size={13} color={colors.warning}>سبب التوقف: {c.paused_reason}</T> : null}
        {c.status === 'sending' ? <T size={12} color={colors.faint}>النهارده اتبعت {warmup.sent_today} من {warmup.daily_cap} (حد تسخين السيرفر). اللي فاضل بيكمّل بكرة تلقائيًا.</T> : null}
      </Card>

      <View style={s.grid}>
        <Stat label="اتبعت" value={c.sent_count} />
        <Stat label="فتحوا" value={pct(c.opened_count, c.sent_count)} sub={`${c.opened_count}`} tone={colors.brand} />
        <Stat label="ضغطوا لينك" value={pct(c.clicked_count, c.sent_count)} sub={`${c.clicked_count}`} tone={colors.success} />
        <Stat label="ارتدت" value={c.bounced_count} tone={c.bounced_count ? colors.danger : colors.text} />
        <Stat label="ألغوا الاشتراك" value={c.unsub_count} tone={c.unsub_count ? colors.warning : colors.text} />
        <Stat label="فشل" value={c.failed_count} tone={c.failed_count ? colors.danger : colors.text} />
      </View>
      <T size={11.5} color={colors.faint} style={{ marginTop: -6 }}>نسبة الفتح تقريبية: بعض برامج الإيميل بتمنع الصور فمش بتتحسب. الردود بتوصل صندوق الإيميل كمحادثات عادية.</T>

      <View style={{ gap: 8 }}>
        {c.status === 'draft' ? <Button title="إطلاق الحملة" icon="rocket-outline" loading={busy} onPress={() => act('launch', `إطلاق الحملة لـ ${c.total_recipients} مستلم؟`)} /> : null}
        {c.status === 'sending' ? <Button title="إيقاف مؤقت" variant="soft" icon="pause-outline" loading={busy} onPress={() => act('pause')} /> : null}
        {c.status === 'paused' ? <Button title="استكمال" icon="play-outline" loading={busy} onPress={() => act('resume')} /> : null}
        {['draft', 'sending', 'paused'].includes(c.status) ? <Button title="إلغاء الحملة" variant="danger" icon="close-circle-outline" disabled={busy} onPress={() => act('cancel', 'إلغاء الحملة؟ اللي اتبعت مش هيرجع، والباقي مش هيتبعت.')} /> : null}
      </View>

      <View>
        <SectionTitle>الرسالة</SectionTitle>
        <Card style={{ gap: 6 }}>
          <T w="semibold">{c.email_subject}</T>
          <T size={14} color={colors.muted} selectable>{c.body_text || htmlToText(c.email_body_html || '')}</T>
        </Card>
      </View>

      <View>
        <SectionTitle>آخر المستلمين</SectionTitle>
        <Card style={{ paddingVertical: 4 }}>
          {recent.map((r, i) => {
            const rs = R_STATUS[r.status] ?? R_STATUS.pending;
            return (
              <View key={`${r.email}-${i}`} style={[s.rrow, i > 0 && s.sep]}>
                <View style={{ flex: 1 }}>
                  <T size={14} numberOfLines={1}>{r.name || r.email}</T>
                  <T size={12} color={colors.faint} numberOfLines={1} style={{ writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' }}>{r.email}</T>
                  {r.error ? <T size={11.5} color={colors.danger} numberOfLines={2}>{r.error}</T> : null}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <Badge label={rs.label} fg={rs.fg} bg={rs.bg} />
                  <T size={11} color={colors.faint}>{r.clicked_at ? '👆 ضغط' : r.opened_at ? '👁 فتح' : r.at && r.status === 'sent' ? listTime(r.at) : ''}</T>
                </View>
              </View>
            );
          })}
        </Card>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { height: 7, borderRadius: 4, backgroundColor: colors.bg, overflow: 'hidden' },
  fill: { height: 7, backgroundColor: colors.brand },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '31%', flexGrow: 1, backgroundColor: colors.card, borderRadius: 14, padding: 12, gap: 2, alignItems: 'center' },
  rrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
