import { useStudyActivity } from '../learning/time/runtime';
import { cardsRoutes, callerRoutes, type StudyCaller } from '../navigation/destinations';
import { useHapticFeedback } from '@/feedback/haptics';
import { useStudyFeedback } from '@/feedback/study-feedback';
import { router, useFocusEffect } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, ScrollView, View, useWindowDimensions } from 'react-native';
import { LearningFrame } from '@/ui/LearningFrame';
import { collectionRoute } from './collection-controls';
import { blankDraft, personalPrefix, type LearningItem } from '@/domain/learning/personal';
import { getVocabularyItem } from '@/domain/vocabulary/registry';
import { getDeck } from '@/domain/vocabulary/decks';
import { languages, type LearningLanguage } from '@/domain/languages';
import {
  selectNew,
  type DirectionChoice,
  type Origin,
  type Session,
  type SessionMode,
} from '@/domain/learning/model';
import { localDueTime, useDailyLearning } from './use-daily-learning';
import { reviewBatchSize } from '../domain/learning/review';
import { useLearning, useInventory } from '@/learning/provider';
import { Type, Button, Control, Icon, Surface } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';
import { Flashcard, RatingActions, ratingColors } from '@/ui/flashcard';
import { ContextualCard, contextualControls } from './ContextualCard';
import { DirectionChoices } from '@/ui/preferences';
import { useLearningAction } from '@/cards/study-controls';

function returnTo(language: LearningLanguage, origin: Origin) {
  if (origin.kind === 'today') return router.dismissTo(cardsRoutes.today);
  if (origin.kind === 'collection') return router.dismissTo(collectionRoute(language, origin.id));
  if (origin.kind === 'deck' && getDeck(language, origin.id))
    return router.dismissTo({
      pathname: '/cards/discover/deck/[deckId]',
      params: { language, deckId: origin.id },
    });
  if (origin.kind === 'word' && origin.id.startsWith(personalPrefix))
    return router.dismissTo({ pathname: '/personal/[id]', params: { id: origin.id, language } });
  if (origin.kind === 'word' && getVocabularyItem({ languageId: language, wordId: origin.id }))
    return router.dismissTo({
      pathname: '/cards/discover/word/[wordId]',
      params: { language, wordId: origin.id },
    });
  router.dismissTo(cardsRoutes.discover);
}
function sessionOrigin(session: Session): Origin {
  return session.originKind === 'today' || !session.originId
    ? { kind: 'today' }
    : { kind: session.originKind, id: session.originId };
}
export function Study({
  language,
  origin,
  context,
  initialChoice,
  mode,
  startedSessionId,
  caller,
}: {
  language: LearningLanguage;
  origin: Origin;
  context?: string[];
  initialChoice: DirectionChoice;
  mode: SessionMode;
  startedSessionId?: string;
  caller?: StudyCaller;
}) {
  const store = useLearning();
  const { session, eligible } = useInventory(language);
  const daily = useDailyLearning(language);
  const review = (session?.mode ?? mode) === 'review_due';
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { run, error } = useLearningAction();
  const [choice, setChoice] = useState(initialChoice);
  function startSession(replaceId?: string) {
    if (mode === 'review_due') store.startReview(language, replaceId);
    else store.start(language, origin, choice, context, replaceId);
  }
  const [view, setView] = useState<'study' | 'resume' | 'leave' | 'replace'>(() =>
    session && session.id !== startedSessionId && session.phase !== 'completed'
      ? 'resume'
      : 'study',
  );
  const tap = useHapticFeedback();
  const feedback = useStudyFeedback(view === 'study');
  const [presentError, setPresentError] = useState(false);
  const [retry, setRetry] = useState(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const cards = session ? store.cards(session.id) : [];
  const card = cards.find((c) => c.pass === session?.phase && c.position === session.cursor);
  const contextual = session?.mode === 'review_due' ? store.contextualReview(session.id) : [];
  const contextCard = card?.pass === 'first' && contextual.find(({ position }) => position === card.position);
  let item: LearningItem | undefined = card && store.resolve(language, card.wordId);
  const historical =
    !!card?.contentRevision &&
    (item?.source !== 'personal' || item.content.revision !== card.contentRevision);
  if (card?.rating && historical)
    item = {
      source: 'personal',
      content: {
        ...blankDraft,
        displayForm: card.targetSnapshot!,
        english: card.englishSnapshot!,
        wordId: card.wordId,
        languageId: language,
        revision: card.contentRevision!,
      },
    };

  const studying = view === 'study' && !!card && !!(item || contextCard) && !presentError;
  const interact = useStudyActivity(
    session?.languageId ?? language,
    studying ? (review ? 'review' : 'cards') : undefined,
    session?.id,
  );
  const sessionId = session?.id;
  const pass = card?.pass;
  const position = card?.position;
  const needsPresentation = !!card && (!card.shownAt || (!item && !contextCard));
  useEffect(() => {
    if (view !== 'study' || !sessionId || !pass || position === undefined || !needsPresentation)
      return;
    const frame = requestAnimationFrame(() => {
      try {
        store.present(language, sessionId, { pass, position });
        setPresentError(false);
      } catch {
        setPresentError(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [store, language, sessionId, pass, position, view, needsPresentation, retry]);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [sessionId, pass, position, view, session?.phase]);
  const source = session ? sessionOrigin(session) : origin;
  const missingPersonalOrigin =
    source.kind === 'word' &&
    source.id.startsWith(personalPrefix) &&
    !store.personal(language, source.id);
  const unifiedCaller = caller === 'home' || caller === 'review';
  const returnLabel = caller === 'home' ? 'Back to Home' : caller === 'review' ? 'Back to Review' : 'Back to Today';
  function leave(explicit?: Origin) {
    run(() => {
      if (session?.phase === 'completed') store.dismiss(language, session.id);
      if (!explicit && caller && caller !== 'origin') return router.dismissTo(callerRoutes[caller]);
      const destination = explicit ?? (caller === 'origin' ? origin : source);
      if (destination.kind === 'collection' && !store.collection(language, destination.id))
        router.dismissTo(cardsRoutes.collections);
      else if (
        destination.kind === 'word' && destination.id.startsWith(personalPrefix) &&
        !store.personal(language, destination.id)
      ) router.dismissTo(cardsRoutes.myWords);
      else returnTo(language, destination);
    });
  }
  function back() {
    if (view === 'replace') setView('resume');
    else if (view === 'leave') setView('study');
    else if (view === 'study' && session && session.phase !== 'completed') setView('leave');
    else leave();
  }
  useFocusEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  });
  const first = cards.filter((c) => c.pass === 'first' && !c.skipped);
  const revisits = cards.filter((c) => c.pass === 'revisit' && !c.skipped);
  const objective = contextual.filter(({ receipt }) => receipt);
  const completedPositions = new Set(objective.map(({ position }) => position));
  const attempts = first.filter((c) => c.rating || completedPositions.has(c.position));
  const studied = attempts.length;
  const revisited = revisits.filter((c) => c.rating).length;
  let count = 0;
  if (!session || view === 'replace') {
    const candidates = store.today(language, store.now(), view === 'replace');
    count =
      mode === 'review_due'
        ? Math.min(candidates.due.length, reviewBatchSize)
        : selectNew(context ? eligible : candidates.newWords, context).length;
  }
  const name = languages[language].name;
  let title = '',
    stage = review ? 'DUE REVIEW' : 'NEW WORDS',
    counter = '',
    progress = 0,
    body: ReactNode,
    actions: ReactNode,
    secondary: ReactNode;
  if (!session) {
    title = review
      ? count
        ? 'Review due cards.'
        : 'All caught up.'
      : count
        ? 'Learn new words.'
        : 'No new words here.';
    body = count ? (
      <>
        <Type>
          {count} {name}{' '}
          {review ? (count === 1 ? 'card' : 'cards') : count === 1 ? 'word' : 'words'} ready to
          study.
        </Type>
        {!review && (
          <>
            <Type variant="eyebrow">CARD DIRECTION</Type>
            <DirectionChoices language={language} value={choice} onSelect={setChoice} />
          </>
        )}
      </>
    ) : (
      <Type>
        {review ? 'No cards are due for review.' : 'Add words in Discover to start learning.'}
      </Type>
    );
    actions = count ? (
      <Button
        label={review ? 'Start review' : 'Start session'}
        onPress={() => run(() => startSession())}
      />
    ) : review ? (
      <Button
        label={returnLabel}
        onPress={() => leave(unifiedCaller ? undefined : { kind: 'today' })}
      />
    ) : (
      <Button label="Explore words" onPress={() => router.dismissTo(cardsRoutes.discover)} />
    );
  } else if (view === 'leave') {
    title = 'Leave for now?';
    stage = 'A SHORT PAUSE';
    body = <Type>Your ratings are saved. You can pick up with this card when you return.</Type>;
    secondary = <Button variant="secondary" label="Leave session" onPress={() => leave()} />;
    actions = <Button label="Continue studying" onPress={() => setView('study')} />;
  } else if (view === 'replace') {
    title = 'Start a new session?';
    body = (
      <>
        <Type>
          Your ratings and study words stay saved. Unrated cards remain available for study.
        </Type>
        {!!count && mode === 'learn_new' && (
          <DirectionChoices language={language} value={choice} onSelect={setChoice} />
        )}
      </>
    );
    secondary = (
      <Button variant="secondary" label="Keep current session" onPress={() => setView('resume')} />
    );
    actions = (
      <Button
        label={count ? 'End and start new' : 'End unfinished session'}
        onPress={() =>
          run(() => {
            startSession(session.id);
            setView('study');
          })
        }
      />
    );
  } else if (view === 'resume' && session.phase !== 'completed') {
    title = 'Continue where you left off.';
    stage = 'PAUSED SESSION';
    body = (
      <Surface>
        <Type variant="title">
          {name} {contextual.length ? 'vocabulary review' : 'flashcards'}
        </Type>
        <Type>
          {studied} of {first.length} {review ? 'cards' : 'words'}{' '}
          {contextual.length ? 'attempted' : 'rated'}
        </Type>
      </Surface>
    );
    secondary = (
      <Button variant="secondary" label="Start a new session" onPress={() => setView('replace')} />
    );
    actions = (
      <Button
        label={contextual.length ? 'Resume review' : 'Resume flashcards'}
        onPress={() => setView('study')}
      />
    );
  } else if (session.phase === 'offer') {
    title = 'A few to revisit.';
    stage = 'FIRST PASS COMPLETE';
    counter = studied + ' studied';
    progress = 1;
    body = (
      <>
        <Type>Take one more look at words you marked Again or Almost.</Type>
        <Surface>
          {revisits.map((c) => (
            <Type key={c.position}>
              {c.targetSnapshot ??
                store.resolve(language, c.wordId)?.content.displayForm ??
                'Unavailable word'}
              {review && ' · ' + c.direction}
            </Type>
          ))}
        </Surface>
      </>
    );
    secondary = (
      <Button
        variant="secondary"
        haptic="action"
        label="Finish session"
        onPress={() =>
          run(() => {
            if (store.chooseRevisit(language, session.id, false)) feedback('complete');
          })
        }
      />
    );
    actions = (
      <Button
        label={
          'Revisit ' +
          revisits.length +
          (review
            ? revisits.length === 1
              ? ' card'
              : ' cards'
            : revisits.length === 1
              ? ' word'
              : ' words')
        }
        onPress={() => run(() => store.chooseRevisit(language, session.id, true))}
      />
    );
  } else if (session.phase === 'completed') {
    title =
      studied === 0
        ? 'Session finished.'
        : review
          ? 'Session complete.'
          : 'New words to return to.';
    stage = review ? 'SCHEDULED REVIEW' : 'SESSION FINISHED';
    counter = studied + ' studied';
    progress = 1;
    body = (
      <>
        <Type>
          {studied === 0
            ? 'You can start another session from Today.'
            : review
              ? (contextual.length ? 'Each result applies to its own review direction.' : 'Your ratings set the next review for each direction.')
              : 'Your ratings are saved on this device.'}
        </Type>
        <Surface>
          <Type>
            {review ? (contextual.length ? 'Review directions attempted' : 'Cards reviewed') : 'New words studied'} · {studied}
          </Type>
          {review && (
            <Type variant="title">
              {[
                ...new Set(
                  attempts
                    .map(
                      (c) =>
                        c.targetSnapshot ?? store.resolve(language, c.wordId)?.content.displayForm,
                    )
                    .filter(Boolean),
                ),
              ].join(' · ')}
            </Type>
          )}
          {review && (
            <Type>
              Distinct words · {new Set(attempts.map((c) => c.wordId)).size}
            </Type>
          )}
          {review && studied > 0 && (
            <Type variant="caption">
              {contextual.length ? 'Cards self-ratings · ' : ''}
              {(['Knew It', 'Almost', 'Again'] as const)
                .map((rating) => rating + ' · ' + first.filter((c) => c.rating === rating).length)
                .join('   /   ')}
            </Type>
          )}
          {!!objective.length && (
            <>
              <Type>Objective results · {objective.filter((c) => c.receipt?.action === 'Knew It').length} correct · {objective.filter((c) => c.receipt?.action === 'Again').length} to revisit · {objective.filter((c) => !c.receipt?.action).length} still due</Type>
              <Type>Supported exercise retries · {objective.filter((c) => c.practice).length}</Type>
            </>
          )}
          <Type>Items revisited · {revisited}</Type>
          {review && (
            <Type>
              {daily.dueWords
                ? daily.dueWords +
                  (daily.dueWords === 1 ? ' word remains due.' : ' words remain due.')
                : 'No vocabulary is due now.'}
            </Type>
          )}
        </Surface>
      </>
    );
    const moreDue = review && daily.dueWords > 0;
    const returnButton = (
      <Button
        label={returnLabel}
        variant={moreDue ? 'secondary' : 'primary'}
        onPress={() => leave(unifiedCaller ? undefined : { kind: 'today' })}
      />
    );
    actions = moreDue ? (
      <Button
        label="Continue reviewing"
        onPress={() => run(() => store.continueReview(language, session.id))}
      />
    ) : (
      returnButton
    );
    secondary = (
      <>
        {review && (
          <Button
            variant="secondary"
            label="Explore words"
            onPress={() =>
              run(() => {
                store.dismiss(language, session.id);
                router.dismissTo(cardsRoutes.discover);
              })
            }
          />
        )}
        {!unifiedCaller && source.kind !== 'today' && (
          <Button
            variant="secondary"
            label={
              source.kind === 'collection'
                ? store.collection(language, source.id)
                  ? 'Back to collection'
                  : 'Back to collections'
                : source.kind === 'deck'
                  ? 'Back to collection'
                  : missingPersonalOrigin
                    ? 'Back to My Words'
                    : 'Back to word'
            }
            onPress={() => leave(source)}
          />
        )}
        {moreDue && returnButton}
      </>
    );
  } else if (card && contextCard) {
    const index = first.findIndex((entry) => entry.position === card.position);
    counter = index + 1 + ' of ' + first.length;
    stage = 'REVIEW · WRITTEN EXERCISE';
    progress = (index + Number(!!contextCard.receipt)) / first.length;
    const contextualProps = {
      occurrence: contextCard,
      shown: !!card.shownAt,
      onDraft: (value: string) =>
        run(() => {
          interact();
          store.draftContextual(language, session.id, card, value);
        }),
      onSubmit: (value: string | null) =>
        run(() => {
          interact();
          store.submitContextual(language, session.id, card, value);
        }),
      onPractise: () =>
        run(() => {
          interact();
          store.practiseContextual(language, session.id, card);
        }),
      onNext: () =>
        run(() => {
          interact();
          if (store.next(language, session.id, card)) feedback('complete');
        }),
    };
    body = <ContextualCard {...contextualProps} />;
    ({ primary: actions, secondary } = contextualControls(contextualProps));
  } else if (card && item) {
    const total = card.pass === 'first' ? first.length : revisits.length;
    const index = (card.pass === 'first' ? first : revisits).findIndex(
      (c) => c.position === card.position,
    );
    counter = index + 1 + ' of ' + total;
    stage =
      card.pass === 'first'
        ? review
          ? 'REVIEW · FIRST PASS'
          : 'LEARNING · FIRST PASS'
        : 'ANOTHER LOOK';
    progress = (index + (card.rating ? 1 : 0)) / total;
    const reveal = () => run(() => {
      interact();
      if (store.reveal(language, session.id, card)) feedback('reveal');
    });
    const originTitle =
      source.kind === 'collection'
        ? store.collection(language, source.id)?.name
        : source.kind === 'deck'
          ? getDeck(language, source.id)?.title
          : undefined;
    const schedule =
      card.rating && !historical && card.pass === 'first'
        ? store.reviewState(language, card)
        : undefined;
    body = (
      <>
        {!card.rating && (
          <Type variant="eyebrow" color={colors.secondary}>
            {(originTitle ?? name).toUpperCase()} ·{' '}
            {card.pass === 'first'
              ? review
                ? card.firstPractice
                  ? 'FIRST PRACTICE · ' + card.direction.toUpperCase()
                  : 'SCHEDULED REVIEW'
                : 'NEW WORDS'
              : 'SAME-SESSION REVISIT'}
          </Type>
        )}
        <Flashcard
          item={item}
          direction={card.direction}
          revealed={!!card.revealedAt}
          reveal={reveal}
        />
        {card.rating && (
          <Surface
            style={{
              backgroundColor: ratingColors[card.rating],
              borderColor: ratingColors[card.rating],
            }}
          >
            <Type accessibilityLiveRegion="polite" color="#183B35" variant="label">
              {card.rating} · Rating saved
            </Type>
            {review && card.pass === 'first' && !!card.firstPractice && (
              <Type variant="caption" color="#183B35">
                First practice · {card.direction}
              </Type>
            )}
            {schedule && (
              <Type variant="caption" color="#183B35">
                Next {card.direction} review · {localDueTime(schedule.dueAt)}
              </Type>
            )}
          </Surface>
        )}
      </>
    );
    actions = card.rating ? (
      <Button
        haptic="action"
        label="Next card"
        onPress={() =>
          run(() => {
            interact();
            if (store.next(language, session.id, card)) feedback('complete');
            else tap();
          })
        }
      />
    ) : card.revealedAt ? (
      <RatingActions
        onRate={(rating) =>
          run(() => {
            interact();
            if (store.rate(language, session.id, card, rating)) feedback(rating);
          })
        }
      />
    ) : (
      <Button
        haptic="action"
        android_disableSound
        label="Show answer"
        disabled={!card.shownAt}
        onPress={reveal}
      />
    );
  }
  return (
    <LearningFrame
      scrollRef={scroll}
      scrollProps={{ onScrollBeginDrag: interact }}
      primary={
        presentError ? (
          <Button label="Retry opening card" onPress={() => setRetry((n) => n + 1)} />
        ) : (
          actions
        )
      }
      secondary={secondary}
      header={
        <>
          <View
            style={{
              paddingHorizontal: 24,
              flexDirection: 'row',
              gap: 10,
              alignItems: 'center',
              minHeight: 60,
            }}
          >
            <Control
              accessibilityLabel={contextual.length ? 'Close review' : 'Close flashcards'}
              onPress={back}
            >
              <Icon name="close" tint={colors.ink} />
            </Control>
            <Type variant="label" style={{ flex: 1 }}>
              {contextual.length ? 'Vocabulary review' : 'Flashcards'}
            </Type>
            {width / fontScale >= 300 && (
              <Type variant="eyebrow">{review ? 'DUE REVIEW' : 'NEW WORDS'}</Type>
            )}
          </View>
          <View style={{ paddingHorizontal: 24, gap: 6 }}>
            <View
              style={{
                flexDirection: width / fontScale < 320 ? 'column' : 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              <Type variant="eyebrow" color={colors.secondary}>
                {stage}
              </Type>
              {!!counter && (
                <Type variant="caption" accessibilityLiveRegion="polite">
                  {counter}
                </Type>
              )}
            </View>
            {!!counter && !(review && session?.phase === 'completed') && (
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
                style={{ height: 4, borderRadius: 3, backgroundColor: colors.border }}
              >
                <View
                  style={{
                    height: 4,
                    borderRadius: 3,
                    backgroundColor: colors.action,
                    width: `${progress * 100}%`,
                  }}
                />
              </View>
            )}
          </View>
        </>
      }
    >
      {session?.phase === 'completed' && !review && (
        <View
          accessible={false}
          importantForAccessibility="no"
          style={{
            height: 48,
            width: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.selected,
          }}
        >
          <Type variant="title" color={colors.onSelected}>
            ✓
          </Type>
        </View>
      )}
      {!!title && (
        <Type accessibilityRole="header" variant="display">
          {title}
        </Type>
      )}
      {body}
      {cards.some((c) => c.skipped) && (
        <Type accessibilityLiveRegion="polite">A changed or unavailable entry was skipped.</Type>
      )}
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </LearningFrame>
  );
}
