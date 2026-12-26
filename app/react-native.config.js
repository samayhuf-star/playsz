// Ads and Firebase Analytics are Android-only (Android is free with ads; iOS keeps its subscription paywall untouched).
// Excluding these native modules from iOS autolinking keeps the iOS binary exactly as before.
module.exports = {
  dependencies: {
    'react-native-google-mobile-ads': { platforms: { ios: null } },
    '@react-native-firebase/app': { platforms: { ios: null } },
    '@react-native-firebase/analytics': { platforms: { ios: null } },
  },
};
