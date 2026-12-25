import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Chip, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { chevron, lang, LANGS, reloadApp, t } from '@/lib/i18n';
import { writePrefs } from '@/lib/prefs';
import { SITE, waLink } from '@/lib/public';
import { useSaved } from '@/lib/saved';
import { supabase } from '@/lib/supabase';
import { colors, themePref } from '@/lib/theme';

function Item({ icon, label, onPress, danger, value }: { icon: IconName; label: string; onPress: () => void; danger?: boolean; value?: string }) {
  return (
    <Tap onPress={onPress} style={s.item}>
      <Icon name={icon} size={21} color={danger ? colors.danger : colors.brand} />
      <T size={15.5} color={danger ? colors.danger : colors.text} style={{ flex: 1 }}>{label}</T>
      {value ? <T size={13.5} color={colors.muted}>{value}</T> : null}
      {!danger ? <Icon name={chevron} size={18} color={colors.faint} /> : null}
    </Tap>
  );
}

const web = (url: string, title: string) => router.push({ pathname: '/webview', params: { url, title } });

export default function Me() {
  const { session, email, fullName, signOut } = useAuth();
  const saved = useSaved();
  const setTheme = (v: 'light' | 'dark' | 'system') => { if (v === themePref) return; writePrefs({ theme: v }); reloadApp(); };
  const savedCount = saved.programs.length + saved.universities.length;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      {session ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar name={fullName || email || '?'} size={56} tint={colors.brand} />
          <View style={{ flex: 1 }}>
            <T w="bold" size={17}>{fullName || '—'}</T>
            <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'auto' }}>{email}</T>
          </View>
        </Card>
      ) : null}

      <View>
        <SectionTitle>{t('رحلتك')}</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="heart-outline" label={t('محفوظاتي')} value={savedCount ? String(savedCount) : undefined} onPress={() => router.push('/saved')} />
          <Item icon="git-compare-outline" label={t('مقارنة البرامج')} value={saved.compare.length ? `${saved.compare.length}/3` : undefined} onPress={() => router.push('/compare')} />
          <Item icon="document-text-outline" label={t('قدّم الآن')} onPress={() => router.push('/apply')} />
          <Item icon="navigate-circle-outline" label={t('تتبع طلبك')} onPress={() => router.push('/track')} />
        </Card>
      </View>

      <View>
        <SectionTitle>{t('محتاج مساعدة؟')}</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="logo-whatsapp" label={t('كلّم مستشار على واتساب')} onPress={() => Linking.openURL(waLink(t('السلام عليكم، محتاج مساعدة')))} />
          <Item icon="sparkles-outline" label={t('اسأل المساعد الذكي')} onPress={() => router.push('/assistant')} />
          <Item icon="call-outline" label={t('تواصل معنا')} onPress={() => router.push('/contact')} />
          <Item icon="briefcase-outline" label={t('اشتغل معانا كوكيل')} onPress={() => router.push('/become-agent')} />
        </Card>
      </View>

      <View>
        <SectionTitle>{t('الإعدادات')}</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="language-outline" label={t('اللغة')} value={LANGS.find((l) => l.code === lang)?.label} onPress={() => router.push('/language')} />
          <View style={[s.item, { flexWrap: 'wrap' }]}>
            <Icon name="contrast-outline" size={21} color={colors.brand} />
            <T size={15.5} style={{ flex: 1 }}>{t('المظهر')}</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Chip label={t('فاتح')} active={themePref === 'light'} onPress={() => setTheme('light')} />
              <Chip label={t('غامق')} active={themePref === 'dark'} onPress={() => setTheme('dark')} />
              <Chip label={t('تلقائي')} active={themePref === 'system'} onPress={() => setTheme('system')} />
            </View>
          </View>
        </Card>
      </View>

      <View>
        <SectionTitle>{t('عن StudyLim')}</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="information-circle-outline" label={t('من نحن')} onPress={() => router.push('/about')} />
          <Item icon="help-circle-outline" label={t('الأسئلة الشائعة')} onPress={() => web(`${SITE}/${lang}/faq`, t('الأسئلة الشائعة'))} />
          <Item icon="shield-checkmark-outline" label={t('سياسة الخصوصية')} onPress={() => web(`${SITE}/${lang}/privacy`, t('سياسة الخصوصية'))} />
          <Item icon="reader-outline" label={t('شروط الاستخدام')} onPress={() => web(`${SITE}/${lang}/terms`, t('شروط الاستخدام'))} />
        </Card>
      </View>

      {session ? (
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="log-out-outline" label={t('تسجيل الخروج')} danger onPress={signOut} />
          <Item icon="trash-outline" label={t('طلب حذف الحساب')} danger onPress={() => Alert.alert(t('حذف الحساب'), t('هيتم حذف حسابك وبياناتك خلال أيام. متأكد؟'), [
            { text: t('إلغاء'), style: 'cancel' },
            { text: t('حذف'), style: 'destructive', onPress: async () => {
              const { data, error } = await supabase.rpc('request_my_account_deletion', { _reason: 'from mobile app' });
              const pending = (data as { status?: string } | null)?.status === 'pending';
              Alert.alert(error ? t('تعذر إرسال الطلب') : t('تم استلام الطلب'), error ? error.message : pending ? t('هيتحذف الحساب وبياناته خلال أيام. لو غيّرت رأيك كلّمنا على واتساب.') : t('الإدارة هتراجع الطلب وتتواصل معاك قبل حذف الحساب.'));
              if (pending) await supabase.auth.signOut().catch(() => {});
            } },
          ])} />
        </Card>
      ) : (
        <Card style={{ gap: 10 }}>
          <T w="bold" size={16}>{t('فريق StudyLim والوكلاء')}</T>
          <T size={13.5} color={colors.muted}>{t('لو إنت موظف في StudyLim أو وكيل معتمد، سجّل دخولك بنفس حساب الموقع.')}</T>
          <Button title={t('تسجيل الدخول')} icon="log-in-outline" variant="soft" onPress={() => router.push('/login')} />
        </Card>
      )}

      <T size={12} color={colors.faint} style={{ textAlign: 'center' }}>StudyLim {Constants.expoConfig?.version}</T>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
