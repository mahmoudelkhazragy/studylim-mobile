import { isRTL, chevron } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { LeadForm } from '@/components/LeadForm';
import { CORE_DOCS, DOC_TYPES, docLabel, useDuplicateLeads, useLeadDocuments, useMergeLeads, useUploadLeadDocument } from '@/lib/docs';
import type { Picked } from '@/lib/media';
import { Sheet, StaffPicker } from '@/components/Sheet';
import { TaskForm } from '@/components/TaskForm';
import { Timeline } from '@/components/Timeline';
import { PaperData, type Papers } from '@/components/PaperData';
import { Avatar, Badge, Button, Card, Chip, Empty, Icon, Loading, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { countryLabel, LEAD_STAGES, PRIORITY, sourceLabel, stageOf } from '@/lib/crm';
import {
  dealStage, useAddActivity, useAssignLead, useLeadActivities, useLeadDeals, useLeadTasks, useStaffName, useUpdateLead,
} from '@/lib/crmQueries';
import { dateShort, digitsOnly, realPhone, relativeDue, timeOnly } from '@/lib/format';
import { useCompleteTask, useLead, useLeadConversation, useUpdateLeadStatus } from '@/lib/queries';
import { colors, fonts, radius } from '@/lib/theme';
import { profileGaps, useConversationAI } from '@/lib/chatAI';

type FullLead = Record<string, unknown> & { id: string; name: string | null; full_name?: string | null; phone: string | null; whatsapp: string | null; email: string | null; status: string | null; priority: string | null; source: string | null; country: string | null; nationality?: string | null; lead_score: number | null; assigned_to: string | null; created_at: string; notes?: string | null };

function InfoRow({ icon, label, value, onPress }: { icon: IconName; label: string; value?: string | null; onPress?: () => void }) {
  if (!value) return null;
  return (
    <Tap onPress={onPress} disabled={!onPress} style={s.info} haptic={!!onPress}>
      <Icon name={icon} size={19} color={colors.muted} />
      <View style={{ flex: 1 }}>
        <T size={12} color={colors.muted} style={{ lineHeight: 16 }}>{label}</T>
        <T size={15} selectable style={/^[+\w]/.test(value) ? { writingDirection: 'ltr', textAlign: 'left' } : undefined}>{value}</T>
      </View>
      {onPress ? <Icon name={chevron} size={18} color={colors.faint} /> : null}
    </Tap>
  );
}

const ACT_ICON: Record<string, IconName> = { call_logged: 'call-outline', whatsapp_sent: 'logo-whatsapp', whatsapp_click: 'logo-whatsapp', note: 'document-text-outline', note_added: 'document-text-outline', assigned: 'person-add-outline', status_changed: 'git-branch-outline', stage_changed: 'git-branch-outline', email_logged: 'mail-outline', lead_created: 'sparkles-outline', deal_created: 'briefcase-outline', task_created: 'alarm-outline', task_completed: 'checkmark-done-outline', program_selected: 'school-outline', doc_uploaded: 'document-attach-outline', form_submit: 'clipboard-outline', merged: 'git-merge-outline', tracking_link_sent: 'link-outline' };
const ACT_LABEL: Record<string, string> = { lead_created: 'تم إنشاء العميل', lead_updated: 'تم تحديث البيانات', whatsapp_click: 'ضغط على واتساب', form_submit: 'أرسل نموذج', apply_started: 'بدأ التقديم', program_selected: 'اختار برنامج', doc_uploaded: 'رفع مستند', stage_changed: 'تغيير المرحلة', status_changed: 'تغيير الحالة', note_added: 'ملاحظة', note: 'ملاحظة', task_created: 'مهمة جديدة', task_completed: 'إنجاز مهمة', call_logged: 'مكالمة', email_logged: 'بريد', assigned: 'تعيين مسؤول', merged: 'دمج', deal_created: 'صفقة جديدة', lead_converted: 'تحويل لطالب', whatsapp_sent: 'رسالة واتساب', tracking_link_sent: 'إرسال رابط التتبع', automation_executed: 'أتمتة', notification: 'إشعار' };
const LOG_TYPES: { key: 'call' | 'whatsapp' | 'meeting' | 'note'; label: string; icon: IconName }[] = [
  { key: 'call', label: 'مكالمة', icon: 'call-outline' },
  { key: 'whatsapp', label: 'واتساب', icon: 'logo-whatsapp' },
  { key: 'meeting', label: 'مقابلة', icon: 'people-outline' },
  { key: 'note', label: 'ملاحظة', icon: 'document-text-outline' },
];

export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const lead = useLead(id);
  const conv = useLeadConversation(id);
  const setStatus = useUpdateLeadStatus(id);
  const assign = useAssignLead(id);
  const update = useUpdateLead(id);
  const acts = useLeadActivities(id);
  const tasks = useLeadTasks(id);
  const deals = useLeadDeals(id);
  const addAct = useAddActivity(id);
  const complete = useCompleteTask();
  const staffName = useStaffName();
  const [picker, setPicker] = useState(false);
  const [edit, setEdit] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [log, setLog] = useState<(typeof LOG_TYPES)[number] | null>(null);
  const [logText, setLogText] = useState('');
  const docs = useLeadDocuments(id);
  const uploadDoc = useUploadLeadDocument(id);
  const [docType, setDocType] = useState<string | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const merge = useMergeLeads();
  const l = lead.data as FullLead | null | undefined;
  const convAI = useConversationAI(conv.data || '', !!conv.data);

  const dups = useDuplicateLeads(id, (lead.data as FullLead | null | undefined)?.phone, (lead.data as FullLead | null | undefined)?.email);

  const pickFor = async (type: string, source: 'camera' | 'file') => {
    let file: Picked | null = null;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { Alert.alert('الكاميرا', 'اسمح للتطبيق باستخدام الكاميرا من الإعدادات.'); return; }
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: Platform.OS === 'android' /* iOS only offers a square crop */ });
      const a = r.canceled ? null : r.assets[0];
      if (a) file = { uri: a.uri, name: a.fileName || `${type}-${Date.now()}.jpg`, mime: a.mimeType || 'image/jpeg', kind: 'image' };
    } else {
      const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], copyToCacheDirectory: true });
      const a = r.canceled ? null : r.assets[0];
      if (a) file = { uri: a.uri, name: a.name, mime: a.mimeType || 'application/octet-stream', kind: 'document' };
    }
    if (!file) return;
    uploadDoc.mutate({ file, docType: type }, { onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined), onError: (e) => Alert.alert('تعذر رفع المستند', e instanceof Error ? e.message : '') });
  };

  if (lead.isLoading) return <Loading />;
  if (!l) return <Empty icon="person-outline" title="العميل غير موجود أو ليس لديك صلاحية" />;

  const name = (l.full_name || l.name || '').trim() || 'بدون اسم';
  const phone = realPhone(l.phone);
  const wa = realPhone(l.whatsapp) || phone;
  const st = stageOf(l.status);
  const pr = l.priority ? PRIORITY[l.priority] : null;
  const mine = l.assigned_to === userId;
  const success = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  const fail = (e: unknown) => Alert.alert('تعذر الحفظ', e instanceof Error ? e.message : 'حاول مرة أخرى');
  const str = (k: string) => (typeof l[k] === 'string' ? (l[k] as string) : null);

  const saveLog = () => {
    if (!log) return;
    addAct.mutate({ type: log.key, title: `${log.label}${logText.trim() ? `: ${logText.trim().slice(0, 80)}` : ''}`, description: logText.trim() || undefined }, {
      onSuccess: () => { success(); setLog(null); setLogText(''); }, onError: fail,
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: name, headerRight: () => <Tap onPress={() => setEdit(true)} hitSlop={10}><Icon name="create-outline" size={23} color={colors.brand} /></Tap> }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }}>
        {!l.assigned_to ? (
          <View style={s.claim}>
            <Icon name="hand-left-outline" size={20} color={colors.warning} />
            <T size={14} w="medium" style={{ flex: 1 }}>العميل ده بدون مسؤول</T>
            <Tap onPress={() => assign.mutate(userId, { onSuccess: success, onError: fail })} style={s.claimBtn}><T w="semibold" size={13.5} color="#fff">استلم الليد</T></Tap>
          </View>
        ) : null}

        {dups.data?.length ? (
          <Tap onPress={() => setMergeOpen(true)} style={[s.claim, { backgroundColor: colors.infoSoft }]}>
            <Icon name="git-merge-outline" size={20} color={colors.info} />
            <T size={14} w="medium" style={{ flex: 1 }}>فيه {dups.data.length} ملف تاني بنفس الرقم أو البريد</T>
            <T w="semibold" size={13} color={colors.info}>دمج</T>
          </Tap>
        ) : null}

        <Card style={{ alignItems: 'center', gap: 8 }}>
          <Avatar name={name} size={72} />
          <T w="bold" size={20} style={{ textAlign: 'center' }}>{name}</T>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Badge label={st.label} fg={st.fg} bg={st.bg} />
            {pr ? <Badge label={`أولوية ${pr.label}`} fg={pr.fg} bg={colors.bg} /> : null}
            {l.lead_score ? <Badge label={`${l.lead_score} نقطة`} fg={colors.brand} bg={colors.brandSoft} /> : null}
          </View>
          <View style={s.actions}>
            {phone ? <Tap onPress={() => Linking.openURL(`tel:+${phone}`)} style={s.bigAction}><Icon name="call" size={22} color={colors.brand} /><T size={12.5} w="medium" color={colors.brand}>اتصال</T></Tap> : null}
            {conv.data ? <Tap onPress={() => router.push(`/chat/${conv.data}`)} style={s.bigAction}><Icon name="chatbubbles" size={22} color={colors.brand} /><T size={12.5} w="medium" color={colors.brand}>المحادثة</T></Tap>
              : wa ? <Tap onPress={() => Linking.openURL(`https://wa.me/${wa}`)} style={s.bigAction}><Icon name="logo-whatsapp" size={22} color={colors.whatsapp} /><T size={12.5} w="medium" color={colors.whatsapp}>واتساب</T></Tap> : null}
            {conv.data ? <Tap onPress={() => router.push({ pathname: '/offer/[conversationId]', params: { conversationId: conv.data! } })} style={s.bigAction}><Icon name="school" size={22} color={colors.gold} /><T size={12.5} w="medium" color={colors.gold}>عرض</T></Tap> : null}
            <Tap onPress={() => setTaskOpen(true)} style={s.bigAction}><Icon name="alarm-outline" size={22} color={colors.brand} /><T size={12.5} w="medium" color={colors.brand}>متابعة</T></Tap>
          </View>
        </Card>

        {!deals.isLoading && !deals.data?.length && l.status !== 'lost' ? (
          <Button title="تحويل لطلب تقديم (صفقة)" icon="arrow-forward-circle" onPress={() => router.push(`/convert/${id}`)} />
        ) : null}

        {(() => {
          const g = profileGaps(l, convAI.data?.summary?.slots, (docs.data || []).map((d: { doc_type: string }) => d.doc_type));
          if (!g.missing.length) return null;
          return (
            <Card style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="clipboard-outline" size={18} color={colors.warning} />
                <T w="semibold" style={{ flex: 1 }}>الملف مكتمل {g.pct}%</T>
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}><View style={{ height: 6, width: `${g.pct}%`, backgroundColor: g.pct >= 67 ? colors.success : colors.warning }} /></View>
              <T size={13} color={colors.muted}>ناقص: {g.missing.join('، ')}</T>
            </Card>
          );
        })()}

        <Card style={{ paddingVertical: 4 }}>
          <Tap onPress={() => setPicker(true)} style={[s.info, { borderBottomWidth: 0 }]}>
            <Icon name="person-circle-outline" size={20} color={colors.muted} />
            <View style={{ flex: 1 }}>
              <T size={12} color={colors.muted} style={{ lineHeight: 16 }}>المسؤول</T>
              <T size={15} w="medium">{mine ? 'أنا' : staffName(l.assigned_to)}</T>
            </View>
            <T w="semibold" size={13} color={colors.brand}>{l.assigned_to ? 'تحويل' : 'تعيين'}</T>
          </Tap>
        </Card>

        <View>
          <SectionTitle>المرحلة</SectionTitle>
          <View style={s.wrap}>
            {LEAD_STAGES.map((sg) => {
              const active = sg.key === l.status;
              return (
                <Tap key={sg.key} haptic={false} style={[s.stage, { backgroundColor: active ? sg.fg : sg.bg }]}
                  onPress={() => { if (active) return; if (sg.key === 'converted') { router.push(`/convert/${id}`); return; } success(); setStatus.mutate(sg.key, { onError: fail }); }}>
                  <T w="semibold" size={13} color={active ? '#fff' : sg.fg}>{sg.label}</T>
                </Tap>
              );
            })}
          </View>
        </View>

        <View>
          <SectionTitle>سجّل تواصل</SectionTitle>
          <View style={s.wrap}>
            {LOG_TYPES.map((t) => (
              <Tap key={t.key} onPress={() => setLog(t)} style={s.logBtn}><Icon name={t.icon} size={18} color={colors.brand} /><T size={13} w="medium">{t.label}</T></Tap>
            ))}
          </View>
        </View>

        <View>
          <View style={s.sectionHead}>
            <SectionTitle style={{ flex: 1 }}>المهام</SectionTitle>
            <Tap onPress={() => setTaskOpen(true)} hitSlop={8}><T w="semibold" size={13} color={colors.brand}>+ مهمة</T></Tap>
          </View>
          <Card style={{ paddingVertical: 4 }}>
            {(tasks.data || []).filter((t) => !['done', 'completed', 'cancelled'].includes(t.status)).map((t) => {
              const due = relativeDue(t.due_date);
              return (
                <View key={t.id} style={s.task}>
                  <Tap onPress={() => complete.mutate(t.id, { onSuccess: () => { success(); tasks.refetch(); } })} hitSlop={8}><Icon name="ellipse-outline" size={24} color={colors.brand} /></Tap>
                  <View style={{ flex: 1 }}>
                    <T size={14.5} w="medium">{t.title}</T>
                    {t.due_date ? <T size={12} color={due.overdue ? colors.danger : colors.muted}>{due.text}</T> : null}
                  </View>
                </View>
              );
            })}
            {!(tasks.data || []).some((t) => !['done', 'completed', 'cancelled'].includes(t.status)) ? <T size={13} color={colors.faint} style={{ paddingVertical: 12 }}>لا توجد مهام مفتوحة</T> : null}
          </Card>
        </View>

        <View>
          <View style={s.sectionHead}>
            <SectionTitle style={{ flex: 1 }}>الصفقات والطلبات</SectionTitle>
            <Tap hitSlop={8} onPress={() => router.push(`/convert/${id}`)}>
              <T w="semibold" size={13} color={colors.brand}>+ تحويل لطلب</T>
            </Tap>
          </View>
          <View style={{ gap: 8 }}>
            {(deals.data || []).map((d) => {
              const ds = dealStage(d.stage);
              return (
                <Tap key={d.id} onPress={() => router.push(`/deal/${d.id}`)} style={s.deal}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T w="semibold" size={14.5} numberOfLines={1}>{d.majors?.name || d.deal_title || 'صفقة'}</T>
                    <T size={12.5} color={colors.muted} numberOfLines={1}>{d.universities?.name || '—'}{d.tracking_number ? ` · ${d.tracking_number}` : ''}</T>
                  </View>
                  <Badge label={ds.label} fg={ds.fg} bg={ds.bg} />
                </Tap>
              );
            })}
            {!deals.isLoading && !deals.data?.length ? <T size={13} color={colors.faint}>لا توجد صفقات بعد</T> : null}
          </View>
        </View>

        <View>
          <SectionTitle>السجل الكامل</SectionTitle>
          <Card><Timeline lead={id} email={l?.email} /></Card>
        </View>

        <View>
          <View style={s.sectionHead}>
            <SectionTitle style={{ flex: 1 }}>المستندات</SectionTitle>
            <Tap onPress={() => setDocType('pick')} hitSlop={8}><T w="semibold" size={13} color={colors.brand}>+ رفع مستند</T></Tap>
          </View>
          <View style={[s.wrap, { marginBottom: 8 }]}>
            {CORE_DOCS.map((k) => {
              const have = (docs.data || []).some((d) => d.doc_type === k);
              return (
                <Tap key={k} onPress={() => !have && setDocType(k)} style={[s.docChip, { backgroundColor: have ? colors.successSoft : colors.warningSoft }]}>
                  <Icon name={have ? 'checkmark-circle' : 'alert-circle-outline'} size={15} color={have ? colors.success : colors.warning} />
                  <T size={12.5} w="medium" color={have ? colors.success : colors.warning}>{docLabel(k)}</T>
                </Tap>
              );
            })}
          </View>
          <Card style={{ paddingVertical: 4 }}>
            {uploadDoc.isPending ? <Loading /> : null}
            {(docs.data || []).map((d) => (
              <Tap key={d.id} onPress={() => d._signed && WebBrowser.openBrowserAsync(d._signed)} style={s.task}>
                <Icon name={/\.(jpe?g|png|webp|heic)$/i.test(d.file_name || '') ? 'image-outline' : 'document-text-outline'} size={22} color={colors.brand} />
                <View style={{ flex: 1 }}>
                  <T size={14.5} w="medium">{docLabel(d.doc_type)}</T>
                  <T size={12} color={colors.muted} numberOfLines={1}>{d.file_name || 'ملف'} · {dateShort(d.created_at)}{d.source === 'chat' ? ' · من واتساب' : ''}</T>
                </View>
                <Icon name="open-outline" size={18} color={colors.faint} />
              </Tap>
            ))}
            {!docs.isLoading && !docs.data?.length && !uploadDoc.isPending ? <T size={13} color={colors.faint} style={{ paddingVertical: 12 }}>مفيش مستندات لسه — ممكن ترفعها من هنا أو تحفظها من رسائل واتساب (ضغطة طويلة على الملف)</T> : null}
          </Card>
        </View>

        <PaperData papers={(l as unknown as { custom_fields?: { papers?: Papers } | null }).custom_fields?.papers} />

        <Card style={{ paddingVertical: 4 }}>
          <InfoRow icon="call-outline" label="الهاتف" value={phone ? `+${phone}` : null} onPress={phone ? () => Linking.openURL(`tel:+${phone}`) : undefined} />
          <InfoRow icon="logo-whatsapp" label="واتساب" value={wa && wa !== phone ? `+${wa}` : null} />
          <InfoRow icon="mail-outline" label="البريد" value={l.email} onPress={l.email ? () => Linking.openURL(`mailto:${l.email}`) : undefined} />
          <InfoRow icon="flag-outline" label="الجنسية" value={countryLabel(l.nationality) || null} />
          <InfoRow icon="location-outline" label="يقيم في" value={countryLabel(l.country) || null} />
          <InfoRow icon="earth-outline" label="الدولة المهتم بها" value={countryLabel(str('country_interest')) || str('country_interest')} />
          <InfoRow icon="school-outline" label="الدرجة" value={str('degree_interest')} />
          <InfoRow icon="book-outline" label="التخصص المطلوب" value={str('major_interest')} />
          <InfoRow icon="language-outline" label="لغة الدراسة" value={str('language_interest')} />
          <InfoRow icon="git-branch-outline" label="المصدر" value={sourceLabel(l.source) || null} />
          <InfoRow icon="calendar-outline" label="تاريخ الإضافة" value={dateShort(l.created_at)} />
        </Card>

        {l.notes ? <View><SectionTitle>ملاحظات</SectionTitle><Card><T size={14.5} selectable>{l.notes}</T></Card></View> : null}

        <View>
          <SectionTitle>سجل النشاط</SectionTitle>
          <Card style={{ paddingVertical: 6 }}>
            {(acts.data || []).map((a, i) => (
              <View key={a.id} style={[s.act, i === (acts.data?.length || 0) - 1 && { borderBottomWidth: 0 }]}>
                <View style={s.actIcon}><Icon name={ACT_ICON[a.type] || 'ellipse-outline'} size={16} color={colors.brand} /></View>
                <View style={{ flex: 1 }}>
                  <T size={14} w="medium">{a.title || ACT_LABEL[a.type] || 'نشاط'}</T>
                  {a.description && a.description !== a.title ? <T size={13} color={colors.muted} numberOfLines={3}>{a.description}</T> : null}
                  <T size={11.5} color={colors.faint}>{staffName(a.created_by)} · {dateShort(a.created_at)} {timeOnly(a.created_at)}</T>
                </View>
              </View>
            ))}
            {acts.isLoading ? <Loading /> : !acts.data?.length ? <T size={13} color={colors.faint} style={{ paddingVertical: 10 }}>لا يوجد نشاط مسجل</T> : null}
          </Card>
        </View>
      </ScrollView>

      <StaffPicker visible={picker} onClose={() => setPicker(false)} current={l.assigned_to} allowNone title="المسؤول عن العميل" onPick={(uid) => assign.mutate(uid, { onSuccess: success, onError: fail })} />

      <Sheet visible={edit} onClose={() => setEdit(false)} title="تعديل بيانات العميل">
        <LeadForm
          initial={{
            name, phone: l.phone || '', email: l.email || '', nationality: l.nationality || '', country_interest: str('country_interest') || '',
            degree_interest: str('degree_interest') || '', major_interest: str('major_interest') || '', language_interest: str('language_interest') || '',
            notes: l.notes || '', priority: l.priority || 'medium', source: l.source || '',
          }}
          submitLabel="حفظ التعديلات"
          loading={update.isPending}
          onSubmit={(v) => update.mutate({
            name: v.name, full_name: v.name, phone: v.phone || null, email: v.email || null, nationality: v.nationality || null,
            country_interest: v.country_interest || null, degree_interest: v.degree_interest || null, major_interest: v.major_interest || null,
            language_interest: v.language_interest || null, notes: v.notes || null, priority: v.priority || 'medium',
          }, { onSuccess: () => { success(); setEdit(false); }, onError: fail })}
        />
      </Sheet>

      <Sheet visible={taskOpen} onClose={() => setTaskOpen(false)} title={`متابعة مع ${name}`}>
        <TaskForm leadId={id} onDone={() => { setTaskOpen(false); tasks.refetch(); }} />
      </Sheet>

      <Sheet visible={docType === 'pick'} onClose={() => setDocType(null)} title="نوع المستند">
        {DOC_TYPES.map((d) => (
          <Tap key={d.value} onPress={() => setDocType(d.value)} style={s.task}>
            <Icon name="document-text-outline" size={20} color={colors.brand} />
            <T size={15} style={{ flex: 1 }}>{d.label}</T>
          </Tap>
        ))}
      </Sheet>
      <Sheet visible={!!docType && docType !== 'pick'} onClose={() => setDocType(null)} title={docType && docType !== 'pick' ? `رفع: ${docLabel(docType)}` : ''}>
        <View style={{ gap: 10 }}>
          <Button title="تصوير بالكاميرا" icon="camera-outline" onPress={() => { const t = docType!; setDocType(null); setTimeout(() => pickFor(t, 'camera'), 250); }} />
          <Button title="اختيار ملف (PDF أو صورة)" icon="folder-open-outline" variant="soft" onPress={() => { const t = docType!; setDocType(null); setTimeout(() => pickFor(t, 'file'), 250); }} />
        </View>
      </Sheet>
      <Sheet visible={mergeOpen} onClose={() => setMergeOpen(false)} title="ملفات مكررة">
        <T size={13} color={colors.muted} style={{ marginBottom: 8 }}>اختار الملف اللي هيتدمج في الملف ده. المحادثات والمهام والمستندات بتتنقل كلها، والملف التاني بيتقفل.</T>
        {(dups.data || []).map((d) => (
          <Tap key={d.id} style={s.task} onPress={() => Alert.alert('دمج الملفين؟', `هيتدمج "${d.name || 'بدون اسم'}" في "${name}". الخطوة دي مش بترجع.`, [
            { text: 'إلغاء', style: 'cancel' },
            { text: 'دمج', style: 'destructive', onPress: () => { setMergeOpen(false); merge.mutate({ keep: id, drop: d.id }, { onSuccess: () => { success(); lead.refetch(); acts.refetch(); docs.refetch(); }, onError: fail }); } },
          ])}>
            <Avatar name={d.name || '؟'} size={40} />
            <View style={{ flex: 1 }}>
              <T w="medium" size={15}>{d.name || 'بدون اسم'}</T>
              <T size={12} color={colors.muted}>{stageOf(d.status).label} · {dateShort(d.created_at)} · {staffName(d.assigned_to)}</T>
            </View>
            <Tap onPress={() => { setMergeOpen(false); router.push(`/lead/${d.id}`); }} hitSlop={8}><Icon name="open-outline" size={18} color={colors.brand} /></Tap>
          </Tap>
        ))}
      </Sheet>

      <Sheet visible={!!log} onClose={() => setLog(null)} title={log ? `تسجيل ${log.label}` : ''}>
        <TextInput value={logText} onChangeText={setLogText} placeholder={ui('إيه اللي حصل؟ (اختياري)')} placeholderTextColor={colors.faint} multiline style={s.input} autoFocus />
        <View style={[s.wrap, { marginVertical: 10 }]}>
          {['رد ومهتم', 'لم يرد', 'طلب يفكر', 'طلب تفاصيل الأسعار', 'أرسل المستندات'].map((q) => <Chip key={q} label={q} onPress={() => setLogText((t) => (t ? `${t} — ${q}` : q))} />)}
        </View>
        <Button title="حفظ" icon="checkmark" loading={addAct.isPending} onPress={saveLog} />
      </Sheet>
    </>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' },
  bigAction: { width: 72, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.bg, alignItems: 'center', gap: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stage: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  claim: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.warningSoft, borderRadius: radius.lg, padding: 12 },
  claimBtn: { backgroundColor: colors.brand, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill },
  logBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 14, height: 38 },
  sectionHead: { flexDirection: 'row', alignItems: 'center' },
  task: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  deal: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.border },
  act: { flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  actIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  docChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: radius.pill },
  input: { minHeight: 90, backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left', textAlignVertical: 'top' },
});
