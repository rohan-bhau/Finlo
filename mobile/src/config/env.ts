import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { z } from 'zod';

const mobileEnvSchema = z.object({
  EXPO_PUBLIC_API_URL: z.string().url('EXPO_PUBLIC_API_URL must be a valid URL'),
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: z.string().min(1).optional(),
});

const parsed = mobileEnvSchema.safeParse({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
});

if (!parsed.success) {
  throw new Error(
    `Missing required mobile environment variable: ${parsed.error.issues
      .map((i) => i.message)
      .join(', ')}`
  );
}

// On a physical phone running Expo Go, localhost refers to the phone itself.
// Resolve localhost/127.0.0.1 to the Metro dev server's LAN host so API calls reach the PC.
function resolveApiUrl(rawUrl: string): string {
  if (Platform.OS === 'web') {
    return rawUrl;
  }

  try {
    const url = new URL(rawUrl);
    if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      return rawUrl;
    }

    const hostUri =
      Constants.expoConfig?.hostUri ??
      (Constants as unknown as { manifest2?: { extra?: { expoClient?: { hostUri?: string } } } })
        .manifest2?.extra?.expoClient?.hostUri;

    const lanHost = hostUri?.split(':')[0];
    if (lanHost && lanHost !== 'localhost' && lanHost !== '127.0.0.1') {
      url.hostname = lanHost;
      return url.toString().replace(/\/$/, '');
    }
  } catch {
    return rawUrl;
  }

  return rawUrl;
}

export const mobileEnv = Object.freeze({
  EXPO_PUBLIC_API_URL: resolveApiUrl(parsed.data.EXPO_PUBLIC_API_URL),
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: parsed.data.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});
