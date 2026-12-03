import { matchGloss } from '@/domain/learning/word-match';
import { useLocale } from '@/i18n/context';
import { useEffect, useMemo, useState } from 'react';
import { Animated, View, useWindowDimensions } from 'react-native';
import type { MatchRound, MatchTile } from '../domain/learning/word-match';
import { MatchTileControl } from '../ui/MatchTile';
import { Type } from '../ui/primitives';

// Estimate wrapped lines from the whole frozen deck. A refill never changes the
// row height, and larger system text can grow all four rows into the scroll body.
function tileHeight(labels: readonly string[], width: number, scale: number) {
  const capacity = Math.max(1, (width - 24) / (16 * scale));
  let lines = 1;
  for (const label of labels) {
    let count = 1,
      remaining = capacity;
    for (const word of label.split(' ')) {
      const length = Array.from(word).reduce(
        (total, char) =>
          total +
          (/[ilI1’.,!']/u.test(char)
            ? 0.4
            : /[mwMW@%]/u.test(char)
              ? 1
              : /[^\u0000-\u024f]/u.test(char)
                ? 1.1
                : 0.72),
        0,
      );
      if (length + 0.35 <= remaining) remaining -= length + 0.35;
      else {
        const used = Math.ceil(length / capacity);
        count += used;
        remaining = used * capacity - length;
      }
    }
    lines = Math.max(lines, count);
  }
  return Math.max(64, Math.ceil(22 * scale * lines + 24));
}

function LiveTile({
  value,
  label,
  showLabel,
  textLanguage,
  height,
  selected,
  missed,
  correct,
  blocked,
  reduceMotion,
  onPress,
}: {
  value: string;
  label: string;
  showLabel: boolean;
  textLanguage?: string;
  height: number;
  selected: boolean;
  missed: boolean;
  correct: boolean;
  blocked: boolean;
  reduceMotion: boolean;
  onPress: () => void;
}) {
  const { t } = useLocale();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    opacity.setValue(1);
    if (!correct || reduceMotion) return;
    const animation = Animated.sequence([
      Animated.delay(75),
      Animated.timing(opacity, { toValue: 0.52, duration: 165, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [correct, opacity, reduceMotion]);
  return (
    <Animated.View style={{ opacity }}>
      <MatchTileControl
        label={[
          label,
          value,
          correct ? t('course.correct') : missed ? t('match.tryAnotherPair') : selected ? t('course.matchSelected') : '',
        ]
          .filter(Boolean)
          .join(', ')}
        selected={selected}
        correct={correct}
        missed={missed}
        disabled={blocked}
        onPress={onPress}
        style={{ height, borderRadius: 12, padding: 8 }}
      >
        <Type accessibilityLanguage={textLanguage}>{value}</Type>
        {showLabel && <Type variant="caption">{'\n' + label}</Type>}
      </MatchTileControl>
    </Animated.View>
  );
}

export function WordMatchBoard({
  round,
  select,
  reduceMotion,
}: {
  round: MatchRound;
  select: (tile: MatchTile) => void;
  reduceMotion: boolean;
}) {
  const { t, languageName } = useLocale();
  const { width, fontScale } = useWindowDimensions();
  const { deck, checkpoint: cp } = round;
  const labels = new Set(deck.pairs.map((pair) => pair.personalRevision ? 'personal' : pair.translation?.locale ?? 'en'));
  const mixed = labels.size > 1;
  const height = useMemo(
    () =>
      tileHeight(
        deck.pairs.flatMap((pair) => [matchGloss(pair), pair.target]),
        (width - 58) / 2,
        fontScale,
      ),
    [deck.pairs, width, fontScale],
  );
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {(['left', 'right'] as const).map((side) => {
        const only = labels.size === 1 ? [...labels][0] : undefined;
        const language = side !== 'left' ? languageName(round.languageId)
          : only === 'fi' || only === 'sv' ? languageName(only)
            : only === 'en' ? t('cards.english') : t('match.meanings');
        return (
          <View key={side} style={{ flex: 1, gap: 8 }}>
            <Type variant="eyebrow" style={{ textAlign: 'center' }}>
              {language}
            </Type>
            {cp[side].map((pair, slot) => {
              if (pair === null) return <View key={slot} style={{ height }} />;
              const record = deck.pairs[pair];
              const meaningLanguage = record.personalRevision ? t('cards.authoredMeaning')
                : record.translation ? languageName(record.translation.locale) : t('cards.english');
              const first = cp.feedback?.first;
              const second = cp.feedback?.second;
              const correct =
                cp.feedback?.kind === 'correct' &&
                ((first?.side === side && first.slot === slot) ||
                  (second?.side === side && second.slot === slot));
              const missed =
                cp.feedback?.kind === 'incorrect' && second?.side === side && second.slot === slot;
              return (
                <LiveTile
                  key={slot + '/' + pair}
                  label={side === 'left' ? meaningLanguage : language}
                  value={side === 'left' ? matchGloss(record) : record.target}
                  height={height + (mixed ? Math.ceil(fontScale * 18) : 0)}
                  showLabel={mixed && side === 'left'}
                  textLanguage={side === 'right' ? round.languageId : record.personalRevision ? undefined : record.translation?.locale ?? 'en'}
                  selected={cp.selected?.side === side && cp.selected.slot === slot}
                  correct={correct}
                  missed={missed}
                  blocked={cp.feedback?.kind === 'correct'}
                  reduceMotion={reduceMotion}
                  onPress={() => select({ side, slot, pair })}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
