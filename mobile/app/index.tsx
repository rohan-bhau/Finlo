import { Redirect } from 'expo-router';
import { useSelector } from 'react-redux';
import type { RootState } from '../src/store';

export default function IndexRedirect(): JSX.Element {
  const { status, user, pendingOtp } = useSelector((state: RootState) => state.auth);

  if (status === 'authenticated' && user) {
    return <Redirect href={user.hasCompletedOnboarding ? '/(tabs)' : '/(onboarding)'} />;
  }

  if (pendingOtp) {
    return <Redirect href="/(auth)/verify-otp" />;
  }

  return <Redirect href="/(auth)/login" />;
}
