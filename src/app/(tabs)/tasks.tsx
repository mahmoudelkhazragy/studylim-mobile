import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { TaskForm } from '@/components/TaskForm';
import { Empty, Icon, Loading, T, Tap } from '@/components/ui';
import { PRIORITY } from '@/lib/crm';
import { dayKey, relativeDue } from '@/lib/format';
import { useCompleteTask, useMyTasks, type Task } from '@/lib/queries';
import { colors } from '@/lib/theme';

export default function Tasks() {
  const q = useMyTasks();
  const complete = useCompleteTask();
  const [adding, setAdding] = useState(false);

  const sections = useMemo(() => {
    const list = q.data || [];
    const today = dayKey(new Date().toISOString());
    const now = Date.now();
    const overdue: Task[] = [], todayL: Task[] = [], later: Task[] = [], none: Task[] = [];
    for (const t of list) {
      if (!t.due_date) none.push(t);
      else if (new Date(t.due_date).getTime() < now && dayKey(t.due_date) !== today) overdue.push(t);
      else if (dayKey(t.due_date) === today) todayL.push(t);
      else later.push(t);
    }
    return [
      { title: 'متأخرة', color: colors.danger, data: overdue },
      { title: 'اليوم', color: colors.brand, data: todayL },
      { title: 'القادمة', color: colors.muted, data: later },
      { title: 'بدون موعد', color: colors.muted, data: none },
    ].filter((sct) => sct.data.length);
  }, [q.data]);

  if (q.isLoading) return <Loading />;

  return (
    <View style={{ flex: 1 }}>
    <SectionList
      sections={sections}
      keyExtractor={(t) => t.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
      renderSectionHeader={({ section }) => (
        <T w="bold" size={14} color={section.color} style={{ marginTop: 12, marginBottom: 8 }}>{section.title} · {section.data.length}</T>
      )}
      renderItem={({ item }) => {
        const due = relativeDue(item.due_date);
        const pr = item.priority ? PRIORITY[item.priority] : null;
        return (
          <View style={s.card}>
            <Tap
              onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); complete.mutate(item.id); }}
              style={s.check}
              haptic={false}
              hitSlop={8}
            >
              <Icon name="ellipse-outline" size={26} color={colors.brand} />
            </Tap>
            <Tap onPress={() => item.lead_id && router.push(`/lead/${item.lead_id}`)} disabled={!item.lead_id} style={{ flex: 1, gap: 2 }} haptic={false}>
              <T w="semibold" size={15}>{item.title}</T>
              {item.leads?.name ? <T size={13} color={colors.brand}>{item.leads.name}</T> : null}
              {item.description ? <T size={13} color={colors.muted} numberOfLines={2}>{item.description}</T> : null}
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 2 }}>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                  <Icon name="time-outline" size={14} color={due.overdue ? colors.danger : colors.muted} />
                  <T size={12.5} color={due.overdue ? colors.danger : colors.muted}>{due.text}</T>
                </View>
                {pr ? <T size={12.5} color={pr.fg}>أولوية {pr.label}</T> : null}
              </View>
            </Tap>
          </View>
        );
      }}
      ListEmptyComponent={<Empty icon="checkmark-done-circle-outline" title="مفيش مهام مفتوحة" hint="أي مهمة تتعين لك هتظهر هنا." />}
    />
      <Tap onPress={() => setAdding(true)} style={s.fab}>
        <Icon name="add" size={24} color="#fff" />
        <T w="semibold" size={14} color="#fff">مهمة</T>
      </Tap>
      <Sheet visible={adding} onClose={() => setAdding(false)} title="مهمة جديدة">
        <TaskForm onDone={() => setAdding(false)} />
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  fab: { position: 'absolute', end: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.brand, paddingHorizontal: 18, height: 50, borderRadius: 25, elevation: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  card: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  check: { paddingTop: 1 },
});
