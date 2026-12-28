import { ui } from '@/lib/uiText';
import * as Clipboard from 'expo-clipboard';
import * as LocalAuthentication from 'expo-local-authentication';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { Card, Icon, SectionTitle, T, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

type Box = { email: string; password: string; imap_host: string; imap_port: number; smtp_host: string; smtp_port: number };

/** Admin-only: the company mailboxes' sign-in details, for adding them to Mail on a phone or computer. */
export default function Mailboxes() {
  const [boxes, setBoxes] = useState<Box[] | null>(null);
  const [loading, setLoading] = useState(false);

  const reveal = async () => {
    try {
      if (await LocalAuthentication.hasHardwareAsync()) {
        const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'تأكيد الهوية لعرض باسوردات الإيميلات' });
        if (!r.success) return;
      }
    } catch { /* no biometrics available: the RPC still checks the admin role */ }
    setLoading(true);
    const { data, error } = await supabase.rpc('app_mailbox_credentials');
    setLoading(false);
    if (error) { Alert.alert('غير مسموح', error.message.includes('forbidden') ? 'الصفحة دي للأدمن بس.' : error.message); return; }
    setBoxes((data as Box[]) ?? []);
  };

  const copy = async (v: string, what: string) => { await Clipboard.setStringAsync(v); Alert.alert('اتنسخ', what); };
  const Row = ({ label, value }: { label: string; value: string; secret?: boolean }) => (
    <Tap onPress={() => copy(value, label)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 10 }}>
      <T size={13} color={colors.muted} style={{ width: 86 }}>{label}</T>
      <T size={14.5} style={{ flex: 1, writingDirection: 'ltr', textAlign: 'left' }} selectable>{value}</T>
      <Icon name="copy-outline" size={18} color={colors.brand} />
    </Tap>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: ui('إيميلات الشركة') }} />
      <Card style={{ gap: 6 }}>
        <T w="bold" size={15}>الإيميلات شغالة جوه الـ CRM والتطبيق تلقائيًا</T>
        <T size={13.5} color={colors.muted}>
          الرسايل بتظهر في صندوق الوارد مع محادثات الواتساب، والرد عليها من نفس المحادثة بيتبعت إيميل. البيانات دي محتاجها بس لو عايز تضيف الإيميل في تطبيق Mail على موبايلك أو كمبيوترك.
        </T>
      </Card>
      {!boxes ? (
        <Tap onPress={reveal} style={{ backgroundColor: colors.brand, borderRadius: 14, padding: 15, alignItems: 'center' }}>
          {loading ? <ActivityIndicator color="#fff" /> : <T w="bold" color="#fff">عرض بيانات الدخول</T>}
        </Tap>
      ) : boxes.map((b) => (
        <View key={b.email}>
          <SectionTitle>{b.email}</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            <Row label="الإيميل" value={b.email} />
            <Row label="الباسورد" value={b.password} secret />
            <Row label="IMAP" value={`${b.imap_host} : ${b.imap_port} (SSL)`} />
            <Row label="SMTP" value={`${b.smtp_host} : ${b.smtp_port} (SSL)`} />
          </Card>
        </View>
      ))}
      {boxes ? (
        <Card style={{ gap: 6 }}>
          <T w="bold" size={14.5}>إضافته على الآيفون</T>
          <T size={13.5} color={colors.muted}>
            الإعدادات ← Apps ← Mail ← Mail Accounts ← Add Account ← Other ← Add Mail Account. اكتب الإيميل والباسورد، واختار IMAP، وحط mail.studylim.com في Incoming و Outgoing. اسم المستخدم هو الإيميل نفسه.
          </T>
          <T size={12.5} color={colors.danger}>ما تبعتش الباسورد لحد ولا تكتبه في أي شات.</T>
        </Card>
      ) : null}
    </ScrollView>
  );
}
