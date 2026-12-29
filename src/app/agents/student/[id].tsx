import { isRTL } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { StageBadge } from '@/components/AgentBits';
import { Sheet } from '@/components/Sheet';
import { Avatar, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { OWN_STUDENTS, MISSING_DOCS, openableUrl, toReview, useAgencyStudent, useFileOpens, useReviewDoc, useStudentRights, type StudentDoc } from '@/lib/agencyStudents';
import { dateShort, dayLabel, digitsOnly, timeOnly } from '@/lib/format';
import { colors, fonts, radius } from '@/lib/theme';

const DOC_LABEL: Record<string, string> = { ...Object.fromEntries(MISSING_DOCS.map((d) => [d.key, d.label])), national_id: 'البطاقة / الهوية', photo: 'صورة شخصية', certificate: 'الشهادة الدراسية', conditional_acceptance: 'القبول المشروط', final_acceptance: 'القبول النهائي', payment_receipt: 'إيصال دفع' };
const say = (e: unknown) => (e instanceof Error ? e.message : 'جرّب تاني');
async function openFile(id: string) {
  try { await WebBrowser.openBrowserAsync(await openableUrl('student_documents', id)); } catch (e) { Alert.alert('الملف ما اتفتحش', say(e)); }
}

function Info({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={s.info}>
      <T size={13} color={colors.muted}>{label}</T>
      <T size={14} w="medium" selectable style={{ flexShrink: 1 }}>{value}</T>
    </View>
  );
}

export default function AgencyStudent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAgencyStudent(id);
  const rights = useStudentRights().data;
  const review = useReviewDoc();
  const opens = useFileOpens(id, !!rights?.all);
  const [refusing, setRefusing] = useState<StudentDoc | null>(null);
  const [why, setWhy] = useState('');
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty icon="alert-circle-outline" title={q.isError ? 'تعذر تحميل ملف الطالب' : 'الطالب مش موجود أو مش متاح لحسابك'} />;
  const { student: st, agent, apps, docs } = q.data;
  const phone = digitsOnly(st.phone || '');
  const act = (d: StudentDoc, ok: boolean, note?: string) => review.mutate({ id: d.id, ok, note }, { onSuccess: () => { setRefusing(null); setWhy(''); }, onError: (e) => Alert.alert('ما اتحفظش', say(e)) });

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      <Stack.Screen options={{ title: st.name }} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={st.name} size={52} />
        <View style={{ flex: 1, gap: 3 }}>
          <T w="bold" size={17}>{st.name}</T>
          {agent?.id === OWN_STUDENTS ? <T size={13} color={colors.muted}>طالب مباشر عندنا</T> : agent ? <Tap onPress={() => router.push(`/agents/${agent.id}`)}><T size={13} color={colors.brand}>{`الوكيل: ${agent.name} ←`}</T></Tap> : null}
        </View>
        {phone ? <Tap hitSlop={8} accessibilityLabel="واتساب الطالب" onPress={() => { Linking.openURL(`https://wa.me/${phone}`).catch(() => undefined); }}><Icon name="logo-whatsapp" size={26} color={colors.whatsapp} /></Tap> : null}
      </Card>

      <SectionTitle>{`الطلبات (${apps.length})`}</SectionTitle>
      {apps.length ? apps.map((a) => (
        <Tap key={a.id} style={s.app} onPress={() => router.push(`/agents/application/${a.id}`)}>
          <View style={{ flex: 1, gap: 3 }}>
            <T w="semibold" numberOfLines={1}>{a.major?.name || a.major?.name_en || 'برنامج'}</T>
            <T size={12.5} color={colors.muted} numberOfLines={1}>{[a.uni?.name || a.uni?.name_en, a.degree].filter(Boolean).join(' · ')}</T>
            {a.stage === 'missing_documents' && a.missing_docs_custom_note ? <T size={12.5} color={colors.warning}>{a.missing_docs_custom_note}</T> : null}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <StageBadge stage={a.stage} />
            <T size={11} color={colors.faint}>{dateShort(a.stage_updated_at || a.created_at)}</T>
          </View>
        </Tap>
      )) : <T color={colors.muted}>مفيش طلبات لسه.</T>}

      <SectionTitle>{`المستندات (${docs.length})`}</SectionTitle>
      {docs.length ? (
        <Card style={{ padding: 0 }}>
          {docs.map((d) => {
            const open = toReview(d), bad = d.status === 'rejected';
            return (
              <View key={d.id} style={s.doc}>
                <Tap style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} onPress={() => { openFile(d.id).then(() => opens.refetch()); }}>
                  <Icon name="document-text-outline" size={22} color={colors.brand} />
                  <View style={{ flex: 1 }}>
                    <T size={14.5} w="medium">{DOC_LABEL[d.doc_type] || d.doc_type.replace(/_/g, ' ')}</T>
                    <T size={11.5} color={colors.faint} numberOfLines={1}>{[dateShort(d.created_at), d.file_name].filter(Boolean).join(' · ')}</T>
                    {bad && d.reviewer_note ? <T size={12} color={colors.danger}>{d.reviewer_note}</T> : null}
                  </View>
                  <T size={12} w="semibold" color={open ? colors.warning : bad ? colors.danger : colors.success}>{open ? 'للمراجعة' : bad ? 'مرفوض' : 'مقبول'}</T>
                </Tap>
                {open && rights?.work ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button title="اعتماد" icon="checkmark" variant="soft" style={{ flex: 1 }} disabled={review.isPending} onPress={() => act(d, true)} />
                    <Button title="رفض" icon="close" variant="danger" style={{ flex: 1 }} disabled={review.isPending} onPress={() => { setWhy(''); setRefusing(d); }} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
      ) : <T color={colors.muted}>مفيش مستندات مرفوعة.</T>}

      <SectionTitle>البيانات</SectionTitle>
      <Card style={{ gap: 2 }}>
        <Info label="الجنسية" value={st.nationality} />
        <Info label="بلد الإقامة" value={st.country_of_residence} />
        <Info label="الموبايل" value={st.phone} />
        <Info label="الإيميل" value={st.email} />
        {rights?.work ? <Info label="رقم الجواز" value={st.passport_number} /> : null}
        {rights?.work ? <Info label="تاريخ الميلاد" value={st.date_of_birth} /> : null}
        <Info label="اسم الأب" value={st.father_name} />
        <Info label="اسم الأم" value={st.mother_name} />
        <Info label="معدل الثانوية" value={st.high_school_gpa} />
        <Info label="محوّل من" value={st.transfer_from_university} />
        <Info label="ملاحظات" value={st.notes} />
        <Info label="اتسجل" value={dateShort(st.created_at)} />
      </Card>

      {opens.data?.length ? (
        <>
          <SectionTitle>مين فتح الملفات</SectionTitle>
          <Card style={{ gap: 2 }}>
            {opens.data.map((o, i) => <Info key={`${o.at}-${i}`} label={`${dayLabel(o.at)} ${timeOnly(o.at)}`} value={`${o.who} · ${DOC_LABEL[o.doc_type || ''] || 'مستند'}`} />)}
          </Card>
        </>
      ) : null}

      <Sheet visible={!!refusing} onClose={() => setRefusing(null)} title="سبب الرفض">
        <View style={{ gap: 12 }}>
          <TextInput value={why} onChangeText={setWhy} placeholder={ui('مثلًا: الصورة مش واضحة')} placeholderTextColor={colors.faint} multiline style={s.input} />
          <T size={12} color={colors.muted}>الوكيل هيشوف السبب جنب المستند.</T>
          <Button title="رفض المستند" variant="danger" loading={review.isPending} disabled={!why.trim()} onPress={() => { if (refusing) act(refusing, false, why); }} />
        </View>
      </Sheet>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  info: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 7 },
  app: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14 },
  doc: { padding: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  input: { minHeight: 80, backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left', textAlignVertical: 'top' },
});
