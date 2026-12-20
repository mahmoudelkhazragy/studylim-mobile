import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap } from '@/components/ui';
import { countryLabel, LEAD_STAGES, PRIORITY, sourceLabel, stageOf } from '@/lib/crm';
import { dateShort, digitsOnly } from '@/lib/format';
import { useLead, useLeadConversation, useUpdateLeadStatus } from '@/lib/queries';
import { colors, radius } from '@/lib/theme';
import type { IconName } from '@/components/ui';

function InfoRow({ icon, label, value, onPress }: { icon: IconName; label: string; value?: string | null; onPress?: () => void }) {
  if (!value) return null;
  return (
    <Tap onPress={onPress} disabled={!onPress} style={s.info} haptic={!!onPress}>
      <Icon name={icon} size={19} color={colors.muted} />
      <View style={{ flex: 1 }}>
        <T size={12} color={colors.muted} style={{ lineHeight: 16 }}>{label}</T>
        <T size={15} selectable style={/^[+\w]/.test(value) ? { writingDirection: 'ltr', textAlign: 'left' } : undefined}>{value}</T>
      </View>
      {onPress ? <Icon name="chevron-back" size={18} color={colors.faint} /> : null}
    </Tap>
  );
}

export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lead = useLead(id);
  const conv = useLeadConversation(id);
  const setStatus = useUpdateLeadStatus(id);
  const l = lead.data;

  if (lead.isLoading) return <Loading />;
  if (!l) return <Empty icon="person-outline" title="العميل غير موجود أو ليس لديك صلاحية" />;

  const name = (l.full_name || l.name || '').trim() || 'بدون اسم';
  const phone = digitsOnly(l.phone);
  const wa = digitsOnly(l.whatsapp) || phone;
  const st = stageOf(l.status);
  const pr = l.priority ? PRIORITY[l.priority] : null;

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Card style={{ alignItems: 'center', gap: 8 }}>
          <Avatar name={name} size={72} />
          <T w="bold" size={20} style={{ textAlign: 'center' }}>{name}</T>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Badge label={st.label} fg={st.fg} bg={st.bg} />
            {pr ? <Badge label={`أولوية ${pr.label}`} fg={pr.fg} bg={colors.bg} /> : null}
            {l.lead_score ? <Badge label={`${l.lead_score} نقطة`} fg={colors.brand} bg={colors.brandSoft} /> : null}
          </View>
          <View style={s.actions}>
            {phone ? <Tap onPress={() => Linking.openURL(`tel:+${phone}`)} style={s.bigAction}><Icon name="call" size={22} color={colors.brand} /><T size={12.5} w="medium" color={colors.brand}>اتصال</T></Tap> : null}
            {wa ? <Tap onPress={() => Linking.openURL(`https://wa.me/${wa}`)} style={s.bigAction}><Icon name="logo-whatsapp" size={22} color={colors.whatsapp} /><T size={12.5} w="medium" color={colors.whatsapp}>واتساب</T></Tap> : null}
            {conv.data ? <Tap onPress={() => router.push(`/chat/${conv.data}`)} style={s.bigAction}><Icon name="chatbubbles" size={22} color={colors.brand} /><T size={12.5} w="medium" color={colors.brand}>المحادثة</T></Tap> : null}
            {l.email ? <Tap onPress={() => Linking.openURL(`mailto:${l.email}`)} style={s.bigAction}><Icon name="mail" size={22} color={colors.brand} /><T size={12.5} w="medium" color={colors.brand}>بريد</T></Tap> : null}
          </View>
        </Card>

        <View>
          <SectionTitle>المرحلة</SectionTitle>
          <View style={s.stages}>
            {LEAD_STAGES.map((sg) => {
              const active = sg.key === l.status;
              return (
                <Tap
                  key={sg.key}
                  onPress={() => { if (!active) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); setStatus.mutate(sg.key); } }}
                  style={[s.stage, { backgroundColor: active ? sg.fg : sg.bg }]}
                  haptic={false}
                >
                  <T w="semibold" size={13} color={active ? '#fff' : sg.fg}>{sg.label}</T>
                </Tap>
              );
            })}
          </View>
        </View>

        <Card style={{ paddingVertical: 4 }}>
          <InfoRow icon="call-outline" label="الهاتف" value={phone ? `+${phone}` : null} onPress={phone ? () => Linking.openURL(`tel:+${phone}`) : undefined} />
          <InfoRow icon="logo-whatsapp" label="واتساب" value={wa && wa !== phone ? `+${wa}` : null} />
          <InfoRow icon="mail-outline" label="البريد" value={l.email} />
          <InfoRow icon="flag-outline" label="الجنسية" value={countryLabel(l.nationality) || null} />
          <InfoRow icon="location-outline" label="البلد" value={countryLabel(l.country) || null} />
          <InfoRow icon="git-branch-outline" label="المصدر" value={sourceLabel(l.source) || null} />
          <InfoRow icon="calendar-outline" label="تاريخ الإضافة" value={dateShort(l.created_at)} />
        </Card>

        {l.notes ? (
          <View>
            <SectionTitle>ملاحظات</SectionTitle>
            <Card><T size={14.5} selectable>{l.notes}</T></Card>
          </View>
        ) : null}

        {!conv.data && wa ? <Button title="مراسلة على واتساب" icon="logo-whatsapp" onPress={() => Linking.openURL(`https://wa.me/${wa}`)} /> : null}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  bigAction: { width: 72, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.bg, alignItems: 'center', gap: 2 },
  stages: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stage: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
