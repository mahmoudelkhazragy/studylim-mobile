import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useDeferredValue, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Empty, Icon, Loading, SearchBar, SectionTitle, T, Tap } from '@/components/ui';
import { DOC_TYPES as AGENT_DOC_TYPES, uploadStudentDoc, useAgentHome, useMyStudents } from '@/lib/agentPortal';
import { useAuth } from '@/lib/auth';
import { CATEGORY, DOC_TYPES } from '@/lib/docs';
import { t } from '@/lib/i18n';
import { uploadPrivateFile } from '@/lib/media';
import { supabase } from '@/lib/supabase';
import { colors, radius } from '@/lib/theme';

type Target = { kind: 'lead' | 'student'; id: string; name: string };

/** A photo or PDF shared from WhatsApp / the gallery / Files lands here: save it to a customer's (or a student's) file. */
export default function ShareTarget() {
  const { role, userId } = useAuth();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q.trim());
  const [target, setTarget] = useState<Target | null>(null);
  const [docType, setDocType] = useState<string>('passport');
  const [busy, setBusy] = useState(false);
  const home = useAgentHome();
  const students = useMyStudents(role === 'agent' ? dq : '');
  const leads = useQuery({
    queryKey: ['share-lead-search', dq],
    enabled: role === 'staff' && dq.length >= 2,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_staff_search', { p_q: dq });
      if (error) throw error;
      return ((data as { leads: { id: string; name: string | null; phone: string | null }[] }).leads || []);
    },
  });
  const files = shareIntent?.files || [];
  const done = () => { resetShareIntent(); router.replace('/'); };

  if (!hasShareIntent) return <Empty icon="share-outline" title={t('مفيش حاجة متشاركة')} hint={t('شارك صورة أو PDF من واتساب أو المعرض واختار StudyLim.')} />;
  if (role !== 'staff' && role !== 'agent') return <Empty icon="log-in-outline" title={t('سجّل دخول الأول')} />;

  const types = role === 'staff' ? DOC_TYPES : AGENT_DOC_TYPES;
  const save = async () => {
    if (!target || !files.length) return;
    setBusy(true);
    let ok = 0;
    try {
      for (const f of files) {
        const name = f.fileName || `shared-${Date.now()}`;
        const mime = f.mimeType || 'application/octet-stream';
        if (target.kind === 'lead') {
          const up = await uploadPrivateFile({ uri: f.path, name, mime, kind: mime.startsWith('image/') ? 'image' : 'document' }, `lead-docs/${target.id}`);
          const { error } = await supabase.from('lead_documents').insert({
            lead_id: target.id, doc_type: docType, category: CATEGORY[docType] || 'other', file_url: up.ref, file_name: name,
            file_size: up.size, uploaded_by: userId, status: 'uploaded', source: 'mobile_share',
          });
          if (error) throw error;
        } else {
          if (!home.data?.agent.id) throw new Error(t('حساب الوكالة مش جاهز'));
          await uploadStudentDoc(home.data.agent.id, target.id, { type: docType, uri: f.path, name, mime });
        }
        ok++;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert(t('تم ✅'), t('اتحفظ {0} ملف في ملف {1}.', ok, target.name), [{ text: t('تمام'), onPress: done }]);
    } catch (e) {
      Alert.alert(t('ما اتحفظش'), `${ok ? t('اتحفظ {0} بس. ', ok) : ''}${e instanceof Error ? e.message : ''}`);
    } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {files.length ? (
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {files.map((f) => (
            <View key={f.path} style={s.thumb}>
              {f.mimeType?.startsWith('image/') ? <Image source={{ uri: f.path }} style={{ width: '100%', height: '100%' }} /> : <Icon name="document-text-outline" size={34} color={colors.brand} />}
            </View>
          ))}
        </ScrollView>
      ) : null}
      {shareIntent?.text && !files.length ? (
        <Card style={{ gap: 8 }}>
          <T selectable>{shareIntent.text}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title={t('نسخ')} icon="copy-outline" variant="soft" style={{ flex: 1 }} onPress={() => { Clipboard.setStringAsync(shareIntent.text || ''); done(); }} />
            {role === 'staff' ? <Button title={t('بحث')} icon="search-outline" style={{ flex: 1 }} onPress={() => { resetShareIntent(); router.replace('/staff-search'); }} /> : null}
          </View>
        </Card>
      ) : null}
      {files.length ? (
        <>
          <SectionTitle>{role === 'staff' ? t('احفظ في ملف عميل') : t('احفظ في ملف طالب')}</SectionTitle>
          {target ? (
            <Tap style={s.row} onPress={() => setTarget(null)}>
              <Icon name="person-circle-outline" size={22} color={colors.brand} />
              <T w="semibold" style={{ flex: 1 }}>{target.name}</T>
              <T size={12.5} color={colors.brand}>{t('تغيير')}</T>
            </Tap>
          ) : (
            <>
              <SearchBar value={q} onChange={setQ} placeholder={role === 'staff' ? t('اسم العميل أو رقمه') : t('اسم الطالب أو رقم الجواز أو التليفون')} />
              {(role === 'staff' ? leads.isLoading && dq.length >= 2 : students.isLoading) ? <Loading /> : null}
              <Card style={{ padding: 0 }}>
                {role === 'staff'
                  ? (leads.data || []).map((l) => (
                    <Tap key={l.id} style={s.row} onPress={() => setTarget({ kind: 'lead', id: l.id, name: l.name || l.phone || '' })}>
                      <Icon name="person-outline" size={18} color={colors.brand} /><T style={{ flex: 1 }}>{l.name || l.phone}</T><T size={12} color={colors.muted}>{l.phone}</T>
                    </Tap>))
                  : (students.data || []).slice(0, 30).map((st) => (
                    <Tap key={st.id} style={s.row} onPress={() => setTarget({ kind: 'student', id: st.id, name: st.name })}>
                      <Icon name="school-outline" size={18} color={colors.brand} /><T style={{ flex: 1 }}>{st.name}</T>
                    </Tap>))}
              </Card>
            </>
          )}
          <SectionTitle>{t('نوع المستند')}</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {types.map((d) => <Chip key={d.value} label={t(d.label)} active={docType === d.value} onPress={() => setDocType(d.value)} />)}
          </View>
          <Button title={t('حفظ')} icon="cloud-upload-outline" disabled={!target} loading={busy} onPress={save} />
        </>
      ) : null}
      <Button title={t('إلغاء')} variant="ghost" onPress={done} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  thumb: { width: 90, height: 90, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
