import { WebView } from 'react-native-webview';
import { Linking } from 'react-native';
import { colors } from '@/lib/theme';

/** Application tracking uses the website's own tracker (by code), so it always matches what staff see. */
export default function Track() {
  return (
    <WebView
      source={{ uri: 'https://studylim.com/ar/track' }}
      injectedJavaScriptBeforeContentLoaded="try{localStorage.setItem('language','ar')}catch(e){};true;"
      onShouldStartLoadWithRequest={(req: { url: string }) => {
        if (/^https:\/\/(www\.)?studylim\.com(\/|$)/.test(req.url) || req.url.startsWith('about:') || req.url.includes('challenges.cloudflare.com')) return true;
        Linking.openURL(req.url).catch(() => undefined);
        return false;
      }}
      style={{ flex: 1, backgroundColor: colors.bg }}
    />
  );
}
