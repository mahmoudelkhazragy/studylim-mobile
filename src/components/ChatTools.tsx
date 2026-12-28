import { isRTL } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, TextInput, View } from 'react-native';
import { runAI, type AIMode } from '@/lib/crmQueries';
import type { Message } from '@/lib/queries';
import { colors, fonts, radius } from '@/lib/theme';
import { Sheet } from './Sheet';
import { Button, Icon, T, Tap } from './ui';

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Hold-free recorder bar: starts on mount; cancel or send. */
export function VoiceRecorder({ onCancel, onDone }: { onCancel: () => void; onDone: (uri: string, ms: number) => void }) {
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(rec, 250);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) { Alert.alert('الميكروفون', 'اسمح للتطبيق باستخدام الميكروفون من الإعدادات.'); onCancel(); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await rec.prepareToRecordAsync();
      if (!alive) return;
      rec.record();
      setReady(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    })().catch(() => { Alert.alert('تعذر بدء التسجيل'); onCancel(); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = async (send: boolean) => {
    const ms = state.durationMillis;
    try { await rec.stop(); } catch { /* already stopped */ }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    if (send && rec.uri && ms > 700) onDone(rec.uri, ms);
    else onCancel();
  };

  return (
    <View style={s.rec}>
      <Tap onPress={() => stop(false)} style={s.recBtn} hitSlop={6}><Icon name="trash-outline" size={22} color={colors.danger} /></Tap>
      <View style={s.recMid}>
        <View style={[s.dot, { opacity: ready ? 1 : 0.3 }]} />
        <T w="semibold" size={16} style={{ writingDirection: 'ltr' }}>{mmss(state.durationMillis)}</T>
        <T size={13} color={colors.muted}>{ready ? 'جاري التسجيل…' : 'تجهيز…'}</T>
      </View>
      <Tap onPress={() => stop(true)} style={s.sendBtn}><Icon name="send" size={19} color="#fff" /></Tap>
    </View>
  );
}

const MODES: { key: AIMode; label: string; icon: 'sparkles' | 'briefcase-outline' | 'happy-outline' | 'document-text-outline'; needsDraft?: boolean }[] = [
  { key: 'suggest_reply', label: 'اقترح رد', icon: 'sparkles' },
  { key: 'rewrite_professional', label: 'صياغة رسمية', icon: 'briefcase-outline', needsDraft: true },
  { key: 'rewrite_friendly', label: 'صياغة ودودة', icon: 'happy-outline', needsDraft: true },
  { key: 'summarize', label: 'لخّص المحادثة', icon: 'document-text-outline' },
];

export function AISheet({ visible, onClose, conversationId, messages, draft, onUse }: { visible: boolean; onClose: () => void; conversationId: string; messages: Message[]; draft: string; onUse: (t: string, asNote?: boolean) => void }) {
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState<AIMode | null>(null);
  const [result, setResult] = useState<{ mode: AIMode; text: string } | null>(null);

  useEffect(() => { if (!visible) { setResult(null); setHint(''); } }, [visible]);

  const go = async (mode: AIMode) => {
    if (MODES.find((m) => m.key === mode)?.needsDraft && !draft.trim()) { Alert.alert('اكتب الرسالة الأول', 'إعادة الصياغة بتشتغل على النص المكتوب في خانة الرسالة.'); return; }
    setBusy(mode);
    try {
      const text = await runAI(mode, conversationId, messages.filter((m) => !m.is_private), draft, hint);
      setResult({ mode, text });
    } catch (e) {
      Alert.alert('المساعد الذكي', e instanceof Error ? e.message : 'حاول مرة أخرى');
    } finally { setBusy(null); }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="المساعد الذكي">
      <View style={s.grid}>
        {MODES.map((m) => (
          <Tap key={m.key} onPress={() => go(m.key)} disabled={!!busy} style={[s.mode, result?.mode === m.key && { borderColor: colors.brand }]}>
            {busy === m.key ? <ActivityIndicator color={colors.brand} /> : <Icon name={m.icon} size={20} color={colors.brand} />}
            <T w="medium" size={13.5}>{m.label}</T>
          </Tap>
        ))}
      </View>
      <TextInput value={hint} onChangeText={setHint} placeholder={ui('توجيه اختياري: مثلاً اذكر منحة بيكوز ٥٠٪')} placeholderTextColor={colors.faint} style={s.hint} />
      {result ? (
        <View style={{ gap: 10, marginTop: 6 }}>
          <View style={s.result}><T size={14.5} selectable>{result.text}</T></View>
          {result.mode !== 'summarize' ? (
            <Button title="استخدم الرد" icon="arrow-down-circle-outline" onPress={() => { onUse(result.text); onClose(); }} />
          ) : (
            <Button title="حفظ كملاحظة داخلية" variant="soft" icon="lock-closed-outline" onPress={() => { onUse(`📝 ملخص:\n${result.text}`, true); onClose(); }} />
          )}
        </View>
      ) : (
        <T size={12.5} color={colors.muted} style={{ marginTop: 6 }}>الرد بيتراجع منك قبل ما يتبعت — المساعد لا يرسل شيئاً تلقائياً.</T>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  rec: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  recBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft },
  recMid: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: 22, height: 44, paddingHorizontal: 16 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: isRTL ? -1 : 1 }] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mode: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.bg, borderWidth: 1, borderColor: 'transparent' },
  hint: { marginTop: 10, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, height: 44, fontFamily: fonts.regular, fontSize: 14, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
  result: { backgroundColor: colors.brandSoft, borderRadius: radius.md, padding: 12 },
});
