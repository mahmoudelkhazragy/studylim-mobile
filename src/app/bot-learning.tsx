// Owner review of answers the WhatsApp bot learned from staff replies.
// Approving copies the (optionally edited) Q/A into ai_knowledge_overrides,
// which the bot indexes and uses from the next hour on.
import { isRTL } from '@/lib/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { Badge, Button, Card, Empty, Loading, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

type Row = { id: string; question: string; answer: string; source: string; created_at: string };

function usePendingLearning(enabled = true) {
  return useQuery({
    queryKey: ['bot-learning'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from('ai_learned_answers')
        .select('id, question, answer, source, created_at').eq('status', 'pending')
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return (data || []) as Row[];
    },
  });
}

function Item({ r }: { r: Row }) {
  const qc = useQueryClient();
  const [q, setQ] = useState(r.question);
  const [a, setA] = useState(r.answer);
  const m = useMutation({
    mutationFn: async (approve: boolean) => {
      const { error } = await supabase.rpc('review_learned_answer', { p_id: r.id, p_approve: approve, p_question: q, p_answer: a });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bot-learning'] }),
    onError: (e: any) => Alert.alert('حصلت مشكلة', String(e?.message || e)),
  });
  return (
    <Card style={{ gap: 8 }}>
      <Badge label={r.source === 'human_reply_to_draft' ? 'رد موظف بدل رد البوت' : 'سؤال البوت مكنش عارفه'} fg={colors.brand} bg={colors.brandSoft} />
      <T size={12} color={colors.muted}>سؤال العميل</T>
      <TextInput value={q} onChangeText={setQ} multiline style={s.input} textAlign={isRTL ? 'right' : 'left'} />
      <T size={12} color={colors.muted}>الإجابة اللي البوت هيتعلمها (عدّلها وشيل أي بيانات خاصة بالعميل)</T>
      <TextInput value={a} onChangeText={setA} multiline style={[s.input, { minHeight: 90 }]} textAlign={isRTL ? 'right' : 'left'} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title="اعتمد" icon="checkmark" onPress={() => m.mutate(true)} loading={m.isPending && m.variables === true} style={{ flex: 1 }} />
        <Button title="ارفض" icon="close" variant="danger" onPress={() => m.mutate(false)} loading={m.isPending && m.variables === false} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

export default function BotLearning() {
  const { inboxScope } = useAuth();
  const allowed = inboxScope === 'all';
  const q = usePendingLearning(allowed);
  if (!allowed) return <Empty icon="lock-closed-outline" title="الشاشة دي للمديرين بس" />;
  if (q.isLoading) return <Loading />;
  return (
    <FlatList
      data={q.data || []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
      ListHeaderComponent={<T size={13} color={colors.muted}>دي ردود كتبها الفريق على أسئلة البوت مكنش يعرف يجاوبها. اللي تعتمده البوت هيستخدمه بعد كده.</T>}
      ListEmptyComponent={<Empty icon="school-outline" title="مفيش حاجة مستنية مراجعة" />}
      renderItem={({ item }) => <Item r={item} />}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
    />
  );
}

const s = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 10, padding: 10, fontSize: 14, color: colors.text, backgroundColor: colors.card, writingDirection: 'rtl' },
});
