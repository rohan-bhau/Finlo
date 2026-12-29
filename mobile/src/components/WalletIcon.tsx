import { Image, View, type ImageSourcePropType } from 'react-native';
import { Banknote, Landmark, Wallet } from 'lucide-react-native';
import type { WalletType } from '@finlo/shared';

const BRAND_LOGOS: Partial<Record<WalletType, ImageSourcePropType>> = {
  BKASH: require('../../assets/wallets/bkash.png'),
  NAGAD: require('../../assets/wallets/nagad.png'),
  ROCKET: require('../../assets/wallets/rocket.png'),
};

interface WalletIconProps {
  type: WalletType;
  size?: number;
}

export function WalletIcon({ type, size = 28 }: WalletIconProps): JSX.Element {
  const iconSize = Math.round(size * 0.56);
  const radius = Math.round(size * 0.28);
  const brandLogo = BRAND_LOGOS[type];

  if (brandLogo) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: type === 'NAGAD' ? 0.5 : 0,
          borderColor: 'rgba(148, 163, 184, 0.4)',
          backgroundColor: type === 'NAGAD' ? '#FFFFFF' : 'transparent',
        }}
      >
        <Image
          source={brandLogo}
          style={{ width: size, height: size }}
          resizeMode="cover"
        />
      </View>
    );
  }

  if (type === 'CASH') {
    return (
      <View
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#059669' }}
        className="items-center justify-center"
      >
        <Banknote size={iconSize} color="#FFFFFF" />
      </View>
    );
  }

  if (type === 'BANK') {
    return (
      <View
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#2563EB' }}
        className="items-center justify-center"
      >
        <Landmark size={iconSize} color="#FFFFFF" />
      </View>
    );
  }

  return (
    <View
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#475569' }}
      className="items-center justify-center"
    >
      <Wallet size={iconSize} color="#FFFFFF" />
    </View>
  );
}
