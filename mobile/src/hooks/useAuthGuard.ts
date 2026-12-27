import { useEffect } from 'react';
import { useRouter, useSegments } from 'expo-router';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

export function useAuthGuard(): void {
  const router = useRouter();
  const segments = useSegments();
  const { status, user, pendingOtp } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (status === 'bootstrapping') {
      return;
    }

    const segmentList: string[] = [...segments];
    const rootSegment = segmentList[0];
    const inAuthGroup = rootSegment === '(auth)';
    const inOnboardingGroup = rootSegment === '(onboarding)';

    if (status === 'unauthenticated') {
      if (pendingOtp && segmentList[1] !== 'verify-otp') {
        router.replace('/(auth)/verify-otp');
        return;
      }
      if (!inAuthGroup) {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (status === 'authenticated' && user) {
      if (!user.hasCompletedOnboarding && !inOnboardingGroup) {
        router.replace('/(onboarding)');
        return;
      }
      if (user.hasCompletedOnboarding && (inAuthGroup || inOnboardingGroup)) {
        router.replace('/(tabs)');
      }
    }
  }, [status, user, pendingOtp, segments, router]);
}
