import '../global.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { store, type AppDispatch, type RootState } from '../src/store';
import { useGoogleNativeLoginMutation, useLazyGetSessionQuery } from '../src/store/authApi';
import { setAuthenticated, setUnauthenticated } from '../src/store/authSlice';
import { consumeWebGoogleIdTokenFromHash } from '../src/lib/googleAuth';
import { showToast } from '../src/store/toastSlice';
import { ledgerApi } from '../src/store/ledgerApi';
import {
  loadStoredFontScale,
  loadStoredTheme,
  setFontScale,
  setThemeMode,
} from '../src/store/uiSlice';
import {
  clearStoredToken,
  getStoredToken,
  getStoredUser,
  saveStoredToken,
  saveStoredUser,
} from '../src/lib/tokenStorage';
import { loadLedgerSnapshots } from '../src/lib/ledgerSnapshotCache';
import { useAuthGuard } from '../src/hooks/useAuthGuard';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { AnimatedFinloSplash } from '../src/components/AnimatedFinloSplash';
import { RightSidebarDrawer } from '../src/components/RightSidebarDrawer';
import { NotificationsSheet } from '../src/components/NotificationsSheet';
import { ToastHost } from '../src/components/ToastHost';

function AuthBootstrapGate(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.auth.status);
  const themeMode = useSelector((state: RootState) => state.ui.themeMode);
  const { setColorScheme } = useColorScheme();
  const setColorSchemeRef = useRef(setColorScheme);
  setColorSchemeRef.current = setColorScheme;

  const { width: windowWidth } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && windowWidth >= 520;
  const [fetchSession] = useLazyGetSessionQuery();
  const [googleNativeLogin] = useGoogleNativeLoginMutation();
  const [isSplashDone, setIsSplashDone] = useState(false);
  const hasBootstrappedRef = useRef(false);

  const handleSplashComplete = useCallback(() => {
    setIsSplashDone(true);
  }, []);

  useAuthGuard();

  useEffect(() => {
    if (hasBootstrappedRef.current) {
      return;
    }
    hasBootstrappedRef.current = true;

    async function bootstrap(): Promise<void> {
      const [savedTheme, savedFontScale, token, cachedUser, snapshots] = await Promise.all([
        loadStoredTheme(),
        loadStoredFontScale(),
        getStoredToken(),
        getStoredUser(),
        loadLedgerSnapshots(),
      ]);

      dispatch(setThemeMode(savedTheme));
      dispatch(setFontScale(savedFontScale));
      setColorSchemeRef.current(savedTheme);

      // Complete Web/iPhone PWA Google Sign-In redirect if returning with #id_token=...
      const webGoogleIdToken = consumeWebGoogleIdTokenFromHash();
      if (webGoogleIdToken) {
        try {
          const authRes = await googleNativeLogin({ idToken: webGoogleIdToken }).unwrap();
          await Promise.all([
            saveStoredToken(authRes.data.token),
            saveStoredUser(authRes.data.user),
          ]);
          dispatch(ledgerApi.util.prefetch('getDashboard', undefined, { force: true }));
          dispatch(ledgerApi.util.prefetch('getWallets', undefined, { force: true }));
          dispatch(ledgerApi.util.prefetch('getTransactions', { limit: 50 }, { force: true }));
          dispatch(setAuthenticated(authRes.data.user));
          dispatch(showToast({ variant: 'success', message: 'Signed in with Google' }));
          return;
        } catch {
          dispatch(
            showToast({ variant: 'error', message: 'Google sign-in failed. Please try again.' })
          );
        }
      }

      if (!token) {
        dispatch(setUnauthenticated());
        return;
      }

      // Hydrate RTK Query cache from local disk snapshots for 0ms instant Home & Hisab render
      if (snapshots.dashboard) {
        void dispatch(ledgerApi.util.upsertQueryData('getDashboard', undefined, snapshots.dashboard));
      }
      if (snapshots.wallets) {
        void dispatch(ledgerApi.util.upsertQueryData('getWallets', undefined, snapshots.wallets));
      }
      if (snapshots.transactions) {
        void dispatch(
          ledgerApi.util.upsertQueryData('getTransactions', { limit: 50 }, snapshots.transactions)
        );
      }

      // Silently revalidate fresh data from server in parallel while splash plays
      dispatch(ledgerApi.util.prefetch('getDashboard', undefined, { force: true }));
      dispatch(ledgerApi.util.prefetch('getWallets', undefined, { force: true }));
      dispatch(ledgerApi.util.prefetch('getTransactions', { limit: 50 }, { force: true }));

      if (cachedUser) {
        dispatch(setAuthenticated(cachedUser));
      }

      try {
        const response = await fetchSession().unwrap();
        await saveStoredUser(response.data.user);
        dispatch(setAuthenticated(response.data.user));
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'status' in err
            ? (err as { status?: unknown }).status
            : undefined;

        // Only sign out on genuine 401 invalid session; keep user signed in across offline/network blips
        if (statusCode === 401 || !cachedUser) {
          await clearStoredToken();
          dispatch(setUnauthenticated());
        }
      }
    }

    void bootstrap();
  }, [dispatch, fetchSession, googleNativeLogin]);

  if (status === 'bootstrapping' || !isSplashDone) {
    return (
      <>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <AnimatedFinloSplash onAnimationComplete={handleSplashComplete} />
      </>
    );
  }

  return (
    <View
      className={
        isWideWeb
          ? 'flex-1 items-center bg-surface-muted dark:bg-slate-950'
          : 'flex-1 bg-surface-muted dark:bg-slate-950'
      }
    >
      <View
        style={isWideWeb ? { width: '100%', maxWidth: 460, flex: 1 } : { flex: 1, width: '100%' }}
        className={
          isWideWeb
            ? 'overflow-hidden border-x border-surface-border bg-surface-muted dark:border-slate-800 dark:bg-slate-950'
            : 'flex-1'
        }
      >
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
          }}
        />
        {status === 'authenticated' ? (
          <>
            <RightSidebarDrawer />
            <NotificationsSheet />
          </>
        ) : null}
        <ToastHost />
      </View>
    </View>
  );
}

export default function RootLayout(): JSX.Element {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <Provider store={store}>
          <AuthBootstrapGate />
        </Provider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
