import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Button, Icon, SearchBar, T, Tap } from './ui';
import { Sheet } from './Sheet';
import { stageOf, useProgramSearch, type ProgramHit } from '@/lib/agentPortal';
import { colors, fonts, radius } from '@/lib/theme';
import { t, isRTL } from '@/lib/i18n';

const TONES = {
  info: { fg: colors.info, bg: colors.infoSoft },
  warn: { fg: colors.warning, bg: colors.warningSoft },
  good: { fg: colors.success, bg: colors.successSoft },
  bad: { fg: colors.danger, bg: colors.dangerSoft },
  muted: { fg: colors.muted, bg: colors.chip },
};

export function StageBadge({ stage }: { stage?: string | null }) {
  const s = stageOf(stage);
  const t = TONES[s.tone];
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <T size={12} w="semibold" color={t.fg} style={{ lineHeight: 17 }}>{s.label}</T>
    </View>
  );
}

/* ───────── Form field + program picker shared by the agency screens ───────── */

export function Field({ label, required, hint, error, ...p }: TextInputProps & { label: string; required?: boolean; hint?: string; error?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <T size={12.5} w="medium" color={colors.muted}>{label}{required ? ' *' : ''}</T>
      <TextInput placeholderTextColor={colors.faint} {...p} style={[fs.input, error ? { borderColor: colors.danger } : null, p.style]} />
      {error ? <T size={12} color={colors.danger}>{error}</T> : hint ? <T size={11.5} color={colors.faint}>{hint}</T> : null}
    </View>
  );
}

export function ProgramPicker({ visible, onClose, onDone, initial = [] }: { visible: boolean; onClose: () => void; onDone: (p: ProgramHit[]) => void; initial?: ProgramHit[] }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<ProgramHit[]>(initial);
  const res = useProgramSearch(visible ? q : '');
  const rows = (res.data?.pages || []).flat();
  const toggle = (p: ProgramHit) => setPicked((cur) => cur.some((x) => x.id === p.id) ? cur.filter((x) => x.id !== p.id) : cur.length >= 5 ? cur : [...cur, p]);
  return (
    <Sheet visible={visible} onClose={onClose} title={t('اختار البرامج (لحد ٥)')} scroll={false}>
      <View style={{ gap: 10, height: 520 }}>
        <SearchBar value={q} onChange={setQ} placeholder={t('الجامعة أو التخصص… مثلا: Final Dentistry')} />
        <FlatList
          data={rows}
          keyExtractor={(x) => x.id}
          keyboardShouldPersistTaps="handled"
          onEndReached={() => res.hasNextPage && !res.isFetchingNextPage && res.fetchNextPage()}
          ListEmptyComponent={res.isLoading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 20 }} /> : <T color={colors.muted} style={{ textAlign: 'center', marginTop: 20 }}>{t('مفيش برامج مطابقة')}</T>}
          renderItem={({ item }) => {
            const on = picked.some((x) => x.id === item.id);
            return (
              <Tap onPress={() => toggle(item)} style={[fs.prog, on && { backgroundColor: colors.brandSoft }]}>
                <Icon name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.brand : colors.faint} />
                <View style={{ flex: 1 }}>
                  <T w="medium" size={14} numberOfLines={1}>{item.name_en || item.name}</T>
                  <T size={12} color={colors.muted} numberOfLines={1}>{[item.university, item.degree, item.language].filter(Boolean).join(' · ')}</T>
                </View>
              </Tap>
            );
          }}
        />
        <Button title={picked.length ? t('تمام ({0})', picked.length) : t('تمام')} onPress={() => { onDone(picked); onClose(); }} />
      </View>
    </Sheet>
  );
}

const fs = StyleSheet.create({
  input: { minHeight: 46, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15.5, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
  prog: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 8, borderRadius: radius.md },
});
