import { Stack } from 'expo-router';
import { useAppTheme } from '../../src/hooks/useAppTheme';

export default function SettingsLayout(): JSX.Element {
  const { colors } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontSize: 18, fontWeight: '700' },
        headerShadowVisible: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Profile & Settings' }} />
      <Stack.Screen name="profile" options={{ title: 'Edit Profile' }} />
      <Stack.Screen name="security" options={{ title: 'Security & Sessions' }} />
      <Stack.Screen name="wallets" options={{ title: 'Manage Wallets' }} />
      <Stack.Screen name="hawlats" options={{ title: 'Hawlat / Dhar' }} />
      <Stack.Screen name="categories" options={{ title: 'Categories & Sources' }} />
      <Stack.Screen name="charges" options={{ title: 'BD Cash-Out & ATM Rules' }} />
      <Stack.Screen name="budgets" options={{ title: 'Monthly Budgets' }} />
      <Stack.Screen name="export" options={{ title: 'Export Data' }} />
      <Stack.Screen name="guide" options={{ title: 'How to Use Finlo' }} />
    </Stack>
  );
}
