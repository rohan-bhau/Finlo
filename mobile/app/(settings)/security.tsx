import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useDispatch } from 'react-redux';
import { AlertTriangle, ShieldCheck } from 'lucide-react-native';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { clearLedgerSnapshots } from '../../src/lib/ledgerSnapshotCache';
import { clearStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { baseApi } from '../../src/store/api';
import { setUnauthenticated } from '../../src/store/authSlice';
import {
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useGetProfileQuery,
  useGetSessionsQuery,
  useRevokeOtherSessionsMutation,
  useRevokeSessionMutation,
  useSetPasswordMutation,
} from '../../src/store/phase3Api';
import { showToast } from '../../src/store/toastSlice';

function extractApiError(err: unknown, fallback: string): string {
  const msg = (err as { data?: { error?: { message?: string } } })?.data?.error?.message;
  return msg || fallback;
}

export default function SecuritySettingsScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { data: profileRes, isLoading: isProfileLoading } = useGetProfileQuery();
  const { data: sessionsRes } = useGetSessionsQuery();
  const [changePassword, { isLoading: isChanging }] = useChangePasswordMutation();
  const [setPassword, { isLoading: isSettingPassword }] = useSetPasswordMutation();
  const [revokeSession] = useRevokeSessionMutation();
  const [revokeOthers, { isLoading: isRevokingAll }] = useRevokeOtherSessionsMutation();
  const [deleteAccount, { isLoading: isDeleting }] = useDeleteAccountMutation();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const profile = profileRes?.data.profile;
  const hasPassword = profile?.hasPassword ?? true;
  const sessions = sessionsRes?.data.sessions ?? [];

  async function handleChangePassword(): Promise<void> {
    setError(null);
    setFeedback(null);

    if (!currentPassword.trim()) {
      setError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters with letters and numbers.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    try {
      const res = await changePassword({ currentPassword, newPassword }).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      const msg = `Password updated. Signed out ${res.data.revokedOtherSessions} other session(s).`;
      setFeedback(msg);
      dispatch(showToast({ variant: 'success', message: 'Password updated' }));
    } catch (err) {
      const msg = extractApiError(
        err,
        'Check your current password and ensure the new password has 8+ chars with letters and numbers.'
      );
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  async function handleSetPassword(): Promise<void> {
    setError(null);
    setFeedback(null);

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters with letters and numbers.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Password and confirm password do not match.');
      return;
    }

    try {
      await setPassword({ newPassword }).unwrap();
      setNewPassword('');
      setConfirmNewPassword('');
      const msg = 'Password added! You can now sign in with email & password as well as Google.';
      setFeedback(msg);
      dispatch(showToast({ variant: 'success', message: 'Password added' }));
    } catch (err) {
      const msg = extractApiError(
        err,
        'Password must be at least 8 characters and include letters and numbers.'
      );
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  function handleOpenDeleteDialog(): void {
    setError(null);
    setFeedback(null);

    if (hasPassword && !deletePassword.trim()) {
      const msg = 'Enter your account password before deleting your account.';
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
      return;
    }
    setShowDeleteModal(true);
  }

  async function handleConfirmDelete(): Promise<void> {
    setError(null);
    try {
      await deleteAccount({
        confirmationText: 'DELETE',
        ...(hasPassword ? { password: deletePassword } : {}),
      }).unwrap();
      setShowDeleteModal(false);
      await clearStoredToken();
      await clearLedgerSnapshots();
      dispatch(setUnauthenticated());
      dispatch(baseApi.util.resetApiState());
      dispatch(showToast({ variant: 'success', message: 'Account permanently deleted' }));
      router.replace('/(auth)/login');
    } catch (err) {
      setShowDeleteModal(false);
      const msg = extractApiError(err, 'Incorrect password. Account was not deleted.');
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950"
      keyboardShouldPersistTaps="handled"
    >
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
        {isProfileLoading ? (
          <View className="items-center py-6">
            <ActivityIndicator color="#059669" />
          </View>
        ) : hasPassword ? (
          <>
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
              placeholder="At least 8 chars, letters & numbers"
              isPassword
            />
            <FormInput
              label="Confirm new password"
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder="Re-enter new password"
              isPassword
            />
            <PrimaryButton
              label="Update password"
              isLoading={isChanging}
              onPress={() => void handleChangePassword()}
            />
          </>
        ) : (
          <>
            <Text className="text-base font-bold text-ink dark:text-slate-50">
              Add password
            </Text>
            <Text className="mb-3 mt-1 text-sm text-ink-secondary dark:text-slate-400">
              You signed up with Google. Add a password to also sign in with your email and
              password.
            </Text>
            <FormInput
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="At least 8 chars, letters & numbers"
              isPassword
            />
            <FormInput
              label="Confirm new password"
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder="Re-enter new password"
              isPassword
            />
            <PrimaryButton
              label="Add password"
              isLoading={isSettingPassword}
              onPress={() => void handleSetPassword()}
            />
          </>
        )}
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
                <Text
                  className="mt-0.5 text-xs text-ink-muted dark:text-slate-400"
                  numberOfLines={1}
                >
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
          Permanently delete your Finlo account and erase all wallets, transactions, budgets, and
          monthly records from the database.
        </Text>
        {hasPassword ? (
          <FormInput
            label="Account password"
            value={deletePassword}
            onChangeText={setDeletePassword}
            placeholder="Enter your password to verify"
            isPassword
          />
        ) : (
          <Text className="mb-3 text-xs font-medium text-ink-muted dark:text-slate-400">
            Signed in with Google — no password required to delete.
          </Text>
        )}
        <Pressable
          onPress={handleOpenDeleteDialog}
          disabled={isDeleting}
          accessibilityRole="button"
          className="h-12 items-center justify-center rounded-xl bg-danger"
        >
          <Text className="text-base font-semibold text-white">Delete account permanently</Text>
        </Pressable>
      </View>

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isDeleting) setShowDeleteModal(false);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View className="w-full max-w-sm rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-700 dark:bg-slate-900">
            <View className="mb-3 flex-row items-center gap-2.5">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-danger/15">
                <AlertTriangle size={20} color="#DC2626" />
              </View>
              <Text className="flex-1 text-lg font-bold text-ink dark:text-slate-50">
                Delete account?
              </Text>
            </View>
            <Text className="text-sm leading-5 text-ink-secondary dark:text-slate-300">
              This action cannot be undone. Your account, wallets, transactions, budgets, and all
              monthly history will be permanently deleted from our database.
            </Text>

            <View className="mt-5 flex-row gap-3">
              <Pressable
                onPress={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                accessibilityRole="button"
                className="h-11 flex-1 items-center justify-center rounded-xl border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800"
              >
                <Text className="text-sm font-semibold text-ink dark:text-slate-100">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleConfirmDelete()}
                disabled={isDeleting}
                accessibilityRole="button"
                className="h-11 flex-1 items-center justify-center rounded-xl bg-danger"
              >
                {isDeleting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="text-sm font-semibold text-white">Delete forever</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
