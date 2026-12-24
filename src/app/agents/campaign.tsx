import * as Haptics from 'expo-haptics';
import { useDeferredValue, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Badge, Button, Card, Chip, Empty, Loading, SectionTitle, T } from '@/components/ui';
import { agentErrorText, useAgentCampaigns, useAgentMeta, useCampaignTargets, useSendAgentCampaign, type AgentCampaign } from '@/lib/agents';
import { dateShort } from '@/lib/format';
import { colors, fonts, radius } from '@/lib/theme';

const STATUS: [string | null, string][] = [[null, 'كل الحالات'], ['active', 'نشط'], ['imported_no_login', 'بدون حساب'], ['pending', 'قيد المراجعة']];

/** Rough duration at the server's hard cap of one message per minute. */
function eta(n: number) {
  if (n < 60) return `حوالي ${n} دقيقة`;
  const h = Math.ceil(n / 60);
  return h < 24 ? `حوالي ${h} ساعة` : `حوالي ${Math.ceil(h / 24)} يوم`;
}

const JOB_STATUS: Record<string, { label: string; fg: string; bg: string }> = {
  completed: { label: 'خلصت', fg: colors.success, bg: colors.successSoft },
  running: { label: 'شغالة', fg: colors.info, bg: colors.infoSoft },
  queued: { label: 'في الطابور', fg: colors.info, bg: colors.infoSoft },
  scheduled: { label: 'مجدولة', fg: colors.info, bg: colors.infoSoft },
  paused: { label: 'متوقفة مؤقتًا', fg: colors.warning, bg: colors.warningSoft },
  failed: { label: 'فشلت', fg: colors.danger, bg: colors.dangerSoft },
  cancelled: { label: 'اتلغت', fg: colors.muted, bg: colors.bg },
};

function CampaignRow({ c }: { c: AgentCampaign }) {
  const st = c.paused ? JOB_STATUS.paused : JOB_STATUS[c.status] || { label: c.status, fg: colors.muted, bg: colors.bg };
  const done = (c.sent || 0) + (c.failed || 0);
  const pct = c.total ? Math.min(100, Math.round((done / c.total) * 100)) : 0;
  return (
    <View style={s.camp}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T w="semibold" size={14} style={{ flex: 1 }} numberOfLines={1}>{c.name || 'حملة وكلاء'}</T>
        <Badge label={st.label} fg={st.fg} bg={st.bg} />
      </View>
      {c.preview ? <T size={12.5} color={colors.muted} numberOfLines={2}>{c.preview}</T> : null}
      <View style={s.bar}><View style={[s.barFill, { width: `${pct}%` }]} /></View>
      <T size={11.5} color={colors.faint}>
        {`${c.sent || 0} اتبعت · ${c.failed || 0} فشل · من ${c.total || 0}`}{c.by ? ` · ${c.by}` : ''}{c.created_at ? ` · ${dateShort(c.created_at)}` : ''}
      </T>
    </View>
  );
}

export default function AgentCampaign() {
  const meta = useAgentMeta();
  const allowed = !!meta.data?.can_bulk;
  const [status, setStatus] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const targets = useCampaignTargets({ status, country, owner, search: deferred }, allowed);
  const campaigns = useAgentCampaigns(allowed);
  const send = useSendAgentCampaign();

  if (meta.isLoading) return <Loading />;
  if (!allowed) return <Empty icon="lock-closed-outline" title="معندكش صلاحية للرسائل الجماعية" />;

  const count = targets.data?.count ?? 0;
  const canSend = count > 0 && message.trim().length >= 5 && !send.isPending;

  const confirm = () => Alert.alert(
    'إرسال الحملة؟',
    `هتتبعت لـ ${count} وكيل من رقم الشركة، رسالة واحدة كل دقيقة عشان الرقم ما يتحظرش.\nهتاخد ${eta(count)}.`,
    [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'إرسال', onPress: () => send.mutate({ ids: targets.data?.ids || [], message: message.trim(), name: name.trim() || `حملة وكلاء ${new Date().toLocaleDateString('ar-EG')}` }, {
          onSuccess: (r) => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
            setMessage(''); setName('');
            Alert.alert('الحملة اتحطت في الطابور', `${r?.total ?? count} وكيل. تقدر تتابعها تحت.`);
          },
          onError: (e) => Alert.alert('تعذر إرسال الحملة', agentErrorText(e)),
        }),
      },
    ],
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={campaigns.isRefetching} onRefresh={() => { campaigns.refetch(); targets.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}>
      <SectionTitle>مين هيستلم</SectionTitle>
      <Card style={{ gap: 10 }}>
        <TextInput value={search} onChangeText={setSearch} placeholder="فلتر بالاسم (اختياري)" placeholderTextColor={colors.faint} style={s.input} />
        <View style={s.wrap}>{STATUS.map(([k, l]) => <Chip key={l} label={l} active={status === k} onPress={() => setStatus(k)} />)}</View>
        {meta.data?.scope === 'all' ? (
          <View style={s.wrap}>
            <Chip label="كل الوكلاء" active={!owner} onPress={() => setOwner(null)} />
            <Chip label="وكلائي" active={owner === 'me'} onPress={() => setOwner('me')} />
            <Chip label="بدون مسؤول" active={owner === 'none'} onPress={() => setOwner('none')} />
          </View>
        ) : null}
        {meta.data?.countries?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="كل الدول" active={!country} onPress={() => setCountry(null)} />
            {meta.data.countries.slice(0, 15).map((c) => <Chip key={c} label={c} active={country === c} onPress={() => setCountry(country === c ? null : c)} />)}
          </ScrollView>
        ) : null}
        <T w="semibold" size={14} color={colors.brand}>
          {targets.isLoading ? '…' : `${count} وكيل عندهم واتساب`}{count ? ` · ${eta(count)}` : ''}
        </T>
      </Card>

      <SectionTitle>الرسالة</SectionTitle>
      <Card style={{ gap: 10 }}>
        <TextInput value={name} onChangeText={setName} placeholder="اسم الحملة (للمتابعة بس)" placeholderTextColor={colors.faint} style={s.input} />
        <TextInput value={message} onChangeText={setMessage} placeholder="اكتب الرسالة اللي هتوصل للوكلاء" placeholderTextColor={colors.faint} multiline style={[s.input, { minHeight: 140, textAlignVertical: 'top' }]} />
        <T size={12} color={colors.muted}>الإرسال بيكون رسالة واحدة كل دقيقة كحد أقصى، مهما كان عدد الوكلاء.</T>
        <Button title={`إرسال لـ ${count} وكيل`} icon="send" onPress={confirm} loading={send.isPending} disabled={!canSend} />
      </Card>

      <SectionTitle>آخر الحملات</SectionTitle>
      {campaigns.isLoading ? <Loading /> : campaigns.data?.length ? (
        <Card style={{ paddingVertical: 4 }}>{campaigns.data.map((c) => <CampaignRow key={c.id} c={c} />)}</Card>
      ) : <T size={13} color={colors.muted}>لسه مفيش حملات.</T>}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  input: { minHeight: 46, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: 'right' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  camp: { gap: 6, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.brand },
});
