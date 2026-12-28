import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type {
  ApiSuccessResponse,
  DashboardSummaryDto,
  TransactionDto,
  WalletDto,
} from '@finlo/shared';

const DASHBOARD_KEY = 'finlo_cache_dashboard';
const WALLETS_KEY = 'finlo_cache_wallets';
const TRANSACTIONS_KEY = 'finlo_cache_tx_50';

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    const serialized = JSON.stringify(value);
    // Keep SecureStore values compact so Android keystore never hits size limits
    if (Platform.OS !== 'web' && serialized.length > 60_000) {
      return;
    }
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, serialized);
      }
      return;
    }
    await SecureStore.setItemAsync(key, serialized);
  } catch {
    // Non-fatal cache write error
  }
}

export interface LocalLedgerSnapshots {
  dashboard: ApiSuccessResponse<DashboardSummaryDto> | null;
  wallets: ApiSuccessResponse<{ wallets: WalletDto[] }> | null;
  transactions: ApiSuccessResponse<{ items: TransactionDto[]; nextCursor: string | null }> | null;
}

export async function loadLedgerSnapshots(): Promise<LocalLedgerSnapshots> {
  const [dashboard, wallets, transactions] = await Promise.all([
    readJson<ApiSuccessResponse<DashboardSummaryDto>>(DASHBOARD_KEY),
    readJson<ApiSuccessResponse<{ wallets: WalletDto[] }>>(WALLETS_KEY),
    readJson<ApiSuccessResponse<{ items: TransactionDto[]; nextCursor: string | null }>>(
      TRANSACTIONS_KEY
    ),
  ]);
  return { dashboard, wallets, transactions };
}

export function saveDashboardSnapshot(data: ApiSuccessResponse<DashboardSummaryDto>): void {
  void writeJson(DASHBOARD_KEY, data);
}

export function saveWalletsSnapshot(data: ApiSuccessResponse<{ wallets: WalletDto[] }>): void {
  void writeJson(WALLETS_KEY, data);
}

export function saveTransactionsSnapshot(
  data: ApiSuccessResponse<{ items: TransactionDto[]; nextCursor: string | null }>
): void {
  const compact: ApiSuccessResponse<{ items: TransactionDto[]; nextCursor: string | null }> = {
    success: true,
    data: {
      items: data.data.items.slice(0, 30),
      nextCursor: data.data.nextCursor,
    },
  };
  void writeJson(TRANSACTIONS_KEY, compact);
}

export async function clearLedgerSnapshots(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(DASHBOARD_KEY);
        window.localStorage.removeItem(WALLETS_KEY);
        window.localStorage.removeItem(TRANSACTIONS_KEY);
      }
      return;
    }
    await Promise.all([
      SecureStore.deleteItemAsync(DASHBOARD_KEY),
      SecureStore.deleteItemAsync(WALLETS_KEY),
      SecureStore.deleteItemAsync(TRANSACTIONS_KEY),
    ]);
  } catch {
    // Ignore cleanup errors
  }
}
