import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { loginInitSchema } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { signInWithGoogleOAuth } from '../../src/lib/googleAuth';
import { saveStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { useLazyGetSessionQuery, useLoginInitMutation } from '../../src/store/authApi';
import { setAuthenticated, setPendingOtp } from '../../src/store/authSlice';

export default function LoginScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const [loginInit, { isLoading }] = useLoginInitMutation();
  const [fetchSession] = useLazyGetSessionQuery();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  async function handleEmailLogin(): Promise<void> {
    setServerError(null);
    const parsed = loginInitSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    try {
      const response = await loginInit(parsed.data).unwrap();
      dispatch(setPendingOtp(response.data));
      router.push('/(auth)/verify-otp');
    } catch (err: unknown) {
      const message =
        typeof err === 'object' &&
        err !== null &&
        'data' in err &&
        typeof (err as { data?: { error?: { message?: string } } }).data?.error?.message === 'string'
          ? (err as { data: { error: { message: string } } }).data.error.message
          : 'Unable to sign in. Check your credentials and try again.';
      setServerError(message);
    }
  }

  async function handleGoogleLogin(): Promise<void> {
    setServerError(null);
    setIsGoogleLoading(true);
    try {
      const result = await signInWithGoogleOAuth();
      if (result.cancelled) {
        return;
      }
      if (!result.token) {
        setServerError('Google sign-in did not return a session token.');
        return;
      }
      await saveStoredToken(result.token);
      const session = await fetchSession().unwrap();
      dispatch(setAuthenticated(session.data.user));
    } catch {
      setServerError('Google sign-in failed. Try again.');
    } finally {
      setIsGoogleLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          className="px-6 py-8"
        >
          <View className="mb-8">
            <FinloLogo size={44} />
            <Text className="mt-3 text-base text-ink-secondary">
              Personal wallet and monthly ledger
            </Text>
          </View>

          {serverError ? (
            <View className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-3">
              <Text className="text-sm text-danger">{serverError}</Text>
            </View>
          ) : null}

          <PrimaryButton
            label="Continue with Google"
            variant="outline"
            isLoading={isGoogleLoading}
            onPress={() => void handleGoogleLogin()}
          />

          <View className="my-6 flex-row items-center">
            <View className="h-px flex-1 bg-surface-border" />
            <Text className="mx-3 text-xs font-medium uppercase text-ink-muted">
              or sign in with email
            </Text>
            <View className="h-px flex-1 bg-surface-border" />
          </View>

          <FormInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={fieldErrors.email}
          />

          <FormInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter your password"
            isPassword
            autoComplete="password"
            error={fieldErrors.password}
          />

          <View className="mb-6 items-end">
            <Link href="/(auth)/forgot-password" asChild>
              <Pressable accessibilityRole="link" className="py-1">
                <Text className="text-sm font-medium text-brand">Forgot password?</Text>
              </Pressable>
            </Link>
          </View>

          <PrimaryButton
            label="Continue"
            isLoading={isLoading}
            onPress={() => void handleEmailLogin()}
          />

          <Text className="mt-3 text-center text-xs text-ink-muted">
            A 6-digit verification code will be sent to your email.
          </Text>

          <View className="mt-8 flex-row justify-center gap-1">
            <Text className="text-sm text-ink-secondary">New to Finlo?</Text>
            <Link href="/(auth)/register" asChild>
              <Pressable accessibilityRole="link">
                <Text className="text-sm font-semibold text-brand">Create account</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
