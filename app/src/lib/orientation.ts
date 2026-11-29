import { Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';

import type { DefaultOrientation } from '@/lib/profile';

/** Applies the onboarding "default orientation" while the player is open. */
export async function applyPlayerOrientation(choice: DefaultOrientation): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (choice === 'landscape') {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    } else if (choice === 'portrait') {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    } else {
      await ScreenOrientation.unlockAsync();
    }
  } catch {
    // Orientation is a preference, never an error for the viewer.
  }
}

/** The rest of the app follows the device again once the player closes. */
export async function releasePlayerOrientation(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await ScreenOrientation.unlockAsync();
  } catch {
    // ignore
  }
}
