import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Image, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { money, useAgencyLogo, useAgentHome, useReferrals, useUploadAgencyLogo } from '@/lib/agentPortal';
import { useAuth } from '@/lib/auth';
import { pushSelfTest } from '@/lib/push';
import { colors, radius } from '@/lib/theme';
import { chevron, isAr, t } from '@/lib/i18n';

function Item({ icon, label, onPress, color }: { icon: IconName; label: string; onPress: () => void; color?: string }) {
  return (
    <Tap style={s.item} onPress={onPress}>
      <Icon name={icon} size={21} color={color || colors.brand} />
      <T size={15} color={color || colors.text} style={{ flex: 1 }}>{label}</T>
      <Icon name={chevron} size={17} color={colors.faint} />
    </Tap>
  );
}

export default function AgentAccount() {
  const { signOut, userId, email } = useAuth();
  const home = useAgentHome();
  const refs = useReferrals();
  const a = home.data?.agent;

  const logo = useAgencyLogo(a?.logo);
  const upload = useUploadAgencyLogo(a?.id);
  const pickLogo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, allowsEditing: true, aspect: [1, 1], base64: true });
    const f = r.canceled ? null : r.assets[0];
    if (!f?.base64) return;
    if (f.base64.length > 7_000_000) { Alert.alert(t('شعار الوكالة'), t('الصورة كبيرة. اختار صورة أصغر من 5 ميجا.')); return; }
    upload.mutate({ base64: f.base64, mime: f.mimeType === 'image/png' ? 'image/png' : 'image/jpeg' }, { onError: (e) => Alert.alert(t('شعار الوكالة'), e instanceof Error ? e.message : '') });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={home.isRefetching} onRefresh={() => { home.refetch(); refs.refetch(); }} />}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Tap onPress={pickLogo} disabled={upload.isPending || home.data?.is_owner === false} accessibilityLabel={t('شعار الوكالة')} style={s.logo}>
          {upload.isPending ? <ActivityIndicator color={colors.brand} /> : logo.data ? <Image source={{ uri: logo.data }} style={{ width: 64, height: 64 }} resizeMode="contain" /> : <Icon name="image-outline" size={26} color={colors.brand} />}
        </Tap>
        <View style={{ flex: 1, gap: 4 }}>
          <T w="bold" size={18}>{a?.company || a?.name || '…'}</T>
          <T size={13} color={colors.muted}>{[a?.code, a?.tier ? t('مستوى {0}', isAr ? a.tier.name : a.tier.name_en || a.tier.name) : null, email].filter(Boolean).join(' · ')}</T>
          {home.data?.is_owner !== false ? <Button title={a?.logo ? t('غيّر الصورة أو الشعار') : t('ضيف صورة أو شعار')} icon="camera-outline" variant="soft" loading={upload.isPending} onPress={pickLogo} style={{ alignSelf: 'flex-start', marginTop: 4 }} /> : null}
        </View>
      </Card>

      {home.data?.is_owner !== false ? (
        <Tap onPress={() => router.push('/agent-wallet')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="wallet-outline" size={26} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <T w="bold" size={16}>{t('محفظتي')}</T>
              <T size={13} color={colors.muted}>{t('العمولات والتحويلات وطلب الصرف')}</T>
            </View>
            <T w="bold" size={16} color={colors.gold}>{home.data ? money(home.data.money.due, home.data.money.currency) : '—'}</T>
            <Icon name={chevron} size={18} color={colors.faint} />
          </Card>
        </Tap>
      ) : null}

      <SectionTitle>{t('الحساب')}</SectionTitle>
      <Card style={{ padding: 0 }}>
        <Item icon="document-text-outline" label={t('العقود')} onPress={() => router.push('/agent-contract')} />
        <Item icon="people-outline" label={t('فريقي')} onPress={() => router.push('/agent-team')} />
        <Item icon="language-outline" label={t('اللغة')} onPress={() => router.push('/language')} />
        <Item icon="notifications-outline" label={t('اختبار الإشعارات')} onPress={async () => {
          if (!userId) return;
          const r = await pushSelfTest(userId);
          Alert.alert(r.ok ? t('الإشعارات شغالة') : t('فيه مشكلة في الإشعارات'), r.steps.join('\n'));
        }} />
        <Item icon="logo-whatsapp" label={t('كلّم StudyLim')} onPress={() => refs.data?.wa && Linking.openURL(`https://wa.me/${refs.data.wa}`)} />
        <Item icon="globe-outline" label={t('البوابة الكاملة على الموقع')} onPress={() => router.push('/agent')} />
        <Item icon="log-out-outline" label={t('تسجيل الخروج')} color={colors.danger} onPress={() => Alert.alert(t('تسجيل الخروج'), t('تخرج من حسابك؟'), [{ text: t('إلغاء'), style: 'cancel' }, { text: t('خروج'), style: 'destructive', onPress: signOut }])} />
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  logo: { width: 72, height: 72, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#fff' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
