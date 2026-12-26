import { Image } from 'expo-image';
import { Platform } from 'react-native';

// On the website, the copy the splash in public/index.html has already downloaded.
const FULL = Platform.OS === 'web' ? '/logo.webp' : require('../../assets/images/logo.webp');

/**
 * The Sanchalana logo on white, which its white "S" needs. `full` is the whole logo with the
 * name; without it, just the symbol, because the name can't be read at small sizes.
 */
export function BrandMark({ size = 30, full }: { size?: number; full?: boolean }) {
  return (
    <Image
      source={full ? FULL : require('../../assets/images/logo-mark.png')}
      accessibilityLabel={full ? 'Sanchalana News TV' : ''}
      style={{ width: size, height: size, borderRadius: size * 0.2, backgroundColor: '#fff' }}
    />
  );
}
