import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { supabase } from './supabase';

const CHANNEL = 'studylim_admin';
const APP_TYPE = 'admin'; // device_tokens.app_type used by mobile-push-send for staff
let currentToken: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
});

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'StudyLim — الفريق', importance: Notifications.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 200, 120, 200], lightColor: '#006E7B',
  });
  await Notifications.setNotificationChannelAsync('reminders', { name: 'تذكير المهام', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
}

export async function requestNotificationPermission() {
  await ensureChannels();
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

/** Registers this device for server pushes (FCM on Android, APNs on iOS) in the same table the website uses. */
export async function registerPush(userId: string) {
  if (Platform.OS === 'web' || !Device.isDevice) return;
  if (!(await requestNotificationPermission())) return;
  const androidReady = (Constants.expoConfig?.extra as { androidPushEnabled?: boolean } | undefined)?.androidPushEnabled;
  if (Platform.OS === 'android' && !androidReady) return; // built without Firebase: local reminders only
  try {
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    if (!token || typeof token !== 'string') return;
    currentToken = token;
    await supabase.from('device_tokens').upsert({
      user_id: userId, app_type: APP_TYPE, platform: Platform.OS, token, device_model: `${Device.manufacturer ?? ''} ${Device.modelName ?? ''}`.trim() || null,
      app_version: Constants.expoConfig?.version ?? null, active: true, last_seen_at: new Date().toISOString(),
    }, { onConflict: 'token,app_type' });
  } catch {
    // Push is optional; the app keeps working without it.
  }
}

export async function unregisterPush() {
  if (!currentToken) return;
  await supabase.from('device_tokens').update({ active: false }).eq('token', currentToken).eq('app_type', APP_TYPE);
  currentToken = null;
}

/** Where a tapped notification should take the user. */
export function routeFromData(data: Record<string, unknown> | undefined) {
  if (!data) return;
  const s = (k: string) => (typeof data[k] === 'string' && data[k] ? (data[k] as string) : null);
  const conv = s('conversation_id'); const lead = s('lead_id'); const deal = s('deal_id'); const task = s('task_id');
  const agencyApp = s('agency_application_id'); const agencyStudent = s('agent_student_id');
  // An agency hears about a student who registered on its page; our own team about the agencies' students.
  if (s('type') === 'agency_approved') router.push('/');
  else if (s('agent_id')) router.push(`/agents/${s('agent_id')}`);
  else if (agencyStudent && s('type') === 'agency_page_student') router.push(`/agent-student/${agencyStudent}`);
  else if (s('case_id')) router.push(`/station/${s('case_id')}`);
  else if (agencyApp) router.push(`/agents/application/${agencyApp}`);
  else if (agencyStudent) router.push(`/agents/student/${agencyStudent}`);
  else if (conv) router.push(`/chat/${conv}`);
  else if (deal) router.push(`/deal/${deal}`);
  else if (lead) router.push(`/lead/${lead}`);
  else if (task) router.push('/tasks');
  else router.push('/notifications');
}

/* ── Local reminders for my tasks (work without Firebase) ── */

const REMIND_BEFORE_MS = 15 * 60_000;

export async function syncTaskReminders(tasks: { id: string; title: string; due_date: string | null; leads?: { name: string | null } | null }[]) {
  if (Platform.OS === 'web') return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  await ensureChannels();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((n) => (n.content.data as { kind?: string } | null)?.kind === 'task')
    .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  const now = Date.now();
  const upcoming = tasks
    .filter((t) => t.due_date && new Date(t.due_date).getTime() > now + 60_000)
    .sort((a, b) => new Date(a.due_date!).getTime() - new Date(b.due_date!).getTime())
    .slice(0, 50);
  for (const t of upcoming) {
    const due = new Date(t.due_date!).getTime();
    const at = Math.max(due - REMIND_BEFORE_MS, now + 30_000);
    await Notifications.scheduleNotificationAsync({
      content: { title: `⏰ ${t.title}`, body: t.leads?.name ? `متابعة مع ${t.leads.name} خلال ١٥ دقيقة` : 'موعد المهمة خلال ١٥ دقيقة', data: { kind: 'task', task_id: t.id }, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: 'reminders' },
    }).catch(() => undefined);
  }
}

/**
 * Step-by-step check for "I don't get notifications": permission, token, saved on the server,
 * then a real push to this phone through the same server function the CRM uses.
 */
export async function pushSelfTest(userId: string): Promise<{ ok: boolean; steps: string[] }> {
  const steps: string[] = [];
  const fail = (m: string) => ({ ok: false, steps: [...steps, `❌ ${m}`] });
  if (Platform.OS === 'web' || !Device.isDevice) return fail('الإشعارات بتشتغل على موبايل حقيقي بس');
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted && !(await requestNotificationPermission())) return fail('الإذن مقفول: افتح الإعدادات ← StudyLim ← الإشعارات وفعّلها');
  steps.push('✅ إذن الإشعارات مفعّل');
  const androidReady = (Constants.expoConfig?.extra as { androidPushEnabled?: boolean } | undefined)?.androidPushEnabled;
  if (Platform.OS === 'android' && !androidReady) return fail('نسخة الأندرويد دي مبنية من غير Firebase، محتاجة بيلد جديد');
  let token = '';
  try { token = (await Notifications.getDevicePushTokenAsync()).data as string; } catch (e) { return fail(`الموبايل ما رجّعش رمز إشعارات: ${(e as Error).message}`); }
  if (!token) return fail('الموبايل ما رجّعش رمز إشعارات');
  steps.push('✅ رمز الإشعارات اتعمل');
  await registerPush(userId);
  const { data: row } = await supabase.from('device_tokens').select('active').eq('token', token).eq('app_type', APP_TYPE).maybeSingle();
  if (!row?.active) return fail('الرمز ما اتحفظش على السيرفر');
  steps.push('✅ الموبايل متسجل على السيرفر');
  const { data, error } = await supabase.functions.invoke('mobile-push-send', {
    body: { app_type: APP_TYPE, recipient_user_ids: [userId], title: 'اختبار الإشعارات', body: 'لو شايف الرسالة دي يبقى الإشعارات شغالة ✅', data: { kind: 'test' } },
  });
  const d = data as { sent?: number; failed?: number; error?: string } | null;
  if (error || d?.error) return fail(`السيرفر ما قدرش يبعت: ${d?.error || error?.message}`);
  steps.push(`✅ السيرفر بعت الإشعار${typeof d?.sent === 'number' ? ` (${d.sent} جهاز)` : ''}، استنى ثواني`);
  return { ok: true, steps };
}
