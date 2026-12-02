import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import {
  apiRequest,
  clearStoredToken,
  getApiBaseUrl,
  getStoredToken,
  setStoredToken,
} from '@/lib/api/client';
import type { AuthRepository } from '@/lib/auth/AuthRepository';
import {
  canUseNativeGoogleSignIn,
  signInWithNativeGoogle,
  signOutNativeGoogle,
} from '@/lib/auth/googleNativeSignIn';
import type { AuthSession, AuthUser, LoginInput, RegisterInput } from '@/types';

WebBrowser.maybeCompleteAuthSession();

const SESSION_KEY = '@nclex_rn_prep/auth_session_v1';

type ApiUser = {
  id: string;
  email: string;
  name: string;
  provider?: 'email' | 'google';
};

type ApiAuthResponse = { token: string; user: ApiUser };

function toAuthUser(user: ApiUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    provider: user.provider ?? 'email',
  };
}

function toSession(token: string, user: ApiUser): AuthSession {
  return {
    token,
    user: toAuthUser(user),
    createdAt: new Date().toISOString(),
  };
}

async function persistSession(session: AuthSession): Promise<void> {
  await setStoredToken(session.token);
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function parseQueryParam(url: string, key: string): string | null {
  try {
    const parsed = Linking.parse(url);
    const value = parsed.queryParams?.[key];
    if (typeof value === 'string') return value;
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  } catch {
    // fall through
  }
  const match = new RegExp(`[?&#]${key}=([^&#]*)`).exec(url);
  return match ? decodeURIComponent(match[1]) : null;
}

/** Exchange a Google ID token for our API session (native Sign-In path). */
export async function exchangeGoogleIdToken(idToken: string): Promise<AuthSession> {
  const data = await apiRequest<ApiAuthResponse>('/api/auth/google/id-token', {
    method: 'POST',
    body: { idToken },
    skipAuth: true,
  });
  const session = toSession(data.token, data.user);
  await persistSession(session);
  return session;
}

async function signInWithGoogleBrowser(): Promise<AuthSession> {
  const redirectUri = Linking.createURL('auth/google');
  const start = await apiRequest<{ authorizationUrl: string }>(
    `/api/auth/google?redirect_uri=${encodeURIComponent(redirectUri)}`,
    { skipAuth: true }
  );

  const result = await WebBrowser.openAuthSessionAsync(start.authorizationUrl, redirectUri);
  if (result.type !== 'success' || !('url' in result) || !result.url) {
    throw new Error('Google sign-in was cancelled');
  }

  const oauthError = parseQueryParam(result.url, 'error');
  if (oauthError) {
    throw new Error(oauthError);
  }

  const token = parseQueryParam(result.url, 'token');
  if (!token) {
    throw new Error('Google sign-in did not return a session token');
  }

  const data = await apiRequest<ApiAuthResponse>('/api/auth/session', {
    method: 'POST',
    body: { token },
    skipAuth: true,
  });
  const session = toSession(data.token, data.user);
  await persistSession(session);
  return session;
}

export function createApiAuthRepository(): AuthRepository {
  return {
    async getSession() {
      try {
        const token = await getStoredToken();
        if (!token) return null;
        try {
          const me = await apiRequest<ApiUser>('/api/users/me', { token });
          const session = toSession(token, me);
          await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
          return session;
        } catch {
          const raw = await AsyncStorage.getItem(SESSION_KEY);
          if (!raw) return null;
          const cached = JSON.parse(raw) as AuthSession;
          if (!cached?.user?.id || !cached.token) return null;
          return cached;
        }
      } catch {
        return null;
      }
    },

    async register(input: RegisterInput) {
      const data = await apiRequest<ApiAuthResponse>('/api/auth/register', {
        method: 'POST',
        body: {
          name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          password: input.password,
        },
        skipAuth: true,
      });
      const session = toSession(data.token, data.user);
      await persistSession(session);
      return session;
    },

    async login(input: LoginInput) {
      const data = await apiRequest<ApiAuthResponse>('/api/auth/login', {
        method: 'POST',
        body: {
          email: input.email.trim().toLowerCase(),
          password: input.password,
        },
        skipAuth: true,
      });
      const session = toSession(data.token, data.user);
      await persistSession(session);
      return session;
    },

    async signInWithGoogle() {
      // Prefer native SDK → POST /api/auth/google/id-token on iOS/Android dev builds.
      // Fall back to browser OAuth on web / Expo Go / missing native client config.
      if (canUseNativeGoogleSignIn()) {
        const { idToken } = await signInWithNativeGoogle();
        return exchangeGoogleIdToken(idToken);
      }

      if (Platform.OS !== 'web' && process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim()) {
        // Client ID is set but we're in Expo Go — native module unavailable.
        // Browser OAuth still works for local testing.
      }

      return signInWithGoogleBrowser();
    },

    async logout() {
      await signOutNativeGoogle();
      await clearStoredToken();
      await AsyncStorage.removeItem(SESSION_KEY);
    },
  };
}

/** Exposed for diagnostics / tests. */
export function __getApiBaseUrlForAuth() {
  return getApiBaseUrl();
}
