import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import { MyCommission } from '@/components/MyCommission';
import { UniLogo } from '@/components/Programs';
import { Cover } from '@/components/Visual';
import { Badge, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { money, programLine, programScholarship, programUrl, scholarshipTerms, useProgram, feeLabel } from '@/lib/catalog';
import { useAuth } from '@/lib/auth';
import { waLink } from '@/lib/public';
import { toggleCompare, toggleSaved, useSaved } from '@/lib/saved';
import { colors } from '@/lib/theme';
import { chevron, isAr, lang, loc, noArabic, t, tv, isRTL } from '@/lib/i18n';
import { useProgramContent } from '@/lib/content';
import { FaqList, RichText } from '@/components/RichText';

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

/** Faculty in the app language: the canonical faculty's translation, else the raw value if it fits the language. */
function facultyName(p: any): string | undefined {
  const f = p?.faculty_ref as Record<string, string | null> | null | undefined;
  const v = f?.[`name_${lang}`] || (isAr ? f?.name_ar : f?.name_en) || '';
  if (v) return v;
  const raw: string = p?.faculty || '';
  return isAr ? (/[\u0600-\u06FF]/.test(raw) ? raw : undefined) : noArabic(raw) || undefined;
}

/** "Fall 2027" → "خريف 2027" (in the app language). */
function termLabel(v?: string | null): string | undefined {
  if (!v) return undefined;
  const m = /^(Fall|Spring|Summer)\s+(\d{4})$/i.exec(v.trim());
  if (!m) return v;
  const k = m[1].toLowerCase();
  return t(k === 'fall' ? 'خريف {0}' : k === 'spring' ? 'ربيع {0}' : 'صيف {0}', m[2]);
}

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: p, isLoading } = useProgram(id);
  const { role, session } = useAuth();
  const staff = !!session && role === 'staff';
  const saved = useSaved();
  const pc = useProgramContent(p?.id);
  const c = pc.data;
  if (isLoading) return <Loading />;
  if (!p) return <Empty icon="school-outline" title={t('البرنامج غير موجود')} />;

  // An agency shares the programme with its own client: without our website's address.
  const url = role === 'agent' ? null : programUrl(p);
  const text = `${programLine(p)}${url ? `\n🔗 ${url}` : ''}`;
  const copy = async () => { await Clipboard.setStringAsync(text); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); };
  const sch = programScholarship(p);
  const discounted = !!(p.discounted_price && p.price && p.discounted_price < p.price);

  return (
    <>
      <Stack.Screen options={{ title: loc(p, 'name'), headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Tap onPress={() => { if (!toggleCompare(p.id)) Alert.alert(t('المقارنة'), t('تقدر تقارن 3 برامج بس. شيل برنامج الأول.')); }} hitSlop={8}><Icon name={saved.compare.includes(p.id) ? 'git-compare' : 'git-compare-outline'} size={22} color={colors.brand} /></Tap>
          <Tap onPress={() => toggleSaved('programs', p.id)} hitSlop={8}><Icon name={saved.programs.includes(p.id) ? 'heart' : 'heart-outline'} size={23} color={saved.programs.includes(p.id) ? colors.danger : colors.brand} /></Tap>
        </View>
      ) }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Cover uri={p.universities?.cover_image_url} seed={p.universities?.id || p.id} style={{ height: 170 }} overlay />
        <View style={{ padding: 16, gap: 14, marginTop: -40 }}>
        <Card style={{ gap: 10 }}>
          <Tap onPress={() => p.universities?.id && router.push(`/university/${p.universities.id}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <UniLogo url={p.universities?.logo_url} size={56} />
            <View style={{ flex: 1 }}>
              <T w="bold" size={18}>{loc(p, 'name')}</T>
              {p.name_en && p.name_en !== loc(p, 'name') ? <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' }}>{p.name_en}</T> : null}
              <T size={13.5} color={colors.brand} w="medium">{loc(p.universities, 'name')}{p.universities?.city ? ` · ${tv(p.universities.city)}` : ''}</T>
            </View>
          </Tap>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {p.degree ? <Badge label={tv(p.degree)} fg={colors.brand} bg={colors.brandSoft} /> : null}
            {p.language ? <Badge label={tv(p.language)} fg="#2F6F9F" bg={colors.infoSoft} /> : null}
          </View>
          <View style={s.price}>
            <View style={{ flex: 1 }}>
              <T size={12} color={colors.muted}>{feeLabel(p)}</T>
              <T w="bold" size={24} color={colors.brand}>{money(p.discounted_price || p.price, p.price_currency)}</T>
            </View>
            {discounted ? <T size={14} color={colors.faint} style={{ textDecorationLine: 'line-through' }}>{money(p.price, p.price_currency)}</T> : null}
          </View>
          {sch ? (
            <Tap onPress={() => router.push(`/scholarship/${sch.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.successSoft, borderRadius: 12, padding: 12 }}>
              <Icon name="gift-outline" size={22} color={colors.success} />
              <View style={{ flex: 1 }}>
                <T size={12} color={colors.muted}>{t('سعر المنحة')}{sch.original ? ` · ${t('بدل {0}', money(sch.original, sch.currency))}` : ''}</T>
                <T w="bold" size={16} color={colors.success}>{scholarshipTerms(sch)}</T>
              </View>
              <Icon name={chevron} size={18} color={colors.success} />
            </Tap>
          ) : null}
        </Card>

        {role === 'agent' ? <MyCommission program={p} /> : null}

        <Card style={{ paddingVertical: 4 }}>
          <Fact icon="time-outline" label={t('مدة الدراسة')} value={p.duration ? t('{0} سنوات', p.duration) : null} />
          <Fact icon="cash-outline" label={t('السعر عند الدفع كاش')} value={p.cash_price ? money(p.cash_price, p.price_currency) : null} />
          <Fact icon="wallet-outline" label={t('رسوم التأمين (العربون)')} value={p.deposit_fee ? money(p.deposit_fee, p.price_currency) : null} />
          <Fact icon="language-outline" label={t('السنة التحضيرية')} value={p.prep_school_fee ? money(p.prep_school_fee, p.price_currency) : null} />
          <Fact icon="library-outline" label={t('الكلية')} value={facultyName(p)} />
          <Fact icon="calendar-outline" label={t('الرسوم لدفعة')} value={termLabel(p.tuition_term)} />
        </Card>

        {c?.summary ? <T size={14.5} color={colors.muted} style={{ lineHeight: 23 }}>{c.summary}</T> : null}
        {([
          [t('عن البرنامج'), c?.about || (isAr ? p.description : '') || ''],
          [t('ليه تدرس البرنامج ده؟'), c?.why || ''],
          [t('هتدرس إيه'), c?.study || ''],
          [t('شروط القبول'), c?.admission || (isAr ? p.requirements : '') || ''],
          [t('المستندات المطلوبة'), c?.documents || ''],
          [t('الرسوم والدفع'), c?.fees || ''],
          [t('مجالات العمل بعد التخرج'), c?.careers || ''],
          [t('ملاحظات مهمة'), c?.notes || ''],
        ] as [string, string][]).filter(([, v]) => v).map(([title, body]) => (
          <View key={title}><SectionTitle>{title}</SectionTitle><Card><RichText text={body} fold={600} /></Card></View>
        ))}
        {c?.faqs.length ? <View><SectionTitle>{t('الأسئلة الشائعة')}</SectionTitle><Card style={{ paddingVertical: 2 }}><FaqList items={c.faqs} /></Card></View> : null}

        {!staff ? (
          <View style={{ gap: 10 }}>
            <Button title={t('قدّم الآن')} icon="document-text" onPress={() => router.push({ pathname: '/apply', params: { program: p.id } })} />
            <Button title={t('اسأل مستشار على واتساب')} icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(t('السلام عليكم، عايز أعرف تفاصيل برنامج {0} في {1}', loc(p, 'name'), loc(p.universities, 'name'))))} />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title={t('نسخ')} icon="copy-outline" variant="soft" onPress={copy} style={{ flex: 1 }} />
          <Button title={t('مشاركة')} icon="share-social-outline" onPress={() => Share.share({ message: text })} style={{ flex: 1 }} />
        </View>
        {url ? <Button title={t('فتح صفحة البرنامج على الموقع')} icon="open-outline" variant="ghost" onPress={() => Linking.openURL(url)} /> : null}
        </View>
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  price: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: 12, padding: 12 },
});
