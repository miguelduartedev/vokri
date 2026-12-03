import { topicLabel, tierLabel } from '@/i18n/taxonomy';
import { translatedNote } from '../domain/vocabulary/localisation';
import { vocabularyPresentation } from '@/i18n/education';
import { translator, type Translator } from '@/i18n/messages';
import { useLocale } from '@/i18n/context';
import { memo, useState } from 'react';
import { View } from 'react-native';
import type { VocabularyItem } from '../domain/vocabulary/schema';
import { Control, Icon, Surface, Type } from './primitives';
import { useTheme } from './theme';

function partOfSpeechLabel(pos: VocabularyItem['partOfSpeech'], t: Translator['t']) {
  return t(`pos.${pos}`);
}

export const VocabularyRow = memo(function VocabularyRow({
  item,
  onOpen,
  inStudy = false,
}: {
  item: VocabularyItem;
  onOpen: (item: VocabularyItem) => void;
  inStudy?: boolean;
}) {
  const { t, counterpart, locale } = useLocale();
  const { colors } = useTheme();
  const { meaning, meaningLocale } = vocabularyPresentation(item, counterpart, locale);
  return (
    <Control
      accessibilityLabel={
        item.displayForm +
        ', ' +
        meaning +
        ', ' +
        partOfSpeechLabel(item.partOfSpeech, t) +
        (inStudy ? t('vocabulary.inStudy') : '')
      }
      onPress={() => onOpen(item)}
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 13,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Type variant="section">{item.displayForm}</Type>
        <Type variant="caption" color={colors.secondary}>
          {meaning} · {partOfSpeechLabel(item.partOfSpeech, t)}
          {counterpart !== meaningLocale && (' · ' + t('language.fallback'))}
          {inStudy && (' '+ t('vocabulary.inStudy2'))}
        </Type>
      </View>
      <Icon name="right" tint={colors.secondary} />
    </Control>
  );
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Type variant="eyebrow" color={colors.secondary}>
        {title}
      </Type>
      {children}
    </View>
  );
}

type FinnishItem = Extract<VocabularyItem, { languageId: 'fi' }>;
type FormRow = [label: string, value: string];

function definedForms(rows: [label: string, value: string | undefined][]): FormRow[] {
  return rows.filter((row): row is FormRow => row[1] !== undefined);
}

function finnishForms(item: FinnishItem, t = translator('en').t): FormRow[] {
  const forms = item.morphology;
  if (!forms) return [];
  switch (forms.kind) {
    case 'nominal':
      return definedForms([
        [t('vocabulary.genitive'), forms.genitive],
        [t('vocabulary.partitive'), forms.partitive],
        [t('vocabulary.plural'), forms.plural],
        [t('vocabulary.pluralGenitive'), forms.pluralGenitive],
        [t('vocabulary.pluralPartitive'), forms.pluralPartitive],
        [t('vocabulary.inessive'), forms.inessive],
        [t('vocabulary.illative'), forms.illative],
        [t('vocabulary.outOf'), forms.elative],
        [t('vocabulary.atOn'), forms.adessive],
        [t('vocabulary.toOnto'), forms.allative],
        [t('vocabulary.ablative'), forms.ablative],
        [t('vocabulary.comparative'), forms.comparative],
        [t('vocabulary.superlative'), forms.superlative],
        [t('vocabulary.consonantGradation'), forms.gradation],
      ]);
    case 'verb':
      return definedForms([
        [t('vocabulary.presentFirst'), forms.present1],
        [t('vocabulary.presentThirdPerson'), forms.present3],
        [t('vocabulary.pastFirst'), forms.past1],
        [t('vocabulary.pastThirdPerson'), forms.past3],
        [t('vocabulary.presentNegative'), forms.negative],
        [t('vocabulary.pastParticiple'), forms.pastParticiple],
        [t('vocabulary.verbType'), forms.verbType?.toString()],
        [t('vocabulary.consonantGradation'), forms.gradation],
      ]);
    case 'pronoun':
      return definedForms([
        [t('vocabulary.genitive'), forms.genitive],
        [t('vocabulary.partitive'), forms.partitive],
        [t('vocabulary.totalObject'), forms.object],
        [t('vocabulary.atOn'), forms.adessive],
        [t('vocabulary.allative'), forms.allative],
      ]);
    case 'negativeVerb':
      return [
        ['minä', forms.present1],
        ['sinä', forms.present2],
        ['hän', forms.present3],
        ['me', forms.present4],
        ['te', forms.present5],
        ['he', forms.present6],
      ];
  }
}

export function FinnishCatalogueForms({ item }: { item: FinnishItem }) {
  const { t, locale } = useLocale();
  const [expanded, setExpanded] = useState(false);
  const { colors } = useTheme();
  const forms = finnishForms(item, t);
  const note = translatedNote(item, locale);
  const hasMore = forms.length > 3 || !!note || !!item.spokenForms;
  if (!forms.length && !hasMore) return null;
  return (
    <View style={{ gap: 6 }}>
      {forms.slice(0, 3).map(([label, form]) => (
        <Type key={label} variant="caption">
          {label} · {form}
        </Type>
      ))}
      {hasMore && (
        <Control
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={{ alignSelf: 'flex-start' }}
        >
          <Type variant="label" color={colors.action}>
            {expanded ? t('vocabulary.hideFormsAndUsage') : t('vocabulary.moreFormsAndUsage')}
          </Type>
        </Control>
      )}
      {expanded && (
        <View style={{ gap: 6 }}>
          {forms.slice(3).map(([label, form]) => (
            <Type key={label} variant="caption">
              {label} · {form}
            </Type>
          ))}
          {item.spokenForms && (
            <Section title={t('vocabulary.spokenFinnish')}>
              <Type variant="caption">{item.spokenForms}</Type>
            </Section>
          )}
          {note && (
            <Section title={t('vocabulary.usageNote')}>
              <Type variant="caption">{note}</Type>
            </Section>
          )}
        </View>
      )}
    </View>
  );
}

export function suppliedForms(item: VocabularyItem, t = translator('en').t) {
  const swedish = item.languageId === 'sv' ? item : undefined;
  return [
    [t('vocabulary.gender'), swedish?.noun?.gender],
    [t('vocabulary.definiteSingular'), swedish?.noun?.definiteSingular],
    [t('vocabulary.indefinitePlural'), swedish?.noun?.indefinitePlural],
    [t('vocabulary.definitePlural'), swedish?.noun?.definitePlural],
    [t('vocabulary.present'), swedish?.verb?.present],
    [t('vocabulary.preterite'), swedish?.verb?.past],
    [t('vocabulary.supine'), swedish?.verb?.supine],
    [t('vocabulary.neuter'), swedish?.adjective?.neuter],
    [t('vocabulary.plural'), swedish?.adjective?.plural],
  ].filter(([, value]) => value);
}

export function VocabularyDetail({ item }: { item: VocabularyItem }) {
  const { t, locale, counterpart, languageName } = useLocale();
  const { colors } = useTheme();
  const presentation = vocabularyPresentation(item, counterpart, locale);
  const forms = item.languageId === 'fi' ? finnishForms(item, t) : suppliedForms(item, t);
  return (
    <Surface style={{ padding: 20, gap: 18 }}>
      <Type variant="eyebrow" color={colors.secondary}>
        {languageName(item.languageId).toUpperCase()} / {partOfSpeechLabel(item.partOfSpeech, t).toUpperCase()}
      </Type>
      <Type accessibilityRole="header" variant="display" style={{ fontSize: 42, lineHeight: 47 }}>
        {item.displayForm}
      </Type>
      <Type variant="section" accessibilityLanguage={presentation.meaningLocale}>{presentation.meaning}</Type>
      {presentation.meaningLocale !== counterpart && <Type variant="caption">{t('language.fallback')}</Type>}
      <View style={{ height: 1, backgroundColor: colors.border }} />
      {forms.length > 0 && (
        <Section title={t('vocabulary.forms')}>
          {forms.map(([label, value]) => (
            <Type key={label}>
              {label} · {value}
            </Type>
          ))}
        </Section>
      )}
      {item.example && (
        <Section title={t('vocabulary.inContext')}>
          <Type accessibilityLanguage={item.languageId}>{item.example.learning}</Type>
          <Type color={colors.secondary} accessibilityLanguage={presentation.exampleLocale}>{presentation.example}{presentation.exampleLocale !== counterpart && (' · ' + t('language.fallback'))}</Type>
        </Section>
      )}
      {item.spokenForms && (
        <Section title={item.languageId === 'fi' ? t('vocabulary.spokenFinnish') : t('vocabulary.spokenForms')}>
          <Type>{item.spokenForms}</Type>
        </Section>
      )}
      {presentation.notes && (
        <Section title={t('vocabulary.usageNote')}>
          <Type>{presentation.notes}</Type>
        </Section>
      )}
      <Type variant="caption" color={colors.secondary}>
        {item.lemma !== item.displayForm ? (t('vocabulary.dictionaryLemma') + " ") + item.lemma + '\n' : ''}
        {topicLabel(item.topic, t)} · {tierLabel(item.tier, t)}
      </Type>
    </Surface>
  );
}
