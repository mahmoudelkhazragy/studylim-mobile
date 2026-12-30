import { ui } from '@/lib/uiText';
import * as Application from 'expo-application';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Card, Chip, Icon, SectionTitle, T, Tap, type IconName } from '@/components/ui';
import { lang, LANGS, reloadApp, isRTL, chevron } from '@/lib/i18n';
import { writePrefs } from '@/lib/prefs';
import { recentErrors } from '@/lib/errors';
import { useStudentRights } from '@/lib/agencyStudents';
import { useAgencyRequests, useAgentMeta } from '@/lib/agents';
import { useAuth } from '@/lib/auth';
import { useUnreadNotifications } from '@/lib/crmQueries';
import { useAppLock } from '@/components/AppLock';
import { pushSelfTest, requestNotificationPermission } from '@/lib/push';
import { currentUpdateInfo, getSavedChannel, switchChannel, type Channel } from '@/lib/updateChannel';
import { runningVersionLabel, updateNow } from '@/lib/autoUpdate';
import { useEffect, useState } from 'react';
import { Switch } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useIsManager, useStationRight } from '@/lib/station';
import { colors, themePref } from '@/lib/theme';

function Item({ icon, label, onPress, danger, badge }: { icon: IconName; label: string; onPress: () => void; danger?: boolean; badge?: number }) {
  return (
    <Tap onPress={onPress} style={s.item}>
      <Icon name={icon} size={21} color={danger ? colors.danger : colors.brand} />
      <T size={15.5} color={danger ? colors.danger : colors.text} style={{ flex: 1 }}>{label}</T>
      {badge ? <View style={s.badge}><T w="bold" size={11} color="#fff" style={{ lineHeight: 16 }}>{badge > 99 ? '99+' : badge}</T></View> : null}
      {!danger ? <Icon name={chevron} size={18} color={colors.faint} /> : null}
    </Tap>
  );
}

/** Which update this phone runs, and a button that brings the newest one now. */
function UpdateItem() {
  const [busy, setBusy] = useState(false);
  return (
    <Item icon="cloud-download-outline" label={busy ? 'بندوّر على تحديث…' : `النسخة: ${runningVersionLabel()} (اضغط للتحديث)`} onPress={async () => {
      if (busy) return;
      setBusy(true);
      try { if (!(await updateNow())) Alert.alert('التطبيق محدّث', 'معاك آخر نسخة.'); }
      catch (e) { Alert.alert('تعذر التحديث', (e as Error).message); }
      setBusy(false);
    }} />
  );
}

export default function Account() {
  const { fullName, email, roleNames, signOut, inboxScope, userId } = useAuth();
  const [channel, setChannel] = useState<Channel>('production');
  const [testing, setTesting] = useState(false);
  useEffect(() => { getSavedChannel().then(setChannel); }, []);
  const agentMeta = useAgentMeta();
  const studentRights = useStudentRights();
  const waiting = useAgencyRequests(agentMeta.data?.scope === 'all').data?.length || 0;
  const lock = useAppLock();
  const open = (url: string) => WebBrowser.openBrowserAsync(url);
  const { data: notif = 0 } = useUnreadNotifications();

  const station = useStationRight().data, manager = useIsManager().data;
  const confirmSignOut = () => Alert.alert('تسجيل الخروج', 'متأكد إنك عايز تخرج من التطبيق؟', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'خروج', style: 'destructive', onPress: signOut },
  ]);

  const deleteAccount = () => Alert.alert(
    'حذف الحساب',
    'حسابات فريق العمل تُراجع من الإدارة قبل الحذف لتسليم المحادثات والعملاء المفتوحة. هل تريد إرسال الطلب؟',
    [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'إرسال الطلب', style: 'destructive', onPress: async () => {
          const { error } = await supabase.rpc('request_my_account_deletion', { _reason: 'from mobile app' });
          Alert.alert(error ? 'تعذر إرسال الطلب' : 'تم إرسال الطلب', error ? error.message : 'ستتواصل معك الإدارة قبل حذف الحساب.');
        },
      },
    ],
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={fullName || email || '؟'} size={60} tint={colors.brand} />
        <View style={{ flex: 1 }}>
          <T w="bold" size={18}>{fullName || '—'}</T>
          <T size={13.5} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' }}>{email}</T>
          {roleNames.length ? <T size={13} color={colors.brand} w="medium">{roleNames.join(' · ')}</T> : null}
        </View>
      </Card>

      <View>
        <SectionTitle>اختصارات</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="notifications-outline" label="الإشعارات" badge={notif} onPress={() => router.push('/notifications')} />
          <Item icon="mail-outline" label="الإيميل والحملات" onPress={() => router.push('/mail')} />
          <Item icon="stats-chart-outline" label="أدائي" onPress={() => router.push('/stats')} />
          {agentMeta.data && agentMeta.data.scope !== 'none' ? <Item icon="business-outline" label={agentMeta.data.scope !== 'all' ? 'وكلائي' : waiting ? `الوكلاء · ${waiting} مستنيين موافقتك` : 'الوكلاء'} onPress={() => router.push('/agents')} /> : null}
          {manager ? <Item icon="speedometer-outline" label="أرقام اليوم" onPress={() => router.push('/day')} /> : null}
          {station ? <Item icon="clipboard-outline" label="محطة التسجيل" onPress={() => router.push('/station')} /> : null}
          {studentRights.data?.view ? <Item icon="school-outline" label="ملفات الطلاب" onPress={() => router.push('/agents/students')} /> : null}
          {inboxScope === 'all' ? <Item icon="people-circle-outline" label="متابعة الفريق" onPress={() => router.push('/team')} /> : null}
          {inboxScope === 'all' ? <Item icon="mail-outline" label="إيميلات الشركة (بيانات الدخول)" onPress={() => router.push('/mailboxes')} /> : null}
          {inboxScope === 'all' ? <Item icon="school-outline" label="تعليم البوت (مراجعة ردود الفريق)" onPress={() => router.push('/bot-learning')} /> : null}
          <Item icon="person-add-outline" label="إضافة عميل جديد" onPress={() => router.push('/lead/new')} />
          <Item icon="ribbon-outline" label="المنح الدراسية الفعالة" onPress={() => router.push('/(tabs)/programs')} />
        </Card>
      </View>

      <View>
        <SectionTitle>العمل</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="desktop-outline" label="فتح لوحة التحكم على الموقع" onPress={() => open('https://studylim.com/admin')} />
          <Item icon="logo-whatsapp" label="دعم StudyLim على واتساب" onPress={() => Linking.openURL('https://wa.me/905555535385')} />
          {inboxScope === 'all' ? (
            <Item icon="flask-outline" label={channel === 'preview' ? 'قناة التجربة: مفعّلة (اضغط للرجوع)' : 'قناة التجربة (جرّب التحديثات قبل الفريق)'} onPress={() => {
              const next: Channel = channel === 'preview' ? 'production' : 'preview';
              const u = currentUpdateInfo();
              Alert.alert(next === 'preview' ? 'تفعيل قناة التجربة؟' : 'الرجوع للنسخة العادية؟',
                `${next === 'preview' ? 'الموبايل ده هيستلم التحديثات التجريبية قبل الفريق.' : 'الموبايل هيرجع لنفس نسخة الفريق.'}\n\nالنسخة الحالية: ${u.channel || '—'} · ${u.createdAt ? u.createdAt.slice(0, 16).replace('T', ' ') : 'من البيلد'}`, [
                { text: 'إلغاء', style: 'cancel' },
                { text: 'تمام', onPress: async () => {
                  try { const loaded = await switchChannel(next); if (loaded) setChannel(next); else Alert.alert('مفيش تحديث تجريبي دلوقتي', 'الموبايل فضل على نسخة الفريق.'); }
                  catch (e) { Alert.alert('تعذر التحويل', (e as Error).message); }
                } },
              ]);
            }} />
          ) : null}
          <Item icon="language-outline" label={`${ui('اللغة')}: ${LANGS.find((l) => l.code === lang)?.label}`} onPress={() => router.push('/language')} />
          <UpdateItem />
          <Item icon="bug-outline" label="سجل الأعطال" onPress={async () => {
            const list = await recentErrors();
            Alert.alert('سجل الأعطال', list.length ? list.slice(0, 5).map((e) => `${e.at.slice(0, 16).replace('T', ' ')} · ${e.where}\n${e.message}`).join('\n\n') : 'مفيش أعطال مسجلة على الجهاز ده 👌');
          }} />
        </Card>
      </View>

      <View>
        <SectionTitle>الأمان والتنبيهات</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
            <Icon name="contrast-outline" size={21} color={colors.brand} />
            <T size={15.5} style={{ flex: 1 }}>المظهر</T>
            {(['light', 'dark', 'system'] as const).map((v) => (
              <Chip key={v} label={v === 'light' ? 'فاتح' : v === 'dark' ? 'غامق' : 'تلقائي'} active={themePref === v} onPress={() => { if (v !== themePref) { writePrefs({ theme: v }); reloadApp(); } }} />
            ))}
          </View>
          <View style={s.item}>
            <Icon name="finger-print" size={21} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <T size={15.5}>قفل التطبيق بالبصمة</T>
              <T size={12} color={colors.muted}>{lock.available ? 'بيطلب البصمة بعد دقيقة في الخلفية' : 'مفيش بصمة أو قفل شاشة على الجهاز'}</T>
            </View>
            <Switch value={lock.enabled} disabled={!lock.available} onValueChange={(v) => { lock.setEnabled(v); }} trackColor={{ true: colors.brand, false: colors.border }} thumbColor="#fff" />
          </View>
          <Item icon="alarm-outline" label="تفعيل التنبيهات وتذكير المهام" onPress={async () => {
            const ok = await requestNotificationPermission();
            Alert.alert(ok ? 'التنبيهات شغالة' : 'التنبيهات مقفولة', ok ? 'هيوصلك تذكير قبل كل مهمة بـ ١٥ دقيقة.' : 'افتح إعدادات التليفون واسمح لـ StudyLim بالإشعارات.');
          }} />
          <Item icon="pulse-outline" label={testing ? 'بنختبر الإشعارات…' : 'اختبار الإشعارات على الموبايل ده'} onPress={async () => {
            if (testing || !userId) return;
            setTesting(true);
            try {
              const r = await pushSelfTest(userId);
              Alert.alert(r.ok ? 'الإشعارات شغالة' : 'فيه مشكلة في الإشعارات', r.steps.join('\n'));
            } finally { setTesting(false); }
          }} />
        </Card>
      </View>

      <View>
        <SectionTitle>الحساب</SectionTitle>
        <Card style={{ paddingVertical: 2 }}>
          <Item icon="shield-checkmark-outline" label="سياسة الخصوصية" onPress={() => open('https://studylim.com/ar/privacy')} />
          <Item icon="document-text-outline" label="شروط الاستخدام" onPress={() => open('https://studylim.com/ar/terms')} />
          <Item icon="log-out-outline" label="تسجيل الخروج" onPress={confirmSignOut} danger />
          <Item icon="trash-outline" label="طلب حذف الحساب" onPress={deleteAccount} danger />
        </Card>
      </View>

      <T size={12} color={colors.faint} style={{ textAlign: 'center' }}>
        StudyLim {Application.nativeApplicationVersion} ({Application.nativeBuildVersion})
      </T>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
