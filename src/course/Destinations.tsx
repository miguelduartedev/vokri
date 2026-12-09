import { unitTitle } from '@/i18n/authored-course';
import { useLocale } from '@/i18n/context';
import { coursePresentation, stageName } from '@/i18n/education';
import { reviewBatchSize } from '../domain/learning/review';
import { TodaysLearning } from '../learning/time/Today';
import { router, useNavigation } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLanguage } from '../cards/discover-controls';
import { useDailyLearning, localDueTime } from '../cards/use-daily-learning';
import { openStudy, useLearningAction } from '../cards/study-controls';
import { a2FoundationsPlan, courseUnits, courseLessons, lessonNumber, openingUnit, finalFoundationsLesson } from '../domain/course';
import { confidenceExit } from '../domain/course/confidence';
import { extensionStages } from '../domain/course/extension';
import { type LearningLanguage } from '../domain/languages';
import { useLearning } from '../learning/provider';
import { courseWordsRoute, lessonPreview } from '../navigation/destinations';
import { ActionRow, ShellPage } from '../ui/CoursePage';
import { Button, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';

import { useLesson } from './use-lesson';
import { GrammarPracticeEntry } from './GrammarReview';

function DailyPage({ language, area }: { language: LearningLanguage; area: 'home' | 'review' }) {
  const { t, locale, languageName, counterpart } = useLocale();
  const words = (count: number) => t('count.words', { count });
  const { colors } = useTheme();
  const navigation = useNavigation<{ navigate(name: 'cards'): void }>();
  const store = useLearning();
  const { run, error } = useLearningAction();
  const { session, enrolled, introduced, due, dueWords, nextDueAt } = useDailyLearning(language);
  const { unit, attempt, label: lessonLabel, open } = useLesson(language);
  const { lesson } = unit;
  const done = store.course.completed(language);
  const preview = () => router.push(lessonPreview(language, lesson.id, 'home'));
  const openCards = () => navigation.navigate('cards');
  const openSession = () =>
    run(() => {
      const current = store.current(language);
      if (!current) store.startReview(language, undefined, counterpart);
      const active = store.current(language);
      if (active)
        openStudy(
          language,
          { kind: 'today' },
          { mode: active.mode, started: current ? undefined : active.id, caller: area },
        );
    });
  const sessionLabel = session?.phase === 'completed' ? t('myWords.viewSessionSummary') : t('myWords.resumeSession');
  const reviewLabel = t('course.dailyReview', { words: words(dueWords) });
  const name = languageName(language);
  const presentation = coursePresentation(unit, locale);
  const scope = t('course.cardScope', { area: t(`nav.${area}`), language: name }).toUpperCase();
  const [details, setDetails] = useState(false);
  const empty = !dueWords && !session;
  if (area === 'review') {
    const batch = session ? store.cards(session.id).filter((c) => !c.skipped) : [];
    const mode = session?.mode === 'learn_new' ? t('cards.learnNew') : t('nav.review');
    const contextual = session?.mode === 'review_due' && details ? store.contextualReview(session.id) : [];
    const objectiveAttempts = contextual.filter(({ receipt }) => receipt).length;
    return (
      <ShellPage language={language}>
        <View style={{ gap: 6 }}>
          <Type variant="eyebrow" color={colors.secondary}>
            {scope}
          </Type>
          <Type variant="display" accessibilityRole="header">
            {empty
              ? introduced || nextDueAt
                ? t('course.youReAllCaughtUp')
                : t('course.yourFirstReview')
              : t('course.scheduledReview')}
          </Type>
        </View>
        {empty ? (
          <View style={{ gap: 20 }}>
            <Type>
              {nextDueAt
                ? t('cards.nextReviewAt', { date: localDueTime(nextDueAt, locale) })
                : t('course.studyANewWordInCardsTo')}
            </Type>
            <Button label={t('course.openCards')} onPress={openCards} />
          </View>
        ) : (
          <Surface style={{ backgroundColor: colors.action, gap: 14 }}>
            <Type variant="eyebrow" color={colors.onAction}>{t('course.dueNow')}</Type>
            <Type variant="display" color={colors.onAction}>
              {words(dueWords)}
            </Type>
            <Type color={colors.onAction}>
              {session
                ? mode +
                  (session.phase === 'completed'
                    ? (" " + t('course.yourSessionSummaryIsReady'))
                    : (" " + t('course.yourSessionIsInProgress')))
                : t('course.dailyReady', { language: name })}
            </Type>
            <Button
              variant="secondary"
              label={session ? sessionLabel : t('cards.startReview')}
              onPress={openSession}
            />
          </Surface>
        )}
        {!empty && (
          <View>
            <ActionRow
              title={t('course.sessionDetails')}
              expanded={details}
              onPress={() => setDetails(!details)}
            />
            {details && (
              <View style={{ paddingVertical: 12, gap: 8 }}>
                <Type>
                  {t('course.directionalDue', { count: due.length, words: words(dueWords) })}
                </Type>
                {session ? (
                  <Type>
                    {t(contextual.length ? 'course.batchAttempted' : 'course.batchRated', {
                      mode, count: batch.filter((c) => c.pass === 'first' && c.rating).length + objectiveAttempts,
                      total: batch.filter((c) => c.pass === 'first').length,
                    })}{' '}{t('course.revisitsRated', { count: batch.filter((c) => c.pass === 'revisit' && c.rating).length })}</Type>
                ) : (
                  <Type>{t('course.eachCardAsksInOneDirectionYour')}{' '}
                    {reviewBatchSize}{" " + t('course.cards2')}</Type>
                )}
              </View>
            )}
          </View>
        )}
        {!empty && <ActionRow title={t('course.vocabularyInCards')} onPress={openCards} />}
        <GrammarPracticeEntry language={language} scope={{ kind: 'general' }} />
        {!!error && <Type accessibilityRole="alert">{error}</Type>}
      </ShellPage>
    );
  }
  const activeLesson = attempt?.status === 'active';
  const extension = extensionStages[language];
  const extensionExit = extension.assessment?.exit;
  const finnishExtensionComplete = language === 'fi' && store.course.extensionComplete(language);
  const foundationsComplete = store.course.foundationsComplete(language);
  const confidenceComplete = store.course.confidenceComplete(language);
  const stageLabel = confidenceComplete ? t('course.a2FoundationsComplete')
    : unit.stageId === 'stage.a1-foundations' && foundationsComplete
    ? t('course.a1FoundationsComplete')
    : unit.lesson.id === extensionExit?.lessonId && store.course.extensionComplete(language) ? t('course.a1ExtensionComplete') : null;
  const showStage = unit.stageId !== 'stage.a1-foundations';
  const preferLesson =
    activeLesson &&
    (!session || attempt.updatedAt >= store.lastStudyInteraction(session.id));
  const preferCards = !!session && !preferLesson;
  const preferDue =
    !session &&
    !activeLesson &&
    dueWords > 0 &&
    (done.size === 0 || done.size === courseLessons(language).length);
  const openLesson = () => run(() => open('home'));
  const title = preferCards
    ? session.phase === 'completed'
      ? t('cards.sessionComplete')
      : t('cards.pickUpWhereYouLeftOff')
    : preferDue
      ? words(dueWords) + (" " + t('course.toRevisit'))
      : presentation.title;
  return (
    <ShellPage language={language}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {scope}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {enrolled || attempt ? t('course.welcomeBack') : 'Welcome.'}
        </Type>
      </View>
      <Surface>
        <Type variant="eyebrow" color={colors.secondary}>
          {preferCards
            ? t('course.yourCardsSession')
            : preferDue
              ? t('cards.scheduledReview')
              : activeLesson
                ? t('course.inProgress')
                : stageLabel
                  ? stageLabel
                  : attempt
                  ? t('course.unitComplete', { position: lessonNumber(unit).unit }).toUpperCase()
                  : done.size
                    ? t('course.nextLesson')
                    : t('course.firstLesson')}
        </Type>
        {showStage && !preferCards && !preferDue && <Type color={colors.secondary}>{stageName(unit, t)}</Type>}
        <Type variant="page">
          {attempt?.status === 'completed' && !preferCards && !preferDue ? unitTitle(unit, locale) : title}
        </Type>
        <Type color={colors.secondary}>
          {preferCards
            ? name + ' flashcards'
            : preferDue
              ? name + (" " + t('course.vocabularyFromYourStudyQueue'))
              : attempt?.status === 'completed'
                ? presentation.completion
                : presentation.objective}
        </Type>
        <Button
          label={preferCards ? sessionLabel : preferDue ? reviewLabel : lessonLabel}
          onPress={preferCards || preferDue ? openSession : openLesson}
        />
      </Surface>
      {(confidenceComplete || (language === 'fi' && foundationsComplete)) && (
        <Surface>
          <Type variant="label">{t(confidenceComplete ? 'course.a1FoundationsA1ExtensionAndA2Foundations' : 'course.foundationName')}</Type>
          <Type>{t('course.stageComplete')}</Type>
          <ActionRow title={t('course.viewFoundationsSummary')} onPress={() => run(() => open('home', finalFoundationsLesson(language).lesson.id))} />
          {confidenceComplete && extensionExit && <ActionRow title={t('course.viewExtensionSummary')} onPress={() => run(() => open('home', extensionExit.lessonId))} />}
          {confidenceComplete && <ActionRow title={t('course.viewConfidenceSummary')} onPress={() => run(() => open('home', confidenceExit.lessonId))} />}
        </Surface>
      )}
      {finnishExtensionComplete && extensionExit && (
        <Surface>
          <Type variant="label">{t('course.finnishExtensionName')}</Type>
          <Type>{t('course.stageComplete')}</Type>
          <ActionRow title={t('course.viewExtensionSummary')} onPress={() => run(() => open('home', extensionExit.lessonId))} />
        </Surface>
      )}
      <TodaysLearning />
      <View>
        {preferLesson && session && (
          <ActionRow title={sessionLabel} detail={name + (" " + t('course.flashcards'))} onPress={openSession} />
        )}
        {(preferCards || preferDue) && (
          <ActionRow title={lessonLabel} detail={presentation.title} onPress={openLesson} />
        )}
        <ActionRow title={t('nav.cards')} detail={words(enrolled) + (" " + t('collection.inStudy'))} onPress={openCards} />
        <ActionRow
          title={t('cards.vocabularyReview')}
          detail={dueWords ? words(dueWords) + (" " + t('myWords.due')) : t('course.nothingDue')}
          onPress={() => router.navigate('/review')}
        />
        {!attempt && !done.size && (
          <ActionRow title={t('course.previewLesson')} detail={presentation.title} onPress={preview} />
        )}
      </View>
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </ShellPage>
  );
}

export function Home() {
  const language = useLanguage();
  return language && <DailyPage key={language} language={language} area="home" />;
}
export function Review() {
  const language = useLanguage();
  return language && <DailyPage key={language} language={language} area="review" />;
}
export function Course() {
  const language = useLanguage();
  return language && <CourseOverview language={language} />;
}
function CourseOverview({ language }: { language: LearningLanguage }) {
  const { t, locale, languageName } = useLocale();
  const { colors } = useTheme();
  const { unit, label, open } = useLesson(language);
  const { run, error } = useLearningAction();
  const { course } = useLearning();
  const groups = courseUnits(language),
    done = course.completed(language);
  const position = lessonNumber(unit);
  const presentation = coursePresentation(unit, locale);
  const complete = groups[position.unit - 1].lessons.every((u) => done.has(u.lesson.id));
  const foundationsComplete = course.foundationsComplete(language);
  const extension = extensionStages[language];
  const extensionExit = extension.assessment?.exit;
  const extensionComplete = course.extensionComplete(language);
  const confidenceComplete = course.confidenceComplete(language);
  const stageLabel = confidenceComplete ? t('course.a2FoundationsComplete')
    : unit.stageId === 'stage.a1-foundations' && foundationsComplete
    ? t('course.a1FoundationsComplete')
    : unit.lesson.id === extensionExit?.lessonId && extensionComplete ? t('course.a1ExtensionComplete') : null;
  const extensionGroups = groups.filter((group) => group.stageId === 'stage.a1-everyday');
  const extensionUnits = extensionGroups.length;
  const extensionCompletedCount = extensionGroups.flatMap(({ lessons }) => lessons).filter(({ lesson }) => done.has(lesson.id)).length;
  const a2Units = groups.filter((group) => group.stageId === a2FoundationsPlan.stageId);
  const a2CompletedCount = a2Units.flatMap(({ lessons }) => lessons).filter(({ lesson }) => done.has(lesson.id)).length;
  const hasExtension = extensionUnits > 0;
  return (
    <ShellPage language={language}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {(t('course.yourCourse') + "   ") + languageName(language).toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {hasExtension ? t(language === 'fi' ? 'course.finnishCourse' : 'course.swedishCourse') : stageName(unit, t) + '.'}
        </Type>
        <Type color={colors.secondary}>
          {a2Units.length ? t('course.a1FoundationsA1ExtensionAndA2Foundations')
            : hasExtension ? t('course.foundationsAndA1Extension') : t('course.everydayUnits', { count: unit.foundationsUnits, language: languageName(language) })}
        </Type>
      </View>
      <Surface>
        <Type variant="eyebrow">
          {stageLabel
            ? stageLabel
            : complete
            ? t('course.unitComplete', { position: position.unit }).toUpperCase()
            : t('course.unitPosition', { position: String(position.unit).padStart(2, '0') }).toUpperCase()}
        </Type>
        {hasExtension && <Type color={colors.secondary}>{stageName(unit, t)}</Type>}
        <Type variant="page">{unitTitle(unit, locale)}</Type>
        <Type>{stageLabel ? presentation.completion : presentation.objective}</Type>
        <Type variant="caption">{t('course.lessonPosition', { position: position.unit + '.' + position.lesson,
          title: presentation.title, minutes: [...new Set(unit.lesson.minutes)].join('–') })}</Type>
        <Button label={label} onPress={() => run(() => open('course'))} />
        {unit === openingUnit(language) && (
          <Button
            variant="secondary"
            label={t('course.previewLesson')}
            onPress={() => router.push(lessonPreview(language, unit.lesson.id, 'course'))}
          />
        )}
      </Surface>
      {groups.map((group, unitIndex) => (
        <View key={group.unitId}>
          {hasExtension && groups[unitIndex - 1]?.stageId !== group.stageId && (
            <View style={{ gap: 6, marginBottom: 16 }}>
              <Type variant="section" accessibilityRole="header">{stageName(group.lessons[0], t)}</Type>
              <Type color={colors.secondary}>
                {group.stageId === 'stage.a1-foundations'
                  ? foundationsComplete ? t('course.stageComplete') : t('course.unitsCount', { count: unit.foundationsUnits })
                  : group.stageId === a2FoundationsPlan.stageId
                    ? confidenceComplete ? t('course.stageCompleteCount', { count: a2FoundationsPlan.lessons })
                      : t('course.publishedUnits', { count: a2Units.length, planned: a2FoundationsPlan.units })
                    : extensionComplete ? t('course.stageCompleteCount', { count: extension.lessons })
                      : t('course.publishedUnits', { count: extensionUnits, planned: extension.units })}
              </Type>
              {group.stageId === a2FoundationsPlan.stageId && !confidenceComplete && (
                <Type color={colors.secondary}>{t('course.plannedLessons', { count: a2CompletedCount, total: a2FoundationsPlan.lessons })}</Type>
              )}
              {group.stageId === 'stage.a1-foundations' && foundationsComplete && (
                <ActionRow title={t('course.viewFoundationsSummary')} onPress={() => run(() => open('course', finalFoundationsLesson(language).lesson.id))} />
              )}
              {language === 'fi' && group.stageId === 'stage.a1-everyday' && !extensionComplete && (
                <Type color={colors.secondary}>{t('course.plannedLessons', { count: extensionCompletedCount, total: extension.lessons })}</Type>
              )}
              {group.stageId === 'stage.a1-everyday' && extensionComplete && extensionExit && (
                <ActionRow title={t('course.viewExtensionSummary')} onPress={() => run(() => open('course', extensionExit.lessonId))} />
              )}
              {group.stageId === a2FoundationsPlan.stageId && confidenceComplete && (
                <ActionRow title={t('course.viewConfidenceSummary')} onPress={() => run(() => open('course', confidenceExit.lessonId))} />
              )}
            </View>
          )}
          <Type variant="eyebrow">
            {unitTitle(group, locale).toUpperCase()} ·{' '}
            {t('course.lessonsCompleted', { count: group.lessons.filter((u) => done.has(u.lesson.id)).length, total: group.lessons.length }).toUpperCase()}</Type>
          {group.lessons.map((entry, i) => {
            const { lesson } = entry;
            const { title } = coursePresentation(entry, locale);
            const current = course.current(language, lesson.id);
            const eligible = lesson.prerequisites.every((id) => done.has(id));
            const status =
              current?.status === 'active'
                ? t('course.inProgress2')
                : done.has(lesson.id)
                  ? t('course.completed')
                  : eligible
                    ? t('course.available')
                    : t('course.locked');
            const detail = t('course.lessonStatus', { position: (unitIndex + 1) + '.' + (i + 1), status });
            return eligible ? (
              <ActionRow
                key={lesson.id}
                title={title}
                detail={detail}
                onPress={() => run(() => open('course', lesson.id))}
              />
            ) : (
              <View
                key={lesson.id}
                accessible
                accessibilityState={{ disabled: true }}
                style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border }}
              >
                <Type variant="label">{title}</Type>
                <Type variant="caption">{detail}</Type>
              </View>
            );
          })}
          <ActionRow
            title={t('cards.courseVocabulary')}
            detail={unitTitle(group, locale)}
            onPress={() => router.push(courseWordsRoute(language, group.unitId, 'course'))}
          />
        </View>
      ))}
      <View>
        <ActionRow
          title={t('course.yourProgress')}
          detail={t('course.practicalLearningAndStudyTime')}
          onPress={() => router.push('/progress')}
        />
      </View>
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </ShellPage>
  );
}
