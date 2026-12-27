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
  ...rest
}: FormInputProps): JSX.Element {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-ink">{label}</Text>
      <View
        className={`flex-row items-center rounded-lg border bg-surface px-3.5 ${
          error ? 'border-danger' : 'border-surface-border'
        }`}
      >
        <TextInput
          className="h-12 flex-1 text-base text-ink"
          placeholderTextColor="#94A3B8"
          secureTextEntry={isPassword && !isVisible}
          accessibilityLabel={label}
          accessibilityHint={error}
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
              <EyeOff size={20} color="#475569" />
            ) : (
              <Eye size={20} color="#475569" />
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
