import { ui } from '@/lib/uiText';
import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Sheet } from '@/components/Sheet';
import { Button, Card, Chip, Icon, SectionTitle, T, Tap } from '@/components/ui';
import {
  aiWriteEmail, audienceCount, htmlToText, useCampaignOptions, useCreateCampaign, useEmailTemplates, useMailboxes, warmupHint, type Audience,
} from '@/lib/email';
import { colors } from '@/lib/theme';

const VARS: Record<Audience, { key: string; label: string }[]> = {
  agents: [{ key: 'name', label: 'الاسم' }, { key: 'company', label: 'الشركة' }, { key: 'agent_code', label: 'كود الوكيل' }, { key: 'country', label: 'البلد' }],
  leads: [{ key: 'name', label: 'الاسم' }, { key: 'major', label: 'التخصص' }, { key: 'degree', label: 'الدرجة' }, { key: 'country', label: 'البلد' }],
};

export default function NewCampaign() {
  const boxes = useMailboxes();
  const opts = useCampaignOptions();
  const templates = useEmailTemplates();
  const create = useCreateCampaign();
  const sendable = useMemo(() => (boxes.data ?? []).filter((b) => b.can_send), [boxes.data]);

  const [audience, setAudience] = useState<Audience>('agents');
  const [filters, setFilters] = useState<Record<string, string | number | boolean>>({});
  const [account, setAccount] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [perMinute, setPerMinute] = useState(5);
  const [count, setCount] = useState<{ total: number; sample: { email: string; name: string | null }[]; daily_cap: number } | null>(null);
  const [counting, setCounting] = useState(false);
  const [sheet, setSheet] = useState<null | 'ai' | 'templates'>(null);
  const [brief, setBrief] = useState('');
  const [lang, setLang] = useState<'ar' | 'en' | 'tr'>('en');
  const [aiBusy, setAiBusy] = useState(false);

  // agents → partners@ by default, customers → the sales mailbox
  useEffect(() => {
    if (!sendable.length) return;
    const want = audience === 'agents' ? 'agents' : 'sales';
    setAccount(sendable.find((b) => b.purpose === want)?.id ?? sendable[0].id);
    setLang(audience === 'agents' ? 'en' : 'ar');
  }, [audience, sendable]);

  useEffect(() => {
    let live = true;
    setCounting(true);
    const t = setTimeout(() => {
      audienceCount(audience, filters).then((r) => live && setCount(r)).catch((e) => live && Alert.alert('تعذر حساب الجمهور', (e as Error).message)).finally(() => live && setCounting(false));
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [audience, filters]);

  const setF = (k: string, v: string | number | boolean | null) => setFilters((f) => { const n = { ...f }; if (v === null || v === '' || n[k] === v) delete n[k]; else n[k] = v; return n; });
  const rate = audience === 'agents' ? 1 : perMinute;
  const minutes = count ? Math.ceil(count.total / rate) : 0;

  const submit = (launch: boolean) => {
    if (!account) return Alert.alert('اختار الصندوق اللي هتبعت منه');
    if (!name.trim() || !subject.trim() || !text.trim()) return Alert.alert('كمّل اسم الحملة والموضوع والمحتوى');
    if (!count?.total) return Alert.alert('مفيش مستلمين بالفلاتر دي');
    const go = () => create.mutate(
      { name: name.trim(), account, audience, filters, subject: subject.trim(), text: text.trim(), perMinute: rate, scheduledAt: null, launch },
      { onSuccess: (id) => { router.replace(`/mail/campaign/${id}`); }, onError: (e) => Alert.alert('ما اتعملتش', (e as Error).message) },
    );
    if (!launch) return go();
    Alert.alert('إطلاق الحملة؟', `هتتبعت لـ ${count.total} ${audience === 'agents' ? 'وكيل' : 'عميل'} من ${sendable.find((b) => b.id === account)?.email}.\nالسرعة: ${rate} رسالة في الدقيقة (${minutes < 60 ? `${minutes} دقيقة` : `حوالي ${Math.ceil(minutes / 60)} ساعة`}).\n${warmupHint(count.total, count.daily_cap)}.`, [
      { text: 'إلغاء', style: 'cancel' }, { text: 'إطلاق', onPress: go },
    ]);
  };

  const ai = async () => {
    if (!brief.trim()) return Alert.alert('اكتب فكرة الحملة');
    setAiBusy(true);
    try {
      const r = await aiWriteEmail({ brief: `${brief}\n\nThis is a bulk email to ${audience === 'agents' ? 'partner recruitment agencies' : 'prospective students'}. Start with a greeting that uses {{name}} exactly as written. Keep it under 180 words with one clear call to action.`, language: lang });
      setText(r.text); if (r.subject) setSubject(r.subject); if (!name.trim()) setName(r.subject?.slice(0, 60) || brief.slice(0, 60));
      setSheet(null);
    } catch (e) { Alert.alert('تعذر', (e as Error).message); } finally { setAiBusy(false); }
  };

  const o = opts.data;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: ui('حملة إيميل جديدة') }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 40 }}>
        <View>
          <SectionTitle>١. الجمهور</SectionTitle>
          <Card style={{ gap: 10 }}>
            <View style={s.row}>
              <Chip label="الوكلاء" active={audience === 'agents'} onPress={() => { setAudience('agents'); setFilters({}); }} />
              <Chip label="العملاء والطلاب" active={audience === 'leads'} onPress={() => { setAudience('leads'); setFilters({}); }} />
            </View>
            {audience === 'agents' ? (
              <>
                <T size={12.5} color={colors.muted}>المستوى</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
                  {(o?.tiers ?? []).map((t) => <Chip key={t.id} label={t.name} active={filters.tier_id === t.id} onPress={() => setF('tier_id', t.id)} />)}
                </ScrollView>
                <T size={12.5} color={colors.muted}>البلد</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
                  {(o?.agent_countries ?? []).map((c) => <Chip key={c} label={c} active={filters.country === c} onPress={() => setF('country', c)} />)}
                </ScrollView>
                <T size={12.5} color={colors.muted}>الحالة</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
                  {(o?.agent_statuses ?? []).filter((x) => x !== 'archived').map((c) => <Chip key={c} label={{ active: 'نشط', imported_no_login: 'مستورد (لسه ما دخلش)', pending: 'تحت المراجعة' }[c] || c} active={filters.status === c} onPress={() => setF('status', c)} />)}
                </ScrollView>
              </>
            ) : (
              <>
                <T size={12.5} color={colors.muted}>المرحلة</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
                  {(o?.lead_statuses ?? []).map((c) => <Chip key={c} label={c} active={filters.status === c} onPress={() => setF('status', c)} />)}
                </ScrollView>
                <T size={12.5} color={colors.muted}>البلد</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
                  {(o?.lead_countries ?? []).map((c) => <Chip key={c} label={c} active={filters.country === c} onPress={() => setF('country', c)} />)}
                </ScrollView>
                <View style={s.row}>
                  <Chip label="آخر ٣٠ يوم" active={filters.since_days === 30} onPress={() => setF('since_days', 30)} />
                  <Chip label="عملائي بس" active={filters.mine === true} onPress={() => setF('mine', true)} />
                </View>
                <TextInput placeholder={ui('تخصص (مثلاً: طب)')} placeholderTextColor={colors.faint} style={s.input} onEndEditing={(e) => setF('major', e.nativeEvent.text.trim() || null)} />
              </>
            )}
            <View style={[s.row, { justifyContent: 'space-between', paddingTop: 4 }]}>
              {counting ? <ActivityIndicator color={colors.brand} /> : <T w="bold" size={16} color={colors.brand}>{count?.total ?? 0} مستلم</T>}
              {count ? <T size={12} color={colors.muted}>{warmupHint(count.total, count.daily_cap)}</T> : null}
            </View>
            {count?.sample?.length ? <T size={12} color={colors.faint} numberOfLines={2}>مثال: {count.sample.map((x) => x.name || x.email).join('، ')}</T> : null}
            <T size={11.5} color={colors.faint}>اللي ألغوا الاشتراك أو إيميلاتهم ارتدت قبل كده بيتشالوا تلقائيًا.</T>
          </Card>
        </View>

        <View>
          <SectionTitle>٢. الرسالة</SectionTitle>
          <Card style={{ gap: 10 }}>
            <T size={12.5} color={colors.muted}>من</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
              {sendable.map((b) => <Chip key={b.id} label={b.email} active={account === b.id} onPress={() => setAccount(b.id)} />)}
            </ScrollView>
            <TextInput value={name} onChangeText={setName} placeholder={ui('اسم الحملة (داخلي)')} placeholderTextColor={colors.faint} style={s.input} />
            <TextInput value={subject} onChangeText={setSubject} placeholder={ui('موضوع الإيميل')} placeholderTextColor={colors.faint} style={s.input} />
            <View style={s.row}>
              <Tap style={s.tool} onPress={() => setSheet('ai')}><Icon name="sparkles-outline" size={16} color={colors.brand} /><T size={13} color={colors.brand} w="semibold">اكتب بالـ AI</T></Tap>
              <Tap style={s.tool} onPress={() => setSheet('templates')}><Icon name="albums-outline" size={16} color={colors.brand} /><T size={13} color={colors.brand} w="semibold">قالب</T></Tap>
            </View>
            <TextInput value={text} onChangeText={setText} multiline placeholder={'اكتب الإيميل…\nاستخدم {{name}} عشان يتكتب اسم كل مستلم'} placeholderTextColor={colors.faint} style={[s.input, { minHeight: 200, textAlignVertical: 'top' }]} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
              {VARS[audience].map((v) => <Chip key={v.key} label={`+ ${v.label}`} onPress={() => setText((t) => `${t}{{${v.key}}}`)} />)}
            </ScrollView>
            <T size={11.5} color={colors.faint}>لينك إلغاء الاشتراك وتتبّع الفتح والضغط بيتضافوا تلقائيًا في آخر كل إيميل.</T>
          </Card>
        </View>

        <View>
          <SectionTitle>٣. السرعة</SectionTitle>
          <Card style={{ gap: 8 }}>
            {audience === 'agents' ? (
              <T size={13.5}>حملات الوكلاء بتتبعت رسالة واحدة كل دقيقة (حسب قاعدة الشركة).</T>
            ) : (
              <View style={s.row}>
                {[2, 5, 10].map((n) => <Chip key={n} label={`${n} في الدقيقة`} active={perMinute === n} onPress={() => setPerMinute(n)} />)}
              </View>
            )}
            {count?.total ? <T size={12.5} color={colors.muted}>المدة المتوقعة: {minutes < 60 ? `${minutes} دقيقة` : `حوالي ${Math.ceil(minutes / 60)} ساعة`} · الحد اليومي للسيرفر دلوقتي {count.daily_cap} إيميل (بيزيد كل يوم)</T> : null}
          </Card>
        </View>

        <Button title="إطلاق الحملة" icon="rocket-outline" onPress={() => submit(true)} loading={create.isPending} />
        <Button title="حفظ كمسودة" variant="soft" icon="save-outline" onPress={() => submit(false)} disabled={create.isPending} />
      </ScrollView>

      <Sheet visible={sheet === 'ai'} onClose={() => setSheet(null)} title="اكتب الحملة بالذكاء الاصطناعي">
        <View style={{ gap: 10 }}>
          <TextInput value={brief} onChangeText={setBrief} multiline placeholder={ui('مثال: عرض منحة جامعة فاينال لربيع ٢٠٢٧، خصم ٥٠٪ على البكالوريوس، والتقديم مفتوح لحد ١٥ يناير')} placeholderTextColor={colors.faint} style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]} />
          <View style={s.row}>
            <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
            <Chip label="عربي" active={lang === 'ar'} onPress={() => setLang('ar')} />
            <Chip label="Türkçe" active={lang === 'tr'} onPress={() => setLang('tr')} />
          </View>
          <Button title="اكتب" icon="sparkles" loading={aiBusy} onPress={ai} />
        </View>
      </Sheet>
      <Sheet visible={sheet === 'templates'} onClose={() => setSheet(null)} title="القوالب">
        <View style={{ gap: 8 }}>
          {!templates.data?.length ? <T color={colors.muted}>مفيش قوالب لسه.</T> : templates.data.map((t) => (
            <Tap key={`${t.kind}-${t.id}`} style={s.opt} onPress={() => { setText(t.body_text || htmlToText(t.body_html || '')); if (t.subject) setSubject(t.subject); if (!name.trim()) setName(t.name); setSheet(null); }}>
              <T w="semibold">{t.name}</T>
              {t.subject ? <T size={12.5} color={colors.muted} numberOfLines={1}>{t.subject}</T> : null}
            </Tap>
          ))}
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'nowrap' },
  input: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text, backgroundColor: colors.card, writingDirection: 'auto' },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: colors.brandSoft },
  opt: { padding: 12, borderRadius: 12, backgroundColor: colors.bg, gap: 2 },
});
