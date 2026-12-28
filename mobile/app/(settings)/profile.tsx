import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { FormInput } from '../../src/components/FormInput';
import { FontSizeSlider } from '../../src/components/FontSizeSlider';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import type { AppDispatch, RootState } from '../../src/store';
import { setAuthenticated } from '../../src/store/authSlice';
import { useGetProfileQuery, useUpdateProfileMutation } from '../../src/store/phase3Api';

export default function EditProfileScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const authUser = useSelector((state: RootState) => state.auth.user);
  const { data } = useGetProfileQuery();
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();

  const profile = data?.data.profile;
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setTimezone(profile.timezone);
    }
  }, [profile]);

  function handleSyncDeviceTz(): void {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) setTimezone(detected);
    } catch {
      // Keep existing timezone
    }
  }

  async function handleSave(): Promise<void> {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await updateProfile({
        name: name.trim(),
        timezone: timezone.trim(),
      }).unwrap();
      if (authUser) {
        dispatch(
          setAuthenticated({
            ...authUser,
            name: res.data.profile.name,
            timezone: res.data.profile.timezone,
          })
        );
      }
      setStatusMsg('Profile updated.');
    } catch {
      setError('Invalid name or IANA timezone.');
    }
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      {statusMsg ? (
        <View className="mb-4 rounded-xl border border-brand/30 bg-brand-tint p-3.5 dark:bg-emerald-950">
          <Text className="text-sm font-medium text-brand-dark dark:text-emerald-300">
            {statusMsg}
          </Text>
        </View>
      ) : null}
      {error ? (
        <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
          <Text className="text-sm text-danger">{error}</Text>
        </View>
      ) : null}

      <FormInput label="Display name" value={name} onChangeText={setName} />
      <FormInput
        label="Timezone (IANA)"
        value={timezone}
        onChangeText={setTimezone}
        placeholder="Asia/Dhaka"
      />

      <View className="mb-4">
        <PrimaryButton
          label="Use current device timezone"
          variant="outline"
          onPress={handleSyncDeviceTz}
        />
      </View>

      <PrimaryButton label="Save profile" isLoading={isLoading} onPress={() => void handleSave()} />

      <FontSizeSlider />

      {profile ? (
        <View className="mt-6 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
            Linked sign-in
          </Text>
          <Text className="mt-2 text-base font-medium text-ink dark:text-slate-100">
            Email: {profile.email}
          </Text>
          <Text className="mt-1 text-sm text-ink-secondary dark:text-slate-400">
            Providers: {profile.providers.join(', ') || 'email'}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}
