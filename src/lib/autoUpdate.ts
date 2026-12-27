import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Updates used to be looked for only when the app started from zero, and opened only on the start after that.
 * A phone that keeps the app in the background could stay on an old version for days.
 * Now it also looks on return to the app, and the new version opens by a tap or after the app was left for a while.
 */
const CHECK_EVERY = 5 * 60_000;
const LEFT_FOR = 10 * 60_000;
export const updatesWork = Platform.OS !== 'web' && !__DEV__ && Updates.isEnabled;

let lastCheck = 0;
async function lookForUpdate() {
  if (!updatesWork || Date.now() - lastCheck < CHECK_EVERY) return;
  lastCheck = Date.now();
  try {
    const found = await Updates.checkForUpdateAsync();
    if (found.isAvailable) await Updates.fetchUpdateAsync();
  } catch { /* offline: the next return to the app tries again */ }
}

/** Safe to open over the app when it was away long enough that nobody is in the middle of writing. */
export const shouldOpenNow = (pending: boolean, leftAt: number, now: number) => pending && leftAt > 0 && now - leftAt >= LEFT_FOR;

const open = () => { Updates.reloadAsync().catch(() => undefined); };

export function useAutoUpdate() {
  const { isUpdatePending } = Updates.useUpdates();
  const pending = useRef(false);
  useEffect(() => { pending.current = isUpdatePending; }, [isUpdatePending]);
  useEffect(() => {
    if (!updatesWork) return;
    let leftAt = 0;
    // The system's own check runs at start; this one is for the case where it was too slow or failed.
    const first = setTimeout(lookForUpdate, 8000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') { leftAt = Date.now(); return; }
      if (st !== 'active') return;
      if (shouldOpenNow(pending.current, leftAt, Date.now())) open(); else lookForUpdate();
      leftAt = 0;
    });
    return () => { clearTimeout(first); sub.remove(); };
  }, []);
  return { ready: updatesWork && isUpdatePending, apply: open };
}

/** Brings the newest version now. False when the phone already has it. */
export async function updateNow(): Promise<boolean> {
  if (!updatesWork) return false;
  const r = await Updates.fetchUpdateAsync();
  const found = r.isNew || (await Updates.checkForUpdateAsync()).isAvailable;
  if (found) await Updates.reloadAsync();
  return found;
}

export const runningVersionLabel = () => {
  const d = Updates.createdAt;
  if (!d) return 'الأصلية';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()}/${d.getMonth() + 1} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
