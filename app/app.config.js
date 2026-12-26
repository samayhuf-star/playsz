/** Playsz OneSignal App ID. An explicit non-PENDING env value overrides it. */
const ONESIGNAL_APP_ID = '09e2e27b-cd50-451f-bba2-a0d2c0d2136c';

// Adds the AdMob + Firebase native config for Android builds only; iOS config is unchanged.
const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~2248813136';
const ANDROID_VERSION_CODE = 2;
const ANDROID_VERSION_NAME = '1.1.0';

module.exports = ({ config }) => {
  const fromEnv = (process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID ?? '').trim();
  const useEnv = fromEnv && fromEnv.toUpperCase() !== 'PENDING';
  const next = {
    ...config,
    extra: {
      ...config.extra,
      oneSignalAppId: useEnv ? fromEnv : ONESIGNAL_APP_ID,
    },
  };
  if (process.env.EAS_BUILD_PLATFORM !== 'ios') {
    next.version = ANDROID_VERSION_NAME;
    next.plugins = [
      ...(next.plugins || []),
      ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }],
      '@react-native-firebase/app',
    ];
    next.android = {
      ...next.android,
      versionCode: ANDROID_VERSION_CODE,
      googleServicesFile: './google-services.json',
      permissions: [...new Set([...(next.android?.permissions || []), 'com.google.android.gms.permission.AD_ID'])],
    };
  }
  return next;
};
