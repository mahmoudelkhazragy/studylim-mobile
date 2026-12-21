import { useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { T } from '@/components/ui';
import { lang, t } from '@/lib/i18n';
import { colors } from '@/lib/theme';

/** Cloudflare Turnstile (the website's anti-spam check), rendered on the studylim.com origin. */
const SITE_KEY = '0x4AAAAAAGoxLuCZvQZwuQiB';

export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const [failed, setFailed] = useState(false);
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;padding:0;background:transparent;display:flex;justify-content:center}</style>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=ready&render=explicit" async defer></script></head>
<body><div id="w"></div><script>
function send(o){window.ReactNativeWebView.postMessage(JSON.stringify(o))}
function ready(){turnstile.render('#w',{sitekey:'${SITE_KEY}',language:'${lang}',theme:'${colors.isDark ? 'dark' : 'light'}',
callback:function(t){send({token:t})},'expired-callback':function(){send({token:null})},'error-callback':function(){send({error:true})}})}
</script></body></html>`;
  return (
    <View style={{ height: 72, alignItems: 'center', justifyContent: 'center' }}>
      <WebView
        source={{ html, baseUrl: 'https://studylim.com/' }}
        originWhitelist={['*']}
        style={{ width: 310, height: 70, backgroundColor: 'transparent' }}
        scrollEnabled={false}
        javaScriptEnabled
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data) as { token?: string | null; error?: boolean };
            if (m.error) { setFailed(true); onToken(null); } else onToken(m.token ?? null);
          } catch { /* ignore */ }
        }}
      />
      {failed ? <T size={12} color={colors.danger}>{t('تعذر التحقق، جرّب تاني أو كلّمنا على واتساب.')}</T> : null}
    </View>
  );
}
