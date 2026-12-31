import { router, type Href } from 'expo-router';
import { Image, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { RATE_NOTE } from '@/components/MyCommission';
import { AppRow } from '@/components/AgencyBlocks';
import { Card, Empty, Icon, Loading, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { firstSteps, money, useAgencyLogo, useAgentHome, useReferrals, useTierProgress } from '@/lib/agentPortal';
import { isAr } from '@/lib/i18n';
import { useAgentContracts } from '@/lib/contracts';
import { colors, radius } from '@/lib/theme';
import { chevron, t } from '@/lib/i18n';

function Kpi({ icon, label, value, tint, onPress }: { icon: IconName; label: string; value: string | number; tint: string; onPress?: () => void }) {
  return (
    <Tap onPress={onPress} style={s.kpi} disabled={!onPress}>
      <Icon name={icon} size={20} color={tint} />
      <T w="bold" size={22} style={{ lineHeight: 28 }}>{value}</T>
      <T size={12} color={colors.muted} numberOfLines={1}>{label}</T>
    </Tap>
  );
}

const STEP: Record<'logo' | 'contract' | 'student' | 'application', { icon: IconName; to: Href; title: string; hint: string }> = {
  logo: { icon: 'image-outline', to: '/(agent)/account', title: 'ضيف شعار وكالتك', hint: 'بيظهر على عروض الأسعار والبوسترات اللي بتبعتها لطلابك.' },
  contract: { icon: 'document-text-outline', to: '/agent-contract', title: 'وقّع عقد الشراكة', hint: 'العقد من الموبايل في دقيقتين، وبعد اعتماده العمولات بتتحسب لك.' },
  student: { icon: 'person-add-outline', to: '/agent-student/new', title: 'سجّل أول طالب', hint: 'صوّر الجواز والتطبيق يملا البيانات لوحده، واختار البرامج، وتابع الطلب من هنا.' },
  application: { icon: 'paper-plane-outline', to: '/(agent)/students', title: 'قدّم لطالبك على برنامج', hint: 'افتح الطالب واختار البرامج اللي تناسبه.' },
};

const QUICK: { icon: IconName; label: string; to: Href; main?: boolean }[] = [
  { icon: 'person-add', label: 'طالب جديد', to: '/agent-student/new', main: true },
  { icon: 'search', label: 'دوّر على برنامج', to: '/(agent)/programs' },
  { icon: 'image-outline', label: 'اعمل بوستر', to: '/agent-poster' },
  { icon: 'qr-code-outline', label: 'رابط وكالتي', to: '/(agent)/tools' },
];

export default function AgentHomeScreen() {
  const q = useAgentHome();
  const tp = useTierProgress();
  const ct = useAgentContracts();
  const wa = useReferrals().data?.wa;
  const d = q.data;
  const logo = useAgencyLogo(d?.agent.logo);
  if (q.isLoading) return <Loading />;
  if (!d) return <Empty icon="cloud-offline-outline" title={t('تعذر تحميل البيانات')} hint={q.error instanceof Error ? q.error.message : t('اسحب لتحت وحاول تاني')} />;
  const tier = d.agent.tier;
  const signed = !!ct.data?.contracts.some((c) => c.status === 'active' || c.status === 'pending');
  const start = d.is_owner !== false && !ct.isLoading ? firstSteps({ logo: d.agent.logo, students: d.counts.students, applications: d.counts.applications, signed, canSign: !!(ct.data?.is_owner && ct.data.templates.length) }) : null;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      <View style={s.hero}>
        <Tap onPress={() => router.push('/(agent)/account')} accessibilityLabel={t('شعار الوكالة')} style={s.logo}>
          {logo.data ? <Image source={{ uri: logo.data }} style={{ width: 46, height: 46 }} resizeMode="contain" /> : <Icon name="camera-outline" size={22} color={colors.brand} />}
        </Tap>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={13} color="rgba(255,255,255,0.8)">{t('أهلًا بيك')}</T>
          <T w="bold" size={20} color="#fff" numberOfLines={1}>{d.agent.company || d.agent.name}</T>
          <T size={12.5} color="rgba(255,255,255,0.8)">{[d.agent.code, tier ? t('مستوى {0}', isAr ? tier.name : tier.name_en || tier.name) : null].filter(Boolean).join(' · ')}</T>
        </View>
      </View>

      <View style={s.quick}>
        {QUICK.map((x) => (
          <Tap key={x.label} onPress={() => router.push(x.to)} style={s.quickItem}>
            <View style={[s.quickIcon, x.main && { backgroundColor: colors.brand }]}><Icon name={x.icon} size={24} color={x.main ? '#fff' : colors.brand} /></View>
            <T size={12.5} w="medium" numberOfLines={2} style={{ textAlign: 'center' }}>{t(x.label)}</T>
          </Tap>
        ))}
      </View>

      {d.attention.length ? (
        <View>
          <SectionTitle>{t('محتاج منك تتصرف')} ({d.attention.length})</SectionTitle>
          <Card style={{ padding: 0 }}>{d.attention.slice(0, 5).map((a, i, all) => <AppRow key={a.id} a={a} last={i === all.length - 1} />)}</Card>
          {d.attention.length > 5 ? <Tap onPress={() => router.push({ pathname: '/(agent)/students', params: { show: 'you' } })} style={{ paddingVertical: 10 }}><T w="semibold" size={14} color={colors.brand} style={{ textAlign: 'center' }}>{t('شوف الكل')}</T></Tap> : null}
        </View>
      ) : d.counts.applications ? (
        <View style={s.clear}><Icon name="checkmark-circle" size={22} color={colors.success} /><T size={14} w="medium" style={{ flex: 1 }}>{t('مفيش حاجة مستنياك دلوقتي.')}</T></View>
      ) : null}

      {start ? (
        <Card style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
            <T w="bold" size={16} style={{ flex: 1 }}>{t('ابدأ من هنا')}</T>
            <T size={12.5} color={colors.muted}>{t('{0} من {1}', start.count, start.steps.length)}</T>
          </View>
          {start.steps.map((x) => (
            <Tap key={x.key} disabled={x.done} onPress={() => router.push(STEP[x.key].to)} style={[s.step, x.key === start.next && { backgroundColor: colors.brandSoft }]}>
              <Icon name={x.done ? 'checkmark-circle' : STEP[x.key].icon} size={24} color={x.done ? colors.success : colors.brand} />
              <View style={{ flex: 1 }}>
                <T w="semibold" size={14.5} color={x.done ? colors.muted : colors.text}>{t(STEP[x.key].title)}</T>
                {x.key === start.next ? <T size={12.5} color={colors.muted}>{t(STEP[x.key].hint)}</T> : null}
              </View>
              {x.done ? null : <Icon name={chevron} size={18} color={colors.faint} />}
            </Tap>
          ))}
        </Card>
      ) : null}

      <View style={s.kpis}>
        <Kpi icon="people-outline" label={t('طلابي')} value={d.counts.students} tint={colors.brand} onPress={() => router.push({ pathname: '/(agent)/students', params: { show: 'all' } })} />
        <Kpi icon="hourglass-outline" label={t('طلبات شغالة')} value={d.counts.active} tint={colors.info} onPress={() => router.push({ pathname: '/(agent)/students', params: { show: 'working' } })} />
        <Kpi icon="ribbon-outline" label={t('قبول')} value={d.counts.accepted} tint={colors.success} onPress={() => router.push({ pathname: '/(agent)/students', params: { show: 'accepted' } })} />
        {d.is_owner !== false ? <Kpi icon="wallet-outline" label={t('مستحق لك')} value={money(d.money.due, d.money.currency)} tint={colors.gold} onPress={() => router.push('/agent-wallet')} />
          : <Kpi icon="alert-circle-outline" label={t('مستندات ناقصة')} value={d.counts.missing_docs} tint={colors.warning} onPress={() => router.push({ pathname: '/(agent)/students', params: { show: 'you' } })} />}
      </View>

      {d.recent.length ? (
        <View>
          <SectionTitle>{t('آخر التحديثات')}</SectionTitle>
          <Card style={{ padding: 0 }}>{d.recent.map((a, i, all) => <AppRow key={a.id} a={a} last={i === all.length - 1} />)}</Card>
        </View>
      ) : null}

      {tp.data?.levels?.length ? (() => {
        const p = tp.data;
        const nm = (x: { name: string; name_en: string | null } | null | undefined) => (x ? (isAr ? x.name : x.name_en || x.name) : '');
        const goal = p.next?.min || p.earned?.min || 1;
        const pct = Math.min(100, Math.round((p.paid / goal) * 100));
        return (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="trophy-outline" size={20} color={colors.gold} />
              <T w="semibold" style={{ flex: 1 }}>{t('طلاب دفعوا في {0}: {1}', p.year, p.paid)}</T>
              {p.earned ? <T size={12.5} w="semibold" color={colors.gold}>{nm(p.earned)}</T> : null}
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}><View style={{ height: 8, width: `${pct}%`, backgroundColor: colors.gold }} /></View>
            {p.rate ? (
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {p.levels.map((l) => (
                  <View key={l.name} style={[s.level, l.rate === p.rate && { borderColor: colors.gold, backgroundColor: colors.warningSoft }]}>
                    <T w="bold" size={16} color={l.rate === p.rate ? colors.gold : colors.text}>{l.rate}%</T>
                    <T size={11.5} color={colors.muted} numberOfLines={1}>{nm(l)}</T>
                  </View>
                ))}
              </View>
            ) : null}
            {p.rate ? <T size={12.5} w="medium">{t('نسبتك دلوقتي {0}% من الرسوم المدفوعة فعليًا.', p.rate)} {RATE_NOTE}</T> : null}
            <T size={12.5} color={colors.muted}>{p.next ? t('فاضلك {0} طالب وتبقى {1}', p.next.left, nm(p.next)) : t('وصلت لأعلى مستوى 🎉')}</T>
          </Card>
        );
      })() : null}

      {d.news.length ? (
        <View>
          <SectionTitle>{t('أخبار StudyLim')}</SectionTitle>
          {d.news.map((n) => (
            <Card key={n.id} style={{ gap: 4, marginBottom: 8 }}>
              <T w="semibold">{n.title}</T>
              <T size={13.5} color={colors.muted}>{n.content}</T>
            </Card>
          ))}
        </View>
      ) : null}
      <Tap disabled={!wa} onPress={() => wa && Linking.openURL(`https://wa.me/${wa}`)} style={s.refer}>
        <Icon name="logo-whatsapp" size={24} color={colors.whatsapp} />
        <View style={{ flex: 1 }}>
          <T w="semibold">{t('كلّم StudyLim')}</T>
          {d.agent.manager ? <T size={12.5} color={colors.muted}>{t('المسؤول عنك في StudyLim: {0}', d.agent.manager.name)}</T> : null}
        </View>
        <Icon name={chevron} size={18} color={colors.faint} />
      </Tap>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  logo: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  hero: { backgroundColor: colors.brand, borderRadius: radius.lg, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  quick: { flexDirection: 'row', gap: 8 },
  quickItem: { flex: 1, alignItems: 'center', gap: 6 },
  quickIcon: { width: 56, height: 56, borderRadius: radius.lg, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  clear: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.lg, backgroundColor: colors.successSoft },
  level: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 10, borderRadius: radius.md },
  refer: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.brandSoft, borderRadius: radius.lg, padding: 14 },
});
