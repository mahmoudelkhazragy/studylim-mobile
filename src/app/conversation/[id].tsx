import { isRTL } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { Sheet, StaffPicker } from '@/components/Sheet';
import { Avatar, Badge, Button, Card, Chip, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { contactName, stageOf } from '@/lib/crm';
import {
  useAddConversationNote, useAssignConversation, useConversationMeta, useConversationNotes, useSetConversationFields,
  useStaffName, useSwitchableConnections, useSwitchConnection, useToggleConversationBot,
} from '@/lib/crmQueries';
import { dateShort, digitsOnly, realPhone, timeOnly } from '@/lib/format';
import { useConversation } from '@/lib/queries';
import { colors, fonts, radius } from '@/lib/theme';

const PRIORITIES = [
  { key: 'urgent', label: 'عاجلة', fg: colors.danger },
  { key: 'high', label: 'عالية', fg: '#C2410C' },
  { key: 'normal', label: 'عادية', fg: colors.brand },
  { key: 'low', label: 'منخفضة', fg: colors.muted },
];
const SUGGESTED_TAGS = ['مهتم جداً', 'ينتظر رد', 'أرسل مستندات', 'سأل عن السعر', 'منحة', 'ولي أمر', 'متابعة لاحقاً', 'VIP'];

export default function ConversationInfo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conv = useConversation(id);
  const meta = useConversationMeta(id);
  const notes = useConversationNotes(id);
  const addNote = useAddConversationNote(id);
  const setFields = useSetConversationFields(id);
  const bot = useToggleConversationBot(id);
  const staffName = useStaffName();
  const c = conv.data;
  const assign = useAssignConversation(id, c?.lead_id);
  const conns = useSwitchableConnections(meta.data?.whatsapp_connection_id);
  const switchConn = useSwitchConnection(id, c?.lead_id, meta.data?.whatsapp_connection_id);
  const [picker, setPicker] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const [note, setNote] = useState('');
  const [tag, setTag] = useState('');

  if (conv.isLoading) return <Loading />;
  if (!c) return <Empty icon="chatbubbles-outline" title="المحادثة غير موجودة" />;

  const name = contactName(c);
  const phone = realPhone(c.inbox_contacts?.phone);
  const tags = meta.data?.tags || [];
  const botOn = (meta.data?.metadata as { auto_reply_enabled?: boolean } | undefined)?.auto_reply_enabled === true;
  const conn = c.whatsapp_connections;
  const ok = (msg: string) => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); return msg; };

  const addTag = (t: string) => {
    const v = t.trim();
    if (!v || tags.includes(v)) return;
    setFields.mutate({ tags: [...tags, v] });
    setTag('');
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Card style={{ alignItems: 'center', gap: 6 }}>
        <Avatar name={name} size={64} />
        <T w="bold" size={18}>{name}</T>
        {phone ? <T size={13.5} color={colors.muted} style={{ writingDirection: 'ltr' }}>+{phone}</T> : <T size={13} color={colors.faint}>عميل واتساب بدون رقم ظاهر</T>}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {c.leads?.status ? <Badge label={stageOf(c.leads.status).label} fg={stageOf(c.leads.status).fg} bg={stageOf(c.leads.status).bg} /> : null}
          <Badge label={c.status === 'resolved' ? 'تم الحل' : 'مفتوحة'} fg={c.status === 'resolved' ? colors.success : colors.brand} bg={c.status === 'resolved' ? colors.successSoft : colors.brandSoft} />
        </View>
        {c.lead_id ? <Button title="ملف العميل" variant="soft" icon="person-circle-outline" onPress={() => router.push(`/lead/${c.lead_id}`)} style={{ alignSelf: 'stretch', marginTop: 6, height: 44 }} /> : null}
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <Tap onPress={() => setPicker(true)} style={s.row}>
          <Icon name="person-outline" size={20} color={colors.muted} />
          <View style={{ flex: 1 }}><T size={12} color={colors.muted}>المسؤول</T><T w="medium" size={15}>{staffName(c.assignee_id)}</T></View>
          <T w="semibold" size={13} color={colors.brand}>تغيير</T>
        </Tap>
        <Tap onPress={() => setNumbers(true)} style={s.row}>
          <Icon name="logo-whatsapp" size={20} color={conn?.status && conn.status !== 'connected' ? colors.danger : colors.whatsapp} />
          <View style={{ flex: 1 }}>
            <T size={12} color={colors.muted}>رقم الرد</T>
            <T w="medium" size={15}>{conn?.label || conn?.name || 'غير محدد'}{conn?.status && conn.status !== 'connected' ? ' — مفصول' : ''}</T>
          </View>
          <T w="semibold" size={13} color={colors.brand}>تبديل</T>
        </Tap>
        <View style={[s.row, { borderBottomWidth: 0 }]}>
          <Icon name="hardware-chip-outline" size={20} color={colors.muted} />
          <View style={{ flex: 1 }}>
            <T w="medium" size={15}>الرد الآلي (البوت)</T>
            <T size={12} color={colors.muted}>{botOn ? 'البوت يرد على هذه المحادثة' : 'البوت متوقف — الرد يدوي فقط'}</T>
          </View>
          <Switch value={botOn} onValueChange={(v) => bot.mutate(v, { onSuccess: () => ok('') })} trackColor={{ true: colors.brand, false: colors.border }} thumbColor="#fff" />
        </View>
      </Card>

      <View>
        <SectionTitle>الأولوية</SectionTitle>
        <View style={s.wrap}>
          {PRIORITIES.map((p) => (
            <Chip key={p.key} label={p.label} active={meta.data?.priority === p.key} fg={p.fg} onPress={() => setFields.mutate({ priority: meta.data?.priority === p.key ? null : p.key })} />
          ))}
        </View>
      </View>

      <View>
        <SectionTitle>الوسوم</SectionTitle>
        <View style={s.wrap}>
          {tags.map((t) => (
            <Tap key={t} onPress={() => setFields.mutate({ tags: tags.filter((x) => x !== t) })} style={s.tag}>
              <T size={13} w="medium" color={colors.brand}>{t}</T><Icon name="close" size={14} color={colors.brand} />
            </Tap>
          ))}
        </View>
        <View style={[s.wrap, { marginTop: 8 }]}>
          {SUGGESTED_TAGS.filter((t) => !tags.includes(t)).map((t) => <Chip key={t} label={`+ ${t}`} onPress={() => addTag(t)} />)}
        </View>
        <View style={s.inputRow}>
          <TextInput value={tag} onChangeText={setTag} onSubmitEditing={() => addTag(tag)} placeholder={ui('وسم جديد')} placeholderTextColor={colors.faint} style={s.input} returnKeyType="done" />
          <Tap onPress={() => addTag(tag)} style={s.addBtn}><Icon name="add" size={22} color="#fff" /></Tap>
        </View>
      </View>

      <View>
        <SectionTitle>ملاحظات الفريق</SectionTitle>
        <View style={s.inputRow}>
          <TextInput value={note} onChangeText={setNote} placeholder={ui('اكتب ملاحظة تظهر للفريق فقط')} placeholderTextColor={colors.faint} style={[s.input, { minHeight: 44 }]} multiline />
          <Tap onPress={() => note.trim() && addNote.mutate(note.trim(), { onSuccess: () => { setNote(''); ok(''); }, onError: (e) => Alert.alert('تعذر الحفظ', e instanceof Error ? e.message : '') })} style={s.addBtn}>
            <Icon name="checkmark" size={22} color="#fff" />
          </Tap>
        </View>
        <View style={{ gap: 8, marginTop: 10 }}>
          {(notes.data || []).map((n) => (
            <View key={n.id} style={s.note}>
              <T size={14} selectable>{n.content}</T>
              <T size={11.5} color={colors.muted}>{staffName(n.created_by)} · {dateShort(n.created_at)} {timeOnly(n.created_at)}</T>
            </View>
          ))}
          {!notes.isLoading && !notes.data?.length ? <T size={13} color={colors.faint}>لا توجد ملاحظات بعد</T> : null}
        </View>
      </View>

      <StaffPicker visible={picker} onClose={() => setPicker(false)} current={c.assignee_id} allowNone title="المسؤول عن المحادثة" onPick={(uid) => assign.mutate(uid, { onSuccess: () => ok('') })} />
      <Sheet visible={numbers} onClose={() => setNumbers(false)} title="الرد من رقم آخر">
        <T size={13} color={colors.muted} style={{ marginBottom: 8 }}>الرسائل الجاية للطالب هتتبعت من الرقم اللي هتختاره.</T>
        {conns.isLoading ? <Loading /> : null}
        {(conns.data || []).map((n) => (
          <Tap key={n.id} style={s.row} onPress={() => { setNumbers(false); switchConn.mutate(n, { onSuccess: () => ok(''), onError: (e) => Alert.alert('تعذر التبديل', e instanceof Error ? e.message : '') }); }}>
            <Icon name="logo-whatsapp" size={22} color={n.status === 'connected' ? colors.whatsapp : colors.faint} />
            <View style={{ flex: 1 }}>
              <T w="medium" size={15}>{n.label || n.name}</T>
              <T size={12} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' }}>{n.phone_number ? `+${digitsOnly(n.phone_number)}` : ''}{n.status !== 'connected' ? '  (مفصول)' : ''}</T>
            </View>
          </Tap>
        ))}
        {!conns.isLoading && !conns.data?.length ? <T size={13.5} color={colors.faint}>لا توجد أرقام أخرى متاحة لك.</T> : null}
      </Sheet>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 32, borderRadius: radius.pill, backgroundColor: colors.brandSoft },
  inputRow: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'flex-end' },
  input: { flex: 1, minHeight: 44, maxHeight: 120, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  note: { backgroundColor: colors.note, borderRadius: radius.md, padding: 12, gap: 4 },
});
