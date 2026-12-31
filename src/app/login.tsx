import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon, T, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';
import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { t } from '@/lib/i18n';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) { setError(t('اكتب البريد الإلكتروني وكلمة المرور')); return; }
    setBusy(true); setError(null); setUnconfirmed(false);
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (e && (e.code === 'email_not_confirmed' || /not confirmed/i.test(e.message))) { setUnconfirmed(true); setError(t('الإيميل لسه ما اتأكدش. افتح الرسالة اللي بعتناها لك واضغط الرابط.')); return; }
    if (e) setError(e.status === 429 ? t('محاولات كتير. استنى دقيقة وجرّب تاني.') : /invalid/i.test(e.message) ? t('البريد أو كلمة المرور غير صحيحة') : /banned/i.test(e.message) ? t('هذا الحساب موقوف') : t('تعذر تسجيل الدخول، تأكد من الإنترنت وحاول مرة أخرى'));
  };

  const resend = async () => {
    setBusy(true);
    const { error: e } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
    setBusy(false);
    setError(e ? t('ما اتبعتتش. استنى دقيقة وجرّب تاني.') : t('بعتنا رسالة التأكيد تاني. بص في البريد والـSpam.'));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.brand }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled">
            <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} hitSlop={12} style={{ position: 'absolute', top: 12, end: 16, zIndex: 2 }}>
              <Icon name="close" size={28} color="#fff" />
            </Tap>
            <View style={s.hero}>
              <View style={s.logo}><Image source={require('../../assets/brand/studylim-mark.png')} style={{ width: 62, height: 60 }} contentFit="contain" /></View>
              <T w="bold" size={28} color="#fff">StudyLim</T>
              <T size={15} color="rgba(255,255,255,0.8)">{t('دخول فريق العمل والوكلاء')}</T>
            </View>
            <View style={s.sheet}>
              <T w="bold" size={22}>{t('تسجيل الدخول')}</T>
              <T size={14} color={colors.muted} style={{ marginBottom: 8 }}>{t('بنفس بيانات لوحة التحكم على الموقع')}</T>

              <T w="medium" size={13} color={colors.muted}>{t('البريد الإلكتروني')}</T>
              <View style={s.field}>
                <Icon name="mail-outline" size={20} color={colors.faint} />
                <TextInput
                  value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
                  textContentType="username" placeholder="name@studylim.com" placeholderTextColor={colors.faint}
                  style={s.input} returnKeyType="next"
                />
              </View>

              <T w="medium" size={13} color={colors.muted}>{t('كلمة المرور')}</T>
              <View style={s.field}>
                <Icon name="lock-closed-outline" size={20} color={colors.faint} />
                <TextInput
                  value={password} onChangeText={setPassword} secureTextEntry={!show} autoComplete="password" textContentType="password"
                  placeholder="••••••••" placeholderTextColor={colors.faint} style={s.input} returnKeyType="go" onSubmitEditing={submit}
                />
                <Tap onPress={() => setShow(!show)} hitSlop={12}><Icon name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.faint} /></Tap>
              </View>

              {error ? <View style={s.error}><Icon name="alert-circle" size={18} color={colors.danger} /><T size={13.5} color={colors.danger} style={{ flex: 1 }}>{error}</T></View> : null}

              {unconfirmed ? <Button title={t('ابعت رسالة التأكيد تاني')} icon="mail-outline" variant="soft" onPress={resend} loading={busy} /> : null}
              <Button title={t('دخول')} onPress={submit} loading={busy} style={{ marginTop: 8 }} />
              <Tap onPress={() => WebBrowser.openBrowserAsync('https://studylim.com/admin/login')} style={{ alignSelf: 'center', padding: 10 }}>
                <T size={13.5} color={colors.brand}>{t('نسيت كلمة المرور؟')}</T>
              </Tap>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 4, paddingVertical: 48 },
  logo: { width: 84, height: 84, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 32, gap: 8 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, height: 52, backgroundColor: colors.bg, marginBottom: 6 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.text, textAlign: 'auto', paddingVertical: 0 },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.dangerSoft, padding: 12, borderRadius: radius.md },
});
