import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LearningLanguage } from '../domain/languages';
import { Masthead } from './Masthead';
import { Control, Icon, Type } from './primitives';
import { useTheme } from './theme';

export function ShellPage({
  language,
  children,
  header,
}: PropsWithChildren<{ language: LearningLanguage; header?: ReactNode }>) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View style={{ paddingHorizontal: 24 }}>{header ?? <Masthead language={language} />}</View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 20,
          paddingBottom: 32,
          gap: 22,
        }}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function ActionRow({
  title,
  detail,
  onPress,
  expanded,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
  expanded?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Control
      onPress={onPress}
      accessibilityLabel={detail ? title + ', ' + detail : title}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      style={{
        minHeight: 62,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderColor: colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Type variant="label">{title}</Type>
        {detail && (
          <Type variant="caption" color={colors.secondary}>
            {detail}
          </Type>
        )}
      </View>
      <Icon name={expanded ? 'down' : 'right'} tint={colors.secondary} />
    </Control>
  );
}
