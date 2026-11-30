import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { languages, languageIds, type LearningLanguage } from '../../domain/languages';
import { Control, Type } from '../../ui/primitives';
import { useTheme } from '../../ui/theme';
import { useLearning } from '../provider';
import { elapsedLabel, goalProgress, localDay, spokenDuration } from './calendar';

export function useDailyGoal() {
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  return store.time.state()?.target ?? null;
}
export function TodaysLearning() {
  const store = useLearning(),
    target = useDailyGoal();
  const day = localDay(new Date(store.now()));
  const totals = store.time.dailyTotals(day);
  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 4,
        }}
      >
        <Type variant="title" accessibilityRole="header">
          Today’s learning
        </Type>
        <Control onPress={() => router.push('/daily-goal')}>
          <Type variant="label">{target ? 'Edit goal' : 'Set goal'}</Type>
        </Control>
      </View>
      <DailyRows totals={totals} target={target} />
    </View>
  );
}
export function DailyRows({
  totals,
  target,
  ids = languageIds,
}: {
  totals: Record<LearningLanguage, number>;
  target: number | null;
  ids?: readonly LearningLanguage[];
}) {
  const { colors, dark } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale <= 360;
  return (
    <View style={{ gap: 12 }}>
      {ids.map((id) => {
        const ms = totals[id],
          name = languages[id].name;
        const elapsed = elapsedLabel(ms);
        const p = target ? goalProgress(ms, target) : null;
        const status = p && (p.reached ? 'Goal reached' : p.remaining + ' min left');
        const amount = target
          ? (ms < 3600000 ? elapsed.replace(' min', '') : elapsed) + ' / ' + target + ' min'
          : elapsed;
        const spoken = spokenDuration(ms);
        const numerator =
          ms === 0 || (ms >= 60000 && ms < 3600000) ? String(Math.floor(ms / 60000)) : spoken;
        const label =
          target && p
            ? name +
              ', ' +
              numerator +
              ' of ' +
              target +
              (target === 1 ? ' minute, ' : ' minutes, ') +
              (p.reached
                ? 'goal reached'
                : p.remaining + (p.remaining === 1 ? ' minute remaining' : ' minutes remaining'))
            : name + ', ' + spoken;
        return (
          <View
            key={id}
            accessible
            accessibilityRole={target ? 'progressbar' : 'text'}
            accessibilityLabel={label}
            style={{ gap: 6 }}
          >
            <View
              style={{
                flexDirection: stack ? 'column' : 'row',
                alignItems: stack ? 'flex-start' : 'center',
                flexWrap: 'wrap',
                gap: stack ? 3 : 8,
              }}
            >
              <Type variant="label">{name}</Type>
              {p && !stack && (
                <Type variant="caption" color={colors.secondary}>
                  {status}
                </Type>
              )}
              <Type style={stack ? undefined : { marginLeft: 'auto' }}>{amount}</Type>
              {p && stack && (
                <Type variant="caption" color={colors.secondary}>
                  {status}
                </Type>
              )}
            </View>
            {p && (
              <View
                style={{
                  height: 5,
                  borderRadius: 3,
                  overflow: 'hidden',
                  backgroundColor: colors.secondary + (dark ? '8C' : 'B3'),
                }}
              >
                <View
                  style={{
                    width: `${100 * p.fraction}%`,
                    backgroundColor: colors.action,
                    height: 5,
                    borderRadius: 3,
                  }}
                />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}
