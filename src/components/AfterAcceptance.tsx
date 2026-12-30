import { View } from 'react-native';
import { Badge, Card, Icon, SectionTitle, T } from '@/components/ui';
import { dateShort, timeOnly } from '@/lib/format';
import { lang } from '@/lib/i18n';
import { PANEL_WORDS as W, PAPER_WORDS, pick, SERVICE_WORDS, STAGE_WORDS } from '@/lib/shared/afterSales';
import { useAgencyAfterSales } from '@/lib/station';
import { colors } from '@/lib/theme';

const tone = (x: string): [string, string] => (['approved', 'completed'].includes(x) ? [colors.success, colors.successSoft] : ['missing', 'rejected', 'documents_needed', 'blocked'].includes(x) ? [colors.warning, colors.warningSoft] : [colors.info, colors.infoSoft]);

/** The agency's student after acceptance: where he stands, his appointments, and the papers still needed. Nothing shows before a file is opened. */
export function AfterAcceptance({ applicationId }: { applicationId: string }) {
  const d = useAgencyAfterSales(applicationId).data;
  if (!d) return null;
  return (
    <>
      <SectionTitle>{W.title[lang]}</SectionTitle>
      <View style={{ flexDirection: 'row' }}><Badge label={STAGE_WORDS[d.stage]?.[lang] ?? d.stage} fg={colors.brand} bg={colors.brandSoft} /></View>
      {d.services.map((s) => (
        <Card key={s.code} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T raw w="semibold" size={15} style={{ flex: 1 }}>{pick(s as never, 'name', lang)}</T><Badge label={SERVICE_WORDS[s.status]?.[lang] ?? s.status} fg={tone(s.status)[0]} bg={tone(s.status)[1]} /></View>
          {s.appointment_at ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="calendar-outline" size={17} color={colors.brand} /><T raw size={13.5} style={{ flex: 1 }}>{`${W.appointment[lang]}: ${dateShort(s.appointment_at)} ${timeOnly(s.appointment_at)}${s.appointment_place ? ` · ${s.appointment_place}` : ''}`}</T></View> : null}
          {s.due_date ? <T raw size={13.5}>{`${W.due[lang]}: ${dateShort(s.due_date)}`}</T> : null}
          {s.note ? <T raw size={13.5}>{s.note}</T> : null}
          {s.papers.map((p, i) => <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><View style={{ flex: 1 }}><T raw size={13.5}>{pick(p as never, 'label', lang)}{p.required ? '' : ` (${W.optional[lang]})`}</T>{p.reason ? <T raw size={12.5} color={colors.danger}>{p.reason}</T> : null}</View><Badge label={PAPER_WORDS[p.status]?.[lang] ?? p.status} fg={tone(p.status)[0]} bg={tone(p.status)[1]} /></View>)}
        </Card>))}
    </>
  );
}
