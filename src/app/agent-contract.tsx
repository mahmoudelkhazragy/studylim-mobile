import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useRef, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Field } from '@/components/AgentBits';
import { Sheet } from '@/components/Sheet';
import { SignaturePad, type SignaturePadRef } from '@/components/SignaturePad';
import { Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { useAgentHome } from '@/lib/agentPortal';
import { contractUrl, fillTemplate, useAgentContracts, useSignContract, type ContractTemplate, type SignFields } from '@/lib/contracts';
import { dayLabel } from '@/lib/format';
import { t } from '@/lib/i18n';
import { colors, radius } from '@/lib/theme';

const STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: 'مستني اعتماد StudyLim', color: colors.warning },
  active: { label: 'ساري ✅', color: colors.success },
  rejected: { label: 'محتاج تعديل', color: colors.danger },
  expired: { label: 'منتهي', color: colors.muted },
};

/** Render the template text natively: headings, paragraphs and the commission table rows. */
function ContractText({ body }: { body: string }) {
  const blocks = useMemo(() => body.split('\n').map((l) => l.trim()).filter((l) => l && !/^\|\s*-+/.test(l) && l !== '|  |  |'), [body]);
  return (
    <View style={{ gap: 6 }}>
      {blocks.map((l, i) => l.startsWith('# ')
        ? <T key={i} w="bold" size={15} color={colors.brand} style={{ marginTop: 8 }}>{l.slice(2)}</T>
        : l.startsWith('|')
          ? <View key={i} style={s.trow}>{l.replace(/^\||\|$/g, '').split('|').map((c, j) => <T key={j} size={13.5} w={/\*\*/.test(c) ? 'semibold' : 'regular'} style={{ flex: 1 }}>{c.replace(/\*\*/g, '').trim()}</T>)}</View>
          : <T key={i} size={13.5} style={{ lineHeight: 23 }}>{l.replace(/\*\*/g, '')}</T>)}
    </View>
  );
}

export default function AgentContract() {
  const q = useAgentContracts();
  const home = useAgentHome();
  const sign = useSignContract();
  const [tpl, setTpl] = useState<ContractTemplate | null>(null);
  const [f, setF] = useState<SignFields>({ agency_legal_name: '', agency_address: '', agency_tax: '', agency_email: '', signer_name: '', signer_title: '' });
  const [agree, setAgree] = useState(false);
  const [sigOpen, setSigOpen] = useState(false);
  const pad = useRef<SignaturePadRef>(null);
  const set = (k: keyof SignFields) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const d = q.data;
  if (q.isLoading) return <Loading />;
  if (!d) return <Empty icon="document-text-outline" title={t('تعذر تحميل البيانات')} />;

  const open = (tp: ContractTemplate) => {
    setTpl(tp);
    setAgree(false);
    setF({ agency_legal_name: d.agency.name || '', agency_address: d.agency.address || '', agency_tax: typeof d.agency.tax === 'string' ? d.agency.tax : '', agency_email: d.agency.email || '', signer_name: '', signer_title: '' });
  };
  const signedKeys = new Set(d.contracts.filter((c) => c.status === 'pending' || c.status === 'active').map((c) => c.template || ''));
  const view = async (path: string | null) => {
    if (!path) return;
    try { await WebBrowser.openBrowserAsync(await contractUrl(path)); } catch (e) { Alert.alert(t('العقود'), e instanceof Error ? e.message : ''); }
  };

  const submit = async () => {
    if (!tpl || !home.data?.agent.id) return;
    const sig = await pad.current?.read();
    if (!sig) { Alert.alert(t('التوقيع'), t('وقّع بصباعك في المربع الأول.')); return; }
    setSigOpen(false);
    sign.mutate({ agentId: home.data.agent.id, tpl, fields: f, signature: sig }, {
      onSuccess: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        Alert.alert(t('تم ✅'), t('العقد اتوقّع واتبعت لـ StudyLim للاعتماد، وهيوصلك إشعار أول ما يتعتمد.'));
        setTpl(null);
      },
      onError: (e) => Alert.alert(t('ما اتوقّعش'), e instanceof Error ? e.message : ''),
    });
  };

  if (tpl) {
    const ready = f.agency_legal_name.trim() && f.agency_address.trim() && f.agency_email.trim() && f.signer_name.trim() && f.signer_title.trim();
    return (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <T w="bold" size={17}>{tpl.title}</T>
        {tpl.subtitle ? <T size={13} color={colors.muted}>{tpl.subtitle}</T> : null}
        <SectionTitle>{t('بيانات الوكالة في العقد')}</SectionTitle>
        <Field label={t('الاسم القانوني للوكالة')} required value={f.agency_legal_name} onChangeText={set('agency_legal_name')} />
        <Field label={t('العنوان المسجل')} required value={f.agency_address} onChangeText={set('agency_address')} />
        <Field label={t('رقم التسجيل أو الرقم الضريبي')} value={f.agency_tax} onChangeText={set('agency_tax')} />
        <Field label={t('بريد الإخطارات الإلكتروني')} required value={f.agency_email} onChangeText={set('agency_email')} keyboardType="email-address" autoCapitalize="none" />
        <Field label={t('اسم الموقّع')} required value={f.signer_name} onChangeText={set('signer_name')} />
        <Field label={t('صفة الموقّع')} required value={f.signer_title} onChangeText={set('signer_title')} placeholder={t('مثلا: المدير العام')} />
        <SectionTitle>{t('نص العقد')}</SectionTitle>
        <Card><ContractText body={fillTemplate(tpl.body, { ...tpl.company, ...f })} /></Card>
        <Tap onPress={() => setAgree(!agree)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name={agree ? 'checkbox' : 'square-outline'} size={24} color={agree ? colors.brand : colors.faint} />
          <T style={{ flex: 1 }}>{t('قرأت العقد وموافق على كل بنوده، وأنا مفوّض بالتوقيع عن الوكالة.')}</T>
        </Tap>
        <Button title={t('التوقيع')} icon="create-outline" disabled={!agree || !ready} loading={sign.isPending} onPress={() => setSigOpen(true)} />
        <Button title={t('إلغاء')} variant="ghost" onPress={() => setTpl(null)} />
        <Sheet visible={sigOpen} onClose={() => setSigOpen(false)} title={t('وقّع بصباعك')} scroll={false}>
          <View style={{ gap: 12 }}>
            <SignaturePad ref={pad} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title={t('مسح')} variant="soft" style={{ flex: 1 }} onPress={() => pad.current?.clear()} />
              <Button title={t('تأكيد التوقيع')} style={{ flex: 2 }} onPress={submit} />
            </View>
          </View>
        </Sheet>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      {d.contracts.length ? (
        <>
          <SectionTitle>{t('عقودي')}</SectionTitle>
          <Card style={{ padding: 0 }}>
            {d.contracts.map((c) => {
              const st = STATUS[c.status] || { label: c.status, color: colors.muted };
              return (
                <Tap key={c.id} style={s.row} onPress={() => view(c.file)} disabled={!c.file}>
                  <Icon name="document-text-outline" size={22} color={colors.brand} />
                  <View style={{ flex: 1 }}>
                    <T w="semibold">{c.number || t('عقد')}</T>
                    <T size={12} color={colors.muted}>{[c.start ? dayLabel(c.start) : null, c.end ? `→ ${dayLabel(c.end)}` : null].filter(Boolean).join(' ')}</T>
                  </View>
                  <T size={12.5} w="semibold" color={st.color}>{t(st.label)}</T>
                </Tap>
              );
            })}
          </Card>
        </>
      ) : null}
      <SectionTitle>{t('العقود المتاحة للتوقيع')}</SectionTitle>
      {!d.is_owner ? <T color={colors.muted}>{t('التوقيع لصاحب الوكالة بس.')}</T> : null}
      {d.templates.map((tp) => (
        <Card key={tp.id} style={{ gap: 6 }}>
          <T w="semibold">{tp.title}</T>
          {tp.subtitle ? <T size={12.5} color={colors.muted}>{tp.subtitle}</T> : null}
          {signedKeys.has(tp.key) ? <T size={12.5} color={colors.success}>{t('متوقّع بالفعل')}</T>
            : d.is_owner ? <Button title={t('قراءة وتوقيع')} icon="create-outline" onPress={() => open(tp)} /> : null}
        </Card>
      ))}
      {!d.templates.length ? <T color={colors.muted}>{t('مفيش عقود جديدة دلوقتي.')}</T> : null}
      <Button title={t('رجوع')} variant="ghost" onPress={() => router.back()} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  trow: { flexDirection: 'row', gap: 8, paddingVertical: 6, paddingHorizontal: 8, borderRadius: radius.sm, backgroundColor: colors.bg },
});
