import { Image, Text, View } from 'react-native';

interface FinloLogoProps {
  size?: number;
  showWordmark?: boolean;
}

export function FinloLogo({ size = 48, showWordmark = true }: FinloLogoProps): JSX.Element {
  return (
    <View className="flex-row items-center gap-3">
      <Image
        source={require('../../assets/images/icon.png')}
        style={{ width: size, height: size, borderRadius: Math.round(size * 0.24) }}
        accessibilityLabel="Finlo logo"
      />
      {showWordmark ? (
        <Text className="text-2xl font-bold tracking-tight text-ink">Finlo</Text>
      ) : null}
    </View>
  );
}
