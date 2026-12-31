import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { StageBadge } from './AgentBits';
import { Button, Icon, T, Tap } from './ui';
import type { AppBrief } from '@/lib/agentPortal';
import { nextStep, type NextStep, type Turn } from '@/lib/agencyStep';
import { dayLabel } from '@/lib/format';
import { t } from '@/lib/i18n';
import { colors, radius } from '@/lib/theme';

const LOOK: Record<Turn, { fg: string; bg: string; who: string }> = {
  you: { fg: colors.warning, bg: colors.warningSoft, who: t('الدور عليك') },
  us: { fg: colors.brand, bg: colors.brandSoft, who: t('الدور علينا') },
  university: { fg: colors.info, bg: colors.infoSoft, who: t('عند الجامعة') },
  done: { fg: colors.success, bg: colors.successSoft, who: t('خلص') },
};

/** The first thing on a file: whose turn it is and what to do. */
export function StepCard({ step, lines = [], button }: { step: NextStep; lines?: (string | null | undefined)[]; button?: { title: string; onPress: () => void; loading?: boolean } }) {
  const l = LOOK[step.who];
  return (
    <View style={[s.step, { backgroundColor: l.bg }]}>
      <Icon name={step.icon} size={26} color={l.fg} />
      <View style={{ flex: 1, gap: 3 }}>
        <T size={12.5} w="semibold" color={l.fg}>{l.who}</T>
        <T w="bold" size={16}>{step.title}</T>
        {lines.filter(Boolean).map((x) => <T key={x} size={13.5} selectable>{x}</T>)}
        {button ? <Button title={button.title} onPress={button.onPress} loading={button.loading} style={{ marginTop: 8, height: 44 }} /> : null}
      </View>
    </View>
  );
}

/** One application in a list: who, what, and what happens now. */
export function AppRow({ a, last }: { a: AppBrief; last?: boolean }) {
  const n = nextStep(a.stage);
  return (
    <Tap style={[s.row, last && { borderBottomWidth: 0 }]} onPress={() => router.push(`/agent-app/${a.id}`)}>
      <View style={{ flex: 1, gap: 3 }}>
        <T w="semibold" size={15} numberOfLines={1}>{a.student}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{[a.program, a.university].filter(Boolean).join(' · ')}</T>
        {n.who === 'you' ? <T size={13} w="medium" color={colors.warning} numberOfLines={2}>{a.note || n.title}</T> : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <StageBadge stage={a.stage} />
        <T size={11} color={colors.faint}>{dayLabel(a.at)}</T>
      </View>
    </Tap>
  );
}

const s = StyleSheet.create({
  step: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
