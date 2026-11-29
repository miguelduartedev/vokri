import { router, useNavigation } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLanguage } from '../cards/discover-controls';
import { useDailyLearning, localDueTime } from '../cards/use-daily-learning';
import { openStudy, useLearningAction } from '../cards/study-controls';
import { openingUnit } from '../domain/course';
import { languages, type LearningLanguage } from '../domain/languages';
import { useLearning } from '../learning/provider';
import { lessonPreview } from '../navigation/destinations';
import { ActionRow, ShellPage } from '../ui/CoursePage';
import { Button, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';

function words(n: number) {
  return n + (n === 1 ? ' word' : ' words');
}

function DailyPage({ language, area }: { language: LearningLanguage; area: 'home' | 'review' }) {
  const { colors } = useTheme();
  const navigation = useNavigation<{ navigate(name: 'cards'): void }>();
  const store = useLearning();
  const { run, error } = useLearningAction();
  const { session, enrolled, introduced, dueWords, nextDueAt } = useDailyLearning(language);
  const unit = openingUnit(language);
  const { lesson } = unit;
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
  return (
    <ShellPage language={language}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {scope}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {enrolled || session ? 'Welcome back.' : 'Welcome.'}
        </Type>
      </View>
      <Surface>
        <Type variant="eyebrow" color={colors.secondary}>
          {session ? 'YOUR CARDS SESSION' : dueWords ? 'SCHEDULED REVIEW' : 'FIRST LESSON'}
        </Type>
        <Type variant="page">
          {session
            ? session.phase === 'completed'
              ? 'Session complete.'
              : 'Pick up where you left off.'
            : dueWords
              ? words(dueWords) + ' to revisit.'
              : lesson.title}
        </Type>
        <Type color={colors.secondary}>
          {session
            ? name + (session.mode === 'review_due' ? ' vocabulary review' : ' flashcards')
            : dueWords
              ? name + ' vocabulary from your study queue.'
              : lesson.objective}
        </Type>
        <Button
          label={session ? sessionLabel : dueWords ? reviewLabel : 'Preview lesson'}
          onPress={empty ? preview : openSession}
        />
      </Surface>
      <View>
        <ActionRow title="Cards" detail={words(enrolled) + ' in study'} onPress={openCards} />
        <ActionRow
          title="Vocabulary review"
          detail={dueWords ? words(dueWords) + ' due' : 'Nothing due'}
          onPress={() => router.navigate('/review')}
        />
        {!empty && <ActionRow title="Preview lesson" detail={lesson.title} onPress={preview} />}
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
  const { colors } = useTheme();
  if (!language) return null;
  const unit = openingUnit(language);
  const { lesson } = unit;
  return (
    <ShellPage language={language}>
      <View style={{ gap: 8 }}>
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
        <Type variant="eyebrow" color={colors.secondary}>
          UNIT 01 · {unit.unitTitle.toUpperCase()}
        </Type>
        <Type variant="page">{lesson.title}</Type>
        <Type>{lesson.objective}</Type>
        <Type variant="caption" color={colors.secondary}>
          Lesson 1.1 · {lesson.minutes.join('–')} min estimated study time
        </Type>
        <Button
          label="Preview lesson"
          onPress={() => router.push(lessonPreview(language, lesson.id, 'course'))}
        />
      </Surface>
      <View style={{ gap: 8 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          LATER IN THIS UNIT
        </Type>
        <Type variant="section">{unit.laterLessonTitles.join('  ·  ')}</Type>
        <Type variant="caption" color={colors.secondary}>
          These lessons are written and will be available in a later release.
        </Type>
      </View>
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
              ? unit.vocabulary.filter((w) => w.role !== 'support').map((w) => [w.form, w.sense])
              : category === 'Useful expressions'
                ? unit.phrases.map((p) => [p.expression, p.english])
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
                    entries.map(([first, second]) => (
                      <View key={first}>
                        <Type variant={second ? 'section' : 'body'}>{first}</Type>
                        {second && <Type color={colors.secondary}>{second}</Type>}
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
