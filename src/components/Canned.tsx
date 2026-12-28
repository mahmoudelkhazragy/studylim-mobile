import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useCannedResponses } from '@/lib/queries';
import { VoiceRecorder } from '@/components/ChatTools';
import { Voice } from '@/components/MessageBubble';
import { uploadCannedVoice } from '@/lib/cannedVoice';
import { ui } from '@/lib/uiText';
import { isRTL } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';

/** The five groups a counsellor picks from. A reply's stored category (free text, e.g. "قبرص · العروض والأسعار")
 *  is mapped onto one of them; replies saved from here store the group name itself. */
export const CANNED_GROUPS = [
  { key: 'welcome', label: 'ترحيب ومتابعة', icon: 'hand-left-outline', re: /ترحيب|استقبال|تأهيل|متابعة|اعتراض|welcome|greet/i },
  { key: 'offers', label: 'المنح والأسعار', icon: 'pricetag-outline', re: /منح|منحة|عرض|عروض|أسعار|سعر|تكلفة|خصم|دفع|عقد|قسط|pricing|scholar|price/i },
  { key: 'docs', label: 'الأوراق والتقديم', icon: 'document-text-outline', re: /أوراق|اوراق|الأوراق|مستند|وثائق|تقديم|قبول|شروط|تسجيل|ielts|toefl/i },
  { key: 'unis', label: 'الجامعات والتخصصات', icon: 'school-outline', re: /جامع|تخصص|كلية|برنامج|ماجستير|دكتوراه/i },
  { key: 'travel', label: 'السفر والسكن', icon: 'airplane-outline', re: /سفر|سكن|معيشة|فيزا|تأشيرة|إقامة|اقامة|اعتراف|إعتراف|معادلة|عنوان|لوكيشن|لوكيشين|موقع|مكتب|عمل أثناء/i },
] as const;
type GroupKey = (typeof CANNED_GROUPS)[number]['key'] | 'other';
type Reply = { id: string; title: string | null; content: string; category: string | null; audio?: string | null; by?: string | null };

const GENERIC = /^(عام|general|ai-generated|)$/i;
function groupOf(r: Reply): GroupKey {
  const cat = (r.category || '').replace(/^.*·\s*/, '').trim();
  // Category first (it was chosen by a person); then the title; then the start of the text.
  const order: (typeof CANNED_GROUPS)[number][] = [CANNED_GROUPS[4], CANNED_GROUPS[1], CANNED_GROUPS[2], CANNED_GROUPS[3], CANNED_GROUPS[0]];
  for (const src of [GENERIC.test(cat) ? '' : cat, r.title || '', r.content.slice(0, 120)]) {
    if (!src) continue;
    const exact = CANNED_GROUPS.find((g) => g.label === src);
    if (exact) return exact.key;
    const hit = order.find((g) => g.re.test(src));
    if (hit) return hit.key;
  }
  return 'other';
}

export function CannedSheet({ visible, onClose, onPick, onPickVoice }: { visible: boolean; onClose: () => void; onPick: (t: string) => void; onPickVoice?: (url: string) => void }) {
  const { data = [], isLoading } = useCannedResponses();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<GroupKey | 'all' | 'voice'>('all');
  const { userId, inboxScope } = useAuth();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const grouped = useMemo(() => data.map((r) => ({ ...r, g: groupOf(r) })), [data]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of grouped) c[r.g] = (c[r.g] || 0) + 1;
    return c;
  }, [grouped]);
  const list = useMemo(() => {
    const t = q.trim();
    return grouped.filter((r) => (group === 'all' || (group === 'voice' ? !!r.audio : r.g === group)) && (!t || (r.content + (r.title || '') + (r.category || '')).includes(t)));
  }, [grouped, q, group]);
  const chips: { key: GroupKey | 'all' | 'voice'; label: string; icon: string }[] = [
    { key: 'all', label: 'الكل', icon: 'apps-outline' },
    { key: 'voice', label: 'صوتية', icon: 'mic-outline' },
    ...CANNED_GROUPS.map((g) => ({ key: g.key, label: g.label, icon: g.icon })),
    ...(counts.other ? [{ key: 'other' as const, label: 'أخرى', icon: 'ellipsis-horizontal' }] : []),
  ];

  const remove = (r: Reply) => {
    if (r.by !== userId && inboxScope !== 'all') return;
    Alert.alert('حذف الرد السريع؟', r.title || r.content.slice(0, 60), [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: async () => {
      const { data: gone, error } = await supabase.from('inbox_canned_responses').update({ is_active: false }).eq('id', r.id).select('id');
      if (error || !gone?.length) Alert.alert('تعذر الحذف', error?.message || 'الرد ده ضافه زميل تاني');
      qc.invalidateQueries({ queryKey: ['canned'] });
    } }]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <View style={s.head}>
          <T w="bold" size={18} style={{ flex: 1 }}>الردود السريعة</T>
          <Tap onPress={() => setAdding(true)} style={s.addBtn} hitSlop={8} accessibilityLabel="إضافة رد سريع">
            <Icon name="add" size={20} color="#fff" />
            <T size={13} w="semibold" color="#fff">رد جديد</T>
          </Tap>
          <Tap onPress={onClose} hitSlop={10}><Icon name="close" size={26} color={colors.muted} /></Tap>
        </View>
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}><SearchBar value={q} onChange={setQ} placeholder="ابحث في الردود" /></View>
        <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {chips.map((c) => {
            const on = group === c.key;
            const n = c.key === 'all' ? data.length : c.key === 'voice' ? data.filter((r) => r.audio).length : counts[c.key] || 0;
            return (
              <Tap key={c.key} onPress={() => setGroup(c.key)} style={[s.chip, on && s.chipOn]}>
                <Icon name={c.icon as never} size={16} color={on ? '#fff' : colors.brand} />
                <T size={13.5} w="semibold" color={on ? '#fff' : colors.text}>{c.label}</T>
                <T size={12} color={on ? '#ffffffcc' : colors.muted}>{n}</T>
              </Tap>
            );
          })}
        </ScrollView>
        </View>
        {isLoading ? <Loading /> : (
          <FlatList
            data={list}
            keyExtractor={(r) => r.id}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Tap onPress={() => { if (!item.audio) onPick(item.content); }} haptic={!item.audio} onLongPress={() => remove(item)} style={s.canned}>
                {item.title ? <T raw size={12.5} w="bold" color={colors.brand} numberOfLines={1}>{item.audio ? '🎤 ' : ''}{item.title}</T> : null}
                {item.audio ? <Voice url={item.audio} outgoing={false} /> : null}
                {item.content && item.content !== item.title ? <T raw size={14} numberOfLines={4}>{item.content}</T> : null}
                {item.audio ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                    {onPickVoice ? <Button title="ابعت الفويس" icon="send" onPress={() => onPickVoice(item.audio!)} style={{ flex: 1 }} /> : null}
                    {item.content && item.content !== item.title ? <Button title="استخدم النص" variant="soft" onPress={() => onPick(item.content)} style={{ flex: 1 }} /> : null}
                  </View>
                ) : null}
              </Tap>
            )}
            ListEmptyComponent={<Empty icon="flash-outline" title="لا توجد ردود هنا" hint="اضغط «رد جديد» لإضافة رد في هذا التصنيف" />}
          />
        )}
        <AddCanned visible={adding} initialGroup={group === 'all' || group === 'other' || group === 'voice' ? 'welcome' : group} onClose={() => setAdding(false)} />
      </SafeAreaView>
    </Modal>
  );
}

function AddCanned({ visible, initialGroup, onClose }: { visible: boolean; initialGroup: GroupKey; onClose: () => void }) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [group, setGroup] = useState<GroupKey>(initialGroup);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voice, setVoice] = useState<string | null>(null);
  React.useEffect(() => { if (visible) { setGroup(initialGroup); setRecording(false); } }, [visible, initialGroup]);

  const save = async () => {
    const body = content.trim();
    if (!body && !voice) { Alert.alert('اكتب نص الرد أو سجّل فويس'); return; }
    if (voice && !title.trim()) { Alert.alert('اكتب عنوان للفويس', 'عشان الفريق يعرف محتواه من غير ما يسمعه.'); return; }
    if (busy || recording) return;
    setBusy(true);
    let audio: string | null = null;
    try { if (voice) audio = await uploadCannedVoice(voice); }
    catch (e) { setBusy(false); Alert.alert('تعذر الحفظ', e instanceof Error ? e.message : ''); return; }
    const label = CANNED_GROUPS.find((g) => g.key === group)?.label || 'عام';
    const { error } = await supabase.from('inbox_canned_responses').insert({
      short_code: title.trim() || body.split('\n')[0].slice(0, 60), content_ar: body || title.trim(), audio_url: audio, category: label, created_by: userId, is_active: true,
    });
    setBusy(false);
    if (error) { Alert.alert('تعذر الحفظ', error.message); return; }
    await qc.invalidateQueries({ queryKey: ['canned'] });
    setTitle(''); setContent(''); setVoice(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="formSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <View style={s.head}>
          <Tap onPress={onClose} hitSlop={10}><T color={colors.muted}>إلغاء</T></Tap>
          <T w="bold" size={17} style={{ flex: 1, textAlign: 'center' }}>رد سريع جديد</T>
          <Tap onPress={save} hitSlop={10} disabled={busy}>{busy ? <ActivityIndicator color={colors.brand} /> : <T w="bold" color={colors.brand}>حفظ</T>}</Tap>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
          <T size={13} w="semibold" color={colors.muted}>التصنيف</T>
          <View style={s.wrap}>
            {CANNED_GROUPS.map((g) => {
              const on = group === g.key;
              return (
                <Tap key={g.key} onPress={() => setGroup(g.key)} style={[s.chip, on && s.chipOn]}>
                  <Icon name={g.icon as never} size={16} color={on ? '#fff' : colors.brand} />
                  <T size={13.5} w="semibold" color={on ? '#fff' : colors.text}>{g.label}</T>
                </Tap>
              );
            })}
          </View>
          <T size={13} w="semibold" color={colors.muted}>{voice ? 'العنوان' : 'العنوان (اختياري)'}</T>
          <TextInput value={title} onChangeText={setTitle} placeholder={ui('مثال: الأوراق المطلوبة')} placeholderTextColor={colors.muted} style={s.input} textAlign={isRTL ? 'right' : 'left'} />
          <T size={13} w="semibold" color={colors.muted}>{voice ? 'نص مع الفويس (اختياري)' : 'نص الرد'}</T>
          <TextInput value={content} onChangeText={setContent} placeholder={ui('اكتب الرد كما سيصل للطالب')} placeholderTextColor={colors.muted} style={[s.input, { minHeight: 140, textAlignVertical: 'top' }]} multiline textAlign={isRTL ? 'right' : 'left'} />
          <T size={13} w="semibold" color={colors.muted}>رسالة صوتية (اختياري)</T>
          {recording ? <VoiceRecorder onCancel={() => setRecording(false)} onDone={(uri) => { setVoice(uri); setRecording(false); }} /> : voice ? (
            <View style={[s.canned, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <View style={{ flex: 1 }}><Voice url={voice} outgoing={false} /></View>
              <Tap onPress={() => setVoice(null)} hitSlop={8} accessibilityLabel="حذف التسجيل"><Icon name="trash-outline" size={22} color={colors.danger} /></Tap>
            </View>
          ) : <Button title="سجّل فويس" icon="mic" variant="soft" onPress={() => setRecording(true)} />}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.brand, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill },
  chips: { paddingHorizontal: 16, gap: 8, alignItems: 'center', height: 52 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 40, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  canned: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  input: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, padding: 12, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
});
