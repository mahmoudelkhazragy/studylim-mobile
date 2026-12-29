import type React from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { colors, fonts, radius } from '@/lib/theme';
import { initials } from '@/lib/format';
import { useLoadTrouble } from '@/lib/loadTrouble';
import { t } from '@/lib/i18n';
import { ui, uiNode } from '@/lib/uiText';

type Weight = 'regular' | 'medium' | 'semibold' | 'bold';

export function T({ w = 'regular', size = 15, color = colors.text, style, raw, children, ...rest }: TextProps & { w?: Weight; size?: number; color?: string; raw?: boolean }) {
  return <Text {...rest} style={[{ fontFamily: fonts[w], fontSize: size, color, lineHeight: Math.round(size * 1.5), textAlign: 'auto' }, style]}>{raw ? children : uiNode(children)}</Text>;
}

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const Icon = ({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) => (
  <Ionicons name={name} size={size} color={color} />
);

export function Tap({ onPress, haptic = true, style, children, ...rest }: PressableProps & { haptic?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Pressable
      {...rest}
      onPress={(e) => { if (haptic) Haptics.selectionAsync().catch(() => undefined); onPress?.(e); }}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
      android_ripple={{ color: 'rgba(29,90,90,0.08)' }}
    >
      {children}
    </Pressable>
  );
}

const AVATAR_COLORS = ['#006E7B', '#2F6F9F', '#7A4FA0', '#B0602A', '#2C8A5A', '#A8424F', '#5E6B2D'];
export function Avatar({ name, size = 48, tint }: { name: string; size?: number; tint?: string }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const bg = tint || AVATAR_COLORS[h % AVATAR_COLORS.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <T w="semibold" size={size * 0.36} color="#fff" style={{ lineHeight: size * 0.5 }}>{initials(name)}</T>
    </View>
  );
}

export function Chip({ label, active, onPress, fg, bg, count }: { label: string; active?: boolean; onPress?: () => void; fg?: string; bg?: string; count?: number }) {
  return (
    <Tap onPress={onPress} style={[s.chip, { backgroundColor: active ? colors.brand : bg || colors.card, borderColor: active ? colors.brand : colors.border }]}>
      <T w="medium" size={13} color={active ? '#fff' : fg || colors.text}>{label}{count !== undefined ? ` (${count})` : ''}</T>
    </Tap>
  );
}

export function Badge({ label, fg, bg, style }: { label: string; fg: string; bg: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, alignSelf: 'flex-start' }, style]}>
      <T w="medium" size={11.5} color={fg} style={{ lineHeight: 18 }}>{label}</T>
    </View>
  );
}

export function UnreadDot({ count }: { count: number }) {
  return (
    <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.whatsapp, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
      <T w="bold" size={12} color="#fff" style={{ lineHeight: 16 }}>{count > 99 ? '99+' : count}</T>
    </View>
  );
}

export function SearchBar({ value, onChange, placeholder, onFocus, onBlur, onSubmit, inputRef }: { value: string; onChange: (v: string) => void; placeholder: string; onFocus?: () => void; onBlur?: () => void; onSubmit?: () => void; inputRef?: React.Ref<React.ComponentRef<typeof TextInput>> }) {
  return (
    <View style={s.search}>
      <Icon name="search" size={18} color={colors.faint} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={ui(placeholder)}
        placeholderTextColor={colors.faint}
        style={[s.searchInput, { fontFamily: fonts.regular }]}
        returnKeyType="search"
        autoCorrect={false}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmit}
        ref={inputRef}
      />
      {value ? <Tap onPress={() => onChange('')} hitSlop={10}><Icon name="close-circle" size={18} color={colors.faint} /></Tap> : null}
    </View>
  );
}

export function Empty({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  // "Nothing here" is only true if the question reached the server. Without a connection the same screen says so instead.
  const trouble = useLoadTrouble();
  if (trouble) return (
    <View style={{ alignItems: 'center', paddingVertical: 64, paddingHorizontal: 32, gap: 8 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="cloud-offline-outline" size={32} color={colors.warning} />
      </View>
      <T raw w="semibold" size={16} style={{ textAlign: 'center' }}>{t('مش قادرين نوصل للسيرفر دلوقتي')}</T>
      <T raw size={13.5} color={colors.muted} style={{ textAlign: 'center' }}>{t('اتأكد من الإنترنت وجرّب تاني. بياناتك محفوظة.')}</T>
      <Button title={t('حاول تاني')} icon="refresh" variant="soft" style={{ marginTop: 8, paddingHorizontal: 24 }} onPress={trouble} />
    </View>
  );
  return (
    <View style={{ alignItems: 'center', paddingVertical: 64, paddingHorizontal: 32, gap: 8 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} color={colors.brand} />
      </View>
      <T w="semibold" size={16} style={{ textAlign: 'center' }}>{title}</T>
      {hint ? <T size={13.5} color={colors.muted} style={{ textAlign: 'center' }}>{hint}</T> : null}
    </View>
  );
}

export function Loading() {
  return <View style={{ paddingVertical: 48 }}><ActivityIndicator color={colors.brand} /></View>;
}

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style }: { title: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'soft' | 'danger' | 'ghost'; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = variant === 'primary' ? colors.brand : variant === 'danger' ? colors.dangerSoft : variant === 'soft' ? colors.brandSoft : 'transparent';
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? colors.danger : colors.brand;
  return (
    <Tap onPress={onPress} disabled={disabled || loading} style={[s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Icon name={icon} size={19} color={fg} /> : null}
          <T w="semibold" size={15} color={fg}>{title}</T>
        </>
      )}
    </Tap>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <T w="semibold" size={13} color={colors.muted} style={[{ marginBottom: 8, marginTop: 4 }, style]}>{children}</T>;
}

const s = StyleSheet.create({
  chip: { paddingHorizontal: 14, height: 34, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, height: 44, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 0, textAlign: 'auto' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: radius.md, paddingHorizontal: 18 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
