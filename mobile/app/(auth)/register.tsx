import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Moon, Sun } from 'lucide-react-native';
import { useDispatch } from 'react-redux';
import { registerSchema } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { FormInput } from '../../src/components/FormInput';
import { GoogleAuthButton } from '../../src/components/GoogleAuthButton';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import { signInWithNativeGoogle } from '../../src/lib/googleAuth';
import { saveStoredToken, saveStoredUser } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { useGoogleNativeLoginMutation, useRegisterMutation } from '../../src/store/authApi';
import { setAuthenticated, setPendingOtp } from '../../src/store/authSlice';
import { showToast } from '../../src/store/toastSlice';

export default function RegisterScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { mode, colors, switchTheme } = useAppTheme();
  const [register, { isLoading }] = useRegisterMutation();
  const [googleNativeLogin] = useGoogleNativeLoginMutation();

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
      dispatch(showToast({ variant: 'success', message: 'Account created! Enter the OTP sent to your email.' }));
      router.push('/(auth)/verify-otp');
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Unable to create account. Try again.');
      setServerError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  async function handleGoogleSignUp(): Promise<void> {
    setServerError(null);
    setIsGoogleLoading(true);
    try {
      const result = await signInWithNativeGoogle();
      if (result.cancelled) {
        return;
      }
      if (!result.idToken) {
        const msg = result.error ?? 'Google sign-up failed.';
        setServerError(msg);
        dispatch(showToast({ variant: 'info', message: msg }));
        return;
      }
      const response = await googleNativeLogin({ idToken: result.idToken }).unwrap();
      await Promise.all([
        saveStoredToken(response.data.token),
        saveStoredUser(response.data.user),
      ]);
      dispatch(setAuthenticated(response.data.user));
      dispatch(showToast({ variant: 'success', message: 'Account ready with Google' }));
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Google sign-up failed. Try again.');
      setServerError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    } finally {
      setIsGoogleLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted dark:bg-slate-950">
      <View className="flex-row justify-end px-5 pt-2">
        <Pressable
          onPress={(e) =>
            switchTheme(mode === 'dark' ? 'light' : 'dark', {
              x: e.nativeEvent.pageX,
              y: e.nativeEvent.pageY,
            })
          }
          accessibilityRole="button"
          accessibilityLabel={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-10 w-10 items-center justify-center rounded-full border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900"
        >
          {mode === 'dark' ? (
            <Sun size={18} color="#FBBF24" />
          ) : (
            <Moon size={18} color={colors.ink} />
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          className="px-6 pb-8 pt-2"
        >
          <Animated.View entering={FadeIn.duration(220)}>
            <View className="mb-6 items-center">
              <FinloLogo size={50} showWordmark={false} />
              <Text className="mt-4 text-center text-2xl font-bold tracking-tight text-ink dark:text-slate-50">
                Create your account
              </Text>
              <Text className="mt-1.5 text-center text-sm text-ink-secondary dark:text-slate-400">
                Start organizing your Cash, bKash, and Bank balances.
              </Text>
            </View>

            {serverError ? (
              <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
                <Text className="text-xs font-medium text-danger">{serverError}</Text>
              </View>
            ) : null}

            <View className="rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-800 dark:bg-slate-900">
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

            <View className="my-6 flex-row items-center">
              <View className="h-px flex-1 bg-surface-border dark:bg-slate-800" />
              <Text className="mx-3 text-xs font-medium text-ink-muted dark:text-slate-400">
                or continue with
              </Text>
              <View className="h-px flex-1 bg-surface-border dark:bg-slate-800" />
            </View>

            <GoogleAuthButton
              label="Continue with Google"
              isLoading={isGoogleLoading}
              onPress={() => void handleGoogleSignUp()}
            />

            <View className="mt-7 flex-row items-center justify-center gap-1">
              <Text className="text-sm text-ink-secondary dark:text-slate-400">
                Already have an account?
              </Text>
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
