import { Appearance } from 'react-native';
import { readPrefs } from './prefs';

// The palette is picked once at launch from the user's choice (light / dark / follow the device).
// Styles are built at module load, so changing it reloads the app (instant, no restart by hand).
const light = {
  isDark: false,
  brand: '#1D5A5A',
  brandDark: '#14403F',
  brandSoft: '#E3F0EF',
  gold: '#C8A24A',
  bg: '#F4F7F7',
  card: '#FFFFFF',
  text: '#0F2424',
  muted: '#647676',
  faint: '#93A3A3',
  border: '#E2E8E8',
  danger: '#D14343',
  dangerSoft: '#FCECEC',
  success: '#1F9D63',
  successSoft: '#E5F6EE',
  warning: '#C77700',
  warningSoft: '#FFF4E0',
  info: '#2563EB',
  infoSoft: '#E8F0FE',
  bubbleIn: '#FFFFFF',
  bubbleOut: '#1D5A5A',
  note: '#FFF7DB',
  noteBorder: '#F0DFA0',
  whatsapp: '#1FAF55',
  chatBg: '#ECE9E1',
  selected: '#F2F9F8',
  chip: '#E4ECEC',
};

const dark: typeof light = {
  isDark: true,
  brand: '#3FA3A0',
  brandDark: '#0E2E2D',
  brandSoft: '#16393A',
  gold: '#D9B65E',
  bg: '#0E1515',
  card: '#172121',
  text: '#E8F0EF',
  muted: '#9AB0AF',
  faint: '#6E8584',
  border: '#263434',
  danger: '#F06A6A',
  dangerSoft: '#3A1F1F',
  success: '#3CC486',
  successSoft: '#163327',
  warning: '#F0A53A',
  warningSoft: '#3A2C14',
  info: '#6B9BFF',
  infoSoft: '#18253F',
  bubbleIn: '#1E2A2A',
  bubbleOut: '#1F5E5C',
  note: '#3A3318',
  noteBorder: '#5C4F22',
  whatsapp: '#2BC765',
  chatBg: '#0B1111',
  selected: '#16302F',
  chip: '#223030',
};

export const themePref = readPrefs().theme || 'system';
if (themePref !== 'system') { try { Appearance.setColorScheme(themePref); } catch { /* web */ } }
export const colors = (themePref === 'system' ? Appearance.getColorScheme() === 'dark' : themePref === 'dark') ? dark : light;

export const fonts = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };
export const space = (n: number) => n * 4;
