import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

export type PushPermission = 'granted' | 'denied' | 'blocked' | 'undetermined';

// Android 13+ shows the system prompt only after a channel exists.
async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('breaking', {
    name: 'Breaking news',
    // eslint-disable-next-line import/namespace -- exported enum; the lint plugin misses re-exports
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export async function getPushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'blocked';
    const p = window.Notification.permission;
    return p === 'default' ? 'undetermined' : p === 'granted' ? 'granted' : 'blocked';
  }
  const res = await Notifications.getPermissionsAsync();
  if (res.granted) return 'granted';
  if (res.status === 'undetermined') return 'undetermined';
  return res.canAskAgain ? 'denied' : 'blocked';
}

/**
 * Shows the system permission prompt. Call only after the user has tapped
 * "Allow" on our own pre-prompt (never at launch).
 * Backend phase: on success, fetch the Expo push token and save it to Supabase.
 */
export async function requestPushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'blocked';
    const p = await window.Notification.requestPermission();
    return p === 'granted' ? 'granted' : 'blocked';
  }
  await ensureChannel();
  const res = await Notifications.requestPermissionsAsync();
  if (res.granted) return 'granted';
  return res.canAskAgain ? 'denied' : 'blocked';
}

export function openSystemSettings() {
  if (Platform.OS !== 'web') Linking.openSettings();
}
