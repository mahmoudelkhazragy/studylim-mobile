import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, T, Tap } from './ui';
import { useTierProgress } from '@/lib/agentPortal';
import { money, type Program } from '@/lib/catalog';
import { t } from '@/lib/i18n';
import { fitOf, yearCommission } from '@/lib/match';
import { colors, radius } from '@/lib/theme';

export const RATE_NOTE = t('النسب دي عامة. برجاء مراجعة العقد والنسب المكتوبة فيه لزيادة التأكيد.');

/** "How much will I earn?" on one programme. Closed until the agent taps: the student is often looking at the same screen. */
export function MyCommission({ program }: { program: Program }) {
  const [open, setOpen] = useState(false);
  const rate = useTierProgress().data?.rate;
  if (!rate) return null;
  const f = fitOf(program), amount = yearCommission(f.perYear, rate);
  return (
    <Tap onPress={() => setOpen(!open)} style={s.box}>
      <View style={s.row}>
        <Icon name="wallet-outline" size={22} color={colors.gold} />
        <T w="semibold" style={{ flex: 1 }}>{t('كام هكسب؟')}</T>
        <Icon name={open ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
      </View>
      {open ? (
        <View style={{ gap: 4 }}>
          {amount ? <T w="bold" size={20} color={colors.gold}>{t('حوالي {0} عن كل سنة مدفوعة', money(amount, f.currency))}</T> : null}
          <T size={13} color={colors.muted}>{t('{0}% من الرسوم المدفوعة فعليًا', rate)}</T>
          <T size={12.5} w="medium">{RATE_NOTE}</T>
        </View>
      ) : <T size={12.5} color={colors.muted}>{t('اضغط عشان تشوف عمولتك المتوقعة')}</T>}
    </Tap>
  );
}
const s = StyleSheet.create({
  box: { gap: 8, padding: 14, borderRadius: radius.lg, backgroundColor: colors.warningSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
