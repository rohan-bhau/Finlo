import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { FinloLogo } from '../../src/components/FinloLogo';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { clearStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch, RootState } from '../../src/store';
import { baseApi } from '../../src/store/api';
import { useLogoutMutation } from '../../src/store/authApi';
import { setUnauthenticated } from '../../src/store/authSlice';

export default function OnboardingPlaceholderScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();

  async function handleSignOut(): Promise<void> {
    try {
      await logout().unwrap();
    } catch {
      // Clear local session even if server request fails
    } finally {
      await clearStoredToken();
      dispatch(setUnauthenticated());
      dispatch(baseApi.util.resetApiState());
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted px-6 pt-12">
      <FinloLogo size={40} />
      <Text className="mt-6 text-xl font-semibold text-ink">
        Welcome, {user?.name ?? 'there'}
      </Text>
      <Text className="mt-2 text-sm text-ink-secondary">
        Your default wallets (Cash, bKash, Bank Account, Nagad, Rocket) and Bangladesh cash-out
        charge rules are ready. Initial balance setup arrives in Phase 2.
      </Text>

      <View className="mt-8">
        <PrimaryButton
          label="Sign out"
          variant="outline"
          isLoading={isLoading}
          onPress={() => void handleSignOut()}
        />
      </View>
    </SafeAreaView>
  );
}
