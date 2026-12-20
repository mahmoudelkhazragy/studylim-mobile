import { FlashList } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import * as Print from 'expo-print';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EMPTY_FILTERS, ProgramCard, ProgramFilterBar } from '@/components/Programs';
import { Sheet } from '@/components/Sheet';
import { Button, Empty, Loading, T } from '@/components/ui';
import { offerHtml, offerText, usePrograms, type Program } from '@/lib/catalog';
import { contactName } from '@/lib/crm';
import { digitsOnly } from '@/lib/format';
import { sendMedia } from '@/lib/media';
import { useConversation, useSendMessage } from '@/lib/queries';
import { colors } from '@/lib/theme';

const MAX = 10;

export default function Offer() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const conv = useConversation(conversationId);
  const sendText = useSendMessage(conversationId);
  const [f, setF] = useState(EMPTY_FILTERS);
  const deferred = useDeferredValue(f);
  const q = usePrograms(deferred);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  const [picked, setPicked] = useState<Program[]>([]);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState<'pdf' | 'text' | null>(null);

  const student = conv.data ? contactName(conv.data) : '';
  const phone = digitsOnly(conv.data?.inbox_contacts?.phone);
  const toggle = (p: Program) => {
    Haptics.selectionAsync().catch(() => undefined);
    setPicked((old) => (old.some((x) => x.id === p.id) ? old.filter((x) => x.id !== p.id) : old.length >= MAX ? (Alert.alert(`الحد الأقصى ${MAX} برامج`), old) : [...old, p]));
  };

  const sendPdf = async () => {
    if (!phone) { Alert.alert('لا يوجد رقم واتساب للمحادثة'); return; }
    setBusy('pdf');
    try {
      const { uri } = await Print.printToFileAsync({ html: offerHtml(picked, student), base64: false });
      await sendMedia(conversationId, phone, { uri, name: 'StudyLim-Programs.pdf', mime: 'application/pdf', kind: 'document' }, `عرض البرامج المقترحة${student ? ` لـ ${student}` : ''} 📄`);
      qc.invalidateQueries({ queryKey: ['messages', conversationId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.back();
    } catch (e) {
      Alert.alert('لم يُرسل العرض', e instanceof Error ? e.message : 'حاول مرة أخرى');
    } finally { setBusy(null); }
  };

  const sendAsText = () => {
    setBusy('text');
    sendText.mutate({ text: offerText(picked, student), isPrivate: false }, {
      onSuccess: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); router.back(); },
      onError: (e) => Alert.alert('لم يُرسل العرض', e instanceof Error ? e.message : ''),
      onSettled: () => setBusy(null),
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: student ? `عرض لـ ${student}` : 'عرض برامج' }} />
      <View style={s.head}><ProgramFilterBar f={f} set={setF} /></View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <View style={{ paddingHorizontal: 12, paddingVertical: 5 }}><ProgramCard p={item} selected={picked.some((x) => x.id === item.id)} onPress={() => toggle(item)} onLongPress={() => router.push(`/program/${item.id}`)} /></View>}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 120 }} />}
          ListEmptyComponent={<Empty icon="school-outline" title={q.isError ? 'تعذر تحميل البرامج' : 'لا توجد برامج بهذه المواصفات'} hint="جرّب تقلل الفلاتر" />}
          keyboardDismissMode="on-drag"
        />
      )}
      {picked.length ? (
        <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <T w="semibold" size={14} style={{ flex: 1 }}>{picked.length} برنامج مختار</T>
          <Button title="مراجعة وإرسال" icon="send" onPress={() => setReview(true)} style={{ height: 44 }} />
        </View>
      ) : null}

      <Sheet visible={review} onClose={() => setReview(false)} title="مراجعة العرض">
        <View style={{ gap: 8 }}>
          {picked.map((p) => <ProgramCard key={p.id} p={p} selected onPress={() => toggle(p)} />)}
          <View style={s.preview}><T size={13} color={colors.muted} numberOfLines={6}>{offerText(picked, student)}</T></View>
          <Button title="إرسال كملف PDF" icon="document-text" loading={busy === 'pdf'} disabled={!!busy || !picked.length} onPress={sendPdf} />
          <Button title="إرسال كرسالة نصية" icon="chatbubble-ellipses-outline" variant="soft" loading={busy === 'text'} disabled={!!busy || !picked.length} onPress={sendAsText} />
        </View>
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  head: { padding: 12, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  preview: { backgroundColor: colors.bg, borderRadius: 12, padding: 12 },
});
