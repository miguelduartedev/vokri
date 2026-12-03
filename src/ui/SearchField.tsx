import { useLocale } from '@/i18n/context';
import { TextInput, View } from 'react-native';
import { Control, Icon } from './primitives';
import { useTheme } from './theme';

export function SearchField({
  query,
  change,
  label,
}: {
  query: string;
  change: (q: string) => void;
  label: string;
}) {
  const { t } = useLocale();
  const { colors, fonts } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 12,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Icon name="search" tint={colors.secondary} />
      <TextInput
        value={query}
        onChangeText={change}
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={{
          flex: 1,
          minHeight: 50,
          color: colors.ink,
          fontSize: 16,
          fontFamily: fonts ? 'Inter' : undefined,
        }}
      />
      {!!query && (
        <Control accessibilityLabel={t('cards.clearSearch')} onPress={() => change('')}>
          <Icon name="close" tint={colors.secondary} />
        </Control>
      )}
    </View>
  );
}
