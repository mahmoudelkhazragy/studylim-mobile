import { isRTL } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';
import { useCreateTask, useStaffName } from '@/lib/crmQueries';
import { colors, fonts, radius } from '@/lib/theme';
import { StaffPicker } from './Sheet';
import { Button, Chip, Icon, T, Tap } from './ui';

// Istanbul is UTC+3 all year; build due times in office time.
function at(daysAhead: number, hour: number) {
  const now = new Date();
  const ist = new Date(now.getTime() + 3 * 3600_000);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + daysAhead, hour - 3, 0, 0));
  return d;
}
const PRESETS: { key: string; label: string; make: () => Date | null }[] = [
  { key: '1h', label: 'بعد ساعة', make: () => new Date(Date.now() + 3600_000) },
  { key: '3h', label: 'بعد ٣ ساعات', make: () => new Date(Date.now() + 3 * 3600_000) },
  { key: 'eod', label: 'آخر اليوم', make: () => at(0, 18) },
  { key: 'tmr', label: 'بكرة ١١ ص', make: () => at(1, 11) },
  { key: '3d', label: 'بعد ٣ أيام', make: () => at(3, 11) },
  { key: 'week', label: 'بعد أسبوع', make: () => at(7, 11) },
  { key: 'none', label: 'بدون موعد', make: () => null },
];
const QUICK = ['متابعة الطالب', 'اتصال للمتابعة', 'طلب المستندات', 'تقديم الطلب للجامعة', 'متابعة الدفع', 'إرسال القبول'];
const PRIORITIES: [string, string][] = [['high', 'عالية'], ['medium', 'متوسطة'], ['low', 'منخفضة']];

export function TaskForm({ leadId, onDone }: { leadId?: string | null; onDone: () => void }) {
  const create = useCreateTask();
  const staffName = useStaffName();
  const [title, setTitle] = useState('');
  const [preset, setPreset] = useState('tmr');
  const [priority, setPriority] = useState('medium');
  const [assignee, setAssignee] = useState<string | null>(null);
  const [desc, setDesc] = useState('');
  const [picker, setPicker] = useState(false);

  const save = () => {
    const due = PRESETS.find((p) => p.key === preset)?.make() ?? null;
    create.mutate({ title: title.trim(), due, leadId, priority, description: desc.trim() || undefined, assignee }, {
      onSuccess: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); onDone(); },
      onError: (e) => Alert.alert('تعذر إضافة المهمة', e instanceof Error ? e.message : ''),
    });
  };

  return (
    <View style={{ gap: 12, paddingBottom: 6 }}>
      <TextInput value={title} onChangeText={setTitle} placeholder={ui('عنوان المهمة')} placeholderTextColor={colors.faint} style={s.input} />
      <View style={s.wrap}>{QUICK.map((q) => <Chip key={q} label={q} active={title === q} onPress={() => setTitle(q)} />)}</View>
      <T size={12.5} w="medium" color={colors.muted}>الموعد</T>
      <View style={s.wrap}>{PRESETS.map((p) => <Chip key={p.key} label={p.label} active={preset === p.key} onPress={() => setPreset(p.key)} />)}</View>
      <T size={12.5} w="medium" color={colors.muted}>الأولوية</T>
      <View style={s.wrap}>{PRIORITIES.map(([k, l]) => <Chip key={k} label={l} active={priority === k} onPress={() => setPriority(k)} />)}</View>
      <TextInput value={desc} onChangeText={setDesc} placeholder={ui('تفاصيل (اختياري)')} placeholderTextColor={colors.faint} style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]} multiline />
      <Tap onPress={() => setPicker(true)} style={s.assignee}>
        <Icon name="person-outline" size={19} color={colors.muted} />
        <T style={{ flex: 1 }}>{assignee ? `لـ ${staffName(assignee)}` : 'لي أنا'}</T>
        <T w="semibold" size={13} color={colors.brand}>تغيير</T>
      </Tap>
      <Button title="إضافة المهمة" icon="add" disabled={title.trim().length < 2} loading={create.isPending} onPress={save} />
      <StaffPicker visible={picker} onClose={() => setPicker(false)} current={assignee} title="المهمة لمين؟" onPick={setAssignee} />
    </View>
  );
}

const s = StyleSheet.create({
  input: { minHeight: 46, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  assignee: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: radius.md, padding: 12 },
});
