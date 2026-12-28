import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useDispatch } from 'react-redux';
import { registerSchema } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { FormInput } from '../../src/components/FormInput';
import { GoogleAuthButton } from '../../src/components/GoogleAuthButton';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import { signInWithGoogleOAuth } from '../../src/lib/googleAuth';
import { saveStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { useLazyGetSessionQuery, useRegisterMutation } from '../../src/store/authApi';
import { setAuthenticated, setPendingOtp } from '../../src/store/authSlice';

export default function RegisterScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const [register, { isLoading }] = useRegisterMutation();
  const [fetchSession] = useLazyGetSessionQuery();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  async function handleRegister(): Promise<void> {
    setServerError(null);
    const parsed = registerSchema.safeParse({ name, email, password });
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
      const response = await register(parsed.data).unwrap();
      dispatch(setPendingOtp(response.data));
      router.push('/(auth)/verify-otp');
    } catch (err: unknown) {
      setServerError(extractApiErrorMessage(err, 'Unable to create account. Try again.'));
    }
  }

  async function handleGoogleSignUp(): Promise<void> {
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
      setServerError('Google sign-up failed. Try again.');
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
          <Animated.View entering={FadeInDown.duration(360).springify().damping(18)}>
            <View className="mb-6">
              <FinloLogo size={42} showWordmark={false} />
              <Text className="mt-4 text-2xl font-bold tracking-tight text-ink">
                Create your account
              </Text>
              <Text className="mt-1 text-sm text-ink-secondary">
                Start organizing your Cash, bKash, and Bank balances.
              </Text>
            </View>
          </Animated.View>

          {serverError ? (
            <Animated.View entering={FadeInDown.duration(220)}>
              <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
                <Text className="text-xs font-medium text-danger">{serverError}</Text>
              </View>
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(80).duration(380).springify().damping(18)}>
            <View className="rounded-2xl border border-surface-border bg-surface p-5">
              <FormInput
                label="Full name"
                value={name}
                onChangeText={setName}
                placeholder="John Doe"
                autoComplete="name"
                error={fieldErrors.name}
              />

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
                placeholder="Min 8 chars with letters & numbers"
                isPassword
                error={fieldErrors.password}
              />

              <View className="mt-1">
                <PrimaryButton
                  label="Create account"
                  isLoading={isLoading}
                  onPress={() => void handleRegister()}
                />
              </View>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(160).duration(360)}>
            <View className="my-6 flex-row items-center">
              <View className="h-px flex-1 bg-surface-border" />
              <Text className="mx-3 text-xs font-medium text-ink-muted">or continue with</Text>
              <View className="h-px flex-1 bg-surface-border" />
            </View>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(210).duration(360)}>
            <GoogleAuthButton
              label="Continue with Google"
              isLoading={isGoogleLoading}
              onPress={() => void handleGoogleSignUp()}
            />
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(260).duration(360)}>
            <View className="mt-7 flex-row items-center justify-center gap-1">
              <Text className="text-sm text-ink-secondary">Already have an account?</Text>
              <Link href="/(auth)/login" asChild>
                <Pressable accessibilityRole="link">
                  <Text className="text-sm font-semibold text-brand">Sign in</Text>
                </Pressable>
              </Link>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
