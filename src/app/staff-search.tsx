import { ui } from '@/lib/uiText';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Empty, Icon, Loading, SearchBar, SectionTitle, T, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

interface Prog { id: string; name: string; name_en: string | null; degree: string | null; language: string | null; uni: string; uni_en: string | null; country: string | null; prio: number | null; price: number | null; discounted: number | null; cash: number | null; deposit: number | null; prep: number | null; currency: string | null }
interface Res { programs: Prog[]; leads: { id: string; name: string | null; phone: string | null; status: string | null }[]; agents: { id: string; name: string; company: string | null; country: string | null }[] }

const n = (v: number | null) => (v ? Math.round(Number(v)).toLocaleString('en-US') : null);

/** One box for everything: "فاينل أسنان" → fees to copy, plus matching customers and agents. */
export default function StaffSearch() {
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q.trim());
  const r = useQuery({
    queryKey: ['staff-search', dq],
    enabled: dq.length >= 2,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_staff_search', { p_q: dq });
      if (error) throw error;
      return data as Res;
    },
  });
  const copy = (p: Prog) => {
    const cur = p.currency || 'USD';
    const lines = [`${p.uni} — ${p.name}${p.degree ? ` (${p.degree})` : ''}${p.language ? ` — ${p.language}` : ''}`,
      n(p.price) ? `${/ماجستير|دكتوراه/.test(p.degree || '') ? 'رسوم البرنامج كله' : 'الرسوم السنوية'}: ${n(p.price)} ${cur}` : null,
      n(p.discounted) && p.discounted !== p.price ? `بعد الخصم: ${n(p.discounted)} ${cur}` : null,
      n(p.cash) && p.cash !== p.discounted ? `عند الدفع النقدي: ${n(p.cash)} ${cur}` : null,
      n(p.prep) ? `سنة تحضيري: ${n(p.prep)} ${cur}` : null].filter(Boolean).join('\n');
    Clipboard.setStringAsync(lines);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };
  const d = r.data;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: ui('بحث شامل') }} />
      <View style={{ padding: 12 }}><SearchBar value={q} onChange={setQ} placeholder="فاينل أسنان، اسم عميل، رقم، وكالة…" /></View>
      {dq.length < 2 ? <Empty icon="search-outline" title="دوّر في البرامج والأسعار والعملاء والوكلاء" hint="مثلا: بيروني طب، أو رقم تليفون" /> : r.isLoading ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {d?.programs.length ? <SectionTitle>البرامج والأسعار (اضغط للنسخ)</SectionTitle> : null}
          {d?.programs.map((p) => (
            <Tap key={p.id} onPress={() => copy(p)} onLongPress={() => router.push(`/program/${p.id}`)} style={s.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {p.prio ? <T size={11} w="bold" color={colors.gold}>★{p.prio}</T> : null}
                <T w="semibold" size={14.5} style={{ flex: 1 }} numberOfLines={1}>{p.uni}</T>
                <Icon name="copy-outline" size={16} color={colors.faint} />
              </View>
              <T size={13.5} numberOfLines={1}>{p.name}{p.degree ? ` · ${p.degree}` : ''}{p.language ? ` · ${p.language}` : ''}</T>
              <T size={13} color={colors.brand} w="medium">
                {[n(p.discounted || p.price) ? `${n(p.discounted || p.price)} ${p.currency || ''}` : 'السعر غير مسجل', p.discounted && p.price && p.discounted !== p.price ? `بدل ${n(p.price)}` : null, n(p.cash) && p.cash !== p.discounted ? `كاش ${n(p.cash)}` : null].filter(Boolean).join(' · ')}
              </T>
            </Tap>
          ))}
          {d?.leads.length ? <SectionTitle>العملاء</SectionTitle> : null}
          {d?.leads.length ? <Card style={{ padding: 0 }}>{d.leads.map((l) => (
            <Tap key={l.id} style={s.row} onPress={() => router.push(`/lead/${l.id}`)}><Icon name="person-outline" size={18} color={colors.brand} /><T style={{ flex: 1 }} numberOfLines={1}>{l.name || l.phone}</T><T size={12} color={colors.muted}>{l.phone}</T></Tap>
          ))}</Card> : null}
          {d?.agents.length ? <SectionTitle>الوكلاء</SectionTitle> : null}
          {d?.agents.length ? <Card style={{ padding: 0 }}>{d.agents.map((a) => (
            <Tap key={a.id} style={s.row} onPress={() => router.push(`/agents/${a.id}`)}><Icon name="briefcase-outline" size={18} color={colors.brand} /><T style={{ flex: 1 }} numberOfLines={1}>{a.company || a.name}</T><T size={12} color={colors.muted}>{a.country}</T></Tap>
          ))}</Card> : null}
          {d && !d.programs.length && !d.leads.length && !d.agents.length ? <Empty icon="search-outline" title="مفيش نتايج" /> : null}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 12, gap: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
