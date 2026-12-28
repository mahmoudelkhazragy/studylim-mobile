import { isRTL } from '@/lib/i18n';
import { useState } from 'react';
import { StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import { DEGREES } from '@/lib/catalog';
import { colors, fonts, radius } from '@/lib/theme';
import { Button, Chip, T } from './ui';

export interface LeadFormValues {
  name: string; phone: string; email: string; nationality: string; country_interest: string; degree_interest: string;
  major_interest: string; language_interest: string; notes: string; priority: string; source: string; assignToMe?: boolean;
}

export const EMPTY_LEAD: LeadFormValues = {
  name: '', phone: '', email: '', nationality: '', country_interest: '', degree_interest: '', major_interest: '', language_interest: '',
  notes: '', priority: 'medium', source: 'whatsapp', assignToMe: true,
};

const COUNTRIES = ['تركيا', 'شمال قبرص', 'ماليزيا'];
const LANGS = ['تركي', 'إنجليزي', 'عربي'];
const SOURCES: [string, string][] = [['whatsapp', 'واتساب'], ['phone', 'اتصال'], ['referral', 'إحالة'], ['facebook', 'فيسبوك'], ['instagram', 'إنستغرام'], ['tiktok', 'تيك توك'], ['walk_in', 'زيارة المكتب'], ['manual', 'أخرى']];
const PRIORITIES: [string, string][] = [['high', 'عالية'], ['medium', 'متوسطة'], ['low', 'منخفضة']];

function Field({ label, required, ...p }: TextInputProps & { label: string; required?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <T size={12.5} w="medium" color={colors.muted}>{label}{required ? ' *' : ''}</T>
      <TextInput placeholderTextColor={colors.faint} {...p} style={[s.input, p.multiline && { minHeight: 80, textAlignVertical: 'top' }]} />
    </View>
  );
}

function Pick({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <T size={12.5} w="medium" color={colors.muted}>{label}</T>
      <View style={s.wrap}>{options.map(([k, l]) => <Chip key={k} label={l} active={value === k} onPress={() => onChange(value === k ? '' : k)} />)}</View>
    </View>
  );
}

export function LeadForm({ initial, onSubmit, submitLabel, loading, isNew }: { initial: LeadFormValues; onSubmit: (v: LeadFormValues) => void; submitLabel: string; loading?: boolean; isNew?: boolean }) {
  const [v, setV] = useState<LeadFormValues>(initial);
  const set = (k: keyof LeadFormValues) => (x: string) => setV((o) => ({ ...o, [k]: x }));
  const valid = v.name.trim().length >= 2 && (!isNew || v.phone.replace(/\D/g, '').length >= 7);
  const pairs = (a: string[]) => a.map((x) => [x, x] as [string, string]);

  return (
    <View style={{ gap: 14, paddingBottom: 8 }}>
      <Field label="الاسم" required value={v.name} onChangeText={set('name')} placeholder="اسم الطالب" />
      <Field label="رقم الهاتف / واتساب" required={isNew} value={v.phone} onChangeText={set('phone')} placeholder="+90 5xx xxx xx xx" keyboardType="phone-pad" style={{ writingDirection: 'ltr' }} />
      <Field label="البريد الإلكتروني" value={v.email} onChangeText={set('email')} placeholder="name@email.com" keyboardType="email-address" autoCapitalize="none" />
      <Field label="الجنسية" value={v.nationality} onChangeText={set('nationality')} placeholder="مثال: مصر" />
      <Pick label="الدولة المهتم بها" options={pairs(COUNTRIES)} value={v.country_interest} onChange={set('country_interest')} />
      <Pick label="الدرجة" options={pairs(DEGREES)} value={v.degree_interest} onChange={set('degree_interest')} />
      <Field label="التخصص المطلوب" value={v.major_interest} onChangeText={set('major_interest')} placeholder="مثال: طب أسنان" />
      <Pick label="لغة الدراسة" options={pairs(LANGS)} value={v.language_interest} onChange={set('language_interest')} />
      <Pick label="الأولوية" options={PRIORITIES} value={v.priority} onChange={(x) => setV((o) => ({ ...o, priority: x || 'medium' }))} />
      {isNew ? <Pick label="المصدر" options={SOURCES} value={v.source} onChange={set('source')} /> : null}
      <Field label="ملاحظات" value={v.notes} onChangeText={set('notes')} placeholder="أي تفاصيل مهمة" multiline />
      {isNew ? (
        <View style={s.toggle}>
          <T w="medium" style={{ flex: 1 }}>أنا المسؤول عن العميل</T>
          <Switch value={!!v.assignToMe} onValueChange={(x) => setV((o) => ({ ...o, assignToMe: x }))} trackColor={{ true: colors.brand, false: colors.border }} thumbColor="#fff" />
        </View>
      ) : null}
      <Button title={submitLabel} icon="checkmark" disabled={!valid} loading={loading} onPress={() => onSubmit({ ...v, name: v.name.trim(), phone: v.phone.trim(), email: v.email.trim() })} />
    </View>
  );
}

const s = StyleSheet.create({
  input: { minHeight: 46, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  toggle: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 6 },
});
