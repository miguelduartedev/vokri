import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languages, type LearningLanguage } from '../domain/languages';
import { exerciseAt, type Outcome } from '../domain/course/interaction';
import type { CourseUnit } from '../domain/course/schema';
import { useLearning } from '../learning/provider';
import type { Attempt, CourseAction } from '../learning/course-store';
import { Button, Control, Icon, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import { useLesson } from './use-lesson';

type Caller = 'home' | 'course';
function feedbackTitle(
  kind: Outcome['classification'],
  copy: CourseUnit['lesson']['participation'],
) {
  return {
    accepted: 'Correct',
    near: copy.nearHeading ?? 'Check the spelling',
    conflict: copy.incorrectHeading ?? 'Another look',
    alternative: copy.otherValidFormHeading ?? 'That works in conversation',
    unresolved: copy.unverifiedFeedback ?? 'One way to answer',
    not_sure: copy.modelHeading ?? 'One way to answer',
  }[kind];
}
export function LessonRunner({ language, caller }: { language: LearningLanguage; caller: Caller }) {
  const { unit, attempt } = useLesson(language);
  const { course } = useLearning();
  const { colors } = useTheme();
  const [error, setError] = useState('');
  if (!attempt) return <Redirect href="/course" />;
  if (attempt.status !== 'completed' && attempt.revision !== unit.source.contentRevision)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: 24, gap: 20 }}>
        <Type variant="display">This lesson has changed.</Type>
        <Type>
          Your earlier responses are saved. Begin the current version from its first step.
        </Type>
        <Button
          label="Restart updated lesson"
          onPress={() => {
            try {
              course.start(language, attempt.id);
            } catch {
              setError('Could not restart. Try again.');
            }
          }}
        />
        <Button
          label="Back to Course"
          variant="secondary"
          onPress={() => router.dismissTo('/course')}
        />
        {!!error && <Type accessibilityRole="alert">{error}</Type>}
      </SafeAreaView>
    );
  return (
    <Interaction
      key={attempt.id + '/' + attempt.sequence}
      attempt={attempt}
      unit={unit}
      caller={caller}
    />
  );
}

function Interaction({
  attempt: a,
  unit,
  caller,
}: {
  attempt: Attempt;
  unit: CourseUnit;
  caller: Caller;
}) {
  const { course } = useLearning();
  const { colors, fonts } = useTheme();
  const { fontScale, height } = useWindowDimensions();
  const [pause, setPause] = useState(false),
    [error, setError] = useState('');
  const cp = a.checkpoint,
    { lesson } = unit;
  const [draft, setDraft] = useState(cp.draft);
  const complete = a.status === 'completed';
  const summary = complete ? course.completionDetails(a) : undefined;
  const index = lesson.steps.findIndex((s) => s.id === cp.stepId),
    step = lesson.steps[index];
  const ex = exerciseAt(lesson, cp.stepId, cp.child);
  const response = ex && cp.pending ? course.latest(a, ex.id) : undefined;
  const outcome = response?.outcome;
  const returnToCaller = () => router.dismissTo(caller === 'home' ? '/home' : '/course');
  const requestClose = useCallback(() => {
    if (complete) router.dismissTo('/course');
    else {
      Keyboard.dismiss();
      setPause(true);
    }
    return true;
  }, [complete]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', requestClose);
      return () => sub.remove();
    }, [requestClose]),
  );
  function save(action: () => void) {
    try {
      action();
      setError('');
      return true;
    } catch {
      setError('Your change could not be saved. Please try again.');
      return false;
    }
  }
  function act(action: CourseAction) {
    Keyboard.dismiss();
    save(() => course.act(a, action));
  }
  function leave() {
    if (draft !== cp.draft && !save(() => course.draft(a, draft))) return;
    setPause(false);
    returnToCaller();
  }
  const controls = complete ? (
    <Button label="Back to Course" onPress={() => router.dismissTo('/course')} />
  ) : (
    <View style={{ gap: 6 }}>
      {ex && !cp.pending && (
        <Button
          variant="secondary"
          label={lesson.participation.notSureLabel}
          onPress={() => act({ type: 'submit', raw: null })}
        />
      )}
      {outcome?.canRetry && (
        <Button variant="secondary" label="Try again" onPress={() => act({ type: 'retry' })} />
      )}
      {ex?.kind === 'text_input' && !cp.pending ? (
        <Button
          label="Check answer"
          disabled={!draft.trim()}
          onPress={() => act({ type: 'submit', raw: draft })}
        />
      ) : (
        (!ex || cp.pending) && (
          <Button
            label={
              index === lesson.steps.length - 1 &&
              (step.kind !== 'checkpoint' || cp.child === step.children.length - 1)
                ? 'Finish lesson'
                : 'Continue'
            }
            onPress={() => act({ type: 'continue' })}
          />
        )
      )}
      {!step?.required && !complete && (
        <Button
          variant="secondary"
          label="Skip optional note"
          onPress={() => act({ type: 'skip' })}
        />
      )}
    </View>
  );
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const feedbackTop = useCallback(
    (y: number) => scroller.current?.scrollTo({ y: Math.max(0, y - 16), animated: false }),
    [],
  );
  const inline = fontScale > 1.5 || height < 540;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 16,
            paddingVertical: 6,
          }}
        >
          <Control
            accessibilityLabel="Close lesson"
            onPress={requestClose}
            style={{ alignItems: 'center' }}
          >
            <Icon name="close" tint={colors.ink} />
          </Control>
          <Type variant="label" style={{ flex: 1 }}>
            {lesson.title}
          </Type>
          {!complete && (
            <Type variant="caption">
              {index + 1} of {lesson.steps.length}
            </Type>
          )}
        </View>
        {!complete && (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Acknowledged lesson steps"
            accessibilityValue={{ min: 0, max: lesson.steps.length, now: cp.acknowledged.length }}
            style={{ height: 3, backgroundColor: colors.border, marginHorizontal: 24 }}
          >
            <View
              style={{
                height: 3,
                width: `${(100 * cp.acknowledged.length) / lesson.steps.length}%`,
                backgroundColor: colors.action,
              }}
            />
          </View>
        )}
        <ScrollView
          ref={scroller}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 24, gap: 18, flexGrow: 1 }}
        >
          {complete ? (
            <>
              <Type variant="eyebrow">LESSON COMPLETE</Type>
              <Type variant="display" accessibilityRole="header">
                {lesson.completion.heading ?? lesson.title}
              </Type>
              <Type>{lesson.completion.body}</Type>
              {summary && (
                <Surface>
                  <Type variant="label">Words and expressions you met</Type>
                  <Type variant="section">{summary.forms.join(' · ')}</Type>
                </Surface>
              )}
              <Type color={colors.secondary}>
                Lesson 1.1 · {summary?.count} exercises practised
              </Type>
            </>
          ) : (
            <>
              <Type variant="eyebrow" color={colors.secondary}>
                {(step.kind === 'checkpoint'
                  ? 'Checkpoint · ' + (cp.child + 1) + ' of ' + step.children.length
                  : step.kind === 'spoken_note'
                    ? 'Optional · Spoken language'
                    : ex?.kind === 'text_input'
                      ? 'Write in ' + languages[unit.language].name
                      : ex
                        ? 'Choose an answer'
                        : step.kind === 'vocabulary_intro'
                          ? 'New words'
                          : step.kind === 'phrase_intro'
                            ? 'Useful expression'
                            : step.kind === 'example_set'
                              ? 'In conversation'
                              : 'Getting started'
                ).toUpperCase()}
              </Type>
              {step.kind === 'checkpoint' && (
                <View style={{ gap: 4 }}>
                  <Type variant="section">{step.heading}</Type>
                  <Type>{step.instruction}</Type>
                </View>
              )}
              {'blocks' in step &&
                step.blocks.every((block) => block.kind === 'text') &&
                step.encounters.map((target) => {
                  const word = unit.vocabulary.find((w) => w.wordId === target);
                  const phrase = unit.phrases.find((p) => p.id === target);
                  return (
                    <View key={target} style={{ gap: 4 }}>
                      <Type variant="page">{word?.form ?? phrase?.expression}</Type>
                      <Type color={colors.secondary}>{word?.sense ?? phrase?.english}</Type>
                    </View>
                  );
                })}
              {'blocks' in step &&
                step.blocks.map((b, i) => (
                  <View key={i} style={{ gap: 5 }}>
                    {b.context && <Type variant="caption">{b.context}</Type>}
                    <Type variant={b.kind === 'heading' || b.kind === 'example' ? 'title' : 'body'}>
                      {b.text}
                    </Type>
                    {b.translation && <Type color={colors.secondary}>{b.translation}</Type>}
                  </View>
                ))}
              {ex && (
                <>
                  <Type variant="title" accessibilityRole="header">
                    {ex.prompt}
                  </Type>
                  {ex.stimulus && <Type variant="section">{ex.stimulus}</Type>}
                  {ex.kind === 'multiple_choice' ? (
                    cp.order.map((id) => {
                      const choice = ex.choices.find((c) => c.id === id)!;
                      return (
                        <Button
                          key={id}
                          variant={response?.raw === id ? 'primary' : 'secondary'}
                          align="left"
                          disabled={cp.pending}
                          label={choice.text}
                          accessibilityState={{ selected: response?.raw === id }}
                          onPress={() => act({ type: 'submit', raw: id })}
                        />
                      );
                    })
                  ) : (
                    <View style={{ gap: 6 }}>
                      <Type accessible={false} variant="label">
                        Your answer
                      </Type>
                      <TextInput
                        accessibilityLabel="Your answer"
                        placeholder={'Type in ' + languages[unit.language].name}
                        placeholderTextColor={colors.secondary}
                        editable={!cp.pending}
                        value={draft}
                        autoCapitalize="none"
                        autoCorrect={false}
                        spellCheck={false}
                        autoComplete="off"
                        maxLength={2000}
                        onChangeText={(value) => {
                          setDraft(value);
                          save(() => course.draft(a, value));
                        }}
                        style={{
                          color: colors.ink,
                          backgroundColor: colors.surface,
                          borderColor: colors.fieldBorder,
                          borderWidth: 1,
                          borderRadius: 10,
                          padding: 14,
                          minHeight: 52,
                          fontSize: 18,
                          fontFamily: fonts ? 'Inter' : undefined,
                        }}
                      />
                    </View>
                  )}
                </>
              )}
              {outcome && (
                <View
                  accessibilityLiveRegion="polite"
                  onLayout={(e) => feedbackTop(e.nativeEvent.layout.y)}
                >
                  <Surface>
                    <Type variant="section" accessibilityRole="header">
                      {feedbackTitle(outcome.classification, lesson.participation)}
                    </Type>
                    <Type>{outcome.feedback}</Type>
                    {outcome.classification !== 'accepted' &&
                      outcome.feedback !== outcome.model && (
                        <Type variant="section">{outcome.model}</Type>
                      )}
                    {outcome.classification === 'not_sure' &&
                      lesson.participation.modelAcknowledgement && (
                        <Type>{lesson.participation.modelAcknowledgement}</Type>
                      )}
                    {outcome.assisted && outcome.classification === 'accepted' && (
                      <Type>
                        {lesson.participation.supportedFeedback ??
                          'You used the model to complete this turn.'}
                      </Type>
                    )}
                  </Surface>
                </View>
              )}
            </>
          )}
          {!!error && !pause && <Type accessibilityRole="alert">{error}</Type>}
          {inline && controls}
        </ScrollView>
        {!inline && <View style={{ paddingHorizontal: 24, paddingVertical: 8 }}>{controls}</View>}
      </KeyboardAvoidingView>
      <Modal
        transparent
        visible={pause}
        animationType="none"
        onRequestClose={() => setPause(false)}
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}>
          <SafeAreaView
            edges={['bottom']}
            style={{ backgroundColor: colors.surface, maxHeight: '90%' }}
          >
            <ScrollView contentContainerStyle={{ padding: 24, gap: 14 }}>
              <Type accessibilityRole="header" variant="title">
                Continue another time?
              </Type>
              <Type>You can resume this lesson where you left off.</Type>
              {!!error && <Type accessibilityRole="alert">{error}</Type>}
              <Button label="Keep learning" onPress={() => setPause(false)} />
              <Button variant="secondary" label="Save and leave" onPress={leave} />
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
