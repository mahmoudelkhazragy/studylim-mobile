import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import { Field } from '@/components/AgentBits';
import { Avatar, Button, Card, Empty, Loading, SectionTitle, T } from '@/components/ui';
import { useAddStaff, useSetMemberActive, useTeam } from '@/lib/agentPortal';
import { t } from '@/lib/i18n';
import { colors } from '@/lib/theme';

/** Agency owner: add staff accounts; each staff member sees only the students they register. */
export default function AgentTeam() {
  const team = useTeam();
  const add = useAddStaff();
  const toggle = useSetMemberActive();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  if (team.isLoading) return <Loading />;
  const d = team.data;
  if (!d) return <Empty icon="people-outline" title={t('تعذر تحميل البيانات')} />;

  const submit = () => {
    if (!name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { Alert.alert(t('بيانات ناقصة'), t('اكتب الاسم وإيميل صحيح.')); return; }
    add.mutate({ agentId: d.agent_id, name, email }, {
      onSuccess: (pw) => {
        const msg = t('اتعمل حساب {0}.\nالإيميل: {1}\nكلمة السر المؤقتة: {2}\nهيغيرها أول ما يدخل.', name.trim(), email.trim(), pw);
        setName(''); setEmail('');
        Alert.alert(t('تم ✅'), msg, [
          { text: t('نسخ'), onPress: () => Clipboard.setStringAsync(msg) },
          { text: t('مشاركة'), onPress: () => Share.share({ message: `${msg}\n\nhttps://studylim.com/agency` }) },
        ]);
      },
      onError: (e) => Alert.alert(t('ما اتعملش'), e instanceof Error ? e.message : ''),
    });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={team.isRefetching} onRefresh={() => { team.refetch(); }} />}>
      <T size={13} color={colors.muted}>{t('كل موظف بيشوف الطلاب اللي سجّلهم بس، وانت بتشوف كل طلاب الوكالة والمحفظة.')}</T>
      <Card style={{ padding: 0 }}>
        {d.members.map((m) => (
          <View key={m.user_id} style={s.row}>
            <Avatar name={m.name || m.email || '?'} size={40} />
            <View style={{ flex: 1 }}>
              <T w="semibold">{m.name || m.email}{m.me ? ` (${t('أنا')})` : ''}</T>
              <T size={12} color={colors.muted}>{[m.role === 'owner' ? t('صاحب الوكالة') : t('موظف'), t('{0} طالب', m.students)].join(' · ')}</T>
            </View>
            {d.is_owner && m.role === 'staff' ? (
              <Switch value={m.active} onValueChange={(v) => toggle.mutate({ userId: m.user_id, active: v }, { onError: (e) => Alert.alert(t('ما اتعملش'), e instanceof Error ? e.message : '') })} />
            ) : null}
          </View>
        ))}
      </Card>
      {d.is_owner ? (
        <>
          <SectionTitle>{t('إضافة موظف')}</SectionTitle>
          <Field label={t('الاسم')} value={name} onChangeText={setName} />
          <Field label={t('الإيميل')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <Button title={t('إضافة')} icon="person-add-outline" onPress={submit} loading={add.isPending} />
        </>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
