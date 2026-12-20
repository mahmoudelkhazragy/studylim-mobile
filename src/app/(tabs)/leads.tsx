import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { countryLabel, LEAD_STAGES, PRIORITY, sourceLabel, stageOf } from '@/lib/crm';
import { dateShort, digitsOnly, realPhone } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { dealStage, DEAL_STAGES, useAssignLead, useDeals, useStaffName, type Deal } from '@/lib/crmQueries';
import { useLeadCounts, useLeads, type Lead, type LeadOwner } from '@/lib/queries';
import * as Haptics from 'expo-haptics';
import { colors } from '@/lib/theme';

function ClaimButton({ id }: { id: string }) {
  const { userId } = useAuth();
  const assign = useAssignLead(id);
  return (
    <Tap onPress={() => assign.mutate(userId, { onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined), onError: (e) => Alert.alert('تعذر الاستلام', e instanceof Error ? e.message : '') })} style={s.claim} disabled={assign.isPending}>
      <T w="semibold" size={12.5} color="#fff" style={{ lineHeight: 18 }}>{assign.isPending ? '…' : 'استلم'}</T>
    </Tap>
  );
}

const Row = memo(function Row({ l, owner }: { l: Lead; owner: string | null }) {
  const name = (l.full_name || l.name || '').trim() || (realPhone(l.phone) ? `+${realPhone(l.phone)}` : 'عميل واتساب');
  const st = stageOf(l.status);
  const pr = l.priority ? PRIORITY[l.priority] : null;
  const wa = realPhone(l.whatsapp) || realPhone(l.phone);
  const meta = [countryLabel(l.country), sourceLabel(l.source), dateShort(l.created_at)].filter(Boolean).join(' · ');
  return (
    <Tap onPress={() => router.push(`/lead/${l.id}`)} style={s.row}>
      <Avatar name={name} size={46} />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T w="semibold" size={15.5} numberOfLines={1} style={{ flexShrink: 1 }}>{name}</T>
          {pr && l.priority === 'high' ? <Icon name="flame" size={14} color={pr.fg} /> : null}
        </View>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{meta}</T>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Badge label={st.label} fg={st.fg} bg={st.bg} />
          {owner ? <T size={11.5} color={colors.faint} numberOfLines={1} style={{ flexShrink: 1 }}>{owner}</T> : null}
        </View>
      </View>
      {!l.assigned_to ? <ClaimButton id={l.id} /> : wa ? (
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Tap onPress={() => Linking.openURL(`tel:+${wa}`)} style={s.action} hitSlop={4}><Icon name="call" size={18} color={colors.brand} /></Tap>
          <Tap onPress={() => Linking.openURL(`https://wa.me/${wa}`)} style={s.action} hitSlop={4}><Icon name="logo-whatsapp" size={19} color={colors.whatsapp} /></Tap>
        </View>
      ) : null}
    </Tap>
  );
});

const DealRow = memo(function DealRow({ d, owner }: { d: Deal; owner: string }) {
  const ds = dealStage(d.stage);
  return (
    <Tap onPress={() => router.push(`/deal/${d.id}`)} style={s.row}>
      <View style={[s.dealIcon, { backgroundColor: ds.bg }]}><Icon name="briefcase" size={20} color={ds.fg} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T w="semibold" size={15} numberOfLines={1} style={{ flexShrink: 1 }}>{d.leads?.name || d.deal_title || 'صفقة'}</T>
          {d.is_urgent ? <Icon name="flame" size={14} color={colors.danger} /> : null}
        </View>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{[d.majors?.name, d.universities?.name].filter(Boolean).join(' · ') || '—'}</T>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Badge label={ds.label} fg={ds.fg} bg={ds.bg} />
          <T size={11.5} color={colors.faint} numberOfLines={1} style={{ flexShrink: 1 }}>{owner} · {dateShort(d.updated_at)}</T>
        </View>
      </View>
      {d.next_step ? <Icon name="flag-outline" size={16} color={colors.warning} /> : null}
    </Tap>
  );
});

function DealsList() {
  const [stage, setStage] = useState<string | null>(null);
  const [mine, setMine] = useState(true);
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const q = useDeals(stage, mine, deferred);
  const staffName = useStaffName();
  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث برقم التتبع أو عنوان الصفقة" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="صفقاتي" active={mine} onPress={() => setMine(!mine)} />
          <View style={s.div} />
          <Chip label="النشطة" active={!stage} onPress={() => setStage(null)} />
          {DEAL_STAGES.map((st) => <Chip key={st.key} label={st.label} active={stage === st.key} onPress={() => setStage(stage === st.key ? null : st.key)} />)}
        </ScrollView>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={q.data || []}
          keyExtractor={(d) => d.id}
          renderItem={({ item }) => <DealRow d={item} owner={staffName(item.assigned_to)} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={<Empty icon="briefcase-outline" title={q.isError ? 'تعذر تحميل الصفقات' : 'لا توجد صفقات هنا'} hint="الصفقة بتتعمل من ملف العميل" />}
          ListFooterComponent={<View style={{ height: 24 }} />}
          keyboardDismissMode="on-drag"
        />
      )}
    </View>
  );
}

function LeadsList() {
  const [status, setStatus] = useState<string | null>(null);
  const params = useLocalSearchParams<{ owner?: string }>();
  const [owner, setOwner] = useState<LeadOwner>('all');
  useEffect(() => { if (params.owner === 'unassigned' || params.owner === 'mine' || params.owner === 'all') setOwner(params.owner); }, [params.owner]);
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const q = useLeads(status, deferred, owner);
  const counts = useLeadCounts(owner);
  const staffName = useStaffName();
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الرقم أو البريد" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="الكل" active={owner === 'all'} onPress={() => setOwner('all')} />
          <Chip label="عملائي" active={owner === 'mine'} onPress={() => setOwner('mine')} />
          <Chip label="بدون مسؤول" active={owner === 'unassigned'} onPress={() => setOwner('unassigned')} fg={colors.warning} />
          <View style={s.div} />
          <Chip label="كل المراحل" active={!status} onPress={() => setStatus(null)} />
          {LEAD_STAGES.map((st) => (
            <Chip key={st.key} label={st.label} count={counts.data?.[st.key]} active={status === st.key} onPress={() => setStatus(status === st.key ? null : st.key)} />
          ))}
        </ScrollView>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => <Row l={item} owner={item.assigned_to ? staffName(item.assigned_to) : null} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); counts.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 96 }} />}
          ListEmptyComponent={<Empty icon="people-outline" title={q.isError ? 'تعذر تحميل العملاء' : 'لا يوجد عملاء هنا'} />}
          keyboardDismissMode="on-drag"
        />
      )}
      <Tap onPress={() => router.push('/lead/new')} style={[s.fab, { bottom: 16 }]}>
        <Icon name="person-add" size={22} color="#fff" />
        <T w="semibold" size={14} color="#fff">عميل جديد</T>
      </Tap>
    </View>
  );
}

export default function Leads() {
  const [seg, setSeg] = useState<'leads' | 'deals'>('leads');
  return (
    <View style={{ flex: 1 }}>
      <View style={s.seg}>
        {([['leads', 'العملاء المحتملون'], ['deals', 'الصفقات والطلبات']] as const).map(([k, l]) => (
          <Tap key={k} onPress={() => setSeg(k)} style={[s.segBtn, seg === k && s.segOn]}>
            <T w="semibold" size={14} color={seg === k ? colors.brand : colors.muted}>{l}</T>
          </Tap>
        ))}
      </View>
      {seg === 'leads' ? <LeadsList /> : <DealsList />}
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card },
  action: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  claim: { backgroundColor: colors.brand, paddingHorizontal: 14, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  div: { width: 1, backgroundColor: colors.border, marginHorizontal: 2 },
  dealIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  fab: { position: 'absolute', end: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.brand, paddingHorizontal: 18, height: 50, borderRadius: 25, elevation: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  seg: { flexDirection: 'row', backgroundColor: colors.card, paddingHorizontal: 12 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  segOn: { borderBottomColor: colors.brand },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 74 },
});
