import type React from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Icon, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import { lang } from '@/lib/i18n';
import { APP_CHROME } from '@/lib/webchrome';

const ALLOWED = /^https:\/\/(www\.)?studylim\.com(\/|$)/;
const STORAGE_KEY = 'sb-ozipyhqaehqwobeorqjd-auth-token';



/** A page of studylim.com inside the app. `session=1` signs the page in with the app's account (agents portal). */
export default function WebPage() {
  const { url, title, session, chrome } = useLocalSearchParams<{ url: string; title?: string; session?: string; chrome?: string }>();
  const ref = useRef<React.ComponentRef<typeof WebView>>(null);
  const [inject, setInject] = useState<string | null>(session === '1' ? null : '');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (session !== '1') return;
    supabase.auth.getSession().then(({ data }) => {
      const s = data.session ? JSON.stringify(data.session) : '';
      setInject(`try{localStorage.setItem('language','${lang}');${s ? `localStorage.setItem('${STORAGE_KEY}', ${JSON.stringify(s)});` : ''}}catch(e){};true;`);
    });
  }, [session]);

  const start = url && ALLOWED.test(url) ? url : `https://studylim.com/${lang}`;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{
        title: title || 'StudyLim',
        headerRight: () => (
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <Tap onPress={() => ref.current?.reload()} hitSlop={8}><Icon name="refresh" size={21} color={colors.brand} /></Tap>
            <Tap onPress={() => Linking.openURL(start)} hitSlop={8}><Icon name="open-outline" size={21} color={colors.brand} /></Tap>
          </View>
        ),
      }} />
      {inject === null ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.brand} /> : (
        <WebView
          ref={ref}
          source={{ uri: start }}
          injectedJavaScriptBeforeContentLoaded={inject || `try{localStorage.setItem('language','${lang}')}catch(e){};true;`}
          injectedJavaScript={chrome === '0' ? undefined : APP_CHROME}
          onLoadEnd={() => setLoading(false)}
          sharedCookiesEnabled
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(req: { url: string }) => {
            // Our site stays inside; WhatsApp, phone, mail and other sites open in their own apps.
            if (ALLOWED.test(req.url) || req.url.startsWith('about:') || req.url.includes('challenges.cloudflare.com')) return true;
            Linking.openURL(req.url).catch(() => undefined);
            return false;
          }}
          style={{ flex: 1, backgroundColor: colors.bg }}
        />
      )}
      {loading && inject !== null ? <ActivityIndicator style={{ position: 'absolute', top: 20, alignSelf: 'center' }} color={colors.brand} /> : null}
    </View>
  );
}
