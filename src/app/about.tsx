import { router, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, SectionTitle, T, type IconName } from '@/components/ui';
import { useCatalogCounts } from '@/lib/public';
import { t } from '@/lib/i18n';
import { colors, radius } from '@/lib/theme';

const PARTNERS = ['Biruni University', 'Atlas University', 'Beykent University', 'Istanbul Aydın University', 'Istanbul Gelişim University'];

export default function About() {
  const c = useCatalogCounts().data;
  const steps: [IconName, string, string][] = [
    ['chatbubbles-outline', t('استشارة مجانية'), t('بنفهم معدلك وميزانيتك والتخصص اللي نفسك فيه.')],
    ['school-outline', t('اختيار الجامعة'), t('بنرشحلك برامج مناسبة ونقارن الأسعار والمنح.')],
    ['document-text-outline', t('التقديم والقبول'), t('بنجهز ملفك ونقدّم ونتابع لحد القبول.')],
    ['airplane-outline', t('التسجيل والوصول'), t('بنساعدك في الدفع والتسجيل والسكن لحد ما تبدأ الدراسة.')],
  ];
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <Stack.Screen options={{ title: t('من نحن') }} />
      <View style={s.hero}>
        <LinearGradient colors={[colors.brand, '#2F7F7B']} style={StyleSheet.absoluteFill} />
        <T w="bold" size={24} color="#fff">StudyLim</T>
        <T size={15} color="rgba(255,255,255,0.92)" style={{ lineHeight: 25 }}>{t('منصة عربية بتساعد الطلاب يدرسوا في تركيا وشمال قبرص وماليزيا، من 2014. بنوصلك بجامعات معتمدة وبنمشي معاك خطوة بخطوة لحد التسجيل.')}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {[[c?.universities, t('جامعة')], [c?.programs, t('برنامج')], ['2014', t('بدأنا سنة')]].map(([v, l]) => (
            <View key={String(l)} style={s.stat}><T w="bold" size={18} color="#fff">{v ? String(v) : '—'}</T><T size={11.5} color="rgba(255,255,255,0.85)">{l}</T></View>
          ))}
        </View>
      </View>
      <View style={{ padding: 16, gap: 16 }}>
        <View>
          <SectionTitle>{t('إزاي بنساعدك')}</SectionTitle>
          <Card style={{ gap: 14 }}>
            {steps.map(([icon, title, hint], i) => (
              <View key={title} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={s.num}><Icon name={icon} size={20} color={colors.brand} /></View>
                <View style={{ flex: 1 }}><T w="semibold">{i + 1}. {title}</T><T size={13.5} color={colors.muted}>{hint}</T></View>
              </View>
            ))}
          </Card>
        </View>
        <View>
          <SectionTitle>{t('وكيل معتمد لـ')}</SectionTitle>
          <Card style={{ gap: 8 }}>
            {PARTNERS.map((p) => <View key={p} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Icon name="shield-checkmark" size={18} color={colors.success} /><T size={14.5}>{p}</T></View>)}
          </Card>
        </View>
        <Card style={{ gap: 6 }}>
          <T w="semibold">{t('الشركة')}</T>
          <T size={13.5} color={colors.muted}>İNGAZ DANIŞMANLIK İÇ VE DIŞ TİCARET LİMİTED ŞİRKETİ</T>
          <T size={13.5} color={colors.muted}>Ikitelli OSB, Atatürk Bulvarı No:50 Kat:1 Ofis:7, Başakşehir / İstanbul</T>
        </Card>
        <T size={13} color={colors.muted} style={{ textAlign: 'center' }}>{t('خدمتنا للطالب مجانية: الاختيار، التقديم، القبول، والتسجيل.')}</T>
        <Button title={t('تواصل معنا')} icon="call-outline" onPress={() => router.push('/contact')} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { padding: 20, gap: 8, overflow: 'hidden', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radius.md, paddingVertical: 8 },
  num: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
});
