import { deckPresentation } from '@/i18n/taxonomy';
import type { Translator } from '@/i18n/messages';
import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { reviewBatchSize } from '../domain/learning/review';
import { type LearningLanguage } from '../domain/languages';
import { getDeck, getDecks } from '../domain/vocabulary/decks';
import { usePreferences } from '../preferences/context';
import { layout } from '../ui/layout';
import { Button, Control, Icon, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import { useLearning } from '../learning/provider';
import { openStudy, useLearningAction } from './study-controls';
import { localDueTime, useDailyLearning } from './use-daily-learning';

export function Today() {
  const { state } = usePreferences();
  if (state.status !== 'ready' || !state.preferences.activeLearningLanguage) return null;
  return <DailyDashboard language={state.preferences.activeLearningLanguage} />;
}

function dashboardCopy(t: Translator['t'], locale: string, language: LearningLanguage, name: string, enrolled: number, due: number, nextDueAt?: number) {
  if (due)
    return {
      heading: t(language === 'sv' ? 'cards.dailySwedish' : 'cards.dailyFinnish'),
      caption: t('cards.yourVocabularyIsReadyWhenYouAre'),
      eyebrow: t('cards.readyForReview'),
      headline: '',
      detail: t('cards.aLittleRepetitionGoesALongWay'),
    };
  if (!enrolled)
    return {
      heading: t('cards.languageStartsWithOneWord', { language: name }),
      caption: t('cards.startWithAFewUsefulWords'),
      eyebrow: t('cards.aFreshStart'),
      headline: t('cards.startWithTheEssentials'),
      detail: t('cards.chooseWordsYouWantToRemember'),
    };
  if (nextDueAt !== undefined)
    return {
      heading: t('cards.aLittleSpaceToRemember'),
      caption: t('cards.nothingNeedsReviewingRightNow'),
      eyebrow: t('cards.allCaughtUp2'),
      headline: t('cards.allCaughtUp'),
      detail: t('cards.nextReviewAt', { date: localDueTime(nextDueAt, locale) }),
    };
  return {
    heading: t('cards.everyWordHasABeginning'),
    caption: t('cards.yourFirstReviewsBeginWithANew'),
    eyebrow: t('cards.learningHasBegun'),
    headline: t('cards.noReviewsYet'),
    detail: t('cards.studyANewWordToScheduleYour'),
  };
}

function DailyDashboard({ language }: { language: LearningLanguage }) {
  const { t, locale, languageName, counterpart } = useLocale();
  const { colors, dark } = useTheme();
  const { session, enrolled, introduced, due, dueWords, newWords, nextDueAt, familiarWords } =
    useDailyLearning(language);
  const name = languageName(language);
  const deck = getDecks(language)[0];
  const explore = () => router.navigate(cardsRoutes.discover);
  const store = useLearning();
  const { run, error } = useLearningAction();
  const match = store.wordMatch.current(language);
  const resumeMatch = match && match.checkpoint.phase !== 'summary';
  const start = (mode: 'learn_new' | 'review_due') =>
    run(() => {
      const origin = { kind: 'today' } as const;
      let started: string | undefined;
      if (mode === 'review_due' && !store.current(language)) {
        store.startReview(language, undefined, counterpart);
        started = store.current(language)?.id;
      }
      openStudy(language, origin, { mode, started });
    });
  const active = dueWords > 0;
  const ink = active ? (dark ? colors.onSelected : colors.onAction) : colors.ink;
  const originTitle =
    session?.originKind === 'collection'
      ? store.collection(language, session.originId ?? '')?.name
      : session?.originKind === 'deck' && getDeck(language, session.originId ?? '')?.title;
  const pass = session?.phase === 'revisit' ? 'revisit' : 'first';
  const frozen = session
    ? store.cards(session.id).filter((card) => card.pass === pass && !card.skipped)
    : [];
  const copy = dashboardCopy(t, locale, language, name, enrolled, dueWords, nextDueAt);
  const heading = session
    ? session.phase === 'completed'
      ? t('cards.yourSessionIsComplete')
      : t('cards.pickUpWhereYouLeftOff')
    : copy.heading;
  const caption = session
    ? session.phase === 'completed'
      ? frozen.some((card) => card.rating)
        ? t('cards.yourRatingsAreSavedOnThisDevice')
        : t('cards.yourSessionSummaryIsReady')
      : t('cards.yourSessionIsHereWhenYouRe')
    : copy.caption;
  const primaryLearn = !!newWords.length && !active && !session;
  const action = active
    ? due.length > reviewBatchSize
      ? t('cards.startReview')
      : t('cards.reviewWordsAction', { count: dueWords })
    : primaryLearn
      ? t('cards.learnNew')
      : t(language === 'sv' ? 'cards.exploreSwedishWords' : 'cards.exploreFinnishWords');
  const onPress = active
    ? () => start('review_due')
    : primaryLearn
      ? () => start('learn_new')
      : explore;
  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: layout.margin, paddingBottom: 30 }}>

        <View style={{ marginTop: 12, gap: 8 }}>
          <Type variant="eyebrow" color={colors.secondary}>
            {session ? t('cards.continue') : enrolled ? t('cards.today2') : t('cards.welcome')} / {name.toUpperCase()}
          </Type>
          <Type variant="display" accessibilityRole="header">
            {heading}
          </Type>
          <Type color={colors.secondary} style={{ fontSize: 13, lineHeight: 19 }}>
            {caption}
          </Type>
        </View>
        <View style={{ marginTop: 28, gap: 14 }}>
          {session && (
            <Surface>
              <Type variant="eyebrow" color={colors.secondary}>
                {session.phase === 'completed' ? t('cards.sessionFinished2') : t('cards.pausedSession')}
              </Type>
              <Type variant="title">
                {originTitle ||
                  t(session.mode === 'review_due' ? 'cards.languageReview' : 'cards.languageFlashcards', { language: name })}
              </Type>
              <Type variant="caption">
                {t(pass === 'revisit' ? 'cards.revisitRatingCount' : 'cards.ratingCount',
                  { count: frozen.filter((card) => card.rating).length, total: frozen.length })}</Type>
              <Button
                label={session.phase === 'completed' ? t('myWords.viewSessionSummary') : t('myWords.resumeSession')}
                onPress={() => start(session.mode)}
              />
            </Surface>
          )}
          <Surface>
            <Type variant="title">{t('cards.wordMatch')}</Type>
            <Type>{t('cards.pairWordsWithTheirMeaningsForAs')}</Type>
            <Button
              label={resumeMatch ? t('cards.resumeWordMatch') : t('cards.openWordMatch')}
              onPress={() => router.push({ pathname: '/word-match', params: { language } })}
            />
          </Surface>
          <Surface
            style={{
              minHeight: 210,
              ...(active && {
                backgroundColor: dark ? colors.selected : colors.action,
                borderWidth: 0,
              }),
            }}
          >
            <Type variant="eyebrow" color={ink}>
              {copy.eyebrow}
            </Type>
            {active ? (
              <View
                style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}
              >
                <Type variant="display" color={ink} style={{ fontSize: 62, lineHeight: 68 }}>
                  {dueWords}
                </Type>
                <Type variant="section" color={ink}>
                  {dueWords === 1 ? 'word to revisit' : 'words to revisit'}
                </Type>
              </View>
            ) : (
              <Type variant="title" color={ink}>
                {copy.headline}
              </Type>
            )}
            <View style={{ flex: 1, minHeight: 4 }} />
            <Type variant="caption" color={ink}>
              {due.length > reviewBatchSize
                ? reviewBatchSize + (" " + t('cards.cardsInYourNextSession'))
                : copy.detail}
            </Type>
            {!!error && (
              <Type accessibilityRole="alert" color={ink}>
                {error}
              </Type>
            )}
            <Button
              align="left"
              variant={active ? 'secondary' : 'primary'}
              label={action}
              onPress={onPress}
            />
          </Surface>
          {!!enrolled && (
            <>
              {(active || newWords.length > 0) && (
                <Surface>
                  <Type variant="eyebrow" color={colors.secondary}>{t('cards.somethingNew')}</Type>
                  <Type variant="title">
                    {newWords.length
                      ? newWords.length + (newWords.length === 1 ? ' new word' : ' new words')
                      : t('cards.findYourNextWords')}
                  </Type>
                  {!primaryLearn && (
                    <Control onPress={newWords.length ? () => start('learn_new') : explore}>
                      <Type variant="label">
                        {newWords.length ? t('cards.learnNew') : t('cards.exploreWords')} →
                      </Type>
                    </Control>
                  )}
                </Surface>
              )}
              <Type variant="eyebrow" color={colors.secondary}>{t('myWords.yourVocabulary')}</Type>
              <Type variant="caption">
                {enrolled}{" " + t('myWords.inStudy') + " "}{introduced}{" " + t('cards.introduced') + " "}{familiarWords}{" " + t('cards.familiarInBothDirections')}</Type>
              {deck && (
                <Control
                  accessibilityLabel={(t('cards.explore') + " ") + deckPresentation(deck, t).title}
                  onPress={() =>
                    router.push({
                      pathname: '/cards/discover/deck/[deckId]',
                      params: { language, deckId: deck.deckId },
                    })
                  }
                >
                  <Surface style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Type variant="label">{deckPresentation(deck, t).title}</Type>
                      <Type variant="caption" color={colors.secondary}>
                        {t('count.words', { count: deck.wordRefs.length })}
                      </Type>
                    </View>
                    <Icon name="right" tint={colors.ink} />
                  </Surface>
                </Control>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
