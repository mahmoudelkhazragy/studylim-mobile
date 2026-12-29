import { useBottomSpace } from '@/lib/useBottomSpace';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import { UniLogo } from '@/components/Programs';
import { Cover } from '@/components/Visual';
import { Badge, Button, Card, Empty, Icon, Loading, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { money, scholarshipLine, useScholarship } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { dateShort } from '@/lib/format';
import { chevron, isAr, lang, loc, noArabic, t, tv, schTitle } from '@/lib/i18n';
import { useScholarshipContent } from '@/lib/content';
import { FaqList, RichText } from '@/components/RichText';
import { SITE, waLink } from '@/lib/public';
import { useAuth } from '@/lib/auth';
import { colors, radius } from '@/lib/theme';

function Fact({ icon, label, value }: { icon: IconName; label: string; value?: string | number | null }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <View style={s.fact}>
      <Icon name={icon} size={18} color={colors.brand} />
      <T size={13.5} color={colors.muted} style={{ flex: 1 }}>{label}</T>
      <T w="semibold" size={14} style={{ maxWidth: '60%' }}>{String(value)}</T>
    </View>
  );
}

const docsList = (v: unknown): string[] => {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : (x as { name?: string; title?: string })?.name || (x as { title?: string })?.title || '')).filter(Boolean);
  if (typeof v === 'string') return v.split(/\n|،|,/).map((x) => x.trim()).filter(Boolean);
  return [];
};

export default function ScholarshipDetail() {
  const bottom = useBottomSpace(12);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: x, isLoading } = useScholarship(id);
  const { session, role } = useAuth();
  const staff = !!session && role === 'staff';
  const scq = useScholarshipContent(x?.id);
  const sc = scq.data;
  if (isLoading) return <Loading />;
  if (!x) return <Empty icon="ribbon-outline" title={t('المنحة غير متاحة')} />;

  const title = schTitle(x);
  const desc = isAr ? (loc(x, 'description') || x.long_description || x.short_description) : (x as unknown as Record<string, string | null>)[`description_${lang}`] || (x as unknown as Record<string, string | null>).description_en || '';
  const req = isAr ? loc(x, 'requirements') : (x as unknown as Record<string, string | null>)[`requirements_${lang}`] || (x as unknown as Record<string, string | null>).requirements_en || '';
  const docs = docsList(x.documents_required);
  const expired = x.deadline ? new Date(x.deadline).getTime() < Date.now() : false;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title, headerRight: () => (
        <Tap onPress={() => Share.share({ message: role === 'agent' ? scholarshipLine(x) : `${scholarshipLine(x)}\n${SITE}/${lang}/scholarships` })} hitSlop={8}><Icon name="share-outline" size={22} color={colors.brand} /></Tap>
      ) }} />
      <ScrollView contentContainerStyle={{ paddingBottom: staff ? 30 : 110 }}>
        <Cover uri={x.card_image_url || x.universities?.cover_image_url} seed={x.id} icon="ribbon" style={{ height: 180 }} overlay>
          <View style={s.pct}><T w="bold" size={26} color="#fff" style={{ lineHeight: 30 }}>{x.discount_percentage}%</T><T size={12} color="#fff">{t('خصم')}</T></View>
        </Cover>
        <View style={{ padding: 16, gap: 14 }}>
          <Card style={{ gap: 10 }}>
            <T w="bold" size={19}>{title}</T>
            {x.universities ? (
              <Tap onPress={() => x.university_id && router.push(`/university/${x.university_id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <UniLogo url={x.universities.logo_url} size={40} />
                <T w="medium" color={colors.brand} style={{ flex: 1 }}>{loc(x.universities, 'name')}</T>
                <Icon name={chevron} size={16} color={colors.faint} />
              </Tap>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {x.degree ? <Badge label={tv(x.degree)} fg={colors.brand} bg={colors.brandSoft} /> : null}
              {x.language ? <Badge label={tv(x.language)} fg="#2F6F9F" bg={colors.infoSoft} /> : null}
              {noArabic(x.badge_text) ? <Badge label={noArabic(x.badge_text)} fg={colors.warning} bg={colors.warningSoft} /> : null}
              {expired ? <Badge label={t('انتهى موعد التقديم')} fg={colors.danger} bg={colors.dangerSoft} /> : null}
            </View>
            {x.discounted_price ? (
              <View style={s.price}>
                <View style={{ flex: 1 }}>
                  <T size={12} color={colors.muted}>{t('الرسوم بعد المنحة')}</T>
                  <T w="bold" size={24} color={colors.brand}>{money(x.discounted_price, x.currency)}</T>
                </View>
                {x.original_price ? <T size={14} color={colors.faint} style={{ textDecorationLine: 'line-through' }}>{money(x.original_price, x.currency)}</T> : null}
              </View>
            ) : null}
          </Card>

          <Card style={{ paddingVertical: 4 }}>
            <Fact icon="hourglass-outline" label={t('آخر موعد')} value={x.deadline ? dateShort(x.deadline) : null} />
            <Fact icon="calendar-outline" label={t('موعد البدء')} value={x.intake || (x.start_date ? dateShort(x.start_date) : null)} />
            <Fact icon="location-outline" label={t('الدولة')} value={[tv(x.city), countryLabel(x.country)].filter(Boolean).join(' · ')} />
            <Fact icon="people-outline" label={t('المقاعد المتاحة')} value={x.seats_available} />
          </Card>

          {sc?.about || desc ? <View><SectionTitle>{t('عن المنحة')}</SectionTitle><Card><RichText text={sc?.about || desc || ''} fold={700} /></Card></View> : null}
          {([[t('مميزات المنحة'), sc?.benefits || []], [t('مين يقدر يقدّم'), sc?.eligibility || []], [t('خطوات التقديم'), sc?.steps || []]] as [string, string[]][]).filter(([, v]) => v.length).map(([title, items]) => (
            <View key={title}>
              <SectionTitle>{title}</SectionTitle>
              <Card style={{ gap: 8 }}>{items.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 8 }}><Icon name="checkmark-circle" size={18} color={colors.success} /><T size={14} style={{ flex: 1 }}>{x.replace(/<[^>]+>/g, '')}</T></View>)}</Card>
            </View>
          ))}
          {sc?.faqs.length ? <View><SectionTitle>{t('الأسئلة الشائعة')}</SectionTitle><Card style={{ paddingVertical: 2 }}><FaqList items={sc.faqs} /></Card></View> : null}
          {req ? <View><SectionTitle>{t('الشروط')}</SectionTitle><Card><T size={14} selectable>{req}</T></Card></View> : null}
          {docs.length ? (
            <View>
              <SectionTitle>{t('المستندات المطلوبة')}</SectionTitle>
              <Card style={{ gap: 8 }}>{docs.map((d) => <View key={d} style={{ flexDirection: 'row', gap: 8 }}><Icon name="document-text-outline" size={18} color={colors.brand} /><T size={14} style={{ flex: 1 }}>{d}</T></View>)}</Card>
            </View>
          ) : null}
          {x.majors_covered?.filter((m) => noArabic(m)).length ? (
            <View>
              <SectionTitle>{t('البرامج المشمولة')}</SectionTitle>
              <Card style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{x.majors_covered.filter((m) => noArabic(m)).map((m) => <Badge key={m} label={m} fg={colors.text} bg={colors.bg} />)}</Card>
            </View>
          ) : null}
          {x.university_id ? <Button title={t('شوف برامج الجامعة')} icon="school-outline" variant="ghost" onPress={() => router.push(`/university/${x.university_id}`)} /> : null}
        </View>
      </ScrollView>
      {!staff ? (
        <View style={[s.bar, { paddingBottom: bottom }]}>
          <Button title={t('قدّم على المنحة')} icon="document-text" onPress={() => router.push({ pathname: '/apply', params: { scholarship: x.id, university: x.university_id || '', program: x.program_id || '' } })} style={{ flex: 1 }} />
          <Button title={t('استشارة')} icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(waLink(t('عايز أعرف تفاصيل {0}', title)))} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  pct: { position: 'absolute', bottom: 14, start: 16, alignItems: 'center', backgroundColor: colors.gold, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 },
  price: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, padding: 12 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bar: { position: 'absolute', start: 0, end: 0, bottom: 0, flexDirection: 'row', gap: 10, padding: 12, paddingBottom: 24, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
