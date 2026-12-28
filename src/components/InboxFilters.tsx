import { ui } from '@/lib/uiText';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Icon, T, Tap } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { LEAD_STAGES } from '@/lib/crm';
import { useStaff } from '@/lib/crmQueries';
import { COUNTRIES, filterCount, filterIds, isFiltered, MAJORS, toggleMany, toggleOne, type FilterScope, type InboxFilter } from '@/lib/inboxFilter';
import { readPrefs, writePrefs } from '@/lib/prefs';
import { colors, fonts, radius } from '@/lib/theme';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T w="semibold" size={13.5} color={colors.muted}>{title}</T>
      <View style={s.wrap}>{children}</View>
    </View>
  );
}

/** Every way to narrow the inbox down, with the number of chats before it is applied and filters saved by name. */
export function InboxFilterSheet({ visible, value, scope, onClose, onApply }: { visible: boolean; value: InboxFilter; scope: FilterScope; onClose: () => void; onApply: (f: InboxFilter) => void }) {
  const { inboxScope } = useAuth();
  const { data: staff = [] } = useStaff();
  const [f, setF] = useState<InboxFilter>(value);
  const [saved, setSaved] = useState(() => readPrefs().inboxFilters || []);
  const [name, setName] = useState<string | null>(null);
  const [allCountries, setAllCountries] = useState(false);
  useEffect(() => { if (visible) { setF(value); setName(null); } }, [visible, value]);
  const count = useQuery({ queryKey: ['inbox-filter-count', f, scope], enabled: visible && isFiltered(f), queryFn: () => filterIds(f, scope), placeholderData: (p) => p });

  const keep = (next: typeof saved) => { setSaved(next); writePrefs({ inboxFilters: next }); };
  const save = () => {
    const n = (name || '').trim();
    if (!n) return;
    keep([...saved.filter((x) => x.name !== n), { name: n, filter: f }].slice(-12));
    setName(null);
  };
  const many = (k: 'status' | 'stage' | 'country' | 'major' | 'assignee', v: string, label: string) => (
    <Chip key={v} label={label} active={((f[k] || []) as string[]).includes(v)} onPress={() => setF(toggleMany(f, k, v))} />
  );
  const one = <K extends keyof InboxFilter>(k: K, v: InboxFilter[K], label: string) => (
    <Chip key={String(v)} label={label} active={f[k] === v} onPress={() => setF(toggleOne(f, k, v))} />
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <View style={s.head}>
          <T w="bold" size={18} style={{ flex: 1 }}>فلترة المحادثات</T>
          {isFiltered(f) ? <Tap onPress={() => setF({})} hitSlop={8}><T w="semibold" size={14} color={colors.danger}>مسح الكل</T></Tap> : null}
          <Tap onPress={onClose} hitSlop={10}><Icon name="close" size={26} color={colors.muted} /></Tap>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 20 }} keyboardShouldPersistTaps="handled">
          {saved.length ? (
            <Group title="فلاتر محفوظة">
              {saved.map((x) => (
                <Tap key={x.name} onPress={() => setF(x.filter)} onLongPress={() => Alert.alert('حذف الفلتر؟', x.name, [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: () => keep(saved.filter((y) => y.name !== x.name)) }])} style={s.saved}>
                  <Icon name="bookmark" size={14} color={colors.brand} />
                  <T raw w="medium" size={13}>{x.name}</T>
                </Tap>
              ))}
            </Group>
          ) : null}
          <Group title="الترتيب">
            <Chip label="الأحدث" active={!f.sort} onPress={() => setF({ ...f, sort: undefined })} />
            {one('sort', 'waiting', 'الأطول انتظارًا')}
            {one('sort', 'score', 'الأكثر جدية')}
          </Group>
          <Group title="آخر رسالة من">
            {one('last_by', 'contact', 'العميل (مستني رد)')}
            {one('last_by', 'team', 'الفريق')}
            {one('last_by', 'bot', 'البوت')}
          </Group>
          {inboxScope === 'all' ? (
            <Group title="الموظف المسؤول">
              {many('assignee', 'none', 'بدون مسؤول')}
              {staff.map((m) => many('assignee', m.id, m.name))}
            </Group>
          ) : null}
          <Group title="مرحلة العميل">{LEAD_STAGES.map((x) => many('stage', x.key, x.label))}</Group>
          <Group title="حالة المحادثة">
            {many('status', 'open', 'مفتوحة')}
            {many('status', 'resolved', 'تم الحل')}
            {many('status', 'snoozed', 'مؤجلة')}
          </Group>
          <Group title="آخر نشاط خلال">
            {one('days', 1, 'آخر ٢٤ ساعة')}
            {one('days', 3, 'آخر ٣ أيام')}
            {one('days', 7, 'آخر أسبوع')}
            {one('days', 30, 'آخر شهر')}
          </Group>
          <Group title="التخصص">{MAJORS.map(([k, l]) => many('major', k, l))}</Group>
          <Group title="المعدل">{[60, 70, 80, 90].map((n) => one('grade_min', n, `${n}% أو أكتر`))}</Group>
          <Group title="دولة الرقم">
            {COUNTRIES.slice(0, allCountries ? undefined : 8).map(([k, l]) => many('country', k, l))}
            {!allCountries ? <Chip label="دول أكتر" fg={colors.brand} onPress={() => setAllCountries(true)} /> : null}
          </Group>
          <Group title="جدية العميل">
            {one('score_min', 30, '30 أو أكتر')}
            {one('score_min', 50, '50 أو أكتر')}
            {one('score_min', 70, '70 أو أكتر')}
          </Group>
          <Group title="حاجات تانية">
            {one('docs', 'yes', '📎 بعت أوراق')}
            {one('ad', 'yes', '📣 جاي من إعلان')}
            {one('deal', 'yes', 'عنده صفقة')}
            {one('deal', 'no', 'من غير صفقة')}
            {one('bot', 'off', 'البوت واقف')}
            {one('bot', 'on', 'البوت شغال')}
          </Group>
          {filterCount(f) ? (name === null
            ? <Button title="حفظ الفلتر ده باسم" variant="soft" icon="bookmark-outline" onPress={() => setName('')} />
            : (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput autoFocus value={name} onChangeText={setName} placeholder={ui('مثال: سوريا طب أسنان')} placeholderTextColor={colors.faint} style={s.input} onSubmitEditing={save} returnKeyType="done" />
                <Button title="حفظ" onPress={save} disabled={!name.trim()} />
              </View>
            )) : null}
        </ScrollView>
        <View style={s.foot}>
          <Button title={!isFiltered(f) ? 'عرض الكل' : count.data && !count.isPlaceholderData ? `عرض ${count.data.total} محادثة` : 'عرض النتائج'} onPress={() => { onApply(f); onClose(); }} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 36, borderRadius: radius.pill, backgroundColor: colors.brandSoft },
  input: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingHorizontal: 12, minHeight: 46, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  foot: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.card },
});
