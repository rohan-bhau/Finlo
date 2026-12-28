import { ActivityIndicator, Pressable, Text } from 'react-native';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'outline';
}

export function PrimaryButton({
  label,
  onPress,
  isLoading = false,
  disabled = false,
  variant = 'primary',
}: PrimaryButtonProps): JSX.Element {
  const isDisabled = disabled || isLoading;
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      className={`h-12 flex-row items-center justify-center rounded-xl px-4 ${
        isPrimary
          ? isDisabled
            ? 'bg-brand/60'
            : 'bg-brand active:bg-brand-dark'
          : 'border border-surface-border bg-surface active:bg-surface-muted dark:border-slate-700 dark:bg-slate-900'
      }`}
    >
      {isLoading ? (
        <ActivityIndicator color={isPrimary ? '#FFFFFF' : '#059669'} />
      ) : (
        <Text
          className={`text-base font-semibold ${
            isPrimary ? 'text-white' : 'text-ink dark:text-slate-100'
          }`}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
