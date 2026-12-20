import { Tabs } from 'expo-router';
import { Icon } from '@/components/ui';
import { useInboxRealtime, useUnreadTotal } from '@/lib/queries';
import { colors, fonts } from '@/lib/theme';

export default function TabsLayout() {
  useInboxRealtime();
  const { data: unread = 0 } = useUnreadTotal();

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
      <Tabs.Screen
        name="index"
        options={{
          title: 'المحادثات',
          tabBarLabel: 'الوارد',
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.whatsapp, fontFamily: fonts.bold, fontSize: 11 },
          tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'chatbubbles' : 'chatbubbles-outline'} color={color as string} size={24} />,
        }}
      />
      <Tabs.Screen
        name="leads"
        options={{ title: 'العملاء', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'people' : 'people-outline'} color={color as string} size={24} /> }}
      />
      <Tabs.Screen
        name="tasks"
        options={{ title: 'المهام', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'checkbox' : 'checkbox-outline'} color={color as string} size={24} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'حسابي', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'person-circle' : 'person-circle-outline'} color={color as string} size={25} /> }}
      />
    </Tabs>
  );
}
