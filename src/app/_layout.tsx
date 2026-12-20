import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold, useFonts } from '@expo-google-fonts/ibm-plex-sans-arabic';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { onlineManager, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as Notifications from 'expo-notifications';
import { Platform, View } from 'react-native';
import { AppLockProvider } from '@/components/AppLock';
import { Icon, T } from '@/components/ui';
import { registerPush, routeFromData } from '@/lib/push';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/lib/auth';
import { colors, fonts } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = new QueryClient({
  // gcTime must outlive the persisted cache so screens open instantly (and offline) with the last data.
  defaultOptions: { queries: { staleTime: 30_000, gcTime: 24 * 3600_000, retry: 1, refetchOnWindowFocus: true, networkMode: 'offlineFirst' } },
});
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'studylim.cache.v1', throttleTime: 2000 });
// Only lists the staff browse a lot; never mutations.
const PERSIST = new Set(['conversations', 'messages', 'conversation', 'leads', 'lead', 'lead-counts', 'tasks', 'deals', 'staff', 'canned', 'catalog-countries', 'universities', 'notifications', 'unread-total', 'articles', 'featured-unis', 'catalog-taxonomy', 'scholarships', 'catalog-counts']);

onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((st) => setOnline(st.isConnected !== false)));

const useLastResponse: () => Notifications.NotificationResponse | null | undefined = Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

function OfflineBanner() {
  const [online, setOnline] = useState(true);
  useEffect(() => onlineManager.subscribe((v) => setOnline(v)), []);
  if (online) return null;
  return (
    <View style={{ position: 'absolute', bottom: 90, alignSelf: 'center', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#24303A', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}>
      <Icon name="cloud-offline-outline" size={16} color="#fff" />
      <T size={13} color="#fff">بدون إنترنت — بتشوف آخر بيانات محفوظة</T>
    </View>
  );
}

function Navigator() {
  const { ready, session, role, userId } = useAuth();
  const lastResponse = useLastResponse();
  const hadSession = useRef(false);
  const [fontsLoaded] = useFonts({ IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold });

  useEffect(() => {
    if (ready && fontsLoaded) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready, fontsLoaded]);

  useEffect(() => {
    if (ready && session && role === 'staff' && userId) registerPush(userId).catch(() => undefined);
  }, [ready, session, role, userId]);

  useEffect(() => {
    // Never keep one person's cached students on the device after sign-out.
    if (!ready) return;
    const was = hadSession.current;
    hadSession.current = !!session;
    if (was && !session) { queryClient.clear(); Promise.resolve(persister.removeClient()).catch(() => undefined); }
  }, [ready, session]);

  useEffect(() => {
    if (lastResponse && role === 'staff') routeFromData(lastResponse.notification.request.content.data as Record<string, unknown>);
  }, [lastResponse, role]);

  if (!ready || !fontsLoaded) return null;

  const signedIn = !!session;
  const isStaff = signedIn && role === 'staff';
  const isAgent = signedIn && role === 'agent';

  return (
    <Stack
      screenOptions={{
        headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 17, color: colors.text },
        headerTintColor: colors.brand,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.card },
        contentStyle: { backgroundColor: colors.bg },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Protected guard={isStaff}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="chat/[id]" options={{ title: '' }} />
        <Stack.Screen name="lead/[id]" options={{ title: 'العميل' }} />
        <Stack.Screen name="lead/new" options={{ title: 'عميل جديد', presentation: 'modal' }} />
        <Stack.Screen name="conversation/[id]" options={{ title: 'تفاصيل المحادثة' }} />
        <Stack.Screen name="offer/[conversationId]" options={{ title: 'عرض برامج' }} />
        <Stack.Screen name="deal/[id]" options={{ title: 'الصفقة' }} />
        <Stack.Screen name="notifications" options={{ title: 'الإشعارات' }} />
        <Stack.Screen name="convert/[leadId]" options={{ title: 'تحويل لطلب' }} />
        <Stack.Screen name="stats" options={{ title: 'أدائي' }} />
        <Stack.Screen name="team" options={{ title: 'متابعة الفريق' }} />
      </Stack.Protected>
      <Stack.Protected guard={isAgent}>
        <Stack.Screen name="agent" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!isStaff && !isAgent}>
        <Stack.Screen name="(public)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false, presentation: 'modal' }} />
      </Stack.Protected>
      {/* Shared by everyone */}
      <Stack.Screen name="program/[id]" options={{ title: 'البرنامج' }} />
      <Stack.Screen name="university/[id]" options={{ title: 'الجامعة' }} />
      <Stack.Screen name="article/[slug]" options={{ title: '' }} />
      <Stack.Screen name="webview" options={{ title: 'StudyLim' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{ persister, maxAge: 24 * 3600_000, buster: 'v1', dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && PERSIST.has(String(q.queryKey[0])) } }}
        >
          <AuthProvider>
            <AppLockProvider>
              <StatusBar style={colors.isDark ? 'light' : 'dark'} />
              <Navigator />
              <OfflineBanner />
            </AppLockProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
