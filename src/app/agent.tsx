import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Icon, T, Tap } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import { siteLang, t } from '@/lib/i18n';

const STORAGE_KEY = 'sb-api-auth-token';

/** Agents get the website's agency portal, already signed in with the same account. */
export default function AgentPortal() {
  const { signOut, fullName } = useAuth();
  const [inject, setInject] = useState<string | null>(null);
  useEffect(() => {
    // A fresh session: with an old one the website renewed it on its own, and the app was signed out later.
    (async () => {
      const session = (await supabase.auth.refreshSession()).data.session ?? (await supabase.auth.getSession()).data.session;
      const s = session ? JSON.stringify(session) : '';
      setInject(`try{localStorage.setItem('language','${siteLang}');localStorage.setItem('${STORAGE_KEY}', ${JSON.stringify(s)});}catch(e){};true;`);
    })();
  }, []);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }} edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 52, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
        <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace('/(agent)'))} hitSlop={8}><Icon name="chevron-forward" size={24} color={colors.brand} /></Tap>
        <T w="bold" size={16} style={{ flex: 1 }} numberOfLines={1}>{t('بوابة الوكلاء')}{fullName ? ` · ${fullName}` : ''}</T>
        <Tap onPress={() => Alert.alert(t('تسجيل الخروج'), t('تخرج من حسابك؟'), [{ text: t('إلغاء'), style: 'cancel' }, { text: t('خروج'), style: 'destructive', onPress: signOut }])} hitSlop={8}>
          <Icon name="log-out-outline" size={22} color={colors.danger} />
        </Tap>
      </View>
      {inject === null ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.brand} /> : (
        <WebView
          source={{ uri: `https://studylim.com/${siteLang}/agency` }}
          injectedJavaScriptBeforeContentLoaded={inject}
          sharedCookiesEnabled
          onShouldStartLoadWithRequest={(req: { url: string }) => {
            if (/^https:\/\/(www\.)?studylim\.com(\/|$)/.test(req.url) || req.url.startsWith('about:') || req.url.startsWith('blob:') || req.url.includes('challenges.cloudflare.com') || req.url.startsWith('https://api.studylim.com/')) return true;
            Linking.openURL(req.url).catch(() => undefined);
            return false;
          }}
          style={{ flex: 1 }}
        />
      )}
    </SafeAreaView>
  );
}
