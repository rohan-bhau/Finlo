import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useDispatch, useSelector } from 'react-redux';
import { AlertTriangle, Bell, CheckCircle2, X } from 'lucide-react-native';
import type { AppDispatch, RootState } from '../store';
import { closeNotifications } from '../store/uiSlice';
import { useAppTheme } from '../hooks/useAppTheme';
import { useLiveNotifications } from '../hooks/useLiveNotifications';

export function NotificationsSheet(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const isOpen = useSelector((state: RootState) => state.ui.isNotificationsOpen);
  const { colors } = useAppTheme();
  const items = useLiveNotifications();

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={() => {
        dispatch(closeNotifications());
      }}
    >
      <View className="flex-1 justify-end bg-black/45">
        <View className="max-h-[75%] rounded-t-3xl border-t border-surface-border bg-surface px-5 pb-8 pt-4 dark:border-slate-800 dark:bg-slate-900">
          <View className="mb-4 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Bell size={20} color={colors.brand} />
              <Text className="text-lg font-bold text-ink dark:text-slate-50">
                Live alerts ({items.length})
              </Text>
            </View>
            <Pressable
              onPress={() => dispatch(closeNotifications())}
              accessibilityRole="button"
              className="h-10 w-10 items-center justify-center"
            >
              <X size={22} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView>
            {items.length === 0 ? (
              <View className="items-center py-8">
                <CheckCircle2 size={36} color={colors.brand} />
                <Text className="mt-3 text-base font-semibold text-ink dark:text-slate-100">
                  All clear right now
                </Text>
                <Text className="mt-1 text-center text-sm text-ink-secondary dark:text-slate-400">
                  Alerts appear here automatically when your bKash Priyo quota, NPSB ATM tier,
                  monthly budget, or 3-day month grace window needs attention.
                </Text>
              </View>
            ) : (
              <View className="gap-3">
                {items.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      dispatch(closeNotifications());
                      router.push({
                        pathname: item.route as never,
                        params: item.params,
                      });
                    }}
                    accessibilityRole="button"
                    className="rounded-xl border border-surface-border bg-surface-muted p-4 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <View className="flex-row items-center gap-2">
                      <AlertTriangle
                        size={18}
                        color={item.severity === 'danger' ? colors.danger : colors.warning}
                      />
                      <Text className="flex-1 text-base font-semibold text-ink dark:text-slate-100">
                        {item.title}
                      </Text>
                    </View>
                    <Text className="mt-1.5 text-sm leading-5 text-ink-secondary dark:text-slate-400">
                      {item.body}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
