import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface GoogleAuthButtonProps {
  label?: string;
  onPress: () => void;
  isLoading?: boolean;
  disabled?: boolean;
}

function GoogleIcon(): JSX.Element {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.09 3.57-5.17 3.57-8.85Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28a12 12 0 0 0 0 10.76l4-3.09Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </Svg>
  );
}

export function GoogleAuthButton({
  label = 'Continue with Google',
  onPress,
  isLoading = false,
  disabled = false,
}: GoogleAuthButtonProps): JSX.Element {
  const isDisabled = disabled || isLoading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      className={`h-12 flex-row items-center justify-center rounded-xl border border-surface-border bg-surface px-4 dark:border-slate-700 dark:bg-slate-900 ${
        isDisabled ? 'opacity-60' : 'active:bg-surface-muted dark:active:bg-slate-800'
      }`}
    >
      {isLoading ? (
        <ActivityIndicator color="#059669" />
      ) : (
        <View className="flex-row items-center gap-2.5">
          <GoogleIcon />
          <Text className="text-sm font-semibold text-ink dark:text-slate-100">{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
