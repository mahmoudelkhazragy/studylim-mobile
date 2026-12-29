import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { QrCode } from '@/components/QrCode';
import { Button, Card, Chip, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { MONEY_STATUS, money, officeUrl, referralLink, statementHtml, useAgencyLogo, useAgentHome, useReferrals, useRequestPayout, useUploadAgencyLogo, useWallet } from '@/lib/agentPortal';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useAuth } from '@/lib/auth';
import { dayLabel } from '@/lib/format';
import { pushSelfTest } from '@/lib/push';
import { track } from '@/lib/analytics';
import { colors, radius } from '@/lib/theme';
import { chevron, isAr, isRTL, t } from '@/lib/i18n';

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
  const wallet = useWallet();
  // staff accounts get no wallet (the RPC refuses them)
  const refs = useReferrals();
  const payout = useRequestPayout();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [lang, setLang] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const a = home.data?.agent;
  const office = officeUrl(a?.slug);
  const link = referralLink(refs.data?.wa || null, a?.code || null, lang);
  const w = wallet.data;
  const cur = home.data?.money.currency || 'USD';

  const logo = useAgencyLogo(a?.logo);
  const upload = useUploadAgencyLogo(a?.id);
  const pickLogo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, allowsEditing: true, aspect: [1, 1], base64: true });
    const f = r.canceled ? null : r.assets[0];
    if (!f?.base64) return;
    if (f.base64.length > 7_000_000) { Alert.alert(t('شعار الوكالة'), t('الصورة كبيرة. اختار صورة أصغر من 5 ميجا.')); return; }
    upload.mutate({ base64: f.base64, mime: f.mimeType === 'image/png' ? 'image/png' : 'image/jpeg' }, { onError: (e) => Alert.alert(t('شعار الوكالة'), e instanceof Error ? e.message : '') });
  };

  const share = async () => {
    if (!link) return;
    track('agent_referral_share', { lang }, 'agent-account');
    const msg = lang === 'ar'
      ? `عايز تدرس في تركيا أو قبرص أو ماليزيا؟ كلّمنا على واتساب ونساعدك في القبول والمنح:\n${link}`
      : `Want to study in Turkey, Cyprus or Malaysia? Message us on WhatsApp for admission and scholarships:\n${link}`;
    await Share.share({ message: msg });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={home.isRefetching} onRefresh={() => { home.refetch(); wallet.refetch(); refs.refetch(); }} />}>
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

      {home.data?.is_owner !== false ? <>
      <SectionTitle>{t('محفظتي')}</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1, gap: 2 }}><T size={12} color={colors.muted}>{t('مستحق لك')}</T><T w="bold" size={19} color={colors.gold}>{home.data ? money(home.data.money.due, cur) : '—'}</T></Card>
        <Card style={{ flex: 1, gap: 2 }}><T size={12} color={colors.muted}>{t('اتصرف لك')}</T><T w="bold" size={19} color={colors.success}>{home.data ? money(home.data.money.paid, cur) : '—'}</T></Card>
      </View>
      <Card style={{ padding: 0 }}>
        {(w?.commissions || []).slice(0, 15).map((c) => (
          <View key={c.id} style={s.row}>
            <View style={{ flex: 1 }}>
              <T size={14}>{c.student || t('عمولة')}</T>
              <T size={11.5} color={colors.faint}>{MONEY_STATUS[c.status] || c.status}{c.due ? ` · ${dayLabel(c.due)}` : ''}</T>
            </View>
            <T w="semibold">{money(c.amount, c.currency)}</T>
          </View>
        ))}
        {(w?.payouts || []).slice(0, 10).map((p) => (
          <View key={p.id} style={s.row}>
            <Icon name={['paid', 'completed'].includes(p.status) ? 'arrow-down-circle-outline' : 'time-outline'} size={20} color={['paid', 'completed'].includes(p.status) ? colors.success : colors.warning} />
            <View style={{ flex: 1 }}>
              <T size={14}>{t('تحويل')}{p.ref ? ` ${p.ref}` : ''}</T>
              <T size={11.5} color={colors.faint}>{MONEY_STATUS[p.status] || p.status}{p.date ? ` · ${dayLabel(p.date)}` : ''}</T>
            </View>
            <T w="semibold" color={['paid', 'completed'].includes(p.status) ? colors.success : colors.text}>{money(p.amount, p.currency)}</T>
          </View>
        ))}
        {w && !w.commissions.length && !w.payouts.length ? <T size={13} color={colors.muted} style={{ padding: 14 }}>{t('العمولة بتظهر هنا أول ما الطالب يدفع ويتأكد التسجيل.')}</T> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title={t('اطلب صرف')} icon="cash-outline" style={{ flex: 1 }} loading={payout.isPending} onPress={() => Alert.alert(t('اطلب صرف'), t('هنبعت طلب صرف بكل العمولة المعتمدة، وفريقنا هيتواصل معاك.'), [
          { text: t('إلغاء'), style: 'cancel' },
          { text: t('تمام'), onPress: () => payout.mutate(undefined, {
            onSuccess: (r) => Alert.alert(t('تم ✅'), t('اتبعت طلب صرف {0}.', money(r.amount, r.currency))),
            onError: (e) => Alert.alert(t('اطلب صرف'), e instanceof Error ? e.message : ''),
          }) },
        ])} />
        <Button title={t('كشف حساب PDF')} icon="document-text-outline" variant="soft" style={{ flex: 1 }} loading={pdfBusy} disabled={!w} onPress={async () => {
          if (!w || !a) return;
          setPdfBusy(true);
          try {
            const { uri } = await Print.printToFileAsync({ html: statementHtml({ name: a.company || a.name, code: a.code }, w, isRTL) });
            await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
          } catch (e) { Alert.alert(t('كشف حساب PDF'), e instanceof Error ? e.message : ''); } finally { setPdfBusy(false); }
        }} />
      </View>
      </> : null}

      {office ? (
        <>
          <SectionTitle>{t('مكتبك على النت')}</SectionTitle>
          <Card style={{ gap: 12, alignItems: 'stretch' }}>
            <T size={13} color={colors.muted}>{t('صفحة باسمك وشعارك فيها المنح المتاحة. أي حد يسجّل فيها بيظهر في طلابك وبيوصلك إشعار.')}</T>
            <QrCode value={office} size={210} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title={t('مشاركة')} icon="share-social-outline" style={{ flex: 1 }} onPress={() => { track('agent_office_share', {}, 'agent-account'); Share.share({ message: office }).catch(() => undefined); }} />
              <Button title={t('افتحها')} icon="open-outline" variant="soft" style={{ flex: 1 }} onPress={() => WebBrowser.openBrowserAsync(office).catch(() => undefined)} />
            </View>
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('رابطك الخاص')}</SectionTitle>
      <Card style={{ gap: 12, alignItems: 'stretch' }}>
        <T size={13} color={colors.muted}>{t('أي طالب يكلمنا من الرابط أو الـQR ده بيتسجل باسمك تلقائيًا، وعمولته بتبقى لك.')}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label={t('رسالة بالعربي')} active={lang === 'ar'} onPress={() => setLang('ar')} />
          <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
        </View>
        {link ? <QrCode value={link} size={210} /> : <T color={colors.muted}>{t('الرابط مش جاهز دلوقتي.')}</T>}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title={t('مشاركة')} icon="share-social-outline" onPress={share} disabled={!link} style={{ flex: 1 }} />
          <Button title={t('نسخ')} icon="copy-outline" variant="soft" disabled={!link} style={{ flex: 1 }} onPress={() => { if (link) { Clipboard.setStringAsync(link); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); } }} />
        </View>
        <T size={12.5} color={colors.muted}>{t('جالك من رابطك: {0} عميل ({1} الشهر ده)', refs.data?.total ?? 0, refs.data?.month ?? 0)}</T>
      </Card>

      <SectionTitle>{t('الحساب')}</SectionTitle>
      <Card style={{ padding: 0 }}>
        <Item icon="globe-outline" label={t('البوابة الكاملة (العقود، الملفات، الإعدادات)')} onPress={() => router.push('/agent')} />
        <Item icon="document-text-outline" label={t('العقود')} onPress={() => router.push('/agent-contract')} />
        <Item icon="image-outline" label={t('بوستر للسوشيال')} onPress={() => router.push('/agent-poster')} />
        <Item icon="people-outline" label={t('فريقي')} onPress={() => router.push('/agent-team')} />
        <Item icon="language-outline" label={t('اللغة')} onPress={() => router.push('/language')} />
        <Item icon="notifications-outline" label={t('اختبار الإشعارات')} onPress={async () => {
          if (!userId) return;
          const r = await pushSelfTest(userId);
          Alert.alert(r.ok ? t('الإشعارات شغالة') : t('فيه مشكلة في الإشعارات'), r.steps.join('\n'));
        }} />
        <Item icon="logo-whatsapp" label={t('كلّم StudyLim')} onPress={() => refs.data?.wa && Linking.openURL(`https://wa.me/${refs.data.wa}`)} />
        <Item icon="log-out-outline" label={t('تسجيل الخروج')} color={colors.danger} onPress={() => Alert.alert(t('تسجيل الخروج'), t('تخرج من حسابك؟'), [{ text: t('إلغاء'), style: 'cancel' }, { text: t('خروج'), style: 'destructive', onPress: signOut }])} />
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  logo: { width: 72, height: 72, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
