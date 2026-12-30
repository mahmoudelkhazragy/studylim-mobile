import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Button, Chip, Icon, T, Tap } from '@/components/ui';
import { chevron, chevronBack } from '@/lib/i18n';
import { istToday, monthDays, shiftMonth } from '@/lib/station';
import { colors, radius } from '@/lib/theme';

const WEEK = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const HOURS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'];

/** A month to tap a day in, and the hour when it is an appointment (Istanbul time). Nothing native, so it ships as an update. */
export function DateSheet({ visible, title, value, withTime, onClose, onPick }: { visible: boolean; title: string; value?: string | null; withTime?: boolean; onClose: () => void; onPick: (day: string | null, time?: string) => void }) {
  const today = istToday();
  const [month, setMonth] = useState(today.slice(0, 7)), [day, setDay] = useState<string | null>(null), [time, setTime] = useState('10:00');
  useEffect(() => { if (!visible) return; const v = value ? (value.length > 10 ? new Date(new Date(value).getTime() + 3 * 3600_000).toISOString() : value) : ''; setDay(v ? v.slice(0, 10) : null); setMonth((v || today).slice(0, 7)); setTime(v.length > 10 ? v.slice(11, 16) : '10:00'); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={s.head}>
        <Tap accessibilityLabel="الشهر اللي فات" hitSlop={10} style={s.arrow} onPress={() => setMonth(shiftMonth(month, -1))}><Icon name={chevronBack} size={22} /></Tap>
        <T w="bold" size={16} raw>{month.split('-').reverse().join(' / ')}</T>
        <Tap accessibilityLabel="الشهر الجاي" hitSlop={10} style={s.arrow} onPress={() => setMonth(shiftMonth(month, 1))}><Icon name={chevron} size={22} /></Tap>
      </View>
      <View style={s.grid}>
        {WEEK.map((d) => <View key={d} style={s.cell}><T size={12} color={colors.faint}>{d}</T></View>)}
        {monthDays(month).map((d, i) => (d ? (
          <Tap key={d} accessibilityLabel={d} accessibilityState={{ selected: d === day }} style={s.cell} onPress={() => (withTime ? setDay(d) : onPick(d))}>
            <View style={[s.day, d === today && { borderWidth: 1, borderColor: colors.brand }, d === day && { backgroundColor: colors.brand }]}><T raw size={15} w={d === day ? 'bold' : 'regular'} color={d === day ? '#fff' : d < today ? colors.faint : colors.text}>{String(Number(d.slice(8)))}</T></View>
          </Tap>
        ) : <View key={`x${i}`} style={s.cell} />))}
      </View>
      {withTime ? <><T size={13} color={colors.muted} style={{ marginTop: 6 }}>الساعة بتوقيت إسطنبول</T><View style={s.hours}>{[...(HOURS.includes(time) ? [] : [time]), ...HOURS].map((h) => <Chip key={h} label={h} active={h === time} onPress={() => setTime(h)} />)}</View></> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {withTime ? <Button title="حفظ" style={{ flex: 1 }} disabled={!day} onPress={() => day && onPick(day, time)} /> : null}
        {value ? <Button title="شيل الموعد" variant="ghost" style={{ flex: 1 }} onPress={() => onPick(null)} /> : null}
      </View>
    </Sheet>
  );
}
const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' }, cell: { width: '14.28%', height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
});
