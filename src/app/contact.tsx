import { ui } from '@/lib/uiText';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { chevron, t } from '@/lib/i18n';
import { submitLead, waLink } from '@/lib/public';
import { colors, fonts, radius } from '@/lib/theme';

const ADDRESS = 'Ikitelli OSB, Atatürk Bulvarı No:50 Kat:1 Ofis:7, Başakşehir / İstanbul';

function Row({ icon, tone, title, sub, onPress }: { icon: IconName; tone: string; title: string; sub: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} style={s.row}>
      <View style={[s.icon, { backgroundColor: `${tone}1F` }]}><Icon name={icon} size={22} color={tone} /></View>
      <View style={{ flex: 1 }}>
        <T w="semibold" size={15}>{title}</T>
        <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'auto' }}>{sub}</T>
      </View>
      <Icon name={chevron} size={18} color={colors.faint} />
    </Tap>
  );
}

export default function Contact() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle');

  const send = async () => {
    if (name.trim().length < 2 || phone.replace(/\D/g, '').length < 8) { setState('error'); return; }
    setBusy(true);
    try { await submitLead('contact_form', { name: name.trim(), phone: phone.trim(), notes: msg.trim() || undefined, interest: 'contact' }); setState('sent'); }
    catch { setState('error'); }
    finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('تواصل معنا') }} />
      <Card style={{ paddingVertical: 2 }}>
        <Row icon="logo-whatsapp" tone={colors.whatsapp} title={t('واتساب')} sub="+90 555 553 53 85" onPress={() => Linking.openURL(waLink(t('السلام عليكم، محتاج مساعدة')))} />
        <Row icon="call" tone={colors.brand} title={t('اتصال')} sub="+90 555 553 53 85" onPress={() => Linking.openURL('tel:+905555535385')} />
        <Row icon="mail" tone={colors.info} title={t('البريد الإلكتروني')} sub="info@studylim.com" onPress={() => Linking.openURL('mailto:info@studylim.com')} />
        <Row icon="location" tone={colors.gold} title={t('مكتبنا في إسطنبول')} sub={ADDRESS} onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(ADDRESS)}`)} />
      </Card>

      <View>
        <SectionTitle>{t('ابعتلنا رسالة ونرد عليك')}</SectionTitle>
        {state === 'sent' ? (
          <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
            <Icon name="checkmark-circle" size={44} color={colors.success} />
            <T w="semibold" size={16}>{t('وصلتنا رسالتك، هنكلمك قريب.')}</T>
          </Card>
        ) : (
          <Card style={{ gap: 12 }}>
            <TextInput value={name} onChangeText={setName} placeholder={ui(t('الاسم بالكامل'))} placeholderTextColor={colors.faint} style={s.input} />
            <TextInput value={phone} onChangeText={setPhone} placeholder={ui(t('رقم الواتساب (بكود الدولة)'))} placeholderTextColor={colors.faint} keyboardType="phone-pad" style={[s.input, { writingDirection: 'ltr' }]} />
            <TextInput value={msg} onChangeText={setMsg} placeholder={ui(t('رسالتك'))} placeholderTextColor={colors.faint} multiline style={[s.input, { height: 110, textAlignVertical: 'top', paddingTop: 12 }]} />
            {state === 'error' ? <T size={13} color={colors.danger}>{t('اكتب اسمك ورقم واتساب صحيح، وحاول تاني.')}</T> : null}
            <Button title={t('إرسال')} icon="paper-plane" loading={busy} onPress={send} />
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, height: 50, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: 'auto' },
});
