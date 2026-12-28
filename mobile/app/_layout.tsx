import '../global.css';
import { useEffect } from 'react';
import { View } from 'react-native';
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

function AuthBootstrapGate(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.auth.status);
  const [fetchSession] = useLazyGetSessionQuery();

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

  if (status === 'bootstrapping') {
    return (
      <View className="flex-1 bg-surface-muted px-6 pt-20">
        <View className="mb-8 h-10 w-36 rounded-lg bg-surface-border" />
        <View className="mb-4 h-28 w-full rounded-xl bg-surface-border" />
        <View className="mb-4 h-12 w-full rounded-lg bg-surface-border" />
        <View className="h-12 w-full rounded-lg bg-surface-border" />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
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
