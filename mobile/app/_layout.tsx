import '../global.css';
import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { store, type AppDispatch, type RootState } from '../src/store';
import { useLazyGetSessionQuery } from '../src/store/authApi';
import { setAuthenticated, setUnauthenticated } from '../src/store/authSlice';
import { loadStoredTheme, setThemeMode } from '../src/store/uiSlice';
import { clearStoredToken, getStoredToken } from '../src/lib/tokenStorage';
import { useAuthGuard } from '../src/hooks/useAuthGuard';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { AnimatedFinloSplash } from '../src/components/AnimatedFinloSplash';
import { RightSidebarDrawer } from '../src/components/RightSidebarDrawer';
import { NotificationsSheet } from '../src/components/NotificationsSheet';

function AuthBootstrapGate(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.auth.status);
  const themeMode = useSelector((state: RootState) => state.ui.themeMode);
  const { setColorScheme } = useColorScheme();
  const [fetchSession] = useLazyGetSessionQuery();
  const [isSplashDone, setIsSplashDone] = useState(false);

  useAuthGuard();

  useEffect(() => {
    let active = true;

    async function bootstrap(): Promise<void> {
      const savedTheme = await loadStoredTheme();
      if (active) {
        dispatch(setThemeMode(savedTheme));
        setColorScheme(savedTheme);
      }

      const token = await getStoredToken();
      if (!token) {
        if (active) {
          dispatch(setUnauthenticated());
        }
        return;
      }

      try {
        const response = await fetchSession().unwrap();
        if (active) {
          dispatch(setAuthenticated(response.data.user));
        }
      } catch {
        await clearStoredToken();
        if (active) {
          dispatch(setUnauthenticated());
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
        <AnimatedFinloSplash onAnimationComplete={() => setIsSplashDone(true)} />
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
