import '../global.css';
import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { store, type AppDispatch, type RootState } from '../src/store';
import { useLazyGetSessionQuery } from '../src/store/authApi';
import { setAuthenticated, setUnauthenticated } from '../src/store/authSlice';
import { clearStoredToken, getStoredToken } from '../src/lib/tokenStorage';
import { useAuthGuard } from '../src/hooks/useAuthGuard';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { AnimatedFinloSplash } from '../src/components/AnimatedFinloSplash';

function AuthBootstrapGate(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.auth.status);
  const [fetchSession] = useLazyGetSessionQuery();
  const [isSplashDone, setIsSplashDone] = useState(false);

  useAuthGuard();

  useEffect(() => {
    let active = true;

    async function bootstrap(): Promise<void> {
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
  }, [dispatch, fetchSession]);

  if (status === 'bootstrapping' || !isSplashDone) {
    return <AnimatedFinloSplash onAnimationComplete={() => setIsSplashDone(true)} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    />
  );
}

export default function RootLayout(): JSX.Element {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <Provider store={store}>
          <StatusBar style="dark" />
          <AuthBootstrapGate />
        </Provider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
