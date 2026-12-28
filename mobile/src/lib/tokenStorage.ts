import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { AuthUserDto } from '@finlo/shared';

import { clearLedgerSnapshots } from './ledgerSnapshotCache';

const AUTH_TOKEN_KEY = 'finlo_session_token';
const AUTH_USER_KEY = 'finlo_cached_user';

export async function getStoredToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_KEY) : null;
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function saveStoredToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function getStoredUser(): Promise<AuthUserDto | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(AUTH_USER_KEY)
          : null
        : await SecureStore.getItemAsync(AUTH_USER_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as AuthUserDto;
  } catch {
    return null;
  }
}

export async function saveStoredUser(user: AuthUserDto): Promise<void> {
  const serialized = JSON.stringify(user);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(AUTH_USER_KEY, serialized);
      }
      return;
    }
    await SecureStore.setItemAsync(AUTH_USER_KEY, serialized, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // Non-fatal cache write error
  }
}

export async function clearStoredToken(): Promise<void> {
  void clearLedgerSnapshots();
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(AUTH_TOKEN_KEY);
        window.localStorage.removeItem(AUTH_USER_KEY);
      }
    } catch {
      // Ignore web storage clear errors
    }
    return;
  }
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(AUTH_TOKEN_KEY),
      SecureStore.deleteItemAsync(AUTH_USER_KEY),
    ]);
  } catch {
    // Ignore storage clear errors during logout cleanup
  }
}
