import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Card, Icon, Loading, T } from '@/components/ui';
import { agencyApplication } from '@/lib/agencyApplication';
import { useAuth } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { registerPush } from '@/lib/push';
import { waLink } from '@/lib/public';
import { colors } from '@/lib/theme';
import { Linking } from 'react-native';

/** An agency that registered itself waits here; the screen looks again by itself and opens the agency's app once we approve. */
export default function AgencyStatus() {
  const { userId, email, refresh, signOut } = useAuth();
  const q = useQuery({ queryKey: ['my-agency-application', userId], enabled: !!userId, refetchInterval: 20_000, queryFn: agencyApplication });
  const state = q.data?.state;
  useEffect(() => { if (state === 'active') void refresh(); }, [state, refresh]);
  // so that the approval reaches this phone even when the app is closed
  useEffect(() => { if (state === 'waiting' && userId) registerPush(userId).catch(() => undefined); }, [state, userId]);
  if (q.isLoading || state === 'active') return <Loading />;
  const waiting = state === 'waiting';
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 20, gap: 16, justifyContent: 'center' }}>
      <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 32 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: waiting ? colors.brandSoft : colors.bg }}>
          <Icon name={waiting ? 'hourglass-outline' : 'close-circle-outline'} size={42} color={waiting ? colors.brand : colors.muted} />
        </View>
        <T w="bold" size={19} style={{ textAlign: 'center' }}>
          {waiting ? t('طلبك وصل ومستني الموافقة') : state === 'rejected' ? t('الطلب ما اتوافقش عليه') : t('الحساب ده موقوف')}
        </T>
        {q.data ? <T raw w="semibold" color={colors.brand}>{q.data.agency}</T> : null}
        <T size={14.5} color={colors.muted} style={{ textAlign: 'center' }}>
          {waiting ? t('حسابك جاهز وهيفتح أول ما فريق StudyLim يوافق. هتدخل بنفس الإيميل وكلمة المرور، وهيوصلك إشعار.') : q.data?.reason || t('كلّمنا لو عايز نراجع القرار.')}
        </T>
        <T raw size={13} color={colors.faint} style={{ writingDirection: 'ltr' }}>{email}</T>
      </Card>
      <Button title={t('كلّمنا على واتساب')} icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(t('السلام عليكم، سجّلت وكالتي ومستني الموافقة: {0}', q.data?.agency || ''))).catch(() => undefined)} />
      <Button title={t('اتفرج على البرامج')} icon="school-outline" variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      <Button title={t('تسجيل الخروج')} variant="ghost" onPress={() => { void signOut(); router.replace('/home'); }} />
    </ScrollView>
  );
}
