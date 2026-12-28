import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { UniLogo } from './Programs';
import { Sheet } from './Sheet';
import { Button, Chip, Icon, SearchBar, T, Tap } from './ui';
import { RATE_NOTE } from './MyCommission';
import { gradePercent, useTierProgress, type ProgramHit } from '@/lib/agentPortal';
import { DEGREES, money } from '@/lib/catalog';
import { loc, t, tv } from '@/lib/i18n';
import { useBestPrograms, yearCommission, type Fit, type Want } from '@/lib/match';
import { colors, radius } from '@/lib/theme';

const BUDGETS = [2000, 3000, 5000, 8000];
const hit = ({ program: p }: Fit): ProgramHit => ({ id: p.id, name: p.name, name_en: p.name_en, degree: p.degree, language: p.language, university_id: p.university_id || p.universities?.id || '', university: p.universities?.name_en || p.universities?.name || '', country: p.universities?.country || null });
const price = (f: Fit) => (f.grant ? t('منحة {0} لكل السنوات', money(f.grant.price, f.grant.currency)) + (f.grant.annualFee ? ` ${t('+ {0} رسوم سنوية', money(f.grant.annualFee, f.grant.currency))}` : '') : f.perYear ? t('{0} في السنة', money(f.perYear, f.currency)) : t('السعر عند الطلب'));

/** "Where can this student go?" — the five that suit him, and in plain words why the rest do not. */
export function BestPrograms({ visible, onClose, onDone, grade = '', initial = [] }: { visible: boolean; onClose: () => void; onDone: (p: ProgramHit[]) => void; grade?: string; initial?: ProgramHit[] }) {
  const [w, setW] = useState<Omit<Want, 'percent'>>({ major: '', degree: DEGREES[0], language: null, budget: null });
  const [picked, setPicked] = useState<ProgramHit[]>(initial);
  useEffect(() => { if (visible) setPicked(initial); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const percent = gradePercent(grade);
  const q = useBestPrograms({ ...w, percent }, visible);
  const r = q.data;
  const toggle = (p: ProgramHit) => setPicked((c) => (c.some((x) => x.id === p.id) ? c.filter((x) => x.id !== p.id) : c.length >= 5 ? c : [...c, p]));
  const rate = useTierProgress(visible).data?.rate;
  const [showMine, setShowMine] = useState(false);
  const why: string[] = [];
  if (r?.overBudget) why.push(t('{0} برنامج فوق الميزانية، وأرخصهم {1} في {2}.', r.overBudget.count, price(r.overBudget.from), loc(r.overBudget.from.program.universities, 'name')));
  if (r?.otherLanguages.length) why.push(t('التخصص ده مش موجود بـ{0}. موجود بـ{1}.', tv(w.language), r.otherLanguages.map(tv).join('، ')));
  return (
    <Sheet visible={visible} onClose={onClose} title={t('الطالب ده ينفع فين؟')}>
      <View style={{ gap: 12 }}>
        <SearchBar value={w.major} onChange={(major) => setW({ ...w, major })} placeholder={t('التخصص… مثلا: صيدلة')} />
        <View style={s.chips}>{DEGREES.map((d) => <Chip key={d} label={tv(d)} active={w.degree === d} onPress={() => setW({ ...w, degree: d })} />)}</View>
        <View style={s.chips}>
          {['إنجليزي', 'تركي'].map((l) => <Chip key={l} label={tv(l)} active={w.language === l} onPress={() => setW({ ...w, language: w.language === l ? null : l })} />)}
          {BUDGETS.map((b) => <Chip key={b} label={t('لحد {0} في السنة', money(b, 'USD'))} active={w.budget === b} onPress={() => setW({ ...w, budget: w.budget === b ? null : b })} />)}
        </View>
        <T size={12.5} color={colors.muted}>{percent !== null ? t('معدل الطالب: {0}%', percent) : t('اكتب معدل الطالب في بياناته عشان الترشيح يبقى أدق.')}</T>

        {q.isLoading ? <ActivityIndicator color={colors.brand} style={{ marginVertical: 24 }} /> : q.isError ? <T color={colors.danger}>{t('حاول تاني')}</T> : null}
        {r?.blocked === 'grade' ? (
          <View style={s.note}>
            <Icon name="alert-circle-outline" size={20} color={colors.warning} />
            <View style={{ flex: 1, gap: 6 }}>
              <T size={13.5}>{t('التخصص ده بكالوريوس في قبرص بس، وقبرص محتاجة 60% على الأقل.')}</T>
              <Button title={t('شوف الدبلوم المناسب')} variant="soft" onPress={() => setW({ ...w, degree: 'دبلوم' })} />
            </View>
          </View>
        ) : null}
        {rate && r?.best.length ? (
          <Tap onPress={() => setShowMine(!showMine)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name={showMine ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.gold} />
            <T size={13} w="semibold" color={colors.gold}>{showMine ? t('إخفاء عمولتي') : t('إظهار عمولتي')}</T>
          </Tap>
        ) : null}
        {showMine ? <T size={12.5}>{RATE_NOTE}</T> : null}
        {r?.best.map((f) => {
          const h = hit(f), on = picked.some((x) => x.id === h.id);
          return (
            <Tap key={h.id} onPress={() => toggle(h)} style={[s.row, on && { borderColor: colors.brand, backgroundColor: colors.brandSoft }]}>
              <UniLogo url={f.program.universities?.logo_url} size={42} />
              <View style={{ flex: 1, gap: 2 }}>
                <T w="semibold" size={14.5} numberOfLines={2}>{loc(f.program, 'name')}</T>
                <T size={12.5} color={colors.muted} numberOfLines={1}>{[loc(f.program.universities, 'name'), tv(f.program.language)].filter(Boolean).join(' · ')}</T>
                <T size={13} w="semibold" color={f.grant ? colors.success : colors.brand}>{price(f)}</T>
                {showMine && rate && f.perYear ? <T size={12.5} w="semibold" color={colors.gold}>{t('عمولتك حوالي {0} عن كل سنة مدفوعة', money(yearCommission(f.perYear, rate), f.currency))}</T> : null}
              </View>
              <Icon name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.brand : colors.faint} />
            </Tap>
          );
        })}
        {r && !r.best.length && !r.blocked && !why.length ? <T color={colors.muted} style={{ textAlign: 'center' }}>{t('مفيش برامج مطابقة')}</T> : null}
        {why.length ? (
          <View style={s.note}>
            <Icon name="information-circle-outline" size={20} color={colors.info} />
            <View style={{ flex: 1, gap: 4 }}>{why.map((x) => <T key={x} size={13}>{x}</T>)}</View>
          </View>
        ) : null}
        {r?.best.length ? <T size={12} color={colors.faint}>{t('الترشيح حسب المعدل والميزانية واللغة. القبول النهائي قرار الجامعة.')}</T> : null}
        <Button title={picked.length ? t('تمام ({0})', picked.length) : t('تمام')} onPress={() => { onDone(picked); onClose(); }} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  note: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.chip },
});
