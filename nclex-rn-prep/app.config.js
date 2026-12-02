/**
 * Dynamic Expo config so Google Sign-In can read client IDs / iOS URL scheme from env.
 * Prefer EXPO_PUBLIC_* vars from `.env` (see `.env.example`).
 *
 * EAS Build: after `npx eas-cli login` and `npx eas-cli init`, Expo writes
 * `extra.eas.projectId` (and usually `owner`) into the static config. Keep those
 * values when present so preview builds stay linked to the Expo project.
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

const existingExtra = appJson.expo.extra || {};
const existingEas = existingExtra.eas || {};

module.exports = {
  expo: {
    ...appJson.expo,
    // Stable identifiers for EAS / store builds (do not change casually).
    ios: {
      ...appJson.expo.ios,
      bundleIdentifier: appJson.expo.ios?.bundleIdentifier || 'com.nclexrnprep.app',
      buildNumber: appJson.expo.ios?.buildNumber || '1',
      supportsTablet: appJson.expo.ios?.supportsTablet ?? true,
    },
    android: {
      ...appJson.expo.android,
      package: appJson.expo.android?.package || 'com.nclexrnprep.app',
      versionCode: appJson.expo.android?.versionCode || 1,
    },
    plugins,
    // Preserve owner / projectId once `eas init` writes them into app.json.
    ...(appJson.expo.owner ? { owner: appJson.expo.owner } : {}),
    extra: {
      ...existingExtra,
      eas: {
        ...existingEas,
        // Filled by: npx eas-cli init  (do not invent a UUID here)
        ...(existingEas.projectId ? { projectId: existingEas.projectId } : {}),
      },
      googleWebClientId: webClientId,
      googleIosClientId: iosClientId,
    },
  },
};
