import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Empty, Loading, T, Tap } from '@/components/ui';
import { dateShort } from '@/lib/format';
import { articleImage, useArticles } from '@/lib/public';
import { Cover } from '@/components/Visual';
import { colors, radius } from '@/lib/theme';
import { loc, t, articleCategory } from '@/lib/i18n';

export default function Articles() {
  const q = useArticles(100);
  if (q.isLoading) return <Loading />;
  return (
    <FlashList
      data={q.data || []}
      keyExtractor={(a) => a.id}
      contentContainerStyle={{ padding: 12 }}
      renderItem={({ item: a }) => (
        <Tap onPress={() => router.push(`/article/${a.slug}`)} style={s.card}>
          <Cover uri={articleImage(a)} seed={a.id} icon="newspaper" label={articleCategory(a.category)} style={s.img} />
          <View style={{ padding: 14, gap: 4 }}>
            {articleCategory(a.category) ? <T size={12} w="semibold" color={colors.brand}>{articleCategory(a.category)}</T> : null}
            <T w="bold" size={16}>{loc(a, 'title')}</T>
            {loc(a, 'excerpt') ? <T size={13.5} color={colors.muted} numberOfLines={3}>{loc(a, 'excerpt')}</T> : null}
            <T size={12} color={colors.faint}>{[a.author_name, dateShort(a.published_at), a.reading_time_minutes ? t('{0} دقائق', a.reading_time_minutes) : null].filter(Boolean).join(' · ')}</T>
          </View>
        </Tap>
      )}
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} colors={[colors.brand]} />}
      ListEmptyComponent={<Empty icon="newspaper-outline" title={q.isError ? t('تعذر تحميل المقالات') : t('لا توجد مقالات')} />}
    />
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  img: { width: '100%', height: 170 },
});
