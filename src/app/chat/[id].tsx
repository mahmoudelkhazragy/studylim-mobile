import { ui } from '@/lib/uiText';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Alert, FlatList, Linking, Modal, StyleSheet, TextInput, View } from 'react-native';
import { AISheet, VoiceRecorder } from '@/components/ChatTools';
import { ActionSheet, StaffPicker } from '@/components/Sheet';
import { useAssignConversation, useMarkUnread, useStaffName } from '@/lib/crmQueries';
import { isMediaMessage, resendMedia, sendMedia, type Picked } from '@/lib/media';
import { useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Sheet } from '@/components/Sheet';
import { DOC_TYPES, hasAttachment, useAssignChatDocument, useTranscribe } from '@/lib/docs';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DaySeparator, MessageBubble } from '@/components/MessageBubble';
import { Avatar, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { STAGE_BAR_SPACE, StageBar } from '@/components/StageBar';
import { CannedSheet } from '@/components/Canned';
import { useAuth } from '@/lib/auth';
import { contactName, stageOf } from '@/lib/crm';
import { dayKey, dayLabel, digitsOnly, realPhone } from '@/lib/format';
import { useCannedResponses, useConversation, useConversationActions, useMarkRead, useMessages, useSendMessage, type Message } from '@/lib/queries';
import { colors, fonts, radius } from '@/lib/theme';
import { customerLang, intentLabel, isArabicText, LANG_NAMES, summarySlots, translateTexts, useConversationAI, useMessageTranslations, type TransLang } from '@/lib/chatAI';
import { lang as appLang, isRTL } from '@/lib/i18n';
import { cannedVoiceFile } from '@/lib/cannedVoice';
import { useFlag } from '@/lib/flags';
import { track } from '@/lib/analytics';

type Item = { kind: 'msg'; m: Message } | { kind: 'day'; key: string; label: string };

export default function ChatRoute() {
  const { id, draft: initialDraft } = useLocalSearchParams<{ id: string; draft?: string }>();
  return <ChatView id={id} initialDraft={typeof initialDraft === 'string' ? initialDraft : undefined} />;
}

/** The conversation screen. `embedded` = shown inside the inbox on a wide screen (iPad), with its own header bar. */
export function ChatView({ id, embedded, initialDraft, topOffset, onSent }: { id: string; embedded?: boolean; initialDraft?: string; topOffset?: number; onSent?: () => void }) {
  const { userId } = useAuth();
  const insets = useSafeAreaInsets();
  const conv = useConversation(id);
  const msgs = useMessages(id);
  const send = useSendMessage(id);
  const markRead = useMarkRead(id);
  const { setStatus } = useConversationActions(id);
  // An offer composed elsewhere (e.g. from an agent's profile) opens here for review before sending.
  const [text, setText] = useState(initialDraft || '');
  const [note, setNote] = useState(false);
  const [canned, setCanned] = useState(false);
  const [attach, setAttach] = useState(false);
  const [menu, setMenu] = useState(false);
  const [ai, setAi] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [find, setFind] = useState('');
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const qc = useQueryClient();
  const assign = useAssignConversation(id, conv.data?.lead_id);
  const markUnread = useMarkUnread(id);
  const staffName = useStaffName();
  const [msgMenu, setMsgMenu] = useState<Message | null>(null);
  const [docFor, setDocFor] = useState<Message | null>(null);
  const transcribe = useTranscribe(id);
  const assignDoc = useAssignChatDocument(id, conv.data?.lead_id);

  // AI helpers (each behind a feature flag so it can be switched off from the database)
  const botOn = useFlag('chat_bot_suggestion');
  const sumOn = useFlag('chat_summary');
  const trOn = useFlag('chat_translate');
  const lastInbound = (msgs.data || []).find((m) => m.sender_type === 'contact' && !m.is_private);
  const lastOut = (msgs.data || []).find((m) => (m.sender_type === 'agent' || m.sender_type === 'bot') && !m.is_private);
  const aiInfo = useConversationAI(id, botOn || sumOn, lastInbound?.created_at);
  const [showTr, setShowTr] = useState(true);
  const trans = useMessageTranslations(id, msgs.data, trOn && showTr, appLang);
  const [asked, setAsked] = useState<Record<string, string>>({}); // messages translated by hand, into any language
  const [askLang, setAskLang] = useState<{ m: Message | null } | null>(null); // m = a message in the chat, null = the text being written
  const custLang = customerLang(aiInfo.data?.summary?.language, trans.data?.lang);
  const [hiddenDraft, setHiddenDraft] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [beforeTr, setBeforeTr] = useState<string | null>(null);
  const draft = aiInfo.data?.draft;
  const draftText = (draft?.messages || []).filter(Boolean).join('\n\n');
  // hide the bot's proposal once someone replied after it, or when the composer already has text
  const showDraft = botOn && !!draftText && !note && !text.trim() && hiddenDraft !== draft?.id
    && !(lastOut && draft && lastOut.created_at > draft.at);
  const canTranslateOut = trOn && !note && text.trim().length > 1;
  // Known and different from what he is writing in: one tap. Otherwise he picks the language.
  const outLang = custLang && !(custLang === 'ar' && isArabicText(text)) ? custLang : null;

  const translateMessage = async (m: Message, to: TransLang) => {
    const body = (m.content || '').trim() || m.metadata?.transcript || '';
    if (!body) return;
    setAsked((a) => ({ ...a, [m.id]: '…' }));
    try {
      const [r] = await translateTexts([{ id: m.id, text: body }], to);
      if (!r?.text?.trim()) throw new Error('حاول مرة أخرى');
      setAsked((a) => ({ ...a, [m.id]: r.text.trim() }));
      track('chat_translate_message', { lang: to }, 'chat');
    } catch (e) {
      setAsked((a) => { const n = { ...a }; delete n[m.id]; return n; });
      Alert.alert('تعذرت الترجمة', e instanceof Error ? e.message : '');
    }
  };

  const [beforeLang, setBeforeLang] = useState<TransLang | null>(null);
  const translateOut = async (to: TransLang | null = outLang) => {
    if (translating) return;
    if (!to) { setAskLang({ m: null }); return; }
    setTranslating(true);
    try {
      const [r] = await translateTexts([{ id: 'draft', text }], to);
      if (r?.text?.trim()) { setBeforeTr(text); setBeforeLang(to); setText(r.text.trim()); track('chat_translate_out', { lang: to }, 'chat'); }
    } catch (e) {
      Alert.alert('تعذرت الترجمة', e instanceof Error ? e.message : '');
    } finally { setTranslating(false); }
  };

  const c = conv.data;
  const name = c ? contactName(c) : '';
  const phone = realPhone(c?.inbox_contacts?.phone);
  const stage = c?.leads?.status ? stageOf(c.leads.status) : null;
  const disconnected = !!c?.whatsapp_connections?.status && c.whatsapp_connections.status !== 'connected';

  useEffect(() => {
    if (c && c.unread_count > 0) markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id, c?.unread_count]);

  // Newest first + a day chip after the last message of each day (inverted list).
  const items = useMemo<Item[]>(() => {
    const needle = find.trim();
    const list = (msgs.data || []).filter((m) => !needle || (m.content || '').includes(needle));
    const out: Item[] = [];
    list.forEach((m, i) => {
      out.push({ kind: 'msg', m });
      const next = list[i + 1];
      if (!next || dayKey(next.created_at) !== dayKey(m.created_at)) out.push({ kind: 'day', key: `d-${m.id}`, label: dayLabel(m.created_at) });
    });
    return out;
  }, [msgs.data, find]);

  const doSend = (body = text) => {
    const t = body.trim();
    if (!t) return;
    if (/\[[^\]\n]{2,40}\]/.test(t)) {
      Alert.alert('أكمل الفراغات', 'الرد فيه خانات بين أقواس [ ] لازم تتملي قبل الإرسال.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setText('');
    if (!note) onSent?.();
    send.mutate({ text: t, isPrivate: note }, {
      onError: (e) => Alert.alert('لم تُرسل الرسالة', e instanceof Error ? e.message : 'حاول مرة أخرى'),
    });
  };

  const upload = async (p: Picked, caption = '') => {
    if (!phone) { Alert.alert('لا يوجد رقم', 'المحادثة دي مالهاش رقم واتساب.'); return; }
    setUploading(p.kind === 'audio' ? 'جاري إرسال الرسالة الصوتية…' : p.kind === 'image' ? 'جاري رفع الصورة…' : 'جاري رفع الملف…');
    try {
      await sendMedia(id, phone, p, caption);
      onSent?.();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (e) {
      Alert.alert('لم يُرسل الملف', e instanceof Error ? e.message : 'حاول مرة أخرى');
    } finally {
      setUploading(null);
      qc.invalidateQueries({ queryKey: ['messages', id] });
    }
  };

  const pickImage = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { Alert.alert('الكاميرا', 'اسمح للتطبيق باستخدام الكاميرا من الإعدادات.'); return; }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.75 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    const caption = text.trim();
    setText('');
    upload({ uri: a.uri, name: a.fileName || `photo-${Date.now()}.jpg`, mime: a.mimeType || 'image/jpeg', kind: 'image' }, caption);
  };

  const pickDoc = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    if ((a.size || 0) > 25 * 1024 * 1024) { Alert.alert('الملف كبير', 'الحد الأقصى ٢٥ ميجا.'); return; }
    const mime = a.mimeType || 'application/octet-stream';
    upload({ uri: a.uri, name: a.name, mime, kind: mime.startsWith('image/') ? 'image' : 'document' });
  };

  const onVoice = (uri: string) => {
    setRecording(false);
    const ext = uri.split('.').pop()?.toLowerCase() || 'm4a';
    upload({ uri, name: `voice-${Date.now()}.${ext}`, mime: ext === 'webm' ? 'audio/webm' : ext === 'caf' ? 'audio/x-caf' : 'audio/mp4', kind: 'audio' });
  };

  const resolved = c?.status === 'resolved';
  const retry = React.useCallback((m: Message) => {
    if (isMediaMessage(m)) {
      if (!phone) return;
      setUploading('جاري إعادة إرسال الملف…');
      resendMedia(m, phone)
        .catch((e) => Alert.alert('لم يُرسل الملف', e instanceof Error ? e.message : ''))
        .finally(() => { setUploading(null); qc.invalidateQueries({ queryKey: ['messages', id] }); });
    } else {
      send.mutate({ text: m.content || '', isPrivate: false }, { onError: (e) => Alert.alert('لم تُرسل الرسالة', e instanceof Error ? e.message : '') });
    }
  }, [phone, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const onLong = React.useCallback((m: Message) => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined); setMsgMenu(m); }, []);
  const mm = msgMenu;
  const mmVoice = !!mm && (mm.content_type === 'ptt' || mm.content_type === 'audio' || !!mm.metadata?.media?.mimetype?.includes('audio'));

  const headerTitle = () => (
    <Tap onPress={() => c?.lead_id && router.push(`/lead/${c.lead_id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: embedded ? 420 : 230 }} haptic={false}>
      <Avatar name={name || '؟'} size={36} />
      <View style={{ flexShrink: 1 }}>
        <T w="semibold" size={15.5} numberOfLines={1} style={{ lineHeight: 22 }}>{name || '…'}</T>
        <T size={12} color={colors.muted} numberOfLines={1} style={{ lineHeight: 16 }}>{[stage?.label, c?.assignee_id ? staffName(c.assignee_id) : null].filter(Boolean).join(' · ') || (phone ? `+${phone}` : '')}</T>
      </View>
    </Tap>
  );
  const headerRight = () => (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
      {phone ? <Tap onPress={() => Linking.openURL(`tel:+${phone}`)} hitSlop={8}><Icon name="call-outline" size={22} color={colors.brand} /></Tap> : null}
      {phone ? <Tap onPress={() => Linking.openURL(`https://wa.me/${phone}`)} hitSlop={8}><Icon name="logo-whatsapp" size={22} color={colors.whatsapp} /></Tap> : null}
      {c?.inbox_channels?.channel_type === 'email' ? <Tap onPress={() => router.push(`/mail/thread/${id}`)} hitSlop={8}><Icon name="mail-open-outline" size={22} color={colors.brand} /></Tap> : null}
      <Tap onPress={() => setMenu(true)} hitSlop={8}><Icon name="ellipsis-vertical" size={22} color={colors.brand} /></Tap>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.chatBg }}>
      {embedded ? (
        <View style={s.embHead}>
          {headerTitle()}
          <View style={{ flex: 1 }} />
          {headerRight()}
        </View>
      ) : <Stack.Screen options={{ headerTitle, headerRight }} />}

      {disconnected ? (
        <View style={s.warn}>
          <Icon name="warning" size={16} color={colors.danger} />
          <T size={13} color={colors.danger} style={{ flex: 1 }}>رقم واتساب الخاص بالمحادثة مفصول، الرسائل لن تصل حتى يُعاد ربطه.</T>
        </View>
      ) : null}
      {c?.status === 'resolved' ? (
        <View style={[s.warn, { backgroundColor: colors.successSoft }]}>
          <Icon name="checkmark-circle" size={16} color={colors.success} />
          <T size={13} color={colors.success} style={{ flex: 1 }}>تم حل المحادثة، وتفتح تلقائياً لو الطالب كتب تاني.</T>
        </View>
      ) : null}

      {findOpen ? (
        <View style={s.findBar}>
          <View style={{ flex: 1 }}><SearchBar value={find} onChange={setFind} placeholder="ابحث داخل المحادثة" /></View>
          <Tap onPress={() => { setFindOpen(false); setFind(''); }} hitSlop={8}><T w="semibold" color={colors.brand}>إلغاء</T></Tap>
        </View>
      ) : null}

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={insets.top + 56 + (topOffset ?? (embedded ? 49 : 0))}>
        {c?.lead_id && c.leads ? <StageBar leadId={c.lead_id} status={c.leads.status} /> : null}
        {msgs.isLoading ? <Loading /> : (
          <FlatList
            data={items}
            inverted
            keyExtractor={(it) => (it.kind === 'msg' ? it.m.id : it.key)}
            renderItem={({ item }) => item.kind === 'day'
              ? <DaySeparator label={item.label} />
              : <MessageBubble m={item.m} onRetry={retry} onLongPress={onLong} translation={asked[item.m.id] || (showTr ? trans.data?.map[item.m.id] : undefined)} />}
            contentContainerStyle={{ paddingTop: 10, paddingBottom: 10 + (c?.lead_id ? STAGE_BAR_SPACE : 0) /* upside-down list: this is the top */ }}
            ListEmptyComponent={/* the list turns this View over itself, each system in its own way */ <View><Empty icon="chatbubble-ellipses-outline" title="لا توجد رسائل بعد" /></View>}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            windowSize={11}
          />
        )}

        {c && !c.assignee_id ? (
          <View style={s.claim}>
            <Icon name="person-add-outline" size={18} color={colors.warning} />
            <T size={13.5} color={colors.text} style={{ flex: 1 }}>المحادثة بدون مسؤول</T>
            <Tap onPress={() => assign.mutate(userId, { onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined), onError: (e) => Alert.alert('تعذر الاستلام', e instanceof Error ? e.message : '') })} style={s.claimBtn}><T w="semibold" size={13} color="#fff" style={{ lineHeight: 18 }}>استلمها</T></Tap>
          </View>
        ) : null}
        <View style={[s.composer, { paddingBottom: Math.max(insets.bottom, 8) }, note && { backgroundColor: colors.note }]}>
          {note ? <T size={12} w="semibold" color={colors.warning} style={{ marginHorizontal: 6 }}>ملاحظة داخلية — لن تصل للطالب</T> : null}
          {uploading || transcribe.isPending || assignDoc.isPending ? (
            <View style={s.uploading}><ActivityIndicator color={colors.brand} size="small" /><T size={13} color={colors.muted}>{uploading || (transcribe.isPending ? 'جاري تحويل الصوت لنص…' : 'جاري حفظ المستند…')}</T></View>
          ) : null}
          {showDraft ? (
            <View style={s.draft}>
              <Tap style={{ flex: 1, gap: 2 }} onPress={() => {
                setText(draftText); track('chat_bot_draft_used', { handoff: !!draft?.handoff }, 'chat');
                setTimeout(() => inputRef.current?.focus(), 200);
              }}>
                <T size={11.5} w="semibold" color={colors.brand} style={{ lineHeight: 16 }}>{draft?.handoff ? '🤖 البوت حوّلها لك — رده المقترح (اضغط للتعديل)' : '🤖 رد البوت المقترح (اضغط للتعديل)'}</T>
                <T raw size={13.5} numberOfLines={2} style={{ lineHeight: 20 }}>{draftText}</T>
              </Tap>
              <Tap hitSlop={8} onPress={() => { setHiddenDraft(draft?.id || null); track('chat_bot_draft_dismissed', {}, 'chat'); }}><Icon name="close" size={18} color={colors.muted} /></Tap>
            </View>
          ) : null}
          {beforeTr && text.trim() ? (
            <Tap style={s.undoTr} onPress={() => { setText(beforeTr); setBeforeTr(null); }}>
              <Icon name="arrow-undo-outline" size={14} color={colors.brand} />
              <T size={12} color={colors.brand} style={{ lineHeight: 16 }}>اترجمت لـ{beforeLang ? LANG_NAMES[beforeLang] : ''} · رجوع للنص الأصلي</T>
            </Tap>
          ) : null}
          {recording ? <VoiceRecorder onCancel={() => setRecording(false)} onDone={onVoice} /> : (
            <View style={s.row}>
              {!note ? <Tap onPress={() => setAttach(true)} style={s.tool} hitSlop={4}><Icon name="add-circle-outline" size={26} color={colors.brand} /></Tap> : null}
              {!text.trim() ? <Tap onPress={() => setCanned(true)} style={s.tool} hitSlop={4}><Icon name="flash-outline" size={22} color={colors.brand} /></Tap> : null}
              {canTranslateOut ? (
                <Tap onPress={() => translateOut()} onLongPress={() => setAskLang({ m: null })} style={s.tool} hitSlop={4} accessibilityLabel="ترجمة">
                  {translating ? <ActivityIndicator size="small" color={colors.brand} /> : <Icon name="language-outline" size={22} color={colors.brand} />}
                </Tap>
              ) : null}
              <Tap onPress={() => setAi(true)} style={s.tool} hitSlop={4}><Icon name="sparkles-outline" size={21} color={colors.gold} /></Tap>
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={setText}
                placeholder={ui(note ? 'ملاحظة للفريق…' : 'اكتب رسالة…')}
                placeholderTextColor={colors.faint}
                multiline
                style={s.input}
              />
              {text.trim() || note ? (
                <Tap onPress={() => doSend()} disabled={!text.trim()} style={[s.send, { opacity: text.trim() ? 1 : 0.4 }, note && { backgroundColor: colors.warning }]}>
                  <Icon name="send" size={19} color="#fff" />
                </Tap>
              ) : (
                <Tap onPress={() => setRecording(true)} disabled={!!uploading} style={s.send}>
                  <Icon name="mic" size={21} color="#fff" />
                </Tap>
              )}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      <ActionSheet
        visible={!!mm}
        onClose={() => setMsgMenu(null)}
        title="الرسالة"
        actions={[
          { icon: 'copy-outline', label: 'نسخ النص', hidden: !mm?.content?.trim(), onPress: () => { Clipboard.setStringAsync(mm?.content || ''); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); } },
          { icon: 'language-outline', label: 'ترجم الرسالة', hint: `لـ${LANG_NAMES[appLang]}`, hidden: !trOn || !(mm?.content?.trim() || mm?.metadata?.transcript), onPress: () => mm && translateMessage(mm, appLang) },
          { icon: 'globe-outline', label: 'ترجمها للغة تانية', hidden: !trOn || !(mm?.content?.trim() || mm?.metadata?.transcript), onPress: () => setAskLang({ m: mm }) },
          { icon: 'arrow-undo-outline', label: 'استخدمه كرد', hint: 'ينسخ النص في خانة الكتابة لتعديله', hidden: !mm?.content?.trim() || mm?.sender_type === 'contact', onPress: () => { setText(mm?.content || ''); setTimeout(() => inputRef.current?.focus(), 250); } },
          { icon: 'refresh', label: 'إعادة الإرسال', hidden: mm?.status !== 'failed', onPress: () => mm && retry(mm) },
          { icon: 'information-circle-outline', label: 'سبب الفشل', hidden: mm?.status !== 'failed' || !(mm?.metadata?.error_detail || mm?.metadata?.error), onPress: () => Alert.alert('سبب الفشل', mm?.metadata?.error_detail || mm?.metadata?.error || '', [{ text: 'نسخ', onPress: () => { Clipboard.setStringAsync(mm?.metadata?.error_detail || mm?.metadata?.error || ''); } }, { text: 'تمام' }]) },
          { icon: 'text-outline', label: mm?.metadata?.transcript ? 'إعادة التحويل لنص' : 'تحويل الصوت لنص', hidden: !mmVoice || !mm?._media, onPress: () => mm && transcribe.mutate(mm, { onError: (e) => Alert.alert('تحويل الصوت', e instanceof Error ? e.message : '') }) },
          { icon: 'folder-open-outline', label: 'حفظ في مستندات العميل', hint: c?.lead_id ? 'جواز سفر، شهادة، كشف درجات…' : 'المحادثة مش مربوطة بعميل', hidden: !mm || !hasAttachment(mm) || mmVoice || !c?.lead_id, onPress: () => setDocFor(mm) },
        ]}
      />

      <Sheet visible={summaryOpen} onClose={() => setSummaryOpen(false)} title="ملخص المحادثة">
        {aiInfo.data?.summary?.text ? (
          <View style={{ gap: 12 }}>
            <T size={15} style={{ lineHeight: 24 }}>{aiInfo.data.summary.text}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {aiInfo.data.summary.intent ? <View style={s.pill}><T size={12.5} w="medium">{intentLabel(aiInfo.data.summary.intent)}</T></View> : null}
              {aiInfo.data.summary.score != null ? <View style={s.pill}><T size={12.5} w="medium">جدية العميل: {aiInfo.data.summary.score}/100</T></View> : null}
              {custLang ? <View style={s.pill}><T size={12.5} w="medium">لغته: {LANG_NAMES[custLang]}</T></View> : null}
            </View>
            {summarySlots(aiInfo.data.summary.slots).map((x) => (
              <View key={x.label} style={s.slotRow}><T size={13.5} color={colors.muted}>{x.label}</T><T size={13.5} w="medium" style={{ flexShrink: 1, textAlign: 'left' }}>{x.value}</T></View>
            ))}
            <T size={11.5} color={colors.faint}>آخر تحديث من البوت: {dayLabel(aiInfo.data.summary.at)}</T>
          </View>
        ) : <T color={colors.muted}>البوت لسه ما كتبش ملخص للمحادثة دي. استخدم ✨ واختار «تلخيص» لو محتاجه دلوقتي.</T>}
      </Sheet>

      <Sheet visible={!!docFor} onClose={() => setDocFor(null)} title="نوع المستند">
        {DOC_TYPES.map((d) => (
          <Tap key={d.value} style={s.docRow} onPress={() => {
            const m = docFor; setDocFor(null);
            if (m) assignDoc.mutate({ m, docType: d.value }, {
              onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
              onError: (e) => Alert.alert('تعذر الحفظ', e instanceof Error ? e.message : ''),
            });
          }}>
            <Icon name="document-text-outline" size={20} color={colors.brand} />
            <T size={15} style={{ flex: 1 }}>{d.label}</T>
          </Tap>
        ))}
      </Sheet>

      <ActionSheet
        visible={attach}
        onClose={() => setAttach(false)}
        title="إرفاق"
        actions={[
          { icon: 'school-outline', label: 'إرسال عرض برامج', hint: 'اختار برامج وابعتها PDF أو رسالة', onPress: () => router.push({ pathname: '/offer/[conversationId]', params: { conversationId: id } }) },
          { icon: 'camera-outline', label: 'الكاميرا', onPress: () => pickImage(true) },
          { icon: 'image-outline', label: 'صورة من المعرض', hint: text.trim() ? 'النص المكتوب هيتبعت كتعليق على الصورة' : undefined, onPress: () => pickImage(false) },
          { icon: 'document-attach-outline', label: 'ملف أو مستند', hint: 'PDF، Word، صور… حتى ٢٥ ميجا', onPress: pickDoc },
        ]}
      />

      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        title={name}
        actions={[
          { icon: resolved ? 'refresh' : 'checkmark-done-circle-outline', label: resolved ? 'إعادة فتح المحادثة' : 'تم الحل', color: resolved ? undefined : colors.success, onPress: () => setStatus.mutate(resolved ? 'open' : 'resolved') },
          { icon: 'person-add-outline', label: 'استلام المحادثة', hidden: c?.assignee_id === userId, onPress: () => assign.mutate(userId, { onError: (e) => Alert.alert('تعذر الاستلام', e instanceof Error ? e.message : '') }) },
          { icon: 'swap-horizontal-outline', label: 'تحويل لزميل', hint: c?.assignee_id ? `المسؤول الحالي: ${staffName(c.assignee_id)}` : 'بدون مسؤول', onPress: () => setTransfer(true) },
          { icon: 'person-circle-outline', label: 'ملف العميل', hidden: !c?.lead_id, onPress: () => router.push(`/lead/${c!.lead_id}`) },
          { icon: 'information-circle-outline', label: 'تفاصيل المحادثة', hint: 'الوسوم، الأولوية، البوت، رقم الرد، الملاحظات', onPress: () => router.push(`/conversation/${id}`) },
          { icon: 'reader-outline', label: 'ملخص البوت للمحادثة', hint: aiInfo.data?.summary ? intentLabel(aiInfo.data.summary.intent) || undefined : 'لسه مفيش ملخص', hidden: !sumOn, onPress: () => { setSummaryOpen(true); track('chat_summary_open', {}, 'chat'); } },
          { icon: 'language-outline', label: showTr ? 'إيقاف الترجمة التلقائية' : 'تشغيل الترجمة التلقائية', hint: 'رسايل العميل ورسايلنا المكتوبة بلغة تانية', hidden: !trOn, onPress: () => setShowTr(!showTr) },
          { icon: 'search-outline', label: 'بحث في المحادثة', onPress: () => setFindOpen(true) },
          { icon: note ? 'chatbubble-outline' : 'lock-closed-outline', label: note ? 'وضع الرسائل العادية' : 'كتابة ملاحظة داخلية', onPress: () => setNote(!note) },
          { icon: 'mail-unread-outline', label: 'تعليم كغير مقروءة', onPress: () => markUnread.mutate(undefined, { onSuccess: () => router.back() }) },
        ]}
      />

      <ActionSheet
        visible={!!askLang}
        onClose={() => setAskLang(null)}
        title={askLang?.m ? 'ترجم الرسالة لـ' : 'ترجم ردي قبل الإرسال لـ'}
        actions={(Object.keys(LANG_NAMES) as TransLang[]).map((l) => ({ icon: 'language-outline' as const, label: LANG_NAMES[l], onPress: () => { const m = askLang?.m; if (m) translateMessage(m, l); else translateOut(l); } }))}
      />

      <StaffPicker visible={transfer} onClose={() => setTransfer(false)} current={c?.assignee_id} title="تحويل المحادثة إلى" allowNone onPick={(uid) => assign.mutate(uid, {
        onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
        onError: (e) => Alert.alert('تعذر التحويل', e instanceof Error ? e.message : ''),
      })} />

      <AISheet
        visible={ai}
        onClose={() => setAi(false)}
        conversationId={id}
        messages={msgs.data || []}
        draft={text}
        onUse={(t, asNote) => { setText(t); if (asNote) setNote(true); setTimeout(() => inputRef.current?.focus(), 300); }}
      />

      <CannedSheet
        visible={canned}
        onClose={() => setCanned(false)}
        onPick={(content) => { setCanned(false); setText(content); setTimeout(() => inputRef.current?.focus(), 250); }}
        onPickVoice={async (url) => {
          setCanned(false);
          setUploading('جاري إرسال الرسالة الصوتية…');
          try { const f = await cannedVoiceFile(url); await upload(f); }
          catch (e) { Alert.alert('لم يُرسل الملف', e instanceof Error ? e.message : ''); setUploading(null); }
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  warn: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.dangerSoft, paddingHorizontal: 14, paddingVertical: 8 },
  composer: { backgroundColor: colors.card, paddingTop: 8, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  tool: { width: 40, height: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 130, backgroundColor: colors.bg, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.regular, fontSize: 16, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: isRTL ? -1 : 1 }] },
  canned: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  embHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, height: 60, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  uploading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingBottom: 4 },
  findBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card },
  claim: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.warningSoft, paddingHorizontal: 14, paddingVertical: 8 },
  draft: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.brandSoft, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, marginHorizontal: 4 },
  undoTr: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4 },
  pill: { backgroundColor: colors.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  slotRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  claimBtn: { backgroundColor: colors.brand, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill },
});
