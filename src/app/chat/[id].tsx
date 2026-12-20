import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActionSheetIOS, Alert, FlatList, Linking, Modal, Platform, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DaySeparator, MessageBubble } from '@/components/MessageBubble';
import { Avatar, Badge, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { contactName, stageOf } from '@/lib/crm';
import { dayKey, dayLabel, digitsOnly } from '@/lib/format';
import { useCannedResponses, useConversation, useConversationActions, useMarkRead, useMessages, useSendMessage, type Message } from '@/lib/queries';
import { colors, fonts, radius } from '@/lib/theme';

type Item = { kind: 'msg'; m: Message } | { kind: 'day'; key: string; label: string };

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const insets = useSafeAreaInsets();
  const conv = useConversation(id);
  const msgs = useMessages(id);
  const send = useSendMessage(id);
  const markRead = useMarkRead(id);
  const { setStatus, assignToMe } = useConversationActions(id);
  const [text, setText] = useState('');
  const [note, setNote] = useState(false);
  const [canned, setCanned] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const c = conv.data;
  const name = c ? contactName(c) : '';
  const phone = digitsOnly(c?.inbox_contacts?.phone);
  const stage = c?.leads?.status ? stageOf(c.leads.status) : null;
  const disconnected = !!c?.whatsapp_connections?.status && c.whatsapp_connections.status !== 'connected';

  useEffect(() => {
    if (c && c.unread_count > 0) markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id, c?.unread_count]);

  // Newest first + a day chip after the last message of each day (inverted list).
  const items = useMemo<Item[]>(() => {
    const list = msgs.data || [];
    const out: Item[] = [];
    list.forEach((m, i) => {
      out.push({ kind: 'msg', m });
      const next = list[i + 1];
      if (!next || dayKey(next.created_at) !== dayKey(m.created_at)) out.push({ kind: 'day', key: `d-${m.id}`, label: dayLabel(m.created_at) });
    });
    return out;
  }, [msgs.data]);

  const doSend = (body = text) => {
    const t = body.trim();
    if (!t) return;
    if (/\[[^\]\n]{2,40}\]/.test(t)) {
      Alert.alert('أكمل الفراغات', 'الرد فيه خانات بين أقواس [ ] لازم تتملي قبل الإرسال.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setText('');
    send.mutate({ text: t, isPrivate: note }, {
      onError: (e) => Alert.alert('لم تُرسل الرسالة', e instanceof Error ? e.message : 'حاول مرة أخرى'),
    });
  };

  const more = () => {
    const resolved = c?.status === 'resolved';
    const options = [resolved ? 'إعادة فتح المحادثة' : 'تم الحل ✓', ...(c?.assignee_id !== userId ? ['تعيين لي'] : []), ...(c?.lead_id ? ['ملف العميل'] : []), 'إلغاء'];
    const run = (label: string) => {
      if (label.startsWith('تم الحل')) setStatus.mutate('resolved');
      else if (label.startsWith('إعادة فتح')) setStatus.mutate('open');
      else if (label === 'تعيين لي') assignToMe.mutate();
      else if (label === 'ملف العميل' && c?.lead_id) router.push(`/lead/${c.lead_id}`);
    };
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: options.length - 1 }, (i) => run(options[i]));
    } else {
      Alert.alert(name, undefined, options.slice(0, -1).map((o) => ({ text: o, onPress: () => run(o) })).concat([{ text: 'إلغاء', onPress: () => undefined }]), { cancelable: true });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#ECE9E1' }}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Tap onPress={() => c?.lead_id && router.push(`/lead/${c.lead_id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 230 }} haptic={false}>
              <Avatar name={name || '؟'} size={36} />
              <View style={{ flexShrink: 1 }}>
                <T w="semibold" size={15.5} numberOfLines={1} style={{ lineHeight: 22 }}>{name || '…'}</T>
                <T size={12} color={colors.muted} numberOfLines={1} style={{ lineHeight: 16 }}>{stage ? stage.label : phone ? `+${phone}` : ''}</T>
              </View>
            </Tap>
          ),
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
              {phone ? <Tap onPress={() => Linking.openURL(`tel:+${phone}`)} hitSlop={8}><Icon name="call-outline" size={22} color={colors.brand} /></Tap> : null}
              {phone ? <Tap onPress={() => Linking.openURL(`https://wa.me/${phone}`)} hitSlop={8}><Icon name="logo-whatsapp" size={22} color={colors.whatsapp} /></Tap> : null}
              <Tap onPress={more} hitSlop={8}><Icon name="ellipsis-vertical" size={22} color={colors.brand} /></Tap>
            </View>
          ),
        }}
      />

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

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={insets.top + 56}>
        {msgs.isLoading ? <Loading /> : (
          <FlatList
            data={items}
            inverted
            keyExtractor={(it) => (it.kind === 'msg' ? it.m.id : it.key)}
            renderItem={({ item }) => item.kind === 'day'
              ? <DaySeparator label={item.label} />
              : <MessageBubble m={item.m} onRetry={(m) => doSend(m.content || '')} />}
            contentContainerStyle={{ paddingVertical: 10 }}
            ListEmptyComponent={<View style={{ transform: [{ scaleY: -1 }] }}><Empty icon="chatbubble-ellipses-outline" title="لا توجد رسائل بعد" /></View>}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            windowSize={11}
          />
        )}

        <View style={[s.composer, { paddingBottom: Math.max(insets.bottom, 8) }, note && { backgroundColor: colors.note }]}>
          {note ? <T size={12} w="semibold" color={colors.warning} style={{ marginHorizontal: 6 }}>ملاحظة داخلية — لن تصل للطالب</T> : null}
          <View style={s.row}>
            <Tap onPress={() => setCanned(true)} style={s.tool} hitSlop={4}><Icon name="flash-outline" size={22} color={colors.brand} /></Tap>
            <Tap onPress={() => setNote(!note)} style={[s.tool, note && { backgroundColor: '#F6E7B0' }]} hitSlop={4}><Icon name={note ? 'lock-closed' : 'lock-open-outline'} size={20} color={note ? colors.warning : colors.muted} /></Tap>
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={setText}
              placeholder={note ? 'اكتب ملاحظة للفريق…' : 'اكتب رسالة…'}
              placeholderTextColor={colors.faint}
              multiline
              style={s.input}
            />
            <Tap onPress={() => doSend()} disabled={!text.trim()} style={[s.send, { opacity: text.trim() ? 1 : 0.4 }]}>
              <Icon name="send" size={19} color="#fff" />
            </Tap>
          </View>
        </View>
      </KeyboardAvoidingView>

      <CannedSheet
        visible={canned}
        onClose={() => setCanned(false)}
        onPick={(content) => { setCanned(false); setText(content); setTimeout(() => inputRef.current?.focus(), 250); }}
      />
      {c && !c.assignee_id ? (
        <View style={[s.claim, { bottom: 84 + insets.bottom }]}>
          <Badge label="المحادثة بدون مسؤول" fg={colors.warning} bg={colors.warningSoft} />
          <Tap onPress={() => assignToMe.mutate()} style={s.claimBtn}><T w="semibold" size={13} color="#fff" style={{ lineHeight: 18 }}>استلمها</T></Tap>
        </View>
      ) : null}
    </View>
  );
}

function CannedSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (t: string) => void }) {
  const { data = [], isLoading } = useCannedResponses();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim();
    return t ? data.filter((r) => (r.content + (r.title || '') + (r.category || '')).includes(t)) : data;
  }, [data, q]);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 }}>
          <T w="bold" size={18} style={{ flex: 1 }}>الردود السريعة</T>
          <Tap onPress={onClose} hitSlop={10}><Icon name="close" size={26} color={colors.muted} /></Tap>
        </View>
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}><SearchBar value={q} onChange={setQ} placeholder="ابحث في الردود" /></View>
        {isLoading ? <Loading /> : (
          <FlatList
            data={list}
            keyExtractor={(r) => r.id}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Tap onPress={() => onPick(item.content)} style={s.canned}>
                {item.category ? <T size={11.5} w="semibold" color={colors.brand}>{item.category}</T> : null}
                <T size={14} numberOfLines={4}>{item.content}</T>
              </Tap>
            )}
            ListEmptyComponent={<Empty icon="flash-outline" title="لا توجد ردود" />}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  warn: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.dangerSoft, paddingHorizontal: 14, paddingVertical: 8 },
  composer: { backgroundColor: colors.card, paddingTop: 8, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  tool: { width: 40, height: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 130, backgroundColor: colors.bg, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.regular, fontSize: 16, color: colors.text, textAlign: 'right' },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: -1 }] },
  canned: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  claim: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, elevation: 4 },
  claimBtn: { backgroundColor: colors.brand, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill },
});
