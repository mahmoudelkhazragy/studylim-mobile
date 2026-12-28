import { ui } from '@/lib/uiText';
import { router, Tabs } from 'expo-router';
import { View } from 'react-native';
import { Icon, T, Tap } from '@/components/ui';
import { useUnreadNotifications } from '@/lib/crmQueries';
import { useInboxRealtime, useMyTasks, useUnreadTotal } from '@/lib/queries';
import { syncTaskReminders } from '@/lib/push';
import { useEffect } from 'react';
import { colors, fonts } from '@/lib/theme';

export default function TabsLayout() {
  useInboxRealtime();
  const { data: unread = 0 } = useUnreadTotal();
  const { data: notif = 0 } = useUnreadNotifications();
  const { data: myTasks } = useMyTasks();
  useEffect(() => { if (myTasks) syncTaskReminders(myTasks).catch(() => undefined); }, [myTasks]);
  const bell = () => (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    <Tap onPress={() => router.push('/staff-search')} hitSlop={10} style={{ marginStart: 16 }}>
      <Icon name="search-outline" size={23} color={colors.brand} />
    </Tap>
    <Tap onPress={() => router.push('/notifications')} hitSlop={10} style={{ marginHorizontal: 16 }}>
      <Icon name="notifications-outline" size={24} color={colors.brand} />
      {notif > 0 ? (
        <View style={{ position: 'absolute', top: -4, end: -6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
          <T w="bold" size={10} color="#fff" style={{ lineHeight: 14 }}>{notif > 99 ? '99+' : notif}</T>
        </View>
      ) : null}
    </Tap>
    </View>
  );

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
        headerRight: bell,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: ui('المحادثات'),
          tabBarLabel: ui('الوارد'),
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.whatsapp, fontFamily: fonts.bold, fontSize: 11 },
          tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'chatbubbles' : 'chatbubbles-outline'} color={color as string} size={24} />,
        }}
      />
      <Tabs.Screen
        name="leads"
        options={{ title: ui('العملاء والصفقات'), tabBarLabel: ui('العملاء'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'people' : 'people-outline'} color={color as string} size={24} /> }}
      />
      <Tabs.Screen
        name="programs"
        options={{ title: ui('البرامج والجامعات'), tabBarLabel: ui('البرامج'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'school' : 'school-outline'} color={color as string} size={24} /> }}
      />
      <Tabs.Screen
        name="tasks"
        options={{ title: ui('المهام'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'checkbox' : 'checkbox-outline'} color={color as string} size={24} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: ui('المزيد'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'grid' : 'grid-outline'} color={color as string} size={23} /> }}
      />
    </Tabs>
  );
}
