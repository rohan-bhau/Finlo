import { Stack } from 'expo-router';

export default function ModalsLayout(): JSX.Element {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        presentation: 'modal',
        contentStyle: { backgroundColor: '#F8FAFC' },
      }}
    />
  );
}
