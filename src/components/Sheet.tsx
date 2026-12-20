import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '@/lib/theme';
import { useStaff } from '@/lib/crmQueries';
import { Avatar, Icon, Loading, T, Tap, type IconName } from './ui';
import { t } from '@/lib/i18n';

/** Bottom sheet that never hides behind the system navigation bar. */
export function Sheet({ visible, onClose, title, children, scroll = true }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        <View style={s.grip} />
        {title ? (
          <View style={s.head}>
            <T w="bold" size={17} style={{ flex: 1 }}>{title}</T>
            <Tap onPress={onClose} hitSlop={10}><Icon name="close" size={24} color={colors.muted} /></Tap>
          </View>
        ) : null}
        {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}>{children}</ScrollView> : <View style={{ paddingHorizontal: 16, flexShrink: 1 }}>{children}</View>}
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export interface SheetAction { icon: IconName; label: string; hint?: string; color?: string; onPress: () => void; hidden?: boolean }

export function ActionSheet({ visible, onClose, title, actions }: { visible: boolean; onClose: () => void; title?: string; actions: SheetAction[] }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {actions.filter((a) => !a.hidden).map((a) => (
        <Tap key={a.label} onPress={() => { onClose(); setTimeout(a.onPress, 220); }} style={s.action}>
          <View style={[s.actionIcon, { backgroundColor: a.color ? `${a.color}18` : colors.brandSoft }]}>
            <Icon name={a.icon} size={21} color={a.color || colors.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <T w="semibold" size={15} color={a.color === colors.danger ? colors.danger : colors.text}>{a.label}</T>
            {a.hint ? <T size={12.5} color={colors.muted} style={{ lineHeight: 18 }}>{a.hint}</T> : null}
          </View>
        </Tap>
      ))}
    </Sheet>
  );
}

export function StaffPicker({ visible, onClose, onPick, current, title = t('اختر الموظف'), allowNone }: { visible: boolean; onClose: () => void; onPick: (id: string | null) => void; current?: string | null; title?: string; allowNone?: boolean }) {
  const { data = [], isLoading } = useStaff();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {isLoading ? <Loading /> : null}
      {allowNone ? (
        <Tap onPress={() => { onClose(); onPick(null); }} style={s.action}>
          <View style={[s.actionIcon, { backgroundColor: colors.bg }]}><Icon name="person-remove-outline" size={20} color={colors.muted} /></View>
          <T w="medium" size={15} style={{ flex: 1 }}>{t('بدون مسؤول')}</T>
        </Tap>
      ) : null}
      {data.map((m) => (
        <Tap key={m.id} onPress={() => { onClose(); onPick(m.id); }} style={s.action}>
          <Avatar name={m.name} size={40} />
          <T w="medium" size={15} style={{ flex: 1 }}>{m.name}</T>
          {current === m.id ? <Icon name="checkmark-circle" size={22} color={colors.brand} /> : null}
        </Tap>
      ))}
    </Sheet>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(8,20,20,0.45)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '85%', paddingTop: 8 },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  actionIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
