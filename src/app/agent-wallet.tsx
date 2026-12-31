import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Loading, T } from '@/components/ui';
import { MONEY_STATUS, money, statementHtml, useAgentHome, useRequestPayout, useWallet } from '@/lib/agentPortal';
import { dayLabel } from '@/lib/format';
import { isRTL, t } from '@/lib/i18n';
import { colors } from '@/lib/theme';

/** The agency owner's money: what is due, what was paid, and asking for it. */
export default function AgencyWallet() {
  const home = useAgentHome();
  const wallet = useWallet();
  const payout = useRequestPayout();
  const [pdfBusy, setPdfBusy] = useState(false);
  const a = home.data?.agent, w = wallet.data;
  const cur = home.data?.money.currency || 'USD';
  if (home.isLoading) return <Loading />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={wallet.isRefetching} onRefresh={() => { home.refetch(); wallet.refetch(); }} />}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1, gap: 2 }}><T size={12} color={colors.muted}>{t('مستحق لك')}</T><T w="bold" size={19} color={colors.gold}>{home.data ? money(home.data.money.due, cur) : '—'}</T></Card>
        <Card style={{ flex: 1, gap: 2 }}><T size={12} color={colors.muted}>{t('اتصرف لك')}</T><T w="bold" size={19} color={colors.success}>{home.data ? money(home.data.money.paid, cur) : '—'}</T></Card>
      </View>
      <Card style={{ padding: 0 }}>
        {(w?.commissions || []).map((c) => (
          <View key={c.id} style={s.row}>
            <View style={{ flex: 1 }}>
              <T size={14}>{c.student || t('عمولة')}</T>
              <T size={11.5} color={colors.faint}>{MONEY_STATUS[c.status] || c.status}{c.due ? ` · ${dayLabel(c.due)}` : ''}</T>
            </View>
            <T w="semibold">{money(c.amount, c.currency)}</T>
          </View>
        ))}
        {(w?.payouts || []).map((p) => (
          <View key={p.id} style={s.row}>
            <Icon name={['paid', 'completed'].includes(p.status) ? 'arrow-down-circle-outline' : 'time-outline'} size={20} color={['paid', 'completed'].includes(p.status) ? colors.success : colors.warning} />
            <View style={{ flex: 1 }}>
              <T size={14}>{t('تحويل')}{p.ref ? ` ${p.ref}` : ''}</T>
              <T size={11.5} color={colors.faint}>{MONEY_STATUS[p.status] || p.status}{p.date ? ` · ${dayLabel(p.date)}` : ''}</T>
            </View>
            <T w="semibold" color={['paid', 'completed'].includes(p.status) ? colors.success : colors.text}>{money(p.amount, p.currency)}</T>
          </View>
        ))}
        {w && !w.commissions.length && !w.payouts.length ? <T size={13} color={colors.muted} style={{ padding: 14 }}>{t('العمولة بتظهر هنا أول ما الطالب يدفع ويتأكد التسجيل.')}</T> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title={t('اطلب صرف')} icon="cash-outline" style={{ flex: 1 }} loading={payout.isPending} onPress={() => Alert.alert(t('اطلب صرف'), t('هنبعت طلب صرف بكل العمولة المعتمدة، وفريقنا هيتواصل معاك.'), [
          { text: t('إلغاء'), style: 'cancel' },
          { text: t('تمام'), onPress: () => payout.mutate(undefined, {
            onSuccess: (r) => Alert.alert(t('تم ✅'), t('اتبعت طلب صرف {0}.', money(r.amount, r.currency))),
            onError: (e) => Alert.alert(t('اطلب صرف'), e instanceof Error ? e.message : ''),
          }) },
        ])} />
        <Button title={t('كشف حساب PDF')} icon="document-text-outline" variant="soft" style={{ flex: 1 }} loading={pdfBusy} disabled={!w} onPress={async () => {
          if (!w || !a) return;
          setPdfBusy(true);
          try {
            const { uri } = await Print.printToFileAsync({ html: statementHtml({ name: a.company || a.name, code: a.code }, w, isRTL) });
            await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
          } catch (e) { Alert.alert(t('كشف حساب PDF'), e instanceof Error ? e.message : ''); } finally { setPdfBusy(false); }
        }} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
