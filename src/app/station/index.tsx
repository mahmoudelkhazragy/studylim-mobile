import { FlashList } from '@shopify/flash-list';
import { router, Stack } from 'expo-router';
import { memo, useDeferredValue, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Badge, Button, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { dateShort } from '@/lib/format';
import { CASE_STAGES, staffError, STAGE_WORDS, type CaseStage } from '@/lib/shared/afterSales';
import { useOpenCase, useStationNumbers, useStationRows, type StationRow } from '@/lib/station';
import { colors, fonts, radius } from '@/lib/theme';
import { ui } from '@/lib/uiText';

const Row = memo(function Row({ r }: { r: StationRow }) {
  return (
    <Tap style={s.row} onPress={() => router.push(`/station/${r.id}`)}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <T raw w="bold" size={15.5} style={{ flex: 1 }} numberOfLines={1}>{r.student_name || r.application_number || '—'}</T>
        {r.late ? <Badge label="متأخر" fg={colors.danger} bg={colors.dangerSoft} /> : null}
        <Badge label={STAGE_WORDS[r.stage].ar} fg={colors.brand} bg={colors.brandSoft} />
      </View>
      <T raw size={13} color={colors.muted} numberOfLines={1}>{[r.university, r.program].filter(Boolean).join(' · ')}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Badge label={`${r.days_in_stage} يوم في المرحلة`} fg={colors.muted} bg={colors.bg} />
        {r.papers_missing ? <Badge label={`${r.papers_missing} ورقة ناقصة`} fg={colors.warning} bg={colors.warningSoft} /> : null}
        {r.target_date ? <Badge label={dateShort(r.target_date)} fg={r.late ? colors.danger : colors.info} bg={r.late ? colors.dangerSoft : colors.infoSoft} /> : null}
        {!r.responsible ? <Badge label="بدون مسؤول" fg={colors.warning} bg={colors.warningSoft} /> : null}
      </View>
      <T raw size={12} color={colors.faint} numberOfLines={1}>{[r.agency, r.responsible].filter(Boolean).join(' · ')}</T>
    </Tap>
  );
});

export default function Station() {
  const [search, setSearch] = useState(''); const deferred = useDeferredValue(search);
  const [stage, setStage] = useState<CaseStage | null>(null); const [mine, setMine] = useState(false); const [late, setLate] = useState(false);
  const [adding, setAdding] = useState(false); const [number, setNumber] = useState('');
  const q = useStationRows({ stage, search: deferred, mine, late }); const n = useStationNumbers().data; const start = useOpenCase();
  const rows = q.data || [];
  const add = () => start.mutate({ number }, { onSuccess: (id) => { setAdding(false); setNumber(''); router.push(`/station/${id}`); }, onError: (e) => Alert.alert(ui('الملف ما اتفتحش'), ui(/مفيش طلب/.test(String((e as Error).message)) ? (e as Error).message : staffError(e))) });
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: ui('محطة التسجيل'), headerRight: () => <Tap accessibilityLabel={ui('فتح ملف')} hitSlop={10} onPress={() => setAdding(true)}><Icon name="add-circle-outline" size={26} color={colors.brand} /></Tap> }} />
      <FlashList data={rows} keyExtractor={(r) => r.id} renderItem={({ item }) => <Row r={item} />} contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
        ListHeaderComponent={
          <View style={{ padding: 12, gap: 10 }}>
            {n ? <View style={{ flexDirection: 'row', gap: 8 }}>{([['open', 'مفتوحة'], ['late', 'متأخرة'], ['nobody', 'من غير مسؤول'], ['week', 'مواعيد الأسبوع']] as const).map(([k, l]) => <View key={k} style={s.kpi}><T w="bold" size={19} color={(k === 'late' || k === 'nobody') && n[k] ? colors.danger : colors.text}>{String(n[k])}</T><T size={11.5} color={colors.muted} numberOfLines={1}>{l}</T></View>)}</View> : null}
            <SearchBar value={search} onChange={setSearch} placeholder={ui('اسم الطالب أو رقم الطلب أو الجامعة')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Chip label="بتوعي" active={mine} onPress={() => setMine(!mine)} /><Chip label="المتأخر" active={late} onPress={() => setLate(!late)} />
              {CASE_STAGES.map((x) => <Chip key={x} label={STAGE_WORDS[x].ar} active={stage === x} onPress={() => setStage(stage === x ? null : x)} />)}
            </ScrollView>
          </View>}
        ListEmptyComponent={q.isLoading ? <Loading /> : <Empty icon="clipboard-outline" title={q.isError ? 'مقدرناش نجيب الملفات' : 'مفيش ملفات هنا'} hint={q.isError ? 'اسحب لتحت عشان نجرّب تاني.' : 'الملف بيتفتح لوحده لما الطلب يوصل لتأكيد الدفع أو القبول النهائي.'} />} />
      <Sheet visible={adding} onClose={() => setAdding(false)} title="فتح ملف طالب">
        <TextInput value={number} onChangeText={setNumber} autoFocus autoCapitalize="characters" autoCorrect={false} placeholder={ui('رقم الطلب')} placeholderTextColor={colors.faint} style={s.input} accessibilityLabel={ui('رقم الطلب')} onSubmitEditing={() => number.trim() && add()} />
        <Button title="فتح" loading={start.isPending} disabled={!number.trim()} onPress={add} style={{ marginTop: 10 }} />
      </Sheet>
    </View>
  );
}
const s = StyleSheet.create({
  row: { marginHorizontal: 12, marginBottom: 10, padding: 14, gap: 7, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  kpi: { flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, fontFamily: fonts.regular, fontSize: 16, color: colors.text, backgroundColor: colors.bg },
});
