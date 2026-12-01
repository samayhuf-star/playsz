/** Reads the OneSignal App ID from the environment. PENDING keeps push off. */
module.exports = ({ config }) => {
  const fromEnv = (process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID ?? '').trim();
  return {
    ...config,
    extra: {
      ...config.extra,
      oneSignalAppId: fromEnv || 'PENDING',
    },
  };
};
