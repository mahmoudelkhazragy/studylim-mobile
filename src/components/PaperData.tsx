import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Icon, SectionTitle, T, Tap } from './ui';
import { colors } from '@/lib/theme';

/** What the system read on the papers a student sent on WhatsApp (leads.custom_fields.papers). */
export type Papers = Record<string, string | string[] | null | undefined>;
const ROWS: [string, string][] = [
  ['full_name', 'الاسم'], ['name_ar', 'الاسم بالعربي'], ['given_names', 'الاسم الأول'], ['surname', 'اللقب'], ['passport_number', 'رقم الجواز'], ['national_id', 'الرقم الوطني'], ['nationality', 'الجنسية'], ['date_of_birth', 'تاريخ الميلاد'], ['place_of_birth', 'مكان الميلاد'],
  ['father_name', 'اسم الأب'], ['mother_name', 'اسم الأم'], ['issue_date', 'إصدار الجواز'], ['expiry_date', 'انتهاء الجواز'], ['gpa', 'المعدل'], ['graduation_year', 'سنة التخرج'], ['country', 'بلد الشهادة'], ['school', 'المدرسة أو الجامعة'], ['field', 'الفرع'],
];
export const paperRows = (p: Papers | null | undefined) => ROWS.map(([k, label]) => ({ label, value: typeof p?.[k] === 'string' ? (p[k] as string).trim() : '' })).filter((x) => x.value);

/** Whoever registers the student types these into the university's page: a tap copies one line. */
export function PaperData({ papers }: { papers?: Papers | null }) {
  const [copied, setCopied] = useState<string | null>(null);
  const rows = paperRows(papers);
  if (!rows.length) return null;
  const flags = Array.isArray(papers?.flags) ? papers.flags : [];
  const copy = (key: string, text: string) => { Clipboard.setStringAsync(text).catch(() => undefined); Haptics.selectionAsync().catch(() => undefined); setCopied(key); setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500); };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <SectionTitle style={{ flex: 1 }}>بيانات من ورق الطالب</SectionTitle>
        <Tap hitSlop={8} onPress={() => copy('*', rows.map((r) => `${r.label}: ${r.value}`).join('\n'))}><T w="semibold" size={13} color={colors.brand}>{copied === '*' ? 'اتنسخ ✓' : 'نسخ الكل'}</T></Tap>
      </View>
      <Card style={{ paddingVertical: 4 }}>
        {flags.map((f) => <View key={f} style={[s.row, { gap: 8 }]}><Icon name="warning-outline" size={18} color={colors.danger} /><T size={13.5} w="medium" color={colors.danger} style={{ flex: 1 }}>{f}</T></View>)}
        {rows.map((r) => (
          <Tap key={r.label} style={s.row} onPress={() => copy(r.label, r.value)} accessibilityLabel={`نسخ ${r.label}`}>
            <T size={12.5} color={colors.muted} style={{ width: 104 }}>{r.label}</T>
            <T size={15} w="medium" style={{ flex: 1 }}>{r.value}</T>
            <Icon name={copied === r.label ? 'checkmark' : 'copy-outline'} size={17} color={copied === r.label ? colors.success : colors.faint} />
          </Tap>
        ))}
        <T size={12} color={colors.faint} style={{ paddingVertical: 8 }}>اتقرت تلقائيًا من الصور. راجعها على الأصل قبل التسجيل.</T>
      </Card>
    </View>
  );
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border } });
