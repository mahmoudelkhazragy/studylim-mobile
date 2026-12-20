import { Image } from 'expo-image';
import { memo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { DEGREES, LANGUAGES, money, PRICE_CAPS, useCountries, type Program, type ProgramFilters } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { colors, radius } from '@/lib/theme';
import { Badge, Chip, Icon, SearchBar, T, Tap } from './ui';

export function UniLogo({ url, size = 44 }: { url?: string | null; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: colors.bg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
      {url ? <Image source={url} style={{ width: size - 6, height: size - 6 }} contentFit="contain" /> : <Icon name="school-outline" size={size * 0.5} color={colors.brand} />}
    </View>
  );
}

export const ProgramCard = memo(function ProgramCard({ p, selected, onPress, onLongPress }: { p: Program; selected?: boolean; onPress: () => void; onLongPress?: () => void }) {
  const price = p.discounted_price || p.price;
  const discounted = !!(p.discounted_price && p.price && p.discounted_price < p.price);
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} style={[s.card, selected && { borderColor: colors.brand, backgroundColor: colors.selected }]}>
      <UniLogo url={p.universities?.logo_url} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" size={15} numberOfLines={2}>{p.name}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{p.universities?.name}{p.universities?.city ? ` · ${p.universities.city}` : ''}</T>
        <View style={s.meta}>
          {p.degree ? <Badge label={p.degree} fg={colors.brand} bg={colors.brandSoft} /> : null}
          {p.language ? <Badge label={p.language} fg="#2F6F9F" bg={colors.infoSoft} /> : null}
          {p.duration ? <Badge label={`${p.duration} سنوات`} fg={colors.muted} bg={colors.bg} /> : null}
          {p.has_scholarship && p.scholarship_percentage ? <Badge label={`منحة ${p.scholarship_percentage}%`} fg={colors.warning} bg={colors.warningSoft} /> : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2, minWidth: 64 }}>
        {selected !== undefined ? (
          <Icon name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selected ? colors.brand : colors.faint} />
        ) : null}
        <T w="bold" size={15} color={colors.brand}>{money(price, p.price_currency)}</T>
        {discounted ? <T size={11.5} color={colors.faint} style={{ textDecorationLine: 'line-through' }}>{money(p.price, p.price_currency)}</T> : null}
      </View>
    </Tap>
  );
});

export function ProgramFilterBar({ f, set }: { f: ProgramFilters; set: (f: ProgramFilters) => void }) {
  const { data: countries = [] } = useCountries();
  return (
    <View style={{ gap: 8 }}>
      <SearchBar value={f.search} onChange={(search) => set({ ...f, search })} placeholder="ابحث عن تخصص: طب أسنان، هندسة، Computer…" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip label="كل الدول" active={!f.country} onPress={() => set({ ...f, country: null })} />
        {countries.map((c) => <Chip key={c} label={countryLabel(c) || c} active={f.country === c} onPress={() => set({ ...f, country: f.country === c ? null : c })} />)}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {DEGREES.map((d) => <Chip key={d} label={d} active={f.degree === d} onPress={() => set({ ...f, degree: f.degree === d ? null : d })} />)}
        <View style={s.div} />
        {LANGUAGES.map((l) => <Chip key={l} label={l} active={f.language === l} onPress={() => set({ ...f, language: f.language === l ? null : l })} />)}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip label="⭐ عليها منحة" active={!!f.scholarshipOnly} onPress={() => set({ ...f, scholarshipOnly: !f.scholarshipOnly })} />
        <View style={s.div} />
        {PRICE_CAPS.map((p) => <Chip key={p} label={`حتى ${money(p)}`} active={f.maxPrice === p} onPress={() => set({ ...f, maxPrice: f.maxPrice === p ? null : p })} />)}
      </ScrollView>
    </View>
  );
}

export const EMPTY_FILTERS: ProgramFilters = { search: '', country: null, degree: null, language: null, maxPrice: null, scholarshipOnly: false };

const s = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: 'flex-start' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  div: { width: 1, backgroundColor: colors.border, marginHorizontal: 2 },
});
