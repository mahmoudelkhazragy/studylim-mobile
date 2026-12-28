import { FlashList } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EMPTY_FILTERS, ProgramCard, ProgramFilterBar } from '@/components/Programs';
import { Sheet } from '@/components/Sheet';
import { Button, Empty, Loading, T } from '@/components/ui';
import { money, findPrograms, offerText, usePrograms, useScholarships, type Program, type Scholarship } from '@/lib/catalog';
import { Badge, Icon, SearchBar, Tap } from '@/components/ui';
import { contactName } from '@/lib/crm';
import { digitsOnly } from '@/lib/format';
import { sendMedia } from '@/lib/media';
import { makeOfferPdf } from '@/lib/offerPdf';
import { oneMajor } from '@/lib/catalog';
import { lang } from '@/lib/i18n';
import { offerCaption, type OfferLang } from '@/lib/shared/offerSheet';
import { useConversation, useSendMessage } from '@/lib/queries';
import { colors } from '@/lib/theme';

const MAX = 100;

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
  const [seg, setSeg] = useState<'programs' | 'scholarships'>('programs');
  const [schQ, setSchQ] = useState('');
  const schs = useScholarships(useDeferredValue(schQ));
  const [pickedSch, setPickedSch] = useState<Scholarship[]>([]);
  const toggleSch = (x: Scholarship) => { Haptics.selectionAsync().catch(() => undefined); setPickedSch((o) => (o.some((y) => y.id === x.id) ? o.filter((y) => y.id !== x.id) : [...o, x])); };
  const total = picked.length + pickedSch.length;
  const [review, setReview] = useState(false);
  const [more, setMore] = useState(15);
  const [busy, setBusy] = useState<'pdf' | 'text' | null>(null);

  const student = conv.data ? contactName(conv.data) : '';
  const phone = digitsOnly(conv.data?.inbox_contacts?.phone);
  // "Select all" takes what the filters currently show (up to MAX); tapping again clears them.
  const shownSch = schs.data || [];
  const allProgramsOn = rows.length > 0 && rows.slice(0, MAX).every((p) => picked.some((x) => x.id === p.id));
  const allSchOn = shownSch.length > 0 && shownSch.every((x) => pickedSch.some((y) => y.id === x.id));
  const [selecting, setSelecting] = useState(false);
  const selectAll = async () => {
    if (selecting) return;
    Haptics.selectionAsync().catch(() => undefined);
    if (seg === 'scholarships') { setPickedSch(allSchOn ? [] : shownSch); return; }
    if (allProgramsOn) { setPicked([]); return; }
    // Everything the filters give, not only the rows scrolled to so far.
    setSelecting(true);
    try {
      const all = q.hasNextPage ? await findPrograms(f, 0, MAX + 1) : rows;
      setPicked(all.slice(0, MAX));
      if (all.length > MAX) Alert.alert(`تم تحديد أول ${MAX} برنامج`, `الحد الأقصى ${MAX} برنامج في العرض الواحد. ضيّق الفلاتر لو عايز برامج معينة.`);
    } catch (e) { Alert.alert('تعذر تحميل البرامج', e instanceof Error ? e.message : ''); } finally { setSelecting(false); }
  };
  // Called as a function, not rendered as <SelectAllRow/>: a component created inside render remounts every time.
  const SelectAllRow = ({ count, on }: { count: number; on: boolean }) => (
    count ? (
      <Tap onPress={selectAll} style={s.allRow} hitSlop={6}>
        <Icon name={on ? 'checkmark-done-circle' : 'checkmark-circle-outline'} size={20} color={colors.brand} />
        <T w="semibold" size={14} color={colors.brand}>{on ? 'إلغاء تحديد الكل' : selecting ? 'جاري التحديد…' : seg === 'programs' && q.hasNextPage ? 'تحديد الكل' : `تحديد الكل (${seg === 'programs' ? Math.min(count, MAX) : count})`}</T>
      </Tap>
    ) : null
  );
  const toggle = (p: Program) => {
    Haptics.selectionAsync().catch(() => undefined);
    setPicked((old) => (old.some((x) => x.id === p.id) ? old.filter((x) => x.id !== p.id) : old.length >= MAX ? (Alert.alert(`الحد الأقصى ${MAX} برنامج`), old) : [...old, p]));
  };

  const sendPdf = async () => {
    if (!phone) { Alert.alert('لا يوجد رقم واتساب للمحادثة'); return; }
    setBusy('pdf');
    try {
      const file = await makeOfferPdf(picked, pickedSch, student);
      await sendMedia(conversationId, phone, { ...file, mime: 'application/pdf', kind: 'document' }, offerCaption(lang as OfferLang, oneMajor(picked)));
      qc.invalidateQueries({ queryKey: ['messages', conversationId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.back();
    } catch (e) {
      Alert.alert('لم يُرسل العرض', e instanceof Error ? e.message : 'حاول مرة أخرى');
    } finally { setBusy(null); }
  };

  const sendAsText = () => {
    setBusy('text');
    sendText.mutate({ text: offerText(picked, student, pickedSch), isPrivate: false }, {
      onSuccess: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); router.back(); },
      onError: (e) => Alert.alert('لم يُرسل العرض', e instanceof Error ? e.message : ''),
      onSettled: () => setBusy(null),
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: student ? `عرض لـ ${student}` : 'عرض برامج' }} />
      <View style={s.seg}>
        {([['programs', 'البرامج'], ['scholarships', 'المنح']] as const).map(([k, l]) => (
          <Tap key={k} onPress={() => setSeg(k)} style={[s.segBtn, seg === k && s.segOn]}><T w="semibold" size={14} color={seg === k ? colors.brand : colors.muted}>{l}{k === 'programs' && picked.length ? ` (${picked.length})` : ''}{k === 'scholarships' && pickedSch.length ? ` (${pickedSch.length})` : ''}</T></Tap>
        ))}
      </View>
      {seg === 'scholarships' ? (
        <>
          <View style={s.head}><SearchBar value={schQ} onChange={setSchQ} placeholder="ابحث في المنح" />{SelectAllRow({ count: shownSch.length, on: allSchOn })}</View>
          {schs.isLoading ? <Loading /> : (
            <FlashList
              data={schs.data || []}
              keyExtractor={(x) => x.id}
              renderItem={({ item: x }) => {
                const on = pickedSch.some((y) => y.id === x.id);
                return (
                  <View style={{ paddingHorizontal: 12, paddingVertical: 5 }}>
                    <Tap onPress={() => toggleSch(x)} style={[s.sch, on && { borderColor: colors.brand, backgroundColor: colors.selected }]}>
                      <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.brand : colors.faint} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <T w="semibold" size={14.5}>{x.title}</T>
                        <T size={12.5} color={colors.muted}>{[x.universities?.name, x.degree, x.language].filter(Boolean).join(' · ')}</T>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Badge label={`${x.discount_percentage}%`} fg="#fff" bg={colors.gold} />
                        {x.discounted_price ? <T size={12.5} w="bold" color={colors.brand}>{money(x.discounted_price, x.currency)}</T> : null}
                      </View>
                    </Tap>
                  </View>
                );
              }}
              ListEmptyComponent={<Empty icon="ribbon-outline" title="لا توجد منح" />}
              ListFooterComponent={<View style={{ height: 120 }} />}
            />
          )}
        </>
      ) : null}
      {seg === 'programs' ? <View style={s.head}><ProgramFilterBar f={f} set={setF} />{SelectAllRow({ count: rows.length, on: allProgramsOn })}</View> : null}
      {seg !== 'programs' ? null : q.isLoading ? <Loading /> : (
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
      {total ? (
        <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <T w="semibold" size={14} style={{ flex: 1 }}>{[picked.length ? `${picked.length} برنامج` : '', pickedSch.length ? `${pickedSch.length} منحة` : ''].filter(Boolean).join(' + ')}</T>
          <Button title="مراجعة وإرسال" icon="send" onPress={() => setReview(true)} style={{ height: 44 }} />
        </View>
      ) : null}

      <Sheet visible={review} onClose={() => setReview(false)} title="مراجعة العرض">
        <View style={{ gap: 8 }}>
          {picked.slice(0, more).map((p) => <ProgramCard key={p.id} p={p} selected onPress={() => toggle(p)} />)}
          {picked.length > more ? <Button title={`عرض باقي البرامج (${picked.length - more})`} variant="ghost" onPress={() => setMore(MAX)} /> : null}
          {pickedSch.map((x) => (
            <Tap key={x.id} onPress={() => toggleSch(x)} style={[s.sch, { borderColor: colors.brand }]}>
              <Icon name="checkmark-circle" size={22} color={colors.brand} />
              <T w="medium" size={14} style={{ flex: 1 }}>{x.title}</T>
              <Badge label={`${x.discount_percentage}%`} fg="#fff" bg={colors.gold} />
            </Tap>
          ))}
          <View style={s.preview}><T size={13} color={colors.muted} numberOfLines={6}>{offerText(picked.slice(0, 3), student, pickedSch.slice(0, 3))}</T></View>
          <Button title="إرسال كملف PDF" icon="document-text" loading={busy === 'pdf'} disabled={!!busy || !total} onPress={sendPdf} />
          <Button title="إرسال كرسالة نصية" icon="chatbubble-ellipses-outline" variant="soft" loading={busy === 'text'} disabled={!!busy || !total} onPress={sendAsText} />
        </View>
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  allRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 4 },
  head: { padding: 12, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  seg: { flexDirection: 'row', backgroundColor: colors.card, paddingHorizontal: 12 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  segOn: { borderBottomColor: colors.brand },
  sch: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  preview: { backgroundColor: colors.bg, borderRadius: 12, padding: 12 },
});
