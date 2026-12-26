import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Icon, T, Tap } from '@/components/ui';
import { money } from '@/lib/catalog';
import { dateShort } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pickFile } from '@/lib/pickFile';
import { MAX_FILE, type StudentDoc } from '@/lib/shared/studentDocs';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';

interface Paper { type: StudentDoc; state: 'missing' | 'received' | 'approved' | 'rejected'; note: string | null }
interface Payment { type: string; amount: number; currency: string; status: string; due: string | null; paid: string | null }
const LABEL: Record<StudentDoc, string> = {
  passport: 'جواز السفر', personal_photo: 'صورة شخصية', high_school_certificate: 'شهادة الثانوية', high_school_transcript: 'كشف درجات الثانوية', bachelor_certificate: 'شهادة البكالوريوس',
  bachelor_transcript: 'كشف درجات البكالوريوس', master_certificate: 'شهادة الماجستير', master_transcript: 'كشف درجات الماجستير', language_certificate: 'شهادة اللغة', payment_receipt: 'إيصال الدفع', other: 'مستند تاني',
};

const portal = async (body: FormData | Record<string, unknown>) => {
  const form = body instanceof FormData;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/student-portal`, {
    method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, ...(form ? {} : { 'Content-Type': 'application/json' }) }, body: form ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'failed');
  return data;
};
const why = (e: unknown) => {
  const m = e instanceof Error ? e.message : '';
  return m === 'too_big' ? t('الملف أكبر من 15 ميجا.') : m === 'bad_file' ? t('بنقبل صورة أو ملف PDF بس.') : m === 'slow_down' ? t('محاولات كتير، جرّب بعد شوية.') : m === 'bad_phone' ? t('اكتب رقم واتساب صحيح بكود الدولة') : t('ما وصلتش. اتأكد من الإنترنت وجرّب تاني.');
};

/** The papers a student still owes, sent from here with the camera, and his payment dates. Same function as the website. */
export function StudentPapers({ code }: { code: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['student-file', code], queryFn: () => portal({ action: 'overview', code }) as Promise<{ papers: Paper[]; payments: Payment[] }>, retry: 1 });
  const [busy, setBusy] = useState<StudentDoc | null>(null);
  const send = async (type: StudentDoc) => {
    const f = await pickFile();
    if (!f) return;
    if ((f.size || 0) > MAX_FILE) { Alert.alert(why(new Error('too_big'))); return; }
    setBusy(type);
    try {
      const form = new FormData();
      form.append('code', code); form.append('doc_type', type);
      form.append('file', { uri: f.uri, name: f.name, type: f.mimeType || 'application/octet-stream' } as unknown as Blob);
      await portal(form);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await Promise.all([qc.invalidateQueries({ queryKey: ['student-file', code] }), qc.invalidateQueries({ queryKey: ['track-files'] })]);
    } catch (e) { Alert.alert(why(e)); } finally { setBusy(null); }
  };
  if (!q.data) return null;
  const { papers, payments } = q.data;
  const left = papers.filter((p) => p.state === 'missing' || p.state === 'rejected').length;
  const state = { missing: [t('ناقص'), colors.warning], received: [t('وصل وبنراجعه'), colors.muted], approved: [t('مقبول'), colors.success], rejected: [t('مرفوض، ابعته تاني'), colors.danger] } as const;
  const row = (type: StudentDoc, p?: Paper) => {
    const need = !p || p.state === 'missing' || p.state === 'rejected';
    return (
      <View key={type} style={s.row}>
        <View style={{ flex: 1 }}>
          <T w="semibold" size={15}>{t(LABEL[type])}</T>
          {p ? <T size={13} color={state[p.state][1]}>{state[p.state][0]}</T> : null}
          {p?.note ? <T size={13} color={colors.danger}>{p.note}</T> : null}
        </View>
        {p?.state !== 'approved' ? (
          <Tap disabled={!!busy} onPress={() => send(type)} accessibilityLabel={`${t('ابعت')} ${t(LABEL[type])}`} style={[s.btn, p && need && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
            {busy === type ? <ActivityIndicator color={p && need ? '#fff' : colors.brand} /> : <Icon name="camera-outline" size={20} color={p && need ? '#fff' : colors.brand} />}
            <T w="semibold" size={14} color={p && need ? '#fff' : colors.brand}>{p?.state === 'received' ? t('نسخة تانية') : t('ابعت')}</T>
          </Tap>
        ) : <Icon name="checkmark-circle" size={24} color={colors.success} />}
      </View>
    );
  };
  return (
    <>
      <Card style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T w="bold" size={17}>{t('أوراقك')}</T>
          <T w="semibold" size={13.5} color={left ? colors.warning : colors.success}>{left ? t('باقي {0} من {1}', left, papers.length) : t('كل الأوراق وصلت')}</T>
        </View>
        {papers.map((p) => row(p.type, p))}
        {row('payment_receipt', papers.find((p) => p.type === 'payment_receipt'))}
        {row('other')}
      </Card>
      {payments.length ? (
        <Card style={{ gap: 2 }}>
          <T w="bold" size={17}>{t('مواعيد الدفع')}</T>
          {payments.map((p, i) => (
            <View key={i} style={s.row}>
              <T w="bold" size={16} style={{ flex: 1 }}>{money(p.amount, p.currency)}</T>
              <T size={13.5} color={p.paid ? colors.success : colors.muted}>{p.paid ? `${t('مدفوع')} ${dateShort(p.paid)}` : p.due ? dateShort(p.due) : ''}</T>
            </View>
          ))}
        </Card>
      ) : null}
    </>
  );
}

/** No link and no code: the link goes to the WhatsApp number already in the file. */
export function SendMyLink() {
  const [phone, setPhone] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const go = async () => {
    setState('busy');
    try { await portal({ action: 'send_link', phone }); setState('sent'); } catch (e) { setState('idle'); Alert.alert(why(e)); }
  };
  return (
    <Card style={{ gap: 8 }}>
      <T w="bold" size={16}>{t('مش معاك الكود؟')}</T>
      {state === 'sent' ? <T size={14} color={colors.success}>{t('لو الرقم متسجل عندنا، الرابط هيوصلك على واتساب خلال دقيقة.')}</T> : (
        <>
          <T size={13.5} color={colors.muted}>{t('اكتب رقم واتساب المتسجل عندنا ونبعتلك رابط ملفك عليه.')}</T>
          <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+20…" placeholderTextColor={colors.faint} style={s.input} />
          <Button title={t('ابعتلي الرابط')} icon="logo-whatsapp" variant="soft" loading={state === 'busy'} disabled={phone.replace(/\D/g, '').length < 9} onPress={go} />
        </>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, marginTop: 6 },
  btn: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand },
  input: { height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, fontSize: 17, fontFamily: fonts.regular, color: colors.text, writingDirection: 'ltr', textAlign: 'left' },
});
