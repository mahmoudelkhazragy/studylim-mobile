import { agencyApplication } from '@/lib/agencyApplication';
import { ui } from '@/lib/uiText';
import '@/lib/i18n';
import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold, useFonts } from '@expo-google-fonts/ibm-plex-sans-arabic';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { onlineManager, QueryClient, useMutationState } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as Notifications from 'expo-notifications';
import { Platform, View } from 'react-native';
import { AppLockProvider } from '@/components/AppLock';
import { Icon, T, Tap } from '@/components/ui';
import { reportError } from '@/lib/errors';
import { agencyPlace } from '@/lib/agencyPlace';
import { registerPush, routeFromData } from '@/lib/push';
import { saveActivity } from '@/lib/crmQueries';
import { saveLeadStatus, saveTaskDone, sendText, type SendTextVars } from '@/lib/queries';
import { router, Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { track } from '@/lib/analytics';
import { recordOpenTime } from '@/lib/openTime';
import { useBottomSpace } from '@/lib/useBottomSpace';
import { useAutoUpdate } from '@/lib/autoUpdate';
import { applySavedUpdateChannel, currentUpdateInfo } from '@/lib/updateChannel';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/lib/auth';
import { colors, fonts } from '@/lib/theme';
import { hasChosenLanguage, lang, phoneLanguageKnown, t } from '@/lib/i18n';
import { ShareIntentProvider } from 'expo-share-intent';
import { AppState } from 'react-native';
import { refreshWidgets } from '@/lib/widgets';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
applySavedUpdateChannel();

const queryClient = new QueryClient({
  // gcTime must outlive the persisted cache so screens open instantly (and offline) with the last data.
  defaultOptions: { queries: { staleTime: 30_000, gcTime: 24 * 3600_000, retry: 1, refetchOnWindowFocus: true, networkMode: 'offlineFirst' } },
});
// Messages written offline survive an app restart and go out when the connection returns.
queryClient.setMutationDefaults(['send-text'], { mutationFn: (v: SendTextVars) => sendText(v), retry: 1 });
queryClient.setMutationDefaults(['add-activity'], { mutationFn: (v: Parameters<typeof saveActivity>[0]) => saveActivity(v) });
queryClient.setMutationDefaults(['lead-status'], { mutationFn: (v: Parameters<typeof saveLeadStatus>[0]) => saveLeadStatus(v) });
queryClient.setMutationDefaults(['task-done'], { mutationFn: (v: Parameters<typeof saveTaskDone>[0]) => saveTaskDone(v) });
const KEEP_OFFLINE = new Set(['send-text', 'add-activity', 'lead-status', 'task-done']);
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'studylim.cache.v1', throttleTime: 2000 });
// Only lists the staff browse a lot; never mutations.
const PERSIST = new Set(['conversations', 'messages', 'conversation', 'leads', 'lead', 'lead-counts', 'lead-activities', 'lead-tasks', 'waiting-chats', 'tasks', 'deals', 'staff', 'canned', 'catalog-countries', 'universities', 'notifications', 'unread-total', 'articles', 'featured-unis', 'catalog-taxonomy', 'scholarships', 'catalog-counts']);

onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((st) => setOnline(st.isConnected !== false)));

const useLastResponse: () => Notifications.NotificationResponse | null | undefined = Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

function OfflineBanner() {
  const [online, setOnline] = useState(() => onlineManager.isOnline());
  const bottom = useBottomSpace(76);
  useEffect(() => onlineManager.subscribe((v) => setOnline(v)), []);
  const queued = useMutationState({ filters: { predicate: (m) => m.state.isPaused && KEEP_OFFLINE.has(String(m.options.mutationKey?.[0])) }, select: (m) => m.mutationId }).length;
  if (online) return null;
  return (
    <View style={{ position: 'absolute', bottom, alignSelf: 'center', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#24303A', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}>
      <Icon name="cloud-offline-outline" size={16} color="#fff" />
      <T size={13} color="#fff">{queued ? t('بدون إنترنت. {0} في الانتظار، هيتبعتوا لوحدهم', queued) : t('بدون إنترنت — بتشوف آخر بيانات محفوظة')}</T>
    </View>
  );
}

/** A new version is on the phone: one tap opens it. Otherwise it opens by itself after the app was left for a while. */
function UpdateBanner() {
  const { ready, apply } = useAutoUpdate();
  const bottom = useBottomSpace(82);
  if (!ready) return null;
  return (
    <Tap onPress={apply} style={{ position: 'absolute', bottom, alignSelf: 'center', flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.brand, paddingHorizontal: 18, height: 44, borderRadius: 22 }}>
      <Icon name="refresh" size={18} color="#fff" />
      <T w="semibold" size={14} color="#fff">{t('فيه تحديث جديد، اضغط لتشغيله')}</T>
    </Tap>
  );
}

function Navigator() {
  const { ready, session, role, userId } = useAuth();
  const lastResponse = useLastResponse();
  const hadSession = useRef(false);
  const [fontsLoaded] = useFonts({ IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold });
  const pathname = usePathname();
  // Screen usage (ids collapsed so "/lead/<uuid>" counts as one screen). Signed-in users only.
  useEffect(() => {
    if (session && pathname) track('screen_view', { path: pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id') });
  }, [pathname, session]);

  // Which update each phone runs, so a phone that stopped receiving them shows up.
  useEffect(() => {
    if (!session || Platform.OS === 'web') return;
    const u = currentUpdateInfo();
    track('update_running', { update: u.updateId, published: u.createdAt, embedded: u.embedded, channel: u.channel });
  }, [session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready || !fontsLoaded) return;
    SplashScreen.hideAsync().catch(() => undefined);
    recordOpenTime();
  }, [ready, fontsLoaded]);

  useEffect(() => {
    if (ready && session && (role === 'staff' || role === 'agent') && userId) registerPush(userId).catch(() => undefined);
  }, [ready, session, role, userId]);

  // Home-screen widget: refresh its numbers on launch, whenever the app comes back, and every 10 minutes while open.
  useEffect(() => {
    if (!ready) return;
    refreshWidgets();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' || st === 'background') refreshWidgets(); });
    const timer = setInterval(refreshWidgets, 10 * 60_000);
    return () => { sub.remove(); clearInterval(timer); };
  }, [ready, session, role]);

  useEffect(() => {
    // Never keep one person's cached students on the device after sign-out.
    if (!ready) return;
    const was = hadSession.current;
    hadSession.current = !!session;
    if (was && !session) { queryClient.clear(); Promise.resolve(persister.removeClient()).catch(() => undefined); }
  }, [ready, session]);

  useEffect(() => {
    const data = lastResponse?.notification.request.content.data as Record<string, unknown> | undefined;
    if (lastResponse && role === 'staff') routeFromData(data);
    if (lastResponse && role === 'agent') router.push(agencyPlace(data));
  }, [lastResponse, role]);

  useEffect(() => {
    if (!ready || !fontsLoaded) return;
    // The app starts in the phone's language, for the team too. Only somebody whose language we do not have is asked.
    if (!session && !phoneLanguageKnown() && !hasChosenLanguage()) setTimeout(() => router.push({ pathname: '/language', params: { welcome: '1' } }), 50);
  }, [ready, fontsLoaded, session, role]);

  // Signed in, but neither our team nor an open agency: an agency that is still waiting goes to its own page.
  useEffect(() => {
    if (!ready || !fontsLoaded || !session || role !== 'none') return;
    let on = true;
    agencyApplication().then((a) => { if (on && a && a.state !== 'active') router.push('/agency-status'); }).catch(() => undefined);
    return () => { on = false; };
  }, [ready, fontsLoaded, session?.user.id, role]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <Stack.Screen name="lead/[id]" options={{ title: ui(t('العميل')) }} />
        <Stack.Screen name="lead/new" options={{ title: ui(t('عميل جديد')), presentation: 'modal' }} />
        <Stack.Screen name="conversation/[id]" options={{ title: ui(t('تفاصيل المحادثة')) }} />
        <Stack.Screen name="offer/[conversationId]" options={{ title: ui(t('عرض برامج')) }} />
        <Stack.Screen name="deal/[id]" options={{ title: ui(t('الصفقة')) }} />
        <Stack.Screen name="notifications" options={{ title: ui(t('الإشعارات')) }} />
        <Stack.Screen name="convert/[leadId]" options={{ title: ui(t('تحويل لطلب')) }} />
        <Stack.Screen name="advisor" options={{ title: ui('وضع المستشار') }} />
        <Stack.Screen name="stats" options={{ title: ui(t('أدائي')) }} />
        <Stack.Screen name="day" options={{ title: ui('أرقام اليوم') }} />
        <Stack.Screen name="station/index" options={{ title: ui('محطة التسجيل') }} />
        <Stack.Screen name="station/[id]" options={{ title: ui('ملف التسجيل') }} />
        <Stack.Screen name="team" options={{ title: ui(t('متابعة الفريق')) }} />
        <Stack.Screen name="staff-search" options={{ title: ui('بحث شامل') }} />
        <Stack.Screen name="bot-learning" options={{ title: ui('تعليم البوت') }} />
        <Stack.Screen name="agents/index" options={{ title: ui('الوكلاء') }} />
        <Stack.Screen name="agents/[id]" options={{ title: ui('الوكيل') }} />
        <Stack.Screen name="agents/students" options={{ title: ui('ملفات الطلاب') }} />
        <Stack.Screen name="agents/student/[id]" options={{ title: ui('الطالب') }} />
        <Stack.Screen name="agents/application/[id]" options={{ title: ui('الطلب') }} />
        <Stack.Screen name="agents/edit" options={{ title: ui('وكيل جديد'), presentation: 'modal' }} />
        <Stack.Screen name="agents/campaign" options={{ title: ui('رسالة جماعية للوكلاء') }} />
        <Stack.Screen name="agents/inbox" options={{ title: ui('محادثات الوكلاء') }} />
        <Stack.Screen name="mail/index" options={{ title: ui('الإيميل') }} />
        <Stack.Screen name="mail/compose" options={{ title: ui('إيميل جديد'), presentation: 'modal' }} />
        <Stack.Screen name="mail/thread/[id]" options={{ title: ui('الإيميل') }} />
        <Stack.Screen name="mail/campaigns" options={{ title: ui('حملات الإيميل') }} />
        <Stack.Screen name="mail/campaign-new" options={{ title: ui('حملة إيميل جديدة') }} />
        <Stack.Screen name="mail/campaign/[id]" options={{ title: ui('الحملة') }} />
        <Stack.Screen name="mailboxes" options={{ title: ui('إيميلات الشركة') }} />
        <Stack.Screen name="agents/offer" options={{ title: ui('إرسال عرض للوكيل') }} />
      </Stack.Protected>
      <Stack.Protected guard={isAgent}>
        <Stack.Screen name="(agent)" options={{ headerShown: false }} />
        <Stack.Screen name="agent" options={{ headerShown: false }} />
        <Stack.Screen name="agent-student/new" options={{ title: ui(t('تسجيل طالب')), presentation: 'modal' }} />
        <Stack.Screen name="agent-student/[id]" options={{ title: ui(t('الطالب')) }} />
        <Stack.Screen name="agent-app/[id]" options={{ title: ui(t('الطلب')) }} />
        <Stack.Screen name="agent-wallet" options={{ title: ui(t('محفظتي')) }} />
        <Stack.Screen name="agent-team" options={{ title: ui(t('فريقي')) }} />
        <Stack.Screen name="agent-contract" options={{ title: ui(t('العقود')) }} />
        <Stack.Screen name="agent-news" options={{ title: ui(t('الإشعارات')) }} />
        <Stack.Screen name="agent-poster" options={{ title: ui(t('بوستر للسوشيال')) }} />
      </Stack.Protected>
      <Stack.Protected guard={!isStaff && !isAgent}>
        <Stack.Screen name="(public)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !isStaff && !isAgent}>
        <Stack.Screen name="agency-status" options={{ title: ui(t('طلب الوكالة')) }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false, presentation: 'modal' }} />
      </Stack.Protected>
      {/* Shared by everyone */}
      <Stack.Screen name="program/[id]" options={{ title: ui(t('البرنامج')) }} />
      <Stack.Screen name="university/[id]" options={{ title: ui(t('الجامعة')) }} />
      <Stack.Screen name="article/[slug]" options={{ title: '' }} />
      <Stack.Screen name="webview" options={{ title: 'StudyLim' }} />
      <Stack.Screen name="scholarship/[id]" options={{ title: ui(t('المنحة')) }} />
      <Stack.Screen name="apply" options={{ title: ui(t('التقديم')) }} />
      <Stack.Screen name="contact" options={{ title: ui(t('تواصل معنا')) }} />
      <Stack.Screen name="about" options={{ title: ui(t('من نحن')) }} />
      <Stack.Screen name="language" options={{ title: ui(t('اللغة')), gestureEnabled: true }} />
      <Stack.Screen name="saved" options={{ title: ui(t('محفوظاتي')) }} />
      <Stack.Screen name="compare" options={{ title: ui(t('مقارنة البرامج')) }} />
      <Stack.Screen name="search" options={{ title: ui(t('بحث')) }} />
      <Stack.Screen name="become-agent" options={{ title: ui(t('اشتغل معانا كوكيل')) }} />
      <Stack.Screen name="share-target" options={{ title: ui(t('حفظ الملف في StudyLim')) }} />
    </Stack>
  );
}

/** Shown instead of a blank screen if something crashes; the visitor can retry without restarting. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { reportError(error, 'boundary'); }, [error]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12, backgroundColor: colors.bg }}>
      <Icon name="alert-circle-outline" size={48} color={colors.warning} />
      <T w="bold" size={18} style={{ textAlign: 'center' }}>{t('حصلت مشكلة غير متوقعة')}</T>
      <T size={14} color={colors.muted} style={{ textAlign: 'center' }}>{t('سجلنا المشكلة عشان نصلحها. جرّب تاني.')}</T>
      <Tap onPress={retry} style={{ backgroundColor: colors.brand, paddingHorizontal: 24, height: 46, borderRadius: 23, justifyContent: 'center' }}><T w="semibold" color="#fff">{t('حاول تاني')}</T></Tap>
    </View>
  );
}

export default function RootLayout() {
  return (
    <ShareIntentProvider options={{ resetOnBackground: true }}>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{ persister, maxAge: 24 * 3600_000, buster: `v2-${lang}`, dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && PERSIST.has(String(q.queryKey[0])), shouldDehydrateMutation: (m) => m.state.isPaused && KEEP_OFFLINE.has(String(m.options.mutationKey?.[0])) } }}
          onSuccess={() => { queryClient.resumePausedMutations().then(() => ['messages', 'lead-activities', 'lead', 'tasks'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }))); }}
        >
          <AuthProvider>
            <AppLockProvider>
              <StatusBar style={colors.isDark ? 'light' : 'dark'} />
              <Navigator />
              <OfflineBanner />
              <UpdateBanner />
            </AppLockProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </ShareIntentProvider>
  );
}
