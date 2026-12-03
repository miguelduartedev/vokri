import { useStudyActivity } from '../learning/time/runtime';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languages, type LearningLanguage } from '../domain/languages';
import {
  checkpointRoutes,
  nextPracticeRoute,
  isCheckpointStation,
  updateAnswerLine,
  parallelRoute,
  pairAnswer,
  exerciseAt,
  type Exercise,
  type Outcome,
} from '../domain/course/interaction';
import { extensionExit } from '../domain/course/extension';
import type { CourseUnit } from '../domain/course/schema';
import { useLearning } from '../learning/provider';
import type { Attempt, CourseAction } from '../learning/course-store';
import { Button, Control, Icon, Surface, Type } from '../ui/primitives';
import { useHapticFeedback } from '../feedback/haptics';
import { LearningFrame } from '../ui/LearningFrame';
import { AnswerField } from '../ui/AnswerField';
import { useTheme } from '../ui/theme';
import { Construction, MatchBoard, emphasis } from './CourseManipulatives';
import {
  introductionForms,
  courseLessons,
  canResumeLesson,
  lessonNumber,
  unitLessons,
  unitCompletionCopy,
} from '../domain/course';
import { useLesson } from './use-lesson';

type Caller = 'home' | 'course';
function stepLabel(
  step: CourseUnit['lesson']['steps'][number],
  ex: Exercise | undefined,
  child: number,
  language: LearningLanguage,
) {
  if (step.kind === 'checkpoint')
    return 'Checkpoint · ' + (child + 1) + ' of ' + step.children.length;
  if (step.kind === 'exercise' && ex)
    return {
      multiple_choice: 'Choose an answer',
      text_input: 'Write in ' + languages[language].name,
      token_build: 'Build the sentence',
      transform: 'Change the sentence',
      matching: 'Match the pairs',
    }[ex.kind];
  if (step.kind === 'exercise') throw Error('Missing exercise');
  return {
    explanation: step.required ? 'Getting started' : 'Optional · Private practice',
    grammar_explanation: 'Grammar in use',
    spoken_note: 'Optional · Spoken language',
    vocabulary_intro: 'New words',
    phrase_intro: 'Useful expression',
    example_set: 'In conversation',
  }[step.kind];
}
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
export function LessonRunner({
  language,
  lessonId,
  caller,
}: {
  language: LearningLanguage;
  lessonId: string;
  caller: Caller;
}) {
  const { unit, attempt, open } = useLesson(language, lessonId);
  const { course } = useLearning();
  const [error, setError] = useState('');
  if (!attempt || !unit.lesson.prerequisites.every((id) => course.completed(language).has(id)))
    return <Redirect href="/course" />;
  if (attempt.status !== 'completed' && !canResumeLesson(unit, attempt.revision))
    return (
      <LearningFrame
        header={null}
        primary={
          <Button
            label="Restart updated lesson"
            onPress={() => {
              try {
                course.begin(language, lessonId, { restartId: attempt.id });
              } catch {
                setError('Could not restart. Try again.');
              }
            }}
          />
        }
        secondary={
          <Button
            label="Back to Course"
            variant="secondary"
            onPress={() => router.dismissTo('/course')}
          />
        }
      >
        <Type variant="display">This lesson has changed.</Type>
        <Type>
          Your earlier responses are saved. Begin the current version from its first step.
        </Type>
        {!!error && <Type accessibilityRole="alert">{error}</Type>}
      </LearningFrame>
    );
  const { stepId, child, variant } = attempt.checkpoint;
  const matching =
    attempt.status !== 'completed' &&
    exerciseAt(unit.lesson, stepId, child, variant)?.kind === 'matching';
  return (
    <Interaction
      key={attempt.id + '/' + (matching ? stepId + '/' + child : attempt.sequence)}
      attempt={attempt}
      unit={unit}
      open={open}
      caller={caller}
    />
  );
}

function Interaction({
  attempt: a,
  unit,
  caller,
  open,
}: {
  attempt: Attempt;
  unit: CourseUnit;
  caller: Caller;
  open: ReturnType<typeof useLesson>['open'];
}) {
  const { course } = useLearning();
  const { colors } = useTheme();
  const pulse = useHapticFeedback();
  const [dragging, setDragging] = useState(false);
  const [pause, setPause] = useState(false),
    [error, setError] = useState('');
  const cp = a.checkpoint,
    { lesson } = unit;
  const [draft, setDraft] = useState(cp.draft);
  const [reference, setReference] = useState<string>();
  const complete = a.status === 'completed';
  const interact = useStudyActivity(a.languageId, !complete && !pause ? 'course' : undefined, a.id);
  const summary = complete ? course.completionDetails(a) : undefined;
  const index = lesson.steps.findIndex((s) => s.id === cp.stepId),
    step = lesson.steps[index];
  const ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant);
  const priceLookup = ex?.kind === 'multiple_choice' && ex.priceLookup
    ? unitCompletionCopy('sv', 'unit.daily-timetable').references?.find(({ title }) => title === 'Number lookup')
    : undefined;
  const response = ex && cp.pending ? course.latest(a, ex.id) : undefined;
  const outcome = response?.outcome;
  const purchaseBaskets = step.kind === 'checkpoint' ? step.purchaseBaskets : undefined;
  const nextBasket = Object.values(purchaseBaskets ?? {}).find((b) => b.orderExerciseId === ex?.id);
  const currentBasket = ex && purchaseBaskets?.[ex.id];
  const visitorRepairs = step.kind === 'checkpoint' ? step.visitorRepairs : undefined;
  const nextVisitor = Object.values(visitorRepairs ?? {}).find((repair) => repair.selectionId === ex?.id);
  const currentVisitor = ex && visitorRepairs?.[ex.id];
  const replyId = step.kind === 'checkpoint' && ex ? step.repeatableReply?.[ex.id] : undefined;
  const repeatedReply = replyId && lesson.exercises.find((e) => e.id === replyId)?.prompt;
  const correctedVisitor = currentVisitor && course.latest(a, currentVisitor.selectionId)?.outcome.classification !== 'accepted'
    ? currentVisitor.correction : undefined;
  const correctedBasket =
    currentBasket &&
    course.latest(a, currentBasket.orderExerciseId)?.outcome.capability?.result !== 'demonstrated'
      ? currentBasket.correction
      : undefined;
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
    interact();
    Keyboard.dismiss();
    save(() => {
      const result = course.act(a, action);
      if (result?.pair && result.classification === 'accepted') pulse('saved');
    });
  }
  function leave() {
    if (draft !== cp.draft && !save(() => course.draft(a, draft))) return;
    setPause(false);
    returnToCaller();
  }
  const units = unitLessons(unit.language, unit.unitId);
  const position = lessonNumber(unit);
  const lessonIndex = units.findIndex((u) => u.lesson.id === lesson.id);
  const completed = complete && course.completed(unit.language);
  const unitDone =
    completed && lessonIndex === units.length - 1 && units.every((u) => completed.has(u.lesson.id));
  const foundationsDone = unitDone && unit.stageId === 'stage.a1-foundations' &&
    position.unit === unit.foundationsUnits && course.foundationsComplete(unit.language);
  const extensionDone = unitDone && lesson.id === extensionExit.lessonId && course.extensionComplete(unit.language);
  const stageDone = foundationsDone || extensionDone;
  const stageEvidence = extensionDone
    ? course.extensionEvidence(unit.language)
    : foundationsDone ? course.foundationsEvidence(unit.language) : [];
  const stageLabel = extensionDone ? 'A1 EXTENSION COMPLETE' : 'A1 FOUNDATIONS COMPLETE';
  const copy = unitCompletionCopy(unit.language, unit.unitId);

  const fresh = unitDone && copy.fresh && course.freshCheckpoint(a);
  const separateTurns: NonNullable<typeof copy.independentTurns> =
    copy.independentTurns ?? (copy.independentTurn ? [copy.independentTurn] : []);
  const practiceAction =
    step.kind === 'checkpoint' && step.routes?.alternateInPractice && !fresh
      ? copy.practice
      : undefined;

  const all = courseLessons(unit.language);
  const next = all[all.indexOf(unit) + 1];
  const following = next && lessonNumber(next);
  const typed = ex?.kind === 'text_input' || ex?.kind === 'transform';
  const scopedLines = ex?.kind === 'text_input' ? ex.lineKeys : undefined;
  const selfCheck = ex?.kind === 'text_input' ? ex.selfCheck : undefined;
  const drafts = draft.split('\n');
  const answerFields = scopedLines
    ? scopedLines.map((_, index) => ({ label: 'Sentence ' + (index + 1), value: drafts[index] ?? '' }))
    : [{ label: 'Your answer', value: draft }];
  const stations = lesson.steps.filter(isCheckpointStation);
  const exitStations = stations.filter((station) => station.id !== extensionExit.opener);
  const stationIndex = exitStations.findIndex((station) => station.id === step.id);
  const stationEnd = step.kind === 'checkpoint' && step.station && cp.pending && cp.child === step.children.length - 1;
  const finalPair = ex?.kind === 'matching' && cp.board?.resolved.length === ex.pairs.length;
  const backToCourse = (
    <Button
      label="Back to Course"
      variant={next ? 'secondary' : 'primary'}
      onPress={() => router.dismissTo('/course')}
    />
  );
  const retry = outcome?.canRetry && (
    <Button
      variant={ex?.kind === 'matching' ? 'primary' : 'secondary'}
      label="Try again"
      onPress={() => act({ type: 'retry' })}
    />
  );
  const reveal = ex && !cp.pending && (
    <Button
      variant="secondary"
      label={selfCheck ? 'Skip writing and view model' : lesson.participation.notSureLabel}
      onPress={() => act({ type: 'submit', raw: null })}
    />
  );
  let primary: ReactNode;
  let secondary: ReactNode;
  if (complete) {
    primary = next ? (
      <Button
        label={'Continue to Lesson ' + following.unit + '.' + following.lesson}
        onPress={() => save(() => open(caller, next.lesson.id, true))}
      />
    ) : (
      backToCourse
    );
    secondary = (
      <>
        {unitDone && !stations.length && step.kind === 'checkpoint' && step.parallel && (
          <Button
            variant="secondary"
            label={
              practiceAction ??
              'Practise ' + nextPracticeRoute(step, cp.variant).label + ' checkpoint'
            }
            onPress={() => save(() => open(caller, lesson.id, true, true))}
          />
        )}
        {next && backToCourse}
      </>
    );
  } else if ((typed || ex?.kind === 'token_build') && !cp.pending) {
    primary = (
      <Button
        label={selfCheck ? 'Compare with model' : 'Check answer'}
        disabled={
          ex?.kind === 'token_build'
            ? !ex.sequences.some((seq) => cp.tokens!.length >= seq.length)
            : answerFields.some((field) => !field.value.trim())
        }
        onPress={() =>
          act({
            type: 'submit',
            raw: ex?.kind === 'token_build' ? JSON.stringify(cp.tokens) : draft,
          })
        }
      />
    );
    secondary = reveal;
  } else if (ex?.kind === 'matching' && retry) {
    primary = retry;
  } else if (!ex || cp.pending) {
    primary = (
      <Button
        label={
          (index === lesson.steps.length - 1 || (stationEnd && cp.practice)) &&
          (ex?.kind !== 'matching' || finalPair) &&
          (step.kind !== 'checkpoint' || cp.child === step.children.length - 1)
            ? 'Finish lesson'
            : nextBasket && outcome?.capability?.result !== 'demonstrated'
              ? 'Continue with ' + nextBasket.basket
              : nextVisitor && outcome?.classification !== 'accepted'
                ? 'Continue with ' + nextVisitor.person
                : 'Continue'
        }
        onPress={() => act({ type: 'continue' })}
      />
    );
    secondary = (
      <>
        {retry}
        {stationEnd && index < lesson.steps.length - 1 && !cp.practice && (
          <Button
            variant="secondary"
            label="Return to Course"
            onPress={() => {
              interact();
              Keyboard.dismiss();
              if (save(() => course.act(a, { type: 'continue' }))) router.dismissTo('/course');
            }}
          />
        )}
        {!step.required && (
          <Button
            variant="secondary"
            label="Skip optional note"
            onPress={() => act({ type: 'skip' })}
          />
        )}
      </>
    );
  } else {
    primary = reveal;
  }
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const feedbackTop = useCallback(
    (y: number) => scroller.current?.scrollTo({ y: Math.max(0, y - 16), animated: false }),
    [],
  );
  const practice = step.kind === 'checkpoint' && (cp.practice || parallelRoute(step, cp.variant));
  const progressMax = practice ? step.parallel!.length : lesson.steps.length;
  const progress = practice ? cp.child : cp.acknowledged.length;
  return (
    <LearningFrame
      primary={primary}
      secondary={secondary}
      scrollRef={scroller}
      scrollProps={{ onScrollBeginDrag: interact, scrollEnabled: !dragging }}
      header={
        <>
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
                {practice ? cp.child + 1 : index + 1} of {progressMax}
              </Type>
            )}
          </View>
          {!complete && (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={
                practice ? 'Acknowledged checkpoint turns' : 'Acknowledged lesson steps'
              }
              accessibilityValue={{ min: 0, max: progressMax, now: progress }}
              style={{ height: 3, backgroundColor: colors.border, marginHorizontal: 24 }}
            >
              <View
                style={{
                  height: 3,
                  width: `${(100 * progress) / progressMax}%`,
                  backgroundColor: colors.action,
                }}
              />
            </View>
          )}
        </>
      }
      overlay={
        <Modal
          transparent
          visible={pause}
          animationType="none"
          onRequestClose={() => setPause(false)}
        >
          <View
            style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}
          >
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
      }
    >
      {complete ? (
        <>
          <Type variant="eyebrow">
            {stageDone ? stageLabel : unitDone ? 'UNIT ' + position.unit + ' COMPLETE' : 'LESSON COMPLETE'}
          </Type>
          <Type variant="display" accessibilityRole="header">
            {unitDone ? copy.heading : (lesson.completion.heading ?? lesson.title)}
          </Type>
          {(!unitDone || (!stageDone && copy.body !== lesson.completion.body)) && (
            <Type>{emphasis(lesson.completion.body)}</Type>
          )}
          {extensionDone && <Type>You completed the Swedish A1 Extension written pathway.</Type>}
          {unitDone && <Type>{copy.body}</Type>}
          {stageDone && (
            <Surface>
              {extensionDone && <Type variant="label">Written exit report · First sitting</Type>}
              {stageEvidence.map(({ label, detail }) => (
                <View key={detail} style={{ gap: 3 }}>
                  <Type variant="label">{label}</Type>
                  <Type>{detail}</Type>
                </View>
              ))}
              <Type variant="label">Not sampled</Type>
              <Type>{extensionDone ? 'Listening, speaking, pronunciation and later retention.' : 'Listening and speaking.'}</Type>
            </Surface>
          )}
          {unitDone && copy.fresh && !practiceAction && (
            <Type>{fresh ? copy.fresh : copy.practice}</Type>
          )}
          {unitDone && separateTurns.map(({ turn, copy, dimension }) =>
            course.freshCheckpoint(a, turn, dimension) && (
              <Type key={turn}>{copy}</Type>
            ),
          )}
          {!!summary?.forms.length && (
            <Surface>
              <Type variant="label">Words and expressions you met</Type>
              <Type variant="section">{summary.forms.join(' · ')}</Type>
            </Surface>
          )}
          <Type color={colors.secondary}>
            Lesson {position.unit}.{position.lesson} · {summary?.count} exercises practised
          </Type>
  {unitDone && stations.map((station) => (
    <Button
      key={station.id}
      variant="secondary"
      label={'Practise ' + station.heading}
      onPress={() => save(() => open(caller, lesson.id, true, station.id))}
    />
  ))}
          {(unitDone ? copy.references : lesson.completion.references)?.map(({ title, lines }) => (
              <View key={title} style={{ gap: 6 }}>
                <Button
                  variant="secondary"
                  label={reference === title ? 'Close ' + title : title}
                  onPress={() => setReference(reference === title ? undefined : title)}
                />
                {reference === title && (
                  <Surface>
                    {lines.map((line) => (
                      <Type key={line}>{line}</Type>
                    ))}
                  </Surface>
                )}
              </View>
            ))}
        </>
      ) : (
        <>
          <Type variant="eyebrow" color={colors.secondary}>
            {selfCheck ? 'INDEPENDENT WRITING PRACTICE' : stepLabel(step, ex, cp.child, unit.language).toUpperCase()}
          </Type>
          {step.kind === 'checkpoint' && (
            <View style={{ gap: 4 }}>
              <Type variant="section">
                {cp.variant &&
                  checkpointRoutes(step)[
                    parallelRoute(step, cp.variant) ? 'parallel' : 'primary'
                  ].label + ' · '}
                {step.heading}
              </Type>
              <Type>{emphasis(step.instruction)}</Type>
              {step.station && !cp.practice && (
                <Type variant="caption">
                  {stationIndex < 0
                    ? 'Unit 16 checkpoint'
                    : 'Station ' + (stationIndex + 1) + ' of ' + exitStations.length +
                      ' · ' + exitStations.filter((station) => cp.acknowledged.includes(station.id)).length + ' complete'}
                </Type>
              )}
              {cp.variant && step.context?.[cp.variant] && (
                <Type variant="caption">{emphasis(step.context[cp.variant])}</Type>
              )}
              {cp.disclosed
                ?.filter((id) => step.facts?.[id])
                .map((id) => (
                  <Type variant="caption" key={id}>
                    {emphasis(step.facts![id])}
                  </Type>
                ))}
            </View>
          )}
          {'blocks' in step &&
            step.blocks.every((block) => block.kind === 'text') &&
            introductionForms(unit, step).map(({ target, form, sense }) => {
              return (
                <View key={JSON.stringify([target, form, sense])} style={{ gap: 4 }}>
                  <Type variant="page">{form}</Type>
                  <Type color={colors.secondary}>{sense}</Type>
                </View>
              );
            })}
          {'blocks' in step &&
            step.blocks.map((b, i) => (
              <View key={i} style={{ gap: 5 }}>
                {b.context && <Type variant="caption">{b.context}</Type>}
                <Type variant={b.kind === 'heading' || b.kind === 'example' ? 'title' : 'body'}>
                  {emphasis(b.text)}
                </Type>
                {b.translation && <Type color={colors.secondary}>{b.translation}</Type>}
              </View>
            ))}
          {ex && (
            <>
              {correctedVisitor && <Type>{correctedVisitor}</Type>}
              {correctedBasket && <Type>{correctedBasket}</Type>}
              <Type variant="title" accessibilityRole="header">
                {emphasis(ex.prompt)}
              </Type>
              {repeatedReply && (
                <View style={{ gap: 6 }}>
                  <Button
                    variant="secondary"
                    label={reference === replyId ? 'Close reply' : 'Read the reply again'}
                    onPress={() => setReference(reference === replyId ? undefined : replyId)}
                  />
                  {reference === replyId && <Type>{emphasis(repeatedReply)}</Type>}
                </View>
              )}
              {ex.stimulus && <Type variant="section">{emphasis(ex.stimulus)}</Type>}
              {priceLookup && !cp.pending && (
                <View style={{ gap: 6 }}>
                  <Button
                    variant="secondary"
                    label={reference === priceLookup.title ? 'Close number lookup' : 'Open number lookup'}
                    onPress={() => {
                      if (reference === priceLookup.title) {
                        setReference(undefined);
                        return;
                      }
                      interact();
                      if (save(() => course.act(a, { type: 'price_lookup' }))) setReference(priceLookup.title);
                    }}
                  />
                  {cp.priceLookup && reference === priceLookup.title && (
                    <Surface>
                      {priceLookup.lines.map((line) => <Type key={line}>{line}</Type>)}
                    </Surface>
                  )}
                </View>
              )}
              {ex.kind === 'multiple_choice' ? (
                cp.order.map((id) => {
                  const choice = ex.choices.find((c) => c.id === id)!;
                  return (
                    <Button
                      key={id}
                      variant={response?.raw === id ? 'primary' : 'secondary'}
                      align="left"
                      disabled={cp.pending}
                      label={choice.text.replace(/\*\*/g, '')}
                      accessibilityState={{ selected: response?.raw === id }}
                      onPress={() => act({ type: 'submit', raw: id })}
                    />
                  );
                })
              ) : ex.kind === 'token_build' ? (
                <Construction ex={ex} cp={cp} act={act} onDragChange={setDragging} />
              ) : ex.kind === 'matching' ? (
                <MatchBoard
                  ex={ex}
                  cp={cp}
                  act={act}
                  pendingPair={outcome?.pair?.id}
                  incorrect={
                    outcome?.classification === 'conflict' && response?.raw
                      ? pairAnswer.parse(JSON.parse(response.raw))
                      : undefined
                  }
                />
              ) : (
                answerFields.map(({ label, value }, i) => (
                  <AnswerField
                    key={label}
                    label={label}
                    value={value}
                    language={unit.language}
                    editable={!cp.pending}
                    multiline={
                      !scopedLines && ex.kind === 'text_input' && !!(ex.labelSlots || ex.lineCount || selfCheck)
                    }
                    lineCount={selfCheck ? 3 : !scopedLines && ex.kind === 'text_input' ? ex.lineCount : undefined}
                    maxLength={scopedLines ? 400 : 2000}
                    onChange={(text) => {
                      const next = scopedLines
                        ? updateAnswerLine(draft, scopedLines.length, i, text)
                        : text;
                      interact();
                      setDraft(next);
                      save(() => course.draft(a, next));
                    }}
                  />
                ))
              )}
            </>
          )}
          {outcome && ex?.kind === 'matching' && (
            <View style={{ gap: 6 }} accessibilityLiveRegion="polite">
              <Type variant="label" accessibilityRole="header">
                {finalPair
                  ? 'Pairs complete'
                  : outcome.classification === 'accepted'
                    ? 'Pair saved'
                    : feedbackTitle(outcome.classification, lesson.participation)}
              </Type>
              <Type>{emphasis(outcome.feedback)}</Type>
              {outcome.classification !== 'accepted' && outcome.feedback !== outcome.model && (
                <Type>{emphasis(outcome.model)}</Type>
              )}
              {outcome.classification === 'not_sure' && lesson.participation.modelAcknowledgement && (
                <Type>{lesson.participation.modelAcknowledgement}</Type>
              )}
              {finalPair && ex.showBoardSummary && (
                <Type>
                  {emphasis(
                    outcome.classification === 'not_sure'
                      ? ex.feedback.notSure
                      : ex.feedback.correct,
                  )}
                </Type>
              )}
              {finalPair && (cp.board!.helped.length > 0 || outcome.assisted) && (
                <Type variant="caption">
                  Remaining choices, feedback or a model supported matching on this board.
                </Type>
              )}
            </View>
          )}
          {outcome && ex?.kind !== 'matching' && (
            <View
              accessibilityLiveRegion="polite"
              onLayout={(e) => feedbackTop(e.nativeEvent.layout.y)}
            >
              {selfCheck ? (
                <Surface>
                  <Type variant="section" accessibilityRole="header">Compare your writing</Type>
                  <Type>This practice is self-assessed.</Type>
                  <Type variant="label">One possible message</Type>
                  <Type>{emphasis(outcome.model)}</Type>
                  <Type variant="label">Check your message</Type>
                  {selfCheck.map((item) => <Type key={item}>{'• ' + item}</Type>)}
                </Surface>
              ) : <Surface>
                <Type variant="section" accessibilityRole="header">
                  {feedbackTitle(outcome.classification, lesson.participation)}
                </Type>
                <Type>{emphasis(outcome.feedback)}</Type>
                {outcome.classification !== 'accepted' && outcome.feedback !== outcome.model && (
                  <Type variant="section">{emphasis(outcome.model)}</Type>
                )}
                {outcome.classification === 'not_sure' &&
                  lesson.participation.modelAcknowledgement && (
                    <Type>{lesson.participation.modelAcknowledgement}</Type>
                  )}
                {cp.priceLookup && outcome.assistedDimensions?.includes('Written total') && (
                  <Type>You read the total with the number lookup.</Type>
                )}
                {outcome.assisted && outcome.classification === 'accepted' && (
                  <Type>
                    {lesson.participation.supportedFeedback ??
                      'You used the model to complete this turn.'}
                  </Type>
                )}
              </Surface>}
            </View>
          )}
        </>
      )}
      {!!error && !pause && <Type accessibilityRole="alert">{error}</Type>}
    </LearningFrame>
  );
}
