import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Icon, Loading, T, Tap, type IconName } from './ui';
import { listTime } from '@/lib/format';
import { useTimeline, type TimelineEvent } from '@/lib/timeline';
import { colors } from '@/lib/theme';

const KIND: Record<TimelineEvent['kind'], { icon: IconName; color: string; label: string }> = {
  whatsapp: { icon: 'logo-whatsapp', color: colors.whatsapp, label: 'واتساب' },
  email: { icon: 'mail-outline', color: colors.brand, label: 'إيميل' },
  task: { icon: 'checkbox-outline', color: colors.warning, label: 'مهمة' },
  activity: { icon: 'pulse-outline', color: colors.muted, label: 'نشاط' },
  stage: { icon: 'git-commit-outline', color: colors.brand, label: 'مرحلة' },
  campaign: { icon: 'megaphone-outline', color: colors.success, label: 'حملة' },
  note: { icon: 'document-text-outline', color: colors.muted, label: 'ملاحظة' },
  application: { icon: 'school-outline', color: colors.brand, label: 'طلب' },
};
const FILTERS: { key: 'all' | 'messages' | 'work'; label: string }[] = [
  { key: 'all', label: 'الكل' }, { key: 'messages', label: 'الرسايل' }, { key: 'work', label: 'المهام والمراحل' },
];

/** Unified history for a lead (or an agency): one place to see every touchpoint. */
export function Timeline({ lead, agent, compact, email }: { lead?: string; agent?: string; compact?: boolean; email?: string | null }) {
  const q = useTimeline({ lead, agent }, compact ? 30 : 120);
  const [f, setF] = useState<'all' | 'messages' | 'work'>('all');
  const [more, setMore] = useState(false);
  if (q.isLoading) return <Loading />;
  if (q.isError) return <T size={13} color={colors.muted}>تعذر تحميل السجل</T>;
  const rows = (q.data ?? []).filter((e) => f === 'all' || (f === 'messages' ? ['whatsapp', 'email', 'campaign'].includes(e.kind) : !['whatsapp', 'email', 'campaign'].includes(e.kind)));
  const shown = more ? rows : rows.slice(0, 12);
  const open = (e: TimelineEvent) => {
    if (!e.ref_id) return;
    if (e.kind === 'whatsapp') router.push(`/chat/${e.ref_id}`);
    else if (e.kind === 'email') router.push(`/mail/thread/${e.ref_id}`);
    else if (e.kind === 'campaign') router.push(`/mail/campaign/${e.ref_id}`);
  };
  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {FILTERS.map((x) => <Chip key={x.key} label={x.label} active={f === x.key} onPress={() => setF(x.key)} />)}
        {email ? <Chip label="✉️ ابعت إيميل" onPress={() => router.push({ pathname: '/mail/compose', params: { to: email } })} /> : null}
      </ScrollView>
      {!shown.length ? <T size={13} color={colors.muted}>مفيش حاجة هنا لسه</T> : shown.map((e, i) => {
        const k = KIND[e.kind] ?? KIND.activity;
        return (
          <Tap key={`${e.kind}-${e.ref_id}-${e.at}-${i}`} onPress={() => open(e)} style={s.row} haptic={false}>
            <View style={s.rail}>
              <View style={[s.dot, { backgroundColor: `${k.color}22` }]}><Icon name={k.icon} size={15} color={k.color} /></View>
              {i < shown.length - 1 ? <View style={s.line} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: 12, gap: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <T size={12} w="semibold" color={k.color}>{k.label}{e.direction ? (e.direction === 'inbound' ? ' · وارد' : ' · صادر') : ''}</T>
                <View style={{ flex: 1 }} />
                <T size={11.5} color={colors.faint}>{listTime(e.at)}</T>
              </View>
              {e.title ? <T size={14} w="medium" numberOfLines={1}>{e.title}</T> : null}
              {e.body ? <T size={13} color={colors.muted} numberOfLines={2}>{e.body.replace(/\s+/g, ' ')}</T> : null}
            </View>
          </Tap>
        );
      })}
      {rows.length > 12 && !more ? <Tap onPress={() => setMore(true)}><T size={13} w="semibold" color={colors.brand} style={{ textAlign: 'center' }}>عرض الكل ({rows.length})</T></Tap> : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  rail: { alignItems: 'center', width: 28 },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginTop: 2 },
});
