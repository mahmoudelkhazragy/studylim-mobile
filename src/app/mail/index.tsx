import { ui } from '@/lib/uiText';
import { useBottomSpace } from '@/lib/useBottomSpace';
import { FlashList } from '@shopify/flash-list';
import { router, Stack } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';
import { Avatar, Badge, Chip, Empty, Icon, Loading, SearchBar, T, Tap } from '@/components/ui';
import { ChipRow } from '@/components/ChipRow';
import { listTime } from '@/lib/format';
import {
  cancelScheduled, retryFailed, useDrafts, useEmailFolder, useInvalidateEmail, useMailboxes, useScheduledEmails,
  type Draft, type EmailRow, type Folder, type ScheduledEmail,
} from '@/lib/email';
import { colors } from '@/lib/theme';

const FOLDERS: { key: Folder; label: string; icon: React.ComponentProps<typeof Icon>['name'] }[] = [
  { key: 'inbox', label: 'الوارد', icon: 'mail-unread-outline' },
  { key: 'sent', label: 'المرسل', icon: 'paper-plane-outline' },
  { key: 'scheduled', label: 'المجدول', icon: 'time-outline' },
  { key: 'drafts', label: 'المسودات', icon: 'document-text-outline' },
  { key: 'failed', label: 'فشل', icon: 'alert-circle-outline' },
];

function MailRow({ m, onPress }: { m: EmailRow; onPress: () => void }) {
  const who = m.direction === 'inbound' ? (m.from_name || m.from_email || '—') : `إلى: ${(m.to_emails || []).join('، ') || '—'}`;
  return (
    <Tap onPress={onPress} style={s.row}>
      <Avatar name={m.direction === 'inbound' ? (m.from_name || m.from_email || '؟') : (m.to_emails?.[0] || '؟')} size={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={s.line}>
          <T w="semibold" size={15} numberOfLines={1} style={{ flex: 1 }}>{who}</T>
          <T size={12} color={colors.faint}>{listTime(m.at)}</T>
        </View>
        <T size={14} numberOfLines={1}>{m.subject || '(بدون موضوع)'}</T>
        <T size={13} color={colors.muted} numberOfLines={1}>{m.snippet || ' '}</T>
        <View style={[s.line, { gap: 6, marginTop: 2 }]}>
          <Badge label={m.account_email} fg={colors.brand} bg={colors.brandSoft} />
          {m.has_attachments ? <Badge label="📎 مرفق" fg={colors.muted} bg={colors.bg} /> : null}
          {m.send_status === 'failed' ? <Badge label="فشل الإرسال" fg={colors.danger} bg={colors.dangerSoft} /> : null}
        </View>
      </View>
    </Tap>
  );
}

export default function MailCenter() {
  const bottom = useBottomSpace(20);
  const [folder, setFolder] = useState<Folder>('inbox');
  const [account, setAccount] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const boxes = useMailboxes();
  const list = useEmailFolder(folder, account, deferred);
  const scheduled = useScheduledEmails(folder === 'scheduled');
  const drafts = useDrafts(folder === 'drafts');
  const invalidate = useInvalidateEmail();
  const [pulling, setPulling] = useState(false);
  const rows = useMemo(() => list.data?.pages.flat() ?? [], [list.data]);

  const openRow = (m: EmailRow) => {
    if (m.send_status === 'failed') {
      Alert.alert('فشل الإرسال', m.failure_reason || 'السبب مش معروف', [
        { text: 'إغلاق', style: 'cancel' },
        ...(m.conversation_id ? [{ text: 'فتح المحادثة', onPress: () => router.push(`/mail/thread/${m.conversation_id}`) }] : []),
        { text: 'إعادة الإرسال', onPress: async () => { try { await retryFailed(m.id); invalidate(); Alert.alert('اتبعت ✅'); } catch (e) { Alert.alert('لسه بيفشل', (e as Error).message); } } },
      ]);
      return;
    }
    if (m.conversation_id) router.push(`/mail/thread/${m.conversation_id}`);
    else Alert.alert(m.subject || '(بدون موضوع)', m.snippet);
  };
  const refresh = async () => {
    setPulling(true);
    try { await Promise.all([list.refetch(), folder === 'scheduled' ? scheduled.refetch() : null, folder === 'drafts' ? drafts.refetch() : null]); } finally { setPulling(false); }
  };

  const header = (
    <View style={s.head}>
      <SearchBar value={search} onChange={setSearch} placeholder="ابحث في الإيميلات (الموضوع، المرسل، النص)" />
      <ChipRow>
        {FOLDERS.map((f) => <Chip key={f.key} label={f.label} active={folder === f.key} onPress={() => setFolder(f.key)} />)}
      </ChipRow>
      {(boxes.data?.length ?? 0) > 1 ? (
        <ChipRow>
          <Chip label="كل الصناديق" active={!account} onPress={() => setAccount(null)} />
          {boxes.data!.map((b) => <Chip key={b.id} label={b.email} active={account === b.id} onPress={() => setAccount(b.id)} />)}
        </ChipRow>
      ) : null}
    </View>
  );

  const body = () => {
    if (folder === 'scheduled') {
      const data = (scheduled.data ?? []).filter((x) => !account || boxes.data?.find((b) => b.id === account)?.email === x.account_email);
      if (scheduled.isLoading) return <Loading />;
      return (
        <FlashList<ScheduledEmail>
          data={data} keyExtractor={(x) => x.id}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={colors.brand} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          ListEmptyComponent={<Empty icon="time-outline" title="مفيش إيميلات مجدولة" hint="من شاشة الكتابة اختار «جدولة» عشان يتبعت في وقت معيّن" />}
          renderItem={({ item }) => (
            <Tap style={s.row} onPress={() => item.status === 'scheduled' ? Alert.alert('إيميل مجدول', `${item.subject}\nإلى: ${item.to_emails.join('، ')}\nهيتبعت: ${new Date(item.send_at).toLocaleString('ar-EG')}`, [
              { text: 'إغلاق', style: 'cancel' },
              { text: 'إلغاء الإرسال', style: 'destructive', onPress: async () => { try { await cancelScheduled(item.id); scheduled.refetch(); } catch (e) { Alert.alert('تعذر', (e as Error).message); } } },
            ]) : item.conversation_id ? router.push(`/mail/thread/${item.conversation_id}`) : undefined}>
              <Icon name="time-outline" size={26} color={item.status === 'failed' ? colors.danger : colors.brand} />
              <View style={{ flex: 1, gap: 2 }}>
                <T w="semibold" numberOfLines={1}>{item.subject}</T>
                <T size={13} color={colors.muted} numberOfLines={1}>إلى: {item.to_emails.join('، ')}</T>
                <View style={[s.line, { gap: 6 }]}>
                  <Badge label={new Date(item.send_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })} fg={colors.brand} bg={colors.brandSoft} />
                  {item.status !== 'scheduled' ? <Badge label={{ sent: 'اتبعت', failed: 'فشل', cancelled: 'اتلغى', sending: 'بيتبعت' }[item.status] || item.status} fg={item.status === 'failed' ? colors.danger : colors.muted} bg={item.status === 'failed' ? colors.dangerSoft : colors.bg} /> : null}
                </View>
                {item.error ? <T size={12} color={colors.danger} numberOfLines={2}>{item.error}</T> : null}
              </View>
            </Tap>
          )}
        />
      );
    }
    if (folder === 'drafts') {
      if (drafts.isLoading) return <Loading />;
      return (
        <FlashList<Draft>
          data={(drafts.data ?? []).filter((d) => !account || d.account_id === account)} keyExtractor={(x) => x.id}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={colors.brand} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          ListEmptyComponent={<Empty icon="document-text-outline" title="مفيش مسودات" hint="أي إيميل تقفله قبل ما تبعته بيتحفظ هنا" />}
          renderItem={({ item }) => (
            <Tap style={s.row} onPress={() => router.push({ pathname: '/mail/compose', params: { draftId: item.id } })}>
              <Icon name="document-text-outline" size={26} color={colors.muted} />
              <View style={{ flex: 1, gap: 2 }}>
                <T w="semibold" numberOfLines={1}>{item.subject || '(بدون موضوع)'}</T>
                <T size={13} color={colors.muted} numberOfLines={1}>{(item.to_emails || []).join('، ') || 'بدون مستلم'} · {listTime(item.updated_at)}</T>
                <T size={13} color={colors.faint} numberOfLines={1}>{item.body_text || ''}</T>
              </View>
            </Tap>
          )}
        />
      );
    }
    if (list.isLoading) return <Loading />;
    return (
      <FlashList<EmailRow>
        data={rows} keyExtractor={(m) => m.id}
        renderItem={({ item }) => <MailRow m={item} onPress={() => openRow(item)} />}
        ItemSeparatorComponent={() => <View style={s.sep} />}
        onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage(); }}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={colors.brand} />}
        ListFooterComponent={list.isFetchingNextPage ? <Loading /> : <View style={{ height: bottom + 66 }} />}
        ListEmptyComponent={list.isError
          ? <Empty icon="cloud-offline-outline" title="تعذر تحميل الإيميلات" hint="اسحب للتحديث" />
          : <Empty icon="mail-open-outline" title={search ? 'مفيش نتائج' : folder === 'failed' ? 'مفيش إيميلات فشلت 👌' : 'الصندوق فاضي'} />}
        keyboardDismissMode="on-drag"
      />
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{
        title: ui('الإيميل'),
        headerRight: () => (
          <Tap onPress={() => router.push('/mail/campaigns')} style={{ paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="megaphone-outline" size={20} color={colors.brand} />
            <T size={14} w="semibold" color={colors.brand}>الحملات</T>
          </Tap>
        ),
      }} />
      {header}
      <View style={{ flex: 1 }}>{body()}</View>
      {boxes.data?.some((b) => b.can_send) ? (
        <Tap onPress={() => router.push({ pathname: '/mail/compose', params: account ? { account } : {} })} style={[s.fab, { bottom }]}>
          <Icon name="create-outline" size={22} color="#fff" />
          <T w="bold" color="#fff">إيميل جديد</T>
        </Tap>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card, alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginStart: 72 },
  fab: { position: 'absolute', bottom: 24, end: 18, backgroundColor: colors.brand, borderRadius: 28, paddingHorizontal: 18, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 4, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
});
