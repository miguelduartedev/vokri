import { TodaysLearning } from '../learning/time/Today';
import { router, useNavigation } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useLanguage } from '../cards/discover-controls';
import { useDailyLearning, localDueTime } from '../cards/use-daily-learning';
import { openStudy, useLearningAction } from '../cards/study-controls';
import { openingUnit, unitLessons } from '../domain/course';
import { languages, type LearningLanguage } from '../domain/languages';
import { useLearning } from '../learning/provider';
import { lessonPreview } from '../navigation/destinations';
import { ActionRow, ShellPage } from '../ui/CoursePage';
import { Button, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';

import { useLesson } from './use-lesson';

function words(n: number) {
  return n + (n === 1 ? ' word' : ' words');
}

function DailyPage({ language, area }: { language: LearningLanguage; area: 'home' | 'review' }) {
  const { colors } = useTheme();
  const navigation = useNavigation<{ navigate(name: 'cards'): void }>();
  const store = useLearning();
  const { run, error } = useLearningAction();
  const { session, enrolled, introduced, dueWords, nextDueAt } = useDailyLearning(language);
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
  const empty = !dueWords && !session;
  if (area === 'review')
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
          <Surface>
            <Type variant="eyebrow">{session ? 'YOUR CARDS SESSION' : 'DUE NOW'}</Type>
            <Type variant="display">
              {session
                ? session.phase === 'completed'
                  ? 'Session summary.'
                  : 'Session in progress.'
                : words(dueWords)}
            </Type>
            <Type>
              {session
                ? session.phase === 'completed'
                  ? 'Your session summary is ready.'
                  : 'Your current Cards session is ready to resume.'
                : name + ' vocabulary ready to revisit.'}
            </Type>
            <Button label={session ? sessionLabel : 'Start review'} onPress={openSession} />
          </Surface>
        )}
        {!empty && <ActionRow title="Vocabulary in Cards" onPress={openCards} />}
        {!!error && <Type accessibilityRole="alert">{error}</Type>}
      </ShellPage>
    );
  const activeLesson = attempt?.status === 'active';
  const preferLesson =
    activeLesson &&
    (!session || attempt.updatedAt >= store.course.lastCardsInteraction(session.id));
  const preferCards = !!session && !preferLesson;
  const preferDue =
    !session &&
    !activeLesson &&
    dueWords > 0 &&
    (done.size === 0 || done.size === unitLessons(language).length);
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
                : attempt
                  ? 'UNIT 1 COMPLETE'
                  : done.size
                    ? 'NEXT LESSON'
                    : 'FIRST LESSON'}
        </Type>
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
  const units = unitLessons(language),
    done = course.completed(language);
  const number = units.indexOf(unit) + 1;
  return (
    <ShellPage language={language}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {'YOUR COURSE   /   ' + languages[language].name.toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {unit.stageTitle}.
        </Type>
        <Type color={colors.secondary}>
          {unit.foundationsUnits} units of everyday {languages[language].name}.
        </Type>
      </View>
      <Surface>
        <Type variant="eyebrow">{done.size === units.length ? 'UNIT 1 COMPLETE' : 'UNIT 01'}</Type>
        <Type variant="page">{unit.unitTitle}</Type>
        <Type>{unit.lesson.objective}</Type>
        <Type variant="caption">
          Lesson 1.{number} · {unit.lesson.title} · {unit.lesson.minutes.join('–')} min
        </Type>
        <Button label={label} onPress={() => run(() => open('course'))} />
        {number === 1 && (
          <Button
            variant="secondary"
            label="Preview lesson"
            onPress={() => router.push(lessonPreview(language, unit.lesson.id, 'course'))}
          />
        )}
      </Surface>
      <View>
        <Type variant="eyebrow">
          {unit.unitTitle.toUpperCase()} · {done.size} OF {units.length} LESSONS COMPLETE
        </Type>
        {units.map(({ lesson }, i) => {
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
          const detail = 'Lesson 1.' + (i + 1) + ' · ' + status;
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
      </View>
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </ShellPage>
  );
}

const categories = [
  'Grammar',
  'Vocabulary',
  'Useful expressions',
  'Spoken-language notes',
] as const;
function References({ language }: { language: LearningLanguage }) {
  const [open, setOpen] = useState<string>();
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  const encountered = store.course.encountered(language);
  const { colors } = useTheme();
  const unit = openingUnit(language);
  return (
    <ShellPage language={language}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {'LIBRARY   /   ' + languages[language].name.toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          Library.
        </Type>
      </View>
      <Type color={colors.secondary}>
        Reference from {unit.lesson.title}, your opening {languages[language].name} lesson.
      </Type>
      <View>
        {categories.map((category) => {
          const entries =
            category === 'Vocabulary'
              ? unit.vocabulary
                  .filter((w) => w.role !== 'support')
                  .map((w) => [w.form, w.sense, w.wordId])
              : category === 'Useful expressions'
                ? unit.phrases.map((p) => [p.expression, p.english, p.id])
                : category === 'Spoken-language notes'
                  ? unit.lesson.steps.flatMap((s) =>
                      s.kind === 'spoken_note' ? s.blocks.map((b) => [b.text]) : [],
                    )
                  : [];
          return (
            <View key={category}>
              <ActionRow
                title={category}
                expanded={open === category}
                onPress={() => setOpen(open === category ? undefined : category)}
              />
              {open === category && (
                <View style={{ paddingVertical: 16, gap: 14 }}>
                  {entries.length ? (
                    entries.map(([first, second, target]) => (
                      <View key={first}>
                        <Type variant={second ? 'section' : 'body'}>{first}</Type>
                        {second && <Type color={colors.secondary}>{second}</Type>}
                        {target && encountered.has(target) && (
                          <Type variant="caption">Met in your lesson</Type>
                        )}
                      </View>
                    ))
                  ) : (
                    <Type color={colors.secondary}>
                      This lesson has no separate {category.toLowerCase()} entries.
                    </Type>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </ShellPage>
  );
}
export function Library() {
  const language = useLanguage();
  return language && <References key={language} language={language} />;
}
