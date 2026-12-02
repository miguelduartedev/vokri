import { useEffect, useMemo, useState } from 'react';
import { Animated, View, useWindowDimensions } from 'react-native';
import type { MatchRound, MatchTile } from '../domain/learning/word-match';
import { languages } from '../domain/languages';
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
  height: number;
  selected: boolean;
  missed: boolean;
  correct: boolean;
  blocked: boolean;
  reduceMotion: boolean;
  onPress: () => void;
}) {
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
          correct ? 'Correct' : missed ? 'Try another pair' : selected ? 'Selected' : '',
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
        {value}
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
  const { width, fontScale } = useWindowDimensions();
  const { deck, checkpoint: cp } = round;
  const height = useMemo(
    () =>
      tileHeight(
        deck.pairs.flatMap(({ english, target }) => [english, target]),
        (width - 58) / 2,
        fontScale,
      ),
    [deck.pairs, width, fontScale],
  );
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {(['left', 'right'] as const).map((side) => {
        const language = side === 'left' ? 'English' : languages[round.languageId].name;
        return (
          <View key={side} style={{ flex: 1, gap: 8 }}>
            <Type variant="eyebrow" style={{ textAlign: 'center' }}>
              {language}
            </Type>
            {cp[side].map((pair, slot) => {
              if (pair === null) return <View key={slot} style={{ height }} />;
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
                  label={language}
                  value={deck.pairs[pair][side === 'left' ? 'english' : 'target']}
                  height={height}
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
