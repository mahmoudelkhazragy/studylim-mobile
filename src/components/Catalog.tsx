import { FlashList } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EMPTY_FILTERS, NoPrograms, ProgramCard, ProgramFilterBar, UniLogo } from './Programs';
import { Cover } from './Visual';
import { Sheet } from './Sheet';
import { Avatar, Badge, Button, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from './ui';
import { money, usePrograms, type ProgramFilters, type Topic, findPrograms, useScholarships, useUniversities, useCountries, type Program, type Scholarship, type University } from '@/lib/catalog';
import type { AgentHome } from '@/lib/agentPortal';
import { agencyLogoUrl } from '@/lib/agentPortal';
import { useAuth } from '@/lib/auth';
import { contactName } from '@/lib/crm';
import { makeOfferPdf } from '@/lib/offerPdf';
import { oneMajor } from '@/lib/catalog';
import { offerCaption, type OfferLang } from '@/lib/shared/offerSheet';
import { digitsOnly } from '@/lib/format';
import { sendMedia } from '@/lib/media';
import { useConversations } from '@/lib/queries';
import { countryLabel } from '@/lib/crm';
import { dateShort } from '@/lib/format';
import { colors, radius } from '@/lib/theme';
import { lang, loc, noArabic, t, tv, schTitle } from '@/lib/i18n';

export type Seg = 'programs' | 'universities' | 'scholarships';

interface Basket { programs: Program[]; scholarships: Scholarship[] }

/** Programs / universities / scholarships browser. Staff can pick items and send them as a PDF; everyone can share. */
export function Catalog({ staff, initialSeg, initialTopic, initialSearch }: { staff: boolean; initialSeg?: Seg; initialTopic?: Topic | null; initialSearch?: string }) {
  const [seg, setSeg] = useState<Seg>(initialSeg || 'programs');
  const [basket, setBasket] = useState<Basket>({ programs: [], scholarships: [] });
  const [picking, setPicking] = useState(false);
  const togglePrograms = (p: Program) => { Haptics.selectionAsync().catch(() => undefined); setBasket((b) => ({ ...b, programs: b.programs.some((x) => x.id === p.id) ? b.programs.filter((x) => x.id !== p.id) : [...b.programs, p] })); };
  const toggleSch = (x: Scholarship) => { Haptics.selectionAsync().catch(() => undefined); setBasket((b) => ({ ...b, scholarships: b.scholarships.some((y) => y.id === x.id) ? b.scholarships.filter((y) => y.id !== x.id) : [...b.scholarships, x] })); };
  const count = basket.programs.length + basket.scholarships.length;
  // What each list currently shows, so "Select all" can take the visible results (filters/search applied).
  const [visible, setVisible] = useState<{ programs: Program[]; scholarships: Scholarship[] }>({ programs: [], scholarships: [] });
  const shown = seg === 'scholarships' ? visible.scholarships : visible.programs;
  const allOn = shown.length > 0 && shown.slice(0, MAX_PICK).every((x) => (seg === 'scholarships' ? basket.scholarships : basket.programs).some((y) => y.id === x.id));
  const filters = useRef<ProgramFilters>(EMPTY_FILTERS);
  const selectAll = async () => {
    Haptics.selectionAsync().catch(() => undefined);
    // everything the filters give, not only the rows scrolled to so far
    if (seg === 'programs' && !allOn) {
      const all = await findPrograms(filters.current, 0, MAX_PICK).catch(() => visible.programs.slice(0, MAX_PICK));
      setBasket((b) => ({ ...b, programs: all }));
      return;
    }
    setBasket((b) => {
      if (seg === 'scholarships') return { ...b, scholarships: allOn ? [] : visible.scholarships.slice(0, MAX_PICK) };
      return { ...b, programs: allOn ? [] : visible.programs.slice(0, MAX_PICK) };
    });
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={s.seg}>
        {([['programs', t('البرامج')], ['universities', t('الجامعات')], ['scholarships', t('المنح')]] as [Seg, string][]).map(([k, l]) => (
          <Tap key={k} onPress={() => setSeg(k)} style={[s.segBtn, seg === k && s.segOn]}>
            <T w="semibold" size={14} color={seg === k ? colors.brand : colors.muted}>{l}</T>
          </Tap>
        ))}
      </View>
      {seg === 'programs' ? <ProgramsList initialTopic={initialTopic} initialSearch={initialSearch} onRows={(r, f) => { setVisible((v) => ({ ...v, programs: r })); if (f) filters.current = f; }} picking={picking} basket={basket} toggle={togglePrograms} onStartPick={(p) => { setPicking(true); togglePrograms(p); }} />
        : seg === 'universities' ? <UniversitiesList /> : <ScholarshipsList onRows={(r) => setVisible((v) => ({ ...v, scholarships: r }))} picking={picking} basket={basket} toggle={toggleSch} onStartPick={(x) => { setPicking(true); toggleSch(x); }} />}
      {seg !== 'universities' ? (
        picking ? <BasketBar staff={staff} basket={basket} count={count} allOn={allOn} canAll={shown.length > 0} onSelectAll={selectAll} onDone={() => { setPicking(false); setBasket({ programs: [], scholarships: [] }); }} />
          : <Tap onPress={() => setPicking(true)} style={s.pickFab}><Icon name="document-text-outline" size={20} color="#fff" /><T w="semibold" size={13.5} color="#fff">{t('عرض PDF')}</T></Tap>
      ) : null}
    </View>
  );
}

function BasketBar({ staff, basket, count, allOn, canAll, onSelectAll, onDone }: { staff: boolean; basket: Basket; count: number; allOn: boolean; canAll: boolean; onSelectAll: () => void; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<'share' | 'send' | null>(null);
  const [pickConv, setPickConv] = useState(false);
  const { role } = useAuth();
  const qc = useQueryClient();
  const pdf = async (student?: string) => {
    const me = role === 'agent' ? qc.getQueryData<AgentHome>(['agent-home'])?.agent : null;
    return makeOfferPdf(basket.programs, basket.scholarships, student, role === 'agent' ? { name: me?.company || me?.name || '', logo: await agencyLogoUrl(me?.logo), phone: me?.phone, email: me?.email } : null);
  };
  const share = async () => {
    setBusy('share');
    try {
      const { uri } = await pdf();
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: t('عرض StudyLim'), UTI: 'com.adobe.pdf' });
      else Alert.alert(t('المشاركة غير متاحة على الجهاز ده'));
    } catch (e) { Alert.alert(t('تعذر تجهيز الـ PDF'), e instanceof Error ? e.message : ''); } finally { setBusy(null); }
  };
  const sendTo = async (conversationId: string, phone: string, name: string) => {
    setPickConv(false);
    setBusy('send');
    try {
      const file = await pdf(name);
      await sendMedia(conversationId, phone, { ...file, mime: 'application/pdf', kind: 'document' }, offerCaption(lang as OfferLang, oneMajor(basket.programs)));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert(t('اتبعت'), t('العرض وصل لمحادثة {0}.', name));
      onDone();
    } catch (e) { Alert.alert(t('لم يُرسل العرض'), e instanceof Error ? e.message : ''); } finally { setBusy(null); }
  };
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T w="semibold" size={14} style={{ flex: 1 }}>{count ? t('{0} في العرض', [basket.programs.length ? t('{0} برنامج', basket.programs.length) : '', basket.scholarships.length ? t('{0} منحة', basket.scholarships.length) : ''].filter(Boolean).join(' + ')) : t('اختار برامج أو منح للعرض')}</T>
        {canAll ? <Tap onPress={onSelectAll} hitSlop={8}><T w="semibold" color={colors.brand}>{allOn ? t('إلغاء التحديد') : t('تحديد الكل')}</T></Tap> : null}
        <Tap onPress={onDone} hitSlop={8}><T w="semibold" color={colors.danger}>{t('إلغاء')}</T></Tap>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title={t('مشاركة PDF')} icon="share-outline" variant="soft" disabled={!count || !!busy} loading={busy === 'share'} onPress={share} style={{ flex: 1, height: 44 }} />
        {staff ? <Button title={t('إرسال لعميل')} icon="logo-whatsapp" disabled={!count || !!busy} loading={busy === 'send'} onPress={() => setPickConv(true)} style={{ flex: 1, height: 44 }} /> : null}
      </View>
      {staff ? <ConversationPicker visible={pickConv} onClose={() => setPickConv(false)} onPick={sendTo} /> : null}
    </View>
  );
}

function ConversationPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (id: string, phone: string, name: string) => void }) {
  const [q, setQ] = useState('');
  const conv = useConversations('all', 'students', useDeferredValue(q));
  const rows = useMemo(() => conv.data?.pages.flat().slice(0, 40) ?? [], [conv.data]);
  return (
    <Sheet visible={visible} onClose={onClose} title={t('إرسال العرض لـ')}>
      <SearchBar value={q} onChange={setQ} placeholder={t('ابحث باسم الطالب أو رقمه')} />
      {conv.isLoading ? <Loading /> : null}
      {rows.map((c) => {
        const name = contactName(c);
        const phone = digitsOnly(c.inbox_contacts?.phone);
        return (
          <Tap key={c.id} disabled={!phone} onPress={() => onPick(c.id, phone, name)} style={s.convRow}>
            <Avatar name={name} size={40} />
            <View style={{ flex: 1 }}>
              <T w="medium" size={15} numberOfLines={1}>{name}</T>
              <T size={12} color={colors.muted} numberOfLines={1}>{c.last_message_preview || (phone ? `+${phone}` : t('بدون رقم'))}</T>
            </View>
          </Tap>
        );
      })}
    </Sheet>
  );
}

type PickProps<T> = { picking: boolean; basket: Basket; toggle: (x: T) => void; onStartPick: (x: T) => void; onRows: (rows: T[], f?: ProgramFilters) => void };
/** A PDF offer stays readable: "Select all" takes at most this many of the shown results. */
const MAX_PICK = 100;

function ProgramsList({ picking, basket, toggle, onStartPick, onRows, initialTopic, initialSearch }: PickProps<Program> & { initialTopic?: Topic | null; initialSearch?: string }) {
  const [f, setF] = useState<ProgramFilters>({ ...EMPTY_FILTERS, topics: initialTopic ? [initialTopic] : [], search: initialSearch || '' });
  const deferred = useDeferredValue(f);
  const q = usePrograms(deferred);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  useEffect(() => { onRows(rows, deferred); }, [rows, deferred]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <View style={s.head}><ProgramFilterBar f={f} set={setF} /></View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={rows}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <View style={s.item}><ProgramCard p={item} selected={picking ? basket.programs.some((x) => x.id === item.id) : undefined} onPress={() => (picking ? toggle(item) : router.push(`/program/${item.id}`))} onLongPress={() => onStartPick(item)} /></View>}
          extraData={basket}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
          ListFooterComponent={q.isFetchingNextPage ? <Loading /> : <View style={{ height: 110 }} />}
          ListEmptyComponent={q.isError ? <Empty icon="school-outline" title={t('تعذر تحميل البرامج')} /> : <NoPrograms f={f} set={setF} />}
          keyboardDismissMode="on-drag"
        />
      )}
    </>
  );
}

function UniRow({ u }: { u: University }) {
  return (
    <Tap onPress={() => router.push(`/university/${u.id}`)} style={[s.card, { padding: 0, overflow: 'hidden', alignItems: 'stretch' }]}>
      <Cover uri={u.cover_image_url} seed={u.id} style={{ width: 104 }}>
        <View style={{ position: 'absolute', bottom: 8, start: 8 }}><UniLogo url={u.logo_url} size={40} /></View>
      </Cover>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" size={15} numberOfLines={2}>{loc(u, 'name')}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{[tv(u.city), countryLabel(u.country) || u.country].filter(Boolean).join(' · ')}</T>
        <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
          {u.majors_count ? <Badge label={t('{0} برنامج', u.majors_count)} fg={colors.brand} bg={colors.brandSoft} /> : null}
          {u.discount_percentage ? <Badge label={t('خصم {0}%', u.discount_percentage)} fg={colors.warning} bg={colors.warningSoft} /> : null}
        </View>
      </View>
      {u.min_price ? <View style={{ alignItems: 'flex-end' }}><T size={11} color={colors.muted}>{t('يبدأ من')}</T><T w="bold" color={colors.brand}>{money(u.min_price, u.country_slug === 'north-cyprus' ? 'EUR' : 'USD')}</T></View> : null}
      </View>
    </Tap>
  );
}

function UniversitiesList() {
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState<string | null>(null);
  const deferred = useDeferredValue(search);
  const { data: countries = [] } = useCountries();
  const q = useUniversities(deferred, country);
  return (
    <>
      <View style={s.head}>
        <SearchBar value={search} onChange={setSearch} placeholder={t('ابحث باسم الجامعة أو المدينة')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 8 }}>
          <Chip label={t('الكل')} active={!country} onPress={() => setCountry(null)} />
          {countries.map((c) => <Chip key={c} label={countryLabel(c) || c} active={country === c} onPress={() => setCountry(country === c ? null : c)} />)}
        </ScrollView>
      </View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={q.data || []}
          keyExtractor={(u) => u.id}
          renderItem={({ item }) => <View style={s.item}><UniRow u={item} /></View>}
          ListEmptyComponent={<Empty icon="business-outline" title={t('لا توجد جامعات')} />}
          ListFooterComponent={<View style={{ height: 110 }} />}
          keyboardDismissMode="on-drag"
        />
      )}
    </>
  );
}

function ScholarshipRow({ x, selected, onPress, onLongPress }: { x: Scholarship; selected?: boolean; onPress?: () => void; onLongPress?: () => void }) {
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} haptic={!!onPress} style={[s.card, { flexDirection: 'column', alignItems: 'stretch', gap: 6, overflow: 'hidden' }, selected && { borderColor: colors.brand, backgroundColor: colors.selected }]}>
      {x.card_image_url || x.universities?.cover_image_url ? <Cover uri={x.card_image_url || x.universities?.cover_image_url} seed={x.id} icon="ribbon" style={{ height: 110, marginHorizontal: -12, marginTop: -12, marginBottom: 4 }} overlay /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {selected !== undefined ? <Icon name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? colors.brand : colors.faint} /> : null}
        <T w="semibold" size={15} style={{ flex: 1 }} numberOfLines={2}>{schTitle(x)}</T>
        <Badge label={`${x.discount_percentage}%`} fg="#fff" bg={colors.gold} />
      </View>
      <T size={12.5} color={colors.muted}>{[loc(x.universities, 'name'), countryLabel(x.country) || x.country, tv(x.degree), tv(x.language)].filter(Boolean).join(' · ')}</T>
      {noArabic(x.short_description) ? <T size={13.5} numberOfLines={3}>{noArabic(x.short_description)}</T> : null}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        {x.discounted_price ? <T w="bold" color={colors.brand}>{t('{0} لكل سنوات الدراسة', money(x.discounted_price, x.currency))}</T> : null}
        {x.original_price ? <T size={12} color={colors.faint} style={{ textDecorationLine: 'line-through' }}>{money(x.original_price, x.currency)}</T> : null}
        {x.deadline ? <T size={12} color={colors.danger} style={{ marginStart: 'auto' }}>{t('آخر موعد')}{' '}{dateShort(x.deadline)}</T> : null}
      </View>
    </Tap>
  );
}

function ScholarshipsList({ picking, basket, toggle, onStartPick, onRows }: PickProps<Scholarship>) {
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const q = useScholarships(deferred);
  useEffect(() => { onRows(q.data || []); }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <View style={s.head}><SearchBar value={search} onChange={setSearch} placeholder={t('ابحث في المنح')} /></View>
      {q.isLoading ? <Loading /> : (
        <FlashList
          data={q.data || []}
          keyExtractor={(x) => x.id}
          renderItem={({ item }) => <View style={s.item}><ScholarshipRow x={item} selected={picking ? basket.scholarships.some((y) => y.id === item.id) : undefined} onPress={() => (picking ? toggle(item) : router.push(`/scholarship/${item.id}`))} onLongPress={() => onStartPick(item)} /></View>}
          extraData={basket}
          ListEmptyComponent={<Empty icon="ribbon-outline" title={t('لا توجد منح فعالة')} />}
          ListFooterComponent={<View style={{ height: 110 }} />}
        />
      )}
    </>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: colors.card, paddingHorizontal: 12, gap: 4 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  segOn: { borderBottomColor: colors.brand },
  head: { padding: 12, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  item: { paddingHorizontal: 12, paddingVertical: 5 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 8, paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pickFab: { position: 'absolute', end: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.brand, paddingHorizontal: 16, height: 46, borderRadius: 23, elevation: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  convRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  card: { flexDirection: 'row', gap: 12, padding: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
});
