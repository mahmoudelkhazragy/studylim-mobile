import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { agentErrorText, useAgencyRequests, useAnswerRequest, type AgencyRequest } from '@/lib/agents';
import { dateShort } from '@/lib/format';
import { colors } from '@/lib/theme';
import { Button, Card, Icon, T, Tap } from './ui';

/** Agencies that wait for our yes, answered here without opening anything else. */
export function AgencyRequests() {
  const rows = useAgencyRequests().data || [];
  const answer = useAnswerRequest();
  if (!rows.length) return null;
  const run = (r: AgencyRequest, approve: boolean) => answer.mutate({ r, approve }, {
    onSuccess: (d) => { if (approve) Alert.alert('تمت الموافقة ✅', r.kind === 'account' || d.logins ? 'الوكيل يقدر يدخل دلوقتي بإيميله وكلمة المرور بتاعته.' : 'الوكالة بقت معتمدة، بس لسه ملهاش حساب دخول. افتح صفحتها وابعتلها دعوة.'); },
    onError: (e) => Alert.alert('تعذر التنفيذ', agentErrorText(e)),
  });
  return (
    <View style={{ padding: 16, gap: 10 }}>
      <T w="bold" size={16}>{`مستنيين موافقتك (${rows.length})`}</T>
      {rows.map((r) => {
        const busy = answer.isPending && answer.variables?.r.id === r.id;
        return (
          <Card key={`${r.kind}-${r.id}`} style={{ gap: 10, borderColor: colors.warning, backgroundColor: colors.warningSoft }}>
            <Tap disabled={!r.agent_id} onPress={() => router.push(`/agents/${r.agent_id}`)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name="hourglass-outline" size={22} color={colors.warning} />
              <View style={{ flex: 1, gap: 2 }}>
                <T raw w="semibold" size={15}>{r.name}</T>
                <T raw size={12.5} color={colors.muted}>{[r.person !== r.name ? r.person : null, r.email, r.phone, r.country].filter(Boolean).join(' · ')}</T>
              </View>
              <T size={12} color={colors.muted}>{dateShort(r.at)}</T>
            </Tap>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="موافقة" icon="checkmark-circle-outline" style={{ flex: 1 }} loading={busy && answer.variables?.approve} disabled={answer.isPending} onPress={() => run(r, true)} />
              <Button title="رفض" variant="danger" style={{ flex: 1 }} loading={busy && !answer.variables?.approve} disabled={answer.isPending}
                onPress={() => Alert.alert('رفض الطلب؟', r.name, [{ text: 'إلغاء', style: 'cancel' }, { text: 'رفض', style: 'destructive', onPress: () => run(r, false) }])} />
            </View>
          </Card>
        );
      })}
    </View>
  );
}
