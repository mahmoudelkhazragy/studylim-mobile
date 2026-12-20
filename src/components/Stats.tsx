import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/lib/theme';
import { PERIODS, type Period } from '@/lib/stats';
import { Chip, Icon, T, Tap, type IconName } from './ui';

export function PeriodBar({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return <View style={{ flexDirection: 'row', gap: 8 }}>{PERIODS.map((p) => <Chip key={p.key} label={p.label} active={value === p.key} onPress={() => onChange(p.key)} />)}</View>;
}

export function Kpi({ icon, label, value, tone = 'brand', hint, onPress }: { icon: IconName; label: string; value: number | undefined; tone?: 'brand' | 'warning' | 'danger' | 'success' | 'info'; hint?: string; onPress?: () => void }) {
  const fg = tone === 'warning' ? colors.warning : tone === 'danger' ? colors.danger : tone === 'success' ? colors.success : tone === 'info' ? colors.info : colors.brand;
  const bg = tone === 'warning' ? colors.warningSoft : tone === 'danger' ? colors.dangerSoft : tone === 'success' ? colors.successSoft : tone === 'info' ? colors.infoSoft : colors.brandSoft;
  return (
    <Tap onPress={onPress} disabled={!onPress} haptic={!!onPress} style={s.kpi}>
      <View style={[s.icon, { backgroundColor: bg }]}><Icon name={icon} size={18} color={fg} /></View>
      <T w="bold" size={24} style={{ lineHeight: 32 }}>{value ?? '—'}</T>
      <T size={12.5} color={colors.muted} numberOfLines={2}>{label}</T>
      {hint ? <T size={11} color={colors.faint} numberOfLines={1}>{hint}</T> : null}
    </Tap>
  );
}

export const Grid = ({ children }: { children: React.ReactNode }) => <View style={s.grid}>{children}</View>;

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { width: '48%', flexGrow: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
});
