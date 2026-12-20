import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Badge, Button, Card, Icon, T, Tap } from '@/components/ui';
import { dealStage } from '@/lib/crmQueries';
import { dateShort } from '@/lib/format';
import { waLink } from '@/lib/public';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';

interface TrackApp { id: string; stage: string | null; status: string | null; application_number: string | null; intake_term: string | null; updated_at: string; majors: { name?: string; degree?: string; language?: string } | null; universities: { name?: string } | null }
interface TrackData { found: boolean; status: string; deal?: { stage: string | null; tracking_number: string | null; updated_at: string; lead?: { name?: string | null; full_name?: string | null } | null } | null; applications?: TrackApp[] }

const STEPS = ['submitted', 'under_review', 'conditional_acceptance', 'payment_pending', 'accepted', 'enrolled'];
const STEP_LABEL: Record<string, string> = { draft: 'تم استلام الطلب', docs_pending: 'بانتظار المستندات', submitted: 'تم التقديم للجامعة', under_review: 'قيد المراجعة', waiting_missing_docs: 'بانتظار وثائق ناقصة', conditional_acceptance: 'قبول مشروط', payment_pending: 'بانتظار دفع الرسوم', tuition_paid: 'تم دفع الرسوم', accepted: 'مقبول', enrolled: 'تم التسجيل', rejected: 'مرفوض', lost: 'مغلق' };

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
  useEffect(() => { if (params.code) q.mutate(params.code); }, [params.code]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = q.data;
  const name = d?.deal?.lead?.full_name || d?.deal?.lead?.name;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 10 }}>
        <View style={s.icon}><Icon name="navigate-circle" size={30} color={colors.brand} /></View>
        <T w="bold" size={18}>تتبع طلبك</T>
        <T size={13.5} color={colors.muted}>اكتب كود التتبع اللي وصلك على واتساب أو البريد (زي DEAL-… أو APP-…).</T>
        <TextInput value={code} onChangeText={setCode} placeholder="كود التتبع" placeholderTextColor={colors.faint} autoCapitalize="characters" autoCorrect={false}
          onSubmitEditing={() => code.trim() && q.mutate(code)} returnKeyType="search" style={s.input} />
        <Button title="تتبع" icon="search" loading={q.isPending} disabled={!code.trim()} onPress={() => q.mutate(code)} />
      </Card>

      {q.isError ? <T color={colors.danger}>تعذر البحث، تأكد من الإنترنت وحاول تاني.</T> : null}
      {d && !d.found ? (
        <Card style={{ gap: 8, alignItems: 'center' }}>
          <Icon name="help-circle-outline" size={34} color={colors.warning} />
          <T w="semibold">مش لاقيين طلب بالكود ده</T>
          <T size={13} color={colors.muted} style={{ textAlign: 'center' }}>اتأكد من الكود، أو كلّمنا وهنساعدك.</T>
          <Button title="كلّم مستشار على واتساب" icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(`عايز أتابع طلبي، الكود: ${code}`))} />
        </Card>
      ) : null}

      {d?.found ? (
        <>
          <Card style={{ gap: 6 }}>
            {name ? <T w="bold" size={17}>أهلاً {name} 👋</T> : null}
            {d.deal?.tracking_number ? <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'right' }}>#{d.deal.tracking_number}</T> : null}
            {d.deal?.stage ? <Badge label={STEP_LABEL[d.deal.stage] || dealStage(d.deal.stage).label} fg={dealStage(d.deal.stage).fg} bg={dealStage(d.deal.stage).bg} /> : null}
            {d.deal?.updated_at ? <T size={12} color={colors.faint}>آخر تحديث {dateShort(d.deal.updated_at)}</T> : null}
          </Card>
          {(d.applications || []).map((a) => (
            <Card key={a.id} style={{ gap: 4 }}>
              <T w="semibold" size={15.5}>{a.majors?.name || 'البرنامج'}</T>
              <T size={13} color={colors.muted}>{[a.universities?.name, a.majors?.degree, a.majors?.language, a.intake_term].filter(Boolean).join(' · ')}</T>
              {a.application_number ? <T size={12} color={colors.faint} style={{ writingDirection: 'ltr', textAlign: 'right' }}>{a.application_number}</T> : null}
              {a.stage === 'rejected' ? <Badge label="مرفوض" fg={colors.danger} bg={colors.dangerSoft} style={{ marginTop: 6 }} /> : <Progress stage={a.stage} />}
            </Card>
          ))}
          <Tap onPress={() => Linking.openURL(waLink(`استفسار عن طلبي ${d.deal?.tracking_number || code}`))} style={s.help}>
            <Icon name="logo-whatsapp" size={20} color={colors.whatsapp} />
            <T w="medium" style={{ flex: 1 }}>عندك سؤال عن طلبك؟ كلّم مستشارك</T>
            <Icon name="chevron-back" size={18} color={colors.faint} />
          </Tap>
        </>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  icon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  input: { height: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, paddingHorizontal: 14, fontFamily: fonts.semibold, fontSize: 16, color: colors.text, textAlign: 'right' },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 2 },
  help: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
