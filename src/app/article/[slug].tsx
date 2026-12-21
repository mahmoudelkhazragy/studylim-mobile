import { Cover } from '@/components/Visual';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, Share, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Empty, Icon, Loading, Tap } from '@/components/ui';
import { articleHtml, firstImage, SITE, useArticle } from '@/lib/public';
import { colors } from '@/lib/theme';
import { lang, loc, t, articleCategory } from '@/lib/i18n';

export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useArticle(slug);
  const a = q.data;
  if (q.isLoading) return <Loading />;
  if (!a) return <Empty icon="newspaper-outline" title={t('المقال غير متاح')} />;
  const url = `${SITE}/${lang}/blog/${a.slug}`;
  const faqs = (a.faqs || []).map((f) => ({ q: f.question || f.q, a: f.answer || f.a })).filter((f) => f.q && f.a);
  const body = `${loc(a, 'content')}${faqs.length ? `<h2>${t('أسئلة شائعة')}</h2>${faqs.map((f) => `<h3>${f.q}</h3><p>${f.a}</p>`).join('')}` : ''}`;
  return (
    <View style={{ flex: 1, backgroundColor: colors.card }}>
      <Stack.Screen options={{ title: '', headerRight: () => <Tap onPress={() => Share.share({ message: `${loc(a, 'title')}\n${url}` })} hitSlop={8}><Icon name="share-outline" size={22} color={colors.brand} /></Tap> }} />
      <Cover uri={a.cover_image_url || firstImage(a.content)} seed={a.id} icon="newspaper" label={articleCategory(a.category)} style={{ width: '100%', height: 200 }} />
      <WebView
        originWhitelist={['*']}
        source={{ html: articleHtml(loc(a, 'title'), body, colors.isDark), baseUrl: SITE }}
        onShouldStartLoadWithRequest={(req: { url: string; navigationType?: string }) => {
          if (req.url === `${SITE}/` || req.url.startsWith('about:') || req.url.startsWith('data:')) return true;
          if (req.url.startsWith(SITE)) router.push({ pathname: '/webview', params: { url: req.url } });
          else Linking.openURL(req.url).catch(() => undefined);
          return false;
        }}
        style={{ flex: 1, backgroundColor: colors.card }}
      />
    </View>
  );
}
