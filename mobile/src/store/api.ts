import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { mobileEnv } from '../config/env';
import { clearStoredToken, getStoredToken } from '../lib/tokenStorage';
import { setUnauthenticated } from './authSlice';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${mobileEnv.EXPO_PUBLIC_API_URL}/api`,
  prepareHeaders: async (headers) => {
    const token = await getStoredToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    headers.set('Accept', 'application/json');
    return headers;
  },
});

function isRetryableGetError(error: FetchBaseQueryError): boolean {
  if (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR') {
    return true;
  }
  return typeof error.status === 'number' && error.status >= 500 && error.status <= 504;
}

function isGetRequest(args: string | FetchArgs): boolean {
  if (typeof args === 'string') return true;
  return !args.method || args.method.toUpperCase() === 'GET';
}

const baseQueryWithAuthGuard: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  // Auto-retry transient network / 5xx blips for safe GET requests
  if (result.error && isGetRequest(args) && isRetryableGetError(result.error)) {
    for (const delayMs of [600, 1500]) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      result = await rawBaseQuery(args, api, extraOptions);
      if (!result.error || !isRetryableGetError(result.error)) {
        break;
      }
    }
  }

  if (result.error && result.error.status === 401) {
    await clearStoredToken();
    api.dispatch(setUnauthenticated());
    api.dispatch(baseApi.util.resetApiState());
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: 'finloApi',
  baseQuery: baseQueryWithAuthGuard,
  // Keep cached queries warm across screen transitions for instant navigation
  keepUnusedDataFor: 1800,
  refetchOnReconnect: true,
  tagTypes: ['Session', 'Wallets', 'Categories', 'Transactions', 'Months', 'Charges', 'Budgets', 'Hawlats'],
  endpoints: () => ({}),
});
