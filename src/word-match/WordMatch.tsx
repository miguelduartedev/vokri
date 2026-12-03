import { unitTitle } from '@/i18n/authored-course';
import { useLocale } from '@/i18n/context';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, BackHandler, View } from 'react-native';
import { useLearning } from '../learning/provider';
import { useStudyActivity } from '../learning/time/runtime';
import { useStudyFeedback } from '../feedback/study-feedback';
import { cardsRoutes } from '../navigation/destinations';
import { courseUnits } from '../domain/course';
import {
  matchLimit,
  matchOpening,
  type MatchConfig,
  type MatchTile,
} from '../domain/learning/word-match';
import { type LearningLanguage } from '../domain/languages';
import { LearningFrame } from '../ui/LearningFrame';
import { Button, Control, Icon, Surface, Type } from '../ui/primitives';
import { Sheet } from '../ui/preferences';
import { useTheme } from '../ui/theme';
import { useLearningAction } from '../cards/study-controls';
import { WordMatchBoard } from './WordMatchBoard';

const returnToCards = () => router.dismissTo(cardsRoutes.today);

const sources = {
  learned: 'match.learnedWords',
  unit: 'match.courseUnit',
  personal: 'cards.myWords',
  collection: 'match.collection',
  combined: 'match.combined',
} as const;
const sizes = [10, 20, 'all'] as const;

function Choice({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Control
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexGrow: 1,
        flexBasis: '44%',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: checked ? colors.action : colors.fieldBorder,
        backgroundColor: checked ? colors.selected : colors.surface,
      }}
    >
      <Type variant="label" color={checked ? colors.onSelected : colors.ink}>
        {checked ? '✓ ' : ''}
        {label}
      </Type>
    </Control>
  );
}

function Setup({
  language,
  start,
  config,
  setConfig,
  error,
}: {
  language: LearningLanguage;
  start: () => void;
  config: MatchConfig;
  setConfig: (config: MatchConfig) => void;
  error: string;
}) {
  const { t, languageName, counterpart, locale } = useLocale();
  const learning = useLearning();
  const revision = useSyncExternalStore(learning.subscribe, learning.getRevision);
  const { source, unitId, size, collectionId } = config;
  const collections = source === 'collection' ? learning.collections(language) : [];
  const units = useMemo(() => {
    const seen = new Set(learning.course.encounters(language).map(({ lessonId }) => lessonId));
    return courseUnits(language).filter(({ lessons }) =>
      lessons.some(({ lesson }) => seen.has(lesson.id)),
    );
    // Encounters are read from SQLite on a learning commit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learning, language, revision]);
  const pool = useMemo(
    () => learning.wordMatch.pool(language, { source, unitId, collectionId }, counterpart),
    // The same store instance publishes committed changes through revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [learning, language, source, unitId, collectionId, counterpart, revision],
  );
  const available = !!matchOpening(pool);
  const count = Math.min(pool.length, size === 'all' ? matchLimit : size);
  return (
    <LearningFrame
      header={<MatchHeader close={() => router.dismissTo(cardsRoutes.today)} />}
      primary={
        <Button
          label={available ? t('match.startCount', { count }) : t('match.startWordMatch2')}
          disabled={!available}
          onPress={start}
        />
      }
    >
      <Type variant="page" accessibilityRole="header">
        {t('match.practiceHeading', { language: languageName(language).toLocaleLowerCase() })}
      </Type>
      <Type variant="label">{t('match.wordsToPractise')}</Type>
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
      >
        {(Object.keys(sources) as (keyof typeof sources)[]).map((id) => (
          <Choice
            key={id}
            label={t(sources[id])}
            checked={source === id}
            onPress={() =>
              setConfig({
                size, source: id,
                ...(id === 'unit' && { unitId: units[0]?.unitId }),
                ...(id === 'collection' && { collectionId: learning.collections(language)[0]?.id }),
              })
            }
          />
        ))}
      </View>
      {source === 'unit' && (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('match.courseUnit')} style={{ gap: 8 }}>
          {units.length ? (
            units.map((unit) => (
              <Choice
                key={unit.unitId}
                label={unitTitle(unit, locale)}
                checked={unitId === unit.unitId}
                onPress={() => setConfig({ ...config, unitId: unit.unitId })}
              />
            ))
          ) : (
            <Type>{t('match.courseUnitsAppearHereAfterYouEncounter')}</Type>
          )}
        </View>
      )}
      {source === 'collection' && (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('match.collection')} style={{ gap: 8 }}>
          {collections.length ? collections.map((collection) => (
            <Choice key={collection.id} label={collection.name} checked={collectionId === collection.id}
              onPress={() => setConfig({ ...config, collectionId: collection.id })} />
          )) : <Type>{t('match.noCollections')}</Type>}
        </View>
      )}
      <Surface>
        <Type variant="section">
          {t('match.availablePairs', { count: pool.length })}
        </Type>
        {!available && (
          <Type>{t('match.chooseASourceWithAtLeastFour')}</Type>
        )}
        {pool.length > matchLimit && (
          <Type>{t('match.pairLimit', { count: matchLimit })}</Type>
        )}
      </Surface>
      {counterpart !== 'en' && pool.some((pair) => !pair.translation && !pair.personalRevision) && (
        <Type variant="caption">{t('match.translationAvailability')}</Type>
      )}
      <Type variant="label">{t('match.sessionSize')}</Type>
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
      >
        {sizes.map((option) => (
          <Choice
            key={option}
            checked={size === option}
            label={option === 'all' ? t('match.allEligible') : t('count.words', { count: option })}
            onPress={() => setConfig({ ...config, size: option })}
          />
        ))}
      </View>
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </LearningFrame>
  );
}

function MatchHeader({
  close,
  progress,
}: {
  close: () => void;
  progress?: { count: number; total: number; label: string };
}) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const percent =
    progress && progress.total ? Math.round((progress.count / progress.total) * 100) : 0;
  return (
    <View style={{ paddingHorizontal: 24, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 55 }}>
        <Control
          accessibilityLabel={t('match.closeWordMatch')}
          onPress={close}
          style={{ alignItems: 'center' }}
        >
          <Icon name="close" tint={colors.ink} />
        </Control>
        <Type variant="label">{t('cards.wordMatch')}</Type>
      </View>
      {progress && (
        <>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 4,
            }}
          >
            <Type variant="eyebrow">{progress.label}</Type>
            <Type variant="caption">
              {t('match.progress', { count: progress.count, total: progress.total })}</Type>
          </View>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={t('match.pairsMatched')}
            accessibilityValue={{ min: 0, max: progress.total, now: progress.count }}
            style={{ backgroundColor: colors.border, height: 4, borderRadius: 2 }}
          >
            <View
              style={{
                backgroundColor: colors.action,
                height: 4,
                borderRadius: 2,
                width: percent + '%',
              }}
            />
          </View>
        </>
      )}
    </View>
  );
}

export function WordMatch({ language }: { language: LearningLanguage }) {
  const { t, counterpart } = useLocale();
  const store = useLearning();
  const match = store.wordMatch;
  useSyncExternalStore(store.subscribe, store.getRevision);
  const round = match.current(language);
  const checkpoint = round?.checkpoint;
  const [config, setConfig] = useState<MatchConfig>({ source: 'learned', size: 10 });
  const [pause, setPause] = useState(false);
  const [resumed, setResumed] = useState(() => !!checkpoint && checkpoint.phase !== 'summary');
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const { error, run } = useLearningAction();
  const active = !!round && checkpoint?.phase !== 'summary';
  const interact = useStudyActivity(language, active && !pause ? 'cards' : undefined, round?.id);
  const feedback = useStudyFeedback(active && !pause);

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (live) setReduceMotion(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  const close = useCallback(() => {
    if (active) setPause(true);
    else returnToCards();
  }, [active, setPause]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  useFocusEffect(
    useCallback(() => {
      const saved = match.current(language);
      if (saved && saved.checkpoint.phase !== 'summary') match.act(saved, { type: 'reconcile' });
    }, [match, language]),
  );

  const roundId = round?.id;
  const roundRevision = round?.revision;
  const pendingKind = checkpoint?.feedback?.kind;
  const [settleError, setSettleError] = useState(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || !pendingKind || pause || settleError || reduceMotion === null) return;
    const timeout = setTimeout(
      () => {
        try {
          const saved = match.current(language);
          if (saved && saved.id === roundId && saved.revision === roundRevision)
            match.act(saved, { type: 'settle' });
        } catch {
          setSettleError(true);
        }
      },
      pendingKind === 'correct' ? (reduceMotion ? 0 : 280) : 650,
    );
    return () => clearTimeout(timeout);
  }, [
    focused,
    language,
    match,
    pendingKind,
    pause,
    reduceMotion,
    roundId,
    roundRevision,
    settleError,
  ]);
  const settle = () => setSettleError(false);

  const restart = (nextConfig: MatchConfig) =>
    run(() => {
      if (!match.start(language, nextConfig, round, Math.random, counterpart)) throw Error('Round unavailable');
      setResumed(false);
    });
  if (!round || !checkpoint || checkpoint.dismissed)
    return (
      <Setup
        language={language}
        config={config}
        setConfig={setConfig}
        start={() => restart(config)}
        error={error}
      />
    );

  function select(tile: MatchTile) {
    if (!round) return;
    interact();
    run(() => {
      const result = match.act(round, { type: 'tap', tile });
      if (result?.checkpoint.feedback?.kind === 'correct') {
        feedback('Knew It', 'saved');
        AccessibilityInfo.announceForAccessibility(t('match.correctPair'));
      } else if (result?.checkpoint.feedback?.kind === 'incorrect') {
        feedback('Again');
        AccessibilityInfo.announceForAccessibility(t('match.tryAnotherPair'));
      }
    });
  }

  const revisit = checkpoint.revisit;
  const summary = checkpoint.phase === 'summary';
  const canRepeat = summary && matchOpening(match.pool(language, round.deck.config, counterpart));
  const total = revisit?.queue.length ?? round.deck.pairs.length - checkpoint.skipped.length;
  const count = revisit?.matched.length ?? checkpoint.matched.length;
  const difficult = summary ? match.revisitCount(round) : 0;
  const nextStatus =
    pendingKind === 'incorrect'
      ? t('match.tryAnotherPair')
      : pendingKind === 'correct'
        ? t('match.correctPair')
        : checkpoint.selected
          ? t('match.chooseItsMatch')
          : t('match.chooseATile');
  let primary: ReactNode = <Type variant="label">{nextStatus}</Type>;
  let secondary: ReactNode;
  if (summary) {
    primary = (
      <Button
        label={t('match.practiseAgain')}
        disabled={!canRepeat}
        onPress={() => restart(round.deck.config)}
      />
    );
    secondary = (
      <>
        {!!difficult && (
          <Button
            variant="secondary"
            label={t('match.practiseDifficultWords')}
            onPress={() =>
              run(() => {
                if (match.act(round, { type: 'revisit' })) setResumed(false);
              })
            }
          />
        )}
        <Button
          variant="secondary"
          label={t('match.done')}
          onPress={() =>
            run(() => {
              if (match.act(round, { type: 'done' })) returnToCards();
            })
          }
        />
      </>
    );
  } else if (settleError) {
    primary = <Button label={t('match.retrySaving')} onPress={settle} />;
  }
  return (
    <LearningFrame
      header={
        <MatchHeader
          close={close}
          progress={{
            count,
            total,
            label: summary ? t('match.roundComplete') : revisit ? t('match.difficultWords') : t('match.firstPass'),
          }}
        />
      }
      primary={primary}
      secondary={secondary}
      scrollProps={{ onScrollBeginDrag: interact }}
      overlay={
        pause && (
          <Sheet
            title={t('match.pauseWordMatch')}
            description={t('match.yourBoardIsSavedYouCanPick')}
            onClose={() => setPause(false)}
          >
            <Button label={t('match.keepMatching')} onPress={() => setPause(false)} />
            <Button variant="secondary" label={t('course.saveAndLeave')} onPress={returnToCards} />
          </Sheet>
        )
      }
    >
      {summary ? (
        <>
          <Type variant="page" accessibilityRole="header">{t('match.practiceComplete')}</Type>
          <Surface>
            <Type>{t('match.distinctPairsMatched') + " "}{checkpoint.matched.length}</Type>
            {revisit && <Type>{t('match.pairsMatchedInTheRevisit') + " "}{revisit.matched.length}</Type>}
          </Surface>
          <Type>{t('match.wordMatchIsOptionalRecognitionPracticeYour')}</Type>
          {!canRepeat && (
            <Type>{t('match.chooseAnotherSourceFromCardsToStart')}</Type>
          )}
        </>
      ) : (
        <>
          {resumed && <Type variant="caption">{t('match.resumedRound')}</Type>}
          <WordMatchBoard round={round} select={select} reduceMotion={reduceMotion ?? true} />
        </>
      )}
      {!!checkpoint.skipped.length && (
        <Type variant="caption">{t('match.somePersonalWordsChangedAndWereSkipped')}</Type>
      )}
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </LearningFrame>
  );
}
