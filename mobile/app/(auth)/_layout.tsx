import { Stack } from 'expo-router';

export default function AuthLayout(): JSX.Element {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        animationDuration: 280,
        contentStyle: { backgroundColor: '#F8FAFC' },
      }}
    />
  );
}
