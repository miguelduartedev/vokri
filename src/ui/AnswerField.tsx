import { useLocale } from '@/i18n/context';
import { TextInput, View } from 'react-native';
import type { LearningLanguage } from '../domain/languages';
import { Type } from './primitives';
import { useTheme } from './theme';

export function AnswerField({
  label,
  value,
  language,
  onChange,
  editable = true,
  multiline = false,
  lineCount,
  maxLength = 2000,
}: {
  label: string;
  value: string;
  language: LearningLanguage;
  onChange: (value: string) => void;
  editable?: boolean;
  multiline?: boolean;
  lineCount?: number;
  maxLength?: number;
}) {
  const { t, languageName } = useLocale();
  const { colors, fonts } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Type accessible={false} variant="label">{label}</Type>
      <TextInput
        accessibilityLabel={label}
        placeholder={(t('common.typeIn') + " ") + languageName(language)}
        placeholderTextColor={colors.secondary}
        editable={editable}
        value={value}
        multiline={multiline}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        maxLength={maxLength}
        onChangeText={onChange}
        style={{
          color: colors.ink,
          backgroundColor: colors.surface,
          borderColor: colors.fieldBorder,
          borderWidth: 1,
          borderRadius: 10,
          padding: 14,
          minHeight: lineCount ? 26 * lineCount + 28 : 52,
          textAlignVertical: multiline ? 'top' : undefined,
          fontSize: 18,
          fontFamily: fonts ? 'Inter' : undefined,
        }}
      />
    </View>
  );
}
