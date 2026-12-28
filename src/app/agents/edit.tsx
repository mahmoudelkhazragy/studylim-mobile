import { isRTL } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Button, Chip, Empty, Loading, T } from '@/components/ui';
import { agentErrorText, DuplicateAgentError, useAgent, useAgentMeta, useSaveAgent, type AgentFormValues } from '@/lib/agents';
import { useStaff } from '@/lib/crmQueries';
import { colors, fonts, radius } from '@/lib/theme';

const EMPTY: AgentFormValues = { name: '', company: '', contact_person: '', whatsapp: '', email: '', country: '', city: '', tier_id: '', owner_id: '', language: 'ar' };
const LANGS: [string, string][] = [['ar', 'عربي'], ['en', 'إنجليزي'], ['fa', 'فارسي'], ['tr', 'تركي'], ['fr', 'فرنساوي']];

function Field({ label, required, ...p }: TextInputProps & { label: string; required?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <T size={12.5} w="medium" color={colors.muted}>{label}{required ? ' *' : ''}</T>
      <TextInput placeholderTextColor={colors.faint} {...p} style={[s.input, p.style]} />
    </View>
  );
}

function Pick({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  if (!options.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <T size={12.5} w="medium" color={colors.muted}>{label}</T>
      <View style={s.wrap}>{options.map(([k, l]) => <Chip key={k} label={l} active={value === k} onPress={() => onChange(value === k ? '' : k)} />)}</View>
    </View>
  );
}

function Form({ initial, isNew }: { initial: AgentFormValues; isNew: boolean }) {
  const meta = useAgentMeta();
  const staff = useStaff();
  const save = useSaveAgent();
  const [v, setV] = useState<AgentFormValues>(initial);
  const set = (k: keyof AgentFormValues) => (x: string) => setV((o) => ({ ...o, [k]: x }));
  const valid = v.name.trim().length >= 2 && v.whatsapp.replace(/\D/g, '').length >= 8;
  const canAssign = meta.data?.scope === 'all';

  const submit = (force = false) => save.mutate({ values: v, force }, {
    onSuccess: (id) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (isNew) router.replace(`/agents/${id}`); else router.back();
    },
    onError: (e) => {
      if (e instanceof DuplicateAgentError) {
        Alert.alert('الوكيل موجود بالفعل', e.message, [
          { text: 'إلغاء', style: 'cancel' },
          { text: 'افتح ملفه', onPress: () => router.replace(`/agents/${e.agentId}`) },
          { text: 'احفظ برضه', style: 'destructive', onPress: () => submit(true) },
        ]);
      } else Alert.alert('تعذر الحفظ', agentErrorText(e));
    },
  });

  return (
    <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled" bottomOffset={24}>
      <Field label="اسم الوكيل / الوكالة" required value={v.name} onChangeText={set('name')} placeholder="مثال: Global Education" />
      <Field label="الشركة" value={v.company} onChangeText={set('company')} placeholder="الاسم الرسمي للشركة" />
      <Field label="الشخص المسؤول" value={v.contact_person} onChangeText={set('contact_person')} placeholder="اسم صاحب الوكالة أو المسؤول" />
      <Field label="رقم الواتساب بكود الدولة" required value={v.whatsapp} onChangeText={set('whatsapp')} placeholder="+90 5xx xxx xx xx" keyboardType="phone-pad" style={{ writingDirection: 'ltr' }} />
      <Field label="البريد الإلكتروني" value={v.email} onChangeText={set('email')} placeholder="agency@email.com" keyboardType="email-address" autoCapitalize="none" />
      <Field label="الدولة" value={v.country} onChangeText={set('country')} placeholder="مثال: Iran" />
      {meta.data?.countries?.length ? (
        <View style={s.wrap}>{meta.data.countries.slice(0, 10).map((c) => <Chip key={c} label={c} active={v.country === c} onPress={() => set('country')(c)} />)}</View>
      ) : null}
      <Field label="المدينة" value={v.city} onChangeText={set('city')} placeholder="مثال: Tehran" />
      <Pick label="لغة التواصل" options={LANGS} value={v.language} onChange={(x) => set('language')(x || 'ar')} />
      <Pick label="التصنيف" options={(meta.data?.tiers || []).map((t) => [t.id, t.name] as [string, string])} value={v.tier_id} onChange={set('tier_id')} />
      {canAssign ? (
        <Pick label="المسؤول عن الوكيل" options={(staff.data || []).map((p) => [p.id, p.name] as [string, string])} value={v.owner_id} onChange={set('owner_id')} />
      ) : null}
      <Button title={isNew ? 'إضافة الوكيل' : 'حفظ التعديلات'} icon="checkmark" onPress={() => submit(false)} loading={save.isPending} disabled={!valid} style={{ marginTop: 6 }} />
    </KeyboardAwareScrollView>
  );
}

export default function EditAgent() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const q = useAgent(id || '');
  if (!id) return <><Stack.Screen options={{ title: ui('وكيل جديد') }} /><Form initial={EMPTY} isNew /></>;
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty icon="alert-circle-outline" title="تعذر تحميل الوكيل" />;
  if (!q.data.can_edit) return <Empty icon="lock-closed-outline" title="معندكش صلاحية تعدّل الوكيل" />;
  const a = q.data.agent;
  return (
    <>
      <Stack.Screen options={{ title: ui('تعديل الوكيل') }} />
      <Form isNew={false} initial={{
        id: a.id, name: a.name || '', company: a.company || '', contact_person: a.contact_person || '', whatsapp: a.whatsapp ? `+${a.whatsapp}` : '',
        email: a.email || '', country: a.country || '', city: a.city || '', tier_id: a.tier_id || '', owner_id: a.owner_id || '', language: a.language || 'ar',
      }} />
    </>
  );
}

const s = StyleSheet.create({
  input: { minHeight: 46, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
