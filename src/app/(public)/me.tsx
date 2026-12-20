import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { SITE, waLink } from '@/lib/public';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

function Item({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Tap onPress={onPress} style={s.item}>
      <Icon name={icon} size={21} color={danger ? colors.danger : colors.brand} />
      <T size={15.5} color={danger ? colors.danger : colors.text} style={{ flex: 1 }}>{label}</T>
      {!danger ? <Icon name="chevron-back" size={18} color={colors.faint} /> : null}
    </Tap>
  );
}

const web = (url: string, title: string) => router.push({ pathname: '/webview', params: { url, title } });

export default function Me() {
  const { session, email, fullName, signOut } = useAuth();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      {session ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar name={fullName || email || '؟'} size={56} tint={colors.brand} />
          <View style={{ flex: 1 }}>
            <T w="bold" size={17}>{fullName || '—'}</T>
            <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'right' }}>{email}</T>
          </View>
        </Card>
      ) : (
        <Card style={{ gap: 10 }}>
          <T w="bold" size={17}>فريق StudyLim والوكلاء</T>
          <T size={13.5} color={colors.muted}>لو إنت موظف في StudyLim أو وكيل معتمد، سجّل دخولك بنفس حساب الموقع.</T>
          <Button title="تسجيل الدخول" icon="log-in-outline" onPress={() => router.push('/login')} />
        </Card>
      )}

      <View>
        <SectionTitle>محتاج مساعدة؟</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="logo-whatsapp" label="كلّم مستشار على واتساب" onPress={() => Linking.openURL(waLink('السلام عليكم، محتاج مساعدة'))} />
          <Item icon="document-text-outline" label="قدّم الآن" onPress={() => web(`${SITE}/ar/apply`, 'التقديم')} />
          <Item icon="navigate-circle-outline" label="تتبع طلبك" onPress={() => router.push('/track')} />
          <Item icon="sparkles-outline" label="اسأل المساعد الذكي" onPress={() => router.push('/assistant')} />
          <Item icon="call-outline" label="تواصل معنا" onPress={() => web(`${SITE}/ar/contact`, 'تواصل معنا')} />
        </Card>
      </View>

      <View>
        <SectionTitle>عن StudyLim</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="information-circle-outline" label="من نحن" onPress={() => web(`${SITE}/ar/about`, 'من نحن')} />
          <Item icon="shield-checkmark-outline" label="سياسة الخصوصية" onPress={() => web(`${SITE}/ar/privacy`, 'سياسة الخصوصية')} />
          <Item icon="reader-outline" label="شروط الاستخدام" onPress={() => web(`${SITE}/ar/terms`, 'شروط الاستخدام')} />
        </Card>
      </View>

      {session ? (
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="log-out-outline" label="تسجيل الخروج" danger onPress={signOut} />
          <Item icon="trash-outline" label="طلب حذف الحساب" danger onPress={() => Alert.alert('حذف الحساب', 'هيتم حذف حسابك وبياناتك خلال أيام. متأكد؟', [
            { text: 'إلغاء', style: 'cancel' },
            { text: 'حذف', style: 'destructive', onPress: async () => {
              const { error } = await supabase.rpc('request_my_account_deletion', { _reason: 'from mobile app' });
              Alert.alert(error ? 'تعذر إرسال الطلب' : 'تم استلام الطلب', error ? error.message : 'هيتحذف الحساب خلال أيام، وتقدر تلغي الطلب بتسجيل الدخول.');
            } },
          ])} />
        </Card>
      ) : null}

      <T size={12} color={colors.faint} style={{ textAlign: 'center' }}>StudyLim {Constants.expoConfig?.version}</T>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
