import { Platform, TurboModuleRegistry } from 'react-native';
import { mobileEnv } from '../config/env';

export interface NativeGoogleSignInResult {
  idToken: string | null;
  cancelled: boolean;
  error?: string;
}

interface GoogleSigninModuleShape {
  GoogleSignin: {
    configure: (options: { webClientId: string; offlineAccess?: boolean }) => void;
    hasPlayServices: (options?: { showPlayServicesUpdateDialog?: boolean }) => Promise<boolean>;
    signIn: () => Promise<{
      type?: string;
      data?: { idToken?: string | null } | null;
      idToken?: string | null;
    }>;
  };
  statusCodes?: {
    SIGN_IN_CANCELLED?: string;
    IN_PROGRESS?: string;
    PLAY_SERVICES_NOT_AVAILABLE?: string;
  };
}

let configured = false;

function loadNativeGoogleModule(): GoogleSigninModuleShape | null {
  if (Platform.OS === 'web') {
    return null;
  }

  // Check with non-throwing TurboModuleRegistry.get first so Expo Go never triggers a RedBox
  if (!TurboModuleRegistry.get('RNGoogleSignin')) {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-google-signin/google-signin') as GoogleSigninModuleShape;
    if (!mod?.GoogleSignin?.signIn) {
      return null;
    }
    return mod;
  } catch {
    return null;
  }
}

export function consumeWebGoogleIdTokenFromHash(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  const hash = window.location.hash;
  if (!hash || !hash.includes('id_token=')) {
    return null;
  }
  const params = new URLSearchParams(hash.slice(1));
  const idToken = params.get('id_token');
  // Clear token from URL bar immediately
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return idToken && idToken.length > 20 ? idToken : null;
}

export async function signInWithNativeGoogle(): Promise<NativeGoogleSignInResult> {
  const webClientId = mobileEnv.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (!webClientId) {
      return {
        idToken: null,
        cancelled: false,
        error: 'Google sign-in is not configured for web yet. Sign in with Email + OTP.',
      };
    }
    const redirectUri = window.location.origin;
    const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const authUrl =
      'https://accounts.google.com/o/oauth2/v2/auth' +
      `?client_id=${encodeURIComponent(webClientId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      '&response_type=id_token' +
      '&scope=openid%20email%20profile' +
      `&nonce=${encodeURIComponent(nonce)}` +
      '&prompt=select_account';
    window.location.assign(authUrl);
    return { idToken: null, cancelled: true };
  }

  const mod = loadNativeGoogleModule();
  if (!mod) {
    return {
      idToken: null,
      cancelled: false,
      error:
        'In-app Google account picker requires a Development Build / APK. In Expo Go, sign in with Email + OTP.',
    };
  }

  if (!webClientId) {
    return {
      idToken: null,
      cancelled: false,
      error: 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not configured in mobile/.env.',
    };
  }

  try {
    if (!configured) {
      mod.GoogleSignin.configure({
        webClientId,
        offlineAccess: false,
      });
      configured = true;
    }

    if (Platform.OS === 'android') {
      await mod.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }

    const response = await mod.GoogleSignin.signIn();
    if (response?.type === 'cancelled') {
      return { idToken: null, cancelled: true };
    }

    const idToken = response?.data?.idToken ?? response?.idToken ?? null;
    if (!idToken) {
      return {
        idToken: null,
        cancelled: false,
        error: 'Google did not return an ID token. Check your Web Client ID and SHA-1 fingerprint.',
      };
    }

    return { idToken, cancelled: false };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (code && code === mod.statusCodes?.SIGN_IN_CANCELLED) {
      return { idToken: null, cancelled: true };
    }

    if (code && code === mod.statusCodes?.PLAY_SERVICES_NOT_AVAILABLE) {
      return {
        idToken: null,
        cancelled: false,
        error: 'Google Play Services is not available on this device.',
      };
    }

    return {
      idToken: null,
      cancelled: false,
      error: 'Google sign-in failed. Try again.',
    };
  }
}
