import { Text, type TextProps, type TextStyle } from 'react-native';

import { useFontScale, useTheme } from '@/hooks/ui';
import type { Palette } from '@/theme/colors';

type Props = TextProps & {
  size?: number;
  weight?: TextStyle['fontWeight'];
  color?: keyof Palette;
  lines?: number;
  /** Disable user text scaling (for badges, tab labels). */
  fixed?: boolean;
};

export function Txt({ size = 14, weight = '400', color = 'text', lines, fixed, style, ...rest }: Props) {
  const { c } = useTheme();
  const scale = useFontScale();
  const fontSize = fixed ? size : Math.round(size * scale);
  return (
    <Text
      numberOfLines={lines}
      style={[{ color: c[color], fontSize, fontWeight: weight, lineHeight: Math.round(fontSize * 1.4) }, style]}
      {...rest}
    />
  );
}
