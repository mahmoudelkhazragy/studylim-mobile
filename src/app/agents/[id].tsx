import { isRTL, chevron } from '@/lib/i18n';
import { ui } from '@/lib/uiText';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Timeline } from '@/components/Timeline';
import { Avatar, Badge, Button, Card, Chip, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import {
  AGENT_STATUS, agentErrorText, openErrorText, toneColors, useAddAgentNote, useAgent, useAgentFollowUp, useApplySuggestion, useArchiveAgent, useAssignAgents, useCreateAgentLogin, useAgentInvite, inviteText, useEnrichAgent, useOpenAgentWhatsApp, useToggleAgentLogin, useDecideAgent, type AgentDetail,
} from '@/lib/agents';
import { useStaff } from '@/lib/crmQueries';
import { dateShort, relativeDue } from '@/lib/format';
import { colors, fonts, radius } from '@/lib/theme';
import * as WebBrowser from 'expo-web-browser';
import { contractUrl, useReviewContract, useStaffAgentContracts } from '@/lib/contracts';

const ok = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

function Action({ icon, label, onPress, color = colors.brand }: { icon: Parameters<typeof Icon>[0]['name']; label: string; onPress: () => void; color?: string }) {
  return (
    <Tap onPress={onPress} style={s.action}>
      <View style={[s.actionIcon, { backgroundColor: colors.brandSoft }]}><Icon name={icon} size={20} color={color} /></View>
      <T size={12} w="medium">{label}</T>
    </Tap>
  );
}

function InfoRow({ label, value, ltr }: { label: string; value?: string | number | null; ltr?: boolean }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <View style={s.info}>
      <T size={13} color={colors.muted}>{label}</T>
      <T size={14} w="medium" style={ltr ? { writingDirection: 'ltr' } : undefined} selectable>{String(value)}</T>
    </View>
  );
}

function ContractsSection({ agentId }: { agentId: string }) {
  const q = useStaffAgentContracts(agentId);
  const review = useReviewContract(agentId);
  if (!q.data?.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <SectionTitle>العقود</SectionTitle>
      <Card style={{ padding: 0 }}>
        {q.data.map((c) => (
          <View key={c.id} style={{ padding: 12, gap: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="document-text-outline" size={20} color={colors.brand} />
              <T w="semibold" style={{ flex: 1 }}>{c.number || 'عقد'}</T>
              <T size={12.5} w="semibold" color={c.status === 'active' ? colors.success : c.status === 'pending' ? colors.warning : colors.muted}>{c.status === 'pending' ? 'مستني الاعتماد' : c.status === 'active' ? 'ساري' : c.status === 'rejected' ? 'اترجّع للتعديل' : c.status}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {c.file ? <Button title="عرض PDF" icon="eye-outline" variant="soft" style={{ flex: 1 }} onPress={async () => { try { await WebBrowser.openBrowserAsync(await contractUrl(c.file!)); } catch (e) { Alert.alert('العقد', e instanceof Error ? e.message : ''); } }} /> : null}
              {c.status === 'pending' ? <Button title="اعتماد" icon="checkmark-circle-outline" style={{ flex: 1 }} loading={review.isPending} onPress={() => Alert.alert('اعتماد العقد', 'العقد هيبقى ساري والوكيل هيوصله إشعار.', [{ text: 'إلغاء', style: 'cancel' }, { text: 'اعتماد', onPress: () => review.mutate({ id: c.id, approve: true }, { onError: (e) => Alert.alert('ما اتعتمدش', e instanceof Error ? e.message : '') }) }])} /> : null}
              {c.status === 'pending' ? <Button title="رجّعه" variant="danger" style={{ flex: 1 }} onPress={() => Alert.alert('ترجيع العقد', 'الوكيل هيوصله إن العقد محتاج تعديل.', [{ text: 'إلغاء', style: 'cancel' }, { text: 'ترجيع', style: 'destructive', onPress: () => review.mutate({ id: c.id, approve: false, note: 'برجاء مراجعة بيانات العقد وإعادة التوقيع' }, { onError: (e) => Alert.alert('ما اترجعش', e instanceof Error ? e.message : '') }) }])} /> : null}
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}

/** The agency registered itself: who it is, the email it chose, and our answer. */
function ApplicationCard({ d }: { d: AgentDetail }) {
  const decide = useDecideAgent(d.agent.id);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState('');
  const app = d.application;
  if (!app) return null;
  const run = (approve: boolean) => decide.mutate({ approve, reason: reason.trim() }, {
    onSuccess: (r) => { ok(); setRefusing(false); if (approve) Alert.alert('تمت الموافقة ✅', r.logins ? 'الحساب اتفتح، والوكيل يقدر يدخل دلوقتي بإيميله وكلمة المرور بتاعته.' : 'الوكيل لسه ما عملش كلمة مرور. ابعتله لينك الدعوة من «حساب الدخول للبوابة» تحت.'); },
    onError: (e) => Alert.alert('تعذر التنفيذ', agentErrorText(e)),
  });
  return (
    <Card style={{ gap: 10, borderColor: colors.warning, backgroundColor: colors.warningSoft }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name={app.state === 'waiting' ? 'hourglass-outline' : 'close-circle-outline'} size={22} color={colors.warning} />
        <T w="bold" size={16} style={{ flex: 1 }}>{app.state === 'waiting' ? 'طلب وكالة مستني موافقتك' : 'الطلب ده اترفض'}</T>
        <T size={12} color={colors.muted}>{dateShort(app.at)}</T>
      </View>
      {d.agent.email ? <T raw w="semibold" size={15} selectable style={{ writingDirection: 'ltr' }}>{d.agent.email}</T> : null}
      <T size={13} color={colors.muted}>{app.has_account ? 'عمل إيميله وكلمة المرور بنفسه. الحساب هيفتح أول ما توافق.' : 'لسه ما عملش كلمة مرور. بعد الموافقة ابعتله لينك الدعوة.'}</T>
      {app.message ? <T raw size={13.5}>{app.message}</T> : null}
      {app.reason ? <T size={13} color={colors.danger}>{`سبب الرفض: ${app.reason}`}</T> : null}
      {refusing ? <TextInput value={reason} onChangeText={setReason} maxLength={500} multiline placeholder={ui('سبب الرفض (الوكيل هيشوفه)')} placeholderTextColor={colors.faint} style={[s.input, { minHeight: 64, textAlignVertical: 'top' }]} /> : null}
      {d.can_decide ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="موافقة" icon="checkmark-circle-outline" style={{ flex: 1 }} loading={decide.isPending} onPress={() => run(true)} />
          {app.state === 'waiting' ? <Button title={refusing ? 'تأكيد الرفض' : 'رفض'} variant="danger" style={{ flex: 1 }} disabled={decide.isPending} onPress={() => (refusing ? run(false) : setRefusing(true))} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

function LoginSection({ d }: { d: AgentDetail }) {
  const create = useCreateAgentLogin(d.agent.id);
  const toggle = useToggleAgentLogin(d.agent.id);
  const [email, setEmail] = useState(d.agent.email || '');
  // The e-mail typed on the edit screen shows here too, without typing it again.
  useEffect(() => { if (d.agent.email) setEmail(d.agent.email); }, [d.agent.email]);
  const logins = d.login || [];
  const invite = useAgentInvite(d.agent.id);
  const openWa = useOpenAgentWhatsApp(d.agent.id);

  const doInvite = () => invite.mutate(undefined, {
    onSuccess: (r) => {
      const text = inviteText(r.language, r.url);
      const copy = () => { Clipboard.setStringAsync(text).catch(() => undefined); ok(); };
      openWa.mutate(undefined, {
        onSuccess: (conv) => router.push({ pathname: '/chat/[id]', params: { id: conv, draft: text } }),
        onError: () => Alert.alert('الدعوة جاهزة', 'الوكيل ملوش واتساب عندنا. انسخ الرسالة وابعتها له بأي طريقة.', [{ text: 'نسخ الرسالة', onPress: copy }, { text: 'إلغاء', style: 'cancel' }]),
      });
    },
    onError: (e) => Alert.alert('تعذر تجهيز الدعوة', agentErrorText(e)),
  });

  const doCreate = () => create.mutate({ email: email.trim(), full_name: d.agent.contact_person || d.agent.name }, {
    onSuccess: (r) => {
      ok();
      if (r.kept_password) { Alert.alert('الدخول اتفتح ✅', 'الوكيل يدخل دلوقتي بإيميله وكلمة المرور بتاعته.'); return; }
      Alert.alert('اتعمل حساب الدخول', `الإيميل: ${r.email}\nكلمة مرور مؤقتة: ${r.temp_password}\n\nالوكيل هيغيّرها أول ما يدخل. ابعتهاله بنفسك، ومش هتظهر تاني.`, [
        { text: 'نسخ البيانات', onPress: () => Clipboard.setStringAsync(`studylim.com/agency\n${r.email}\n${r.temp_password}`).catch(() => undefined) },
        { text: 'تمام' },
      ]);
    },
    onError: (e) => Alert.alert('تعذر إنشاء الحساب', agentErrorText(e)),
  });

  if (!logins.length && !d.can_create_login) return null;
  return (
    <>
      <SectionTitle>حساب الدخول للبوابة</SectionTitle>
      <Card style={{ gap: 10 }}>
        {logins.map((l) => (
          <View key={l.user_id} style={s.loginRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={14} w="medium" style={{ writingDirection: 'ltr' }}>{l.email || '—'}</T>
              <Badge label={l.active ? 'الدخول مفعّل' : l.waiting ? 'مستني موافقتك' : 'الدخول موقوف'} fg={l.active ? colors.success : l.waiting ? colors.warning : colors.danger} bg={l.active ? colors.successSoft : l.waiting ? colors.warningSoft : colors.dangerSoft} />
            </View>
            {d.can_manage_login && !l.waiting ? (
              <Button
                title={l.active ? 'إيقاف' : 'تفعيل'}
                variant={l.active ? 'danger' : 'soft'}
                loading={toggle.isPending}
                onPress={() => Alert.alert(l.active ? 'إيقاف دخول الوكيل؟' : 'تفعيل دخول الوكيل؟', l.active ? 'مش هيقدر يدخل البوابة لحد ما تفعّله تاني.' : 'هيقدر يدخل البوابة تاني.', [
                  { text: 'إلغاء', style: 'cancel' },
                  { text: l.active ? 'إيقاف' : 'تفعيل', style: l.active ? 'destructive' : 'default', onPress: () => toggle.mutate({ user_id: l.user_id, activate: !l.active }, { onSuccess: ok, onError: (e) => Alert.alert('تعذر التنفيذ', agentErrorText(e)) }) },
                ])}
              />
            ) : null}
          </View>
        ))}
        {!logins.length && d.can_create_login && d.has_registered && d.agent.email ? (
          <>
            <T size={13} color={colors.muted}>الوكيل ده مسجّل عندنا بالإيميل ده. وافق عليه ويدخل بكلمة المرور بتاعته.</T>
            <T raw w="semibold" size={14} style={{ writingDirection: 'ltr' }}>{d.agent.email}</T>
            <Button title="وافق وافتح له الدخول" icon="checkmark-circle-outline" loading={create.isPending} onPress={doCreate} />
          </>
        ) : !logins.length && d.can_create_login ? (
          <>
            <T size={13} color={colors.muted}>الوكيل ملوش حساب دخول. الدعوة بتفتح محادثته برسالة جاهزة فيها لينك، يختار منه إيميله وكلمة المرور. مش بتتبعت غير لما تضغط إرسال.</T>
            <Button title="دعوة بلينك على واتساب" icon="logo-whatsapp" loading={invite.isPending || openWa.isPending} onPress={doInvite} />
            <T size={13} color={colors.muted}>أو اكتب إيميله وهيتعمل له حساب بكلمة مرور مؤقتة:</T>
            <TextInput value={email} onChangeText={setEmail} placeholder="agency@email.com" keyboardType="email-address" autoCapitalize="none" placeholderTextColor={colors.faint} style={s.input} />
            <Button title="إنشاء حساب دخول" variant="soft" icon="key-outline" loading={create.isPending} disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())} onPress={doCreate} />
          </>
        ) : null}
      </Card>
    </>
  );
}

function Notes({ d }: { d: AgentDetail }) {
  const add = useAddAgentNote(d.agent.id);
  const [text, setText] = useState('');
  return (
    <>
      <SectionTitle>الملاحظات</SectionTitle>
      <Card style={{ gap: 10 }}>
        <TextInput value={text} onChangeText={setText} placeholder={ui('اكتب ملاحظة عن الوكيل')} multiline placeholderTextColor={colors.faint} style={[s.input, { minHeight: 64, textAlignVertical: 'top' }]} />
        <Button title="إضافة ملاحظة" variant="soft" icon="add" loading={add.isPending} disabled={!text.trim()} onPress={() => add.mutate(text, { onSuccess: () => { setText(''); ok(); }, onError: (e) => Alert.alert('تعذر الحفظ', agentErrorText(e)) })} />
        {(d.notes || []).map((n) => (
          <View key={n.id} style={s.note}>
            <T size={14} selectable>{n.content}</T>
            <T size={11.5} color={colors.muted}>{[n.by, dateShort(n.created_at)].filter(Boolean).join(' · ')}</T>
          </View>
        ))}
      </Card>
    </>
  );
}


const LANG_NAME: Record<string, string> = { ar: 'عربي', en: 'إنجليزي', fa: 'فارسي', tr: 'تركي', fr: 'فرنساوي' };
const SUG_LABEL: Record<string, string> = { email: 'الإيميل', website: 'الموقع', phone: 'تليفون', city: 'المدينة', instagram: 'إنستغرام', facebook: 'فيسبوك', linkedin: 'لينكدإن' };

function FollowUp({ d }: { d: AgentDetail }) {
  const fu = useAgentFollowUp(d.agent.id);
  const at = d.agent.next_follow_up_at;
  const due = at ? relativeDue(at) : null;
  const set = (days: number | null) => {
    const when = days == null ? null : new Date(Date.now() + days * 86400_000).toISOString();
    fu.mutate({ at: when }, { onSuccess: ok, onError: (e) => Alert.alert('تعذر الحفظ', agentErrorText(e)) });
  };
  return (
    <>
      <SectionTitle>المتابعة</SectionTitle>
      <Card style={{ gap: 10 }}>
        <T size={14} w="medium" color={due?.overdue ? colors.danger : colors.text}>
          {at ? `موعد المتابعة: ${dateShort(at)}${due ? ` (${due.text})` : ''}` : 'مفيش موعد متابعة'}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip label="بكرة" onPress={() => set(1)} />
          <Chip label="بعد 3 أيام" onPress={() => set(3)} />
          <Chip label="بعد أسبوع" onPress={() => set(7)} />
          <Chip label="بعد شهر" onPress={() => set(30)} />
          {at ? <Chip label="إلغاء" fg={colors.danger} onPress={() => set(null)} /> : null}
        </View>
      </Card>
    </>
  );
}

function WebData({ d }: { d: AgentDetail }) {
  const enrich = useEnrichAgent(d.agent.id);
  const apply = useApplySuggestion(d.agent.id);
  const e = d.agent.enrichment;
  const a = d.agent;
  const current: Record<string, string | null | undefined> = { email: a.email, website: a.website, city: a.city, phone: null, instagram: a.social_links?.instagram, facebook: a.social_links?.facebook, linkedin: a.social_links?.linkedin };
  const pending = e?.suggested ? Object.entries(e.suggested).filter(([k, v]) => v && k in SUG_LABEL && !(e.applied || []).includes(k) && current[k] !== v) : [];
  if (!d.can_edit) return null;
  return (
    <>
      <SectionTitle>بيانات من الإنترنت</SectionTitle>
      <Card style={{ gap: 10 }}>
        {e ? (
          <T size={12.5} color={colors.muted}>
            {`آخر بحث ${dateShort(e.at)} · الثقة: ${e.confidence === 'high' ? 'عالية' : e.confidence === 'medium' ? 'متوسطة' : 'ضعيفة'}`}{e.applied?.length ? ` · اتضاف تلقائيًا: ${e.applied.map((k) => SUG_LABEL[k] || k).join('، ')}` : ''}
          </T>
        ) : <T size={13} color={colors.muted}>النظام بيدور على الإيميل والموقع والتليفون الناقصين، ويضيفهم لوحده بس لما يتأكد إنهم بتوع الوكيل ده.</T>}
        {e?.evidence ? <T size={12.5} color={colors.muted}>{e.evidence}</T> : null}
        {pending.map(([k, v]) => (
          <View key={k} style={s.sug}>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={12} color={colors.muted}>{SUG_LABEL[k]}{current[k] ? ' (هيستبدل الحالي)' : ''}</T>
              <T size={14} w="medium" style={{ writingDirection: 'ltr' }} selectable numberOfLines={1}>{v}</T>
            </View>
            <Button title="اعتمد" variant="soft" loading={apply.isPending} onPress={() => apply.mutate([k], { onSuccess: ok, onError: (er) => Alert.alert('تعذر الاعتماد', agentErrorText(er)) })} />
          </View>
        ))}
        {(e?.sources || []).slice(0, 3).map((src) => (
          <Tap key={src.uri} onPress={() => Linking.openURL(src.uri).catch(() => undefined)}>
            <T size={12} color={colors.info} numberOfLines={1}>🔗 {src.title || src.uri}</T>
          </Tap>
        ))}
        <Button title={e ? 'ابحث تاني' : 'ابحث عن بياناته على الإنترنت'} icon="search" variant="soft" loading={enrich.isPending}
          onPress={() => enrich.mutate(undefined, {
            onSuccess: (r) => { const x = r.results?.[0]; Alert.alert('خلص البحث', x?.error ? 'معرفناش نلاقي بيانات مؤكدة.' : x?.applied?.length ? `اتضاف: ${x.applied.map((k) => SUG_LABEL[k] || k).join('، ')}` : 'لو فيه بيانات محتملة هتلاقيها هنا تعتمدها بنفسك.'); },
            onError: (er) => Alert.alert('تعذر البحث', agentErrorText(er)),
          })} />
      </Card>
    </>
  );
}

function OwnerSheet({ d, open, onClose }: { d: AgentDetail; open: boolean; onClose: () => void }) {
  const staff = useStaff();
  const assign = useAssignAgents();
  const pick = (id: string | null) => { onClose(); assign.mutate({ ids: [d.agent.id], owner: id }, { onSuccess: ok, onError: (e) => Alert.alert('تعذر التعيين', agentErrorText(e)) }); };
  return (
    <Sheet visible={open} onClose={onClose} title="المسؤول عن الوكيل">
      <View style={{ paddingVertical: 8 }}>
        {(staff.data || []).map((p) => (
          <Tap key={p.id} onPress={() => pick(p.id)} style={s.staff}>
            <Avatar name={p.name} size={36} /><T size={15} style={{ flex: 1 }}>{p.name}</T>
            {d.agent.owner_id === p.id ? <Icon name="checkmark" size={20} color={colors.brand} /> : null}
          </Tap>
        ))}
        <Tap onPress={() => pick(null)} style={s.staff}><Icon name="close-circle-outline" size={26} color={colors.muted} /><T size={15} color={colors.muted}>بدون مسؤول</T></Tap>
      </View>
    </Sheet>
  );
}

export default function AgentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAgent(id);
  const archive = useArchiveAgent(id);
  const openWa = useOpenAgentWhatsApp(id);
  const [ownerOpen, setOwnerOpen] = useState(false);
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) {
    const forbidden = /forbidden/.test(String((q.error as Error | null)?.message));
    return <Empty icon={forbidden ? 'lock-closed-outline' : 'alert-circle-outline'} title={forbidden ? 'الوكيل ده مش ضمن الوكلاء المسؤول عنهم' : 'تعذر تحميل الوكيل'} />;
  }
  const d = q.data;
  const a = d.agent;
  const st = AGENT_STATUS[a.status] || { label: a.status, tone: 'muted' as const };
  const c = toneColors(st.tone);
  const wa = d.conversations?.find((x) => x.channel === 'whatsapp');
  const archived = a.status === 'archived';

  // Messages go out from the company WhatsApp number through the CRM chat, so they are logged on the agent.
  const openWhatsApp = () => {
    if (wa) return router.push(`/chat/${wa.id}`);
    openWa.mutate(undefined, { onSuccess: (conv) => router.push(`/chat/${conv}`), onError: (e) => Alert.alert('تعذر فتح المحادثة', openErrorText(e)) });
  };
  const doArchive = () => Alert.alert(archived ? 'استرجاع الوكيل؟' : 'أرشفة الوكيل؟',
    archived ? 'هيرجع يظهر في القوائم بحالته القديمة. حساب الدخول هيفضل موقوف لحد ما تفعّله.' : 'هيختفي من القوائم وحساب دخوله هيتوقف. طلابه وعمولاته هيفضلوا محفوظين.', [
      { text: 'إلغاء', style: 'cancel' },
      { text: archived ? 'استرجاع' : 'أرشفة', style: archived ? 'default' : 'destructive', onPress: () => archive.mutate(!archived, { onSuccess: ok, onError: (e) => Alert.alert('تعذر التنفيذ', agentErrorText(e)) }) },
    ]);

  return (
    <>
      <Stack.Screen options={{
        title: ui('الوكيل'),
        headerRight: d.can_edit ? () => <Tap onPress={() => router.push({ pathname: '/agents/edit', params: { id: a.id } })} hitSlop={8}><Icon name="create-outline" size={22} color={colors.brand} /></Tap> : undefined,
      }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}>
        <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 18 }}>
          <Avatar name={a.name} size={64} />
          <T w="bold" size={18} style={{ textAlign: 'center' }}>{a.name}</T>
          {a.company && a.company !== a.name ? <T size={13} color={colors.muted}>{a.company}</T> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
            <Badge label={st.label} fg={c.fg} bg={c.bg} />
            {a.tier_name ? <Badge label={a.tier_name} fg={colors.gold} bg={colors.warningSoft} /> : null}
            {a.agent_code ? <Badge label={a.agent_code} fg={colors.muted} bg={colors.bg} /> : null}
          </View>
          <View style={s.actions}>
            {a.whatsapp || wa ? <Action icon="logo-whatsapp" label="واتساب" color={colors.whatsapp} onPress={openWhatsApp} /> : null}
            {a.whatsapp ? <Action icon="call-outline" label="اتصال" onPress={() => Linking.openURL(`tel:+${a.whatsapp}`).catch(() => undefined)} /> : null}
            {a.email ? <Action icon="mail-outline" label="إيميل" onPress={() => router.push({ pathname: '/mail/compose', params: { to: a.email! } })} /> : null}
            <Action icon="pricetags-outline" label="إرسال عرض" onPress={() => router.push({ pathname: '/agents/offer', params: { id: a.id } })} />
          </View>
        </Card>

        <ApplicationCard d={d} />

        <View style={s.stats}>
          <Card style={s.stat}><T w="bold" size={20} color={colors.brand}>{d.stats.students}</T><T size={12} color={colors.muted}>طالب</T></Card>
          <Card style={s.stat}><T w="bold" size={20} color={colors.success}>${Math.round(d.stats.commissions_total).toLocaleString('en')}</T><T size={12} color={colors.muted}>عمولات</T></Card>
          <Card style={s.stat}><T w="bold" size={20} color={colors.warning}>${Math.round(d.stats.commissions_pending).toLocaleString('en')}</T><T size={12} color={colors.muted}>مستحقة</T></Card>
        </View>

        <SectionTitle>السجل الكامل</SectionTitle>
        <Card><Timeline agent={a.id} email={a.email} compact /></Card>

        <SectionTitle>البيانات</SectionTitle>
        <Card style={{ paddingVertical: 4 }}>
          {d.scope === 'all' && d.can_edit ? (
            <Tap onPress={() => setOwnerOpen(true)} style={s.info}>
              <T size={13} color={colors.muted}>المسؤول عندنا</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T size={14} w="medium" color={a.owner_name ? colors.text : colors.warning}>{a.owner_name || 'بدون مسؤول'}</T><Icon name={chevron} size={16} color={colors.faint} /></View>
            </Tap>
          ) : <InfoRow label="المسؤول عندنا" value={a.owner_name || 'بدون مسؤول'} />}
          <InfoRow label="لغة التواصل" value={a.language ? LANG_NAME[a.language] || a.language : null} />
          <InfoRow label="الشخص المسؤول" value={a.contact_person} />
          <InfoRow label="الواتساب" value={a.whatsapp ? `+${a.whatsapp}` : null} ltr />
          <InfoRow label="الإيميل" value={a.email || ui('لسه ما اختارش إيميل')} ltr={!!a.email} />
          <InfoRow label="الدولة" value={[a.country, a.city].filter(Boolean).join(' · ')} />
          <InfoRow label="الموقع" value={a.website} ltr />
          <InfoRow label="إيميلات تانية" value={a.alt_emails?.length ? a.alt_emails.join('\n') : null} ltr />
          <InfoRow label="تليفونات تانية" value={a.alt_phones?.length ? a.alt_phones.join('\n') : null} ltr />
          {Object.entries(a.social_links || {}).filter(([, v]) => !!v).map(([k, v]) => (
            <Tap key={k} onPress={() => Linking.openURL(String(v).startsWith('http') ? String(v) : `https://${v}`).catch(() => undefined)} style={s.info}>
              <T size={13} color={colors.muted}>{SUG_LABEL[k] || k}</T><T size={13} color={colors.info} numberOfLines={1} style={{ maxWidth: '65%', writingDirection: 'ltr' }}>{String(v)}</T>
            </Tap>
          ))}
          <InfoRow label="آخر تواصل" value={a.last_contact_at ? dateShort(a.last_contact_at) : null} />
          <InfoRow label="تاريخ الإضافة" value={dateShort(a.created_at)} />
        </Card>

        <FollowUp d={d} />

        <ContractsSection agentId={d.agent.id} />
        <LoginSection d={d} />

        <WebData d={d} />

        {d.students?.length ? (
          <>
            <SectionTitle>آخر الطلاب</SectionTitle>
            <Card style={{ paddingVertical: 4 }}>
              {d.students.slice(0, 5).map((x) => <Tap key={x.id} onPress={() => router.push(`/agents/student/${x.id}`)}><InfoRow label={[x.nationality, dateShort(x.created_at)].filter(Boolean).join(' · ')} value={x.name} /></Tap>)}
              <Button title={`كل الطلاب (${d.stats.students})`} variant="soft" icon="school-outline" onPress={() => router.push({ pathname: '/agents/students', params: { agent: d.agent.id } })} />
            </Card>
          </>
        ) : null}

        <Notes d={d} />

        {d.timeline?.length ? (
          <>
            <SectionTitle>سجل التواصل</SectionTitle>
            <Card style={{ gap: 12 }}>
              {d.timeline.map((t, i) => (
                <View key={i} style={{ gap: 2 }}>
                  <T size={13.5} w="medium">{t.title}</T>
                  {t.content ? <T size={13} color={colors.muted} numberOfLines={3}>{t.content}</T> : null}
                  <T size={11.5} color={colors.faint}>{[t.by, dateShort(t.at)].filter(Boolean).join(' · ')}</T>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {d.can_archive ? (
          <Button title={archived ? 'استرجاع من الأرشيف' : 'أرشفة الوكيل'} variant={archived ? 'soft' : 'danger'} icon={archived ? 'refresh' : 'archive-outline'} loading={archive.isPending} onPress={doArchive} style={{ marginTop: 8 }} />
        ) : null}
      </ScrollView>
      <OwnerSheet d={d} open={ownerOpen} onClose={() => setOwnerOpen(false)} />
    </>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 22, marginTop: 8 },
  action: { alignItems: 'center', gap: 4 },
  actionIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 12, gap: 2 },
  info: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  loginRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { backgroundColor: colors.note, borderColor: colors.noteBorder, borderWidth: 1, borderRadius: radius.md, padding: 10, gap: 4 },
  sug: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: radius.md, padding: 10 },
  staff: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  input: { minHeight: 46, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: isRTL ? 'right' : 'left' },
});
