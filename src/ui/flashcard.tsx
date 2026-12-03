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
}: {
  item: LearningItem;
  direction: Direction;
  revealed: boolean;
  reveal: () => void;
}) {
  const { t, languageName, counterpart } = useLocale();
  const { colors } = useTheme();
  const language = languageName(item.content.languageId);
  const forward = direction === 'recognition';
  const prompt = forward ? item.content.displayForm : item.content.english;
  const answer = forward ? item.content.english : item.content.displayForm;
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
        {(forward ? language : t('cards.english')).toUpperCase()} / {t(revealed ? 'cards.revealed' : 'cards.recall').toUpperCase()}
      </Type>
      <Type variant="display" accessibilityRole="header" style={{ fontSize: 42, lineHeight: 47 }}>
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
        {counterpart !== 'en' && item.source === 'curated' && (
          <Type variant="caption" color={colors.secondary}>{t('language.fallback')}</Type>
        )}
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
      {counterpart !== 'en' && item.source === 'curated' && (
        <Type variant="caption" color={colors.secondary}>{t('language.fallback')}</Type>
      )}
      <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 14, gap: 6 }}>
        <Type variant="eyebrow">{(forward ? t('cards.english') : language).toUpperCase()}{" " + t('cards.answer')}</Type>
        <Type variant="title">{answer}</Type>
      </View>
      {item.source === 'curated' && item.content.example && (
        <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.muted, gap: 4 }}>
          <Type variant="caption">{item.content.example.learning}</Type>
          <Type variant="caption" color={colors.secondary}>
            {item.content.example.english}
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
      {item.source === 'curated' && item.content.languageId === 'sv' && item.content.notes && (
        <Type variant="caption" color={colors.secondary}>
          {item.content.notes}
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
