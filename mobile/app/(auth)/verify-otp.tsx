import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { loginVerifyOtpSchema } from '@finlo/shared';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { saveStoredToken, saveStoredUser } from '../../src/lib/tokenStorage';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import type { AppDispatch, RootState } from '../../src/store';
import { useResendOtpMutation, useVerifyLoginOtpMutation } from '../../src/store/authApi';
import { setAuthenticated, setPendingOtp } from '../../src/store/authSlice';
import { showToast } from '../../src/store/toastSlice';

export default function VerifyOtpScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const pendingOtp = useSelector((state: RootState) => state.auth.pendingOtp);

  const [verifyOtp, { isLoading }] = useVerifyLoginOtpMutation();
  const [resendOtp, { isLoading: isResending }] = useResendOtpMutation();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(60);

  useEffect(() => {
    if (!pendingOtp) {
      router.replace('/(auth)/login');
      return;
    }
    const remaining = Math.max(
      0,
      Math.ceil((new Date(pendingOtp.resendAvailableAt).getTime() - Date.now()) / 1000)
    );
    setCooldownSeconds(remaining);
  }, [pendingOtp, router]);

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  async function handleVerify(): Promise<void> {
    if (!pendingOtp) {
      return;
    }
    setError(null);

    const parsed = loginVerifyOtpSchema.safeParse({
      challengeId: pendingOtp.challengeId,
      code,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter the 6-digit code');
      return;
    }

    try {
      const response = await verifyOtp(parsed.data).unwrap();
      await Promise.all([
        saveStoredToken(response.data.token),
        saveStoredUser(response.data.user),
      ]);
      dispatch(setAuthenticated(response.data.user));
      dispatch(showToast({ variant: 'success', message: 'Signed in successfully' }));
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Verification failed. Check the code and try again.');
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  async function handleResend(): Promise<void> {
    if (!pendingOtp || cooldownSeconds > 0) {
      return;
    }
    setError(null);
    try {
      const response = await resendOtp({ challengeId: pendingOtp.challengeId }).unwrap();
      dispatch(setPendingOtp(response.data));
      setCooldownSeconds(60);
    } catch {
      setError('Unable to resend code right now.');
    }
  }

  function handleBackToLogin(): void {
    dispatch(setPendingOtp(null));
    router.replace('/(auth)/login');
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted dark:bg-slate-950">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-center px-6"
      >
        <Text className="text-center text-2xl font-bold text-ink dark:text-slate-50">
          Verify your sign-in
        </Text>
        <Text className="mt-2 text-center text-sm text-ink-secondary dark:text-slate-400">
          Enter the 6-digit code sent to {pendingOtp?.maskedEmail ?? 'your email'}.
        </Text>

        {error ? (
          <View className="mt-4 rounded-lg border border-danger/30 bg-danger/10 p-3">
            <Text className="text-sm text-danger">{error}</Text>
          </View>
        ) : null}

        <View className="mt-6">
          <FormInput
            label="Verification code"
            value={code}
            onChangeText={(text) => setCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={6}
          />
        </View>

        <PrimaryButton
          label="Verify and sign in"
          isLoading={isLoading}
          onPress={() => void handleVerify()}
        />

        <View className="mt-6 flex-row items-center justify-between">
          <Pressable
            onPress={() => void handleResend()}
            disabled={cooldownSeconds > 0 || isResending}
            accessibilityRole="button"
            className="py-2"
          >
            <Text
              className={`text-sm font-medium ${
                cooldownSeconds > 0 ? 'text-ink-muted' : 'text-brand'
              }`}
            >
              {cooldownSeconds > 0
                ? `Resend code in ${cooldownSeconds}s`
                : 'Resend code'}
            </Text>
          </Pressable>

          <Pressable onPress={handleBackToLogin} accessibilityRole="button" className="py-2">
            <Text className="text-sm text-ink-secondary">Back to sign in</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
