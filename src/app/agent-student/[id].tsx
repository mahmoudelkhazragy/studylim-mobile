import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { BestPrograms } from '@/components/BestPrograms';
import { StepCard } from '@/components/AgencyBlocks';
import { ProgramPicker, StageBadge } from '@/components/AgentBits';
import { ActionSheet } from '@/components/Sheet';
import { Avatar, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { DOC_TYPES, money, studentPaperUrl, useAddApplications, useAgentHome, useFollowLink, useMyStudent, useUploadDoc, type ProgramHit } from '@/lib/agentPortal';
import { CORE_PAPERS, missingPapers, nextStep } from '@/lib/agencyStep';
import { track } from '@/lib/analytics';
import { dayLabel, digitsOnly } from '@/lib/format';
import { colors, radius } from '@/lib/theme';
import { t } from '@/lib/i18n';

const DOC_LABEL: Record<string, string> = Object.fromEntries(DOC_TYPES.map((d) => [d.value, d.label]).concat([['conditional_acceptance', t('القبول المشروط')], ['final_acceptance', t('قبول نهائي')], ['photo', t('صورة شخصية')], ['certificate', t('شهادة الثانوية / التخرج')]]));
const DOC_STATUS: Record<string, { label: string; color: string }> = {
  needs_replacement: { label: t('محتاج نسخة تانية'), color: colors.danger }, approved: { label: t('مقبول'), color: colors.success }, rejected: { label: t('مرفوض'), color: colors.danger }, pending: { label: t('قيد المراجعة'), color: colors.warning },
};

export default function AgentStudentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useMyStudent(id);
  const home = useAgentHome();
  const add = useAddApplications(id);
  const upload = useUploadDoc(home.data?.agent.id, id);
  const [picker, setPicker] = useState(false);
  const [best, setBest] = useState(false);
  const follow = useFollowLink(id);
  const apply = (p: ProgramHit[]) => p.length && add.mutate(p, {
    onSuccess: (n) => Alert.alert(t('تم ✅'), t('اتعمل {0} طلب.', n)),
    onError: (e) => Alert.alert(t('ما اتعملش'), e instanceof Error ? e.message : ''),
  });
  const [docMenu, setDocMenu] = useState(false);
  const [docType, setDocType] = useState<string | null>(null);
  const d = q.data;
  if (q.isLoading) return <Loading />;
  if (!d) return <Empty icon="alert-circle-outline" title={t('الطالب مش موجود')} />;
  const st = d.student;
  const phone = digitsOnly(st.phone || '');

  const send = (type: string, a: { uri: string; name: string; mime: string }) => upload.mutate({ type, ...a }, {
    onSuccess: () => Alert.alert(t('اترفع ✅'), t('فريق القبول هيراجعه.')),
    onError: (e) => Alert.alert(t('ما اترفعش'), e instanceof Error ? e.message : ''),
  });
  const pickFile = async (type: string) => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    const a = r.canceled ? null : r.assets[0];
    if (a) send(type, { uri: a.uri, name: a.name, mime: a.mimeType || 'application/octet-stream' });
  };
  const pickPhoto = async (type: string, camera: boolean) => {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { Alert.alert(t('الكاميرا'), t('اسمح للتطبيق باستخدام الكاميرا من الإعدادات.')); return; }
    const o: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    const r = camera ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o);
    const a = r.canceled ? null : r.assets[0];
    if (a) send(type, { uri: a.uri, name: a.fileName || `${type}-${Date.now()}.jpg`, mime: a.mimeType || 'image/jpeg' });
  };

  const lacking = missingPapers(d.documents);
  // The application waiting for the agency comes first; the file opens on what to do about it.
  const waiting = d.applications.map((a) => ({ a, step: nextStep(a.stage, a.payment) })).find((x) => x.step.who === 'you' && x.a.stage !== 'rejected');
  const live = d.applications.some((a) => a.stage !== 'rejected' && a.stage !== 'closed');

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      <Stack.Screen options={{ title: st.name }} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={st.name} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <T w="bold" size={17}>{st.name}</T>
          <T size={12.5} color={colors.muted}>{[st.nationality, st.passport_number, st.date_of_birth].filter(Boolean).join(' · ')}</T>
        </View>
        {phone ? <Tap hitSlop={8} onPress={() => Linking.openURL(`https://wa.me/${phone}`)}><Icon name="logo-whatsapp" size={24} color={colors.whatsapp} /></Tap> : null}
      </Card>

      {waiting ? (
        <StepCard step={waiting.step} lines={[waiting.a.university || waiting.a.university_ar, waiting.a.stage === 'missing_documents' ? waiting.a.missing_note : null, waiting.a.payment && waiting.a.payment.status !== 'paid' ? t('مطلوب دفع {0}', money(waiting.a.payment.amount, waiting.a.payment.currency)) : null]}
          button={waiting.step.action === 'papers' ? { title: t('رفع المستندات'), loading: upload.isPending, onPress: () => (lacking.length === 1 ? setDocType(lacking[0]) : setDocMenu(true)) } : { title: t('افتح الطلب'), onPress: () => router.push(`/agent-app/${waiting.a.id}`) }} />
      ) : !live ? (
        <StepCard step={{ who: 'you', title: t('اختار له برنامج وقدّم'), icon: 'school-outline' }} button={{ title: t('الطالب ده ينفع فين؟'), onPress: () => setBest(true) }} />
      ) : null}

      <SectionTitle>{t('الطلبات')}</SectionTitle>
      {d.applications.length ? d.applications.map((a) => (
        <Tap key={a.id} style={s.app} onPress={() => router.push(`/agent-app/${a.id}`)}>
          <View style={{ flex: 1, gap: 3 }}>
            <T w="semibold" size={15} numberOfLines={1}>{a.program || a.program_ar}</T>
            <T size={12.5} color={colors.muted} numberOfLines={1}>{[a.university || a.university_ar, a.degree].filter(Boolean).join(' · ')}</T>
            {a.stage === 'missing_documents' && a.missing_note ? <T size={12.5} color={colors.warning}>{a.missing_note}</T> : null}
            {a.payment && a.payment.status !== 'paid' ? <T size={12.5} color={colors.info}>{t('مطلوب دفع {0}', money(a.payment.amount, a.payment.currency))}{a.payment.deadline ? ` ${t('قبل {0}', dayLabel(a.payment.deadline))}` : ''}</T> : null}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <StageBadge stage={a.stage} />
            <T size={11} color={colors.faint}>{dayLabel(a.at)}</T>
          </View>
        </Tap>
      )) : <T color={colors.muted}>{t('مفيش طلبات لسه.')}</T>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title={t('رشّح له')} icon="sparkles-outline" variant="soft" style={{ flex: 1, paddingHorizontal: 8 }} loading={add.isPending} onPress={() => setBest(true)} />
        <Button title={t('اختار بنفسك')} icon="add-circle-outline" variant="soft" style={{ flex: 1, paddingHorizontal: 8 }} loading={add.isPending} onPress={() => setPicker(true)} />
      </View>

      <SectionTitle>{t('المستندات')}</SectionTitle>
      <Card style={{ padding: 0 }}>
        {CORE_PAPERS.filter((c) => lacking.includes(c.type)).map((c) => (
          <Tap key={c.type} style={s.doc} disabled={upload.isPending} onPress={() => setDocType(c.type)}>
            <Icon name="add-circle-outline" size={20} color={colors.warning} />
            <T size={14} style={{ flex: 1 }}>{DOC_LABEL[c.type]}</T>
            <T size={12.5} w="semibold" color={colors.warning}>{t('ناقص، ارفعه')}</T>
          </Tap>
        ))}
        {d.documents.length ? d.documents.map((doc) => {
          const stt = DOC_STATUS[doc.status || 'pending'] || DOC_STATUS.pending;
          return (
            <Tap key={doc.id} style={s.doc} onPress={() => { studentPaperUrl(doc.id).then((u) => WebBrowser.openBrowserAsync(u)).catch((e) => Alert.alert(t('تعذر فتح الملف'), e instanceof Error ? e.message : '')); }}>
              <Icon name="document-text-outline" size={20} color={colors.brand} />
              <View style={{ flex: 1 }}>
                <T size={14}>{DOC_LABEL[doc.type] || doc.type}</T>
                {doc.note ? <T size={12} color={colors.danger}>{doc.note}</T> : <T size={11.5} color={colors.faint} numberOfLines={1}>{doc.name}</T>}
              </View>
              <T size={12} w="medium" color={stt.color}>{stt.label}</T>
            </Tap>
          );
        }) : null}
      </Card>
      <Button title={t('رفع مستند')} icon="cloud-upload-outline" variant="soft" loading={upload.isPending} onPress={() => setDocMenu(true)} />

      <Tap style={s.follow} disabled={follow.isPending} onPress={() => follow.mutate(undefined, {
        onSuccess: (l) => { track('agent_follow_link', { opens: l.opens }, 'agent-student'); Share.share({ message: `${t('تابعوا طلبات {0} من اللينك ده في أي وقت:', st.name.trim().split(/\s+/)[0])}\n${l.url}` }).catch(() => undefined); },
        onError: () => Alert.alert(t('ما اتعملش'), t('حاول تاني')),
      })}>
        <Icon name="people-circle-outline" size={28} color={colors.brand} />
        <View style={{ flex: 1 }}>
          <T w="semibold">{t('ابعت لينك متابعة للأهل')}</T>
          <T size={12.5} color={colors.muted}>{follow.data?.opens ? t('اتفتح {0} مرة، آخرها {1}', follow.data.opens, dayLabel(follow.data.last_opened_at || '')) : t('صفحة باسم وكالتك وشعارك، بتوري الطلب وصل لفين.')}</T>
        </View>
        <Icon name="share-social-outline" size={20} color={colors.brand} />
      </Tap>

      <ActionSheet visible={docMenu} onClose={() => setDocMenu(false)} title={t('نوع المستند')} actions={DOC_TYPES.map((t) => ({ icon: 'document-attach-outline' as const, label: t.label, onPress: () => setDocType(t.value) }))} />
      <ActionSheet visible={!!docType} onClose={() => setDocType(null)} title={docType ? DOC_LABEL[docType] : undefined} actions={docType ? [
        { icon: 'camera-outline', label: t('الكاميرا'), onPress: () => pickPhoto(docType, true) },
        { icon: 'image-outline', label: t('من الصور'), onPress: () => pickPhoto(docType, false) },
        { icon: 'document-outline', label: t('ملف PDF أو صورة'), onPress: () => pickFile(docType) },
      ] : []} />
      <ProgramPicker visible={picker} onClose={() => setPicker(false)} onDone={apply} />
      <BestPrograms visible={best} onClose={() => setBest(false)} onDone={apply} grade={st.high_school_gpa || ''} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  follow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.brandSoft, borderRadius: radius.lg, padding: 14 },
  app: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
