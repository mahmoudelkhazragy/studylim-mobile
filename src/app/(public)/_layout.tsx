import { Tabs } from 'expo-router';
import { View } from 'react-native';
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
      <Tabs.Screen name="home" options={{ title: 'StudyLim', headerShown: false, tabBarLabel: 'الرئيسية', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'home' : 'home-outline'} color={color as string} size={23} /> }} />
      <Tabs.Screen name="catalog" options={{ title: 'البرامج والجامعات', tabBarLabel: 'البرامج', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'school' : 'school-outline'} color={color as string} size={24} /> }} />
      <Tabs.Screen name="assistant" options={{ title: 'المساعد الذكي', tabBarLabel: 'المساعد', tabBarIcon: ({ focused }) => (
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', marginTop: -14, borderWidth: 3, borderColor: colors.card, opacity: focused ? 1 : 0.92 }}>
          <Icon name="sparkles" color="#fff" size={22} />
        </View>
      ) }} />
      <Tabs.Screen name="articles" options={{ title: 'المقالات', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'newspaper' : 'newspaper-outline'} color={color as string} size={23} /> }} />
      <Tabs.Screen name="track" options={{ title: 'تتبع طلبك', href: null }} />
      <Tabs.Screen name="me" options={{ title: 'حسابي', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'person-circle' : 'person-circle-outline'} color={color as string} size={25} /> }} />
    </Tabs>
  );
}
