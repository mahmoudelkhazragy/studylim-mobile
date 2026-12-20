import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold, useFonts } from '@expo-google-fonts/ibm-plex-sans-arabic';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/lib/auth';
import { colors, fonts } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } },
});

function Navigator() {
  const { ready, session, role } = useAuth();
  const [fontsLoaded] = useFonts({ IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold });

  useEffect(() => {
    if (ready && fontsLoaded) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready, fontsLoaded]);

  if (!ready || !fontsLoaded) return null;

  const signedIn = !!session;
  const isStaff = signedIn && role === 'staff';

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
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !isStaff}>
        <Stack.Screen name="not-staff" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={isStaff}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="chat/[id]" options={{ title: '' }} />
        <Stack.Screen name="lead/[id]" options={{ title: 'العميل' }} />
        <Stack.Screen name="lead/new" options={{ title: 'عميل جديد', presentation: 'modal' }} />
        <Stack.Screen name="conversation/[id]" options={{ title: 'تفاصيل المحادثة' }} />
        <Stack.Screen name="offer/[conversationId]" options={{ title: 'عرض برامج' }} />
        <Stack.Screen name="program/[id]" options={{ title: 'البرنامج' }} />
        <Stack.Screen name="university/[id]" options={{ title: 'الجامعة' }} />
        <Stack.Screen name="deal/[id]" options={{ title: 'الصفقة' }} />
        <Stack.Screen name="notifications" options={{ title: 'الإشعارات' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <StatusBar style="dark" />
            <Navigator />
          </AuthProvider>
        </QueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
