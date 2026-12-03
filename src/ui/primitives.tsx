import { useLocale } from '@/i18n/context';
import { useHapticFeedback } from '@/feedback/haptics';
import { layout } from '@/ui/layout';
import { Image } from 'expo-image';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from './theme';

const variants = StyleSheet.create({
  display: { fontSize: 35, lineHeight: 38 },
  page: { fontSize: 31, lineHeight: 35 },
  title: { fontSize: 24, lineHeight: 28 },
  section: { fontSize: 17, lineHeight: 24 },
  body: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 15, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 17 },
  eyebrow: { fontSize: 11, lineHeight: 16, letterSpacing: 0.5 },
});

export function Type({
  variant = 'body',
  color,
  style,
  ...props
}: ComponentProps<typeof Text> & {
  variant?: keyof typeof variants;
  color?: string;
}) {
  const { colors, fonts } = useTheme();
  const editorial = variant === 'display' || variant === 'page' || variant === 'title';
  const strong = variant === 'section' || variant === 'label' || variant === 'eyebrow';
  const family = editorial ? 'Newsreader' : strong ? 'InterSemiBold' : 'Inter';
  return (
    <Text
      {...props}
      style={[
        variants[variant],
        {
          color: color ?? colors.ink,
          fontFamily: fonts ? family : editorial ? 'serif' : undefined,
          fontWeight: !fonts && strong ? '600' : undefined,
        },
        style,
      ]}
    />
  );
}

const icons = {
  home: require('../../assets/icons/home.svg'),
  course: require('../../assets/icons/course.svg'),
  cards: require('../../assets/icons/cards.svg'),
  review: require('../../assets/icons/review.svg'),
  library: require('../../assets/icons/library.svg'),

  collectionArrow: require('../../assets/icons/collection-arrow.svg'),
  search: require('../../assets/icons/search.svg'),
  filter: require('../../assets/icons/filter.svg'),
  close: require('../../assets/icons/close.svg'),
  today: require('../../assets/icons/today.svg'),
  discover: require('../../assets/icons/discover.svg'),
  'my-words': require('../../assets/icons/my-words.svg'),
  settings: require('../../assets/icons/settings.svg'),
  back: require('../../assets/icons/back.svg'),
  down: require('../../assets/icons/down.svg'),
  right: require('../../assets/icons/right.svg'),
  selected: require('../../assets/icons/selected.svg'),
  unselected: require('../../assets/icons/unselected.svg'),
};
export type IconName = keyof typeof icons;
export function Icon({ name, tint }: { name: IconName; tint?: string }) {
  const size = name === 'down' ? 13 : name === 'back' ? 21 : name === 'right' ? 20 : 22;
  return (
    <Image
      accessible={false}
      source={icons[name]}
      tintColor={tint}
      contentFit="contain"
      style={{ width: size, height: size }}
    />
  );
}

export function Control({
  children,
  style,
  onPress,
  haptic = 'tap',
  ...props
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  haptic?: 'tap' | 'action';
  style?: StyleProp<ViewStyle>;
  ref?: React.Ref<React.ComponentRef<typeof View>>;
}) {
  const pulse = useHapticFeedback();
  const [focused, setFocused] = useState(false);
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={onPress && ((event) => {
        if (haptic === 'tap') pulse();
        onPress(event);
      })}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        { minHeight: layout.touchTarget, minWidth: layout.touchTarget, justifyContent: 'center' },
        style,
        focused && { outlineWidth: 2, outlineColor: colors.focus, outlineOffset: -2 },
        (pressed || props.disabled) && { opacity: 0.7 },
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  accessibilityLabel,
  accessibilityState,
  android_disableSound,
  haptic,
  onPress,
  disabled,
  align = 'center',
  variant = 'primary',
}: {
  label: string;
  accessibilityLabel?: string;
  accessibilityState?: PressableProps['accessibilityState'];
  android_disableSound?: boolean;
  onPress: () => void;
  haptic?: 'tap' | 'action';
  disabled?: boolean;
  align?: 'left' | 'center';
  variant?: 'primary' | 'secondary';
}) {
  const { colors } = useTheme();
  return (
    <Control
      haptic={haptic}
      android_disableSound={android_disableSound}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      style={{
        minHeight: layout.buttonHeight,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: layout.controlRadius,
        alignItems: align === 'left' ? 'flex-start' : 'center',
        backgroundColor: variant === 'primary' ? colors.action : colors.surface,
        borderWidth: variant === 'primary' ? 0 : 1,
        borderColor: colors.border,
      }}
    >
      <Type
        variant="label"
        color={variant === 'primary' ? colors.onAction : colors.ink}
        style={{ textAlign: align }}
      >
        {label}
      </Type>
    </Control>
  );
}

export function Surface({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: layout.cardRadius,
          padding: 18,
          gap: layout.cardGap,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Wordmark({ unified = false }: { unified?: boolean }) {
  const { t } = useLocale();
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={unified ? "Vokri" : "Vokri Cards"}
      style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}
    >
      <Type variant="title" style={{ fontSize: 28, lineHeight: 34 }}>
        vokri
      </Type>
      {!unified && <Type variant="eyebrow" color={colors.secondary} style={{ fontSize: 10 }}>{t('common.cards')}</Type>}
    </View>
  );
}
