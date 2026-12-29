import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Field, ProgramPicker } from '@/components/AgentBits';
import { BestPrograms } from '@/components/BestPrograms';
import { Button, Card, Chip, Icon, SectionTitle, T, Tap } from '@/components/ui';
import { DOC_TYPES, gradePercent, useAgentHome, useCreateStudent, type NewStudent, type PickedDoc, type ProgramHit } from '@/lib/agentPortal';
import { mergePapers, readPaper, type PaperData, type PaperWarning } from '@/lib/papers';
import { colors, radius } from '@/lib/theme';
import { t } from '@/lib/i18n';

const EMPTY: NewStudent = {
  name: '', email: '', phone: '', nationality: '', passport_number: '', date_of_birth: '', father_name: '', mother_name: '',
  gender: '', high_school_gpa: '', student_type: 'new', transfer_from_university: '', notes: '',
};
const REQUIRED: [keyof NewStudent, string][] = [
  ['name', t('الاسم')], ['email', t('الإيميل')], ['phone', t('التليفون')], ['nationality', t('الجنسية')], ['passport_number', t('رقم الجواز')],
  ['date_of_birth', t('تاريخ الميلاد')], ['father_name', t('اسم الأب')], ['mother_name', t('اسم الأم')],
];

const WARN: Record<PaperWarning, string> = {
  names_differ: t('الاسم في الشهادة مختلف عن الجواز. راجعهم قبل التقديم.'),
  passport_expired: t('الجواز منتهي. الطالب محتاج يجدده.'),
  passport_expires_soon: t('الجواز هينتهي خلال أقل من سنة. الأفضل يتجدد قبل السفر.'),
};

export default function NewAgentStudent() {
  const home = useAgentHome();
  const agentId = home.data?.agent.id;
  const create = useCreateStudent();
  const [f, setF] = useState<NewStudent>(EMPTY);
  const [filled, setFilled] = useState<string[]>([]);
  const [reading, setReading] = useState<{ done: number; all: number } | null>(null);
  const [papers, setPapers] = useState<PaperData[]>([]);
  const [warnings, setWarnings] = useState<PaperWarning[]>([]);
  const [best, setBest] = useState(false);
  const [docs, setDocs] = useState<PickedDoc[]>([]);
  const [programs, setPrograms] = useState<ProgramHit[]>([]);
  const [picker, setPicker] = useState(false);
  const set = (k: keyof NewStudent) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const scan = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { Alert.alert(t('الكاميرا'), t('اسمح للتطبيق باستخدام الكاميرا من الإعدادات.')); return; }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, base64: true, ...(camera ? {} : { allowsMultipleSelection: true, selectionLimit: 6 }) };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const shots = (r.canceled ? [] : r.assets).filter((a) => a.base64);
    if (!shots.length) return;
    setReading({ done: 0, all: shots.length });
    const read: PaperData[] = [];
    let unread = 0;
    await Promise.all(shots.map(async (a, i) => {
      const mime = a.mimeType || 'image/jpeg';
      const p: PaperData = await readPaper(a.base64!, mime).catch(() => ({ kind: 'other' as const }));
      if (p.kind === 'other') unread++; else read.push(p);
      const type = p.kind;
      const doc = { type, uri: a.uri, name: a.fileName || `${type}-${Date.now()}-${i}.jpg`, mime };
      setDocs((d) => [...d.filter((x) => type !== 'passport' || x.type !== type), doc]);
      setReading((x) => (x ? { ...x, done: x.done + 1 } : x));
    }));
    const all = [...papers.filter((x) => !read.some((n) => n.kind === x.kind && x.kind === 'passport')), ...read];
    const m = mergePapers(all);
    setPapers(all);
    setWarnings(m.warnings);
    setF((x) => ({ ...x, ...m.form }));
    setFilled(Object.keys(m.form));
    setReading(null);
    if (read.length) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    if (unread) Alert.alert(t('فيه ورق ما اتقراش'), t('{0} من الصور مش واضحة. اتحفظت في «ورق تاني». املا بياناتها بإيدك، أو صوّرها تاني في نور كويس.', unread));
  };

  const addDoc = async (type: string) => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    if ((a.size || 0) > 20 * 1024 * 1024) { Alert.alert(t('الملف كبير'), t('الحد الأقصى ٢٠ ميجا.')); return; }
    setDocs((d) => [...d.filter((x) => x.type !== type), { type, uri: a.uri, name: a.name, mime: a.mimeType || 'application/octet-stream' }]);
  };

  const submit = () => {
    const missing = REQUIRED.filter(([k]) => !String(f[k]).trim()).map(([, l]) => l);
    if (missing.length) { Alert.alert(t('بيانات ناقصة'), missing.join('، ')); return; }
    if (f.date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(f.date_of_birth.trim())) { Alert.alert(t('تاريخ الميلاد'), t('اكتبه كده: 2007-05-21')); return; }
    if (!agentId) { Alert.alert(t('حساب الوكالة'), t('استنى ثانية لحد ما بيانات الوكالة تحمل.')); return; }
    create.mutate({ agentId, form: f, docs, programs }, {
      onSuccess: (r) => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        const parts = [r.appError ? r.appError : r.created ? t('اتعمل {0} طلب، وفريق القبول هيبدأ عليهم.', r.created) : t('اتسجل الطالب. تقدر تضيف له برامج من ملفه.')];
        if (r.failedDocs.length) parts.push(t('ملفات ما اترفعتش: {0} — ارفعها تاني من ملف الطالب.', r.failedDocs.join('، ')));
        Alert.alert(r.appError ? t('الطلبات ما اتعملتش') : t('تم ✅'), parts.join('\n'));
        router.replace(`/agent-student/${r.studentId}`);
      },
      onError: (e) => Alert.alert(t('ما اتسجلش'), e instanceof Error ? e.message : t('حاول تاني')),
    });
  };

  const mark = (k: string) => (filled.includes(k) ? t('✓ من الورق') : undefined);

  return (
    <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" bottomOffset={20}>
      <Card style={s.scan}>
        <Icon name="scan-outline" size={34} color={colors.brand} />
        <View style={{ flex: 1, gap: 2 }}>
          <T w="semibold">{t('صوّر ورق الطالب كله')}</T>
          <T size={12.5} color={colors.muted}>{reading ? t('بنقرا {0} من {1}…', Math.min(reading.done + 1, reading.all), reading.all) : t('الجواز والشهادة وكشف الدرجات: البيانات والمعدل هيتملوا لوحدهم.')}</T>
        </View>
        {reading ? <ActivityIndicator color={colors.brand} /> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title={t('الكاميرا')} icon="camera-outline" onPress={() => scan(true)} disabled={!!reading} style={{ flex: 1 }} />
        <Button title={t('من الصور')} icon="image-outline" variant="soft" onPress={() => scan(false)} disabled={!!reading} style={{ flex: 1 }} />
      </View>

      {warnings.map((x) => (
        <View key={x} style={s.warn}><Icon name="alert-circle-outline" size={20} color={colors.warning} /><T size={13.5} style={{ flex: 1 }}>{WARN[x]}</T></View>
      ))}

      <SectionTitle>{t('بيانات الطالب')}</SectionTitle>
      <Field label={t('الاسم كامل (زي الجواز)')} required value={f.name} onChangeText={set('name')} hint={mark('name')} autoCapitalize="characters" />
      <Field label={t('رقم الجواز')} required value={f.passport_number} onChangeText={set('passport_number')} hint={mark('passport_number')} autoCapitalize="characters" />
      <Field label={t('الجنسية')} required value={f.nationality} onChangeText={set('nationality')} hint={mark('nationality')} />
      <Field label={t('تاريخ الميلاد')} required value={f.date_of_birth} onChangeText={set('date_of_birth')} placeholder="2007-05-21" keyboardType="numbers-and-punctuation" hint={mark('date_of_birth')} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={t('ذكر')} active={f.gender === 'male'} onPress={() => set('gender')(f.gender === 'male' ? '' : 'male')} />
        <Chip label={t('أنثى')} active={f.gender === 'female'} onPress={() => set('gender')(f.gender === 'female' ? '' : 'female')} />
      </View>
      <Field label={t('اسم الأب')} required value={f.father_name} onChangeText={set('father_name')} hint={mark('father_name')} />
      <Field label={t('اسم الأم')} required value={f.mother_name} onChangeText={set('mother_name')} hint={mark('mother_name')} />
      <Field label={t('تليفون الطالب (واتساب)')} required value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+20…" />
      <Field label={t('إيميل الطالب')} required value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      <Field label={t('المعدل / النسبة')} value={f.high_school_gpa} onChangeText={set('high_school_gpa')} placeholder={t('مثلا 85%')} hint={mark('high_school_gpa')} />
      {(() => { const g = gradePercent(f.high_school_gpa); return g !== null && g < 60 && f.student_type === 'new' ? (
        <T size={12.5} color={colors.warning}>{t('المعدل أقل من 60%: ينفع بكالوريوس في تركيا، لكن مش في قبرص. التخصصات الطبية محتاجة معدل أعلى.')}</T>
      ) : null; })()}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={t('طالب جديد')} active={f.student_type === 'new'} onPress={() => set('student_type')('new')} />
        <Chip label={t('تحويل من جامعة')} active={f.student_type === 'transfer'} onPress={() => set('student_type')('transfer')} />
      </View>
      {f.student_type === 'transfer' ? <Field label={t('الجامعة الحالية')} value={f.transfer_from_university} onChangeText={set('transfer_from_university')} /> : null}

      <SectionTitle>{t('البرامج')}</SectionTitle>
      {programs.map((p) => (
        <View key={p.id} style={s.item}>
          <Icon name="school-outline" size={20} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <T w="medium" size={14} numberOfLines={1}>{p.name_en || p.name}</T>
            <T size={12} color={colors.muted} numberOfLines={1}>{[p.university, p.degree].filter(Boolean).join(' · ')}</T>
          </View>
          <Tap hitSlop={8} onPress={() => setPrograms((x) => x.filter((y) => y.id !== p.id))}><Icon name="close-circle" size={20} color={colors.faint} /></Tap>
        </View>
      ))}
      <Button title={t('الطالب ده ينفع فين؟')} icon="sparkles-outline" onPress={() => setBest(true)} />
      <Button title={programs.length ? t('تعديل البرامج') : t('اختار برامج للتقديم')} icon="add-circle-outline" variant="soft" onPress={() => setPicker(true)} />

      <SectionTitle>{t('المستندات')}</SectionTitle>
      <View>
        {DOC_TYPES.map((d) => {
          const mine = docs.filter((x) => x.type === d.value), has = mine[0];
          return (
            <Tap key={d.value} style={s.item} onPress={() => addDoc(d.value)}>
              <Icon name={has ? 'checkmark-circle' : 'document-attach-outline'} size={20} color={has ? colors.success : colors.brand} />
              <View style={{ flex: 1 }}>
                <T size={14}>{d.label}</T>
                {has ? <T size={11.5} color={colors.muted} numberOfLines={1}>{mine.length > 1 ? t('{0} ملفات', mine.length) : has.name}</T> : null}
              </View>
              <T size={12.5} color={colors.brand}>{has ? t('تغيير') : t('إرفاق')}</T>
            </Tap>
          );
        })}
      </View>
      <Field label={t('ملاحظات لفريق القبول')} value={f.notes} onChangeText={set('notes')} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 10 }} />

      <Button title={programs.length ? t('تسجيل وإرسال {0} طلب', programs.length) : t('تسجيل الطالب')} icon="paper-plane-outline" onPress={submit} loading={create.isPending} />

      <BestPrograms visible={best} onClose={() => setBest(false)} onDone={setPrograms} initial={programs} grade={f.high_school_gpa} />
      <ProgramPicker key={programs.map((p) => p.id).join()} visible={picker} onClose={() => setPicker(false)} onDone={setPrograms} initial={programs} />
    </KeyboardAwareScrollView>
  );
}

const s = StyleSheet.create({
  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.warningSoft },
  scan: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.brandSoft },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, marginBottom: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
