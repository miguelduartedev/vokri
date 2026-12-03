import { useLocale } from '@/i18n/context';
import { useHapticFeedback } from '@/feedback/haptics';
import { layout } from '@/ui/layout';
import { Tabs } from 'expo-router';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useCallback, useEffect, useRef } from 'react';
import { Control, Icon, Type } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

const tabs = {
  home: 'nav.home',
  course: 'nav.course',
  cards: 'nav.cards',
  review: 'nav.review',
  library: 'nav.library',
} as const;

// At accessibility sizes, horizontal scrolling preserves whole, fully scaled destination names.
function LargeTextTabs({ state, navigateToTab, emitter, insets }: BottomTabBarProps) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const itemWidth = Math.max(width / 3, 56 * fontScale + 24);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const revealSelected = useCallback(
    () =>
      scroll.current?.scrollTo({
        x: Math.max(0, (state.index + 0.5) * itemWidth - width / 2),
        animated: false,
      }),
    [state.index, itemWidth, width],
  );
  useEffect(revealSelected, [revealSelected]);
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        paddingBottom: insets.bottom,
        borderTopWidth: 1,
        borderColor: colors.border,
      }}
    >
      <ScrollView
        horizontal
        ref={scroll}
        onContentSizeChange={revealSelected}
        accessibilityRole="tablist"
      >
        {state.routes.map((route, index) => {
          const label = t(tabs[route.name as keyof typeof tabs]);
          const selected = index === state.index;
          return (
            <Control
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              haptic="action"
              onPress={() => {
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!selected && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={{
                width: itemWidth,
                paddingVertical: 10,
                alignItems: 'center',
                borderBottomWidth: 3,
                borderColor: selected ? colors.ink : 'transparent',
              }}
            >
              <Type variant="label" color={selected ? colors.ink : colors.secondary}>
                {label}
              </Type>
            </Control>
          );
        })}
      </ScrollView>
    </View>
  );
}
export default function TabLayout() {
  const { t } = useLocale();
  const tap = useHapticFeedback();
  const { colors, fonts } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const largeLabels = width / fontScale < 230;
  const labelStyle = { fontSize: 11, fontFamily: fonts ? 'Inter' : undefined };
  return (
    <Tabs
      backBehavior="history"
      tabBar={largeLabels ? (props) => <LargeTextTabs {...props} /> : undefined}
      screenListeners={{ tabPress: () => tap() }}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: true,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.secondary,
        tabBarStyle: {
          height: 62 + bottom + Math.max(0, fontScale - 1) * 18,
          paddingTop: 4,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: labelStyle,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {(Object.keys(tabs) as (keyof typeof tabs)[]).map((name) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(tabs[name]),
            tabBarAccessibilityLabel: t(tabs[name]),
            tabBarIcon: ({ focused }) => (
              <View
                style={{
                  width: 42,
                  height: 32,
                  borderRadius: layout.controlRadius,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: focused ? colors.selected : 'transparent',
                }}
              >
                <Icon name={name} tint={focused ? colors.onSelected : colors.secondary} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
