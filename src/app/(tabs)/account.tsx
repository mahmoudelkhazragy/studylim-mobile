import * as Application from 'expo-application';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Card, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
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

export default function Account() {
  const { fullName, email, roleNames, signOut } = useAuth();
  const open = (url: string) => WebBrowser.openBrowserAsync(url);

  const confirmSignOut = () => Alert.alert('تسجيل الخروج', 'متأكد إنك عايز تخرج من التطبيق؟', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'خروج', style: 'destructive', onPress: signOut },
  ]);

  const deleteAccount = () => Alert.alert(
    'حذف الحساب',
    'حسابات فريق العمل تُراجع من الإدارة قبل الحذف لتسليم المحادثات والعملاء المفتوحة. هل تريد إرسال الطلب؟',
    [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'إرسال الطلب', style: 'destructive', onPress: async () => {
          const { error } = await supabase.rpc('request_my_account_deletion', { _reason: 'from mobile app' });
          Alert.alert(error ? 'تعذر إرسال الطلب' : 'تم إرسال الطلب', error ? error.message : 'ستتواصل معك الإدارة قبل حذف الحساب.');
        },
      },
    ],
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={fullName || email || '؟'} size={60} tint={colors.brand} />
        <View style={{ flex: 1 }}>
          <T w="bold" size={18}>{fullName || '—'}</T>
          <T size={13.5} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'right' }}>{email}</T>
          {roleNames.length ? <T size={13} color={colors.brand} w="medium">{roleNames.join(' · ')}</T> : null}
        </View>
      </Card>

      <View>
        <SectionTitle>العمل</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="desktop-outline" label="فتح لوحة التحكم على الموقع" onPress={() => open('https://studylim.com/admin')} />
          <Item icon="logo-whatsapp" label="دعم StudyLim على واتساب" onPress={() => Linking.openURL('https://wa.me/905555535385')} />
        </Card>
      </View>

      <View>
        <SectionTitle>الحساب</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="shield-checkmark-outline" label="سياسة الخصوصية" onPress={() => open('https://studylim.com/ar/privacy')} />
          <Item icon="document-text-outline" label="شروط الاستخدام" onPress={() => open('https://studylim.com/ar/terms')} />
          <Item icon="log-out-outline" label="تسجيل الخروج" onPress={confirmSignOut} danger />
          <Item icon="trash-outline" label="طلب حذف الحساب" onPress={deleteAccount} danger />
        </Card>
      </View>

      <T size={12} color={colors.faint} style={{ textAlign: 'center' }}>
        StudyLim {Application.nativeApplicationVersion} ({Application.nativeBuildVersion})
      </T>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
