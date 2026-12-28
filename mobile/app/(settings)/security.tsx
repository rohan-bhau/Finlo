import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { ShieldCheck } from 'lucide-react-native';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { confirmAction } from '../../src/lib/confirm';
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
    confirmAction(
      'Delete account permanently',
      'All wallets, transactions, and monthly archives will be permanently erased.',
      'Delete forever',
      () => {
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
      }
    );
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      <View className="mb-4 flex-row items-center gap-2.5 rounded-2xl border border-brand/30 bg-brand-tint p-4 dark:bg-emerald-950">
        <ShieldCheck size={20} color="#059669" />
        <Text className="flex-1 text-sm font-medium text-brand-dark dark:text-emerald-300">
          Mandatory 6-digit Email OTP is active for all email/password sign-ins.
        </Text>
      </View>

      {feedback ? (
        <View className="mb-4 rounded-xl border border-brand/30 bg-brand-tint p-3.5 dark:bg-emerald-950">
          <Text className="text-sm text-brand-dark dark:text-emerald-300">{feedback}</Text>
        </View>
      ) : null}
      {error ? (
        <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
          <Text className="text-sm text-danger">{error}</Text>
        </View>
      ) : null}

      <View className="rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-3 text-base font-bold text-ink dark:text-slate-50">
          Change password
        </Text>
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

      <View className="mt-5 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-3 text-base font-bold text-ink dark:text-slate-50">
          Active sessions ({sessions.length})
        </Text>
        <View className="gap-2.5">
          {sessions.map((s) => (
            <View
              key={s.id}
              className="flex-row items-center justify-between rounded-xl border border-surface-border p-3.5 dark:border-slate-800"
            >
              <View className="flex-1 pr-2">
                <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                  {s.isCurrent ? 'Current device' : 'Other device'}
                </Text>
                <Text className="mt-0.5 text-xs text-ink-muted dark:text-slate-400" numberOfLines={1}>
                  {s.userAgent ?? s.ipAddress ?? 'Session'}
                </Text>
              </View>
              {!s.isCurrent ? (
                <Pressable
                  onPress={() => void revokeSession(s.id)}
                  accessibilityRole="button"
                  className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-1.5"
                >
                  <Text className="text-xs font-semibold text-danger">Revoke</Text>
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

      <View className="my-6 rounded-2xl border border-danger/30 bg-surface p-4 dark:bg-slate-900">
        <Text className="text-base font-bold text-danger">Danger zone</Text>
        <Text className="mb-3 mt-1 text-sm text-ink-secondary dark:text-slate-400">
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
          className="h-12 items-center justify-center rounded-xl bg-danger"
        >
          <Text className="text-base font-semibold text-white">Delete account permanently</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
