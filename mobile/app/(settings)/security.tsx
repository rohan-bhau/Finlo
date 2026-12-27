import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { ShieldCheck } from 'lucide-react-native';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { clearStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { baseApi } from '../../src/store/api';
import { setUnauthenticated } from '../../src/store/authSlice';
import {
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useGetSessionsQuery,
  useRevokeOtherSessionsMutation,
  useRevokeSessionMutation,
} from '../../src/store/phase3Api';

export default function SecuritySettingsScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const { data: sessionsRes } = useGetSessionsQuery();
  const [changePassword, { isLoading: isChanging }] = useChangePasswordMutation();
  const [revokeSession] = useRevokeSessionMutation();
  const [revokeOthers, { isLoading: isRevokingAll }] = useRevokeOtherSessionsMutation();
  const [deleteAccount, { isLoading: isDeleting }] = useDeleteAccountMutation();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sessions = sessionsRes?.data.sessions ?? [];

  async function handleChangePassword(): Promise<void> {
    setError(null);
    setFeedback(null);
    try {
      const res = await changePassword({ currentPassword, newPassword }).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setFeedback(
        `Password updated. Signed out ${res.data.revokedOtherSessions} other session(s).`
      );
    } catch {
      setError('Check your current password and ensure the new password has 8+ chars with letters and numbers.');
    }
  }

  function confirmDeleteAccount(): void {
    Alert.alert(
      'Delete account permanently',
      'All wallets, transactions, and monthly archives will be permanently erased.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: () => {
            void deleteAccount({
              confirmationText: 'DELETE',
              ...(deletePassword ? { password: deletePassword } : {}),
            })
              .unwrap()
              .then(async () => {
                await clearStoredToken();
                dispatch(setUnauthenticated());
                dispatch(baseApi.util.resetApiState());
              })
              .catch(() => setError('Account deletion failed. Verify your password.'));
          },
        },
      ]
    );
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4">
      <View className="mb-4 flex-row items-center gap-2.5 rounded-xl border border-brand/30 bg-brand-tint p-3.5">
        <ShieldCheck size={18} color="#059669" />
        <Text className="flex-1 text-xs font-medium text-brand-dark">
          Mandatory 6-digit Email OTP is active for all email/password sign-ins.
        </Text>
      </View>

      {feedback ? (
        <View className="mb-4 rounded-lg border border-brand/30 bg-brand-tint p-3">
          <Text className="text-sm text-brand-dark">{feedback}</Text>
        </View>
      ) : null}
      {error ? (
        <View className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-3">
          <Text className="text-sm text-danger">{error}</Text>
        </View>
      ) : null}

      <View className="rounded-xl border border-surface-border bg-surface p-4">
        <Text className="mb-3 text-sm font-bold text-ink">Change password</Text>
        <FormInput
          label="Current password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          isPassword
        />
        <FormInput
          label="New password"
          value={newPassword}
          onChangeText={setNewPassword}
          isPassword
        />
        <PrimaryButton
          label="Update password"
          isLoading={isChanging}
          onPress={() => void handleChangePassword()}
        />
      </View>

      <View className="mt-5 rounded-xl border border-surface-border bg-surface p-4">
        <Text className="mb-3 text-sm font-bold text-ink">Active sessions ({sessions.length})</Text>
        <View className="gap-2.5">
          {sessions.map((s) => (
            <View
              key={s.id}
              className="flex-row items-center justify-between rounded-lg border border-surface-border p-3"
            >
              <View className="flex-1 pr-2">
                <Text className="text-xs font-semibold text-ink">
                  {s.isCurrent ? 'Current device' : 'Other device'}
                </Text>
                <Text className="text-xs text-ink-muted" numberOfLines={1}>
                  {s.userAgent ?? s.ipAddress ?? 'Session'}
                </Text>
              </View>
              {!s.isCurrent ? (
                <Pressable
                  onPress={() => void revokeSession(s.id)}
                  accessibilityRole="button"
                  className="rounded-md border border-danger/30 px-2.5 py-1"
                >
                  <Text className="text-xs font-medium text-danger">Revoke</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        {sessions.length > 1 ? (
          <View className="mt-3">
            <PrimaryButton
              label="Sign out all other devices"
              variant="outline"
              isLoading={isRevokingAll}
              onPress={() => void revokeOthers()}
            />
          </View>
        ) : null}
      </View>

      <View className="my-6 rounded-xl border border-danger/30 bg-surface p-4">
        <Text className="text-sm font-bold text-danger">Danger zone</Text>
        <Text className="mt-1 mb-3 text-xs text-ink-secondary">
          Permanently delete your Finlo account and all financial records.
        </Text>
        <FormInput
          label="Confirm password (if using email login)"
          value={deletePassword}
          onChangeText={setDeletePassword}
          isPassword
        />
        <Pressable
          onPress={confirmDeleteAccount}
          disabled={isDeleting}
          accessibilityRole="button"
          className="h-12 items-center justify-center rounded-lg bg-danger"
        >
          <Text className="text-sm font-semibold text-white">Delete account permanently</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
