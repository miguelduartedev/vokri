import type { AppLocale } from '@/i18n/locale';
import { authoredFeedbackFor, extensionReportLabel, foundationsReportLabel } from "@/i18n/authored-course";
import { grammarAssistance, grammarTeachingConcepts } from '../domain/course/grammar-enrichment';
import { EducationalBlocks } from '../ui/grammar';
import { resolveGrammarFeedback } from '../domain/course/grammar-feedback';
import { GrammarFeedback } from '../ui/GrammarFeedback';
import { referenceIndex } from '../domain/course/references';
import { grammarReferenceRoute } from '../navigation/destinations';
import { GrammarHelp } from '../ui/GrammarHelp';
import { coursePresentation } from '@/i18n/education';
import type { Translator } from '@/i18n/messages';
import { useLocale } from '@/i18n/context';
import { useStudyActivity } from '../learning/time/runtime';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type LearningLanguage } from '../domain/languages';
import {
  checkpointRoutes,
  supportsGrammarHelp,
  nextPracticeRoute,
  isCheckpointStation,
  updateAnswerLine,
  parallelRoute,
  pairAnswer,
  exerciseAt,
  counterpartCueSets,
  type Exercise,
  type Outcome,
} from '../domain/course/interaction';
import { extensionStages, finnishReport } from '../domain/course/extension';
import { confidenceExit } from '../domain/course/confidence';
import { confidenceReportCopy } from '../i18n/confidence-report';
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
  { t }: Translator,
  step: CourseUnit['lesson']['steps'][number],
  ex: Exercise | undefined,
  child: number,
  language: LearningLanguage,
) {
  if (step.kind === 'checkpoint')
    return t('course.turnPosition', { step: child + 1, total: step.children.length });
  if (step.kind === 'exercise' && ex)
    return {
      multiple_choice: t('course.chooseAnAnswer'),
      text_input: t(language === 'fi' ? 'language.writeFinnish' : 'language.writeSwedish'),
      token_build: t('course.buildTheSentence'),
      transform: t('course.changeTheSentence'),
      matching: t('course.matchThePairs'),
    }[ex.kind];
  if (step.kind === 'exercise') throw Error('Missing exercise');
  return {
    explanation: step.required ? t('course.gettingStarted') : t('course.optionalPrivatePractice'),
    grammar_explanation: t('course.grammarInUse'),
    spoken_note: t('course.optionalSpokenLanguage'),
    vocabulary_intro: t('course.newWords'),
    phrase_intro: t('course.usefulExpression'),
    example_set: t('course.inConversation'),
  }[step.kind];
}
function feedbackTitle(
  t: Translator['t'],
  kind: Outcome['classification'],
  copy: Partial<CourseUnit['lesson']['participation']>,
) {
  return {
    accepted: t('course.correct'),
    near: copy.nearHeading ?? t('course.checkTheSpelling'),
    conflict: copy.incorrectHeading ?? t('course.anotherLook'),
    alternative: copy.otherValidFormHeading ?? t('course.thatWorksInConversation'),
    unresolved: copy.unverifiedFeedback ?? t('course.oneWayToAnswer'),
    not_sure: copy.modelHeading ?? t('course.oneWayToAnswer'),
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
  const { t, counterpart } = useLocale();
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
            label={t('course.restartUpdatedLesson')}
            onPress={() => {
              try {
                course.begin(language, lessonId, { restartId: attempt.id, counterpart });
              } catch {
                setError(t('course.couldNotRestartTryAgain'));
              }
            }}
          />
        }
        secondary={
          <Button
            label={t('course.backToCourse')}
            variant="secondary"
            onPress={() => router.dismissTo('/course')}
          />
        }
      >
        <Type variant="display">{t('course.thisLessonHasChanged')}</Type>
        <Type>{t('course.yourEarlierResponsesAreSavedBeginThe')}</Type>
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
  const i18n = useLocale();
  const { t } = i18n;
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
  const [grammarExpanded, setGrammarExpanded] = useState(false);
  const openingGrammar = useRef(false);
  const complete = a.status === 'completed';
  const interact = useStudyActivity(a.languageId, !complete && !pause ? 'course' : undefined, a.id);
  const summary = complete ? course.completionDetails(a) : undefined;
  const index = lesson.steps.findIndex((s) => s.id === cp.stepId),
    step = lesson.steps[index];
  const ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant);
  const assistance = ex && cp.version === 2 && supportsGrammarHelp(ex) && !cp.pending && !complete
    ? grammarAssistance(unit.language, ex.id) : [];
  const presentation = coursePresentation(unit, i18n.locale, i18n.counterpart);
  const visibleExercise = ex && presentation.exercise(ex.id);
  const cueSet = cp.foundationsCounterpart;
  const cueLocale = cueSet ? counterpartCueSets[cueSet].counterpart : 'en';
  const extensionExit = extensionStages[unit.language].assessment?.exit;
  // Older A2 attempts displayed a small set of non-Swedish choice labels in the UI language.
  const legacyA2Choices = unit.stageId === 'stage.a2-confidence' && !cueSet;
  const authoredExercise = ex && presentation.authored?.exercise(ex.id, cueLocale, legacyA2Choices, cueSet === 'fi-v2');
  const cue = authoredExercise?.cue ?? ((ex?.cue?.text ?? visibleExercise?.cue)
    ? { text: ex?.cue?.text ?? visibleExercise?.cue, locale: 'en' as const } : undefined);
  const visibleCheckpoint = presentation.checkpoint(step.id);
  const authoredCheckpoint = presentation.authored?.checkpoint(step.id);
  const blocks = presentation.blocks(step.id) ?? ('blocks' in step ? step.blocks : undefined);
  const teachingConcepts = !complete && step.kind === 'grammar_explanation'
    ? grammarTeachingConcepts(unit.language, step.id) : [];
  const teachingReferences = teachingConcepts.filter((concept) =>
    referenceIndex(unit.language, [], new Set()).some((item) => item.category === 'grammar' && item.id === concept.conceptId));
  const priceLookup = ex?.kind === 'multiple_choice' && ex.priceLookup
    ? unitCompletionCopy('sv', 'unit.daily-timetable').references?.find(({ title }) => title === 'Number lookup')
    : undefined;
  const response = ex && cp.pending ? course.latest(a, ex.id) : undefined;
  const outcome = response?.outcome;
  const grammarFeedback = ex && response && !complete ? resolveGrammarFeedback(unit.language, lesson, ex, response) : undefined;
  const authoredFeedback = ex && response && authoredFeedbackFor(unit, ex, response, i18n.locale);
  const modelPair = presentation.authored && ex?.kind === 'matching' && outcome?.pair
    ? ex.pairs.find(({ id }) => id === outcome.pair?.id) : undefined;
  const displayedModel = modelPair
    ? (authoredExercise?.pair(modelPair.id, 'leftText') ?? modelPair.leftText) + ' — ' +
      (authoredExercise?.pair(modelPair.id, 'rightText') ?? modelPair.rightText)
    : outcome && ex?.kind === 'multiple_choice'
      ? authoredExercise?.choice(ex.accepted[0]) ?? outcome.model
      : outcome?.model;
  const feedbackReference = grammarFeedback && referenceIndex(unit.language, [], new Set())
    .some((item) => item.category === 'grammar' && item.id === grammarFeedback.conceptId);
  const submittedText = response?.raw == null ? undefined : ex?.kind === 'multiple_choice'
    ? (authoredExercise?.choice(response.raw) ?? ex.choices.find((c) => c.id === response.raw)?.text)
    : response.raw;
  const purchaseBaskets = step.kind === 'checkpoint' ? step.purchaseBaskets : undefined;
  const nextBasket = Object.values(purchaseBaskets ?? {}).find((b) => b.orderExerciseId === ex?.id);
  const currentBasket = ex && purchaseBaskets?.[ex.id];
  const visitorRepairs = step.kind === 'checkpoint' ? step.visitorRepairs : undefined;
  const nextVisitorId = Object.keys(visitorRepairs ?? {}).find((id) => visitorRepairs?.[id].selectionId === ex?.id);
  const nextVisitor = nextVisitorId ? visitorRepairs?.[nextVisitorId] : undefined;
  const repairedTarget = nextVisitorId && authoredCheckpoint?.repairLabel(nextVisitorId);
  const currentVisitor = ex && visitorRepairs?.[ex.id];
  const replyId = step.kind === 'checkpoint' && ex ? step.repeatableReply?.[ex.id] : undefined;
  const earlierReply = replyId && lesson.exercises.find((e) => e.id === replyId);
  const repeatedReply = earlierReply && (
    presentation.authored?.exercise(earlierReply.id, cueLocale)?.stimulus ?? earlierReply.stimulus ??
    presentation.authored?.exercise(earlierReply.id, cueLocale)?.instruction ?? earlierReply.prompt
  );
  const correctedVisitor = currentVisitor && course.latest(a, currentVisitor.selectionId)?.outcome.classification !== 'accepted'
    ? authoredCheckpoint?.repair(ex!.id) ?? currentVisitor.correction : undefined;
  const correctedBasket =
    currentBasket &&
    course.latest(a, currentBasket.orderExerciseId)?.outcome.capability?.result !== 'demonstrated'
      ? authoredCheckpoint?.repair(ex!.id) ?? currentBasket.correction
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
      openingGrammar.current = false;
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
      setError(t('cards.yourChangeCouldNotBeSavedPlease'));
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
  function recordGrammar(source: 'hint' | 'reference') {
    // All course draft writes are synchronous. Retry a failed draft save before
    // disclosing help, and read the committed cursor rather than relying on stale props.
    let recorded = false;
    const saved = save(() => {
      if (draft !== cp.draft) course.draft(a, draft);
      const current = course.current(a.languageId, a.lessonId);
      if (!current || current.id !== a.id || current.sequence !== a.sequence ||
          current.checkpoint.child !== cp.child || current.checkpoint.stepId !== cp.stepId ||
          current.checkpoint.pending || current.checkpoint.draft !== draft) throw Error('Exercise changed');
      course.act(current, { type: 'grammar_help', source });
      const updated = course.current(a.languageId, a.lessonId);
      if (!updated || updated.id !== a.id || updated.sequence !== a.sequence ||
          (updated.checkpoint.grammarHelp !== source && updated.checkpoint.grammarHelp !== 'reference'))
        throw Error('Grammar assistance could not be saved');
      recorded = true;
    });
    if (saved && recorded) interact();
    return saved && recorded;
  }
  function toggleGrammar() {
    if (grammarExpanded) setGrammarExpanded(false);
    else if (recordGrammar('hint')) {
      Keyboard.dismiss();
      setGrammarExpanded(true);
    }
  }
  function openGrammar(conceptId: string) {
    if (openingGrammar.current || !assistance.some((item) => item.conceptId === conceptId)) return;
    if (!referenceIndex(unit.language, [], new Set()).some((item) => item.category === 'grammar' && item.id === conceptId)) {
      setError(t('grammar.referenceUnavailable'));
      return;
    }
    if (!recordGrammar('reference')) return;
    openingGrammar.current = true;
    Keyboard.dismiss();
    router.push(grammarReferenceRoute(unit.language, conceptId, lesson.id, a.id, caller));
  }
  function openTeachingReference(conceptId: string) {
    if (openingGrammar.current || !teachingReferences.some((item) => item.conceptId === conceptId)) return;
    const current = course.current(a.languageId, a.lessonId);
    if (!current || current.status !== 'active' || current.id !== a.id || current.sequence !== a.sequence ||
        current.checkpoint.stepId !== step.id) return;
    // Reading teaching material is not exercise assistance. No checkpoint mutation.
    openingGrammar.current = true;
    interact();
    router.push(grammarReferenceRoute(unit.language, conceptId, lesson.id, a.id, caller));
  }
  function openFeedbackReference() {
    if (!grammarFeedback || !feedbackReference || openingGrammar.current) return;
    const current = course.current(a.languageId, a.lessonId);
    if (!current || current.status !== 'active' || current.id !== a.id || current.sequence !== a.sequence ||
        current.checkpoint.stepId !== step.id || !current.checkpoint.pending) return;
    // The response is already recorded; reference reading cannot change its evidence.
    openingGrammar.current = true;
    interact();
    router.push(grammarReferenceRoute(unit.language, grammarFeedback.conceptId, lesson.id, a.id, caller));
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
  const extensionDone = unitDone && lesson.id === extensionExit?.lessonId && course.extensionComplete(unit.language);
  const confidenceDone = unitDone && lesson.id === confidenceExit.lessonId && course.confidenceComplete(unit.language);
  const stageDone = foundationsDone || extensionDone || confidenceDone;
  const finnishExtensionDone = extensionDone && unit.language === 'fi';
  const stageEvidence = extensionDone
    ? course.extensionReport(unit.language).map((row) => extensionReportLabel(i18n.locale, row, unit.language))
    : foundationsDone ? course.foundationsReport(unit.language).map((row) =>
      foundationsReportLabel(i18n.locale, row, unit.language)) : [];
  const stageLabel = confidenceDone ? t('course.a2FoundationsComplete') : extensionDone ? t('course.a1ExtensionComplete') : t('course.a1FoundationsComplete');
  const copy = unitCompletionCopy(unit.language, unit.unitId);
  const authoredCompletion = presentation.authored?.unitCompletion;

  const timetableCopy = priceLookup && coursePresentation(unitLessons('sv', 'unit.daily-timetable')[0], i18n.locale).authored?.unitCompletion;
  const fresh = unitDone && copy.fresh && course.freshCheckpoint(a);
  const separateTurns: NonNullable<typeof copy.independentTurns> =
    copy.independentTurns ?? (copy.independentTurn ? [copy.independentTurn] : []);
  const practiceAction =
    step.kind === 'checkpoint' && step.routes?.alternateInPractice && !fresh
      ? authoredCompletion?.practice ?? copy.practice
      : undefined;

  const all = courseLessons(unit.language);
  const next = all[all.indexOf(unit) + 1];
  const following = next && lessonNumber(next);
  const typed = ex?.kind === 'text_input' || ex?.kind === 'transform';
  const scopedLines = ex?.kind === 'text_input' ? ex.lineKeys : undefined;
  const selfCheck = ex?.kind === 'text_input' ? ex.selfCheck : undefined;
  const drafts = draft.split('\n');
  const answerFields = scopedLines
    ? scopedLines.map((_, index) => ({ label: (t('course.sentence') + " ") + (index + 1), value: drafts[index] ?? '' }))
    : [{ label: t('cards.yourAnswer'), value: draft }];
  const stations = lesson.steps.filter(isCheckpointStation);
  const exitStations = stations.filter((station) => station.id !== extensionExit?.opener && station.id !== confidenceExit.opener);
  const stationIndex = exitStations.findIndex((station) => station.id === step.id);
  const stationEnd = step.kind === 'checkpoint' && step.station && cp.pending && cp.child === step.children.length - 1;
  const finalPair = ex?.kind === 'matching' && cp.board?.resolved.length === ex.pairs.length;
  const backToCourse = (
    <Button
      label={t('course.backToCourse')}
      variant={next ? 'secondary' : 'primary'}
      onPress={() => router.dismissTo('/course')}
    />
  );
  const retry = outcome?.canRetry && (
    <Button
      variant={ex?.kind === 'matching' ? 'primary' : 'secondary'}
      label={t('action.retry')}
      onPress={() => act({ type: 'retry' })}
    />
  );
  const reveal = ex && !cp.pending && !(ex.kind === 'text_input' && ex.requireDraft) && (
    <Button
      variant="secondary"
      label={selfCheck ? t('course.skipWritingAndViewModel') : i18n.locale === 'en' ? lesson.participation.notSureLabel : t('cards.iMNotSureYet')}
      onPress={() => act({ type: 'submit', raw: null })}
    />
  );
  let primary: ReactNode;
  let secondary: ReactNode;
  if (complete) {
    primary = next ? (
      <Button
        label={(t('course.continueToLesson') + " ") + following.unit + '.' + following.lesson}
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
              t('course.practiseCheckpointRoute', { route: authoredCheckpoint?.route(nextPracticeRoute(step, cp.variant).id) ?? nextPracticeRoute(step, cp.variant).label })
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
        label={selfCheck ? t('course.compareWithModel') : t('cards.checkAnswer')}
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
            ? t('course.finishLesson')
            : nextBasket && outcome?.capability?.result !== 'demonstrated'
              ? (t('common.continueWith') + " ") + nextBasket.basket
              : nextVisitor && outcome?.classification !== 'accepted'
                ? presentation.authored
                  ? t('course.continueWithHost', { host: repairedTarget ?? nextVisitor.person })
                  : (t('common.continueWith') + " ") + nextVisitor.person
                : t('action.continue')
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
            label={t('course.returnToCourse')}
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
            label={t('course.skipOptionalNote')}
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
  const practice = step.kind === 'checkpoint' && (cp.practice || (!step.station && parallelRoute(step, cp.variant)));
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
              accessibilityLabel={t('course.closeLesson')}
              onPress={requestClose}
              style={{ alignItems: 'center' }}
            >
              <Icon name="close" tint={colors.ink} />
            </Control>
            <Type variant="label" style={{ flex: 1 }}>
              {presentation.title}
            </Type>
            {!complete && (
              <Type variant="caption">
                {t('course.stepProgress', { step: practice ? cp.child + 1 : index + 1, total: progressMax })}
              </Type>
            )}
          </View>
          {!complete && (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={
                practice ? t('course.acknowledgedCheckpointTurns') : t('course.acknowledgedLessonSteps')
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
                <Type accessibilityRole="header" variant="title">{t('course.continueAnotherTime')}</Type>
                <Type>{t('course.youCanResumeThisLessonWhereYou')}</Type>
                {!!error && <Type accessibilityRole="alert">{error}</Type>}
                <Button label={t('course.keepLearning')} onPress={() => setPause(false)} />
                <Button variant="secondary" label={t('course.saveAndLeave')} onPress={leave} />
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      }
    >
      {complete ? (
        <>
          <Type variant="eyebrow">
            {stageDone ? stageLabel : unitDone ? t('course.unitComplete', { position: position.unit }).toUpperCase() : t('course.lessonComplete')}
          </Type>
          <Type variant="display" accessibilityRole="header">
            {unitDone ? authoredCompletion?.heading ?? copy.heading : (presentation.completionHeading ?? presentation.title)}
          </Type>
          {(!unitDone || (!stageDone && copy.body !== lesson.completion.body)) && (
            <Type>{emphasis(presentation.completion)}</Type>
          )}
          {extensionDone && <Type>{t(unit.language === 'fi' ? 'course.finnishExtensionWrittenPathComplete' : 'course.youCompletedTheSwedishA1ExtensionWritten')}</Type>}
          {unitDone && !extensionDone && <Type>{authoredCompletion?.body ?? copy.body}</Type>}
          {confidenceDone && (
            <>
              <Type>{t('course.a2WrittenPathComplete')}</Type>
              <Surface>
                <Type variant="label">{t('course.writtenExitReportFirstSitting')}</Type>
                {course.confidenceEvidence(unit.language).map(({ id, status }) => {
                  const { task, label, revisit } = confidenceReportCopy(i18n.locale, id, status);
                  return (
                    <View key={id} style={{ gap: 3 }}>
                      <Type variant="label">{label}</Type>
                      <Type>{task}</Type>
                      {revisit && <Type variant="caption">{t('course.revisitWrittenTask')}</Type>}
                    </View>
                  );
                })}
                <Type variant="label">{t('course.notSampled')}</Type>
                <Type>{t('course.listeningSpeakingPronunciationAndLaterRetention')}</Type>
              </Surface>
              <Type>{t('course.a2ExtensionLater')}</Type>
            </>
          )}
          {(foundationsDone || extensionDone) && (
            <Surface>
              {extensionDone && <Type variant="label">{finnishExtensionDone ? finnishReport.heading[i18n.locale] : t('course.writtenExitReportFirstSitting')}</Type>}
              {stageEvidence.map(({ detail, label, revisit, revisitLessonId }) => (
                <View key={detail} style={{ gap: 3 }}>
                  <Type variant="label">{label}</Type>
                  <Type>{detail}</Type>
                  {revisit && (revisitLessonId
                    ? <Button variant="secondary" label={t('course.revisitWrittenTask')}
                        onPress={() => save(() => open(caller, revisitLessonId))} />
                    : <Type variant="caption">{t('course.revisitWrittenTask')}</Type>)}
                </View>
              ))}
              <Type variant="label">{t('course.notSampled')}</Type>
              <Type>{finnishExtensionDone ? finnishReport.scope[i18n.locale] : extensionDone ? t('course.listeningSpeakingPronunciationAndLaterRetention') : t('course.listeningAndSpeaking')}</Type>
            </Surface>
          )}
          {unitDone && copy.fresh && !practiceAction && (
            <Type>{fresh ? authoredCompletion?.fresh ?? copy.fresh : authoredCompletion?.practice ?? copy.practice}</Type>
          )}
          {unitDone && separateTurns.map(({ turn, copy, dimension }) =>
            course.freshCheckpoint(a, turn, dimension) && (
              <Type key={turn}>{authoredCompletion?.turn(turn) ?? copy}</Type>
            ),
          )}
          {!!summary?.forms.length && (
            <Surface>
              <Type variant="label">{t('course.wordsAndExpressionsYouMet')}</Type>
              <Type variant="section">{summary.forms.join(' · ')}</Type>
            </Surface>
          )}
          <Type color={colors.secondary}>{t('course.lesson') + " "}{position.unit}.{position.lesson} · {summary?.count}{" " + t('course.exercisesPractised')}</Type>
  {unitDone && (confidenceDone || finnishExtensionDone ? exitStations : stations).map((station) => (
    <Button
      key={station.id}
      variant="secondary"
      label={t('course.practiseExitStation', { station: presentation.authored?.checkpoint(station.id)?.heading ?? station.heading })}
      onPress={() => save(() => open(caller, lesson.id, true, station.id))}
    />
  ))}
          {(unitDone ? copy.references : lesson.completion.references)?.map(({ title, lines }) => (
              <View key={title} style={{ gap: 6 }}>
                <Button
                  variant="secondary"
                  label={reference === title ? (t('action.close') + " ") + (authoredCompletion?.reference(title) ?? title) : authoredCompletion?.reference(title) ?? title}
                  onPress={() => setReference(reference === title ? undefined : title)}
                />
                {reference === title && (
                  <Surface>
                    {lines.map((line) => (
                      <Type key={line}>{authoredCompletion?.reference(title, line) ?? line}</Type>
                    ))}
                  </Surface>
                )}
              </View>
            ))}
        </>
      ) : (
        <>
          <Type variant="eyebrow" color={colors.secondary}>
            {selfCheck ? t('course.independentWritingPractice') :
              unit.language === 'sv' && presentation.authored && step.kind === 'exercise' && ex?.kind === 'text_input'
                ? t('language.writeSwedish').toUpperCase()
                : stepLabel(i18n, step, ex, cp.child, unit.language).toUpperCase()}
          </Type>
          {step.kind === 'checkpoint' && (
            <View style={{ gap: 4 }}>
              <Type variant="section">
                {cp.variant &&
                  (authoredCheckpoint?.route(cp.variant) ?? checkpointRoutes(step)[
                    parallelRoute(step, cp.variant) ? 'parallel' : 'primary'
                  ].label) + ' · '}
                {authoredCheckpoint?.heading ?? visibleCheckpoint?.heading ?? step.heading}
              </Type>
              <Type>{emphasis(authoredCheckpoint?.instruction ?? visibleCheckpoint?.instruction ?? step.instruction)}</Type>
              {step.station && !cp.practice && (
                <Type variant="caption">
                  {stationIndex < 0
                    ? t(step.id === confidenceExit.opener ? 'course.unit24Checkpoint' : 'course.unit16Checkpoint')
                    : t('course.stationProgress', { step: stationIndex + 1, total: exitStations.length,
                      completed: exitStations.filter((station) => cp.acknowledged.includes(station.id)).length })}
                </Type>
              )}
              {cp.variant && step.context?.[cp.variant] && (
                <Type variant="caption">{emphasis(authoredCheckpoint?.context(cp.variant, cueLocale) ?? step.context[cp.variant])}</Type>
              )}
              {cp.disclosed
                ?.filter((id) => step.facts?.[id])
                .map((id) => (
                  <Type variant="caption" key={id}>
                    {emphasis(authoredCheckpoint?.fact(id, unit.language === 'sv' && unit.stageId === 'stage.a1-everyday' ? i18n.locale : cueLocale) ?? step.facts![id])}
                  </Type>
                ))}
            </View>
          )}
          {teachingConcepts.length > 0 && (
            <View style={{ gap: 4 }}>
              <Type variant="display" accessibilityRole="header">{teachingConcepts[0].title[i18n.locale]}</Type>
              <Type variant="caption" color={colors.secondary}>{teachingConcepts[0].terminology[i18n.locale]}</Type>
            </View>
          )}
          {teachingConcepts.map((concept, i) => (
            <View key={concept.conceptId} style={{ gap: 8 }}>
              {i > 0 && <Type variant="section" accessibilityRole="header">{concept.title[i18n.locale]}</Type>}
              <EducationalBlocks blocks={concept.teaching.find(t => t.stepId === step.id)!.blocks}
                language={unit.language} counterpart={cueSet ? cueLocale : i18n.counterpart} />
            </View>
          ))}
          {blocks &&
            blocks.every((block) => block.kind === 'text') &&
            introductionForms(unit, step).filter(({ target }) => !teachingConcepts.length || !teachingConcepts.some((concept) =>
              concept.conceptId === target || concept.relatedConceptIds.includes(target))).map(({ target, form, sense }) => {
              return (
                <View key={JSON.stringify([target, form, sense])} style={{ gap: 4 }}>
                  <Type variant="page">{form}</Type>
                  <Type color={colors.secondary}>
                    {presentation.authored?.sense(step.id, target, form, sense) ?? sense}
                    {i18n.counterpart !== 'en' && !presentation.authored?.sense(step.id, target, form, sense) &&
                      (' · ' + t('language.fallback'))}
                  </Type>
                </View>
              );
            })}
          {blocks?.map((b, i) => (
              <View key={'id' in b && typeof b.id === 'string' ? b.id : i} style={{ gap: 5 }}>
                {b.context && <Type variant="caption">{b.context}</Type>}
                <Type
                  variant={b.kind === 'heading' || b.kind === 'example' ? 'title' : 'body'}
                  accessibilityLanguage={b.kind === 'example' && !!b.translation ? unit.language : undefined}
                >
                  {emphasis(b.text)}
                </Type>
                {b.translation && <Type accessibilityLanguage={'translationLocale' in b ? b.translationLocale as AppLocale : 'en'} color={colors.secondary}>{b.translation}</Type>}
              </View>
            ))}
          {!!teachingConcepts.length && (
            <>
              {teachingReferences.map((concept) => (
                <Control key={concept.conceptId}
                  accessibilityLabel={t('grammar.openReference', { concept: concept.title[i18n.locale] })}
                  onPress={() => openTeachingReference(concept.conceptId)}
                  style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 }}>
                  <Type variant="label" style={{ flexShrink: 1 }}>{teachingReferences.length > 1
                    ? t('grammar.openReference', { concept: concept.title[i18n.locale] }) : t('grammar.learnMore')}</Type>
                  <Icon name="right" tint={colors.ink} />
                </Control>
              ))}
            </>
          )}
          {ex && (
            <>
              {correctedVisitor && <Type>{correctedVisitor}</Type>}
              {correctedBasket && <Type>{correctedBasket}</Type>}
              <Type variant="title" accessibilityRole="header">
                {emphasis(authoredExercise?.instruction ?? visibleExercise?.instruction ?? ex.prompt)}
              </Type>
              {repeatedReply && (
                <View style={{ gap: 6 }}>
                  <Button
                    variant="secondary"
                    label={reference === replyId ? t('course.closeReply') : t('course.readTheReplyAgain')}
                    onPress={() => setReference(reference === replyId ? undefined : replyId)}
                  />
                  {reference === replyId && <Type>{emphasis(repeatedReply)}</Type>}
                </View>
              )}
              {i18n.locale !== 'en' && authoredExercise?.retainedEnglishCue && (
                <Type variant="caption">{t('course.englishCueInInstruction')}</Type>
              )}
              {cue && (
                <View style={{ gap: 4 }}>
                  <Type variant="caption">{t(cue.locale === 'sv' ? 'language.swedishCue' : cue.locale === 'fi' ? 'language.finnishCue' : 'language.englishCue')}</Type>
                  <Type accessibilityLanguage={cue.locale}>
                    {cue.text && authoredExercise?.inlineTargetLanguage ? emphasis(cue.text, authoredExercise.inlineTargetLanguage) : cue.text}
                  </Type>
                </View>
              )}
              {(authoredExercise?.hint ?? (authoredExercise && ex.hint) ?? visibleExercise?.hint) && !cp.pending && (
                <Type variant="caption">{authoredExercise?.hint ?? visibleExercise?.hint}</Type>
              )}
              {ex.stimulus && <Type variant={presentation.authored ? "body" : "section"} accessibilityLanguage={authoredExercise?.stimulusLocale ?? (unit.stageId === 'stage.a2-confidence' || unit.language === 'fi' ? unit.language : undefined)}>{emphasis(authoredExercise?.stimulus ?? ex.stimulus)}</Type>}
              {priceLookup && !cp.pending && (
                <View style={{ gap: 6 }}>
                  <Button
                    variant="secondary"
                    label={reference === priceLookup.title ? t('course.closeNumberLookup') : t('course.openNumberLookup')}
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
                      {priceLookup.lines.map((line) => <Type key={line}>{timetableCopy?.reference(priceLookup.title, line) ?? line}</Type>)}
                    </Surface>
                  )}
                </View>
              )}
              {grammarFeedback ? null : ex.kind === 'multiple_choice' ? (
                cp.order.map((id) => {
                  const choice = ex.choices.find((c) => c.id === id)!;
                  return (
                    <Button
                      key={id}
                      variant={response?.raw === id ? 'primary' : 'secondary'}
                      align="left"
                      disabled={cp.pending}
                      label={(authoredExercise?.choice(id) ?? choice.text).replace(/\*\*/g, '')}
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
                  pairLabel={authoredExercise?.pair}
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
              {assistance.length > 0 && (
                <GrammarHelp language={unit.language} assistance={assistance}
                  expanded={grammarExpanded} onToggle={toggleGrammar} onReference={openGrammar} />
              )}
            </>
          )}
          {outcome && ex?.kind === 'matching' && (
            <View style={{ gap: 6 }} accessibilityLiveRegion="polite">
              <Type variant="label" accessibilityRole="header">
                {finalPair
                  ? t('course.pairsComplete')
                  : outcome.classification === 'accepted'
                    ? t('course.pairSaved')
                    : feedbackTitle(t, outcome.classification, i18n.locale === 'en' ? lesson.participation : {})}
              </Type>
              <Type>{emphasis(authoredFeedback ?? outcome.feedback)}</Type>
              {visibleExercise?.feedback && <Type>{visibleExercise.feedback}</Type>}
              {outcome.classification !== 'accepted' && outcome.feedback !== outcome.model && (
                <Type>{emphasis(displayedModel ?? outcome.model)}</Type>
              )}
              {outcome.classification === 'not_sure' && lesson.participation.modelAcknowledgement && (
                <Type>{i18n.locale === 'en' ? lesson.participation.modelAcknowledgement : t('course.usedModel')}</Type>
              )}
              {finalPair && ex.showBoardSummary && (
                <Type>
                  {emphasis(
                    outcome.classification === 'not_sure'
                      ? authoredExercise?.feedback('notSure') ?? ex.feedback.notSure
                      : authoredExercise?.feedback('correct') ?? ex.feedback.correct,
                  )}
                </Type>
              )}
              {finalPair && (cp.board!.helped.length > 0 || outcome.assisted) && (
                <Type variant="caption">{t('course.remainingChoicesFeedbackOrAModelSupported')}</Type>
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
                  <Type variant="section" accessibilityRole="header">{t('course.compareYourWriting')}</Type>
                  <Type>{t('course.thisPracticeIsSelfAssessed')}</Type>
                  <Type variant="label">{t('course.onePossibleMessage')}</Type>
                  <Type>{emphasis(outcome.model)}</Type>
                  <Type variant="label">{t('course.checkYourMessage')}</Type>
                  {selfCheck.map((item) => (
                    typeof item === 'string'
                      ? <Type key={item}>{'• ' + item}</Type>
                      : <Type key={item.id}>{'• ' + (authoredExercise?.checklist(item.id) ?? item.text)}</Type>
                  ))}
                </Surface>
              ) : <Surface>
                {grammarFeedback ? (
                  <GrammarFeedback content={grammarFeedback} language={unit.language} submitted={submittedText}
                    model={displayedModel ?? outcome.model}
                    heading={grammarFeedback.kind === 'correction' && outcome.classification === 'near' ? t('course.anotherLook')
                      : feedbackTitle(t, outcome.classification, i18n.locale === 'en' ? lesson.participation : {})}
                    existingFeedback={authoredFeedback ?? outcome.feedback}
                    onReference={feedbackReference ? openFeedbackReference : undefined} />
                ) : <>
                  <Type variant="section" accessibilityRole="header">
                    {feedbackTitle(t, outcome.classification, i18n.locale === 'en' ? lesson.participation : {})}
                  </Type>
                  <Type>{emphasis(authoredFeedback ?? outcome.feedback)}</Type>
                  {outcome.classification !== 'accepted' && displayedModel &&
                    (authoredFeedback ?? outcome.feedback) !== displayedModel && (
                      <Type variant="section">{emphasis(displayedModel)}</Type>
                  )}
                </>}
                {visibleExercise?.feedback && <Type>{visibleExercise.feedback}</Type>}
                {outcome.classification === 'not_sure' &&
                  lesson.participation.modelAcknowledgement && (
                    <Type>{i18n.locale === 'en' ? lesson.participation.modelAcknowledgement : t('course.usedModel')}</Type>
                  )}
                {cp.priceLookup && outcome.assistedDimensions?.includes('Written total') && (
                  <Type>{t('course.youReadTheTotalWithTheNumber')}</Type>
                )}
                {outcome.assisted && outcome.classification === 'accepted' && (
                  <Type>
                    {cp.grammarHelp ? t('grammar.supported') : (i18n.locale === 'en' ? lesson.participation.supportedFeedback : undefined) ??
                      t('course.usedModel')}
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
