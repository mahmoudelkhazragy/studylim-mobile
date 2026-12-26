import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UniLogo } from '@/components/Programs';
import { Cover, StatPill } from '@/components/Visual';
import { Badge, Icon, T, Tap, type IconName } from '@/components/ui';
import { money, useScholarships, useTaxonomy } from '@/lib/catalog';
import { countryLabel } from '@/lib/crm';
import { articleImage, useArticles, useCatalogCounts, useFeaturedUniversities, waLink } from '@/lib/public';
import { colors, radius } from '@/lib/theme';
import { chevron, isAr, loc, t, tv, schTitle, articleCategory } from '@/lib/i18n';

const FIELD_ICON: [RegExp, IconName][] = [
  [/أسنان|dent/i, 'happy-outline'], [/عمار|architect|تصميم|design|فنون|art|ديكور|interior/i, 'color-palette-outline'],
  [/كهرب|electric|إلكترون|electron/i, 'flash-outline'], [/مدني|civil|إنشاء|construct/i, 'construct-outline'], [/ميكانيك|mechan/i, 'cog-outline'],
  [/طب|تمريض|صحة|صيدل|علاج|medic|nurs|pharm|health/i, 'medkit-outline'], [/حاسوب|كمبيوتر|برمج|معلومات|ذكاء|comput|software|data/i, 'hardware-chip-outline'],
  [/إدار|أعمال|اقتصاد|محاسب|تسويق|مال|business|econ|manag|account|market|financ/i, 'briefcase-outline'], [/قانون|حقوق|law/i, 'scale-outline'],
  [/نفس|اجتماع|تربي|تعليم|psych|soci|educat/i, 'people-outline'], [/إعلام|صحاف|اتصال|media|journal|commun/i, 'megaphone-outline'],
  [/طيران|طيار|aviat|aero|pilot/i, 'airplane-outline'], [/هندس|engineer/i, 'build-outline'],
];
const iconFor = (name: string): IconName => FIELD_ICON.find(([r]) => r.test(name))?.[1] || 'school-outline';

function Header({ title, onAll }: { title: string; onAll?: () => void }) {
  return (
    <View style={s.head}>
      <T w="bold" size={18} style={{ flex: 1 }}>{title}</T>
      {onAll ? <Tap onPress={onAll} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><T size={13.5} w="semibold" color={colors.brand}>{t('عرض الكل')}</T><Icon name={chevron} size={15} color={colors.brand} /></Tap> : null}
    </View>
  );
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const unis = useFeaturedUniversities();
  const sch = useScholarships('');
  const arts = useArticles(6);
  const tax = useTaxonomy();
  const counts = useCatalogCounts().data;
  const fmt = (n?: number) => (n ? (n >= 1000 ? `+${Math.floor(n / 1000) * 1000}` : String(n)) : '—');
  const fields = (tax.data || []).filter((t) => t.kind === 'field' && t.name_ar).slice(0, 10);
  const heroImg = unis.data?.find((u) => u.cover_image_url)?.cover_image_url;
  const refresh = () => { unis.refetch(); sch.refetch(); arts.refetch(); };
  const openCatalog = (params?: Record<string, string>) => router.push({ pathname: '/catalog', params });

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 36 }} refreshControl={<RefreshControl refreshing={unis.isRefetching} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}>
      {/* Hero */}
      <Cover uri={heroImg} seed="hero" style={[s.hero, { paddingTop: insets.top + 18 }]}>
        <LinearGradient colors={['rgba(13,46,46,0.55)', 'rgba(13,46,46,0.92)']} style={StyleSheet.absoluteFill} />
        <View style={{ gap: 8 }}>
          <Badge label={t('وكيل معتمد للجامعات التركية منذ 2014')} fg="#fff" bg="rgba(255,255,255,0.18)" />
          <T w="bold" size={27} color="#fff" style={{ lineHeight: 40 }}>{t('مستقبلك الجامعي يبدأ هنا')}</T>
          <T size={14.5} color="rgba(255,255,255,0.9)">{t('ادرس في تركيا وشمال قبرص في جامعات معتمدة، ومستشار StudyLim معاك من اختيار التخصص لحد التسجيل.')}</T>
          <Tap onPress={() => router.push('/search')} style={s.search}>
            <Icon name="search" size={19} color={colors.brand} />
            <T size={14.5} color={colors.faint} style={{ flex: 1 }}>{t('دوّر على تخصص أو جامعة…')}</T>
            <View style={s.searchBtn}><Icon name="options-outline" size={18} color="#fff" /></View>
          </Tap>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            <StatPill value={fmt(counts?.programs)} label={t('برنامج')} />
            <StatPill value={fmt(counts?.universities)} label={t('جامعة')} />
            <StatPill value={fmt(counts?.scholarships)} label={t('منحة متاحة')} />
          </View>
        </View>
      </Cover>

      {/* Quick actions */}
      <View style={s.actions}>
        {([
          ['sparkles', t('المساعد الذكي'), () => router.push('/assistant'), colors.brand],
          ['logo-whatsapp', t('استشارة مجانية'), () => Linking.openURL(waLink(t('السلام عليكم، عايز استشارة عن الدراسة في الخارج'))), colors.whatsapp],
          ['document-text', t('قدّم الآن'), () => router.push('/apply'), colors.info],
          ['navigate-circle', t('تتبع طلبك'), () => router.push('/track'), colors.gold],
        ] as [IconName, string, () => void, string][]).map(([icon, label, onPress, tone]) => (
          <Tap key={label} onPress={onPress} style={s.action}>
            <View style={[s.actionIcon, { backgroundColor: `${tone}1F` }]}><Icon name={icon} size={24} color={tone} /></View>
            <T w="semibold" size={12.5} style={{ textAlign: 'center' }}>{label}</T>
          </Tap>
        ))}
      </View>

      {/* Fields */}
      {fields.length ? (
        <View style={s.section}>
          <Header title={t('تخصصات مطلوبة')} onAll={() => openCatalog()} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
            {fields.map((f) => (
              <Tap key={f.id} onPress={() => openCatalog({ topicKind: f.kind, topicId: f.id, topicLabel: f.label })} style={s.field}>
                <View style={s.fieldIcon}><Icon name={iconFor(`${f.name_ar || ''} ${f.name_en || ''}`)} size={24} color={colors.brand} /></View>
                <T w="semibold" size={13} numberOfLines={2} style={{ textAlign: 'center' }}>{f.label}</T>
                <T size={11.5} color={colors.muted}>{f.programs}{' '}{t('برنامج')}</T>
              </Tap>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Universities */}
      <View style={s.section}>
        <Header title={t('جامعات مميزة')} onAll={() => openCatalog({ seg: 'universities' })} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
          {(unis.data || []).map((u) => (
            <Tap key={u.id} onPress={() => router.push(`/university/${u.id}`)} style={s.uni}>
              <Cover uri={u.cover_image_url} seed={u.id} style={s.uniCover} overlay>
                {u.discount_percentage ? <Badge label={t('خصم {0}%', u.discount_percentage)} fg="#fff" bg={colors.gold} style={{ position: 'absolute', top: 10, start: 10 }} /> : null}
              </Cover>
              <View style={s.uniLogo}><UniLogo url={u.logo_url} size={48} /></View>
              <View style={{ padding: 12, paddingTop: 28, gap: 2 }}>
                <T w="bold" size={15} numberOfLines={1}>{loc(u, 'name')}</T>
                <T size={12.5} color={colors.muted} numberOfLines={1}>{[tv(u.city), countryLabel(u.country) || u.country].filter(Boolean).join(' · ')}</T>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                  {u.min_price ? <T size={13} w="bold" color={colors.brand}>{t('من')}{' '}{money(u.min_price)}</T> : <View />}
                  {u.majors_count ? <T size={12} color={colors.muted}>{u.majors_count}{' '}{t('برنامج')}</T> : null}
                </View>
              </View>
            </Tap>
          ))}
        </ScrollView>
      </View>

      {/* AI promo */}
      <Tap onPress={() => router.push('/assistant')} style={s.promo}>
        <LinearGradient colors={[colors.brand, '#2F7F7B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius.xl }]} />
        <View style={s.promoIcon}><Icon name="sparkles" size={26} color={colors.brand} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T w="bold" size={16} color="#fff">{t('محتار تختار إيه؟')}</T>
          <T size={13} color="rgba(255,255,255,0.88)">{t('اسأل المساعد الذكي عن التكاليف والتخصصات والقبول — بيرد في ثواني.')}</T>
        </View>
        <Icon name={chevron} size={20} color="#fff" />
      </Tap>

      {/* Scholarships */}
      {sch.data?.length ? (
        <View style={s.section}>
          <Header title={t('منح متاحة الآن')} onAll={() => openCatalog({ seg: 'scholarships' })} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
            {sch.data.slice(0, 8).map((x) => (
              <Tap key={x.id} onPress={() => router.push(`/scholarship/${x.id}`)} style={s.sch}>
                <Cover uri={x.card_image_url || x.universities?.cover_image_url} seed={x.id} icon="ribbon" style={s.schCover} overlay>
                  <View style={s.schPct}><T w="bold" size={20} color="#fff" style={{ lineHeight: 24 }}>{x.discount_percentage}%</T><T size={11} color="#fff">{t('خصم')}</T></View>
                </Cover>
                <View style={{ padding: 12, gap: 2 }}>
                  <T w="semibold" size={14} numberOfLines={2}>{schTitle(x)}</T>
                  <T size={12} color={colors.muted} numberOfLines={1}>{[loc(x.universities, 'name'), tv(x.degree)].filter(Boolean).join(' · ')}</T>
                  {x.discounted_price ? <T size={13} w="bold" color={colors.brand}>{t('{0} لكل سنوات الدراسة', money(x.discounted_price, x.currency))}</T> : null}
                </View>
              </Tap>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Articles */}
      {arts.data?.length ? (
        <View style={[s.section, { paddingHorizontal: 16 }]}>
          <View style={[s.head, { paddingHorizontal: 0 }]}><T w="bold" size={18} style={{ flex: 1 }}>{t('دليلك للدراسة بالخارج')}</T><Tap onPress={() => router.push('/articles')} hitSlop={8}><T size={13.5} w="semibold" color={colors.brand}>{t('كل المقالات')}</T></Tap></View>
          {arts.data[0] ? (
            <Tap onPress={() => router.push(`/article/${arts.data[0].slug}`)} style={s.artBig}>
              <Cover uri={articleImage(arts.data[0])} seed={arts.data[0].id} icon="newspaper" label={articleCategory(arts.data[0].category)} style={{ height: 170 }} />
              <View style={{ padding: 14, gap: 4 }}>
                <T w="bold" size={16}>{loc(arts.data[0], 'title')}</T>
                {loc(arts.data[0], 'excerpt') ? <T size={13} color={colors.muted} numberOfLines={2}>{loc(arts.data[0], 'excerpt')}</T> : null}
              </View>
            </Tap>
          ) : null}
          {arts.data.slice(1, 4).map((a) => (
            <Tap key={a.id} onPress={() => router.push(`/article/${a.slug}`)} style={s.art}>
              <Cover uri={articleImage(a)} seed={a.id} icon="newspaper" style={s.artImg} />
              <View style={{ flex: 1, gap: 2 }}>
                <T w="semibold" size={14} numberOfLines={2}>{loc(a, 'title')}</T>
                {a.reading_time_minutes ? <T size={12} color={colors.muted}>{a.reading_time_minutes}{' '}{t('دقائق قراءة')}</T> : null}
              </View>
            </Tap>
          ))}
        </View>
      ) : null}

      {/* Trust + contact */}
      <View style={[s.trust, { marginBottom: insets.bottom ? 0 : 8 }]}>
        <Icon name="shield-checkmark" size={28} color={colors.brand} />
        <T w="bold" size={16} style={{ textAlign: 'center' }}>{t('وكيل معتمد لجامعات بيروني، أطلس، بيكنت، إسطنبول آيدن وجيليشيم')}</T>
        <T size={13} color={colors.muted} style={{ textAlign: 'center' }}>{t('خدمتنا للطالب مجانية: الاختيار، التقديم، القبول، والتسجيل.')}</T>
        <Tap onPress={() => Linking.openURL(waLink(t('السلام عليكم، عايز أبدأ التقديم')))} style={s.cta}><Icon name="logo-whatsapp" size={20} color="#fff" /><T w="semibold" color="#fff">{t('ابدأ مع مستشار الآن')}</T></Tap>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { padding: 20, paddingBottom: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, minHeight: 330, justifyContent: 'flex-end' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.lg, height: 52, paddingStart: 14, paddingEnd: 6, marginTop: 6 },
  searchBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: -2, paddingTop: 16 },
  action: { flex: 1, alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 12, paddingHorizontal: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  actionIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 22, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  field: { width: 112, alignItems: 'center', gap: 4, backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 12, paddingHorizontal: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  fieldIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  uni: { width: 250, backgroundColor: colors.card, borderRadius: radius.xl, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  uniCover: { height: 120 },
  uniLogo: { position: 'absolute', top: 96, end: 12, backgroundColor: colors.card, borderRadius: 14, padding: 2 },
  promo: { marginHorizontal: 16, marginTop: 22, borderRadius: radius.xl, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, overflow: 'hidden' },
  promoIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  sch: { width: 220, backgroundColor: colors.card, borderRadius: radius.xl, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  schCover: { height: 110 },
  schPct: { position: 'absolute', bottom: 10, start: 12, alignItems: 'center', backgroundColor: colors.gold, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  artBig: { backgroundColor: colors.card, borderRadius: radius.xl, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  art: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  artImg: { width: 96, height: 72, borderRadius: radius.md },
  trust: { margin: 16, marginTop: 26, alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.xl, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.whatsapp, borderRadius: radius.pill, paddingHorizontal: 20, height: 48, marginTop: 6 },
});
