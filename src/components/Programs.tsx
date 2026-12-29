import type React from 'react';
import { Picture } from './Picture';
import { memo, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';
import { DEGREES, feeLabel, LANGUAGES, money, PRICE_CAPS, programScholarship, scholarshipTerms, useCountries, useSearchLists, useTaxonomy, useUniversities, type Program, type ProgramFilters, type Topic, type TopicOption, type University } from '@/lib/catalog';
import { useAuth } from '@/lib/auth';
import { waLink } from '@/lib/public';
import { Sheet } from './Sheet';
import { countryLabel } from '@/lib/crm';
import { colors, radius } from '@/lib/theme';
import { Empty, Badge, Button, Icon, Loading, SearchBar, T, Tap } from './ui';
import { useLoadTrouble } from '@/lib/loadTrouble';
import { lang, loc, t, tv } from '@/lib/i18n';
import { closestDepartments, optionScore, otherNames, popularMajors, universityFits } from '@/lib/majorSearch';

export function UniLogo({ url, size = 44 }: { url?: string | null; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: colors.bg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
      {url ? <Picture uri={url} style={{ width: size - 6, height: size - 6 }} contentFit="contain" /> : <Icon name="school-outline" size={size * 0.5} color={colors.brand} />}
    </View>
  );
}

export const ProgramCard = memo(function ProgramCard({ p, selected, onPress, onLongPress }: { p: Program; selected?: boolean; onPress: () => void; onLongPress?: () => void }) {
  const price = p.discounted_price || p.price;
  const sch = programScholarship(p);
  const discounted = !!(p.discounted_price && p.price && p.discounted_price < p.price);
  const fees: [string, number | null][] = [[t('السعر عند الدفع كاش'), p.cash_price], [t('رسوم التأمين (العربون)'), p.deposit_fee], [t('السنة التحضيرية'), p.prep_school_fee]];
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} style={[s.card, selected && { borderColor: colors.brand, backgroundColor: colors.selected }]}>
      <UniLogo url={p.universities?.logo_url} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" size={15} numberOfLines={2}>{loc(p, 'name')}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{loc(p.universities, 'name')}{p.universities?.city ? ` · ${tv(p.universities.city)}` : ''}</T>
        <View style={s.meta}>
          {p.degree ? <Badge label={tv(p.degree)} fg={colors.brand} bg={colors.brandSoft} /> : null}
          {p.language ? <Badge label={tv(p.language)} fg="#2F6F9F" bg={colors.infoSoft} /> : null}
          {p.duration ? <Badge label={t('{0} سنوات', p.duration)} fg={colors.muted} bg={colors.bg} /> : null}
        </View>
        {sch ? <T size={12.5} w="semibold" color={colors.success}>{t('سعر المنحة')}: {scholarshipTerms(sch)}</T> : null}
        <View style={s.fees}>
          {fees.map(([label, value]) => (value ? <T key={label} size={12} color={colors.muted}>{label}: <T size={12} w="semibold">{money(value, p.price_currency)}</T></T> : null))}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2, minWidth: 64 }}>
        {selected !== undefined ? (
          <Icon name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selected ? colors.brand : colors.faint} />
        ) : null}
        <T w="bold" size={15} color={colors.brand}>{money(price, p.price_currency)}</T>
        {price ? <T size={11} color={colors.muted}>{feeLabel(p)}</T> : null}
        {discounted ? <T size={11.5} color={colors.faint} style={{ textDecorationLine: 'line-through' }}>{money(p.price, p.price_currency)}</T> : null}
      </View>
    </Tap>
  );
});

type FilterKey = 'country' | 'degree' | 'language' | 'topic' | 'price';

function FilterButton({ label, value, onPress, onClear }: { label: string; value?: string | null; onPress: () => void; onClear?: () => void }) {
  const on = !!value;
  return (
    <Tap onPress={onPress} style={[s.fbtn, on && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
      <T w="medium" size={13} color={on ? '#fff' : colors.text} numberOfLines={1} style={{ maxWidth: 150 }}>{value || label}</T>
      {on && onClear ? (
        <Tap onPress={onClear} hitSlop={8} haptic={false}><Icon name="close-circle" size={16} color="#fff" /></Tap>
      ) : <Icon name="chevron-down" size={15} color={on ? '#fff' : colors.muted} />}
    </Tap>
  );
}

function OptionList({ options, value, onPick }: { options: { key: string; label: string; hint?: string }[]; value: string[]; onPick: (k: string | null) => void }) {
  return (
    <View>
      <Tap onPress={() => onPick(null)} style={s.opt}><T size={15} color={colors.muted} style={{ flex: 1 }}>{t('الكل')}</T>{!value.length ? <Icon name="checkmark" size={20} color={colors.brand} /> : null}</Tap>
      {options.map((o) => (
        <Tap key={o.key} onPress={() => onPick(o.key)} style={s.opt}>
          <T size={15} style={{ flex: 1 }}>{o.label}</T>
          {o.hint ? <T size={12} color={colors.faint}>{o.hint}</T> : null}
          {value.includes(o.key) ? <Icon name="checkmark-circle" size={22} color={colors.brand} /> : null}
        </Tap>
      ))}
    </View>
  );
}

function TopicPicker({ value, onPick }: { value: Topic[]; onPick: (t: Topic) => void }) {
  const { data = [], isLoading } = useTaxonomy();
  const [q, setQ] = useState('');
  const lists = useSearchLists();
  const list = useMemo(() => {
    const typed = q.trim();
    if (!typed) return data.filter((x) => x.kind === 'field').slice(0, 200);
    const names = (x: TopicOption) => [x.label, x.name_ar, x.name_en, ...otherNames(x.name_ar || x.label, lists.data?.synonyms)].filter(Boolean) as string[];
    return data.map((x) => ({ x, s: optionScore(names(x), typed) })).filter((r) => r.s >= 0.5).sort((a, b) => b.s - a.s).slice(0, 200).map((r) => r.x);
  }, [data, q, lists.data]);
  return (
    <View style={{ gap: 8 }}>
      <SearchBar value={q} onChange={setQ} placeholder={t('دوّر في التخصصات: أسنان، صيدلة، Computer…')} />
      {isLoading ? <Loading /> : null}
      {!q ? <T size={12} color={colors.muted}>{t('الأكثر برامج أولاً — اكتب للبحث في كل التخصصات والكليات')}</T> : null}
      {value.length ? <View style={s.wrap}>{value.map((v) => <FilterButton key={`${v.kind}-${v.id}`} label="" value={v.label} onPress={() => onPick(v)} onClear={() => onPick(v)} />)}</View> : null}
      {list.map((x) => (
        <Tap key={`${x.kind}-${x.id}`} onPress={() => onPick({ kind: x.kind, id: x.id, label: x.label })} style={s.opt}>
          <Icon name={x.kind === 'faculty' ? 'business-outline' : 'school-outline'} size={18} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <T size={15}>{x.label}</T>
            {x.kind === 'faculty' ? <T size={11.5} color={colors.muted}>{t('كلية كاملة')}</T> : x.name_en && x.name_en !== x.label ? <T size={11.5} color={colors.faint} numberOfLines={1}>{x.name_en}</T> : null}
          </View>
          <Badge label={`${x.programs}`} fg={colors.brand} bg={colors.brandSoft} />
          {value.some((v) => v.id === x.id && v.kind === x.kind) ? <Icon name="checkmark-circle" size={22} color={colors.brand} /> : null}
        </Tap>
      ))}
    </View>
  );
}

export function ProgramFilterBar({ f, set }: { f: ProgramFilters; set: (f: ProgramFilters) => void }) {
  const { data: countries = [] } = useCountries();
  const [open, setOpen] = useState<FilterKey | null>(null);
  const close = () => setOpen(null);
  const titles: Record<FilterKey, string> = { country: t('الدولة'), degree: t('الدرجة'), language: t('لغة الدراسة'), topic: t('التخصص'), price: t('أقصى سعر سنوي') };
  const any = isNarrowed(f) || !!f.search;
  const several = (list: string[]) => (!list.length ? null : list.length === 1 ? list[0] : `${list[0]} +${list.length - 1}`);
  const flip = (key: 'country' | 'degree' | 'language', k: string | null) => set({ ...f, [key]: k === null ? [] : f[key].includes(k) ? f[key].filter((x) => x !== k) : [...f[key], k] });
  const flipTopic = (x: Topic) => set({ ...f, topics: withTopic(f.topics, x) });
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const tax = useTaxonomy();
  const unis = useUniversities('', null);
  const lists = useSearchLists(focused);
  const term = f.search.trim();
  // Live suggestions while typing: specialisations and universities you can pick as filters.
  const sugg = useMemo(() => {
    if (!focused || term.length < 2) return { topics: [] as TopicOption[], unis: [] as University[] };
    // Any spelling and the words students use: "اسنان", "اشعة", "pharmacy", "هاليتش".
    const names = (x: TopicOption) => [x.label, x.name_ar, x.name_en, ...otherNames(x.name_ar || x.label, lists.data?.synonyms)].filter(Boolean) as string[];
    return {
      topics: (tax.data || []).map((x) => ({ x, s: optionScore(names(x), term) })).filter((r) => r.s >= 0.6).sort((a, b) => b.s - a.s).slice(0, 5).map((r) => r.x),
      unis: (unis.data || []).filter((u) => universityFits(u, term)).slice(0, 4),
    };
  }, [focused, term, tax.data, unis.data, lists.data]);
  const pickTopic = (x: TopicOption) => { set({ ...f, topics: f.topics?.some((v) => v.id === x.id) ? f.topics : withTopic(f.topics, { kind: x.kind, id: x.id, label: x.label }), search: '' }); inputRef.current?.blur(); setFocused(false); };
  const pickUni = (u: University) => { set({ ...f, universities: [...(f.universities || []).filter((v) => v.id !== u.id), { id: u.id, label: loc(u, 'name') }], search: '' }); inputRef.current?.blur(); setFocused(false); };
  const showSugg = sugg.topics.length > 0 || sugg.unis.length > 0;
  return (
    <View style={{ gap: 8 }}>
      <SearchBar value={f.search} onChange={(search) => set({ ...f, search })} placeholder={t('ابحث عن تخصص أو جامعة…')} inputRef={inputRef}
        onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 150)} onSubmit={() => setFocused(false)} />
      {showSugg ? (
        <View style={s.sugg}>
          {sugg.topics.map((x) => (
            <Tap key={`${x.kind}-${x.id}`} onPress={() => pickTopic(x)} style={s.suggRow}>
              <Icon name={x.kind === 'faculty' ? 'library-outline' : 'school-outline'} size={18} color={colors.brand} />
              <T size={14.5} style={{ flex: 1 }} numberOfLines={1}>{x.label}</T>
              <T size={12} color={colors.muted}>{t('{0} برنامج', x.programs)}</T>
            </Tap>
          ))}
          {sugg.unis.map((u) => (
            <Tap key={u.id} onPress={() => pickUni(u)} style={s.suggRow}>
              <Icon name="business-outline" size={18} color={colors.info} />
              <T size={14.5} style={{ flex: 1 }} numberOfLines={1}>{loc(u, 'name')}</T>
              <T size={12} color={colors.muted}>{tv(u.city)}</T>
            </Tap>
          ))}
          <Tap onPress={() => { inputRef.current?.blur(); setFocused(false); }} style={[s.suggRow, { borderBottomWidth: 0 }]}>
            <Icon name="search" size={18} color={colors.muted} />
            <T size={14} color={colors.muted} style={{ flex: 1 }} numberOfLines={1}>{t('كل النتائج لـ "{0}"', f.search.trim())}</T>
          </Tap>
        </View>
      ) : null}
      <View style={s.wrap}>
        {(f.universities || []).map((u) => { const drop = () => set({ ...f, universities: f.universities!.filter((v) => v.id !== u.id) }); return <FilterButton key={u.id} label={t('الجامعة')} value={u.label} onPress={drop} onClear={drop} />; })}
        <FilterButton label={t('التخصص')} value={several((f.topics || []).map((x) => x.label))} onPress={() => setOpen('topic')} onClear={() => set({ ...f, topics: [] })} />
        <FilterButton label={t('الدرجة')} value={several(f.degree.map(tv))} onPress={() => setOpen('degree')} onClear={() => set({ ...f, degree: [] })} />
        <FilterButton label={t('اللغة')} value={several(f.language.map(tv))} onPress={() => setOpen('language')} onClear={() => set({ ...f, language: [] })} />
        <FilterButton label={t('الدولة')} value={several(f.country.map((c) => countryLabel(c) || c))} onPress={() => setOpen('country')} onClear={() => set({ ...f, country: [] })} />
        <FilterButton label={t('السعر')} value={f.maxPrice ? t('حتى {0}', money(f.maxPrice)) : null} onPress={() => setOpen('price')} onClear={() => set({ ...f, maxPrice: null })} />
        <Tap onPress={() => set({ ...f, scholarshipOnly: !f.scholarshipOnly })} style={[s.fbtn, f.scholarshipOnly && { backgroundColor: colors.gold, borderColor: colors.gold }]}>
          <T w="medium" size={13} color={f.scholarshipOnly ? '#fff' : colors.text}>{t('⭐ منحة')}</T>
        </Tap>
        {any ? <Tap onPress={() => set({ ...EMPTY_FILTERS })} style={[s.fbtn, { borderStyle: 'dashed' }]}><T w="medium" size={13} color={colors.danger}>{t('مسح الكل')}</T></Tap> : null}
      </View>
      <Sheet visible={!!open} onClose={close} title={open ? titles[open] : ''}>
        {open === 'topic' ? <TopicPicker value={f.topics || []} onPick={flipTopic} /> : null}
        {open === 'degree' ? <OptionList options={DEGREES.map((d) => ({ key: d, label: tv(d) }))} value={f.degree} onPick={(k) => flip('degree', k)} /> : null}
        {open === 'language' ? <OptionList options={LANGUAGES.map((d) => ({ key: d, label: tv(d) }))} value={f.language} onPick={(k) => flip('language', k)} /> : null}
        {open === 'country' ? <OptionList options={countries.map((c) => ({ key: c, label: countryLabel(c) || c }))} value={f.country} onPick={(k) => flip('country', k)} /> : null}
        {open === 'price' ? <OptionList options={PRICE_CAPS.map((p) => ({ key: String(p), label: t('حتى {0} سنوياً', money(p)) }))} value={f.maxPrice ? [String(f.maxPrice)] : []} onPick={(k) => { set({ ...f, maxPrice: k ? Number(k) : null }); close(); }} /> : null}
        {open && open !== 'price' ? <Button title={t('تمام')} onPress={close} style={{ marginTop: 14 }} /> : null}
      </Sheet>
    </View>
  );
}

export const EMPTY_FILTERS: ProgramFilters = { search: '', country: [], degree: [], language: [], maxPrice: null, scholarshipOnly: false, topics: [], universities: [] };
const isNarrowed = (f: ProgramFilters) => !!(f.country.length || f.degree.length || f.language.length || f.topics?.length || f.universities?.length || f.maxPrice || f.scholarshipOnly || f.universityId);
const withTopic = (list: Topic[] | undefined, x: Topic): Topic[] => { const now = list || []; return now.some((v) => v.id === x.id && v.kind === x.kind) ? now.filter((v) => !(v.id === x.id && v.kind === x.kind)) : [...now, x]; };

const s = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: 'flex-start' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  fees: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fbtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  sugg: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  suggRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});

/** Never a dead end: the nearest majors, or the same text without the other choices. */
export function NoPrograms({ f, set }: { f: ProgramFilters; set: (f: ProgramFilters) => void }) {
  const trouble = useLoadTrouble();
  const { role } = useAuth();
  const typed = f.search.trim();
  const narrowed = isNarrowed(f);
  const lists = useSearchLists(!!typed);
  const near = useMemo(() => {
    if (!typed) return [];
    const found = closestDepartments(typed, lang === 'ar' ? lists.data?.departments ?? [] : popularMajors(lang));
    return found.length ? found : popularMajors(lang).slice(0, 6);
  }, [typed, lists.data]);
  if (trouble) return <Empty icon="cloud-offline-outline" title="" />;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 14 }}>
      <Icon name="school-outline" size={34} color={colors.brand} />
      <T w="semibold" size={16} style={{ textAlign: 'center' }}>{narrowed ? t('مفيش برنامج بكل الاختيارات دي مع بعض') : t('ملقيناش برنامج بالاسم ده')}</T>
      {narrowed ? <Tap onPress={() => set({ ...EMPTY_FILTERS, search: f.search })} style={s.fbtn}><T w="medium" size={14} color={colors.brand}>{t('شيل باقي الاختيارات')}</T></Tap> : null}
      {!narrowed && near.length ? (
        <View style={[s.wrap, { justifyContent: 'center' }]}>
          {near.map((m) => <Tap key={m} onPress={() => set({ ...f, search: m })} style={s.fbtn}><T w="medium" size={14}>{m}</T></Tap>)}
        </View>
      ) : null}
      {typed && role !== 'staff' && role !== 'agent' ? <Tap onPress={() => Linking.openURL(waLink(t('السلام عليكم، بدور على {0}', typed)))} style={s.fbtn}><Icon name="logo-whatsapp" size={18} color={colors.success} /><T w="medium" size={14}>{t('اسأل مستشار على واتساب')}</T></Tap> : null}
    </View>
  );
}
