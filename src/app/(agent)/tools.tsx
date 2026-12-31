import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, Share, View } from 'react-native';
import { QrCode } from '@/components/QrCode';
import { Button, Card, Chip, Icon, T, Tap } from '@/components/ui';
import { officeUrl, referralLink, useAgentHome, useReferrals } from '@/lib/agentPortal';
import { track } from '@/lib/analytics';
import { chevron, isAr, t } from '@/lib/i18n';
import { colors } from '@/lib/theme';

/** Everything an agency sends out under its own name: poster, web page, WhatsApp link. */
export default function AgencyTools() {
  const home = useAgentHome();
  const refs = useReferrals();
  const [lang, setLang] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [qr, setQr] = useState<'office' | 'link' | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const a = home.data?.agent;
  const office = officeUrl(a?.slug);
  const link = referralLink(refs.data?.wa || null, a?.code || null, lang);

  const copy = (key: string, text: string) => {
    Clipboard.setStringAsync(text).then(() => { setCopied(key); setTimeout(() => setCopied(null), 2000); }).catch(() => undefined);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };
  const shareLink = () => {
    if (!link) return;
    track('agent_referral_share', { lang }, 'agent-tools');
    Share.share({ message: lang === 'ar'
      ? `عايز تدرس في تركيا أو قبرص أو ماليزيا؟ كلّمنا على واتساب ونساعدك في القبول والمنح:\n${link}`
      : `Want to study in Turkey, Cyprus or Malaysia? Message us on WhatsApp for admission and scholarships:\n${link}` }).catch(() => undefined);
  };
  const row = (key: 'office' | 'link', value: string, share: () => void) => (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title={t('مشاركة')} icon="share-social-outline" style={{ flex: 1, height: 46 }} onPress={share} />
        <Button title={copied === key ? t('اتنسخ') : t('نسخ')} icon={copied === key ? 'checkmark' : 'copy-outline'} variant="soft" style={{ flex: 1, height: 46 }} onPress={() => copy(key, value)} />
        <Tap onPress={() => setQr(qr === key ? null : key)} accessibilityLabel="QR" style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="qr-code-outline" size={22} color={colors.brand} /></Tap>
      </View>
      {qr === key ? <QrCode value={value} size={210} /> : null}
    </>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={home.isRefetching} onRefresh={() => { home.refetch(); refs.refetch(); }} />}>
      <Tap onPress={() => router.push('/agent-poster')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="image-outline" size={28} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <T w="bold" size={16}>{t('بوستر للسوشيال')}</T>
            <T size={13} color={colors.muted}>{t('اختار منحة وانشر بوستر إنستغرام أو ستوري باسمك ورقمك.')}</T>
          </View>
          <Icon name={chevron} size={18} color={colors.faint} />
        </Card>
      </Tap>

      {office ? (
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="globe-outline" size={24} color={colors.brand} />
            <T w="bold" size={16} style={{ flex: 1 }}>{t('مكتبك على النت')}</T>
            <Tap hitSlop={10} onPress={() => WebBrowser.openBrowserAsync(office).catch(() => undefined)}><T w="semibold" size={13.5} color={colors.brand}>{t('افتحها')}</T></Tap>
          </View>
          <T size={13} color={colors.muted}>{t('صفحة باسمك وشعارك فيها المنح المتاحة. أي حد يسجّل فيها بيظهر في طلابك وبيوصلك إشعار.')}</T>
          {row('office', office, () => { track('agent_office_share', {}, 'agent-tools'); Share.share({ message: office }).catch(() => undefined); })}
        </Card>
      ) : null}

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="logo-whatsapp" size={24} color={colors.whatsapp} />
          <T w="bold" size={16} style={{ flex: 1 }}>{t('رابطك الخاص')}</T>
          <T size={12.5} color={colors.muted}>{t('جالك منه {0}', refs.data?.total ?? 0)}</T>
        </View>
        <T size={13} color={colors.muted}>{t('أي طالب يكلمنا من الرابط أو الـQR ده بيتسجل باسمك تلقائيًا، وعمولته بتبقى لك.')}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label={t('رسالة بالعربي')} active={lang === 'ar'} onPress={() => setLang('ar')} />
          <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
        </View>
        {link ? row('link', link, shareLink) : <T color={colors.muted}>{t('الرابط مش جاهز دلوقتي.')}</T>}
      </Card>
    </ScrollView>
  );
}
