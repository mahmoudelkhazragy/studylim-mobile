import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { UniLogo } from '@/components/Programs';
import { Badge, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { money, useScholarships } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { applyUrl, useArticles, useFeaturedUniversities, waLink } from '@/lib/public';
import { colors, radius } from '@/lib/theme';

function Action({ icon, title, hint, onPress, tone }: { icon: IconName; title: string; hint: string; onPress: () => void; tone?: string }) {
  return (
    <Tap onPress={onPress} style={s.action}>
      <View style={[s.actionIcon, { backgroundColor: tone ? `${tone}1A` : colors.brandSoft }]}><Icon name={icon} size={22} color={tone || colors.brand} /></View>
      <T w="semibold" size={14.5}>{title}</T>
      <T size={12} color={colors.muted} numberOfLines={2}>{hint}</T>
    </Tap>
  );
}

export default function Home() {
  const unis = useFeaturedUniversities();
  const sch = useScholarships('');
  const arts = useArticles(4);
  const refresh = () => { unis.refetch(); sch.refetch(); arts.refetch(); };
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={unis.isRefetching} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}>
      <View style={s.hero}>
        <T w="bold" size={24} color="#fff" style={{ lineHeight: 36 }}>ادرس في تركيا وشمال قبرص</T>
        <T size={14.5} color="rgba(255,255,255,0.85)">أكثر من 8000 برنامج في جامعات معتمدة، ومستشار StudyLim معاك من الاختيار لحد التسجيل.</T>
        <Tap onPress={() => router.push('/catalog')} style={s.search}>
          <Icon name="search" size={19} color={colors.faint} />
          <T size={14.5} color={colors.faint} style={{ flex: 1 }}>دوّر على تخصص أو جامعة…</T>
        </Tap>
      </View>

      <View style={s.grid}>
        <Action icon="logo-whatsapp" tone={colors.whatsapp} title="استشارة مجانية" hint="كلّم مستشار على واتساب" onPress={() => Linking.openURL(waLink('السلام عليكم، عايز استشارة عن الدراسة في الخارج'))} />
        <Action icon="document-text-outline" title="قدّم الآن" hint="طلب التقديم في دقايق" onPress={() => router.push({ pathname: '/webview', params: { url: applyUrl(), title: 'التقديم' } })} />
        <Action icon="ribbon-outline" tone={colors.gold} title="المنح" hint="منح وخصومات متاحة الآن" onPress={() => router.push('/catalog')} />
        <Action icon="navigate-circle-outline" tone={colors.info} title="تتبع طلبك" hint="بكود التتبع" onPress={() => router.push('/track')} />
      </View>

      <View style={s.section}>
        <View style={s.sectionHead}><SectionTitle style={{ flex: 1 }}>جامعات مميزة</SectionTitle><Tap onPress={() => router.push('/catalog')} hitSlop={8}><T size={13} w="semibold" color={colors.brand}>الكل</T></Tap></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
          {(unis.data || []).map((u) => (
            <Tap key={u.id} onPress={() => router.push(`/university/${u.id}`)} style={s.uni}>
              <UniLogo url={u.logo_url} size={56} />
              <T w="semibold" size={13.5} numberOfLines={2} style={{ textAlign: 'center' }}>{u.name}</T>
              <T size={11.5} color={colors.muted} numberOfLines={1}>{[u.city, countryLabel(u.country) || u.country].filter(Boolean).join(' · ')}</T>
              {u.min_price ? <T size={12} w="bold" color={colors.brand}>من {money(u.min_price)}</T> : null}
            </Tap>
          ))}
        </ScrollView>
      </View>

      {sch.data?.length ? (
        <View style={[s.section, { paddingHorizontal: 16 }]}>
          <SectionTitle>منح متاحة الآن</SectionTitle>
          {sch.data.slice(0, 4).map((x) => (
            <View key={x.id} style={s.sch}>
              <Badge label={`${x.discount_percentage}%`} fg="#fff" bg={colors.gold} />
              <View style={{ flex: 1 }}>
                <T w="semibold" size={14} numberOfLines={2}>{x.title}</T>
                <T size={12} color={colors.muted} numberOfLines={1}>{[x.universities?.name, x.degree].filter(Boolean).join(' · ')}</T>
              </View>
              <Tap onPress={() => Linking.openURL(waLink(`عايز أعرف تفاصيل ${x.title}`))} hitSlop={6}><Icon name="logo-whatsapp" size={22} color={colors.whatsapp} /></Tap>
            </View>
          ))}
        </View>
      ) : null}

      {arts.data?.length ? (
        <View style={[s.section, { paddingHorizontal: 16 }]}>
          <View style={s.sectionHead}><SectionTitle style={{ flex: 1 }}>أحدث المقالات</SectionTitle><Tap onPress={() => router.push('/articles')} hitSlop={8}><T size={13} w="semibold" color={colors.brand}>الكل</T></Tap></View>
          {arts.data.map((a) => (
            <Tap key={a.id} onPress={() => router.push(`/article/${a.slug}`)} style={s.art}>
              {a.cover_image_url ? <Image source={a.cover_image_url} style={s.artImg} contentFit="cover" /> : <View style={[s.artImg, { backgroundColor: colors.brandSoft }]} />}
              <View style={{ flex: 1, gap: 2 }}>
                <T w="semibold" size={14} numberOfLines={2}>{a.title}</T>
                {a.reading_time_minutes ? <T size={12} color={colors.muted}>{a.reading_time_minutes} دقائق قراءة</T> : null}
              </View>
            </Tap>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.brand, padding: 20, paddingTop: 16, gap: 8, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, height: 48, paddingHorizontal: 14, marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 16 },
  action: { width: '48%', flexGrow: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  actionIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  section: { marginTop: 8, gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  uni: { width: 150, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, alignItems: 'center', gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  sch: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  art: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  artImg: { width: 84, height: 64, borderRadius: radius.md },
});
