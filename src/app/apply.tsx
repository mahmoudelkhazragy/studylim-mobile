import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, Linking, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { EMPTY_FILTERS, UniLogo } from '@/components/Programs';
import { Turnstile } from '@/components/Turnstile';
import { Button, Card, Chip, Icon, SearchBar, T, Tap, type IconName } from '@/components/ui';
import { usePrograms, useProgram, useUniversity, type Program } from '@/lib/catalog';
import { lang, loc, t, tv } from '@/lib/i18n';
import { waLink } from '@/lib/public';
import { supabase, SUPABASE_URL } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';

/**
 * The real application, the same as the website's apply wizard: it creates the student's lead and
 * application (deal), records the chosen programs, uploads the documents and submits — the team
 * sees it in the CRM pipeline and the student can track it.
 */
type DocKey = 'passport' | 'transcript' | 'photo' | 'certificate' | 'current_transcript';
const DOCS: { key: DocKey; label: string; icon: IconName; required: boolean }[] = [
  { key: 'passport', label: 'جواز السفر', icon: 'card-outline', required: true },
  { key: 'certificate', label: 'شهادة الثانوية أو آخر شهادة', icon: 'school-outline', required: true },
  { key: 'transcript', label: 'كشف الدرجات', icon: 'document-text-outline', required: false },
  { key: 'photo', label: 'صورة شخصية', icon: 'person-circle-outline', required: false },
];
const MAX_PROGRAMS = 3;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

function Field({ label, value, onChange, placeholder, keyboard, ltr }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; keyboard?: 'phone-pad' | 'email-address'; ltr?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <T w="medium" size={13} color={colors.muted}>{label}</T>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.faint}
        keyboardType={keyboard} autoCapitalize={keyboard ? 'none' : 'words'} autoCorrect={false}
        style={[s.input, ltr && { writingDirection: 'ltr' }]} />
    </View>
  );
}

function ProgramPill({ p, onRemove }: { p: Program; onRemove: () => void }) {
  return (
    <View style={s.pill}>
      <UniLogo url={p.universities?.logo_url} size={40} />
      <View style={{ flex: 1 }}>
        <T w="semibold" size={14.5} numberOfLines={2}>{loc(p, 'name')}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{[loc(p.universities, 'name'), tv(p.degree), tv(p.language)].filter(Boolean).join(' · ')}</T>
      </View>
      <Tap onPress={onRemove} hitSlop={8}><Icon name="close-circle" size={22} color={colors.faint} /></Tap>
    </View>
  );
}

type Picked = { uri: string; name: string; mimeType?: string | null; size?: number | null };

/** Let the student choose: photo library, camera, or a file (PDF) from Files. */
function chooseSource(): Promise<'library' | 'camera' | 'files' | null> {
  return new Promise((resolve) => {
    const opts = [t('صورة من الألبوم'), t('تصوير بالكاميرا'), t('ملف PDF أو من الملفات'), t('إلغاء')];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: opts, cancelButtonIndex: 3 }, (i) => resolve((['library', 'camera', 'files', null] as const)[i] ?? null));
    } else {
      Alert.alert(t('ارفع المستند'), undefined, [
        { text: opts[0], onPress: () => resolve('library') },
        { text: opts[1], onPress: () => resolve('camera') },
        { text: opts[2], onPress: () => resolve('files') },
        { text: opts[3], style: 'cancel', onPress: () => resolve(null) },
      ], { cancelable: true, onDismiss: () => resolve(null) });
    }
  });
}

async function pickFile(): Promise<Picked | null> {
  const src = Platform.OS === 'web' ? 'files' : await chooseSource();
  if (!src) return null;
  if (src === 'files') {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: false });
    return r.canceled || !r.assets?.[0] ? null : r.assets[0];
  }
  const perm = src === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(t('محتاجين إذن'), src === 'camera' ? t('اسمح للتطبيق باستخدام الكاميرا من الإعدادات عشان تصوّر المستند.') : t('اسمح للتطبيق بالوصول للصور من الإعدادات عشان تختار المستند.'), [
      { text: t('إلغاء'), style: 'cancel' }, { text: t('الإعدادات'), onPress: () => Linking.openSettings() },
    ]);
    return null;
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
  const r = src === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const m = a.mimeType && /png|webp/.test(a.mimeType) ? a.mimeType : 'image/jpeg';
  const ext = m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg';
  return { uri: a.uri, name: `photo-${Date.now()}.${ext}`, mimeType: m, size: a.fileSize ?? null };
}

export default function Apply() {
  const params = useLocalSearchParams<{ program?: string; university?: string }>();
  const first = useProgram(params.program || '');
  const uni = useUniversity(params.university || '');
  const [programs, setPrograms] = useState<Program[]>([]);
  useEffect(() => { if (first.data && !programs.length) setPrograms([first.data]); }, [first.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const [step, setStep] = useState(0);
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search);
  // Coming from a university page: list that university's programs (the filter can be removed).
  const [uniFilter, setUniFilter] = useState<string | null>(null);
  const [uniCleared, setUniCleared] = useState(false);
  useEffect(() => { if (uni.data?.id && !uniCleared) setUniFilter(uni.data.id); }, [uni.data?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = usePrograms({ ...EMPTY_FILTERS, search: term, universityId: uniFilter });
  const results = useMemo(() => (term.trim().length >= 2 || uniFilter ? (found.data?.pages.flat() ?? []).slice(0, uniFilter ? 30 : 8) : []), [found.data, term, uniFilter]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [type, setType] = useState<'new' | 'transfer'>('new');
  const [fromUni, setFromUni] = useState('');
  const [token, setToken] = useState<string | null>(null);

  const [ids, setIds] = useState<{ lead: string; deal: string } | null>(null);
  const [docs, setDocs] = useState<Partial<Record<DocKey, { id: string; path: string; name: string }>>>({});
  const [uploading, setUploading] = useState<DocKey | null>(null);
  const [busy, setBusy] = useState(false);
  // Blocks a second tap before React re-renders the button as busy (no duplicate leads or submits).
  const lock = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // The server couldn't take applications right now: hand the student to WhatsApp with what they filled in.
  const [fallback, setFallback] = useState(false);

  const docList = type === 'transfer'
    ? [...DOCS, { key: 'current_transcript' as DocKey, label: 'كشف درجات الجامعة الحالية', icon: 'document-attach-outline' as IconName, required: true }]
    : DOCS;

  const addProgram = (p: Program) => {
    if (programs.some((x) => x.id === p.id)) return;
    if (programs.length >= MAX_PROGRAMS) { setError(t('تقدر تختار لحد 3 برامج.')); return; }
    setError(null); setPrograms([...programs, p]); setSearch('');
  };

  // Step 2 → creates the lead + application exactly like the website.
  const createApplication = async () => {
    setError(null);
    if (name.trim().length < 3) { setError(t('اكتب اسمك بالكامل زي الجواز')); return; }
    if (phone.replace(/\D/g, '').length < 8) { setError(t('اكتب رقم واتساب صحيح بكود الدولة')); return; }
    if (type === 'transfer' && !fromUni.trim()) { setError(t('اكتب اسم جامعتك الحالية')); return; }
    if (lock.current) return;
    if (ids) { setStep(2); return; } // already created: going back and forward must not create a second application
    if (!token) { setError(t('استنى ثانية لحد ما التحقق يخلص')); return; }
    lock.current = true; setBusy(true);
    try {
      const p0 = programs[0];
      const res = await fetch(`${SUPABASE_URL}/functions/v1/apply-wizard-capture`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: name.trim(), email: email.trim() || undefined, phone: phone.trim(), whatsapp: (whatsapp || phone).trim(),
          studentType: type, transferFromUniversity: type === 'transfer' ? fromUni.trim() : undefined,
          countryInterest: p0?.universities?.country || p0?.country || undefined, degreeInterest: p0?.degree || undefined,
          majorInterest: p0 ? (p0.name_en || p0.name) : undefined, languageInterest: p0?.language || undefined,
          preferredLanguage: lang, sourceUrl: 'app://studylim/apply', honeypot: '', turnstileToken: token,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; lead_id?: string; deal_id?: string | null; error?: string };
      if (!res.ok || !body.ok || !body.lead_id) {
        setToken(null);
        if (body.error === 'spam_protection_unavailable') { setFallback(true); return; }
        setError(body.error === 'rate_limited' ? t('اتعمل طلبات كتير من الشبكة دي، كمّل معانا على واتساب.')
          : body.error === 'invalid_phone' ? t('اكتب رقم واتساب صحيح بكود الدولة')
          : body.error === 'invalid_email' ? t('البريد الإلكتروني غير صحيح')
          : t('تعذر إنشاء الطلب، حاول تاني أو كلّمنا على واتساب.'));
        return;
      }
      let deal = body.deal_id || null;
      if (!deal) {
        const r = await supabase.rpc('rpc_apply_wizard_create_deal', { p_lead_id: body.lead_id });
        deal = (r.data as string | null) || null;
      }
      if (!deal) { setError(t('تعذر إنشاء الطلب، حاول تاني أو كلّمنا على واتساب.')); return; }
      if (programs.length) {
        await supabase.rpc('rpc_apply_wizard_set_programs', {
          p_lead_id: body.lead_id, p_deal_id: deal,
          p_programs: programs.map((p) => ({ programId: p.id, universityId: p.university_id || p.universities?.id, programName: p.name, universityName: p.universities?.name })),
        });
      }
      setIds({ lead: body.lead_id, deal });
      setStep(2);
    } catch {
      setError(t('تعذر الإرسال، تأكد من الإنترنت وحاول تاني.'));
    } finally { lock.current = false; setBusy(false); }
  };

  const upload = async (key: DocKey) => {
    if (!ids) return;
    setError(null);
    const a = await pickFile();
    if (!a) return;
    const ext = (a.name.split('.').pop() || '').toLowerCase().replace('jpeg', 'jpg');
    const mime = a.mimeType || (ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`);
    if (!TYPES.includes(mime) || !['pdf', 'jpg', 'png', 'webp'].includes(ext)) { setError(t('الملف لازم يكون PDF أو صورة (JPG / PNG).')); return; }
    if ((a.size || 0) > MAX_BYTES) { setError(t('حجم الملف أكبر من 10 ميجا.')); return; }
    setUploading(key);
    let reg: { document_id: string; storage_path: string } | null = null;
    try {
      const bytes = await new File(a.uri).arrayBuffer();
      const res = await supabase.rpc('rpc_apply_wizard_register_document', {
        p_lead_id: ids.lead, p_deal_id: ids.deal, p_doc_type: key, p_file_ext: ext, p_file_name: a.name, p_file_size: bytes.byteLength,
      });
      if (res.error) throw res.error;
      reg = (Array.isArray(res.data) ? res.data[0] : res.data) as { document_id: string; storage_path: string };
      const up = await supabase.storage.from('deal-documents').upload(reg.storage_path, bytes, { contentType: mime });
      if (up.error) throw up.error;
      const old = docs[key];
      if (old) {
        await supabase.rpc('rpc_apply_wizard_delete_document', { p_lead_id: ids.lead, p_deal_id: ids.deal, p_document_id: old.id });
        await supabase.rpc('rpc_apply_wizard_storage_delete', { p_lead_id: ids.lead, p_deal_id: ids.deal, p_storage_path: old.path });
      }
      const saved = reg;
      setDocs((d) => ({ ...d, [key]: { id: saved.document_id, path: saved.storage_path, name: a.name } }));
    } catch {
      if (reg) await supabase.rpc('rpc_apply_wizard_delete_document', { p_lead_id: ids.lead, p_deal_id: ids.deal, p_document_id: reg.document_id });
      setError(t('تعذر رفع الملف، حاول تاني.'));
    } finally { setUploading(null); }
  };

  const submit = async () => {
    if (!ids) return;
    const missing = docList.filter((d) => d.required && !docs[d.key]);
    if (missing.length) { setError(t('ارفع المستندات المطلوبة: {0}', missing.map((d) => t(d.label)).join('، '))); return; }
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    const { error: e } = await supabase.rpc('rpc_apply_wizard_submit', { p_lead_id: ids.lead, p_deal_id: ids.deal }).then((r) => r, () => ({ error: new Error('network') }));
    lock.current = false; setBusy(false);
    if (e) { setError(t('تعذر إرسال الطلب، تأكد من الإنترنت وحاول تاني.')); return; }
    setDone(true);
  };

  if (done) {
    return (
      <ScrollView contentContainerStyle={{ padding: 24, gap: 14, alignItems: 'center', paddingTop: 60 }}>
        <Stack.Screen options={{ title: t('التقديم') }} />
        <View style={s.ok}><Icon name="checkmark" size={44} color="#fff" /></View>
        <T w="bold" size={21} style={{ textAlign: 'center' }}>{t('طلبك اتقدّم بنجاح!')}</T>
        <T size={15} color={colors.muted} style={{ textAlign: 'center' }}>{t('فريق القبول بيراجع ملفك دلوقتي، وهيبعتلك على واتساب رابط متابعة الطلب وأي مستند ناقص.')}</T>
        <Button title={t('كلّم مستشارك على واتساب')} icon="logo-whatsapp" onPress={() => Linking.openURL(waLink(t('السلام عليكم، لسه مقدّم من التطبيق باسم {0}', name)))} style={{ alignSelf: 'stretch', backgroundColor: colors.whatsapp }} />
        <Button title={t('رجوع للرئيسية')} variant="ghost" onPress={() => router.replace('/home')} style={{ alignSelf: 'stretch' }} />
      </ScrollView>
    );
  }

  const steps = [t('البرامج'), t('بياناتك'), t('المستندات')];
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('التقديم') }} />
      <View style={s.steps}>
        {steps.map((l, i) => (
          <View key={l} style={{ flex: 1, gap: 6 }}>
            <View style={[s.bar, { backgroundColor: i <= step ? colors.brand : colors.border }]} />
            <T size={12.5} w={i === step ? 'semibold' : 'regular'} color={i <= step ? colors.brand : colors.faint}>{i + 1}. {l}</T>
          </View>
        ))}
      </View>

      {step === 0 ? (
        <>
          <T w="bold" size={17}>{t('اختار البرامج اللي عايز تقدّم عليها')}</T>
          <T size={13} color={colors.muted}>{t('تقدر تختار لحد 3 برامج، والمستشار هيساعدك تقارن بينهم.')}</T>
          {programs.map((p) => <ProgramPill key={p.id} p={p} onRemove={() => setPrograms(programs.filter((x) => x.id !== p.id))} />)}
          {programs.length < MAX_PROGRAMS ? (
            <Card style={{ gap: 8 }}>
              <SearchBar value={search} onChange={setSearch} placeholder={t('ابحث عن تخصص أو جامعة…')} />
              {uniFilter && uni.data ? <Chip label={`${loc(uni.data, 'name')}  ✕`} active onPress={() => { setUniFilter(null); setUniCleared(true); }} /> : null}
              {found.isFetching && (term.trim().length >= 2 || uniFilter) ? <ActivityIndicator color={colors.brand} /> : null}
              {results.map((p) => (
                <Tap key={p.id} onPress={() => addProgram(p)} style={s.result}>
                  <UniLogo url={p.universities?.logo_url} size={34} />
                  <View style={{ flex: 1 }}>
                    <T size={14} w="medium" numberOfLines={1}>{loc(p, 'name')}</T>
                    <T size={12} color={colors.muted} numberOfLines={1}>{[loc(p.universities, 'name'), tv(p.degree), tv(p.language)].filter(Boolean).join(' · ')}</T>
                  </View>
                  <Icon name="add-circle" size={22} color={colors.brand} />
                </Tap>
              ))}
            </Card>
          ) : null}
          {error ? <T color={colors.danger}>{error}</T> : null}
          <Button title={programs.length ? t('التالي') : t('مش متأكد، كمّل من غير برنامج')} variant={programs.length ? 'primary' : 'soft'} onPress={() => { setError(null); setStep(1); }} />
        </>
      ) : null}

      {step === 1 ? (
        <>
          <Card style={{ gap: 14 }}>
            <Field label={t('الاسم بالكامل (زي الجواز)')} value={name} onChange={setName} />
            <Field label={t('رقم الواتساب (بكود الدولة)')} value={phone} onChange={setPhone} placeholder="+20 100 000 0000" keyboard="phone-pad" ltr />
            <Field label={t('رقم تاني للتواصل (اختياري)')} value={whatsapp} onChange={setWhatsapp} placeholder="+90 …" keyboard="phone-pad" ltr />
            <Field label={t('البريد الإلكتروني (اختياري)')} value={email} onChange={setEmail} placeholder="name@email.com" keyboard="email-address" ltr />
            <View style={{ gap: 6 }}>
              <T w="medium" size={13} color={colors.muted}>{t('نوع الطالب')}</T>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Chip label={t('طالب جديد')} active={type === 'new'} onPress={() => setType('new')} />
                <Chip label={t('تحويل من جامعة')} active={type === 'transfer'} onPress={() => setType('transfer')} />
              </View>
            </View>
            {type === 'transfer' ? <Field label={t('اسم جامعتك الحالية')} value={fromUni} onChange={setFromUni} /> : null}
          </Card>
          <Turnstile onToken={setToken} />
          {error ? <T color={colors.danger}>{error}</T> : null}
          {fallback ? (
            <Card style={{ gap: 10, borderColor: colors.warning }}>
              <T w="semibold">{t('التقديم من التطبيق متوقف مؤقتاً.')}</T>
              <T size={13.5} color={colors.muted}>{t('ابعت بياناتك لمستشار على واتساب وهو يكمّل الطلب معاك فوراً.')}</T>
              <Button title={t('كمّل على واتساب')} icon="logo-whatsapp" onPress={() => Linking.openURL(waLink(t('السلام عليكم، عايز أقدّم. الاسم: {0}، البرامج: {1}', name, programs.map((p) => `${loc(p, 'name')} - ${loc(p.universities, 'name')}`).join('، ') || '—')))} style={{ backgroundColor: colors.whatsapp }} />
            </Card>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={t('رجوع')} variant="soft" onPress={() => setStep(0)} style={{ flex: 1 }} />
            <Button title={t('التالي')} loading={busy} onPress={createApplication} style={{ flex: 2 }} />
          </View>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <T w="bold" size={17}>{t('ارفع مستنداتك')}</T>
          <T size={13} color={colors.muted}>{t('PDF أو صورة واضحة، لحد 10 ميجا للملف. المستندات اللي مش معاك دلوقتي تقدر تبعتها بعدين.')}</T>
          <Card style={{ paddingVertical: 2 }}>
            {docList.map((d) => {
              const up = docs[d.key];
              return (
                <Tap key={d.key} onPress={() => upload(d.key)} disabled={!!uploading} style={s.doc}>
                  <Icon name={up ? 'checkmark-circle' : d.icon} size={24} color={up ? colors.success : colors.brand} />
                  <View style={{ flex: 1 }}>
                    <T w="medium" size={14.5}>{t(d.label)}{d.required ? ' *' : ''}</T>
                    <T size={12} color={up ? colors.success : colors.muted} numberOfLines={1}>{up ? up.name : t('اضغط للرفع')}</T>
                  </View>
                  {uploading === d.key ? <ActivityIndicator color={colors.brand} /> : <Icon name={up ? 'refresh' : 'cloud-upload-outline'} size={20} color={colors.faint} />}
                </Tap>
              );
            })}
          </Card>
          {error ? <T color={colors.danger}>{error}</T> : null}
          <Button title={t('إرسال الطلب')} icon="paper-plane" loading={busy} disabled={!!uploading} onPress={submit} />
        </>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  input: { backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, height: 50, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: 'auto' },
  steps: { flexDirection: 'row', gap: 10 },
  bar: { height: 5, borderRadius: 3 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 10, borderWidth: 1, borderColor: colors.brand },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  ok: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
});
