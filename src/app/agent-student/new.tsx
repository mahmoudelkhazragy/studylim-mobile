import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Field, ProgramPicker } from '@/components/AgentBits';
import { Button, Card, Chip, Icon, SectionTitle, T, Tap } from '@/components/ui';
import { DOC_TYPES, readPassport, useAgentHome, useCreateStudent, type NewStudent, type PickedDoc, type ProgramHit } from '@/lib/agentPortal';
import { colors, radius } from '@/lib/theme';

const EMPTY: NewStudent = {
  name: '', email: '', phone: '', nationality: '', passport_number: '', date_of_birth: '', father_name: '', mother_name: '',
  gender: '', high_school_gpa: '', student_type: 'new', transfer_from_university: '', notes: '',
};
const REQUIRED: [keyof NewStudent, string][] = [
  ['name', 'الاسم'], ['email', 'الإيميل'], ['phone', 'التليفون'], ['nationality', 'الجنسية'], ['passport_number', 'رقم الجواز'],
  ['date_of_birth', 'تاريخ الميلاد'], ['father_name', 'اسم الأب'], ['mother_name', 'اسم الأم'],
];

export default function NewAgentStudent() {
  const home = useAgentHome();
  const agentId = home.data?.agent.id;
  const create = useCreateStudent();
  const [f, setF] = useState<NewStudent>(EMPTY);
  const [filled, setFilled] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [docs, setDocs] = useState<PickedDoc[]>([]);
  const [programs, setPrograms] = useState<ProgramHit[]>([]);
  const [picker, setPicker] = useState(false);
  const set = (k: keyof NewStudent) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const scan = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { Alert.alert('الكاميرا', 'اسمح للتطبيق باستخدام الكاميرا من الإعدادات.'); return; }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, base64: true };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.canceled ? null : r.assets[0];
    if (!a?.base64) return;
    setDocs((d) => [...d.filter((x) => x.type !== 'passport'), { type: 'passport', uri: a.uri, name: a.fileName || `passport-${Date.now()}.jpg`, mime: a.mimeType || 'image/jpeg' }]);
    setReading(true);
    try {
      const p = await readPassport(a.base64, a.mimeType || 'image/jpeg');
      const next: Partial<NewStudent> = {};
      if (p.full_name) next.name = p.full_name;
      if (p.nationality) next.nationality = p.nationality;
      if (p.passport_number) next.passport_number = p.passport_number;
      if (p.date_of_birth) next.date_of_birth = p.date_of_birth;
      if (p.gender) next.gender = p.gender;
      if (p.father_name) next.father_name = p.father_name;
      if (p.mother_name) next.mother_name = p.mother_name;
      setF((x) => ({ ...x, ...next }));
      setFilled(Object.keys(next));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (!Object.keys(next).length) Alert.alert('ما قدرناش نقرا الجواز', 'صوّر صفحة البيانات كاملة في نور كويس، أو املا البيانات بإيدك.');
    } catch (e) {
      Alert.alert('قراءة الجواز', e instanceof Error ? e.message : '');
    } finally { setReading(false); }
  };

  const addDoc = async (type: string) => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    if ((a.size || 0) > 20 * 1024 * 1024) { Alert.alert('الملف كبير', 'الحد الأقصى ٢٠ ميجا.'); return; }
    setDocs((d) => [...d.filter((x) => x.type !== type), { type, uri: a.uri, name: a.name, mime: a.mimeType || 'application/octet-stream' }]);
  };

  const submit = () => {
    const missing = REQUIRED.filter(([k]) => !String(f[k]).trim()).map(([, l]) => l);
    if (missing.length) { Alert.alert('بيانات ناقصة', missing.join('، ')); return; }
    if (f.date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(f.date_of_birth.trim())) { Alert.alert('تاريخ الميلاد', 'اكتبه كده: 2007-05-21'); return; }
    if (!agentId) { Alert.alert('حساب الوكالة', 'استنى ثانية لحد ما بيانات الوكالة تحمل.'); return; }
    create.mutate({ agentId, form: f, docs, programs }, {
      onSuccess: (r) => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        const parts = [r.created ? `اتعمل ${r.created} طلب، وفريق القبول هيبدأ عليهم.` : 'اتسجل الطالب. تقدر تضيف له برامج من ملفه.'];
        if (r.failedDocs.length) parts.push(`ملفات ما اترفعتش: ${r.failedDocs.join('، ')} — ارفعها تاني من ملف الطالب.`);
        Alert.alert('تم ✅', parts.join('\n'));
        router.replace(`/agent-student/${r.studentId}`);
      },
      onError: (e) => Alert.alert('ما اتسجلش', e instanceof Error ? e.message : 'حاول تاني'),
    });
  };

  const mark = (k: string) => (filled.includes(k) ? '✓ من الجواز' : undefined);

  return (
    <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" bottomOffset={20}>
      <Card style={s.scan}>
        <Icon name="scan-outline" size={34} color={colors.brand} />
        <View style={{ flex: 1, gap: 2 }}>
          <T w="semibold">صوّر جواز الطالب</T>
          <T size={12.5} color={colors.muted}>البيانات هتتملا لوحدها، وراجعها قبل الإرسال.</T>
        </View>
        {reading ? <ActivityIndicator color={colors.brand} /> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="الكاميرا" icon="camera-outline" onPress={() => scan(true)} disabled={reading} style={{ flex: 1 }} />
        <Button title="من الصور" icon="image-outline" variant="soft" onPress={() => scan(false)} disabled={reading} style={{ flex: 1 }} />
      </View>

      <SectionTitle>بيانات الطالب</SectionTitle>
      <Field label="الاسم كامل (زي الجواز)" required value={f.name} onChangeText={set('name')} hint={mark('name')} autoCapitalize="characters" />
      <Field label="رقم الجواز" required value={f.passport_number} onChangeText={set('passport_number')} hint={mark('passport_number')} autoCapitalize="characters" />
      <Field label="الجنسية" required value={f.nationality} onChangeText={set('nationality')} hint={mark('nationality')} />
      <Field label="تاريخ الميلاد" required value={f.date_of_birth} onChangeText={set('date_of_birth')} placeholder="2007-05-21" keyboardType="numbers-and-punctuation" hint={mark('date_of_birth')} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="ذكر" active={f.gender === 'male'} onPress={() => set('gender')(f.gender === 'male' ? '' : 'male')} />
        <Chip label="أنثى" active={f.gender === 'female'} onPress={() => set('gender')(f.gender === 'female' ? '' : 'female')} />
      </View>
      <Field label="اسم الأب" required value={f.father_name} onChangeText={set('father_name')} hint={mark('father_name')} />
      <Field label="اسم الأم" required value={f.mother_name} onChangeText={set('mother_name')} hint={mark('mother_name')} />
      <Field label="تليفون الطالب (واتساب)" required value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+20…" />
      <Field label="إيميل الطالب" required value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      <Field label="المعدل / النسبة" value={f.high_school_gpa} onChangeText={set('high_school_gpa')} placeholder="مثلا 85%" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="طالب جديد" active={f.student_type === 'new'} onPress={() => set('student_type')('new')} />
        <Chip label="تحويل من جامعة" active={f.student_type === 'transfer'} onPress={() => set('student_type')('transfer')} />
      </View>
      {f.student_type === 'transfer' ? <Field label="الجامعة الحالية" value={f.transfer_from_university} onChangeText={set('transfer_from_university')} /> : null}

      <SectionTitle>البرامج</SectionTitle>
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
      <Button title={programs.length ? 'تعديل البرامج' : 'اختار برامج للتقديم'} icon="add-circle-outline" variant="soft" onPress={() => setPicker(true)} />

      <SectionTitle>المستندات</SectionTitle>
      <View>
        {DOC_TYPES.map((d) => {
          const has = docs.find((x) => x.type === d.value);
          return (
            <Tap key={d.value} style={s.item} onPress={() => addDoc(d.value)}>
              <Icon name={has ? 'checkmark-circle' : 'document-attach-outline'} size={20} color={has ? colors.success : colors.brand} />
              <View style={{ flex: 1 }}>
                <T size={14}>{d.label}</T>
                {has ? <T size={11.5} color={colors.muted} numberOfLines={1}>{has.name}</T> : null}
              </View>
              <T size={12.5} color={colors.brand}>{has ? 'تغيير' : 'إرفاق'}</T>
            </Tap>
          );
        })}
      </View>
      <Field label="ملاحظات لفريق القبول" value={f.notes} onChangeText={set('notes')} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 10 }} />

      <Button title={programs.length ? `تسجيل وإرسال ${programs.length} طلب` : 'تسجيل الطالب'} icon="paper-plane-outline" onPress={submit} loading={create.isPending} />

      <ProgramPicker visible={picker} onClose={() => setPicker(false)} onDone={setPrograms} initial={programs} />
    </KeyboardAwareScrollView>
  );
}

const s = StyleSheet.create({
  scan: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.brandSoft },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, marginBottom: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
