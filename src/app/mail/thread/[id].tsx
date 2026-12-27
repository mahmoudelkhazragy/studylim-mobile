import { useBottomSpace } from '@/lib/useBottomSpace';
import * as WebBrowser from 'expo-web-browser';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Badge, Card, Empty, Icon, Loading, T, Tap } from '@/components/ui';
import { openAttachment, useEmailThread, type EmailMessage } from '@/lib/email';
import { colors } from '@/lib/theme';

/** Emails are untrusted: drop scripts, inline handlers and frames before rendering. */
function safeHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<(iframe|object|embed|form)[\s\S]*?<\/\1>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}
const page = (body: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
  body{margin:0;padding:0;font-family:-apple-system,Roboto,Arial,sans-serif;font-size:15px;line-height:1.6;color:#0F2A33;word-wrap:break-word;overflow-wrap:anywhere}
  img{max-width:100%!important;height:auto!important} table{max-width:100%!important} blockquote{margin:0 0 0 8px;padding-left:8px;border-left:3px solid #ddd;color:#555}
  a{color:#006E7B}</style></head><body dir="auto">${body}
  <script>function h(){window.ReactNativeWebView.postMessage(String(Math.ceil(document.documentElement.scrollHeight)))}
  window.addEventListener('load',h);setTimeout(h,300);setTimeout(h,1200);new ResizeObserver(h).observe(document.body);</script></body></html>`;

function Body({ m }: { m: EmailMessage }) {
  const [h, setH] = useState(60);
  if (!m.body_html) return <T selectable style={{ lineHeight: 23 }}>{m.body_text || '(فاضي)'}</T>;
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html: page(safeHtml(m.body_html)) }}
      style={{ height: h, backgroundColor: 'transparent' }}
      scrollEnabled={false}
      onMessage={(e) => { const n = Number(e.nativeEvent.data); if (n > 0) setH(Math.min(n + 8, 20000)); }}
      onShouldStartLoadWithRequest={(req) => {
        if (req.url.startsWith('about:') || req.url.startsWith('data:')) return true;
        WebBrowser.openBrowserAsync(req.url).catch(() => undefined);
        return false;
      }}
      setSupportMultipleWindows={false}
    />
  );
}

function Attachments({ m }: { m: EmailMessage }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!m.attachments?.length) return null;
  return (
    <View style={{ gap: 6 }}>
      {m.attachments.map((a) => (
        <Tap key={a.id} style={s.att} onPress={async () => {
          setBusy(a.id);
          try { await WebBrowser.openBrowserAsync(await openAttachment(a.id)); } catch (e) { Alert.alert('تعذر فتح المرفق', (e as Error).message); } finally { setBusy(null); }
        }}>
          {busy === a.id ? <ActivityIndicator color={colors.brand} /> : <Icon name="attach-outline" size={20} color={colors.brand} />}
          <T size={14} numberOfLines={1} style={{ flex: 1 }}>{a.name}</T>
          {a.size ? <T size={12} color={colors.faint}>{a.size > 1048576 ? `${(a.size / 1048576).toFixed(1)}MB` : `${Math.ceil(a.size / 1024)}KB`}</T> : null}
        </Tap>
      ))}
    </View>
  );
}

export default function EmailThread() {
  const bottom = useBottomSpace(20);
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useEmailThread(id);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const msgs = q.data ?? [];
  const last = msgs[msgs.length - 1];
  const lastInbound = [...msgs].reverse().find((m) => m.direction === 'inbound');

  const compose = (m: EmailMessage, kind: 'reply' | 'all' | 'forward') =>
    router.push({ pathname: '/mail/compose', params: { conversationId: id, replyTo: m.id, mode: kind } });

  if (q.isLoading) return <Loading />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{
        title: last?.subject || 'الإيميل',
        headerRight: () => (
          <Tap onPress={() => router.push(`/chat/${id}`)} style={{ paddingHorizontal: 8 }}>
            <Icon name="chatbubbles-outline" size={22} color={colors.brand} />
          </Tap>
        ),
      }} />
      {!msgs.length ? <Empty icon="mail-open-outline" title="مفيش إيميلات في المحادثة دي" hint="ممكن تكون محادثة واتساب" /> : (
        <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: 110 }}>
          <T w="bold" size={18} style={{ paddingHorizontal: 4 }}>{msgs[0].subject || '(بدون موضوع)'}</T>
          {msgs.map((m, i) => {
            const expanded = open[m.id] ?? (i === msgs.length - 1 || i === msgs.length - 2);
            return (
              <Card key={m.id} style={{ gap: 10, padding: 14 }}>
                <Tap onPress={() => setOpen({ ...open, [m.id]: !expanded })} style={{ gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name={m.direction === 'inbound' ? 'arrow-down-circle' : 'arrow-up-circle'} size={18} color={m.direction === 'inbound' ? colors.brand : colors.success} />
                    <T w="semibold" numberOfLines={1} style={{ flex: 1 }}>{m.direction === 'inbound' ? (m.from_name || m.from_email) : `أنا (${m.account_email})`}</T>
                    <T size={12} color={colors.faint}>{new Date(m.at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</T>
                  </View>
                  {expanded ? (
                    <View style={{ gap: 1 }}>
                      <T size={12.5} color={colors.muted} style={s.ltr}>From: {m.from_email}</T>
                      <T size={12.5} color={colors.muted} style={s.ltr} numberOfLines={2}>To: {(m.to_emails || []).join(', ')}</T>
                      {m.cc_emails?.length ? <T size={12.5} color={colors.muted} style={s.ltr} numberOfLines={2}>Cc: {m.cc_emails.join(', ')}</T> : null}
                    </View>
                  ) : <T size={13} color={colors.muted} numberOfLines={1}>{(m.body_text || '').replace(/\s+/g, ' ')}</T>}
                </Tap>
                {m.send_status === 'failed' ? <Badge label={`فشل الإرسال: ${m.failure_reason || ''}`.slice(0, 120)} fg={colors.danger} bg={colors.dangerSoft} /> : null}
                {expanded ? <><Body m={m} /><Attachments m={m} /></> : null}
                {expanded ? (
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <Tap style={s.act} onPress={() => compose(m, 'reply')}><Icon name="arrow-undo-outline" size={17} color={colors.brand} /><T size={13.5} color={colors.brand} w="semibold">رد</T></Tap>
                    {(m.cc_emails?.length || (m.to_emails?.length ?? 0) > 1) ? <Tap style={s.act} onPress={() => compose(m, 'all')}><Icon name="arrow-undo-circle-outline" size={17} color={colors.brand} /><T size={13.5} color={colors.brand} w="semibold">رد على الكل</T></Tap> : null}
                    <Tap style={s.act} onPress={() => compose(m, 'forward')}><Icon name="arrow-redo-outline" size={17} color={colors.brand} /><T size={13.5} color={colors.brand} w="semibold">تحويل</T></Tap>
                  </View>
                ) : null}
              </Card>
            );
          })}
        </ScrollView>
      )}
      {lastInbound || last ? (
        <Tap style={[s.reply, { bottom }]} onPress={() => compose((lastInbound || last)!, 'reply')}>
          <Icon name="arrow-undo" size={20} color="#fff" />
          <T w="bold" color="#fff">رد</T>
        </Tap>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
  att: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: colors.bg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  act: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: colors.brandSoft },
  reply: { position: 'absolute', bottom: 24, end: 18, backgroundColor: colors.brand, borderRadius: 28, paddingHorizontal: 22, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 4, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
});
