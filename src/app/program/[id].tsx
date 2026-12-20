import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import { UniLogo } from '@/components/Programs';
import { Cover } from '@/components/Visual';
import { Badge, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { money, programLine, programUrl, useProgram } from '@/lib/catalog';
import { useAuth } from '@/lib/auth';
import { applyUrl, waLink } from '@/lib/public';
import { colors } from '@/lib/theme';

function Fact({ icon, label, value }: { icon: IconName; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={s.fact}>
      <Icon name={icon} size={18} color={colors.brand} />
      <T size={13} color={colors.muted} style={{ flex: 1 }}>{label}</T>
      <T w="semibold" size={14}>{value}</T>
    </View>
  );
}

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: p, isLoading } = useProgram(id);
  const { role, session } = useAuth();
  const staff = !!session && role === 'staff';
  if (isLoading) return <Loading />;
  if (!p) return <Empty icon="school-outline" title="البرنامج غير موجود" />;

  const url = programUrl(p);
  const text = `${programLine(p)}${url ? `\n🔗 ${url}` : ''}`;
  const copy = async () => { await Clipboard.setStringAsync(text); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); };
  const discounted = !!(p.discounted_price && p.price && p.discounted_price < p.price);

  return (
    <>
      <Stack.Screen options={{ title: p.name }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Cover uri={p.universities?.cover_image_url} seed={p.universities?.id || p.id} style={{ height: 170 }} overlay />
        <View style={{ padding: 16, gap: 14, marginTop: -40 }}>
        <Card style={{ gap: 10 }}>
          <Tap onPress={() => p.universities?.id && router.push(`/university/${p.universities.id}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <UniLogo url={p.universities?.logo_url} size={56} />
            <View style={{ flex: 1 }}>
              <T w="bold" size={18}>{p.name}</T>
              {p.name_en ? <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'right' }}>{p.name_en}</T> : null}
              <T size={13.5} color={colors.brand} w="medium">{p.universities?.name}{p.universities?.city ? ` · ${p.universities.city}` : ''}</T>
            </View>
          </Tap>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {p.degree ? <Badge label={p.degree} fg={colors.brand} bg={colors.brandSoft} /> : null}
            {p.language ? <Badge label={p.language} fg="#2F6F9F" bg={colors.infoSoft} /> : null}
            {p.has_scholarship && p.scholarship_percentage ? <Badge label={`منحة ${p.scholarship_percentage}%`} fg={colors.warning} bg={colors.warningSoft} /> : null}
          </View>
          <View style={s.price}>
            <View style={{ flex: 1 }}>
              <T size={12} color={colors.muted}>الرسوم السنوية</T>
              <T w="bold" size={24} color={colors.brand}>{money(p.discounted_price || p.price, p.price_currency)}</T>
            </View>
            {discounted ? <T size={14} color={colors.faint} style={{ textDecorationLine: 'line-through' }}>{money(p.price, p.price_currency)}</T> : null}
          </View>
        </Card>

        <Card style={{ paddingVertical: 4 }}>
          <Fact icon="time-outline" label="مدة الدراسة" value={p.duration ? `${p.duration} سنوات` : null} />
          <Fact icon="cash-outline" label="السعر عند الدفع كاش" value={p.cash_price ? money(p.cash_price, p.price_currency) : null} />
          <Fact icon="wallet-outline" label="رسوم التأمين (العربون)" value={p.deposit_fee ? money(p.deposit_fee, p.price_currency) : null} />
          <Fact icon="language-outline" label="السنة التحضيرية" value={p.prep_school_fee ? money(p.prep_school_fee, p.price_currency) : null} />
          <Fact icon="library-outline" label="الكلية" value={p.faculty} />
          <Fact icon="calendar-outline" label="نظام الرسوم" value={p.tuition_term} />
        </Card>

        {p.requirements ? <View><SectionTitle>شروط القبول</SectionTitle><Card><T size={14} selectable>{p.requirements}</T></Card></View> : null}
        {p.description ? <View><SectionTitle>عن البرنامج</SectionTitle><Card><T size={14} selectable numberOfLines={14}>{p.description}</T></Card></View> : null}

        {!staff ? (
          <View style={{ gap: 10 }}>
            <Button title="قدّم على البرنامج ده" icon="document-text" onPress={() => router.push({ pathname: '/webview', params: { url: applyUrl(p.id, p.universities?.id), title: 'التقديم' } })} />
            <Button title="اسأل مستشار على واتساب" icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(`السلام عليكم، عايز أعرف تفاصيل برنامج ${p.name} في ${p.universities?.name || ''}`))} />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="نسخ" icon="copy-outline" variant="soft" onPress={copy} style={{ flex: 1 }} />
          <Button title="مشاركة" icon="share-social-outline" onPress={() => Share.share({ message: text })} style={{ flex: 1 }} />
        </View>
        {url ? <Button title="فتح صفحة البرنامج على الموقع" icon="open-outline" variant="ghost" onPress={() => Linking.openURL(url)} /> : null}
        </View>
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  price: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: 12, padding: 12 },
});
