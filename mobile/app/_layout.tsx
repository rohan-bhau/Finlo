import '../global.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { store, type AppDispatch, type RootState } from '../src/store';
import { useLazyGetSessionQuery } from '../src/store/authApi';
import { setAuthenticated, setUnauthenticated } from '../src/store/authSlice';
import { ledgerApi } from '../src/store/ledgerApi';
import { phase3Api } from '../src/store/phase3Api';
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
  saveStoredUser,
} from '../src/lib/tokenStorage';
import { useAuthGuard } from '../src/hooks/useAuthGuard';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { AnimatedFinloSplash } from '../src/components/AnimatedFinloSplash';
import { RightSidebarDrawer } from '../src/components/RightSidebarDrawer';
import { NotificationsSheet } from '../src/components/NotificationsSheet';
import { ThemeTransitionOverlay } from '../src/components/ThemeTransitionOverlay';
import { ToastHost } from '../src/components/ToastHost';

function AuthBootstrapGate(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.auth.status);
  const themeMode = useSelector((state: RootState) => state.ui.themeMode);
  const { setColorScheme } = useColorScheme();
  const [fetchSession] = useLazyGetSessionQuery();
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
    let active = true;

    async function bootstrap(): Promise<void> {
      const [savedTheme, savedFontScale, token, cachedUser] = await Promise.all([
        loadStoredTheme(),
        loadStoredFontScale(),
        getStoredToken(),
        getStoredUser(),
      ]);

      if (active) {
        dispatch(setThemeMode(savedTheme));
        dispatch(setFontScale(savedFontScale));
        setColorScheme(savedTheme);
      }

      if (!token) {
        if (active) {
          dispatch(setUnauthenticated());
        }
        return;
      }

      // Immediately warm core data while splash plays so Home renders with zero wait
      dispatch(phase3Api.util.prefetch('getDashboard', undefined, { ifOlderThan: 600 }));
      dispatch(ledgerApi.util.prefetch('getWallets', undefined, { ifOlderThan: 600 }));
      dispatch(ledgerApi.util.prefetch('getTransactions', { limit: 50 }, { ifOlderThan: 600 }));

      if (cachedUser && active) {
        dispatch(setAuthenticated(cachedUser));
      }

      try {
        const response = await fetchSession().unwrap();
        await saveStoredUser(response.data.user);
        if (active) {
          dispatch(setAuthenticated(response.data.user));
        }
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'status' in err
            ? (err as { status?: unknown }).status
            : undefined;

        // Only sign out on genuine 401 invalid session; keep user signed in across offline/network blips
        if (statusCode === 401 || !cachedUser) {
          await clearStoredToken();
          if (active) {
            dispatch(setUnauthenticated());
          }
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [dispatch, fetchSession, setColorScheme]);

  if (status === 'bootstrapping' || !isSplashDone) {
    return (
      <>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <AnimatedFinloSplash onAnimationComplete={handleSplashComplete} />
      </>
    );
  }

  return (
    <>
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
      <ThemeTransitionOverlay />
      <ToastHost />
    </>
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
