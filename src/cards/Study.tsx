import { useLocale } from '@/i18n/context';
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
import { type LearningLanguage } from '@/domain/languages';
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
import { Flashcard, RatingActions, ratingColors, ratingLabel } from '@/ui/flashcard';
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
  const { t, locale, languageName, counterpart } = useLocale();
  const store = useLearning();
  const { session, eligible } = useInventory(language);
  const daily = useDailyLearning(language);
  const review = (session?.mode ?? mode) === 'review_due';
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { run, error } = useLearningAction();
  const [choice, setChoice] = useState(initialChoice);
  function startSession(replaceId?: string) {
    if (mode === 'review_due') store.startReview(language, replaceId, counterpart);
    else store.start(language, origin, choice, context, replaceId, counterpart);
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
  const returnLabel = caller === 'home' ? t('cards.backToHome') : caller === 'review' ? t('cards.backToReview') : t('cards.backToToday');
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
  const name = languageName(language);
  let title = '',
    stage = review ? t('cards.dueReview') : t('cards.newWords'),
    counter = '',
    progress = 0,
    body: ReactNode,
    actions: ReactNode,
    secondary: ReactNode;
  if (!session) {
    title = review
      ? count
        ? t('cards.reviewDueCards')
        : t('cards.allCaughtUp')
      : count
        ? t('cards.learnNewWords')
        : t('cards.noNewWordsHere');
    body = count ? (
      <>
        <Type>
          {t(review ? 'cards.reviewCountReady' : 'cards.learnCountReady', { count, language: name })}
        </Type>
        {!review && (
          <>
            <Type variant="eyebrow">{t('cards.cardDirection')}</Type>
            <DirectionChoices language={language} value={choice} onSelect={setChoice} />
          </>
        )}
      </>
    ) : (
      <Type>
        {review ? t('cards.noCardsAreDueForReview') : t('cards.addWordsInDiscoverToStartLearning')}
      </Type>
    );
    actions = count ? (
      <Button
        label={review ? t('cards.startReview') : t('cards.startSession')}
        onPress={() => run(() => startSession())}
      />
    ) : review ? (
      <Button
        label={returnLabel}
        onPress={() => leave(unifiedCaller ? undefined : { kind: 'today' })}
      />
    ) : (
      <Button label={t('cards.exploreWords')} onPress={() => router.dismissTo(cardsRoutes.discover)} />
    );
  } else if (view === 'leave') {
    title = t('cards.leaveForNow');
    stage = t('cards.shortPause');
    body = <Type>{t('cards.yourRatingsAreSavedYouCanPick')}</Type>;
    secondary = <Button variant="secondary" label={t('cards.leaveSession')} onPress={() => leave()} />;
    actions = <Button label={t('cards.continueStudying')} onPress={() => setView('study')} />;
  } else if (view === 'replace') {
    title = t('cards.startNewSessionQuestion');
    body = (
      <>
        <Type>{t('cards.yourRatingsAndStudyWordsStaySaved')}</Type>
        {!!count && mode === 'learn_new' && (
          <DirectionChoices language={language} value={choice} onSelect={setChoice} />
        )}
      </>
    );
    secondary = (
      <Button variant="secondary" label={t('cards.keepCurrentSession')} onPress={() => setView('resume')} />
    );
    actions = (
      <Button
        label={count ? t('cards.endAndStartNew') : t('cards.endUnfinishedSession')}
        onPress={() =>
          run(() => {
            startSession(session.id);
            setView('study');
          })
        }
      />
    );
  } else if (view === 'resume' && session.phase !== 'completed') {
    title = t('cards.resumeHere');
    stage = t('cards.pausedSession');
    body = (
      <Surface>
        <Type variant="title">
          {t(contextual.length ? 'cards.languageVocabularyReview' : 'cards.languageFlashcards', { language: name })}
        </Type>
        <Type>
          {t(contextual.length ? 'cards.attemptedCount' : review ? 'cards.ratingCount' : 'cards.studyCount',
            { count: studied, total: first.length })}
        </Type>
      </Surface>
    );
    secondary = (
      <Button variant="secondary" label={t('cards.startANewSession2')} onPress={() => setView('replace')} />
    );
    actions = (
      <Button
        label={contextual.length ? t('cards.resumeReview') : t('cards.resumeFlashcards')}
        onPress={() => setView('study')}
      />
    );
  } else if (session.phase === 'offer') {
    title = t('cards.revisitHeading');
    stage = t('cards.firstPassComplete');
    counter = studied + ' studied';
    progress = 1;
    body = (
      <>
        <Type>{t('cards.takeOneMoreLookAtWordsYou')}</Type>
        <Surface>
          {revisits.map((c) => (
            <Type key={c.position}>
              {c.targetSnapshot ??
                store.resolve(language, c.wordId)?.content.displayForm ??
                t('cards.unavailableWord')}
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
        label={t('cards.finishSession')}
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
          (t('cards.revisit') + " ") +
          revisits.length +
          (review
            ? revisits.length === 1
              ? (" " + t('cards.card'))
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
        ? t('cards.sessionFinished')
        : review
          ? t('cards.sessionComplete')
          : t('cards.newWordsToReturnTo');
    stage = review ? t('cards.scheduledReview') : t('cards.sessionFinished2');
    counter = studied + ' studied';
    progress = 1;
    body = (
      <>
        <Type>
          {studied === 0
            ? t('cards.youCanStartAnotherSessionFromToday')
            : review
              ? (contextual.length ? t('cards.eachResultAppliesToItsOwnReview') : t('cards.yourRatingsSetTheNextReviewFor'))
              : t('cards.yourRatingsAreSavedOnThisDevice')}
        </Type>
        <Surface>
          <Type>
            {review ? (contextual.length ? t('cards.reviewDirectionsAttempted') : t('cards.cardsReviewed')) : t('cards.newWordsStudied')} · {studied}
          </Type>
          {review && (
            <Type variant="title">
              {[
                ...new Set(
                  attempts
                    .map(
                      (c) =>
                        store.flashcardSnapshot(session.id, c)?.target ?? c.targetSnapshot ?? store.resolve(language, c.wordId)?.content.displayForm,
                    )
                    .filter(Boolean),
                ),
              ].join(' · ')}
            </Type>
          )}
          {review && (
            <Type>{t('cards.distinctWords') + " "}{new Set(attempts.map((c) => c.wordId)).size}
            </Type>
          )}
          {review && studied > 0 && (
            <Type variant="caption">
              {contextual.length ? (t('cards.cardsSelfRatings') + " ") : ''}
              {(['Knew It', 'Almost', 'Again'] as const)
                .map((rating) => ratingLabel(rating, t) + ' · ' + first.filter((c) => c.rating === rating).length)
                .join('   /   ')}
            </Type>
          )}
          {!!objective.length && (
            <>
              <Type>{t('cards.objectiveResults') + " "}{objective.filter((c) => c.receipt?.action === 'Knew It').length}{" " + t('cards.correct') + " "}{objective.filter((c) => c.receipt?.action === 'Again').length}{" " + t('cards.toRevisit') + " "}{objective.filter((c) => !c.receipt?.action).length}{" " + t('cards.stillDue')}</Type>
              <Type>{t('cards.supportedExerciseRetries') + " "}{objective.filter((c) => c.practice).length}</Type>
            </>
          )}
          <Type>{t('cards.itemsRevisited') + " "}{revisited}</Type>
          {review && (
            <Type>
              {daily.dueWords
                ? daily.dueWords +
                  (daily.dueWords === 1 ? (" " + t('cards.wordRemainsDue')) : (" " + t('cards.wordsRemainDue')))
                : t('cards.noVocabularyIsDueNow')}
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
        label={t('cards.continueReviewing')}
        onPress={() => run(() => store.continueReview(language, session.id, counterpart))}
      />
    ) : (
      returnButton
    );
    secondary = (
      <>
        {review && (
          <Button
            variant="secondary"
            label={t('cards.exploreWords')}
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
                  ? t('cards.backToCollection')
                  : t('cards.backToCollections')
                : source.kind === 'deck'
                  ? t('cards.backToCollection')
                  : missingPersonalOrigin
                    ? t('cards.backToMyWords')
                    : t('cards.backToWord')
            }
            onPress={() => leave(source)}
          />
        )}
        {moreDue && returnButton}
      </>
    );
  } else if (card && contextCard) {
    const index = first.findIndex((entry) => entry.position === card.position);
    counter = t('cards.position', { count: index + 1, total: first.length });
    stage = t('cards.contextualStage').toUpperCase();
    progress = (index + Number(!!contextCard.receipt)) / first.length;
    const contextualProps = {
      occurrence: contextCard,
      snapshot: store.flashcardSnapshot(session.id, card),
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
    ({ primary: actions, secondary } = contextualControls(contextualProps, t));
  } else if (card && item) {
    const total = card.pass === 'first' ? first.length : revisits.length;
    const index = (card.pass === 'first' ? first : revisits).findIndex(
      (c) => c.position === card.position,
    );
    counter = t('cards.position', { count: index + 1, total });
    stage =
      card.pass === 'first'
        ? review
          ? t('cards.reviewFirstPass')
          : t('cards.learningFirstPass')
        : t('cards.anotherLook');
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
                  ? t('cards.firstPracticeDirection', { direction: t(card.direction === 'recognition' ? 'cards.recognitionLabel' : 'cards.productionLabel') })
                  : t('cards.scheduledReview')
                : t('cards.newWords')
              : t('cards.sameSessionRevisit')}
          </Type>
        )}
        <Flashcard
          snapshot={store.flashcardSnapshot(session.id, card)}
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
              {t('cards.ratingReceipt', { rating: ratingLabel(card.rating, t) })}</Type>
            {review && card.pass === 'first' && !!card.firstPractice && (
              <Type variant="caption" color="#183B35">{t('cards.firstPracticeDirection', { direction: t(card.direction === 'recognition' ? 'cards.recognitionLabel' : 'cards.productionLabel') })}
              </Type>
            )}
            {schedule && (
              <Type variant="caption" color="#183B35">{t('cards.nextDirectionReviewAt', { direction: t(card.direction === 'recognition' ? 'cards.recognitionLabel' : 'cards.productionLabel'), date: localDueTime(schedule.dueAt, locale) })}
              </Type>
            )}
          </Surface>
        )}
      </>
    );
    actions = card.rating ? (
      <Button
        haptic="action"
        label={t('cards.nextCard')}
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
        label={t('cards.showAnswer')}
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
          <Button label={t('cards.retryOpeningCard')} onPress={() => setRetry((n) => n + 1)} />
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
              accessibilityLabel={contextual.length ? t('cards.closeReview') : t('cards.closeFlashcards')}
              onPress={back}
            >
              <Icon name="close" tint={colors.ink} />
            </Control>
            <Type variant="label" style={{ flex: 1 }}>
              {contextual.length ? t('cards.vocabularyReview') : t('cards.flashcardsHeading')}
            </Type>
            {width / fontScale >= 300 && (
              <Type variant="eyebrow">{review ? t('cards.dueReview') : t('cards.newWords')}</Type>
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
        <Type accessibilityLiveRegion="polite">{t('cards.aChangedOrUnavailableEntryWasSkipped')}</Type>
      )}
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </LearningFrame>
  );
}
