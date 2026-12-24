import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { StageBadge } from '@/components/AgentBits';
import { Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { money, useAgentHome, type AppBrief } from '@/lib/agentPortal';
import { dayLabel } from '@/lib/format';
import { colors, radius } from '@/lib/theme';

function Kpi({ icon, label, value, tint, onPress }: { icon: IconName; label: string; value: string | number; tint: string; onPress?: () => void }) {
  return (
    <Tap onPress={onPress} style={s.kpi} disabled={!onPress}>
      <Icon name={icon} size={20} color={tint} />
      <T w="bold" size={22} style={{ lineHeight: 28 }}>{value}</T>
      <T size={12} color={colors.muted} numberOfLines={1}>{label}</T>
    </Tap>
  );
}

function AppRow({ a, warn }: { a: AppBrief; warn?: boolean }) {
  return (
    <Tap style={s.row} onPress={() => router.push(`/agent-app/${a.id}`)}>
      <View style={{ flex: 1, gap: 3 }}>
        <T w="semibold" size={15} numberOfLines={1}>{a.student}</T>
        <T size={12.5} color={colors.muted} numberOfLines={1}>{[a.program, a.university].filter(Boolean).join(' · ')}</T>
        {warn && a.note ? <T size={12.5} color={colors.warning} numberOfLines={2}>{a.note}</T> : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <StageBadge stage={a.stage} />
        <T size={11} color={colors.faint}>{dayLabel(a.at)}</T>
      </View>
    </Tap>
  );
}

export default function AgentHomeScreen() {
  const q = useAgentHome();
  const d = q.data;
  if (q.isLoading) return <Loading />;
  if (!d) return <Empty icon="cloud-offline-outline" title="تعذر تحميل البيانات" hint={q.error instanceof Error ? q.error.message : 'اسحب لتحت وحاول تاني'} />;
  const tier = d.agent.tier;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      <View style={s.hero}>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={13} color="rgba(255,255,255,0.8)">أهلًا بيك</T>
          <T w="bold" size={20} color="#fff" numberOfLines={1}>{d.agent.company || d.agent.name}</T>
          <T size={12.5} color="rgba(255,255,255,0.8)">{[d.agent.code, tier ? `مستوى ${tier.name}` : null].filter(Boolean).join(' · ')}</T>
        </View>
        <Button title="طالب جديد" icon="person-add" variant="soft" onPress={() => router.push('/agent-student/new')} style={{ paddingHorizontal: 14 }} />
      </View>

      <View style={s.kpis}>
        <Kpi icon="people-outline" label="طلابي" value={d.counts.students} tint={colors.brand} onPress={() => router.push('/(agent)/students')} />
        <Kpi icon="hourglass-outline" label="طلبات شغالة" value={d.counts.active} tint={colors.info} />
        <Kpi icon="ribbon-outline" label="قبول" value={d.counts.accepted} tint={colors.success} />
        <Kpi icon="wallet-outline" label="مستحق لك" value={money(d.money.due, d.money.currency)} tint={colors.gold} onPress={() => router.push('/(agent)/account')} />
      </View>

      {d.attention.length ? (
        <View>
          <SectionTitle>محتاج منك تتصرف</SectionTitle>
          <Card style={{ padding: 0 }}>{d.attention.map((a) => <AppRow key={a.id} a={a} warn />)}</Card>
        </View>
      ) : null}

      <View>
        <SectionTitle>آخر التحديثات</SectionTitle>
        {d.recent.length ? <Card style={{ padding: 0 }}>{d.recent.map((a) => <AppRow key={a.id} a={a} />)}</Card>
          : (
            <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
              <Icon name="sparkles-outline" size={30} color={colors.brand} />
              <T w="semibold">سجّل أول طالب</T>
              <T size={13} color={colors.muted} style={{ textAlign: 'center' }}>صوّر الجواز والتطبيق يملا البيانات لوحده، واختار البرامج، وتابع الطلب من هنا.</T>
              <Button title="تسجيل طالب" icon="camera-outline" onPress={() => router.push('/agent-student/new')} />
            </Card>
          )}
      </View>

      <Tap onPress={() => router.push('/(agent)/account')} style={s.refer}>
        <Icon name="qr-code-outline" size={26} color={colors.brand} />
        <View style={{ flex: 1 }}>
          <T w="semibold">رابطك الخاص للطلاب</T>
          <T size={12.5} color={colors.muted}>أي طالب يكلمنا من رابطك أو QR بتاعك بيتسجّل باسمك تلقائيًا.</T>
        </View>
        <Icon name="chevron-back" size={18} color={colors.faint} />
      </Tap>

      {d.news.length ? (
        <View>
          <SectionTitle>أخبار StudyLim</SectionTitle>
          {d.news.map((n) => (
            <Card key={n.id} style={{ gap: 4, marginBottom: 8 }}>
              <T w="semibold">{n.title}</T>
              <T size={13.5} color={colors.muted}>{n.content}</T>
            </Card>
          ))}
        </View>
      ) : null}
      {d.agent.manager ? <T size={12.5} color={colors.faint} style={{ textAlign: 'center' }}>المسؤول عنك في StudyLim: {d.agent.manager.name}</T> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.brand, borderRadius: radius.lg, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  refer: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.brandSoft, borderRadius: radius.lg, padding: 14 },
});
