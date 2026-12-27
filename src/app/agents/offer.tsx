import { useBottomSpace } from '@/lib/useBottomSpace';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Badge, Button, Card, Chip, Empty, Icon, Loading, SearchBar, SectionTitle, T, Tap } from '@/components/ui';
import { buildOfferMessage, openErrorText, useAgent, useAgentOffers, useOpenAgentWhatsApp, type OfferLang } from '@/lib/agents';
import { colors } from '@/lib/theme';

const LANGS: [OfferLang, string][] = [['ar', 'عربي'], ['en', 'English'], ['fa', 'فارسی'], ['tr', 'Türkçe'], ['fr', 'Français']];
const money = (n: number | null, cur: string) => (n == null ? '—' : `${Math.round(n).toLocaleString('en')} ${cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur}`);

/** Pick scholarships, see the agent's own prices, and open the WhatsApp chat with the offer ready to review and send. */
export default function AgentOfferScreen() {
  const bottom = useBottomSpace(12);
  const { id } = useLocalSearchParams<{ id: string }>();
  const agent = useAgent(id);
  const offers = useAgentOffers(id);
  const openWa = useOpenAgentWhatsApp(id);
  const [picked, setPicked] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [lang, setLang] = useState<OfferLang | null>(null);
  const [studentPrice, setStudentPrice] = useState(true);

  const a = agent.data?.agent;
  const effLang: OfferLang = lang || ((['ar', 'en', 'fa', 'tr', 'fr'] as const).includes(a?.language as OfferLang) ? (a?.language as OfferLang) : 'ar');
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (offers.data || []).filter((o) => !q || `${o.title} ${o.title_en} ${o.university} ${o.university_ar} ${o.degree}`.toLowerCase().includes(q));
  }, [offers.data, search]);
  const chosen = (offers.data || []).filter((o) => picked.includes(o.id));
  const preview = a && chosen.length ? buildOfferMessage(effLang, a.contact_person || a.name, chosen, studentPrice) : '';

  if (agent.isLoading || offers.isLoading) return <Loading />;
  if (!a) return <Empty icon="alert-circle-outline" title="تعذر تحميل الوكيل" />;
  if (!offers.data?.length) return <Empty icon="pricetags-outline" title="مفيش منح عليها أسعار وكلاء" />;

  const toggle = (oid: string) => setPicked((p) => (p.includes(oid) ? p.filter((x) => x !== oid) : [...p, oid]));
  const go = () => {
    const wa = agent.data?.conversations?.find((c) => c.channel === 'whatsapp');
    const open = (conv: string) => router.replace({ pathname: '/chat/[id]', params: { id: conv, draft: preview } });
    if (wa) return open(wa.id);
    openWa.mutate(undefined, { onSuccess: open, onError: (e) => Alert.alert('تعذر فتح المحادثة', openErrorText(e)) });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <T size={13} color={colors.muted}>{`عرض لـ ${a.name}. الأسعار دي أسعار الوكيل الخاصة بيه، واللي عليها علامة ⭐ سعر مخصوص ليه.`}</T>
        <SectionTitle>لغة الرسالة</SectionTitle>
        <View style={s.wrap}>{LANGS.map(([k, l]) => <Chip key={k} label={l} active={effLang === k} onPress={() => setLang(k)} />)}</View>
        <View style={s.toggle}>
          <T size={14} style={{ flex: 1 }}>أظهر سعر الطالب كمان</T>
          <Switch value={studentPrice} onValueChange={setStudentPrice} trackColor={{ true: colors.brand }} />
        </View>
        <SectionTitle>{`المنح (${picked.length} مختارة)`}</SectionTitle>
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث بالجامعة أو التخصص" />
        <Card style={{ paddingVertical: 4 }}>
          {list.map((o) => {
            const on = picked.includes(o.id);
            return (
              <Tap key={o.id} onPress={() => toggle(o.id)} style={s.row}>
                <Icon name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.brand : colors.faint} />
                <View style={{ flex: 1, gap: 3 }}>
                  <T w="semibold" size={14} numberOfLines={1}>{o.university_ar || o.university}</T>
                  <T size={12.5} color={colors.muted} numberOfLines={2}>{[o.degree, o.title].filter(Boolean).join(' · ')}</T>
                  <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
                    <Badge label={`وكيل: ${money(o.agent_price, o.currency)}${o.custom_price ? ' ⭐' : ''}`} fg={colors.success} bg={colors.successSoft} />
                    <Badge label={`طالب: ${money(o.student_price, o.currency)}`} fg={colors.muted} bg={colors.bg} />
                  </View>
                </View>
              </Tap>
            );
          })}
        </Card>
        {preview ? (
          <>
            <SectionTitle>شكل الرسالة</SectionTitle>
            <Card><T size={13.5} selectable>{preview}</T></Card>
          </>
        ) : null}
      </ScrollView>
      <View style={[s.footer, { paddingBottom: bottom }]}>
        <Button title={picked.length ? `افتح واتساب الوكيل بالعرض (${picked.length})` : 'اختار منحة على الأقل'} icon="logo-whatsapp" disabled={!picked.length} loading={openWa.isPending} onPress={go} />
        <T size={11.5} color={colors.muted} style={{ textAlign: 'center' }}>الرسالة هتفتح في المحادثة وتقدر تعدّلها قبل الإرسال.</T>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  toggle: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  footer: { position: 'absolute', start: 0, end: 0, bottom: 0, padding: 16, paddingBottom: 28, gap: 6, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
