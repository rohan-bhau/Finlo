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

export default function HomePlaceholderScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const [logout, { isLoading }] = useLogoutMutation();

  async function handleSignOut(): Promise<void> {
    try {
      await logout().unwrap();
    } catch {
      // Clear local session even if network is unreachable
    } finally {
      await clearStoredToken();
      dispatch(setUnauthenticated());
      dispatch(baseApi.util.resetApiState());
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted px-6 pt-8">
      <FinloLogo size={36} />
      <Text className="mt-6 text-xl font-semibold text-ink">
        Signed in as {user?.email}
      </Text>
      <View className="mt-6">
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
