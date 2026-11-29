// OneSignal push for optional new-feature news. Consent is required before the SDK sends or
// collects anything: the user opts in on the onboarding "Stay in the loop?" screen (or later in
// Settings) and the choice is stored on the device. Default is off. If no app id is configured
// (empty or PENDING) push is skipped entirely and the app runs normally.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { OneSignal } from 'react-native-onesignal';

const KEY = 'playsz:push-consent:v1';
let started = false;

function appId(): string {
  const id = (process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID ?? '').trim();
  return id && id.toUpperCase() !== 'PENDING' ? id : '';
}

export async function initPush(): Promise<void> {
  if (started || Platform.OS === 'web' || !appId()) return;
  try {
    OneSignal.setConsentRequired(true);
    OneSignal.initialize(appId());
    started = true;
    if ((await AsyncStorage.getItem(KEY)) === '1') OneSignal.setConsentGiven(true);
  } catch {
    // Push is optional: never block the player.
  }
}

export async function getPushConsent(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return false;
  }
}

/** Records the choice; only on "yes" is consent released and the iOS permission prompt shown. */
export async function setPushConsent(given: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, given ? '1' : '0');
    if (!started) await initPush();
    if (!started) return;
    OneSignal.setConsentGiven(given);
    if (given) await OneSignal.Notifications.requestPermission(true);
  } catch {
    // Ignore: push stays off.
  }
}
