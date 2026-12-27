import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { registerSchema } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import type { AppDispatch } from '../../src/store';
import { useRegisterMutation } from '../../src/store/authApi';
import { setPendingOtp } from '../../src/store/authSlice';

export default function RegisterScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const [register, { isLoading }] = useRegisterMutation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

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
      const message =
        typeof err === 'object' &&
        err !== null &&
        'data' in err &&
        typeof (err as { data?: { error?: { message?: string } } }).data?.error?.message === 'string'
          ? (err as { data: { error: { message: string } } }).data.error.message
          : 'Unable to create account. Try again.';
      setServerError(message);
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
            <FinloLogo size={40} />
            <Text className="mt-3 text-xl font-semibold text-ink">Create your account</Text>
          </View>

          {serverError ? (
            <View className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-3">
              <Text className="text-sm text-danger">{serverError}</Text>
            </View>
          ) : null}

          <FormInput
            label="Full name"
            value={name}
            onChangeText={setName}
            placeholder="Rohan Ahmed"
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
            placeholder="Min 8 characters with letters and numbers"
            isPassword
            error={fieldErrors.password}
          />

          <View className="mt-2">
            <PrimaryButton
              label="Create account"
              isLoading={isLoading}
              onPress={() => void handleRegister()}
            />
          </View>

          <View className="mt-8 flex-row justify-center gap-1">
            <Text className="text-sm text-ink-secondary">Already have an account?</Text>
            <Link href="/(auth)/login" asChild>
              <Pressable accessibilityRole="link">
                <Text className="text-sm font-semibold text-brand">Sign in</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
