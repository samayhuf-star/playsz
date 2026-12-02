/** Playsz OneSignal App ID. An explicit non-PENDING env value overrides it. */
const ONESIGNAL_APP_ID = '09e2e27b-cd50-451f-bba2-a0d2c0d2136c';

module.exports = ({ config }) => {
  const fromEnv = (process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID ?? '').trim();
  const useEnv = fromEnv && fromEnv.toUpperCase() !== 'PENDING';
  return {
    ...config,
    extra: {
      ...config.extra,
      oneSignalAppId: useEnv ? fromEnv : ONESIGNAL_APP_ID,
    },
  };
};
