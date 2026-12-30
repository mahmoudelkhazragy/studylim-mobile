import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { DateSheet } from '@/components/DateSheet';
import { ActionSheet, Sheet } from '@/components/Sheet';
import { Badge, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { openableUrl } from '@/lib/agencyStudents';
import { dateShort, dayLabel, digitsOnly, timeOnly } from '@/lib/format';
import { pickFile } from '@/lib/pickFile';
import { needsReason, nextStages, PAPER_WORDS, SERVICE_STATUSES, SERVICE_WORDS, staffError, STAGE_WORDS, type CaseStage, type PaperStatus, type ServiceStatus } from '@/lib/shared/afterSales';
import { istStamp, useAllStaff, useStationCase, useStationDo, useStationEvents, useUploadStationPaper, type StationItem, type StationService } from '@/lib/station';
import { colors, fonts, radius } from '@/lib/theme';
import { ui } from '@/lib/uiText';

const KINDS: Record<string, string> = { opened: 'فتح الملف', stage: 'المرحلة', service_added: 'خدمة جديدة', service_status: 'حالة خدمة', paper: 'ورقة', note: 'ملاحظة', contacted: 'تواصل', edited: 'تعديل', package: 'باقة', payment: 'دفعة' };
const word = (kind: string, v: string | null) => (!v ? '' : (kind === 'stage' || kind === 'opened' ? STAGE_WORDS[v as CaseStage] : kind === 'service_status' ? SERVICE_WORDS[v as ServiceStatus] : kind === 'paper' ? PAPER_WORDS[v as PaperStatus] : undefined)?.ar || '');
const paperWord = (x: PaperStatus) => (x === 'missing' ? 'ناقصة' : PAPER_WORDS[x].ar);
const tone = (x: string): [string, string] => (['approved', 'completed'].includes(x) ? [colors.success, colors.successSoft] : ['missing', 'rejected', 'documents_needed', 'blocked'].includes(x) ? [colors.warning, colors.warningSoft] : [colors.info, colors.infoSoft]);
type Ask = { title: string; onSave: (text: string) => void; min: number; number?: boolean; value?: string; hint?: string };
type When = { title: string; value: string | null; time?: boolean; onPick: (day: string | null, time?: string) => void };

export default function StationCaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useStationCase(id), events = useStationEvents(id).data || [], staff = useAllStaff().data || [];
  const act = useStationDo(), upload = useUploadStationPaper(q.data);
  const [open, setOpen] = useState<string | null>(null), [ask, setAsk] = useState<Ask | null>(null), [text, setText] = useState(''), [when, setWhen] = useState<When | null>(null);
  const [status, setStatus] = useState<StationService | null>(null), [paper, setPaper] = useState<StationItem | null>(null), [people, setPeople] = useState<{ current: string | null; pick: (id: string) => void } | null>(null);
  const c = q.data;
  if (q.isLoading) return <Loading />;
  if (!c) return <Empty icon="alert-circle-outline" title={q.isError ? 'تعذر تحميل الملف' : 'الملف مش موجود أو مش متاح لحسابك'} />;

  const run = (fn: string, args: Record<string, unknown>, after?: () => void) => act.mutate([fn, args], { onSuccess: after, onError: (e) => Alert.alert(ui('ما اتحفظش'), ui(staffError(e))) });
  const editCase = (patch: Record<string, unknown>) => run('after_sales_edit_case', { p_case: id, p_patch: patch });
  const edit = (s: StationService, patch: Record<string, unknown>) => run('after_sales_edit_service', { p_id: s.id, p_patch: patch });
  const question = (a: Ask) => { setText(a.value || ''); setAsk(a); };
  const move = (to: CaseStage) => (needsReason(to) ? question({ title: STAGE_WORDS[to].ar, min: 3, hint: 'السبب', onSave: (r) => run('after_sales_move', { p_case: id, p_to: to, p_reason: r }) }) : run('after_sales_move', { p_case: id, p_to: to }));
  const setItem = (i: StationItem, to: PaperStatus) => (to === 'rejected' || to === 'waived'
    ? question({ title: `${paperWord(to)}: ${i.requirement.label_ar}`, min: 2, hint: 'السبب', onSave: (r) => run('after_sales_item', { p_id: i.id, p_status: to, p_reason: r }) }) : run('after_sales_item', { p_id: i.id, p_status: to }));
  const add = async (i: StationItem) => { const f = await pickFile(); if (f) upload.mutate({ item: i, file: f }, { onError: (e) => Alert.alert(ui('الورقة ما اترفعتش'), ui(/[\u0600-\u06FF]/.test(String((e as Error).message)) ? (e as Error).message : staffError(e))) }); };
  const show = async (doc: string) => { try { await WebBrowser.openBrowserAsync(await openableUrl('student_documents', doc)); } catch (e) { Alert.alert(ui('الملف ما اتفتحش'), e instanceof Error ? e.message : ''); } };
  const nameOf = (u: string | null) => staff.find((x) => x.id === u)?.name || '';
  const phone = digitsOnly(c.application?.student?.phone), busy = act.isPending || upload.isPending;

  return (
    <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 50 }} keyboardShouldPersistTaps="handled" bottomOffset={20}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}>
      <Stack.Screen options={{ title: c.application?.student?.name || ui('ملف التسجيل') }} />
      <Card style={{ gap: 8 }}>
        <T raw w="bold" size={16}>{c.application?.university?.name || '—'}</T>
        <T raw size={13} color={colors.muted}>{[c.application?.program?.name, c.application?.application_number].filter(Boolean).join(' · ')}</T>
        <View style={{ flexDirection: 'row' }}><Badge label={STAGE_WORDS[c.stage].ar} fg={colors.brand} bg={colors.brandSoft} /></View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {phone ? <><Button title="اتصال" icon="call-outline" variant="soft" style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:+${phone}`)} /><Button title="واتساب" icon="logo-whatsapp" variant="soft" style={{ flex: 1 }} onPress={() => Linking.openURL(`https://wa.me/${phone}`)} /></> : null}
        </View>
        <Button title="كلمته دلوقتي" icon="checkmark-done-outline" variant="ghost" disabled={busy} onPress={() => editCase({ contacted: true })} />
        <Tap onPress={() => router.push(`/agents/application/${c.application_id}`)} style={{ minHeight: 40, justifyContent: 'center' }}><T size={13.5} color={colors.brand}>الطلب نفسه ←</T></Tap>
      </Card>

      <SectionTitle>الخطوة الجاية</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{nextStages(c.stage).map((x) => <Tap key={x} disabled={busy} onPress={() => move(x)} style={[s.step, needsReason(x) && { backgroundColor: colors.card, borderColor: colors.border }]}><T w="semibold" size={14} color={needsReason(x) ? colors.muted : colors.brand}>{STAGE_WORDS[x].ar}</T></Tap>)}</View>
      {c.stage === 'registered' ? <T size={13} color={colors.muted}>التسجيل خلص هنا. حالة الطلب نفسه والعمولة بيتغيروا من صفحة الطلب.</T> : null}

      <Card style={{ padding: 0 }}>
        {([['المسؤول', nameOf(c.responsible_id), () => setPeople({ current: c.responsible_id, pick: (u) => editCase({ responsible_id: u }) })],
          ['الموعد المطلوب', c.target_date ? dateShort(c.target_date) : '', () => setWhen({ title: 'الموعد المطلوب', value: c.target_date, onPick: (d) => editCase({ target_date: d || '' }) })],
          ['تاريخ الوصول', c.arrival_date ? dateShort(c.arrival_date) : '', () => setWhen({ title: 'تاريخ الوصول', value: c.arrival_date, onPick: (d) => editCase({ arrival_date: d || '' }) })]] as const).map(([l, v, go]) => (
          <Tap key={l} style={s.line} onPress={go}><T size={14} color={colors.muted} style={{ flex: 1 }}>{l}</T><T w="semibold" size={14}>{v || 'حدد'}</T><Icon name="create-outline" size={17} color={colors.faint} /></Tap>))}
      </Card>

      <SectionTitle>الخدمات والأوراق</SectionTitle>
      {c.services.map((sv) => {
        const missing = sv.items.filter((i) => i.requirement.is_required && ['missing', 'rejected'].includes(i.status)).length, on = open === sv.id;
        return (
          <Card key={sv.id} style={{ padding: 0 }}>
            <Tap style={s.line} accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : sv.id)}>
              <View style={{ flex: 1, gap: 5 }}><T w="semibold" size={15}>{sv.service.name_ar}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Badge label={SERVICE_WORDS[sv.status].ar} fg={tone(sv.status)[0]} bg={tone(sv.status)[1]} />{missing ? <Badge label={`${missing} ورقة ناقصة`} fg={colors.warning} bg={colors.warningSoft} /> : null}{sv.appointment_at ? <Badge label={`${dateShort(sv.appointment_at)} ${timeOnly(sv.appointment_at)}`} fg={colors.info} bg={colors.infoSoft} /> : null}</View></View>
              <Icon name={on ? 'chevron-up' : 'chevron-down'} size={20} color={colors.faint} />
            </Tap>
            {on ? <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
              {([['الحالة', SERVICE_WORDS[sv.status].ar, () => setStatus(sv)], ['المسؤول', nameOf(sv.assigned_to), () => setPeople({ current: sv.assigned_to, pick: (u) => edit(sv, { assigned_to: u }) })],
                ['آخر موعد', sv.due_date ? dateShort(sv.due_date) : '', () => setWhen({ title: 'آخر موعد', value: sv.due_date, onPick: (d) => edit(sv, { due_date: d || '' }) })],
                ['الموعد الرسمي', sv.appointment_at ? `${dateShort(sv.appointment_at)} ${timeOnly(sv.appointment_at)}` : '', () => setWhen({ title: 'الموعد الرسمي', value: sv.appointment_at, time: true, onPick: (d, h) => edit(sv, { appointment_at: d ? istStamp(d, h || '10:00') : '' }) })],
                ['المكان', sv.appointment_place || '', () => question({ title: 'المكان', min: 0, value: sv.appointment_place || '', onSave: (v) => edit(sv, { appointment_place: v }) })],
                ['رسالة يشوفها الطالب', sv.student_note || '', () => question({ title: 'رسالة يشوفها الطالب', min: 0, value: sv.student_note || '', onSave: (v) => edit(sv, { student_note: v }) })]] as const).map(([l, v, go]) => (
                <Tap key={l} style={s.small} onPress={go}><T size={13.5} color={colors.muted}>{l}</T><T size={14} w="medium" style={{ flex: 1, textAlign: 'auto' }} numberOfLines={2}>{v || 'حدد'}</T></Tap>))}
              {sv.items.map((i) => (
                <View key={i.id} style={s.paper}>
                  <Tap style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }} onPress={() => setPaper(i)}>
                    <T size={14} style={{ flex: 1 }}>{i.requirement.label_ar}{i.requirement.is_required ? '' : ' (اختيارية)'}</T><Badge label={paperWord(i.status)} fg={tone(i.status)[0]} bg={tone(i.status)[1]} /></Tap>
                  {i.reason ? <T raw size={12.5} color={colors.muted}>{i.reason}</T> : null}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Tap style={s.mini} disabled={busy} onPress={() => { void add(i); }}><Icon name="camera-outline" size={18} color={colors.brand} /><T size={13} w="semibold" color={colors.brand}>{i.document_id ? 'ارفع نسخة تانية' : 'ارفع الورقة'}</T></Tap>
                    {i.document_id ? <Tap style={s.mini} onPress={() => { void show(i.document_id!); }}><Icon name="eye-outline" size={18} color={colors.brand} /><T size={13} w="semibold" color={colors.brand}>شوفها</T></Tap> : null}
                  </View>
                </View>))}
            </View> : null}
          </Card>);
      })}
      {upload.isPending ? <T size={13} color={colors.brand}>بنرفع الورقة…</T> : null}

      {c.orders.length ? <><SectionTitle>الباقات</SectionTitle>{c.orders.map((o) => (
        <Card key={o.id} style={{ gap: 8 }}><T w="semibold">{o.package?.name_ar || '—'}</T><T size={13.5} color={colors.muted}>{`مدفوع ${o.paid} من ${o.price} ${o.currency}`}</T>
          {o.status !== 'paid' && o.status !== 'cancelled' ? <Button title="تسجيل دفعة" variant="soft" disabled={busy} onPress={() => question({ title: 'المبلغ', min: 1, number: true, value: String(o.price - o.paid), onSave: (v) => run('after_sales_pay', { p_order: o.id, p_amount: Number(v.replace(/[^\d.]/g, '')) }) })} /> : null}</Card>))}</> : null}

      <SectionTitle>السجل</SectionTitle>
      <Button title="إضافة ملاحظة" icon="create-outline" variant="soft" onPress={() => question({ title: 'ملاحظة للفريق', min: 2, hint: 'ممنوع كلمات السر.', onSave: (v) => run('after_sales_note', { p_case: id, p_note: v }) })} />
      <Card style={{ gap: 12 }}>{events.length ? events.map((e) => (
        <View key={e.id} style={s.event}><T size={14}><T w="semibold" size={14}>{KINDS[e.kind] || e.kind}</T>{[word(e.kind, e.from_value), word(e.kind, e.to_value)].filter(Boolean).length ? `: ${[word(e.kind, e.from_value), word(e.kind, e.to_value)].filter(Boolean).join(' ← ')}` : ''}</T>
          {e.note && ['note', 'stage', 'package', 'payment'].includes(e.kind) ? <T raw size={13.5}>{e.note}</T> : null}
          <T size={11.5} color={colors.faint}>{[`${dayLabel(e.created_at)} ${timeOnly(e.created_at)}`, nameOf(e.actor_id)].filter(Boolean).join(' · ')}</T></View>)) : <T size={13} color={colors.muted}>مفيش حاجة في السجل لسه.</T>}</Card>

      <Sheet visible={!!ask} onClose={() => setAsk(null)} title={ask?.title}>
        {ask?.hint ? <T size={13} color={colors.muted} style={{ marginBottom: 6 }}>{ask.hint}</T> : null}
        <TextInput value={text} onChangeText={setText} autoFocus multiline={!ask?.number} keyboardType={ask?.number ? 'decimal-pad' : 'default'} style={s.input} accessibilityLabel={ui(ask?.title || '')} />
        <Button title="حفظ" style={{ marginTop: 10 }} disabled={text.trim().length < (ask?.min || 0)} onPress={() => { const a = ask; setAsk(null); a?.onSave(text.trim()); }} />
      </Sheet>
      <DateSheet visible={!!when} title={when?.title || ''} value={when?.value} withTime={when?.time} onClose={() => setWhen(null)} onPick={(d, h) => { const w = when; setWhen(null); w?.onPick(d, h); }} />
      <ActionSheet visible={!!status} onClose={() => setStatus(null)} title="الحالة" actions={SERVICE_STATUSES.map((x) => ({ icon: status?.status === x ? 'checkmark-circle' as const : 'ellipse-outline' as const, label: SERVICE_WORDS[x].ar, onPress: () => status && edit(status, { status: x }) }))} />
      <ActionSheet visible={!!paper} onClose={() => setPaper(null)} title={paper?.requirement.label_ar} actions={(['received', 'approved', 'rejected', 'waived', 'missing'] as PaperStatus[]).map((x) => ({ icon: paper?.status === x ? 'checkmark-circle' as const : 'ellipse-outline' as const, label: paperWord(x), onPress: () => paper && setItem(paper, x) }))} />
      <ActionSheet visible={!!people} onClose={() => setPeople(null)} title="المسؤول" actions={[...staff.map((p) => ({ icon: people?.current === p.id ? 'checkmark-circle' as const : 'person-outline' as const, label: p.name, onPress: () => people?.pick(p.id) })), { icon: 'person-remove-outline' as const, label: 'بدون مسؤول', onPress: () => people?.pick('') }]} />
    </KeyboardAwareScrollView>
  );
}
const s = StyleSheet.create({
  step: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radius.lg, backgroundColor: colors.brandSoft, borderWidth: 1, borderColor: colors.brandSoft },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  small: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  paper: { gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.bg },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 10 },
  event: { gap: 3, borderStartWidth: 2, borderStartColor: colors.brandSoft, paddingStart: 10 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 16, color: colors.text, backgroundColor: colors.bg, textAlignVertical: 'top' },
});
