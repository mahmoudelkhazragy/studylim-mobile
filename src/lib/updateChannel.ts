import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

/**
 * Testers can move their own phone to the "preview" update channel to try changes before the team.
 * Docs: https://docs.expo.dev/eas-update/override/ — the override replaces the build's channel header
 * and is applied on every launch, before the automatic update check.
 */
const KEY = 'studylim.updateChannel';
export type Channel = 'production' | 'preview';

export async function getSavedChannel(): Promise<Channel> {
  try { return ((await AsyncStorage.getItem(KEY)) as Channel) || 'production'; } catch { return 'production'; }
}

export async function applySavedUpdateChannel() {
  if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return;
  const ch = await getSavedChannel();
  if (ch !== 'production') {
    try { Updates.setUpdateRequestHeadersOverride({ 'expo-channel-name': ch }); } catch { /* older native build */ }
  }
}

/** Switches channel, downloads that channel's latest update and restarts. Returns false if there is nothing to load. */
export async function switchChannel(ch: Channel): Promise<boolean> {
  await AsyncStorage.setItem(KEY, ch);
  if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return false;
  Updates.setUpdateRequestHeadersOverride({ 'expo-channel-name': ch });
  const r = await Updates.fetchUpdateAsync();
  if (r.isNew || ch === 'production') { await Updates.reloadAsync(); return true; }
  return false;
}

export const currentUpdateInfo = () => ({
  channel: Updates.channel,
  updateId: Updates.updateId,
  createdAt: Updates.createdAt?.toISOString() ?? null,
  embedded: Updates.isEmbeddedLaunch,
});
