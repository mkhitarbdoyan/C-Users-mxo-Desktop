import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type NativeGoogleIdTokenResult = {
  idToken: string;
  email?: string | null;
  name?: string | null;
};

function getExtra(): Record<string, unknown> {
  const extra = Constants.expoConfig?.extra;
  return extra && typeof extra === 'object' ? (extra as Record<string, unknown>) : {};
}

/** Web OAuth client ID — required by the native SDK to mint an ID token for our API. */
export function getGoogleWebClientId(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (fromEnv) return fromEnv;
  const extra = getExtra().googleWebClientId;
  return typeof extra === 'string' ? extra.trim() : '';
}

export function getGoogleIosClientId(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (fromEnv) return fromEnv;
  const extra = getExtra().googleIosClientId;
  return typeof extra === 'string' ? extra.trim() : '';
}

/** True when we can attempt the native Google Sign-In SDK (not Expo Go / web). */
export function canUseNativeGoogleSignIn(): boolean {
  if (Platform.OS === 'web') return false;
  // Expo Go cannot load custom native modules.
  if (Constants.appOwnership === 'expo') return false;
  return Boolean(getGoogleWebClientId());
}

let configured = false;

async function ensureConfigured(): Promise<typeof import('@react-native-google-signin/google-signin')> {
  const mod = await import('@react-native-google-signin/google-signin');
  if (!configured) {
    const webClientId = getGoogleWebClientId();
    if (!webClientId) {
      throw new Error(
        'Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID. Add your Google Web client ID to .env for native Sign-In.'
      );
    }
    mod.GoogleSignin.configure({
      webClientId,
      iosClientId: getGoogleIosClientId() || undefined,
      offlineAccess: false,
      scopes: ['openid', 'profile', 'email'],
    });
    configured = true;
  }
  return mod;
}

/**
 * Native Google Sign-In → Google ID token for `POST /api/auth/google/id-token`.
 * Requires a development / production build (not Expo Go).
 */
export async function signInWithNativeGoogle(): Promise<NativeGoogleIdTokenResult> {
  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } =
    await ensureConfigured();

  try {
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }

    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) {
      throw new Error('Google sign-in was cancelled');
    }

    const idToken = response.data.idToken;
    if (!idToken) {
      throw new Error(
        'Google did not return an ID token. Confirm EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is a Web client ID.'
      );
    }

    return {
      idToken,
      email: response.data.user.email,
      name: response.data.user.name,
    };
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) {
        throw new Error('Google sign-in is already in progress');
      }
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play Services are missing or out of date on this device');
      }
      // SIGN_IN_CANCELLED exists on some versions of the SDK.
      if (String(error.code).includes('CANCEL') || error.code === 'SIGN_IN_CANCELLED') {
        throw new Error('Google sign-in was cancelled');
      }
    }
    throw error instanceof Error ? error : new Error('Google sign-in failed');
  }
}

/** Best-effort native session clear (ignore failures when module unavailable). */
export async function signOutNativeGoogle(): Promise<void> {
  if (!canUseNativeGoogleSignIn()) return;
  try {
    const { GoogleSignin } = await ensureConfigured();
    await GoogleSignin.signOut();
  } catch {
    // ignore — local JWT logout still proceeds
  }
}
