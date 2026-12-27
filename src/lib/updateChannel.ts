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

/** Switches channel, downloads that channel's latest update and restarts. Returns false if there is nothing to load.
 *  If the channel gives an error the phone goes back to the one it was on: a phone left on a channel that does not
 *  answer drops every update it has and stays on the build from the store. */
export async function switchChannel(ch: Channel): Promise<boolean> {
  if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return false;
  const before = await getSavedChannel();
  try {
    Updates.setUpdateRequestHeadersOverride({ 'expo-channel-name': ch });
    const r = await Updates.fetchUpdateAsync();
    if (!r.isNew && ch !== 'production') { Updates.setUpdateRequestHeadersOverride({ 'expo-channel-name': before }); return false; }
    await AsyncStorage.setItem(KEY, ch);
    await Updates.reloadAsync();
    return true;
  } catch (e) {
    Updates.setUpdateRequestHeadersOverride({ 'expo-channel-name': before });
    throw e;
  }
}

export const currentUpdateInfo = () => ({
  channel: Updates.channel,
  updateId: Updates.updateId,
  createdAt: Updates.createdAt?.toISOString() ?? null,
  embedded: Updates.isEmbeddedLaunch,
});
