import { router, Tabs } from 'expo-router';
import { View } from 'react-native';
import { Icon, T, Tap } from '@/components/ui';
import { useUnreadNotifications } from '@/lib/crmQueries';
import { colors, fonts } from '@/lib/theme';
import { t } from '@/lib/i18n';

function Bell() {
  const n = useUnreadNotifications().data || 0;
  return (
    <Tap onPress={() => router.push('/agent-news')} hitSlop={10} style={{ marginHorizontal: 16 }} accessibilityLabel={t('الإشعارات')}>
      <Icon name="notifications-outline" size={24} color={colors.text} />
      {n ? <View style={{ position: 'absolute', top: -5, end: -7, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' }}><T w="bold" size={10.5} color="#fff" style={{ lineHeight: 14 }}>{n > 99 ? '99+' : n}</T></View> : null}
    </Tap>
  );
}

/** The agency's own app: home, students, programs, sharing tools, account. */
export default function AgentTabs() {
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
      <Tabs.Screen name="index" options={{ title: t('الرئيسية'), headerRight: () => <Bell />, tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'home' : 'home-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="students" options={{ title: t('طلابي'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'people' : 'people-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="programs" options={{ title: t('البرامج'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'school' : 'school-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="tools" options={{ title: t('أدواتي'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'megaphone' : 'megaphone-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="account" options={{ title: t('حسابي'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'person-circle' : 'person-circle-outline'} color={color as string} size={24} /> }} />
    </Tabs>
  );
}
