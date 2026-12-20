import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, T, Tap } from '@/components/ui';
import { lang, LANGS, setLanguage, t, type Lang } from '@/lib/i18n';
import { writePrefs } from '@/lib/prefs';
import { colors, radius } from '@/lib/theme';

/** Language picker: shown once on first launch (welcome=1) and from Account → Language. */
export default function LanguageScreen() {
  const { welcome } = useLocalSearchParams<{ welcome?: string }>();
  const pick = async (code: Lang) => {
    if (code === lang) { writePrefs({ chosenLang: true }); if (router.canGoBack()) router.back(); else router.replace('/home'); return; }
    await setLanguage(code);
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingTop: welcome ? 70 : 20 }}>
      <Stack.Screen options={{ title: t('اللغة'), headerShown: !welcome }} />
      {welcome ? (
        <View style={{ alignItems: 'center', gap: 6, marginBottom: 12 }}>
          <View style={s.logo}><Icon name="globe-outline" size={36} color="#fff" /></View>
          <T w="bold" size={22}>StudyLim</T>
          <T size={14} color={colors.muted} style={{ textAlign: 'center' }}>اختر اللغة · Choose your language · Dilinizi seçin</T>
        </View>
      ) : null}
      {LANGS.map((l) => (
        <Tap key={l.code} onPress={() => pick(l.code)} style={[s.row, lang === l.code && { borderColor: colors.brand, backgroundColor: colors.selected }]}>
          <T w="semibold" size={16.5} style={{ flex: 1 }}>{l.label}</T>
          {lang === l.code ? <Icon name="checkmark-circle" size={24} color={colors.brand} /> : null}
        </Tap>
      ))}
      {welcome ? <Button title={t('متابعة')} onPress={() => pick(lang)} style={{ marginTop: 8 }} /> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border },
  logo: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
});
