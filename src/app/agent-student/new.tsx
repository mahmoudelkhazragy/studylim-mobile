import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field, ProgramPicker } from '@/components/AgentBits';
import { BestPrograms } from '@/components/BestPrograms';
import { Button, Card, Chip, Icon, SectionTitle, T, Tap } from '@/components/ui';
import { DOC_TYPES, gradePercent, useAgentHome, useCreateStudent, type NewStudent, type PickedDoc, type ProgramHit } from '@/lib/agentPortal';
import { mergePapers, readPaper, type PaperData, type PaperWarning } from '@/lib/papers';
import { useAuth } from '@/lib/auth';
import { missingPapers } from '@/lib/agencyStep';
import { dropDraft, readDraft, saveDraft } from '@/lib/studentDraft';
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

const STEPS = [t('البيانات'), t('البرامج'), t('المراجعة')];

export default function NewAgentStudent() {
  const { userId } = useAuth();
  const insets = useSafeAreaInsets();
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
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
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [resumed, setResumed] = useState(false);
  // Nothing typed is lost: the draft is read once, then kept up to date until the student is registered.
  const [ready, setReady] = useState(false);
  const finished = useRef(false);
  useEffect(() => {
    if (!userId) return;
    readDraft(userId).then((d) => {
      if (!d) return;
      setF({ ...EMPTY, ...d.form }); setDocs(d.docs); setPrograms(d.programs); setStep(d.step); setResumed(true);
    }).catch(() => undefined).finally(() => setReady(true));
  }, [userId]);
  useEffect(() => {
    if (!ready || !userId || finished.current) return;
    const id = setTimeout(() => { if (!finished.current) saveDraft(userId, { form: f, docs, programs, step }).catch(() => undefined); }, 600);
    return () => clearTimeout(id);
  }, [ready, userId, f, docs, programs, step]);
  const restart = () => Alert.alert(t('تبدأ من جديد؟'), t('البيانات اللي كتبتها هتتمسح.'), [
    { text: t('إلغاء'), style: 'cancel' },
    { text: t('ابدأ من جديد'), style: 'destructive', onPress: () => { setF(EMPTY); setDocs([]); setPrograms([]); setPapers([]); setWarnings([]); setFilled([]); setStep(0); setTried(false); setResumed(false); } },
  ]);
  const wrongDate = !!f.date_of_birth.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(f.date_of_birth.trim());
  const empty = REQUIRED.filter(([k]) => !String(f[k]).trim());
  const err = (k: keyof NewStudent) => (tried && !String(f[k]).trim() ? t('مطلوب') : k === 'date_of_birth' && tried && wrongDate ? t('اكتبه كده: 2007-05-21') : undefined);
  const go = (n: number) => {
    if (n > 0 && (empty.length || wrongDate)) { setTried(true); setStep(0); if (step === 0) Alert.alert(t('بيانات ناقصة'), empty.map(([, l]) => l).join('، ') || t('تاريخ الميلاد')); return; }
    setStep(n);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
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
    let unread = 0, stopped = 0;
    await Promise.all(shots.map(async (a, i) => {
      const mime = a.mimeType || 'image/jpeg';
      const p: PaperData = await readPaper(a.base64!, mime).catch(() => { stopped++; return { kind: 'other' as const }; });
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
    if (stopped === shots.length) Alert.alert(t('القراية التلقائية مش شغالة دلوقتي'), t('الصور اتحفظت. اكتب البيانات بإيدك وكمّل عادي.'));
    else if (unread) Alert.alert(t('فيه ورق ما اتقراش'), t('{0} من الصور مش واضحة. اتحفظت في «ورق تاني». املا بياناتها بإيدك، أو صوّرها تاني في نور كويس.', unread));
  };

  const addDoc = async (type: string) => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    if ((a.size || 0) > 20 * 1024 * 1024) { Alert.alert(t('الملف كبير'), t('الحد الأقصى ٢٠ ميجا.')); return; }
    setDocs((d) => [...d.filter((x) => x.type !== type), { type, uri: a.uri, name: a.name, mime: a.mimeType || 'application/octet-stream' }]);
  };

  const submit = () => {
    if (empty.length || wrongDate) { go(1); return; }
    if (!agentId) { Alert.alert(t('حساب الوكالة'), t('استنى ثانية لحد ما بيانات الوكالة تحمل.')); return; }
    create.mutate({ agentId, form: f, docs, programs }, {
      onSuccess: (r) => {
        finished.current = true;
        if (userId) dropDraft(userId).catch(() => undefined);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        const parts = [r.appError ? r.appError : r.created ? t('اتعمل {0} طلب، وفريق القبول هيبدأ عليهم.', r.created) : t('اتسجل الطالب. تقدر تضيف له برامج من ملفه.')];
        if (r.failedDocs.length) parts.push(t('ملفات ما اترفعتش: {0} — ارفعها تاني من ملف الطالب.', r.failedDocs.join('، ')));
        Alert.alert(r.appError ? t('الطلبات ما اتعملتش') : t('تم ✅'), parts.join('\n'));
        router.replace(`/agent-student/${r.studentId}`);
      },
      onError: (e) => Alert.alert(t('ما اتسجلش'), e instanceof Error ? e.message : t('حاول تاني')),
    });
  };

  const lacking = missingPapers(docs);
  const mark = (k: string) => (filled.includes(k) ? t('✓ من الورق') : undefined);

  return (
    <View style={{ flex: 1 }}>
      <View style={s.steps}>
        {STEPS.map((x, i) => (
          <Tap key={x} onPress={() => go(i)} style={s.stepItem} accessibilityState={{ selected: i === step }}>
            <View style={[s.bar, i <= step && { backgroundColor: colors.brand }]} />
            <T size={12.5} w={i === step ? 'bold' : 'regular'} color={i <= step ? colors.brand : colors.faint}>{`${i + 1}. ${x}`}</T>
          </Tap>
        ))}
      </View>
    <KeyboardAwareScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" bottomOffset={20}>
      {resumed ? (
        <View style={s.resume}>
          <Icon name="save-outline" size={20} color={colors.brand} />
          <T size={13.5} style={{ flex: 1 }}>{t('كمّلنا من مكان ما وقفت.')}</T>
          <Tap hitSlop={8} onPress={restart}><T size={13} w="semibold" color={colors.brand}>{t('ابدأ من جديد')}</T></Tap>
        </View>
      ) : null}
      {step === 0 ? <>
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
      <Field label={t('الاسم كامل (زي الجواز)')} required value={f.name} error={err('name')} onChangeText={set('name')} hint={mark('name')} autoCapitalize="characters" />
      <Field label={t('رقم الجواز')} required value={f.passport_number} error={err('passport_number')} onChangeText={set('passport_number')} hint={mark('passport_number')} autoCapitalize="characters" />
      <Field label={t('الجنسية')} required value={f.nationality} error={err('nationality')} onChangeText={set('nationality')} hint={mark('nationality')} />
      <Field label={t('تاريخ الميلاد')} required value={f.date_of_birth} error={err('date_of_birth')} onChangeText={set('date_of_birth')} placeholder="2007-05-21" keyboardType="numbers-and-punctuation" hint={mark('date_of_birth')} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={t('ذكر')} active={f.gender === 'male'} onPress={() => set('gender')(f.gender === 'male' ? '' : 'male')} />
        <Chip label={t('أنثى')} active={f.gender === 'female'} onPress={() => set('gender')(f.gender === 'female' ? '' : 'female')} />
      </View>
      <Field label={t('اسم الأب')} required value={f.father_name} error={err('father_name')} onChangeText={set('father_name')} hint={mark('father_name')} />
      <Field label={t('اسم الأم')} required value={f.mother_name} error={err('mother_name')} onChangeText={set('mother_name')} hint={mark('mother_name')} />
      <Field label={t('تليفون الطالب (واتساب)')} required value={f.phone} error={err('phone')} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+20…" />
      <Field label={t('إيميل الطالب')} required value={f.email} error={err('email')} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      <Field label={t('المعدل / النسبة')} value={f.high_school_gpa} onChangeText={set('high_school_gpa')} placeholder={t('مثلا 85%')} hint={mark('high_school_gpa')} />
      {(() => { const g = gradePercent(f.high_school_gpa); return g !== null && g < 60 && f.student_type === 'new' ? (
        <T size={12.5} color={colors.warning}>{t('المعدل أقل من 60%: ينفع بكالوريوس في تركيا، لكن مش في قبرص. التخصصات الطبية محتاجة معدل أعلى.')}</T>
      ) : null; })()}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={t('طالب جديد')} active={f.student_type === 'new'} onPress={() => set('student_type')('new')} />
        <Chip label={t('تحويل من جامعة')} active={f.student_type === 'transfer'} onPress={() => set('student_type')('transfer')} />
      </View>
      {f.student_type === 'transfer' ? <Field label={t('الجامعة الحالية')} value={f.transfer_from_university} onChangeText={set('transfer_from_university')} /> : null}

      </> : null}

      {step > 0 ? <>
      {step === 2 ? <Card style={{ gap: 4 }}>
        <T w="bold" size={17}>{f.name}</T>
        <T size={13} color={colors.muted}>{[f.nationality, f.passport_number, f.date_of_birth].filter(Boolean).join(' · ')}</T>
        <T size={13} color={colors.muted}>{[f.phone, f.email, f.high_school_gpa].filter(Boolean).join(' · ')}</T>
        <Tap hitSlop={8} onPress={() => go(0)}><T size={13} w="semibold" color={colors.brand}>{t('تعديل البيانات')}</T></Tap>
      </Card> : <T size={13.5} color={colors.muted}>{t('اختار لحد 5 برامج. ولو لسه مش محدد، كمّل وسجّل الطالب، وقدّم له بعدين.')}</T>}
      <SectionTitle>{t('البرامج')}{programs.length ? ` (${programs.length})` : ''}</SectionTitle>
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
      {step === 1 ? <>
        <Button title={t('الطالب ده ينفع فين؟')} icon="sparkles-outline" variant={programs.length ? 'soft' : 'primary'} onPress={() => setBest(true)} />
        <Button title={programs.length ? t('تعديل البرامج') : t('اختار برامج للتقديم')} icon="add-circle-outline" variant="soft" onPress={() => setPicker(true)} />
      </> : <Tap hitSlop={8} onPress={() => go(1)}><T size={13} w="semibold" color={colors.brand}>{programs.length ? t('تعديل البرامج') : t('اختار برامج للتقديم')}</T></Tap>}
      </> : null}

      {step === 2 ? <>
      <SectionTitle>{t('المستندات')}</SectionTitle>
      {lacking.length ? <T size={13} color={colors.warning}>{t('ناقص: {0}. تقدر تسجّل دلوقتي وترفعهم بعدين.', DOC_TYPES.filter((d) => lacking.includes(d.value)).map((d) => d.label).join('، '))}</T> : null}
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

      </> : null}

      <BestPrograms visible={best} onClose={() => setBest(false)} onDone={setPrograms} initial={programs} grade={f.high_school_gpa} />
      <ProgramPicker key={programs.map((p) => p.id).join()} visible={picker} onClose={() => setPicker(false)} onDone={setPrograms} initial={programs} />
    </KeyboardAwareScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {step ? <Button title={t('رجوع')} variant="soft" disabled={create.isPending} onPress={() => go(step - 1)} style={{ flex: 1 }} /> : null}
        {step < 2 ? <Button title={step === 1 && !programs.length ? t('كمّل من غير برامج') : t('التالي')} disabled={!!reading} onPress={() => go(step + 1)} style={{ flex: 2 }} />
          : <Button title={programs.length ? t('تسجيل وإرسال {0} طلب', programs.length) : t('تسجيل الطالب')} icon="paper-plane-outline" onPress={submit} loading={create.isPending} style={{ flex: 2 }} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  steps: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  stepItem: { flex: 1, gap: 6 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  foot: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  resume: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.brandSoft },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.warningSoft },
  scan: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.brandSoft },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, marginBottom: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
