import { reviewBatchSize } from '../domain/learning/review';
import { TodaysLearning } from '../learning/time/Today';
import { router, useNavigation } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLanguage } from '../cards/discover-controls';
import { useDailyLearning, localDueTime } from '../cards/use-daily-learning';
import { openStudy, useLearningAction } from '../cards/study-controls';
import { a2FoundationsPlan, courseUnits, courseLessons, lessonNumber, openingUnit } from '../domain/course';
import { extensionExit } from '../domain/course/extension';
import { languages, type LearningLanguage } from '../domain/languages';
import { useLearning } from '../learning/provider';
import { courseWordsRoute, lessonPreview } from '../navigation/destinations';
import { ActionRow, ShellPage } from '../ui/CoursePage';
import { Button, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';

import { useLesson } from './use-lesson';

function publishedUnits(count: number, planned: number) {
  return `${count} ${count === 1 ? 'unit' : 'units'} published · ${planned} units planned`;
}

function words(n: number) {
  return n + (n === 1 ? ' word' : ' words');
}

function DailyPage({ language, area }: { language: LearningLanguage; area: 'home' | 'review' }) {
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
      if (!current) store.startReview(language);
      const active = store.current(language);
      if (active)
        openStudy(
          language,
          { kind: 'today' },
          { mode: active.mode, started: current ? undefined : active.id, caller: area },
        );
    });
  const sessionLabel = session?.phase === 'completed' ? 'View session summary' : 'Resume session';
  const reviewLabel = 'Review ' + words(dueWords);
  const { name } = languages[language];
  const scope = (area + '   /   ' + name).toUpperCase();
  const [details, setDetails] = useState(false);
  const empty = !dueWords && !session;
  if (area === 'review') {
    const batch = session ? store.cards(session.id).filter((c) => !c.skipped) : [];
    const mode = session?.mode === 'learn_new' ? 'Learn New' : 'Review';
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
                ? 'You’re all caught up.'
                : 'Your first review.'
              : 'Scheduled review.'}
          </Type>
        </View>
        {empty ? (
          <View style={{ gap: 20 }}>
            <Type>
              {nextDueAt
                ? 'Next review · ' + localDueTime(nextDueAt)
                : 'Study a new word in Cards to schedule a review.'}
            </Type>
            <Button label="Open Cards" onPress={openCards} />
          </View>
        ) : (
          <Surface style={{ backgroundColor: colors.action, gap: 14 }}>
            <Type variant="eyebrow" color={colors.onAction}>
              DUE NOW
            </Type>
            <Type variant="display" color={colors.onAction}>
              {words(dueWords)}
            </Type>
            <Type color={colors.onAction}>
              {session
                ? mode +
                  (session.phase === 'completed'
                    ? ' · Your session summary is ready.'
                    : ' · Your session is in progress.')
                : name + ' vocabulary ready to revisit.'}
            </Type>
            <Button
              variant="secondary"
              label={session ? sessionLabel : 'Start review'}
              onPress={openSession}
            />
          </Surface>
        )}
        {!empty && (
          <View>
            <ActionRow
              title="Session details"
              expanded={details}
              onPress={() => setDetails(!details)}
            />
            {details && (
              <View style={{ paddingVertical: 12, gap: 8 }}>
                <Type>
                  {due.length} directional {due.length === 1 ? 'card' : 'cards'} due across{' '}
                  {words(dueWords)}.
                </Type>
                {session ? (
                  <Type>
                    {mode} batch · {batch.filter((c) => c.pass === 'first' && c.rating).length + objectiveAttempts} of{' '}
                    {batch.filter((c) => c.pass === 'first').length} first-pass {contextual.length ? 'directions attempted' : 'cards rated'}.{' '}
                    {batch.filter((c) => c.pass === 'revisit' && c.rating).length} optional revisits
                    rated.
                  </Type>
                ) : (
                  <Type>
                    Each card asks in one direction. Your next batch contains up to{' '}
                    {reviewBatchSize} cards.
                  </Type>
                )}
              </View>
            )}
          </View>
        )}
        {!empty && <ActionRow title="Vocabulary in Cards" onPress={openCards} />}
        {!!error && <Type accessibilityRole="alert">{error}</Type>}
      </ShellPage>
    );
  }
  const activeLesson = attempt?.status === 'active';
  const stageLabel = unit.stageId === 'stage.a1-foundations' && store.course.foundationsComplete(language)
    ? 'A1 FOUNDATIONS COMPLETE'
    : unit.lesson.id === extensionExit.lessonId && store.course.extensionComplete(language) ? 'A1 EXTENSION COMPLETE' : null;
  const showA2 = unit.stageId === a2FoundationsPlan.stageId;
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
      ? 'Session complete.'
      : 'Pick up where you left off.'
    : preferDue
      ? words(dueWords) + ' to revisit.'
      : lesson.title;
  return (
    <ShellPage language={language}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {scope}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {enrolled || attempt ? 'Welcome back.' : 'Welcome.'}
        </Type>
      </View>
      <Surface>
        <Type variant="eyebrow" color={colors.secondary}>
          {preferCards
            ? 'YOUR CARDS SESSION'
            : preferDue
              ? 'SCHEDULED REVIEW'
              : activeLesson
                ? 'IN PROGRESS'
                : stageLabel
                  ? stageLabel
                  : attempt
                  ? 'UNIT ' + lessonNumber(unit).unit + ' COMPLETE'
                  : done.size
                    ? 'NEXT LESSON'
                    : 'FIRST LESSON'}
        </Type>
        {showA2 && !preferCards && !preferDue && <Type color={colors.secondary}>{unit.stageTitle}</Type>}
        <Type variant="page">
          {attempt?.status === 'completed' && !preferCards && !preferDue ? unit.unitTitle : title}
        </Type>
        <Type color={colors.secondary}>
          {preferCards
            ? name + ' flashcards'
            : preferDue
              ? name + ' vocabulary from your study queue.'
              : attempt?.status === 'completed'
                ? lesson.completion.body
                : lesson.objective}
        </Type>
        <Button
          label={preferCards ? sessionLabel : preferDue ? reviewLabel : lessonLabel}
          onPress={preferCards || preferDue ? openSession : openLesson}
        />
      </Surface>
      <TodaysLearning />
      <View>
        {preferLesson && session && (
          <ActionRow title={sessionLabel} detail={name + ' flashcards'} onPress={openSession} />
        )}
        {(preferCards || preferDue) && (
          <ActionRow title={lessonLabel} detail={lesson.title} onPress={openLesson} />
        )}
        <ActionRow title="Cards" detail={words(enrolled) + ' in study'} onPress={openCards} />
        <ActionRow
          title="Vocabulary review"
          detail={dueWords ? words(dueWords) + ' due' : 'Nothing due'}
          onPress={() => router.navigate('/review')}
        />
        {!attempt && !done.size && (
          <ActionRow title="Preview lesson" detail={lesson.title} onPress={preview} />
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
  const { colors } = useTheme();
  const { unit, label, open } = useLesson(language);
  const { run, error } = useLearningAction();
  const { course } = useLearning();
  const groups = courseUnits(language),
    done = course.completed(language);
  const position = lessonNumber(unit);
  const complete = groups[position.unit - 1].lessons.every((u) => done.has(u.lesson.id));
  const foundationsComplete = course.foundationsComplete(language);
  const extensionComplete = course.extensionComplete(language);
  const stageLabel = unit.stageId === 'stage.a1-foundations' && foundationsComplete
    ? 'A1 FOUNDATIONS COMPLETE'
    : unit.lesson.id === extensionExit.lessonId && extensionComplete ? 'A1 EXTENSION COMPLETE' : null;
  const extensionUnits = groups.filter((group) => group.stageId === 'stage.a1-everyday').length;
  const a2Units = groups.filter((group) => group.stageId === a2FoundationsPlan.stageId);
  const a2CompletedCount = a2Units.flatMap(({ lessons }) => lessons).filter(({ lesson }) => done.has(lesson.id)).length;
  const hasExtension = extensionUnits > 0;
  return (
    <ShellPage language={language}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {'YOUR COURSE   /   ' + languages[language].name.toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {hasExtension ? 'Swedish course.' : unit.stageTitle + '.'}
        </Type>
        <Type color={colors.secondary}>
          {a2Units.length ? 'A1 Foundations, A1 Extension and A2 Foundations'
            : hasExtension ? 'Foundations and A1 Extension' : unit.foundationsUnits + ' units of everyday ' + languages[language].name + '.'}
        </Type>
      </View>
      <Surface>
        <Type variant="eyebrow">
          {stageLabel
            ? stageLabel
            : complete
            ? 'UNIT ' + position.unit + ' COMPLETE'
            : 'UNIT ' + String(position.unit).padStart(2, '0')}
        </Type>
        {hasExtension && <Type color={colors.secondary}>{unit.stageTitle}</Type>}
        <Type variant="page">{unit.unitTitle}</Type>
        <Type>{stageLabel ? unit.lesson.completion.body : unit.lesson.objective}</Type>
        <Type variant="caption">
          Lesson {position.unit}.{position.lesson} · {unit.lesson.title} ·{' '}
          {[...new Set(unit.lesson.minutes)].join('–')} min
        </Type>
        <Button label={label} onPress={() => run(() => open('course'))} />
        {unit === openingUnit(language) && (
          <Button
            variant="secondary"
            label="Preview lesson"
            onPress={() => router.push(lessonPreview(language, unit.lesson.id, 'course'))}
          />
        )}
      </Surface>
      {groups.map((group, unitIndex) => (
        <View key={group.unitId}>
          {hasExtension && groups[unitIndex - 1]?.stageId !== group.stageId && (
            <View style={{ gap: 6, marginBottom: 16 }}>
              <Type variant="section" accessibilityRole="header">{group.stageTitle}</Type>
              <Type color={colors.secondary}>
                {group.stageId === 'stage.a1-foundations'
                  ? foundationsComplete ? 'Stage complete' : unit.foundationsUnits + ' units'
                  : group.stageId === a2FoundationsPlan.stageId
                    ? publishedUnits(a2Units.length, a2FoundationsPlan.units)
                    : extensionComplete ? 'Stage complete · ' + extensionExit.lessons + ' lessons'
                      : publishedUnits(extensionUnits, extensionExit.units)}
              </Type>
              {group.stageId === a2FoundationsPlan.stageId && (
                <Type color={colors.secondary}>{a2CompletedCount} of {a2FoundationsPlan.lessons} planned lessons complete</Type>
              )}
            </View>
          )}
          <Type variant="eyebrow">
            {group.unitTitle.toUpperCase()} ·{' '}
            {group.lessons.filter((u) => done.has(u.lesson.id)).length} OF {group.lessons.length}{' '}
            LESSONS COMPLETE
          </Type>
          {group.lessons.map(({ lesson }, i) => {
            const current = course.current(language, lesson.id);
            const eligible = lesson.prerequisites.every((id) => done.has(id));
            const status =
              current?.status === 'active'
                ? 'In progress'
                : done.has(lesson.id)
                  ? 'Completed'
                  : eligible
                    ? 'Available'
                    : 'Locked';
            const detail = 'Lesson ' + (unitIndex + 1) + '.' + (i + 1) + ' · ' + status;
            return eligible ? (
              <ActionRow
                key={lesson.id}
                title={lesson.title}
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
                <Type variant="label">{lesson.title}</Type>
                <Type variant="caption">{detail}</Type>
              </View>
            );
          })}
          <ActionRow
            title="Course vocabulary"
            detail={group.unitTitle}
            onPress={() => router.push(courseWordsRoute(language, group.unitId, 'course'))}
          />
        </View>
      ))}
      <View>
        <ActionRow
          title="Your progress"
          detail="Practical learning and study time"
          onPress={() => router.push('/progress')}
        />
      </View>
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </ShellPage>
  );
}
