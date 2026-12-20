import { useMutation, useQuery } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Badge, Button, Card, Chip, Icon, Loading, T, Tap } from '@/components/ui';
import { dealStage } from '@/lib/crmQueries';
import { dateShort } from '@/lib/format';
import { waLink } from '@/lib/public';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';
import { chevron, loc, t, tv } from '@/lib/i18n';

interface TrackApp { id: string; stage: string | null; status: string | null; application_number: string | null; intake_term: string | null; updated_at: string; majors: { name?: string; degree?: string; language?: string } | null; universities: { name?: string } | null }
interface TrackData { found: boolean; status: string; deal?: { stage: string | null; tracking_number: string | null; updated_at: string; lead?: { name?: string | null; full_name?: string | null } | null } | null; applications?: TrackApp[] }

const STEPS = ['submitted', 'under_review', 'conditional_acceptance', 'payment_pending', 'accepted', 'enrolled'];
const STEP_LABEL: Record<string, string> = { draft: t('تم استلام الطلب'), docs_pending: t('بانتظار المستندات'), submitted: t('تم التقديم للجامعة'), under_review: t('قيد المراجعة'), waiting_missing_docs: t('بانتظار وثائق ناقصة'), conditional_acceptance: t('قبول مشروط'), payment_pending: t('بانتظار دفع الرسوم'), tuition_paid: t('تم دفع الرسوم'), accepted: t('مقبول'), enrolled: t('تم التسجيل'), rejected: t('مرفوض'), lost: t('مغلق') };

function Progress({ stage }: { stage: string | null }) {
  const idx = Math.max(0, STEPS.indexOf(stage === 'tuition_paid' ? 'payment_pending' : stage || ''));
  const known = STEPS.includes(stage === 'tuition_paid' ? 'payment_pending' : stage || '');
  return (
    <View style={{ gap: 0, marginTop: 6 }}>
      {STEPS.map((st, i) => {
        const done = known && i <= idx;
        return (
          <View key={st} style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ alignItems: 'center', width: 22 }}>
              <View style={[s.dot, done && { backgroundColor: colors.brand, borderColor: colors.brand }]}>{done ? <Icon name="checkmark" size={12} color="#fff" /> : null}</View>
              {i < STEPS.length - 1 ? <View style={[s.line, done && i < idx && { backgroundColor: colors.brand }]} /> : null}
            </View>
            <T size={14} w={known && i === idx ? 'bold' : 'regular'} color={done ? colors.text : colors.faint} style={{ paddingBottom: 14 }}>{STEP_LABEL[st]}</T>
          </View>
        );
      })}
    </View>
  );
}


interface HistoryRow { id: string; from_stage: string | null; to_stage: string | null; notes: string | null; created_at: string }
interface FileRow { id: string; stage: string | null; doc_type: string | null; file_name: string | null; file_url: string | null; status: string | null; reviewer_note: string | null; created_at: string }

const lookup = (raw: string) => {
  const t0 = raw.trim(); const up = t0.toUpperCase();
  const isDeal = up.startsWith('DEAL-'); const isApp = up.startsWith('APP-') || up.startsWith('PHASE1B-');
  return { p_token: !isDeal && !isApp ? t0 : null, p_tracking_number: isDeal ? t0 : null, p_application_number: isApp ? t0 : null };
};

const FILE_STATUS: Record<string, [string, 'success' | 'warning' | 'danger' | 'muted']> = {
  approved: ['مقبول', 'success'], accepted: ['مقبول', 'success'], verified: ['مقبول', 'success'],
  pending: ['قيد المراجعة', 'warning'], uploaded: ['قيد المراجعة', 'warning'], rejected: ['مرفوض', 'danger'], missing: ['ناقص', 'danger'],
};

/** Stage history and documents of one application, from the same functions the website's tracker uses. */
function AppDetails({ code, appId }: { code: string; appId: string }) {
  const [tab, setTab] = useState<'history' | 'files'>('history');
  const keys = lookup(code);
  const hist = useQuery({
    queryKey: ['track-history', appId, code], enabled: !!keys.p_token,
    queryFn: async () => ((await supabase.rpc('get_tracking_stage_history', { p_token: keys.p_token, p_application_id: appId })).data || []) as HistoryRow[],
  });
  const files = useQuery({
    queryKey: ['track-files', appId, code],
    queryFn: async () => ((await supabase.rpc('get_tracking_stage_files_v2', { ...keys, p_application_id: appId })).data || []) as FileRow[],
  });
  const open = async (f: FileRow) => {
    if (!f.file_url) return;
    const { data } = await supabase.functions.invoke('tracking-signed-url', { body: { fileUrl: f.file_url, token: keys.p_token, tracking_number: keys.p_tracking_number, application_number: keys.p_application_number } });
    const url = (data as { url?: string; signedUrl?: string } | null)?.url || (data as { signedUrl?: string } | null)?.signedUrl;
    if (url) Linking.openURL(url);
  };
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Chip label={t('السجل')} active={tab === 'history'} onPress={() => setTab('history')} />
        <Chip label={t('المستندات')} count={files.data?.length} active={tab === 'files'} onPress={() => setTab('files')} />
      </View>
      {tab === 'history' ? (
        !keys.p_token ? <T size={12.5} color={colors.muted}>{t('السجل الكامل بيظهر لما تفتح الرابط اللي وصلك على واتساب.')}</T>
          : hist.isLoading ? <Loading /> : !(hist.data || []).length ? <T size={13} color={colors.muted}>{t('لسه مفيش تحديثات مسجلة.')}</T>
          : (hist.data || []).map((h) => (
            <View key={h.id} style={s.hrow}>
              <View style={s.hdot} />
              <View style={{ flex: 1 }}>
                <T size={14} w="medium">{STEP_LABEL[h.to_stage || ''] || h.to_stage}</T>
                {h.notes ? <T size={12.5} color={colors.muted}>{h.notes}</T> : null}
                <T size={11.5} color={colors.faint}>{dateShort(h.created_at)}</T>
              </View>
            </View>
          ))
      ) : files.isLoading ? <Loading /> : (
        <>
          {!(files.data || []).length ? <T size={13} color={colors.muted}>{t('لسه مفيش مستندات.')}</T> : null}
          {(files.data || []).map((f) => {
            const st = FILE_STATUS[(f.status || '').toLowerCase()];
            const tone = st?.[1] === 'success' ? colors.success : st?.[1] === 'danger' ? colors.danger : st?.[1] === 'warning' ? colors.warning : colors.muted;
            return (
              <Tap key={f.id} onPress={() => open(f)} style={s.file}>
                <Icon name="document-attach-outline" size={20} color={colors.brand} />
                <View style={{ flex: 1 }}>
                  <T size={13.5} numberOfLines={1}>{f.file_name || f.doc_type || t('مستند')}</T>
                  {f.reviewer_note ? <T size={12} color={colors.danger}>{f.reviewer_note}</T> : null}
                </View>
                {st ? <T size={12} w="semibold" color={tone}>{t(st[0])}</T> : null}
              </Tap>
            );
          })}
          <Button title={t('ابعت مستند ناقص على واتساب')} icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(t('عايز أبعت مستندات لطلبي {0}', code)))} style={{ height: 44 }} />
        </>
      )}
    </View>
  );
}

/** Application tracking by code, using the same lookup as the website's tracker. */
export default function Track() {
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(params.code || '');
  const q = useMutation({
    mutationFn: async (raw: string) => {
      const t = raw.trim(); const up = t.toUpperCase();
      const isDeal = up.startsWith('DEAL-'); const isApp = up.startsWith('APP-') || up.startsWith('PHASE1B-');
      const { data, error } = await supabase.rpc('get_tracking_data', { p_token: !isDeal && !isApp ? t : null, p_tracking_number: isDeal ? t : null, p_application_number: isApp ? t : null });
      if (error) throw error;
      if (!isDeal && !isApp && (data as TrackData | null)?.found) supabase.rpc('touch_deal_tracking_token', { p_token: t }).then(() => undefined, () => undefined);
      return (data || { found: false, status: 'not_found' }) as TrackData;
    },
  });
  useEffect(() => {
    if (params.code) { q.mutate(params.code); return; }
    // Reopen the last application the visitor tracked on this device.
    AsyncStorage.getItem('studylim.track.last').then((v) => { if (v) { setCode(v); q.mutate(v); } }).catch(() => undefined);
  }, [params.code]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (q.data?.found && code.trim()) AsyncStorage.setItem('studylim.track.last', code.trim()).catch(() => undefined); }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = q.data;
  const name = d?.deal?.lead?.full_name || d?.deal?.lead?.name;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 10 }}>
        <View style={s.icon}><Icon name="navigate-circle" size={30} color={colors.brand} /></View>
        <T w="bold" size={18}>{t('تتبع طلبك')}</T>
        <T size={13.5} color={colors.muted}>{t('اكتب كود التتبع اللي وصلك على واتساب أو البريد (زي DEAL-… أو APP-…).')}</T>
        <TextInput value={code} onChangeText={setCode} placeholder={t('كود التتبع')} placeholderTextColor={colors.faint} autoCapitalize="characters" autoCorrect={false}
          onSubmitEditing={() => code.trim() && q.mutate(code)} returnKeyType="search" style={s.input} />
        <Button title={t('تتبع')} icon="search" loading={q.isPending} disabled={!code.trim()} onPress={() => q.mutate(code)} />
      </Card>

      {q.isError ? <T color={colors.danger}>{t('تعذر البحث، تأكد من الإنترنت وحاول تاني.')}</T> : null}
      {d && !d.found ? (
        <Card style={{ gap: 8, alignItems: 'center' }}>
          <Icon name="help-circle-outline" size={34} color={colors.warning} />
          <T w="semibold">{t('مش لاقيين طلب بالكود ده')}</T>
          <T size={13} color={colors.muted} style={{ textAlign: 'center' }}>{t('اتأكد من الكود، أو كلّمنا وهنساعدك.')}</T>
          <Button title={t('كلّم مستشار على واتساب')} icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(t('عايز أتابع طلبي، الكود: {0}', code)))} />
        </Card>
      ) : null}

      {d?.found ? (
        <>
          <Card style={{ gap: 6 }}>
            {name ? <T w="bold" size={17}>{t('أهلاً')}{' '}{name} 👋</T> : null}
            {d.deal?.tracking_number ? <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'right' }}>#{d.deal.tracking_number}</T> : null}
            {d.deal?.stage ? <Badge label={STEP_LABEL[d.deal.stage] || dealStage(d.deal.stage).label} fg={dealStage(d.deal.stage).fg} bg={dealStage(d.deal.stage).bg} /> : null}
            {d.deal?.updated_at ? <T size={12} color={colors.faint}>{t('آخر تحديث')}{' '}{dateShort(d.deal.updated_at)}</T> : null}
          </Card>
          {(d.applications || []).map((a) => (
            <Card key={a.id} style={{ gap: 4 }}>
              <T w="semibold" size={15.5}>{loc(a.majors, 'name') || t('البرنامج')}</T>
              <T size={13} color={colors.muted}>{[loc(a.universities, 'name'), tv(a.majors?.degree), tv(a.majors?.language), a.intake_term].filter(Boolean).join(' · ')}</T>
              {a.application_number ? <T size={12} color={colors.faint} style={{ writingDirection: 'ltr', textAlign: 'right' }}>{a.application_number}</T> : null}
              {a.stage === 'rejected' ? <Badge label={t('مرفوض')} fg={colors.danger} bg={colors.dangerSoft} style={{ marginTop: 6 }} /> : <Progress stage={a.stage} />}
              <AppDetails code={code} appId={a.id} />
            </Card>
          ))}
          <Tap onPress={() => Linking.openURL(waLink(t('استفسار عن طلبي {0}', d.deal?.tracking_number || code)))} style={s.help}>
            <Icon name="logo-whatsapp" size={20} color={colors.whatsapp} />
            <T w="medium" style={{ flex: 1 }}>{t('عندك سؤال عن طلبك؟ كلّم مستشارك')}</T>
            <Icon name={chevron} size={18} color={colors.faint} />
          </Tap>
        </>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  icon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  input: { height: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, paddingHorizontal: 14, fontFamily: fonts.semibold, fontSize: 16, color: colors.text, textAlign: 'right' },
  hrow: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  hdot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand, marginTop: 7 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.bg },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 2 },
  help: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
