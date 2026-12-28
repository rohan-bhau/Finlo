import { mobileEnv } from '../config/env';

interface RtkErrorShape {
  status?: number | string;
  data?: {
    error?: {
      message?: string;
      details?: Record<string, string[]>;
    };
  };
  error?: string;
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err !== 'object' || err === null) {
    return fallback;
  }
  const e = err as RtkErrorShape;

  if (e.status === 'FETCH_ERROR') {
    return `Cannot reach server (${mobileEnv.EXPO_PUBLIC_API_URL}). Check Wi-Fi and server.`;
  }

  const serverMessage = e.data?.error?.message;
  if (typeof serverMessage === 'string' && serverMessage.length > 0) {
    return serverMessage;
  }

  if (typeof e.status === 'number') {
    return `${fallback} (HTTP ${e.status})`;
  }

  return fallback;
}
