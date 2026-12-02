import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from './theme';

export function LearningFrame({
  header,
  primary,
  secondary,
  children,
  scrollRef,
  scrollProps,
  overlay,
}: {
  header: ReactNode;
  primary: ReactNode;
  secondary?: ReactNode;
  children: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  scrollProps?: Pick<ScrollViewProps, 'onScrollBeginDrag' | 'scrollEnabled'>;
  overlay?: ReactNode;
}) {
  const { colors } = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const [available, setAvailable] = useState<number>();
  const compact = (available ?? height) < 585 || fontScale >= 1.65;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1 }} onLayout={(e) => setAvailable(e.nativeEvent.layout.height)}>
          {header}
          <ScrollView
            {...scrollProps}
            ref={scrollRef}
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={{ padding: 24, gap: 18 }}
          >
            {children}
            {compact && secondary && <View style={{ gap: 6 }}>{secondary}</View>}
          </ScrollView>
          {(primary || (!compact && secondary)) && (
            <View style={{ paddingHorizontal: 24, paddingVertical: 8, gap: 6 }}>
              {!compact && secondary}
              {primary}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
      {overlay}
    </SafeAreaView>
  );
}
