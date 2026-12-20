import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { EMPTY_LEAD, LeadForm } from '@/components/LeadForm';
import { useCreateLead } from '@/lib/crmQueries';

export default function NewLead() {
  const create = useCreateLead();
  return (
    <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled" bottomOffset={24}>
      <LeadForm
        isNew
        initial={EMPTY_LEAD}
        submitLabel="إضافة العميل"
        loading={create.isPending}
        onSubmit={(v) => create.mutate(v, {
          onSuccess: (id) => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); router.replace(`/lead/${id}`); },
          onError: (e) => {
            const dupId = (e as Error & { leadId?: string }).leadId;
            if (dupId) Alert.alert('العميل موجود بالفعل', e.message, [{ text: 'إلغاء', style: 'cancel' }, { text: 'افتح ملفه', onPress: () => router.replace(`/lead/${dupId}`) }]);
            else Alert.alert('تعذر إضافة العميل', e instanceof Error ? e.message : '');
          },
        })}
      />
    </KeyboardAwareScrollView>
  );
}
