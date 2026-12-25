import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Field } from '@/components/AgentBits';
import { Button, Card, Icon, T } from '@/components/ui';
import { track } from '@/lib/analytics';
import { lang, t } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

/** Public: an education agency applies to partner with StudyLim; it lands in the agents board for review. */
export default function BecomeAgent() {
  const [f, setF] = useState({ company: '', contact: '', email: '', phone: '', country: '', message: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    if (f.company.trim().length < 2 || f.contact.trim().length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()) || f.phone.replace(/\D/g, '').length < 6 || f.country.trim().length < 2) {
      Alert.alert(t('بيانات ناقصة'), t('املا اسم الوكالة واسمك والإيميل والتليفون والدولة.'));
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('submit-agency-application', { body: { ...f, language: lang, source_tag: 'mobile_app' } });
      const d = data as { error?: string } | null;
      if (error || d?.error) throw new Error(d?.error || error?.message || '');
      track('agency_application', { lang }, 'become-agent');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert(t('تم ✅'), t('استلمنا طلبك، وفريق الشراكات هيتواصل معاك خلال يومين عمل.'), [{ text: t('تمام'), onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert(t('ما اتبعتتش'), e instanceof Error && e.message ? e.message : t('حاول تاني'));
    } finally { setBusy(false); }
  };
  return (
    <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" bottomOffset={20}>
      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.brandSoft }}>
        <Icon name="briefcase-outline" size={30} color={colors.brand} />
        <View style={{ flex: 1, gap: 2 }}>
          <T w="semibold">{t('اشتغل معانا كوكيل')}</T>
          <T size={12.5} color={colors.muted}>{t('عمولة على كل طالب، أسعار خاصة للوكلاء، وتطبيق تتابع منه طلابك لحظة بلحظة.')}</T>
        </View>
      </Card>
      <Field label={t('اسم الوكالة')} required value={f.company} onChangeText={set('company')} />
      <Field label={t('اسم المسؤول')} required value={f.contact} onChangeText={set('contact')} />
      <Field label={t('الإيميل')} required value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      <Field label={t('تليفون / واتساب')} required value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+…" />
      <Field label={t('الدولة')} required value={f.country} onChangeText={set('country')} />
      <Field label={t('عدد الطلاب في السنة والدول اللي بتشتغل فيها')} value={f.message} onChangeText={set('message')} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 10 }} />
      <Button title={t('ابعت الطلب')} icon="paper-plane-outline" onPress={submit} loading={busy} />
    </KeyboardAwareScrollView>
  );
}
