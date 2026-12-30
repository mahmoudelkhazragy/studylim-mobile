import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Chip, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { chevron } from '@/lib/i18n';
import { useDayBoard } from '@/lib/station';
import { colors, radius } from '@/lib/theme';

const FLOW = [['leads', 'عملاء جدد'], ['applications', 'طلبات جديدة'], ['accepted', 'قبولات'], ['paid', 'دفعوا'], ['registered', 'اتسجلوا'], ['replies', 'ردود الفريق']] as const;
const WAITING: [string, string, Href | null][] = [['chats_late', 'محادثات مستنية رد من ساعتين', '/(tabs)'], ['leads', 'عملاء من غير مسؤول', '/leads'], ['tasks', 'مهام متأخرة', '/tasks'], ['station_late', 'ملفات تسجيل متأخرة', '/station'], ['station_nobody', 'ملفات من غير مسؤول', '/station'], ['agencies', 'وكالات مستنية موافقة', '/agents'], ['commissions', 'عمولات مستنية موافقة', '/agents/students'], ['prices', 'أسعار وبرامج للمراجعة (من الموقع)', null], ['questions', 'أسئلة وكلاء من غير رد (من الموقع)', null]];

/** The general manager's day, the same figures as the website's page. */
export default function Day() {
  const [days, setDays] = useState(1); const q = useDayBoard(days); const d = q.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>{([[1, 'النهارده'], [7, '7 أيام'], [30, '30 يوم']] as const).map(([n, l]) => <Chip key={n} label={l} active={days === n} onPress={() => setDays(n)} />)}</View>
      {q.isLoading ? <Loading /> : !d ? <Empty icon="speedometer-outline" title="مقدرناش نجيب الأرقام" hint="اسحب لتحت عشان نجرّب تاني." /> : <>
        <View style={s.grid}>{FLOW.map(([k, l]) => { const diff = d.now[k] - d.before[k]; return (
          <View key={k} style={s.kpi}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><T w="bold" size={26} style={{ lineHeight: 36 }}>{String(d.now[k])}</T>{diff ? <T size={13} w="semibold" color={diff > 0 ? colors.success : colors.danger}>{`${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)}`}</T> : null}</View><T size={13} color={colors.muted}>{l}</T></View>); })}</View>
        <T size={12} color={colors.faint}>المقارنة مع نفس الوقت من الفترة اللي قبلها.</T>
        {Object.keys(d.now.money).length ? <Card style={{ gap: 4 }}><T size={13} color={colors.muted}>مدفوعات متسجلة</T>{Object.entries(d.now.money).map(([c, v]) => <T raw key={c} w="bold" size={18}>{`${Number(v).toLocaleString('en-US')} ${c}`}</T>)}</Card> : null}
        <SectionTitle>مستني حد يتحرك</SectionTitle>
        {WAITING.some(([k]) => d.waiting[k]) ? <Card style={{ padding: 0 }}>{WAITING.filter(([k]) => d.waiting[k]).map(([k, l, to]) => <Tap key={k} disabled={!to} style={s.line} onPress={() => { if (to) router.push(to); }}><T size={14.5} style={{ flex: 1 }}>{l}</T><T w="bold" size={16} color={colors.warning}>{String(d.waiting[k])}</T>{to ? <Icon name={chevron} size={17} color={colors.faint} /> : null}</Tap>)}</Card> : <T size={13.5} color={colors.muted}>مفيش حاجة مستنية.</T>}
        <SectionTitle>الفريق</SectionTitle>
        {d.staff.length ? d.staff.map((p) => <Card key={p.name} style={{ gap: 6 }}><T raw w="semibold" size={15}>{p.name}</T><T size={13} color={colors.muted}>{`${p.replies} رد · ${p.steps} خطوة على الملفات · ${p.tasks_done} مهمة خلصت · ${p.leads} عميل جديد`}</T>{p.waiting || p.overdue ? <T size={13} w="semibold" color={colors.danger}>{`${p.waiting} مستني رده · ${p.overdue} مهمة متأخرة`}</T> : null}</Card>) : <T size={13.5} color={colors.muted}>مفيش شغل متسجل في الفترة دي.</T>}
        <SectionTitle>الوكلاء</SectionTitle>
        {d.agencies.length ? <Card style={{ padding: 0 }}>{d.agencies.map((a) => <Tap key={a.id} style={s.line} onPress={() => router.push(`/agents/${a.id}`)}><T raw size={14.5} style={{ flex: 1 }} numberOfLines={1}>{a.name}</T><T size={13} color={colors.muted}>{`${a.applications} طلب · ${a.paid} دفعوا`}</T></Tap>)}</Card> : <T size={13.5} color={colors.muted}>مفيش طلبات من وكلاء في الفترة دي.</T>}
      </>}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { width: '47%', flexGrow: 1, padding: 14, gap: 2, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
