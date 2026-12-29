import { isRTL } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { StageBadge } from '@/components/AgentBits';
import { ActionSheet, Sheet } from '@/components/Sheet';
import { Button, Card, Chip, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { MISSING_DOCS, openableUrl, STAFF_STAGES, useAgencyApp, useAppCommission, useDecideCommission, useMoveStage, useReceived, useRequestDocs, useStaffAppMessage, useStudentRights, useUploadLetter, type AgencyApp } from '@/lib/agencyStudents';
import { money, stageOf } from '@/lib/agentPortal';
import { useStaff } from '@/lib/crmQueries';
import { dateShort, dayLabel, timeOnly } from '@/lib/format';
import { colors, fonts, radius } from '@/lib/theme';

const say = (e: unknown) => (e instanceof Error ? e.message : (e as { message?: string } | null)?.message || 'جرّب تاني');
const ENDS = ['rejected', 'closed'];

const PAY: Record<string, string> = { pending: 'مستنية موافقتك', eligible: 'مستنية موافقتك', approved: 'معتمدة', due: 'معتمدة', paid: 'مدفوعة', cancelled: 'ملغاة' };
/** What the agency earns on this student: worked out by the system, decided by the manager. */
function CommissionCard({ id }: { id: string }) {
  const c = useAppCommission(id).data;
  const decide = useDecideCommission();
  const [amount, setAmount] = useState<string | null>(null);
  if (!c) return null;
  const open = c.status === 'pending' || c.status === 'eligible';
  const value = amount === null ? c.agent_payable_amount : Number(amount.replace(/[^\d.]/g, ''));
  const run = (approve: boolean) => decide.mutate({ id: c.id, approve, amount: approve && amount !== null ? value : null }, { onSuccess: () => { setAmount(null); }, onError: (e) => Alert.alert('تعذر التنفيذ', say(e)) });
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="wallet-outline" size={20} color={colors.gold} />
        <T w="bold" size={15} style={{ flex: 1 }}>عمولة الوكيل</T>
        <T w="semibold" size={13} color={open ? colors.warning : c.status === 'cancelled' ? colors.danger : colors.success}>{PAY[c.status] || c.status}</T>
      </View>
      <T w="bold" size={22} color={colors.gold}>{money(c.agent_payable_amount, c.currency)}</T>
      {c.notes ? <T size={12.5} color={colors.muted}>{c.notes}</T> : null}
      {open ? (
        <>
          <TextInput value={amount ?? String(c.agent_payable_amount ?? '')} onChangeText={setAmount} keyboardType="decimal-pad" style={s.input} accessibilityLabel={ui('المبلغ')} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title="اعتماد" icon="checkmark-circle-outline" style={{ flex: 1 }} loading={decide.isPending} disabled={!value} onPress={() => run(true)} />
            <Button title="إلغاء العمولة" variant="danger" style={{ flex: 1 }} disabled={decide.isPending} onPress={() => Alert.alert('إلغاء العمولة؟', undefined, [{ text: 'رجوع', style: 'cancel' }, { text: 'إلغاء العمولة', style: 'destructive', onPress: () => run(false) }])} />
          </View>
        </>
      ) : null}
    </Card>
  );
}

export default function AgencyApplication() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAgencyApp(id);
  const a = q.data;
  const rights = useStudentRights().data;
  const staff = useStaff().data || [];
  const move = useMoveStage(a), request = useRequestDocs(a), received = useReceived(), send = useStaffAppMessage(id), letter = useUploadLetter(a);
  const [stages, setStages] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [letters, setLetters] = useState(false);
  const [keys, setKeys] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  if (q.isLoading) return <Loading />;
  if (!a) return <Empty icon="alert-circle-outline" title={q.isError ? 'تعذر تحميل الطلب' : 'الطلب مش موجود أو مش متاح لحسابك'} />;

  const failed = (title: string) => (e: unknown) => Alert.alert(title, say(e));
  const pickLetter = async (type: 'conditional_acceptance' | 'final_acceptance') => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
    const f = r.canceled ? null : r.assets[0];
    if (!f) return;
    letter.mutate({ type, uri: f.uri, name: f.name, mime: f.mimeType || 'application/pdf' }, { onSuccess: () => Alert.alert('اترفع', 'القبول اتحفظ والطلب اتحدّث.'), onError: failed('ما اترفعش') });
  };
  const open = async (f: AgencyApp['files'][number]) => { try { await WebBrowser.openBrowserAsync(await openableUrl(f.table, f.id)); } catch (e) { Alert.alert('الملف ما اتفتحش', say(e)); } };

  return (
    <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" bottomOffset={20}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      <Stack.Screen options={{ title: a.student }} />
      <Card style={{ gap: 8 }}>
        <T w="bold" size={17}>{a.major?.name || a.major?.name_en || 'برنامج'}</T>
        <T size={13} color={colors.muted}>{[a.uni?.name || a.uni?.name_en, a.degree, a.intake_term].filter(Boolean).join(' · ')}</T>
        <StageBadge stage={a.stage} />
        <T size={12.5} color={colors.muted}>{`الوكيل: ${a.agent}${a.application_number ? ` · ${a.application_number}` : ''}`}</T>
        {a.outcome_note && ENDS.includes(a.stage) ? <T size={13} color={colors.danger}>{a.outcome_note}</T> : null}
        {a.required_payment_amount ? <T size={13} color={colors.info}>{`مطلوب دفع ${money(a.required_payment_amount, a.required_payment_currency)}${a.required_payment_deadline ? ` قبل ${dateShort(a.required_payment_deadline)}` : ''}`}</T> : null}
        <Tap onPress={() => router.push(`/agents/student/${a.student_id}`)}><T size={13} color={colors.brand}>ملف الطالب ←</T></Tap>
      </Card>

      <CommissionCard id={id} />

      {rights?.work ? (
        <View style={{ gap: 8 }}>
          <Button title="نقل المرحلة" icon="git-branch-outline" loading={move.isPending} onPress={() => setStages(true)} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title="طلب أوراق" icon="document-attach-outline" variant="soft" style={{ flex: 1 }} onPress={() => { setKeys([]); setNote(''); setAsking(true); }} />
            <Button title="رفع القبول" icon="cloud-upload-outline" variant="soft" style={{ flex: 1 }} loading={letter.isPending} onPress={() => setLetters(true)} />
          </View>
        </View>
      ) : null}

      {a.missing.length ? (
        <>
          <SectionTitle>الأوراق المطلوبة</SectionTitle>
          <Card style={{ padding: 0 }}>
            {a.missing.map((m) => (
              <Tap key={m.id} style={s.line} disabled={!rights?.work || received.isPending} onPress={() => received.mutate({ id: m.id, received: !m.is_received }, { onError: failed('ما اتحفظش') })}>
                <Icon name={m.is_received ? 'checkbox' : 'square-outline'} size={22} color={m.is_received ? colors.success : colors.warning} />
                <T size={14} style={{ flex: 1 }}>{m.document_label || m.document_key}</T>
                <T size={12} color={m.is_received ? colors.success : colors.warning}>{m.is_received ? 'وصل' : 'مستني'}</T>
              </Tap>
            ))}
          </Card>
        </>
      ) : null}

      {a.files.length ? (
        <>
          <SectionTitle>ملفات الطلب</SectionTitle>
          <Card style={{ padding: 0 }}>
            {a.files.map((f) => (
              <Tap key={f.id} style={s.line} onPress={() => open(f)}>
                <Icon name="document-text-outline" size={20} color={colors.brand} />
                <T size={14} style={{ flex: 1 }} numberOfLines={1}>{f.file_name || f.doc_type}</T>
                <T size={11.5} color={colors.faint}>{dateShort(f.created_at)}</T>
              </Tap>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle>المحادثة مع الوكيل</SectionTitle>
      <Card style={{ gap: 8 }}>
        {a.messages.length ? a.messages.map((m) => {
          const ours = m.sender_role !== 'agent';
          return (
            <View key={m.id} style={[s.msg, ours ? s.ours : s.theirs]}>
              <T size={14.5} color={ours ? '#fff' : colors.text} selectable>{m.message}</T>
              <T size={10.5} color={ours ? 'rgba(255,255,255,0.75)' : colors.faint}>{`${dayLabel(m.created_at)} ${timeOnly(m.created_at)}`}</T>
            </View>
          );
        }) : <T size={13} color={colors.muted}>مفيش رسايل على الطلب ده.</T>}
        {rights?.work ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <TextInput value={msg} onChangeText={setMsg} placeholder={ui('اكتب للوكيل…')} placeholderTextColor={colors.faint} multiline style={s.input} />
            <Tap accessibilityLabel="إرسال" disabled={!msg.trim() || send.isPending} style={[s.send, { opacity: msg.trim() ? 1 : 0.4 }]} onPress={() => send.mutate(msg, { onSuccess: () => setMsg(''), onError: failed('ما اتبعتتش') })}>
              <Icon name="send" size={18} color="#fff" />
            </Tap>
          </View>
        ) : null}
      </Card>

      {a.history.length ? (
        <>
          <SectionTitle>سجل المراحل</SectionTitle>
          <Card style={{ gap: 10 }}>
            {a.history.map((h) => (
              <View key={h.id} style={{ gap: 2 }}>
                <T size={14} w="medium">{`${stageOf(h.from_stage).label} ← ${stageOf(h.to_stage).label}`}</T>
                <T size={11.5} color={colors.faint}>{[dayLabel(h.created_at), timeOnly(h.created_at), staff.find((x) => x.id === h.changed_by)?.name].filter(Boolean).join(' · ')}</T>
                {h.notes ? <T size={12.5} color={colors.muted}>{h.notes}</T> : null}
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <ActionSheet visible={stages} onClose={() => setStages(false)} title="انقل الطلب إلى" actions={STAFF_STAGES.filter((k) => k !== a.stage).map((k) => ({ icon: ENDS.includes(k) ? 'close-circle-outline' : 'arrow-back-circle-outline', label: stageOf(k).label, color: ENDS.includes(k) ? colors.danger : undefined, onPress: () => { setNote(''); setTarget(k); } }))} />
      <ActionSheet visible={letters} onClose={() => setLetters(false)} title="رفع خطاب من الجامعة" actions={[
        { icon: 'document-outline', label: 'قبول مشروط', onPress: () => { pickLetter('conditional_acceptance'); } },
        { icon: 'ribbon-outline', label: 'قبول نهائي', onPress: () => { pickLetter('final_acceptance'); } },
      ]} />

      <Sheet visible={!!target} onClose={() => setTarget(null)} title={target ? `نقل إلى: ${stageOf(target).label}` : ''}>
        <View style={{ gap: 12 }}>
          {target && ENDS.includes(target) ? <TextInput value={note} onChangeText={setNote} placeholder={ui('السبب (الوكيل هيشوفه)')} placeholderTextColor={colors.faint} multiline style={[s.input, { minHeight: 80 }]} /> : null}
          <T size={13} color={colors.muted}>الوكيل هيوصله إشعار بالمرحلة الجديدة.</T>
          <Button title="تأكيد النقل" loading={move.isPending} disabled={!!target && ENDS.includes(target) && !note.trim()} variant={target && ENDS.includes(target) ? 'danger' : 'primary'}
            onPress={() => { if (target) move.mutate({ stage: target, note }, { onSuccess: () => setTarget(null), onError: failed('المرحلة ما اتغيرتش') }); }} />
        </View>
      </Sheet>
      <Sheet visible={asking} onClose={() => setAsking(false)} title="الأوراق الناقصة">
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {MISSING_DOCS.map((d) => <Chip key={d.key} label={d.label} active={keys.includes(d.key)} onPress={() => setKeys((x) => (x.includes(d.key) ? x.filter((k) => k !== d.key) : [...x, d.key]))} />)}
          </View>
          <TextInput value={note} onChangeText={setNote} placeholder={ui('ملاحظة للوكيل (اختياري)')} placeholderTextColor={colors.faint} multiline style={[s.input, { minHeight: 70 }]} />
          <Button title={keys.length ? `اطلب ${keys.length} من الوكيل` : 'اختار الأوراق'} loading={request.isPending} disabled={!keys.length} onPress={() => request.mutate({ keys, note }, { onSuccess: () => setAsking(false), onError: failed('الطلب ما اتبعتش') })} />
        </View>
      </Sheet>
    </KeyboardAwareScrollView>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  msg: { maxWidth: '85%', borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  ours: { alignSelf: 'flex-end', backgroundColor: colors.bubbleOut },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.bubbleIn },
  input: { flexGrow: 1, flexShrink: 1, minHeight: 44, maxHeight: 140, backgroundColor: colors.bg, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 11, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left', textAlignVertical: 'top' },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: isRTL ? -1 : 1 }] },
});
