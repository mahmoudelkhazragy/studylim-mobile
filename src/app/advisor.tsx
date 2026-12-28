import { ui } from '@/lib/uiText';
import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Empty, Icon, Loading, T, Tap } from '@/components/ui';
import { endRound, nextInRound, startRound, tomorrowMorning, useRound, type Step } from '@/lib/advisor';
import { useMyRepliesToday, useQuickConversationAction, useWaitingChats } from '@/lib/queries';
import { colors, radius } from '@/lib/theme';
import { ChatView } from './chat/[id]';

function waited(at: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60_000));
  return mins < 60 ? `${mins} دقيقة` : mins < 1440 ? `${Math.round(mins / 60)} ساعة` : `${Math.round(mins / 1440)} يوم`;
}

/** Advisor mode: one waiting customer after the other, without going back to the list. */
export default function Advisor() {
  const waiting = useWaitingChats();
  const today = useMyRepliesToday();
  const round = useRound();
  const quick = useQuickConversationAction();
  const [sentFor, setSentFor] = useState<string | null>(null);
  const [barHeight, setBarHeight] = useState(0);
  const chat = round.chats[round.at];
  const done = round.replied + round.later + round.skipped;

  const refresh = () => { waiting.refetch(); today.refetch(); };
  const next = (step: Step) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setSentFor(null);
    if (!nextInRound(step)) refresh();
  };
  const later = () => {
    if (!chat) return;
    quick.mutate({ id: chat.id, action: 'snooze', until: tomorrowMorning() }, {
      onSuccess: () => next('later'),
      onError: (e) => Alert.alert('ما اتأجلش', e instanceof Error ? e.message : ''),
    });
  };
  const stop = () => { endRound(); setSentFor(null); refresh(); };

  if (chat) {
    const facts = [chat.major, chat.grade ? `معدل ${chat.grade}` : null, chat.university, chat.fromAd ? 'جاي من إعلان' : null].filter(Boolean).join(' · ');
    const sent = sentFor === chat.id;
    return (
      <View style={{ flex: 1 }}>
        <Stack.Screen options={{ title: `عميل ${round.at + 1} من ${round.chats.length}`, headerRight: () => <Tap onPress={stop} hitSlop={8}><T w="semibold" color={colors.brand}>إنهاء</T></Tap> }} />
        <View style={s.bar} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
          <T size={12.5} color={colors.muted} numberOfLines={1}>{`مستني من ${waited(chat.lastAt)}${facts ? ` · ${facts}` : ''}`}</T>
          {chat.summary ? <T size={13} numberOfLines={2} style={{ lineHeight: 20 }}>{chat.summary}</T> : null}
          <View style={s.actions}>
            <Tap style={s.small} onPress={() => router.push(`/offer/${chat.id}`)}><Icon name="pricetags-outline" size={17} color={colors.brand} /><T size={13} w="semibold" color={colors.brand}>عرض</T></Tap>
            <Tap style={s.small} disabled={quick.isPending} onPress={later}><Icon name="alarm-outline" size={17} color={colors.brand} /><T size={13} w="semibold" color={colors.brand}>فكّرني بكرة</T></Tap>
            <Tap style={[s.small, s.next, !sent && s.nextIdle]} onPress={() => next(sent ? 'replied' : 'skipped')}>
              <T size={13} w="semibold" color={sent ? '#fff' : colors.brand}>{sent ? 'اللي بعده' : 'تخطّي'}</T>
            </Tap>
          </View>
        </View>
        <ChatView key={chat.id} id={chat.id} embedded topOffset={barHeight + 60} onSent={() => setSentFor(chat.id)} />
      </View>
    );
  }

  const list = waiting.data || [];
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={waiting.isRefetching} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}>
      <Stack.Screen options={{ title: ui('وضع المستشار'), headerRight: undefined }} />
      {done ? (
        <Card style={{ gap: 6 }}>
          <T w="bold" size={17}>{round.at >= round.chats.length && round.chats.length ? 'خلّصت الجولة 👏' : 'نتيجة الجولة'}</T>
          <T color={colors.muted}>{`رديت على ${round.replied} · أجّلت ${round.later} · تخطّيت ${round.skipped}`}</T>
        </Card>
      ) : null}
      {waiting.isLoading ? <Loading /> : waiting.isError && !list.length ? <Empty icon="cloud-offline-outline" title="تعذر تحميل القائمة" hint="اسحب للأسفل للمحاولة مرة أخرى" /> : !list.length ? (
        <Empty icon="checkmark-done-outline" title="مفيش حد مستني رد" hint={today.data ? `بعتّ ${today.data} رسالة النهارده` : undefined} />
      ) : (
        <>
          <Card style={{ gap: 8 }}>
            <T w="bold" size={24} style={{ lineHeight: 34 }}>{`${list.length} مستنيين ردك`}</T>
            <T color={colors.muted}>هيفتحوا قدامك واحد ورا التاني، الأحدث والأجهز للتسجيل الأول.</T>
            {today.data != null ? <T color={colors.muted}>{`بعتّ ${today.data} رسالة النهارده`}</T> : null}
            <Button title="ابدأ" icon="play" onPress={() => startRound(list)} style={{ marginTop: 6 }} />
          </Card>
          {list.slice(0, 8).map((w) => (
            <View key={w.id} style={s.peek}>
              <View style={{ flex: 1, gap: 2 }}>
                <T w="semibold" numberOfLines={1}>{w.name}</T>
                <T size={13} color={colors.muted} numberOfLines={1}>{w.lastText}</T>
              </View>
              <T size={12} color={colors.faint}>{waited(w.lastAt)}</T>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  bar: { paddingHorizontal: 14, paddingVertical: 10, gap: 6, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  actions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  small: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.brandSoft },
  next: { flex: 1, backgroundColor: colors.brand },
  nextIdle: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  peek: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
