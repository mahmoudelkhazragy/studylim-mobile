import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { UniLogo } from '@/components/Programs';
import { Button, Card, Chip, Icon, T, Tap } from '@/components/ui';
import { DEGREES, useProgram, useScholarship, useUniversity } from '@/lib/catalog';
import { chevronBack, loc, t, tv } from '@/lib/i18n';
import { submitLead, waLink } from '@/lib/public';
import { colors, fonts, radius } from '@/lib/theme';

const COUNTRIES = ['تركيا', 'شمال قبرص', 'ماليزيا'];

function Field({ label, value, onChange, placeholder, keyboard, multiline, ltr }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; keyboard?: 'phone-pad' | 'email-address'; multiline?: boolean; ltr?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <T w="medium" size={13} color={colors.muted}>{label}</T>
      <TextInput
        value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.faint}
        keyboardType={keyboard} autoCapitalize={keyboard ? 'none' : 'words'} autoCorrect={false} multiline={multiline}
        style={[s.input, multiline && { height: 96, textAlignVertical: 'top', paddingTop: 12 }, ltr && { writingDirection: 'ltr' }]}
      />
    </View>
  );
}

/** Native application form. It goes to the same lead pipeline as the website, so the team gets it in the CRM at once. */
export default function Apply() {
  const params = useLocalSearchParams<{ program?: string; university?: string; scholarship?: string }>();
  const prog = useProgram(params.program || '');
  const uni = useUniversity(params.university || prog.data?.university_id || '');
  const sch = useScholarship(params.scholarship || '');
  const p = params.program ? prog.data : null;
  const u = (params.university || p) ? uni.data : null;
  const x = params.scholarship ? sch.data : null;

  const [step, setStep] = useState(0);
  const [major, setMajor] = useState('');
  const [degree, setDegree] = useState<string | null>(p?.degree || null);
  const [country, setCountry] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [nationality, setNationality] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const chosen = !!(p || u || x);
  const programLabel = p ? loc(p, 'name') : x ? loc(x, 'title') : '';

  const submit = async () => {
    setError(null);
    if (name.trim().length < 2) { setError(t('اكتب اسمك بالكامل')); return; }
    if (phone.replace(/\D/g, '').length < 8) { setError(t('اكتب رقم واتساب صحيح بكود الدولة')); return; }
    setBusy(true);
    try {
      await submitLead('program_finder', {
        name: name.trim(), phone: phone.trim(), email: email.trim() || undefined,
        major_interest: programLabel || major.trim() || undefined,
        degree_interest: (p?.degree || x?.degree || degree) || undefined,
        country_interest: (p?.universities?.country || u?.country || x?.country || country) || undefined,
        interest: [programLabel, u ? loc(u, 'name') : ''].filter(Boolean).join(' — ') || undefined,
        notes: [nationality ? `Nationality: ${nationality}` : '', notes].filter(Boolean).join('\n') || undefined,
        context: { program_id: p?.id || null, university_id: u?.id || p?.university_id || x?.university_id || null, scholarship_id: x?.id || null, nationality: nationality || null },
      });
      setDone(true);
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      setError(code === 'invalid_phone' ? t('اكتب رقم واتساب صحيح بكود الدولة') : code === 'invalid_email' ? t('البريد الإلكتروني غير صحيح') : t('تعذر الإرسال، تأكد من الإنترنت وحاول تاني.'));
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <ScrollView contentContainerStyle={{ padding: 24, gap: 14, alignItems: 'center', paddingTop: 60 }}>
        <Stack.Screen options={{ title: t('التقديم') }} />
        <View style={s.ok}><Icon name="checkmark" size={44} color="#fff" /></View>
        <T w="bold" size={21} style={{ textAlign: 'center' }}>{t('وصلنا طلبك!')}</T>
        <T size={15} color={colors.muted} style={{ textAlign: 'center' }}>{t('مستشار من StudyLim هيتواصل معاك على واتساب قريب جداً.')}</T>
        <Button title={t('كلّم مستشار دلوقتي')} icon="logo-whatsapp" onPress={() => Linking.openURL(waLink(t('السلام عليكم، لسه مقدّم من التطبيق باسم {0}', name)))} style={{ alignSelf: 'stretch', backgroundColor: colors.whatsapp }} />
        <Button title={t('رجوع')} variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={{ alignSelf: 'stretch' }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('التقديم') }} />
      <View style={s.steps}>
        {[t('البرنامج'), t('بياناتك')].map((l, i) => (
          <View key={l} style={{ flex: 1, gap: 6 }}>
            <View style={[s.bar, { backgroundColor: i <= step ? colors.brand : colors.border }]} />
            <T size={12.5} w={i === step ? 'semibold' : 'regular'} color={i <= step ? colors.brand : colors.faint}>{i + 1}. {l}</T>
          </View>
        ))}
      </View>

      {step === 0 ? (
        <>
          {chosen ? (
            <Card style={{ gap: 10 }}>
              <T w="semibold" color={colors.muted} size={13}>{t('هتقدّم على')}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <UniLogo url={p?.universities?.logo_url || u?.logo_url || x?.universities?.logo_url} size={52} />
                <View style={{ flex: 1, gap: 2 }}>
                  {programLabel ? <T w="bold" size={16}>{programLabel}</T> : null}
                  <T size={13.5} color={colors.brand}>{loc(p?.universities || u || x?.universities, 'name')}</T>
                  {p ? <T size={12.5} color={colors.muted}>{[tv(p.degree), tv(p.language)].filter(Boolean).join(' · ')}</T> : null}
                </View>
              </View>
            </Card>
          ) : (
            <Card style={{ gap: 14 }}>
              <Field label={t('التخصص اللي عايز تدرسه')} value={major} onChange={setMajor} placeholder={t('مثلاً: طب أسنان، هندسة برمجيات')} />
              <View style={{ gap: 6 }}>
                <T w="medium" size={13} color={colors.muted}>{t('الدرجة')}</T>
                <View style={s.wrap}>{DEGREES.map((d) => <Chip key={d} label={tv(d)} active={degree === d} onPress={() => setDegree(degree === d ? null : d)} />)}</View>
              </View>
              <View style={{ gap: 6 }}>
                <T w="medium" size={13} color={colors.muted}>{t('الدولة')}</T>
                <View style={s.wrap}>{COUNTRIES.map((c) => <Chip key={c} label={tv(c)} active={country === c} onPress={() => setCountry(country === c ? null : c)} />)}</View>
              </View>
              <Tap onPress={() => router.push('/catalog')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="search" size={16} color={colors.brand} /><T size={13.5} color={colors.brand}>{t('أو اختار برنامج معيّن من القائمة')}</T>
              </Tap>
            </Card>
          )}
          <Button title={t('التالي')} icon={chevronBack === 'chevron-forward' ? 'arrow-back' : 'arrow-forward'} onPress={() => setStep(1)} />
        </>
      ) : (
        <>
          <Card style={{ gap: 14 }}>
            <Field label={t('الاسم بالكامل')} value={name} onChange={setName} />
            <Field label={t('رقم الواتساب (بكود الدولة)')} value={phone} onChange={setPhone} placeholder="+20 100 000 0000" keyboard="phone-pad" ltr />
            <Field label={t('البريد الإلكتروني (اختياري)')} value={email} onChange={setEmail} placeholder="name@email.com" keyboard="email-address" ltr />
            <Field label={t('الجنسية')} value={nationality} onChange={setNationality} />
            <Field label={t('ملاحظات (اختياري)')} value={notes} onChange={setNotes} placeholder={t('معدلك، سنة التخرج، أي سؤال…')} multiline />
          </Card>
          <T size={12.5} color={colors.muted}>{t('المستندات (جواز السفر، الشهادة، كشف الدرجات) بتترفع بعد ما المستشار يكلمك، من صفحة تتبع الطلب.')}</T>
          {error ? <T color={colors.danger}>{error}</T> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={t('رجوع')} variant="soft" onPress={() => setStep(0)} style={{ flex: 1 }} />
            <Button title={t('إرسال الطلب')} icon="paper-plane" loading={busy} onPress={submit} style={{ flex: 2 }} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  input: { backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, height: 50, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: 'auto' },
  steps: { flexDirection: 'row', gap: 10 },
  bar: { height: 5, borderRadius: 3 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ok: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
});
