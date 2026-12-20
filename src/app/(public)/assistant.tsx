import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { FlatList, Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, T, Tap } from '@/components/ui';
import { askAssistant, type ChatMsg } from '@/lib/assistant';
import { waLink } from '@/lib/public';
import { colors, fonts, radius } from '@/lib/theme';
import { isRTL, t } from '@/lib/i18n';

const SUGGESTIONS = [
  t('كم تكلفة دراسة طب الأسنان في تركيا؟'),
  t('إيه أرخص جامعات خاصة في إسطنبول؟'),
  t('عايز أدرس هندسة بالإنجليزي، إيه الخيارات؟'),
  t('إيه المستندات المطلوبة للتقديم؟'),
  t('هل فيه منح لطلاب الماجستير؟'),
];

/** Inline **bold** and tappable links inside one line. */
function RichLine({ text, color }: { text: string; color: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|https?:\/\/\S+)/g).filter(Boolean);
  return (
    <Text style={{ fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 25, color, textAlign: 'auto' }}>
      {parts.map((p, i) => p.startsWith('**')
        ? <Text key={i} style={{ fontFamily: fonts.bold }}>{p.slice(2, -2)}</Text>
        : /^https?:\/\//.test(p) ? <Text key={i} style={{ color: colors.brand, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(p)}>{p}</Text>
        : <Text key={i}>{p.replace(/^#+\s*/, '')}</Text>)}
    </Text>
  );
}

function Answer({ text, mine }: { text: string; mine: boolean }) {
  const fg = mine ? '#fff' : colors.text;
  return (
    <View style={{ gap: 2 }}>
      {text.split('\n').map((line, i) => {
        const t = line.trim();
        if (!t) return <View key={i} style={{ height: 6 }} />;
        const bullet = /^([-*•]|\d+[.)])\s+/.exec(t);
        return bullet ? (
          <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
            <T color={mine ? '#fff' : colors.brand} w="bold">{/\d/.test(bullet[1]) ? bullet[1] : '•'}</T>
            <View style={{ flex: 1 }}><RichLine text={t.slice(bullet[0].length)} color={fg} /></View>
          </View>
        ) : <RichLine key={i} text={t} color={fg} />;
      })}
    </View>
  );
}

export default function Assistant() {
  const insets = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const session = useRef(`app-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const list = useRef<FlatList<ChatMsg>>(null);

  const send = async (raw = text) => {
    const q = raw.trim();
    if (!q || busy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    const history = msgs;
    setText('');
    setMsgs([...history, { role: 'user', content: q }, { role: 'assistant', content: '' }]);
    setBusy(true);
    try {
      await askAssistant(q, history, session.current, (chunk) => {
        setMsgs((m) => { const c = [...m]; c[c.length - 1] = { role: 'assistant', content: c[c.length - 1].content + chunk }; return c; });
      });
    } catch (e) {
      setMsgs((m) => { const c = [...m]; c[c.length - 1] = { role: 'assistant', content: e instanceof Error ? e.message : t('حصل خطأ، حاول تاني.') }; return c; });
    } finally { setBusy(false); }
  };

  const data = [...msgs].reverse();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }} keyboardVerticalOffset={insets.top + 56}>
      {msgs.length === 0 ? (
        <View style={s.empty}>
          <View style={s.logo}><Icon name="sparkles" size={30} color="#fff" /></View>
          <T w="bold" size={20}>{t('مساعد StudyLim الذكي')}</T>
          <T size={14} color={colors.muted} style={{ textAlign: 'center' }}>{t('اسأل عن الجامعات والتخصصات والتكاليف والمنح والتقديم — بيرد على طول.')}</T>
          <View style={{ gap: 8, marginTop: 12, alignSelf: 'stretch' }}>
            {SUGGESTIONS.map((q) => (
              <Tap key={q} onPress={() => send(q)} style={s.sugg}><Icon name="chatbubble-ellipses-outline" size={17} color={colors.brand} /><T size={14} style={{ flex: 1 }}>{q}</T></Tap>
            ))}
          </View>
        </View>
      ) : (
        <FlatList
          ref={list}
          data={data}
          inverted
          keyExtractor={(_, i) => String(data.length - i)}
          contentContainerStyle={{ padding: 12, gap: 10 }}
          keyboardDismissMode="interactive"
          renderItem={({ item, index }) => {
            const mine = item.role === 'user';
            return (
              <View style={{ alignItems: mine ? 'flex-start' : 'flex-end' }}>
                <View style={[s.bubble, mine ? s.mine : s.bot]}>
                  {item.content ? <Answer text={item.content} mine={mine} /> : <T color={colors.muted}>{t('بيكتب…')}</T>}
                </View>
                {!mine && index === 0 && !busy && item.content ? (
                  <Tap onPress={() => Linking.openURL(waLink(t('كنت بسأل مساعد التطبيق عن: {0}', msgs.filter((m) => m.role === 'user').slice(-1)[0]?.content || '')))} style={s.handoff}>
                    <Icon name="logo-whatsapp" size={16} color={colors.whatsapp} /><T size={12.5} w="medium" color={colors.whatsapp}>{t('كمّل مع مستشار على واتساب')}</T>
                  </Tap>
                ) : null}
              </View>
            );
          }}
        />
      )}
      <View style={[s.composer, { paddingBottom: 8 }]}>
        <TextInput value={text} onChangeText={setText} placeholder={t('اكتب سؤالك…')} placeholderTextColor={colors.faint} multiline style={s.input} />
        <Tap onPress={() => send()} disabled={!text.trim() || busy} style={[s.send, { opacity: text.trim() && !busy ? 1 : 0.4 }]}><Icon name="send" size={19} color="#fff" /></Tap>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 6 },
  logo: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  sugg: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  bubble: { maxWidth: '88%', borderRadius: radius.xl, paddingHorizontal: 14, paddingVertical: 10 },
  mine: { backgroundColor: colors.brand, borderBottomLeftRadius: 6 },
  bot: { backgroundColor: colors.card, borderBottomRightRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  handoff: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.successSoft },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 8, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  input: { flex: 1, minHeight: 44, maxHeight: 120, backgroundColor: colors.bg, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.regular, fontSize: 16, color: colors.text, textAlign: 'auto' },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: isRTL ? -1 : 1 }] },
});
