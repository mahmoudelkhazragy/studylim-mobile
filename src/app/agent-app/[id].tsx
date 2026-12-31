import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { AfterAcceptance } from '@/components/AfterAcceptance';
import { StepCard } from '@/components/AgencyBlocks';
import { StageBadge } from '@/components/AgentBits';
import { Card, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { agencyFileUrl, journeyIndex, JOURNEY, money, stageOf, useMyApplication, useSendAppMessage } from '@/lib/agentPortal';
import { nextStep, owes } from '@/lib/agencyStep';
import { dayLabel, timeOnly } from '@/lib/format';
import { colors, fonts, radius } from '@/lib/theme';
import { t } from '@/lib/i18n';

export default function AgentApplication() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useMyApplication(id);
  const send = useSendAppMessage(id);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const [msg, setMsg] = useState('');
  const a = q.data;
  if (q.isLoading) return <Loading />;
  if (!a) return <Empty icon="alert-circle-outline" title={t('الطلب مش موجود')} />;
  const cur = stageOf(a.stage);
  const step = nextStep(a.stage, a.payment);
  const stopped = a.stage === 'rejected' || a.stage === 'closed';
  const due = !stopped && owes(a.payment);
  const reached = new Set([...a.history.map((h) => h.to), a.stage]);
  const curIdx = Math.max(0, journeyIndex(a.stage), ...a.history.map((h) => journeyIndex(h.to)));

  const files = [...(a.letters || []).map((l) => ({ id: l.id, name: l.name || stageOf(l.type).label, path: l.path, at: l.at })), ...a.files.map((f) => ({ id: f.id, name: f.name, path: f.path, at: f.at }))];
  const open = async (path: string) => { try { await WebBrowser.openBrowserAsync(await agencyFileUrl(path)); } catch (e) { Alert.alert(t('تعذر فتح الملف'), e instanceof Error ? e.message : ''); } };

  return (
    <KeyboardAwareScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" bottomOffset={20}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      <Stack.Screen options={{ title: a.student }} />
      <Card style={{ gap: 6 }}>
        <T w="bold" size={17}>{a.program || a.program_ar}</T>
        <T size={13} color={colors.muted}>{[a.university || a.university_ar, a.degree, a.intake].filter(Boolean).join(' · ')}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <StageBadge stage={a.stage} />
          {a.number ? <T size={12} color={colors.faint}>{t('رقم الطلب {0}', a.number)}</T> : null}
        </View>
        <Tap onPress={() => router.push(`/agent-student/${a.student_id}`)}><T size={13} color={colors.brand}>{t('ملف الطالب ←')}</T></Tap>
      </Card>

      <StepCard
        step={step}
        lines={[
          step.action === 'papers' ? a.missing_note || t('افتح ملف الطالب وارفع المستندات الناقصة.') : null,
          stopped ? a.outcome_note : null,
          due ? t('مطلوب دفع {0}', money(a.payment!.amount, a.payment!.currency)) : null,
          due && a.payment!.deadline ? t('آخر ميعاد: {0}', dayLabel(a.payment!.deadline)) : null,
          due ? a.payment!.instructions : null,
        ]}
        button={step.action ? {
          title: step.action === 'papers' ? t('رفع المستندات') : step.action === 'message' ? t('اكتب لفريق القبول') : t('قدّم على برنامج تاني'),
          onPress: () => (step.action === 'message' ? scroll.current?.scrollToEnd({ animated: true }) : router.push(`/agent-student/${a.student_id}`)),
        } : undefined}
      />

      <SectionTitle>{t('مراحل الطلب')}</SectionTitle>
      <Card style={{ gap: 0 }}>
        {stopped ? (
          <T color={cur.tone === 'bad' ? colors.danger : colors.muted} w="semibold">{cur.label}{a.outcome_note ? ` — ${a.outcome_note}` : ''}</T>
        ) : JOURNEY.map((k, i) => {
          const done = i <= curIdx || reached.has(k);
          const now = i === journeyIndex(a.stage);
          const when = a.history.filter((h) => h.to === k).pop()?.at;
          return (
            <View key={k} style={s.step}>
              <View style={{ alignItems: 'center' }}>
                <View style={[s.dot, done && { backgroundColor: colors.success, borderColor: colors.success }, now && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
                  {done ? <Icon name="checkmark" size={12} color="#fff" /> : null}
                </View>
                {i < JOURNEY.length - 1 ? <View style={[s.line, done && { backgroundColor: colors.success }]} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: 14 }}>
                <T w={now ? 'bold' : 'regular'} color={done ? colors.text : colors.faint}>{stageOf(k).label}</T>
                {when ? <T size={11.5} color={colors.faint}>{dayLabel(when)}</T> : null}
              </View>
            </View>
          );
        })}
      </Card>

      <AfterAcceptance applicationId={id} />

      {files.length ? (
        <>
          <SectionTitle>{t('ملفات من الجامعة وفريق القبول')}</SectionTitle>
          <Card style={{ padding: 0 }}>
            {files.map((f) => (
              <Tap key={f.id} style={s.file} onPress={() => open(f.path)}>
                <Icon name="document-text-outline" size={20} color={colors.brand} />
                <T size={14} style={{ flex: 1 }} numberOfLines={1}>{f.name}</T>
                <T size={11.5} color={colors.faint}>{dayLabel(f.at)}</T>
              </Tap>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('محادثة مع فريق القبول')}</SectionTitle>
      <Card style={{ gap: 8 }}>
        {a.messages.length ? a.messages.map((m) => (
          <View key={m.id} style={[s.msg, m.mine || m.role === 'agent' ? s.mine : s.theirs]}>
            <T size={14.5} color={m.mine || m.role === 'agent' ? '#fff' : colors.text} selectable>{m.text}</T>
            <T size={10.5} color={m.mine || m.role === 'agent' ? 'rgba(255,255,255,0.75)' : colors.faint}>{dayLabel(m.at)} {timeOnly(m.at)}</T>
          </View>
        )) : <T size={13} color={colors.muted}>{t('اسأل عن أي حاجة تخص الطلب ده، والرد هيوصلك إشعار.')}</T>}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <TextInput value={msg} onChangeText={setMsg} placeholder={t('اكتب رسالتك…')} placeholderTextColor={colors.faint} multiline style={s.input} />
          <Tap disabled={!msg.trim() || send.isPending} style={[s.send, { opacity: msg.trim() ? 1 : 0.4 }]} onPress={() => send.mutate(msg, {
            onSuccess: () => setMsg(''),
            onError: (e) => Alert.alert(t('ما اتبعتتش'), e instanceof Error ? e.message : ''),
          })}>
            <Icon name="send" size={18} color="#fff" />
          </Tap>
        </View>
      </Card>
    </KeyboardAwareScrollView>
  );
}

const s = StyleSheet.create({
  step: { flexDirection: 'row', gap: 12 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  line: { width: 2, flex: 1, minHeight: 16, backgroundColor: colors.border },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  msg: { maxWidth: '85%', borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.bubbleOut },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.bubbleIn },
  input: { flex: 1, minHeight: 44, maxHeight: 120, backgroundColor: colors.bg, borderRadius: 22, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: 'right' },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: -1 }] },
});
