import { Stack } from 'expo-router';

export default function SettingsLayout(): JSX.Element {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTintColor: '#0F172A',
        headerShadowVisible: false,
        contentStyle: { backgroundColor: '#F8FAFC' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Profile & Settings' }} />
      <Stack.Screen name="profile" options={{ title: 'Edit Profile' }} />
      <Stack.Screen name="security" options={{ title: 'Security & Sessions' }} />
      <Stack.Screen name="wallets" options={{ title: 'Manage Wallets' }} />
      <Stack.Screen name="categories" options={{ title: 'Categories & Sources' }} />
      <Stack.Screen name="charges" options={{ title: 'BD Cash-Out & ATM Rules' }} />
      <Stack.Screen name="budgets" options={{ title: 'Monthly Budgets' }} />
      <Stack.Screen name="export" options={{ title: 'Export Data' }} />
    </Stack>
  );
}
