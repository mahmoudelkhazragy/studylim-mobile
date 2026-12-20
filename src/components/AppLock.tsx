import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { colors } from '@/lib/theme';
import { Button, Icon, T } from './ui';

const KEY = 'studylim.appLock';
const LOCK_AFTER_MS = 60_000; // re-lock after a minute in the background

interface LockCtx { enabled: boolean; available: boolean; setEnabled: (v: boolean) => Promise<boolean> }
const Ctx = createContext<LockCtx>({ enabled: false, available: false, setEnabled: async () => false });
export const useAppLock = () => useContext(Ctx);

export function AppLockProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [available, setAvailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const bgAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'افتح StudyLim', cancelLabel: 'إلغاء', disableDeviceFallback: false });
    if (r.success) setLocked(false);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    (async () => {
      const hw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = hw && (await LocalAuthentication.isEnrolledAsync());
      setAvailable(enrolled);
      const on = (await AsyncStorage.getItem(KEY)) === '1' && enrolled;
      setEnabledState(on);
      if (on) { setLocked(true); unlock(); }
    })().catch(() => undefined);
  }, [unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') bgAt.current = Date.now();
      if (st === 'active' && enabled && bgAt.current && Date.now() - bgAt.current > LOCK_AFTER_MS) { setLocked(true); unlock(); }
    });
    return () => sub.remove();
  }, [enabled, unlock]);

  const setEnabled = async (v: boolean) => {
    if (v) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'تأكيد تفعيل القفل' });
      if (!r.success) return false;
    }
    await AsyncStorage.setItem(KEY, v ? '1' : '0');
    setEnabledState(v);
    return true;
  };

  return (
    <Ctx.Provider value={{ enabled, available, setEnabled }}>
      {children}
      {locked ? (
        <View style={[StyleSheet.absoluteFill, s.lock]}>
          <View style={s.icon}><Icon name="lock-closed" size={34} color="#fff" /></View>
          <T w="bold" size={20} color="#fff">StudyLim مقفول</T>
          <T size={14} color="rgba(255,255,255,0.8)">استخدم البصمة أو قفل الشاشة للدخول</T>
          <Button title="فتح" icon="finger-print" onPress={unlock} variant="soft" style={{ marginTop: 12, minWidth: 180 }} />
        </View>
      ) : null}
    </Ctx.Provider>
  );
}

const s = StyleSheet.create({
  lock: { backgroundColor: colors.brandDark, alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 100 },
  icon: { width: 76, height: 76, borderRadius: 38, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
