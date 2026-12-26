import { router, Stack } from 'expo-router';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { UniLogo } from '@/components/Programs';
import { Button, Empty, Icon, Loading, T, Tap } from '@/components/ui';
import { effectivePrice, money, programScholarship, scholarshipTerms, useProgramsByIds, type Program, feeUnit } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { loc, t, tv } from '@/lib/i18n';
import { waLink } from '@/lib/public';
import { clearCompare, toggleCompare, useSaved } from '@/lib/saved';
import { colors, radius } from '@/lib/theme';

const ROWS: [string, (p: Program) => string][] = [
  ['الجامعة', (p) => loc(p.universities, 'name')],
  ['المدينة', (p) => [tv(p.universities?.city), countryLabel(p.universities?.country || p.country)].filter(Boolean).join(' · ')],
  ['الدرجة', (p) => tv(p.degree)],
  ['اللغة', (p) => tv(p.language)],
  ['المدة', (p) => (p.duration ? t('{0} سنوات', p.duration) : '—')],
  ['الرسوم', (p) => `${money(effectivePrice(p), p.price_currency)} ${feeUnit(p)}`],
  ['السعر قبل الخصم', (p) => (p.discounted_price && p.price && p.discounted_price < p.price ? money(p.price, p.price_currency) : '—')],
  ['السعر عند الدفع كاش', (p) => (p.cash_price ? money(p.cash_price, p.price_currency) : '—')],
  ['السنة التحضيرية', (p) => (p.prep_school_fee ? money(p.prep_school_fee, p.price_currency) : '—')],
  ['سعر المنحة', (p) => { const x = programScholarship(p); return x ? scholarshipTerms(x) : '—'; }],
];

export default function Compare() {
  const saved = useSaved();
  const q = useProgramsByIds(saved.compare);
  const list = q.data || [];
  const cheapest = list.length > 1 ? list.reduce((a, b) => ((effectivePrice(a) || Infinity) <= (effectivePrice(b) || Infinity) ? a : b)).id : null;

  if (!saved.compare.length) {
    return (
      <View style={{ flex: 1 }}>
        <Stack.Screen options={{ title: t('مقارنة البرامج') }} />
        <Empty icon="git-compare-outline" title={t('مفيش برامج للمقارنة')} hint={t('افتح أي برنامج واضغط على أيقونة المقارنة فوق. تقدر تقارن لحد 3 برامج.')} />
        <Button title={t('تصفح البرامج')} icon="school-outline" onPress={() => router.push('/catalog')} style={{ marginHorizontal: 24 }} />
      </View>
    );
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: t('مقارنة البرامج'), headerRight: () => <Tap onPress={clearCompare} hitSlop={8}><T w="semibold" color={colors.danger}>{t('مسح')}</T></Tap> }} />
      {q.isLoading ? <Loading /> : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={s.row}>
              <View style={s.label} />
              {list.map((p) => (
                <View key={p.id} style={[s.col, s.head]}>
                  <Tap onPress={() => toggleCompare(p.id)} hitSlop={8} style={{ alignSelf: 'flex-end' }}><Icon name="close-circle" size={20} color={colors.faint} /></Tap>
                  <UniLogo url={p.universities?.logo_url} size={44} />
                  <T w="semibold" size={14} numberOfLines={3} style={{ textAlign: 'center' }}>{loc(p, 'name')}</T>
                  {p.id === cheapest ? <T size={11.5} w="semibold" color={colors.success}>{t('الأوفر')}</T> : null}
                </View>
              ))}
            </View>
            {ROWS.map(([label, get], i) => (
              <View key={label} style={[s.row, i % 2 ? null : { backgroundColor: colors.card }]}>
                <View style={s.label}><T size={12.5} w="medium" color={colors.muted}>{t(label)}</T></View>
                {list.map((p) => <View key={p.id} style={s.col}><T size={13.5} style={{ textAlign: 'center' }}>{get(p) || '—'}</T></View>)}
              </View>
            ))}
            <View style={s.row}>
              <View style={s.label} />
              {list.map((p) => (
                <View key={p.id} style={[s.col, { gap: 6 }]}>
                  <Button title={t('التفاصيل')} variant="soft" onPress={() => router.push(`/program/${p.id}`)} style={{ height: 40 }} />
                  <Button title={t('قدّم')} onPress={() => router.push({ pathname: '/apply', params: { program: p.id } })} style={{ height: 40 }} />
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      )}
      <Button title={t('اسأل مستشار يساعدك تختار')} icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(t('محتار بين البرامج دي: {0}', list.map((p) => `${loc(p, 'name')} (${loc(p.universities, 'name')})`).join('، '))))} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', borderRadius: radius.sm },
  label: { width: 96, paddingVertical: 10, paddingHorizontal: 6, justifyContent: 'center' },
  col: { width: 150, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  head: { gap: 6, backgroundColor: colors.card, borderRadius: radius.lg, marginHorizontal: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
