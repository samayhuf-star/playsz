import { Platform } from 'react-native';
import Constants from 'expo-constants';

import { resolveOneSignalAppId } from '@/lib/onesignal-id';

let started = false;
let starting = false;

export function currentOneSignalAppId(): string {
  const extra = Constants.expoConfig?.extra?.oneSignalAppId;
  return resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, extra);
}

/**
 * Starts OneSignal when a real App ID is configured.
 * A missing id, a blank id, or PENDING does nothing. A missing native module does nothing.
 */
export function initOneSignal(): void {
  if (started || starting || Platform.OS === 'web') return;
  const appId = currentOneSignalAppId();
  if (!appId) return;
  starting = true;
  void startOneSignal(appId);
}

async function startOneSignal(appId: string): Promise<void> {
  try {
    const { OneSignal } = await import('react-native-onesignal');
    OneSignal.initialize(appId);
    started = true;
  } catch {
    starting = false;
    // Expo Go has no OneSignal native module. Push stays off.
  }
}
