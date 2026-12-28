import { Pressable, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useDispatch, useSelector } from 'react-redux';
import { Bell, Menu, Moon, Sun } from 'lucide-react-native';
import type { AppDispatch, RootState } from '../store';
import { openDrawer, openNotifications } from '../store/uiSlice';
import { useAppTheme } from '../hooks/useAppTheme';
import { useLiveNotifications } from '../hooks/useLiveNotifications';
import { FinloLogo } from './FinloLogo';

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  badgeElement?: JSX.Element;
  showLogo?: boolean;
  rightExtra?: JSX.Element;
}

export function AppHeader({
  title,
  subtitle,
  badge,
  badgeElement,
  showLogo = false,
  rightExtra,
}: AppHeaderProps): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const { mode, colors, switchTheme } = useAppTheme();
  const notifications = useLiveNotifications();

  const initial = (user?.name ?? user?.email ?? 'F').slice(0, 1).toUpperCase();

  return (
    <View className="flex-row items-center justify-between border-b border-surface-border bg-surface px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
      <View className="flex-1 flex-row items-center gap-2.5 pr-3">
        {showLogo ? (
          <View className="flex-row items-center gap-2.5">
            <FinloLogo size={34} showWordmark={false} />
            <View>
              <View className="flex-row items-center gap-2">
                <Text className="text-xl font-bold tracking-tight text-ink dark:text-slate-50">
                  Finlo
                </Text>
                {badgeElement ? (
                  badgeElement
                ) : badge ? (
                  <View className="rounded-full bg-brand-tint px-2.5 py-0.5 dark:bg-emerald-950">
                    <Text className="text-xs font-semibold text-brand-dark dark:text-emerald-300">
                      {badge}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        ) : (
          <View className="flex-1">
            <Text
              numberOfLines={1}
              className="text-xl font-bold tracking-tight text-ink dark:text-slate-50"
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                className="mt-0.5 text-xs text-ink-secondary dark:text-slate-400"
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        )}
      </View>

      <View className="flex-row items-center gap-2">
        {rightExtra}

        <Pressable
          onPress={(e) =>
            switchTheme(mode === 'dark' ? 'light' : 'dark', {
              x: e.nativeEvent.pageX,
              y: e.nativeEvent.pageY,
            })
          }
          accessibilityRole="button"
          accessibilityLabel={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-10 w-10 items-center justify-center rounded-full border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800"
        >
          <Animated.View key={mode} entering={ZoomIn.duration(220)}>
            {mode === 'dark' ? (
              <Sun size={18} color="#FBBF24" />
            ) : (
              <Moon size={18} color={colors.ink} />
            )}
          </Animated.View>
        </Pressable>

        <Pressable
          onPress={() => dispatch(openNotifications())}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          className="relative h-10 w-10 items-center justify-center rounded-full border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800"
        >
          <Bell size={18} color={colors.ink} />
          {notifications.length > 0 ? (
            <View className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-danger" />
          ) : null}
        </Pressable>

        <Pressable
          onPress={() => dispatch(openDrawer())}
          accessibilityRole="button"
          accessibilityLabel="Open profile menu"
          className="relative h-10 w-10 items-center justify-center rounded-full bg-brand"
        >
          <Text className="text-sm font-bold text-white">{initial}</Text>
          <View className="absolute -bottom-0.5 -right-0.5 h-4 w-4 items-center justify-center rounded-full border border-surface bg-ink dark:border-slate-900 dark:bg-slate-200">
            <Menu size={10} color={colors.isDark ? '#0F172A' : '#FFFFFF'} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}
