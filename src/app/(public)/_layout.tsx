import { router, Tabs } from 'expo-router';
import { View } from 'react-native';
import { Icon, T, Tap } from '@/components/ui';
import { useSaved } from '@/lib/saved';
import { colors, fonts } from '@/lib/theme';
import { t } from '@/lib/i18n';

function HeaderIcons() {
  const saved = useSaved();
  return (
    <View style={{ flexDirection: 'row', gap: 18, paddingHorizontal: 16, alignItems: 'center' }}>
      {saved.compare.length ? (
        <Tap onPress={() => router.push('/compare')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Icon name="git-compare-outline" size={22} color={colors.brand} /><T w="bold" size={12} color={colors.brand}>{saved.compare.length}</T>
        </Tap>
      ) : null}
      <Tap onPress={() => router.push('/saved')} hitSlop={8}><Icon name="heart-outline" size={22} color={colors.brand} /></Tap>
      <Tap onPress={() => router.push('/search')} hitSlop={8}><Icon name="search" size={22} color={colors.brand} /></Tap>
    </View>
  );
}

export const unstable_settings = { initialRouteName: 'home' };

export default function PublicTabs() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11.5 },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: 20, color: colors.text },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.card },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'StudyLim', headerShown: false, tabBarLabel: t('الرئيسية'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'home' : 'home-outline'} color={color as string} size={23} /> }} />
      <Tabs.Screen name="catalog" options={{ title: t('البرامج والجامعات'), headerRight: () => <HeaderIcons />, tabBarLabel: t('البرامج'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'school' : 'school-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="assistant" options={{ title: t('المساعد الذكي'), tabBarLabel: t('المساعد'), tabBarIcon: ({ focused }) => (
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', marginTop: -14, borderWidth: 3, borderColor: colors.card, opacity: focused ? 1 : 0.92 }}>
          <Icon name="sparkles" color="#fff" size={22} />
        </View>
      ) }} />
      <Tabs.Screen name="articles" options={{ title: t('المقالات'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'newspaper' : 'newspaper-outline'} color={color as string} size={23} /> }} />
      <Tabs.Screen name="track" options={{ title: t('تتبع طلبك'), href: null }} />
      <Tabs.Screen name="me" options={{ title: t('حسابي'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'person-circle' : 'person-circle-outline'} color={color as string} size={25} /> }} />
    </Tabs>
  );
}
