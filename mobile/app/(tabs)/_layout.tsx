import { Tabs } from 'expo-router';
import { useSelector } from 'react-redux';
import { CalendarDays, Home, ListOrdered, MessageSquare } from 'lucide-react-native';
import type { RootState } from '../../src/store';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { usePrefetchCoreData } from '../../src/hooks/usePrefetchCoreData';

export default function TabsLayout(): JSX.Element | null {
  const status = useSelector((state: RootState) => state.auth.status);
  const { colors } = useAppTheme();

  usePrefetchCoreData();

  if (status !== 'authenticated') {
    return null;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        tabBarStyle: {
          borderTopColor: colors.border,
          backgroundColor: colors.card,
          height: 68,
          paddingBottom: 10,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="ledger"
        options={{
          title: 'Hisab',
          tabBarIcon: ({ color, size }) => <ListOrdered size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="months"
        options={{
          title: 'Months',
          tabBarIcon: ({ color, size }) => <CalendarDays size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="coach"
        options={{
          title: 'Coach',
          tabBarIcon: ({ color, size }) => <MessageSquare size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
