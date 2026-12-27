import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { mobileEnv } from '../config/env';

WebBrowser.maybeCompleteAuthSession();

export interface GoogleSignInResult {
  token: string | null;
  cancelled: boolean;
}

export async function signInWithGoogleOAuth(): Promise<GoogleSignInResult> {
  const callbackURL = Linking.createURL('auth-callback');
  const authUrl = `${mobileEnv.EXPO_PUBLIC_API_URL}/api/better-auth/sign-in/social?provider=google&callbackURL=${encodeURIComponent(callbackURL)}`;

  const result = await WebBrowser.openAuthSessionAsync(authUrl, callbackURL);
  if (result.type !== 'success' || !result.url) {
    return { token: null, cancelled: true };
  }

  const parsed = Linking.parse(result.url);
  const rawToken = parsed.queryParams?.token;
  const token = typeof rawToken === 'string' && rawToken.length > 0 ? rawToken : null;

  return { token, cancelled: false };
}
