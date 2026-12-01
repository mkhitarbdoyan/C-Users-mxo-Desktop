/**
 * Dynamic Expo config so Google Sign-In can read client IDs / iOS URL scheme from env.
 * Prefer EXPO_PUBLIC_* vars from `.env` (see `.env.example`).
 */
const appJson = require('./app.json');

function iosUrlSchemeFromClientId(iosClientId) {
  const id = iosClientId?.trim();
  if (!id) return null;
  // 123-abc.apps.googleusercontent.com → com.googleusercontent.apps.123-abc
  const match = /^([^.]+)\.apps\.googleusercontent\.com$/i.exec(id);
  return match ? `com.googleusercontent.apps.${match[1]}` : null;
}

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || '';
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || '';
const iosUrlScheme =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim() ||
  iosUrlSchemeFromClientId(iosClientId) ||
  // Placeholder keeps prebuild/config plugin valid until real iOS client IDs are set.
  'com.googleusercontent.apps.nclexrnprep-placeholder';

const plugins = (appJson.expo.plugins || []).filter((plugin) => {
  if (plugin === '@react-native-google-signin/google-signin') return false;
  if (Array.isArray(plugin) && plugin[0] === '@react-native-google-signin/google-signin') return false;
  return true;
});

plugins.push([
  '@react-native-google-signin/google-signin',
  {
    iosUrlScheme,
  },
]);

module.exports = {
  expo: {
    ...appJson.expo,
    ios: {
      ...appJson.expo.ios,
      bundleIdentifier: appJson.expo.ios?.bundleIdentifier || 'com.nclexrnprep.app',
    },
    android: {
      ...appJson.expo.android,
      package: appJson.expo.android?.package || 'com.nclexrnprep.app',
    },
    plugins,
    extra: {
      ...(appJson.expo.extra || {}),
      googleWebClientId: webClientId,
      googleIosClientId: iosClientId,
    },
  },
};
