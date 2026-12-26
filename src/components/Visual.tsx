import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius } from '@/lib/theme';
import { Icon, T, type IconName } from './ui';

const PALETTES: [string, string][] = [['#006E7B', '#2C97A3'], ['#20456B', '#3B78A8'], ['#5B3C88', '#8C67B8'], ['#7A4A1F', '#C08A3E'], ['#2C6B47', '#4FA373']];
const pick = (seed: string) => { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETTES[h % PALETTES.length]; };

/** Photo with a branded fallback, so a card never shows an empty grey box. */
export function Cover({ uri, seed, icon = 'school', label, style, children, overlay }: { uri?: string | null; seed: string; icon?: IconName; label?: string | null; style?: StyleProp<ViewStyle>; children?: ReactNode; overlay?: boolean }) {
  const [a, b] = pick(seed);
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: a }, style]}>
      {uri ? (
        <Image source={uri} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} recyclingKey={uri} />
      ) : (
        <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: 4 }]}>
          <Icon name={icon} size={34} color="rgba(255,255,255,0.85)" />
          {label ? <T w="semibold" size={12.5} color="rgba(255,255,255,0.9)" numberOfLines={1}>{label}</T> : null}
        </LinearGradient>
      )}
      {overlay ? <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={StyleSheet.absoluteFill} /> : null}
      {children}
    </View>
  );
}

export function StatPill({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.stat}>
      <T w="bold" size={17} color="#fff" style={{ lineHeight: 22 }}>{value}</T>
      <T size={11.5} color="rgba(255,255,255,0.85)" style={{ lineHeight: 16 }}>{label}</T>
    </View>
  );
}

const s = StyleSheet.create({
  stat: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radius.md, paddingVertical: 8 },
});
export const brand = colors.brand;
