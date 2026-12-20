import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ProgramCard, UniLogo } from '@/components/Programs';
import { Chip, Empty, Icon, Loading, T, Tap } from '@/components/ui';
import { money, useProgramsByIds, useUniversitiesByIds } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { loc, t, tv } from '@/lib/i18n';
import { toggleSaved, useSaved } from '@/lib/saved';
import { colors, radius } from '@/lib/theme';

export default function Saved() {
  const saved = useSaved();
  const [seg, setSeg] = useState<'programs' | 'universities'>('programs');
  const progs = useProgramsByIds(saved.programs);
  const unis = useUniversitiesByIds(saved.universities);
  const empty = seg === 'programs' ? !saved.programs.length : !saved.universities.length;
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: t('محفوظاتي') }} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Chip label={t('البرامج')} count={saved.programs.length} active={seg === 'programs'} onPress={() => setSeg('programs')} />
        <Chip label={t('الجامعات')} count={saved.universities.length} active={seg === 'universities'} onPress={() => setSeg('universities')} />
      </View>
      {empty ? <Empty icon="heart-outline" title={t('لسه ما حفظتش حاجة')} hint={t('اضغط على القلب في صفحة أي برنامج أو جامعة عشان تلاقيها هنا.')} /> : null}
      {seg === 'programs' ? (
        progs.isLoading && saved.programs.length ? <Loading /> : (progs.data || []).map((p) => (
          <View key={p.id}>
            <ProgramCard p={p} onPress={() => router.push(`/program/${p.id}`)} />
            <Tap onPress={() => toggleSaved('programs', p.id)} style={s.remove} hitSlop={8}><Icon name="heart" size={20} color={colors.danger} /></Tap>
          </View>
        ))
      ) : (
        unis.isLoading && saved.universities.length ? <Loading /> : (unis.data || []).map((u) => (
          <Tap key={u.id} onPress={() => router.push(`/university/${u.id}`)} style={s.uni}>
            <UniLogo url={u.logo_url} size={48} />
            <View style={{ flex: 1 }}>
              <T w="semibold" size={15}>{loc(u, 'name')}</T>
              <T size={12.5} color={colors.muted}>{[tv(u.city), countryLabel(u.country)].filter(Boolean).join(' · ')}{u.min_price ? ` · ${t('من')} ${money(u.min_price)}` : ''}</T>
            </View>
            <Tap onPress={() => toggleSaved('universities', u.id)} hitSlop={8}><Icon name="heart" size={22} color={colors.danger} /></Tap>
          </Tap>
        ))
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  remove: { position: 'absolute', bottom: 10, start: 18 },
  uni: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
