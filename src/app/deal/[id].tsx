import { isRTL } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { PaperData, type Papers } from '@/components/PaperData';
import { ProgramCard, EMPTY_FILTERS, ProgramFilterBar } from '@/components/Programs';
import { Sheet, StaffPicker } from '@/components/Sheet';
import { Badge, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { money, usePrograms } from '@/lib/catalog';
import { DEAL_STAGES, dealStage, useDeal, useStaffName, useUpdateDeal } from '@/lib/crmQueries';
import { dateShort } from '@/lib/format';
import { docLabel, sendTrackingLink, useLeadDocuments } from '@/lib/docs';
import * as WebBrowser from 'expo-web-browser';
import { colors, fonts, radius } from '@/lib/theme';

const PAY: [string, string][] = [['unpaid', 'لم يدفع'], ['partial', 'دفع جزئي'], ['paid', 'مدفوع']];

function ProgramPicker({ onPick }: { onPick: (programId: string, universityId: string | null, label: string) => void }) {
  const [f, setF] = useState(EMPTY_FILTERS);
  const q = usePrograms(f);
  const rows = q.data?.pages.flat() ?? [];
  return (
    <View style={{ gap: 8 }}>
      <ProgramFilterBar f={f} set={setF} />
      {q.isLoading ? <Loading /> : rows.slice(0, 40).map((p) => <ProgramCard key={p.id} p={p} onPress={() => onPick(p.id, p.universities?.id || null, `${p.name} — ${p.universities?.name || ''}`)} />)}
    </View>
  );
}

/** The pictures next to the data, to check one against the other. */
function Docs({ leadId }: { leadId: string }) {
  const rows = useLeadDocuments(leadId).data || [];
  if (!rows.length) return null;
  return (
    <View>
      <SectionTitle>أوراق الطالب</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {rows.map((x) => (
          <Tap key={x.id} style={s.row} onPress={() => x._signed && WebBrowser.openBrowserAsync(x._signed)}>
            <Icon name="document-text-outline" size={20} color={colors.brand} />
            <T w="medium" style={{ flex: 1 }}>{docLabel(x.doc_type)}</T>
            <Icon name="open-outline" size={18} color={colors.faint} />
          </Tap>
        ))}
      </Card>
    </View>
  );
}

export default function DealDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: d, isLoading } = useDeal(id);
  const update = useUpdateDeal(id);
  const staffName = useStaffName();
  const [next, setNext] = useState('');
  const [notes, setNotes] = useState('');
  const [picker, setPicker] = useState(false);
  const [progOpen, setProgOpen] = useState(false);
  const [sendingTrack, setSendingTrack] = useState(false);

  useEffect(() => { if (d) { setNext(d.next_step || ''); setNotes(d.notes || ''); } }, [d?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) return <Loading />;
  if (!d) return <Empty icon="briefcase-outline" title="الصفقة غير موجودة أو ليس لديك صلاحية" />;

  const ds = dealStage(d.stage);
  const ok = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  const save = (patch: Record<string, unknown>) => update.mutate(patch, { onSuccess: ok, onError: (e) => Alert.alert('تعذر الحفظ', e instanceof Error ? e.message : '') });
  const dirty = next !== (d.next_step || '') || notes !== (d.notes || '');

  return (
    <>
      <Stack.Screen options={{ title: d.leads?.name || d.deal_title || 'الصفقة' }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T w="bold" size={18} style={{ flex: 1 }}>{d.majors?.name || d.deal_title || 'بدون برنامج'}</T>
            <Badge label={ds.label} fg={ds.fg} bg={ds.bg} />
          </View>
          <T size={13.5} color={colors.muted}>{[d.universities?.name, d.majors?.degree].filter(Boolean).join(' · ') || 'لم يتم اختيار الجامعة'}</T>
          {d.tracking_number ? <T size={13} color={colors.brand} selectable style={{ writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' }}>#{d.tracking_number}</T> : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Button title="ملف العميل" icon="person-outline" variant="soft" onPress={() => router.push(`/lead/${d.lead_id}`)} style={{ flex: 1, height: 42 }} />
            <Button title={d.majors?.name ? 'تغيير البرنامج' : 'اختيار البرنامج'} icon="school-outline" variant="soft" onPress={() => setProgOpen(true)} style={{ flex: 1, height: 42 }} />
          </View>
        </Card>

        <PaperData papers={(d.leads as { custom_fields?: { papers?: Papers } | null } | null)?.custom_fields?.papers} />
        <Docs leadId={d.lead_id} />

        <View>
          <SectionTitle>مرحلة الطلب</SectionTitle>
          <View style={s.wrap}>
            {DEAL_STAGES.map((st) => {
              const active = st.key === d.stage;
              return (
                <Tap key={st.key} haptic={false} style={[s.stage, { backgroundColor: active ? st.fg : st.bg }]} onPress={() => {
                  if (active) return;
                  if (st.key === 'lost' || st.key === 'rejected') {
                    Alert.alert(`تحويل إلى "${st.label}"؟`, undefined, [{ text: 'إلغاء', style: 'cancel' }, { text: 'تأكيد', style: 'destructive', onPress: () => save({ stage: st.key }) }]);
                  } else save({ stage: st.key });
                }}>
                  <T w="semibold" size={13} color={active ? '#fff' : st.fg}>{st.label}</T>
                </Tap>
              );
            })}
          </View>
        </View>

        <Card style={{ paddingVertical: 4 }}>
          <Tap onPress={() => setPicker(true)} style={s.row}>
            <Icon name="person-circle-outline" size={20} color={colors.muted} />
            <View style={{ flex: 1 }}><T size={12} color={colors.muted}>المسؤول</T><T w="medium">{staffName(d.assigned_to)}</T></View>
            <T w="semibold" size={13} color={colors.brand}>تغيير</T>
          </Tap>
          <View style={s.row}>
            <Icon name="flame-outline" size={20} color={colors.danger} />
            <T w="medium" style={{ flex: 1 }}>عاجلة</T>
            <Switch value={!!d.is_urgent} onValueChange={(v) => save({ is_urgent: v })} trackColor={{ true: colors.danger, false: colors.border }} thumbColor="#fff" />
          </View>
          <View style={[s.row, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
            <T size={12} color={colors.muted}>حالة الدفع</T>
            <View style={s.wrap}>
              {PAY.map(([k, l]) => (
                <Tap key={k} onPress={() => save({ payment_status: k })} style={[s.pay, d.payment_status === k && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
                  <T w="medium" size={13} color={d.payment_status === k ? '#fff' : colors.text}>{l}</T>
                </Tap>
              ))}
            </View>
          </View>
          {d.net_tuition || d.tuition_total ? (
            <View style={[s.row, { borderBottomWidth: 0 }]}>
              <Icon name="cash-outline" size={20} color={colors.muted} />
              <T style={{ flex: 1 }} color={colors.muted}>الرسوم</T>
              <T w="bold" color={colors.brand}>{money(d.net_tuition || d.tuition_total)}</T>
            </View>
          ) : null}
        </Card>

        <View style={{ gap: 8 }}>
          <SectionTitle>الخطوة التالية</SectionTitle>
          <TextInput value={next} onChangeText={setNext} placeholder={ui('مثال: انتظار القبول المشروط من الجامعة')} placeholderTextColor={colors.faint} style={s.input} />
          <SectionTitle>ملاحظات</SectionTitle>
          <TextInput value={notes} onChangeText={setNotes} placeholder={ui('ملاحظات داخلية عن الطلب')} placeholderTextColor={colors.faint} style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]} multiline />
          {dirty ? <Button title="حفظ" icon="checkmark" loading={update.isPending} onPress={() => save({ next_step: next.trim() || null, notes: notes.trim() || null })} /> : null}
        </View>

        <Button title="إرسال رابط تتبع الطلب للطالب" icon="navigate-outline" variant="soft" loading={sendingTrack} onPress={() => Alert.alert('إرسال رابط التتبع', 'هيتبعت للطالب على واتساب رسالة فيها كود التتبع ورابط متابعة الطلب.', [
          { text: 'إلغاء', style: 'cancel' },
          { text: 'إرسال', onPress: async () => {
            setSendingTrack(true);
            try { await sendTrackingLink(d.id, d.lead_id); ok(); Alert.alert('تم الإرسال', 'وصلت رسالة التتبع للطالب على واتساب.'); }
            catch (e) { Alert.alert('لم تُرسل', e instanceof Error ? e.message : ''); }
            finally { setSendingTrack(false); }
          } },
        ])} />

        <T size={12} color={colors.faint} style={{ textAlign: 'center' }}>آخر تحديث {dateShort(d.updated_at)}{d.doc_completeness != null ? ` · اكتمال المستندات ${d.doc_completeness}%` : ''}</T>
      </ScrollView>

      <StaffPicker visible={picker} onClose={() => setPicker(false)} current={d.assigned_to} title="المسؤول عن الصفقة" onPick={(uid) => save({ assigned_to: uid })} />
      <Sheet visible={progOpen} onClose={() => setProgOpen(false)} title="اختيار البرنامج">
        <ProgramPicker onPick={(programId, universityId, label) => { setProgOpen(false); save({ selected_program_id: programId, selected_university_id: universityId, deal_title: label.slice(0, 200) }); }} />
      </Sheet>
    </>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stage: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pay: { paddingHorizontal: 14, height: 34, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 46, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
});
