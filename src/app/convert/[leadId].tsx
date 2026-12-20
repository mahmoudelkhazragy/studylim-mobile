import { FlashList } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EMPTY_FILTERS, ProgramCard, ProgramFilterBar } from '@/components/Programs';
import { Button, Empty, Loading, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { DEGREES, usePrograms, type Program, type ProgramFilters } from '@/lib/catalog';
import { convertLeadToDeal } from '@/lib/docs';
import { useLead } from '@/lib/queries';
import { colors } from '@/lib/theme';

export default function ConvertLead() {
  const { leadId } = useLocalSearchParams<{ leadId: string }>();
  const { userId } = useAuth();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const lead = useLead(leadId);
  const l = lead.data as (Record<string, unknown> & { name?: string | null; assigned_to?: string | null }) | null | undefined;
  // Start from what the student asked for.
  const initial: ProgramFilters = useMemo(() => ({
    ...EMPTY_FILTERS,
    degree: DEGREES.includes(String(l?.degree_interest ?? '')) ? String(l?.degree_interest) : null,
    country: ['تركيا', 'شمال قبرص'].includes(String(l?.country_interest ?? '')) ? String(l?.country_interest) : null,
  }), [l?.degree_interest, l?.country_interest]); // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState<ProgramFilters | null>(null);
  const filters = f ?? initial;
  const deferred = useDeferredValue(filters);
  const q = usePrograms(deferred);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  const [picked, setPicked] = useState<Program[]>([]);
  const [busy, setBusy] = useState(false);

  const toggle = (p: Program) => {
    Haptics.selectionAsync().catch(() => undefined);
    setPicked((o) => (o.some((x) => x.id === p.id) ? o.filter((x) => x.id !== p.id) : [...o, p]));
  };

  const submit = async () => {
    const sel = picked.filter((p) => p.universities?.id).map((p) => ({ university_id: p.universities!.id, major_id: p.id }));
    if (!sel.length) return;
    setBusy(true);
    try {
      const { dealId, created } = await convertLeadToDeal(leadId, sel, l?.assigned_to ?? userId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      qc.invalidateQueries({ queryKey: ['lead', leadId] });
      qc.invalidateQueries({ queryKey: ['lead-deals', leadId] });
      qc.invalidateQueries({ queryKey: ['deals'] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      if (!created) Alert.alert('فيه صفقة مفتوحة بالفعل', 'العميل ده عنده صفقة مفتوحة، فاتفتحت هي بدل ما تتعمل واحدة جديدة.');
      router.replace(`/deal/${dealId}`);
    } catch (e) {
      Alert.alert('تعذر التحويل', e instanceof Error ? e.message : '');
    } finally { setBusy(false); }
  };

  if (lead.isLoading) return <Loading />;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `تحويل ${l?.name || 'العميل'} لطلب` }} />
      <View style={s.head}>
        <T size={13} color={colors.muted}>اختار البرنامج أو البرامج اللي هيقدّم عليها. بيتعمل صفقة وطلبات تقديم وكود تتبع، والعميل بيتحول لـ "تم التحويل".</T>
        <ProgramFilterBar f={filters} set={setF} />
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <View style={{ paddingHorizontal: 12, paddingVertical: 5 }}><ProgramCard p={item} selected={picked.some((x) => x.id === item.id)} onPress={() => toggle(item)} /></View>}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 120 }} />}
          ListEmptyComponent={<Empty icon="school-outline" title="لا توجد برامج بهذه المواصفات" hint="غيّر الفلاتر" />}
          keyboardDismissMode="on-drag"
        />
      )}
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <T w="semibold" size={14} style={{ flex: 1 }}>{picked.length ? `${picked.length} برنامج مختار` : 'اختار برنامج واحد على الأقل'}</T>
        <Button title="تحويل لطلب" icon="arrow-forward-circle" disabled={!picked.length} loading={busy} onPress={submit} style={{ height: 44 }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  head: { padding: 12, gap: 8, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
