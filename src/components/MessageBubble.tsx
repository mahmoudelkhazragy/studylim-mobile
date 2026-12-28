import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { memo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Icon, T, Tap } from './ui';
import { timeOnly } from '@/lib/format';
import type { Message } from '@/lib/queries';
import { colors, radius } from '@/lib/theme';

const isVoice = (m: Message) => m.content_type === 'ptt' || m.content_type === 'audio' || !!m.metadata?.media?.mimetype?.includes('audio');
const isImage = (m: Message) => m.content_type === 'image' || !!m.metadata?.media?.mimetype?.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(m.attachments?.[0]?.file_name || m.attachments?.[0]?.url || '');
const isDoc = (m: Message) => m.content_type === 'document' || !!m.metadata?.media?.mimetype?.startsWith('application/') || (!!m.attachments?.length && !isImage(m) && !isVoice(m));
const PLACEHOLDER = /^\[(صورة|image|رسالة صوتية|voice|audio|ملف|document|مستند|فيديو|video|sticker|ملصق)[^\]]*\]$/i;

function StatusTick({ status }: { status: string | null }) {
  if (status === 'failed') return <Icon name="alert-circle" size={14} color="#FFB4B4" />;
  if (status === 'pending') return <Icon name="time-outline" size={13} color="rgba(255,255,255,0.75)" />;
  if (status === 'read') return <Icon name="checkmark-done" size={15} color="#7FD4FF" />;
  if (status === 'delivered') return <Icon name="checkmark-done" size={15} color="rgba(255,255,255,0.8)" />;
  return <Icon name="checkmark" size={14} color="rgba(255,255,255,0.8)" />;
}

export function Voice({ url, outgoing, seconds }: { url: string; outgoing: boolean; seconds?: number }) {
  const player = useAudioPlayer(url);
  const st = useAudioPlayerStatus(player);
  const dur = st.duration || seconds || 0;
  const pos = st.currentTime || 0;
  const pct = dur ? Math.min(1, pos / dur) : 0;
  const fg = outgoing ? '#fff' : colors.brand;
  const fmt = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 200 }}>
      <Tap
        onPress={() => {
          if (st.playing) player.pause();
          else { if (st.didJustFinish || (dur && pos >= dur - 0.2)) player.seekTo(0); player.play(); }
        }}
        style={[s.play, { backgroundColor: outgoing ? 'rgba(255,255,255,0.2)' : colors.brandSoft }]}
      >
        <Icon name={st.playing ? 'pause' : 'play'} size={20} color={fg} />
      </Tap>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: outgoing ? 'rgba(255,255,255,0.3)' : colors.border, overflow: 'hidden' }}>
          <View style={{ height: 4, width: `${pct * 100}%`, backgroundColor: fg }} />
        </View>
        <T size={11.5} color={outgoing ? 'rgba(255,255,255,0.8)' : colors.muted} style={{ lineHeight: 16 }}>{fmt(st.playing || pos ? pos : dur)}</T>
      </View>
    </View>
  );
}

function MessageBubbleBase({ m, onRetry, onLongPress, translation }: { m: Message; onRetry?: (m: Message) => void; onLongPress?: (m: Message) => void; translation?: string }) {
  const [zoom, setZoom] = useState(false);
  if (m.sender_type === 'system') {
    return <View style={s.system}><T size={12.5} color={colors.muted}>{m.content}</T></View>;
  }
  const out = m.sender_type === 'agent' || m.sender_type === 'bot';
  const note = !!m.is_private;
  const media = m._media;
  const text = (m.content || '').trim();
  const showText = !!text && !(media && PLACEHOLDER.test(text));
  const bg = note ? colors.note : out ? colors.bubbleOut : colors.bubbleIn;
  const fg = note ? colors.text : out ? '#fff' : colors.text;
  const meta = note ? colors.muted : out ? 'rgba(255,255,255,0.75)' : colors.faint;

  return (
    <View style={[s.wrap, { alignItems: out ? 'flex-end' : 'flex-start' }]}>
      <Pressable onLongPress={onLongPress ? () => onLongPress(m) : undefined} delayLongPress={350} style={[s.bubble, { backgroundColor: bg }, out ? s.out : s.in, note && { borderWidth: 1, borderColor: colors.noteBorder }]}>
        {note ? <View style={s.noteHead}><Icon name="lock-closed" size={12} color={colors.warning} /><T size={11.5} w="semibold" color={colors.warning} style={{ lineHeight: 16 }}>ملاحظة داخلية</T></View> : null}
        {m.sender_type === 'bot' ? <T size={11.5} w="semibold" color="rgba(255,255,255,0.8)" style={{ lineHeight: 16 }}>🤖 رد تلقائي</T> : null}

        {media && isVoice(m) ? <Voice url={media} outgoing={out} seconds={m.metadata?.media?.seconds} /> : null}
        {media && isImage(m) ? (
          <Tap onPress={() => setZoom(true)} haptic={false}>
            <Image source={{ uri: media }} style={s.image} contentFit="cover" transition={150} />
          </Tap>
        ) : null}
        {media && isDoc(m) && !isImage(m) && !isVoice(m) ? (
          <Tap onPress={() => WebBrowser.openBrowserAsync(media)} style={[s.doc, { backgroundColor: out ? 'rgba(255,255,255,0.14)' : colors.bg }]}>
            <Icon name="document-text" size={26} color={out ? '#fff' : colors.brand} />
            <T size={13.5} w="medium" color={fg} numberOfLines={2} style={{ flex: 1 }}>{m.metadata?.media?.fileName || m.attachments?.[0]?.file_name || m.attachments?.[0]?.name || 'مستند'}</T>
            <Icon name="open-outline" size={18} color={out ? '#fff' : colors.muted} />
          </Tap>
        ) : null}
        {!media && (isVoice(m) || isImage(m) || isDoc(m)) && !showText ? (
          <T size={14} color={meta}>{isVoice(m) ? '🎤 رسالة صوتية غير متاحة' : isImage(m) ? '📷 صورة غير متاحة' : '📎 ملف غير متاح'}</T>
        ) : null}

        {m.metadata?.transcript ? (
          <View style={[s.transcript, { borderColor: out ? 'rgba(255,255,255,0.3)' : colors.border }]}>
            <T size={11} w="semibold" color={meta} style={{ lineHeight: 15 }}>📝 نص الرسالة الصوتية</T>
            <T raw size={14} color={fg} selectable>{m.metadata.transcript}</T>
          </View>
        ) : null}
        {showText ? <T raw size={15.5} color={fg} selectable style={{ lineHeight: 24 }}>{text}</T> : null}
        {translation ? (
          <View style={[s.transcript, { borderColor: out ? 'rgba(255,255,255,0.3)' : colors.border }]}>
            <T size={11} w="semibold" color={meta} style={{ lineHeight: 15 }}>🌐 الترجمة</T>
            <T raw size={14.5} color={fg} selectable style={{ lineHeight: 22 }}>{translation}</T>
          </View>
        ) : null}

        <View style={s.meta}>
          <T size={11} color={meta} style={{ lineHeight: 14 }}>{timeOnly(m.created_at)}</T>
          {out && !note ? <StatusTick status={m.status} /> : null}
        </View>
        {out && m.status === 'failed' && onRetry ? (
          <Tap onPress={() => onRetry(m)} style={s.retry}>
            <Icon name="refresh" size={14} color="#fff" />
            <T size={12} w="semibold" color="#fff" style={{ lineHeight: 16 }}>فشل الإرسال · إعادة</T>
          </Tap>
        ) : null}
      </Pressable>

      {zoom && media ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setZoom(false)} statusBarTranslucent>
          <Pressable style={s.viewer} onPress={() => setZoom(false)}>
            <Image source={{ uri: media }} style={{ width: '100%', height: '80%' }} contentFit="contain" />
            <View style={s.close}><Icon name="close" size={26} color="#fff" /></View>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

export const MessageBubble = memo(MessageBubbleBase, (a, b) => a.m.id === b.m.id && a.m.status === b.m.status && a.m._media === b.m._media && a.m.content === b.m.content && a.m.metadata?.transcript === b.m.metadata?.transcript && a.translation === b.translation && a.onLongPress === b.onLongPress);

export function DaySeparator({ label }: { label: string }) {
  return <View style={s.day}><T size={12} w="medium" color={colors.muted} style={{ lineHeight: 18 }}>{label}</T></View>;
}

const s = StyleSheet.create({
  transcript: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, marginTop: 2, gap: 2 },
  wrap: { paddingHorizontal: 12, marginVertical: 3 },
  bubble: { maxWidth: '82%', minWidth: 76, borderRadius: radius.xl, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, gap: 4, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  out: { borderBottomLeftRadius: 6 },
  in: { borderBottomRightRadius: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  image: { width: 230, height: 230, borderRadius: radius.md, backgroundColor: '#0001' },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.md, minWidth: 210 },
  play: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.danger, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginTop: 4 },
  system: { alignSelf: 'center', backgroundColor: colors.chip, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, marginVertical: 6 },
  day: { alignSelf: 'center', backgroundColor: colors.chip, paddingHorizontal: 12, paddingVertical: 3, borderRadius: radius.pill, marginVertical: 10 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', top: 48, right: 20 },
});
