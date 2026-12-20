import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { Button, Empty } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

export default function NotStaff() {
  const { role, signOut } = useAuth();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 }}>
      <Empty
        icon={role === 'agent' ? 'briefcase-outline' : 'lock-closed-outline'}
        title={role === 'agent' ? 'نسخة الوكلاء قريباً' : 'هذا الحساب بدون صلاحيات'}
        hint={role === 'agent'
          ? 'هذه النسخة لفريق StudyLim. تقدر تستخدم بوابة الوكلاء على الموقع لحد ما نسخة الوكلاء تنزل في التطبيق.'
          : 'اطلب من مدير النظام إضافة دور لحسابك، ثم سجّل الدخول من جديد.'}
      />
      <View style={{ gap: 10 }}>
        {role === 'agent' ? <Button title="فتح بوابة الوكلاء" icon="open-outline" onPress={() => WebBrowser.openBrowserAsync('https://studylim.com/agency')} /> : null}
        <Button title="تسجيل الخروج" variant="soft" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}
