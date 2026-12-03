import type { FlashcardSnapshot } from '../domain/learning/flashcard-content';
import { translatedNote } from '../domain/vocabulary/localisation';
import { useLocale } from '@/i18n/context';
import { View, useWindowDimensions } from 'react-native';
import type { Translator } from '../i18n/messages';
import { ratings, type Direction, type Rating } from '../domain/learning/model';
import type { LearningItem } from '../domain/learning/personal';
import { Control, Surface, Type } from './primitives';
import { FinnishCatalogueForms, suppliedForms } from './vocabulary';
import { useTheme } from './theme';

export function Flashcard({
  item,
  direction,
  revealed,
  reveal,
  snapshot,
}: {
  item: LearningItem;
  direction: Direction;
  revealed: boolean;
  reveal: () => void;
  snapshot?: FlashcardSnapshot;
}) {
  const { t, languageName, counterpart, locale } = useLocale();
  const { colors } = useTheme();
  const language = languageName(item.content.languageId);
  const forward = direction === 'recognition';
  const learningLanguage = item.content.languageId;
  const meaningLocale = item.source === 'personal' ? undefined : snapshot?.locale ?? 'en';
  const meaningName = !meaningLocale ? t('cards.authoredMeaning')
    : meaningLocale === 'en' ? t('language.english') : languageName(meaningLocale);
  const target = snapshot?.target ?? item.content.displayForm;
  const meaning = snapshot?.meaning ?? item.content.english;
  const fallbackExample = item.source === 'curated' && item.content.example;
  const example = snapshot ? snapshot.example : fallbackExample
    ? { target: fallbackExample.learning, meaning: fallbackExample.english, locale: 'en' as const }
    : undefined;
  const prompt = forward ? target : meaning;
  const answer = forward ? meaning : target;
  const note = item.source === 'curated' && item.content.languageId === 'sv' ? translatedNote(item.content, locale) : undefined;
  const frozenHint = meaningLocale && meaningLocale !== counterpart
    ? t('cards.savedCounterpart', { language: meaningName })
    : undefined;
  const { height } = useWindowDimensions();
  const details = (
    item.source === 'curated'
      ? suppliedForms(item.content, t)
      : [
          [t('myWords.dictionaryForm'), item.content.lemma],
          [t('myWords.context'), item.content.context],
          [t('myWords.forms'), item.content.forms],
          [t('myWords.personalNote'), item.content.note],
        ].filter(([, value]) => !!value)
  )
    .map(([label, value]) => label + ' · ' + value)
    .join('\n');
  const front = (
    <>
      <Type variant="eyebrow" color={colors.secondary}>
        {(forward ? language : meaningName).toUpperCase()} / {t(revealed ? 'cards.revealed' : 'cards.recall').toUpperCase()}
      </Type>
      <Type variant="display" accessibilityRole="header" accessibilityLanguage={forward ? learningLanguage : meaningLocale} style={{ fontSize: 42, lineHeight: 47 }}>
        {prompt}
      </Type>
    </>
  );
  if (!revealed)
    return (
      <Control
        haptic="action"
        android_disableSound
        accessibilityLabel={t('cards.showFront', { prompt })}
        onPress={reveal}
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 22,
          padding: 24,
          minHeight: Math.max(240, Math.min(370, height * 0.45)),
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          gap: 14,
        }}
      >
        {front}
        {frozenHint && <Type variant="caption" color={colors.secondary}>{frozenHint}</Type>}
        <View style={{ flex: 1, minHeight: 36 }} />
        <Type color={colors.secondary}>{t(forward ? 'cards.tryMeaning' : 'cards.tryExpression')}</Type>
        <Type
          variant="caption"
          color={colors.secondary}
          style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 12 }}
        >{t('cards.tapCardOrChooseShowAnswer')}</Type>
      </Control>
    );
  return (
    <Surface
      style={{ borderRadius: 22, padding: 24, gap: 16, minHeight: Math.min(418, height * 0.5) }}
    >
      {front}
      {frozenHint && <Type variant="caption" color={colors.secondary}>{frozenHint}</Type>}
      <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 14, gap: 6 }}>
        <Type variant="eyebrow">{(forward ? meaningName : language).toUpperCase()}{" " + t('cards.answer')}</Type>
        <Type variant="title" accessibilityLanguage={forward ? meaningLocale : learningLanguage}>{answer}</Type>
      </View>
      {example && (
        <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.muted, gap: 4 }}>
          <Type variant="caption" accessibilityLanguage={learningLanguage}>{example.target}</Type>
          <Type variant="caption" color={colors.secondary} accessibilityLanguage={example.locale}>
            {example.meaning}{meaningLocale !== example.locale && (' · ' + (example.locale === 'en' ? t('language.english') : languageName(example.locale)))}
          </Type>
        </View>
      )}
      {!!details && <Type variant="caption">{details}</Type>}
      {item.source === 'curated' && item.content.languageId === 'fi' && (
        <FinnishCatalogueForms key={item.content.wordId + direction} item={item.content} />
      )}
      {item.source === 'curated' && item.content.languageId === 'sv' && !!item.content.spokenForms && (
        <Type variant="caption">{t('cards.spoken') + " "}{item.content.spokenForms}</Type>
      )}
      {note && (
        <Type variant="caption" color={colors.secondary}>
          {note}
        </Type>
      )}
    </Surface>
  );
}
export const ratingColors: Record<Rating, string> = {
  Again: '#FCE9DE',
  Almost: '#C9D8F6',
  'Knew It': '#D6EAE0',
};

const ratingKeys = { Again: 'cards.againRating', Almost: 'cards.almostRating', 'Knew It': 'cards.knewItRating' } as const;
export const ratingLabel = (rating: Rating, t: Translator['t']) => t(ratingKeys[rating]);

export function RatingActions({ onRate }: { onRate: (rating: Rating) => void }) {
  const { t } = useLocale();
  return (
    <View style={{ gap: 10 }}>
      <Type variant="eyebrow">{t('cards.howWellDidYouRemember')}</Type>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {ratings.map((rating) => (
          <Control
            key={ratingLabel(rating, t)}
            haptic="action"
            onPress={() => onRate(rating)}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingHorizontal: 4,
              paddingVertical: 12,
              minHeight: 56,
              borderRadius: 13,
              backgroundColor: ratingColors[rating],
            }}
          >
            <Type variant="label" color="#183B35" style={{ textAlign: 'center' }}>
              {ratingLabel(rating, t)}
            </Type>
          </Control>
        ))}
      </View>
    </View>
  );
}
