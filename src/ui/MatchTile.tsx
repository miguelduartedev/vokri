import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { Control, Type } from './primitives';
import { useTheme } from './theme';

export function MatchTileControl({
  label,
  children,
  selected,
  missed,
  resolved,
  correct,
  disabled,
  onPress,
  style,
}: {
  label: string;
  children: ReactNode;
  selected?: boolean;
  missed?: boolean;
  resolved?: boolean;
  correct?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: ViewStyle;
}) {
  const { colors, dark } = useTheme();
  const marked = selected || correct;
  const unavailable = !!(disabled || resolved);
  return (
    <View style={resolved ? { opacity: 0.52 } : undefined}>
      <Control
        haptic="action"
        accessibilityLabel={label}
        accessibilityState={{ selected: !!selected, disabled: unavailable }}
        disabled={unavailable}
        onPress={onPress}
        style={{
          padding: 10,
          borderWidth: 2,
          borderColor: missed
            ? dark
              ? '#DE9D8F'
              : '#9A4939'
            : marked
              ? colors.action
              : colors.fieldBorder,
          backgroundColor: marked ? colors.selected : undefined,
          borderRadius: 8,
          ...style,
        }}
      >
        <Type color={marked ? colors.onSelected : undefined} style={{ textAlign: 'center' }}>
          {children}
        </Type>
      </Control>
    </View>
  );
}
