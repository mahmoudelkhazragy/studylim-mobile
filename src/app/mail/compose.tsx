import { ui } from '@/lib/uiText';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { ChipRow } from '@/components/ChipRow';
import { Sheet } from '@/components/Sheet';
import { Button, Chip, Icon, T, Tap } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  aiWriteEmail, htmlToText, pickAndUploadAttachments, reSubject, saveDraft, scheduleEmail, sendEmailNow, splitEmails,
  useDrafts, useEmailTemplates, useEmailThread, useInvalidateEmail, useMailboxes, validEmail, type UploadedAttachment,
} from '@/lib/email';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

type Mode = 'new' | 'reply' | 'all' | 'forward';

function scheduleOptions() {
  const now = new Date();
  const at = (d: number, h: number, m = 0) => { const x = new Date(now); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return x; };
  const inHour = new Date(now.getTime() + 60 * 60_000);
  const opts: { label: string; at: Date }[] = [{ label: 'بعد ساعة', at: inHour }];
  if (now.getHours() < 17) opts.push({ label: 'النهارده ٦ مساءً', at: at(0, 18) });
  opts.push({ label: 'بكرة ٩ الصبح', at: at(1, 9) }, { label: 'بكرة ١ الضهر', at: at(1, 13) });
  const toMonday = ((8 - now.getDay()) % 7) || 7;
  opts.push({ label: 'الاتنين الجاي ٩ الصبح', at: at(toMonday, 9) });
  return opts;
}

export default function Compose() {
  const p = useLocalSearchParams<{ account?: string; to?: string; subject?: string; conversationId?: string; replyTo?: string; mode?: string; draftId?: string; body?: string }>();
  const mode: Mode = (['reply', 'all', 'forward'].includes(p.mode || '') ? p.mode : 'new') as Mode;
  const { userId } = useAuth();
  const boxes = useMailboxes();
  const thread = useEmailThread(p.replyTo ? p.conversationId : undefined);
  const drafts = useDrafts(!!p.draftId);
  const templates = useEmailTemplates();
  const invalidate = useInvalidateEmail();

  const [account, setAccount] = useState<string | null>(p.account ?? null);
  const [to, setTo] = useState(p.to ?? '');
  const [cc, setCc] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState(p.subject ?? '');
  const [text, setText] = useState(p.body ?? '');
  const [atts, setAtts] = useState<UploadedAttachment[]>([]);
  const [draftId, setDraftId] = useState<string | null>(p.draftId ?? null);
  const [replyId, setReplyId] = useState<string | null>(p.replyTo ?? null);
  const [busy, setBusy] = useState<null | 'send' | 'upload' | 'ai'>(null);
  const [sheet, setSheet] = useState<null | 'templates' | 'ai' | 'schedule'>(null);
  const [brief, setBrief] = useState('');
  const [lang, setLang] = useState<'ar' | 'en' | 'tr'>('ar');
  const done = useRef(false);
  const prefilled = useRef(false);

  const sendable = useMemo(() => (boxes.data ?? []).filter((b) => b.can_send), [boxes.data]);
  const own = useMemo(() => new Set((boxes.data ?? []).map((b) => b.email)), [boxes.data]);

  // default mailbox
  useEffect(() => { if (!account && sendable.length) setAccount(sendable.find((b) => b.is_default)?.id ?? sendable[0].id); }, [sendable, account]);

  // prefill from the email we reply to / forward
  useEffect(() => {
    if (prefilled.current || !p.replyTo || !thread.data) return;
    const m = thread.data.find((x) => x.id === p.replyTo);
    if (!m) return;
    prefilled.current = true;
    setAccount(m.account_id);
    const date = new Date(m.at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
    const original = m.body_text || htmlToText(m.body_html || '');
    if (mode === 'forward') {
      setSubject(reSubject(m.subject, 'forward'));
      setText(`\n\n---------- رسالة محوّلة ----------\nمن: ${m.from_name ? `${m.from_name} <${m.from_email}>` : m.from_email}\nالتاريخ: ${date}\nالموضوع: ${m.subject || ''}\nإلى: ${(m.to_emails || []).join(', ')}\n\n${original}`);
      setReplyId(null);
    } else {
      const sender = m.direction === 'inbound' ? m.from_email : m.to_emails?.[0];
      setTo(sender || '');
      if (mode === 'all') {
        const others = [...(m.to_emails || []), ...(m.cc_emails || [])].map((x) => x.toLowerCase()).filter((x) => x !== sender && !own.has(x));
        if (others.length) { setCc(others.join(', ')); setShowCc(true); }
      }
      setSubject(reSubject(m.subject, 'reply'));
      setText(`\n\nفي ${date}، كتب ${m.from_name || m.from_email}:\n${original.split('\n').slice(0, 40).map((l) => `> ${l}`).join('\n')}`);
    }
  }, [thread.data, p.replyTo, mode, own]);

  // open an existing draft
  useEffect(() => {
    if (prefilled.current || !p.draftId || !drafts.data) return;
    const d = drafts.data.find((x) => x.id === p.draftId);
    if (!d) return;
    prefilled.current = true;
    if (d.account_id) setAccount(d.account_id);
    setTo((d.to_emails || []).join(', '));
    if (d.cc_emails?.length) { setCc(d.cc_emails.join(', ')); setShowCc(true); }
    setSubject(d.subject || '');
    setText(d.body_text || htmlToText(d.body_html || ''));
    setReplyId(d.in_reply_to_email_id);
  }, [drafts.data, p.draftId]);

  // keep unsent work as a draft when leaving
  const state = useRef({ account, to, cc, subject, text, draftId, replyId });
  state.current = { account, to, cc, subject, text, draftId, replyId };
  useEffect(() => () => {
    const st = state.current;
    if (done.current || !userId || (!st.text.trim() && !st.subject.trim() && !st.to.trim())) return;
    void saveDraft(userId, { id: st.draftId, account_id: st.account, to: splitEmails(st.to), cc: splitEmails(st.cc), subject: st.subject, text: st.text, in_reply_to_email_id: st.replyId })
      .then(() => invalidate());
  }, [userId, invalidate]);

  const validate = () => {
    const toList = splitEmails(to), ccList = splitEmails(cc);
    const bad = [...toList, ...ccList].filter((e) => !validEmail(e));
    if (!account) { Alert.alert('اختار الصندوق اللي هتبعت منه'); return null; }
    if (!toList.length) { Alert.alert('اكتب إيميل المستلم'); return null; }
    if (bad.length) { Alert.alert('في إيميل مش صحيح', bad.join('\n')); return null; }
    if (!subject.trim()) { Alert.alert('اكتب موضوع الإيميل'); return null; }
    if (!text.trim()) { Alert.alert('الإيميل فاضي'); return null; }
    return { account_id: account, conversation_id: p.conversationId || null, to: toList, cc: ccList, subject: subject.trim(), text: text.trim(), attachment_ids: atts.map((a) => a.id), in_reply_to_email_id: replyId, draft_id: draftId };
  };

  const send = async () => {
    const m = validate(); if (!m) return;
    setBusy('send');
    try {
      await sendEmailNow(m);
      done.current = true; invalidate();
      router.back();
    } catch (e) { Alert.alert('ما اتبعتش', (e as Error).message); } finally { setBusy(null); }
  };
  const schedule = async (at: Date) => {
    const m = validate(); if (!m) return;
    setSheet(null); setBusy('send');
    try {
      await scheduleEmail(m, at);
      done.current = true; invalidate();
      Alert.alert('اتجدول ✅', `هيتبعت ${at.toLocaleString('ar-EG', { dateStyle: 'full', timeStyle: 'short' })}`);
      router.back();
    } catch (e) { Alert.alert('ما اتجدولش', (e as Error).message); } finally { setBusy(null); }
  };
  const attach = async () => {
    if (!userId) return;
    setBusy('upload');
    try { const up = await pickAndUploadAttachments(userId); setAtts((a) => [...a, ...up]); } catch (e) { Alert.alert('تعذر الإرفاق', (e as Error).message); } finally { setBusy(null); }
  };
  const removeAtt = async (id: string) => { setAtts((a) => a.filter((x) => x.id !== id)); await supabase.from('email_outbound_attachments').delete().eq('id', id); };
  const ai = async (improve: boolean) => {
    if (!improve && !brief.trim()) { Alert.alert('اكتب عايز الإيميل يقول إيه'); return; }
    setBusy('ai');
    try {
      const ctx = thread.data?.slice(-3).map((m) => `${m.direction === 'inbound' ? 'Them' : 'Us'}: ${(m.body_text || htmlToText(m.body_html || '')).slice(0, 1200)}`).join('\n---\n');
      const r = await aiWriteEmail({ brief: brief.trim() || undefined, current: improve ? text.split('\n\nفي ')[0] : undefined, language: lang, context: ctx });
      const quoted = text.includes('\n\nفي ') ? text.slice(text.indexOf('\n\nفي ')) : '';
      setText(r.text + quoted);
      if (r.subject && (!subject.trim() || mode === 'new')) setSubject(mode === 'new' ? r.subject : subject);
      setSheet(null); setBrief('');
    } catch (e) { Alert.alert('تعذر', (e as Error).message); } finally { setBusy(null); }
  };

  const title = { new: 'إيميل جديد', reply: 'رد', all: 'رد على الكل', forward: 'تحويل' }[mode];
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.card }}>
      <Stack.Screen options={{
        title,
        headerRight: () => busy === 'send' ? <ActivityIndicator color={colors.brand} style={{ marginHorizontal: 12 }} /> : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 6 }}>
            <Tap onPress={() => setSheet('schedule')} hitSlop={8}><Icon name="time-outline" size={23} color={colors.brand} /></Tap>
            <Tap onPress={send} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="send" size={20} color={colors.brand} />
              <T w="bold" color={colors.brand}>إرسال</T>
            </Tap>
          </View>
        ),
      }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
        {sendable.length > 1 ? (
          <View style={s.fieldRow}>
            <T size={13} color={colors.muted} style={s.label}>من</T>
            <ChipRow gap={6}>
              {sendable.map((b) => <Chip key={b.id} label={b.email} active={account === b.id} onPress={() => setAccount(b.id)} />)}
            </ChipRow>
          </View>
        ) : sendable.length === 1 ? (
          <View style={s.fieldRow}><T size={13} color={colors.muted} style={s.label}>من</T><T size={14.5} style={s.ltrText}>{sendable[0].email}</T></View>
        ) : (
          <View style={s.fieldRow}><T size={13.5} color={colors.danger}>مش عندك صلاحية إرسال من أي صندوق. اطلبها من الأدمن.</T></View>
        )}
        <View style={s.fieldRow}>
          <T size={13} color={colors.muted} style={s.label}>إلى</T>
          <TextInput value={to} onChangeText={setTo} placeholder="email@example.com" placeholderTextColor={colors.faint} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} style={s.input} />
          {!showCc ? <Tap onPress={() => setShowCc(true)} hitSlop={8}><T size={13} color={colors.brand} w="semibold">Cc</T></Tap> : null}
        </View>
        {showCc ? (
          <View style={s.fieldRow}>
            <T size={13} color={colors.muted} style={s.label}>Cc</T>
            <TextInput value={cc} onChangeText={setCc} placeholder={ui('افصل بين الإيميلات بفاصلة')} placeholderTextColor={colors.faint} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} style={s.input} />
          </View>
        ) : null}
        <View style={s.fieldRow}>
          <T size={13} color={colors.muted} style={s.label}>الموضوع</T>
          <TextInput value={subject} onChangeText={setSubject} placeholder={ui('موضوع الإيميل')} placeholderTextColor={colors.faint} style={[s.input, { writingDirection: 'auto' }]} />
        </View>
        <View style={s.tools}>
          <Tap style={s.tool} onPress={() => setSheet('ai')}><Icon name="sparkles-outline" size={17} color={colors.brand} /><T size={13} color={colors.brand} w="semibold">اكتب بالـ AI</T></Tap>
          <Tap style={s.tool} onPress={() => setSheet('templates')}><Icon name="albums-outline" size={17} color={colors.brand} /><T size={13} color={colors.brand} w="semibold">قوالب</T></Tap>
          <Tap style={s.tool} onPress={attach}>{busy === 'upload' ? <ActivityIndicator size="small" color={colors.brand} /> : <Icon name="attach-outline" size={18} color={colors.brand} />}<T size={13} color={colors.brand} w="semibold">إرفاق</T></Tap>
        </View>
        {atts.length ? (
          <View style={{ paddingHorizontal: 16, gap: 6, paddingTop: 8 }}>
            {atts.map((a) => (
              <View key={a.id} style={s.att}>
                <Icon name="document-attach-outline" size={18} color={colors.brand} />
                <T size={13.5} numberOfLines={1} style={{ flex: 1 }}>{a.file_name}</T>
                <Tap onPress={() => removeAtt(a.id)} hitSlop={8}><Icon name="close-circle" size={20} color={colors.faint} /></Tap>
              </View>
            ))}
          </View>
        ) : null}
        <TextInput
          value={text} onChangeText={setText} multiline placeholder={ui('اكتب الإيميل هنا…')} placeholderTextColor={colors.faint}
          style={s.body} textAlignVertical="top" autoFocus={mode === 'new' && !p.draftId && !p.to}
        />
        {mode === 'forward' && thread.data?.find((m) => m.id === p.replyTo)?.attachments?.length ? (
          <T size={12.5} color={colors.muted} style={{ paddingHorizontal: 16 }}>مرفقات الإيميل الأصلي مش بتتحول تلقائيًا، أرفقها من جديد لو محتاجها.</T>
        ) : null}
      </ScrollView>

      <Sheet visible={sheet === 'schedule'} onClose={() => setSheet(null)} title="جدولة الإرسال">
        <View style={{ gap: 8 }}>
          {scheduleOptions().map((o) => (
            <Tap key={o.label} style={s.opt} onPress={() => schedule(o.at)}>
              <Icon name="time-outline" size={20} color={colors.brand} />
              <T style={{ flex: 1 }}>{o.label}</T>
              <T size={12.5} color={colors.faint}>{o.at.toLocaleString('ar-EG', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</T>
            </Tap>
          ))}
          <T size={12} color={colors.faint}>بيتبعت من السيرفر في الوقت ده حتى لو الموبايل مقفول. تقدر تلغيه من مجلد «المجدول».</T>
        </View>
      </Sheet>

      <Sheet visible={sheet === 'templates'} onClose={() => setSheet(null)} title="قوالب وردود جاهزة">
        <View style={{ gap: 8 }}>
          {templates.isLoading ? <ActivityIndicator color={colors.brand} /> : !templates.data?.length ? (
            <T color={colors.muted}>مفيش قوالب لسه. تقدر تضيفها من لوحة التحكم ← قوالب الإيميل.</T>
          ) : templates.data.map((t) => (
            <Tap key={`${t.kind}-${t.id}`} style={s.opt} onPress={() => {
              const body = t.body_text || htmlToText(t.body_html || '');
              setText((cur) => (cur.trim() ? `${body}\n\n${cur}` : body));
              if (t.subject && !subject.trim()) setSubject(t.subject);
              setSheet(null);
            }}>
              <Icon name={t.kind === 'template' ? 'albums-outline' : 'flash-outline'} size={19} color={colors.brand} />
              <View style={{ flex: 1 }}>
                <T w="semibold">{t.name}</T>
                <T size={12.5} color={colors.muted} numberOfLines={1}>{t.subject || (t.body_text || htmlToText(t.body_html || '')).slice(0, 80)}</T>
              </View>
            </Tap>
          ))}
        </View>
      </Sheet>

      <Sheet visible={sheet === 'ai'} onClose={() => setSheet(null)} title="اكتب بالذكاء الاصطناعي">
        <View style={{ gap: 10 }}>
          <TextInput value={brief} onChangeText={setBrief} multiline placeholder={ui('مثال: ابعت للوكيل عرض منحة فاينال الجديدة واطلب منه يرشح طلاب قبل آخر الشهر')} placeholderTextColor={colors.faint} style={[s.input, s.brief]} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip label="عربي" active={lang === 'ar'} onPress={() => setLang('ar')} />
            <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
            <Chip label="Türkçe" active={lang === 'tr'} onPress={() => setLang('tr')} />
          </View>
          <Button title="اكتب الإيميل" icon="sparkles" loading={busy === 'ai'} onPress={() => ai(false)} />
          {text.trim() ? <Button title="حسّن النص اللي كتبته" variant="soft" icon="color-wand-outline" onPress={() => ai(true)} disabled={busy === 'ai'} /> : null}
          <T size={12} color={colors.faint}>راجع الإيميل قبل ما تبعته. الذكاء الاصطناعي مش بيخترع أسعار أو مواعيد، وبيسيب [مكان] تكمّله إنت.</T>
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, minHeight: 48 },
  label: { width: 58 },
  input: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 6, fontFamily: undefined },
  ltrText: { flex: 1, writingDirection: 'ltr', textAlign: 'left' },
  tools: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10, flexWrap: 'wrap' },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: colors.brandSoft },
  att: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 9, borderRadius: 10, backgroundColor: colors.bg },
  body: { minHeight: 320, paddingHorizontal: 16, paddingTop: 14, fontSize: 15.5, lineHeight: 24, color: colors.text, writingDirection: 'auto' },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.bg },
  brief: { minHeight: 90, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 12, padding: 10, textAlignVertical: 'top' },
});
