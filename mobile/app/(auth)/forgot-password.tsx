import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { forgotPasswordSchema, resetPasswordSchema } from '@finlo/shared';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import {
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from '../../src/store/authApi';

export default function ForgotPasswordScreen(): JSX.Element {
  const router = useRouter();
  const [requestReset, { isLoading: isSending }] = useForgotPasswordMutation();
  const [completeReset, { isLoading: isResetting }] = useResetPasswordMutation();

  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSendCode(): Promise<void> {
    setError(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid email');
      return;
    }

    try {
      await requestReset(parsed.data).unwrap();
      setInfo('If an account exists for this email, a 6-digit reset code was sent.');
      setStep('reset');
    } catch {
      setError('Unable to send reset code. Try again later.');
    }
  }

  async function handleReset(): Promise<void> {
    setError(null);
    const parsed = resetPasswordSchema.safeParse({ email, code, newPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your inputs');
      return;
    }

    try {
      await completeReset(parsed.data).unwrap();
      router.replace('/(auth)/login');
    } catch {
      setError('Invalid or expired reset code.');
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted dark:bg-slate-950">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          className="px-6 py-8"
        >
          <Text className="text-center text-2xl font-bold text-ink dark:text-slate-50">
            Reset password
          </Text>
          <Text className="mt-2 text-center text-sm text-ink-secondary dark:text-slate-400">
            {step === 'email'
              ? 'Enter your email address to receive a 6-digit reset code.'
              : 'Enter the code from your email and choose a new password.'}
          </Text>

          {info ? (
            <View className="mt-4 rounded-lg border border-brand/30 bg-brand-tint p-3">
              <Text className="text-sm text-brand-dark">{info}</Text>
            </View>
          ) : null}

          {error ? (
            <View className="mt-4 rounded-lg border border-danger/30 bg-danger/10 p-3">
              <Text className="text-sm text-danger">{error}</Text>
            </View>
          ) : null}

          <View className="mt-6">
            <FormInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={step === 'email'}
            />

            {step === 'reset' ? (
              <>
                <FormInput
                  label="Reset code"
                  value={code}
                  onChangeText={(text) => setCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="000000"
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <FormInput
                  label="New password"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Min 8 characters with letters and numbers"
                  isPassword
                />
              </>
            ) : null}
          </View>

          {step === 'email' ? (
            <PrimaryButton
              label="Send reset code"
              isLoading={isSending}
              onPress={() => void handleSendCode()}
            />
          ) : (
            <PrimaryButton
              label="Update password"
              isLoading={isResetting}
              onPress={() => void handleReset()}
            />
          )}

          <Pressable
            onPress={() => router.replace('/(auth)/login')}
            accessibilityRole="button"
            className="mt-6 items-center py-2"
          >
            <Text className="text-sm text-ink-secondary">Back to sign in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
