import { Tabs } from 'expo-router';
import { Icon } from '@/components/ui';
import { colors, fonts } from '@/lib/theme';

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
      <Tabs.Screen name="home" options={{ title: 'StudyLim', tabBarLabel: 'الرئيسية', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'home' : 'home-outline'} color={color as string} size={23} /> }} />
      <Tabs.Screen name="catalog" options={{ title: 'البرامج والجامعات', tabBarLabel: 'البرامج', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'school' : 'school-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="articles" options={{ title: 'المقالات', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'newspaper' : 'newspaper-outline'} color={color as string} size={23} /> }} />
      <Tabs.Screen name="track" options={{ title: 'تتبع طلبك', tabBarLabel: 'تتبع', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'navigate-circle' : 'navigate-circle-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="me" options={{ title: 'حسابي', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'person-circle' : 'person-circle-outline'} color={color as string} size={25} /> }} />
    </Tabs>
  );
}
