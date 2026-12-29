import { useBottomSpace } from '@/lib/useBottomSpace';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { AgencyRequests } from '@/components/AgencyRequests';
import { Sheet } from '@/components/Sheet';
import { Avatar, Badge, Chip, Empty, Icon, Loading, SearchBar, T, Tap, UnreadDot } from '@/components/ui';
import { AGENT_STATUS, agentErrorText, toneColors, useAgentMeta, useAgents, useAgentsDashboard, useAssignAgents, type AgentRow } from '@/lib/agents';
import { useStaff } from '@/lib/crmQueries';
import { dateShort } from '@/lib/format';
import { colors } from '@/lib/theme';

const LANG_LABEL: Record<string, string> = { ar: 'عربي', en: 'EN', fa: 'فارسی', tr: 'TR', fr: 'FR' };

const Row = memo(function Row({ a, selecting, selected, onToggle }: { a: AgentRow; selecting: boolean; selected: boolean; onToggle: (id: string) => void }) {
  const st = AGENT_STATUS[a.status] || { label: a.status, tone: 'muted' as const };
  const c = toneColors(st.tone);
  const due = a.next_follow_up_at && new Date(a.next_follow_up_at).getTime() <= Date.now();
  return (
    <Tap
      onPress={() => (selecting ? onToggle(a.id) : router.push(`/agents/${a.id}`))}
      onLongPress={() => { Haptics.selectionAsync().catch(() => undefined); onToggle(a.id); }}
      style={[s.row, selected && { backgroundColor: colors.brandSoft }]}
    >
      {selecting ? <Icon name={selected ? 'checkbox' : 'square-outline'} size={24} color={selected ? colors.brand : colors.faint} /> : <Avatar name={a.name} size={46} />}
      <View style={{ flex: 1, gap: 4 }}>
        <T w="semibold" size={15} numberOfLines={1}>{a.name}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>
          {[a.country, a.city, a.agent_code, a.language ? LANG_LABEL[a.language] || a.language : null].filter(Boolean).join(' · ') || '—'}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          <Badge label={st.label} fg={c.fg} bg={c.bg} />
          {a.students ? <Badge label={`${a.students} طالب`} fg={colors.brand} bg={colors.brandSoft} /> : null}
          {a.owner_name ? <Badge label={a.owner_name} fg={colors.info} bg={colors.infoSoft} /> : <Badge label="بدون مسؤول" fg={colors.warning} bg={colors.warningSoft} />}
          {due ? <Badge label="متابعة مستحقة" fg={colors.danger} bg={colors.dangerSoft} /> : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <T size={11.5} color={colors.faint}>{a.last_contact_at ? dateShort(a.last_contact_at) : ''}</T>
        {a.unread ? <UnreadDot count={a.unread} /> : null}
      </View>
    </Tap>
  );
});

function Kpi({ label, value, tone = colors.brand, onPress }: { label: string; value?: number; tone?: string; onPress?: () => void }) {
  return (
    <Tap onPress={onPress} style={s.kpi}>
      <T w="bold" size={18} color={tone}>{value ?? '…'}</T>
      <T size={11.5} color={colors.muted} numberOfLines={1}>{label}</T>
    </Tap>
  );
}

const STATUS_FILTERS: [string | null, string][] = [[null, 'كل الحالات'], ['active', 'نشط'], ['imported_no_login', 'بدون حساب'], ['pending', 'قيد المراجعة'], ['follow_up_due', 'متابعة مستحقة'], ['never_contacted', 'لم نتواصل'], ['missing_email', 'بدون إيميل'], ['has_suggestion', 'بيانات مقترحة'], ['archived', 'الأرشيف']];

export default function Agents() {
  const bottom = useBottomSpace(12);
  const meta = useAgentMeta();
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const [status, setStatus] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [assignOpen, setAssignOpen] = useState(false);
  const scope = meta.data?.scope;
  const allowed = scope === 'all' || scope === 'own';
  const dash = useAgentsDashboard(allowed);
  const q = useAgents({ search: deferred, status, country, owner }, allowed);
  const staff = useStaff();
  const assign = useAssignAgents();
  const rows = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  const total = q.data?.pages[0]?.total;
  const canAssign = scope === 'all';
  const selecting = selected.length > 0;
  const toggle = (id: string) => { if (canAssign) setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };

  if (meta.isLoading) return <Loading />;
  if (!allowed) return <Empty icon="lock-closed-outline" title="معندكش صلاحية تشوف الوكلاء" />;

  const doAssign = (ownerId: string | null, name: string) => {
    setAssignOpen(false);
    assign.mutate({ ids: selected, owner: ownerId }, {
      onSuccess: (r) => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); setSelected([]); Alert.alert('تم', `${r.updated} وكيل اتعيّنوا لـ ${name}.`); },
      onError: (e) => Alert.alert('تعذر التعيين', agentErrorText(e)),
    });
  };
  const d = dash.data;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{
        title: selecting ? `${selected.length} مختار` : scope === 'all' ? 'الوكلاء' : 'وكلائي',
        headerRight: () => selecting ? (
          <Tap onPress={() => setSelected([])} hitSlop={8}><T size={14} w="semibold" color={colors.brand}>إلغاء</T></Tap>
        ) : (
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <Tap onPress={() => router.push('/agents/inbox')} hitSlop={8}><Icon name="chatbubbles-outline" size={22} color={colors.brand} /></Tap>
            {meta.data?.can_bulk ? <Tap onPress={() => router.push('/agents/campaign')} hitSlop={8}><Icon name="megaphone-outline" size={22} color={colors.brand} /></Tap> : null}
          </View>
        ),
      }} />
      <View style={s.head}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Kpi label="كل الوكلاء" value={d?.total} onPress={() => { setStatus(null); setOwner(null); }} />
          {d?.requests ? <Kpi label="طلبات مستنية موافقتك" value={d.requests} tone={colors.danger} onPress={() => { setOwner(null); setStatus(null); setSearch(''); }} /> : null}
          <Kpi label="رسايل غير مقروءة" value={d?.unread_convs} tone={colors.info} onPress={() => router.push('/agents/inbox')} />
          <Kpi label="متابعة مستحقة" value={d?.follow_up_due} tone={colors.danger} onPress={() => setStatus('follow_up_due')} />
          {scope === 'all' ? <Kpi label="بدون مسؤول" value={d?.no_owner} tone={colors.warning} onPress={() => setOwner('none')} /> : null}
          <Kpi label="لم نتواصل معاهم" value={d?.never_contacted} tone={colors.muted} onPress={() => setStatus('never_contacted')} />
          <Kpi label="بيانات مقترحة" value={d?.suggestions} tone={colors.success} onPress={() => setStatus('has_suggestion')} />
          <Kpi label="طلاب الوكلاء" value={d?.students_total} onPress={() => router.push('/agents/students')} />
        </ScrollView>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الرقم أو الكود أو الإيميل" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {scope === 'all' ? (
            <>
              <Chip label="كل المسؤولين" active={!owner} onPress={() => setOwner(null)} />
              <Chip label="وكلائي" active={owner === 'me'} onPress={() => setOwner(owner === 'me' ? null : 'me')} />
              <Chip label="بدون مسؤول" active={owner === 'none'} onPress={() => setOwner(owner === 'none' ? null : 'none')} fg={colors.warning} />
              <View style={s.div} />
            </>
          ) : null}
          {STATUS_FILTERS.map(([k, l]) => <Chip key={l} label={l} active={status === k} onPress={() => setStatus(k)} />)}
        </ScrollView>
        {meta.data?.countries?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="كل الدول" active={!country} onPress={() => setCountry(null)} />
            {meta.data.countries.slice(0, 15).map((c) => <Chip key={c} label={c} active={country === c} onPress={() => setCountry(country === c ? null : c)} />)}
          </ScrollView>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T size={12} color={colors.muted} style={{ flex: 1 }}>{total !== undefined ? `${total} وكيل` : ''}</T>
          {canAssign ? <T size={11.5} color={colors.faint}>اضغط مطوّلًا لاختيار أكتر من وكيل</T> : null}
        </View>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(a) => a.id}
          extraData={selected}
          ListHeaderComponent={!search && !selecting ? <AgencyRequests /> : null}
          renderItem={({ item }) => <Row a={item} selecting={selecting} selected={selected.includes(item.id)} onToggle={toggle} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); dash.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 96 }} />}
          ListEmptyComponent={<Empty icon="business-outline" title={q.isError ? 'تعذر تحميل الوكلاء' : scope === 'own' ? 'مفيش وكلاء مسؤول عنهم لسه' : 'مفيش وكلاء هنا'} />}
          keyboardDismissMode="on-drag"
        />
      )}
      {selecting ? (
        <View style={[s.bar, { paddingBottom: bottom }]}>
          <Tap onPress={() => setSelected(rows.map((r) => r.id))} style={s.barBtn}><Icon name="checkmark-done" size={20} color={colors.brand} /><T size={13} w="semibold" color={colors.brand}>تحديد الكل الظاهر</T></Tap>
          <Tap onPress={() => setAssignOpen(true)} style={[s.barBtn, s.barPrimary]}><Icon name="person-add" size={20} color="#fff" /><T size={13} w="semibold" color="#fff">{`تعيين مسؤول (${selected.length})`}</T></Tap>
        </View>
      ) : meta.data?.can_create ? (
        <Tap onPress={() => router.push('/agents/edit')} style={[s.fab, { bottom: bottom + 4 }]}>
          <Icon name="add" size={22} color="#fff" />
          <T w="semibold" size={14} color="#fff">وكيل جديد</T>
        </Tap>
      ) : null}
      <Sheet visible={assignOpen} onClose={() => setAssignOpen(false)} title={`تعيين مسؤول لـ ${selected.length} وكيل`}>
        <View style={{ paddingVertical: 8 }}>
          {(staff.data || []).map((p) => (
            <Tap key={p.id} onPress={() => doAssign(p.id, p.name)} style={s.staff}><Avatar name={p.name} size={36} /><T size={15} style={{ flex: 1 }}>{p.name}</T></Tap>
          ))}
          <Tap onPress={() => doAssign(null, 'بدون مسؤول')} style={s.staff}><Icon name="close-circle-outline" size={26} color={colors.muted} /><T size={15} color={colors.muted}>إزالة المسؤول</T></Tap>
        </View>
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  kpi: { minWidth: 92, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card },
  div: { width: 1, backgroundColor: colors.border, marginHorizontal: 2 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 74 },
  fab: { position: 'absolute', end: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.brand, paddingHorizontal: 18, height: 50, borderRadius: 25, elevation: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  bar: { position: 'absolute', start: 0, end: 0, bottom: 0, flexDirection: 'row', gap: 10, padding: 12, paddingBottom: 28, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  barBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 46, borderRadius: 12, backgroundColor: colors.brandSoft },
  barPrimary: { backgroundColor: colors.brand },
  staff: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
});
