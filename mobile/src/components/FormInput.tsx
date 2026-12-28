import { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';

interface FormInputProps extends TextInputProps {
  label: string;
  error?: string;
  isPassword?: boolean;
}

export function FormInput({
  label,
  error,
  isPassword = false,
  onFocus,
  onBlur,
  ...rest
}: FormInputProps): JSX.Element {
  const [isVisible, setIsVisible] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-semibold text-ink-secondary dark:text-slate-300">
        {label}
      </Text>
      <View
        className={`flex-row items-center rounded-xl border bg-surface px-3.5 dark:bg-slate-900 ${
          error
            ? 'border-danger'
            : isFocused
              ? 'border-brand'
              : 'border-surface-border dark:border-slate-700'
        }`}
      >
        <TextInput
          className="h-12 flex-1 text-base text-ink dark:text-slate-100"
          placeholderTextColor="#94A3B8"
          secureTextEntry={isPassword && !isVisible}
          accessibilityLabel={label}
          accessibilityHint={error}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setIsVisible((prev) => !prev)}
            className="h-11 w-11 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel={isVisible ? 'Hide password' : 'Show password'}
          >
            {isVisible ? (
              <EyeOff size={18} color="#475569" />
            ) : (
              <Eye size={18} color="#475569" />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text className="mt-1 text-xs text-danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
