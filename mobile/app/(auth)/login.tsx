import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Moon, Sun } from 'lucide-react-native';
import { useDispatch } from 'react-redux';
import { loginInitSchema } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { FormInput } from '../../src/components/FormInput';
import { GoogleAuthButton } from '../../src/components/GoogleAuthButton';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import { signInWithNativeGoogle } from '../../src/lib/googleAuth';
import { saveStoredToken, saveStoredUser } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { useGoogleNativeLoginMutation, useLoginInitMutation } from '../../src/store/authApi';
import { setAuthenticated, setPendingOtp } from '../../src/store/authSlice';
import { showToast } from '../../src/store/toastSlice';

export default function LoginScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { mode, colors, switchTheme } = useAppTheme();
  const [loginInit, { isLoading }] = useLoginInitMutation();
  const [googleNativeLogin] = useGoogleNativeLoginMutation();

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
      dispatch(showToast({ variant: 'info', message: 'Verification code sent to your email' }));
      router.push('/(auth)/verify-otp');
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(
        err,
        'Unable to sign in. Check your credentials and try again.'
      );
      setServerError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  async function handleGoogleLogin(): Promise<void> {
    setServerError(null);
    setIsGoogleLoading(true);
    try {
      const result = await signInWithNativeGoogle();
      if (result.cancelled) {
        return;
      }
      if (!result.idToken) {
        const msg = result.error ?? 'Google sign-in failed.';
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
      dispatch(showToast({ variant: 'success', message: 'Signed in with Google' }));
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Google sign-in failed. Try again.');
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
            <View className="mb-7 items-center">
              <FinloLogo size={52} showWordmark={false} />
              <Text className="mt-5 text-center text-2xl font-bold tracking-tight text-ink dark:text-slate-50">
                Sign in to Finlo
              </Text>
              <Text className="mt-1.5 text-center text-sm text-ink-secondary dark:text-slate-400">
                Track your wallets, cash-outs, and monthly flow.
              </Text>
            </View>

            {serverError ? (
              <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
                <Text className="text-xs font-medium text-danger">{serverError}</Text>
              </View>
            ) : null}

            <View className="rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-800 dark:bg-slate-900">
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

              <View className="mb-5 items-end">
                <Link href="/(auth)/forgot-password" asChild>
                  <Pressable accessibilityRole="link" className="py-1">
                    <Text className="text-xs font-semibold text-brand">Forgot password?</Text>
                  </Pressable>
                </Link>
              </View>

              <PrimaryButton
                label="Continue"
                isLoading={isLoading}
                onPress={() => void handleEmailLogin()}
              />

              <Text className="mt-3 text-center text-xs text-ink-muted dark:text-slate-400">
                A 6-digit verification code will be sent to your email.
              </Text>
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
              onPress={() => void handleGoogleLogin()}
            />

            <View className="mt-7 flex-row items-center justify-center gap-1">
              <Text className="text-sm text-ink-secondary dark:text-slate-400">New to Finlo?</Text>
              <Link href="/(auth)/register" asChild>
                <Pressable accessibilityRole="link">
                  <Text className="text-sm font-semibold text-brand">Create account</Text>
                </Pressable>
              </Link>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
