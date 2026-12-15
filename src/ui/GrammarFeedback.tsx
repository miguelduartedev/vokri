import { useState } from 'react';
import { Text, View } from 'react-native';
import type { GrammarFeedbackContent } from '@/domain/course/grammar-feedback';
import type { LearningLanguage } from '@/domain/languages';
import { useLocale } from '@/i18n/context';
import { Control, Icon, Type } from './primitives';
import { EducationalBlocks } from './grammar';
import { useTheme } from './theme';

function FeedbackForm({ value, language, segments, incorrect = false }: {
  value: string;
  language: LearningLanguage;
  segments?: readonly { text: string; emphasized?: boolean }[];
  incorrect?: boolean;
}) {
  const { colors } = useTheme();
  // Never apply authored segmentation to a different actual response.
  const safe = segments && segments.map((s) => s.text).join('') === value;
  return <Type variant="title" accessibilityLabel={value} accessibilityLanguage={language}>
    {safe ? segments.map((s, i) => <Text key={i} style={s.emphasized ? {
      backgroundColor: incorrect ? colors.correctionSurface : colors.grammarHighlight,
      color: incorrect ? colors.onCorrectionSurface : colors.onGrammarHighlight,
    } : undefined}>{s.text}</Text>) : value}
  </Type>;
}

export function GrammarFeedback({ content, language, submitted, model, heading, existingFeedback, onReference }: {
  content: GrammarFeedbackContent;
  language: LearningLanguage;
  submitted?: string;
  model: string;
  heading: string;
  existingFeedback: string;
  onReference?: () => void;
}) {
  const { t, locale } = useLocale();
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const worked = content.kind === 'worked';
  const correct = content.kind === 'reinforcement';
  const backgroundColor = worked ? colors.grammarHighlight : correct ? colors.selected : colors.correctionSurface;
  const color = worked ? colors.onGrammarHighlight : correct ? colors.onSelected : colors.onCorrectionSurface;
  const reference = onReference && (
    <Control accessibilityLabel={t('grammar.openReference', { concept: content.title[locale] })} onPress={onReference}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8 }}>
      <Type variant="label" style={{ flexShrink: 1 }}>{t('grammar.learnMore')}</Type>
      <Icon name="right" tint={colors.ink} />
    </Control>
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={{ backgroundColor, borderRadius: 14, padding: 14, gap: 4 }}>
        <Type variant="section" accessibilityRole="header" color={color}>{worked ? t('grammar.workThrough') : heading}</Type>
        <Type color={color}>{worked ? content.explanation[locale] : existingFeedback}</Type>
      </View>
      {submitted !== undefined && !worked && (
        <View style={{ gap: 2 }}>
          <Type variant="caption" color={colors.secondary}>{t('cards.yourAnswer')}</Type>
          <FeedbackForm value={submitted} language={language} incorrect={content.kind === 'correction'} segments={content.kind === 'correction' ? content.comparison?.submitted : undefined} />
        </View>
      )}
      {content.kind === 'correction' && (
        <>
          <View style={{ gap: 2 }}>
            <Type variant="caption" color={colors.secondary}>{t('grammar.correctForm')}</Type>
            <FeedbackForm value={model} language={language} segments={content.comparison?.model} />
          </View>
          <Type variant="section" accessibilityRole="header">{content.title[locale]}</Type>
          <Type>{content.explanation[locale]}</Type>
          <EducationalBlocks blocks={content.blocks} language={language} />
          {reference}
        </>
      )}
      {content.kind === 'reinforcement' && (
        <>
          <Control accessibilityLabel={t('grammar.whyWorks')} accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="library" tint={colors.ink} />
            <Type variant="label" style={{ flex: 1 }}>{t('grammar.whyWorks')}</Type>
            <View style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}>
              <Icon name="down" tint={colors.secondary} />
            </View>
          </Control>
          {expanded && <View style={{ gap: 8 }}>
            <Type>{content.explanation[locale]}</Type>
            <EducationalBlocks blocks={content.blocks} language={language} />
            {reference}
          </View>}
        </>
      )}
      {content.kind === 'worked' && (
        <>
          {content.steps.map((step, index) => (
            <View key={index} style={{ gap: 8, paddingTop: 8, borderTopWidth: index ? 1 : 0, borderColor: colors.border }}>
              <Type variant="section" accessibilityRole="header">{index + 1}. {step.title[locale]}</Type>
              <EducationalBlocks blocks={step.blocks} language={language} />
            </View>
          ))}
          {reference}
        </>
      )}
    </View>
  );
}
