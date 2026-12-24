import { Tabs } from 'expo-router';
import { Icon } from '@/components/ui';
import { colors, fonts } from '@/lib/theme';
import { t } from '@/lib/i18n';

/** The agency's own app: home, students, programs, account. */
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
      <Tabs.Screen name="index" options={{ title: t('الرئيسية'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'home' : 'home-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="students" options={{ title: t('طلابي'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'people' : 'people-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="programs" options={{ title: t('البرامج'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'school' : 'school-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="account" options={{ title: t('حسابي'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'person-circle' : 'person-circle-outline'} color={color as string} size={24} /> }} />
    </Tabs>
  );
}
