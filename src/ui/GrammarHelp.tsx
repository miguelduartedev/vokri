import { View } from 'react-native';
import type { LearningLanguage } from '@/domain/languages';
import { grammarEnrichment, type grammarAssistance } from '@/domain/course/grammar-enrichment';
import { useLocale } from '@/i18n/context';
import { Control, Icon, Type } from './primitives';
import { useTheme } from './theme';
import { EducationalBlocks } from './grammar';

export function GrammarHelp({ language, assistance, expanded, onToggle, onReference }: {
  language: LearningLanguage;
  assistance: ReturnType<typeof grammarAssistance>;
  expanded: boolean;
  onToggle: () => void;
  onReference: (conceptId: string) => void;
}) {
  const { t, locale } = useLocale();
  const { colors } = useTheme();
  if (!assistance.length) return null;
  return (
    <View>
      <Control accessibilityLabel={t('grammar.help')} accessibilityState={{ expanded }} onPress={onToggle}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8 }}>
        <Icon name="library" tint={colors.ink} />
        <Type variant="label" style={{ flex: 1 }}>{t('grammar.help')}</Type>
        <View style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}>
          <Icon name="down" tint={colors.secondary} />
        </View>
      </Control>
      {expanded && (
        <View style={{ backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8, gap: 12 }}>
          {assistance.map((item) => {
            const concept = grammarEnrichment(language, item.conceptId);
            return (
              <View key={item.conceptId} style={{ gap: 4 }}>
                {concept && <>
                  <Type variant="section" accessibilityRole="header">{concept.title[locale]}</Type>
                  <Type variant="caption" color={colors.secondary}>{concept.terminology[locale]}</Type>
                </>}
                <Type>{item.explanation[locale]}</Type>
                {!!item.blocks?.length && <EducationalBlocks blocks={item.blocks} language={language} />}
                {concept && <Control onPress={() => onReference(item.conceptId)}
                  accessibilityLabel={t('grammar.openReference', { concept: concept.title[locale] })}
                  style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 }}>
                  <Type variant="label" style={{ flexShrink: 1 }}>{t('grammar.learnMore')}</Type>
                  <Icon name="right" tint={colors.ink} />
                </Control>}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
