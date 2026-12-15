import { useLocale } from '@/i18n/context';
import { authoredFeedbackFor, authoredReference } from '@/i18n/authored-course';
import { coursePresentation } from '@/i18n/education';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Keyboard, View } from 'react-native';
import { useLanguage } from '../cards/discover-controls';
import { grammarEnrichment } from '../domain/course/grammar-enrichment';
import { resolveGrammarFeedback } from '../domain/course/grammar-feedback';
import { grammarComparison } from '../domain/course/grammar-library';
import { referenceIndex } from '../domain/course/references';
import { currentSource, formFeedback, practiceHelp, currentGrammarAdmissions, frozenGrammarAdmission, grammarTargets, scopeTargets, type GrammarScope } from '../domain/learning/grammar-review';
import type { LearningLanguage } from '../domain/languages';
import { useLearning } from '../learning/provider';
import type { GrammarSession, GrammarReviewStore } from '../learning/grammar-review-store';
import { useStudyActivity } from '../learning/time/runtime';
import { grammarPracticeRoute, grammarReviewReferenceRoute } from '../navigation/destinations';
import { AnswerField } from '../ui/AnswerField';
import { EducationalBlocks } from '../ui/grammar';
import { GrammarHelp } from '../ui/GrammarHelp';
import { GrammarFeedback } from '../ui/GrammarFeedback';
import { LearningFrame } from '../ui/LearningFrame';
import { Button, Control, Icon, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import { emphasis } from './CourseManipulatives';

function useGrammarNames(language: LearningLanguage) {
  const { locale, counterpart, t } = useLocale();
  const names = useMemo(() => new Map(referenceIndex(language, [], new Set())
    .filter((r) => r.category === 'grammar').map((r) => {
      const local = authoredReference(r, locale, counterpart);
      return [r.id, local.grammar?.title[locale] ?? local.title] as const;
    })), [language, locale, counterpart]);
  return {
    name: (id: string) => names.get(id) ?? t('grammar.practiceTitle'),
    title: (scope: GrammarScope) => scope.kind === 'general' ? t('grammar.practiceTitle')
      : scope.kind === 'comparison' ? grammarComparison(language, scope.id)?.title[locale] ?? t('grammar.practiceTitle')
      : names.get(scope.id) ?? t('grammar.practiceTitle'),
  };
}

export function GrammarPracticeEntry({ language, scope }: { language: LearningLanguage; scope: GrammarScope }) {
  const { t } = useLocale();
  const store = useLearning();
  const { grammarReview, course } = store;
  const revision = useSyncExternalStore(store.subscribe, store.getRevision);
  const scopeId = scope.kind === 'general' ? '' : scope.id;
  const active = grammarReview.current(language);
  const activeId = active?.id;
  const candidates = useMemo(() => activeId ? [] : grammarReview.candidates(language,
    scope.kind === 'general' ? { kind: 'general' } : { kind: scope.kind, id: scopeId }),
    // Database changes are represented by revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grammarReview, language, scope.kind, scopeId, activeId, revision]);
  const { name } = useGrammarNames(language);
  const [error, setError] = useState(false);
  const opening = useRef(false);
  useFocusEffect(useCallback(() => { opening.current = false; }, []));
  const targets = scopeTargets(language, scope);
  const met = course.encountered(language);
  const available = [...new Set(candidates.flatMap(({ admission }) => grammarTargets(admission)))];
  function open() {
    if (opening.current) return;
    try {
      const existing = grammarReview.current(language);
      const session = existing ?? grammarReview.start(language, scope);
      opening.current = true;
      setError(false);
      router.push(grammarPracticeRoute(language, session.id));
    } catch { opening.current = false; setError(true); }
  }
  return <Surface style={{ gap: 8 }}>
    {scope.kind === 'general' && <>
      <Type variant="section" accessibilityRole="header">{t('grammar.practiceTitle')}</Type>
      <Type>{t('grammar.practiceIntro')}</Type>
    </>}
    {active ? <>
      <Type>{t('grammar.practiceExisting')}</Type>
      <Button label={t('grammar.practiceResume')} onPress={open} />
    </> : candidates.length ? <>
      <Type variant="caption">{t('grammar.practiceCount', { count: candidates.length })}</Type>
      {scope.kind === 'comparison' && <Type variant="caption">{t('grammar.practiceCoverage', { patterns: available.map(name).join(' · ') })}</Type>}
      <Button label={t(scope.kind === 'general' ? 'grammar.practiceGeneral' : scope.kind === 'concept' ? 'grammar.practiceConcept' : 'grammar.practiceComparison')} onPress={open} />
    </> : <Type>{targets && !targets.some((id) => met.has(id)) ? t('grammar.practiceNotIntroduced')
      : !currentGrammarAdmissions(language, scope).length ? t('grammar.practiceNoMaterial') : t('grammar.practiceUnavailable')}</Type>}
    {error && <Type accessibilityRole="alert">{t('cards.yourChangeCouldNotBeSavedPlease')}</Type>}
  </Surface>;
}

export function GrammarReviewScreen() {
  const language = useLanguage();
  const params = useLocalSearchParams();
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  if (!language || params.language !== language || typeof params.id !== 'string' || !/^\d+$/.test(params.id))
    return <Redirect href="/review" />;
  const session = store.grammarReview.current(language, Number(params.id));
  if (!session) return <Redirect href="/review" />;
  return <GrammarTurnView key={session.id + '/' + session.cursor} session={session} grammarReview={store.grammarReview} />;
}

function GrammarTurnView({ session, grammarReview }: { session: GrammarSession; grammarReview: GrammarReviewStore }) {
  const { t, locale, counterpart } = useLocale();
  const { colors } = useTheme();
  const { name, title } = useGrammarNames(session.languageId);
  const { languageId: language, cursor, turns } = session;
  const completed = session.closedAt !== null;
  const interact = useStudyActivity(language, completed ? undefined : 'review', 'grammar/' + session.id);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState(false);
  const opening = useRef(false);
  useFocusEffect(useCallback(() => { opening.current = false; }, []));
  const close = () => { Keyboard.dismiss(); if (router.canGoBack()) router.back(); else router.replace('/review'); };
  const header = <View style={{ paddingHorizontal: 24, gap: 6 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Control accessibilityLabel={t('action.close')} onPress={close} style={{ minWidth: 44, alignItems: 'center' }}>
        <Icon name="close" tint={colors.ink} />
      </Control>
      <Type variant="label" style={{ flex: 1 }}>{title(session.scope)}</Type>
      {!completed && <Type variant="caption">{t('course.stepProgress', { step: cursor + 1, total: turns.length })}</Type>}
    </View>
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: turns.length, now: completed ? turns.length : cursor + 1 }}
      style={{ height: 3, borderRadius: 2, backgroundColor: colors.border }}>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: colors.action, width: ((completed ? turns.length : cursor + 1) / turns.length * 100) + '%' as `${number}%` }} />
    </View>
  </View>;
  if (completed) {
    const correct = turns.filter((turn) => turn.receipts[0]?.outcome.classification === 'accepted').length;
    const supported = turns.filter((turn) => turn.receipts.some((r) => r.outcome.assisted)).length;
    const concepts = [...new Set(turns.flatMap((turn) => grammarTargets(frozenGrammarAdmission(language, turn.exerciseId, turn.version))))];
    return <LearningFrame header={header} primary={<Button label={t('action.close')} onPress={close} />}>
      <Type variant="display" accessibilityRole="header">{t('grammar.practiceComplete')}</Type>
      <Type>{t('grammar.practiceCompletedCount', { count: turns.length })}</Type>
      <Type>{t('grammar.practiceFirstCorrect', { count: correct })}</Type>
      <Type>{t('grammar.practiceSupported', { count: supported })}</Type>
      {concepts.map((id) => <Type key={id} variant="section">{name(id)}</Type>)}
    </LearningFrame>;
  }
  const turn = turns[cursor];
  const admission = frozenGrammarAdmission(language, turn.exerciseId, turn.version);
  const ex = admission.exercise;
  const unit = currentSource(admission);
  const formTask = admission.version === 2;
  const pattern = formTask && unit ? grammarEnrichment(language, grammarTargets(admission)[0]) : undefined;
  const presentation = unit && !formTask ? coursePresentation(unit, locale, counterpart) : undefined;
  const copy = presentation?.authored?.exercise(ex.id, counterpart);
  const overlay = presentation?.exercise(ex.id);
  const receipt = turn.pending ? turn.receipts.at(-1) : undefined;
  const feedback = receipt && unit ? (formTask ? formFeedback(admission, receipt)
    : resolveGrammarFeedback(language, unit.lesson, ex, receipt)) : undefined;
  const assistance = unit && !turn.pending ? practiceHelp(admission) : [];
  function act(action: Parameters<GrammarReviewStore['act']>[1]) {
    try {
      grammarReview.act(session, action);
      interact();
      setError(false);
      return true;
    } catch { setError(true); return false; }
  }
  function openReference(conceptId: string) {
    if (opening.current || !ex.linked.includes(conceptId) ||
        !referenceIndex(language, [], new Set()).some((r) => r.category === 'grammar' && r.id === conceptId)) return;
    if (!turn.pending && !act({ type: 'help', source: 'reference' })) return;
    opening.current = true;
    Keyboard.dismiss();
    router.push(grammarReviewReferenceRoute(language, conceptId, { sessionId: session.id, position: cursor }));
  }
  const submitted = receipt?.raw == null ? undefined : ex.kind === 'multiple_choice'
    ? copy?.choice(receipt.raw) ?? ex.choices.find((c) => c.id === receipt.raw)?.text : receipt.raw;
  const heading = receipt && ({
    accepted: t('course.correct'), near: t('course.checkTheSpelling'), conflict: t('course.anotherLook'),
    alternative: t('course.thatWorksInConversation'), unresolved: t('course.oneWayToAnswer'), not_sure: t('course.oneWayToAnswer'),
  })[receipt.outcome.classification];
  const feedbackText = receipt && (formTask
    ? receipt.outcome.classification === 'accepted' ? t('grammar.formConfirmed')
      : receipt.outcome.classification === 'conflict' ? t('grammar.formHint') : t('grammar.compareModel')
    : (unit ? authoredFeedbackFor(unit, ex, receipt, locale) : undefined) ?? receipt.outcome.feedback);
  const submit = (raw: string | null) => { Keyboard.dismiss(); act({ type: 'submit', raw }); };
  const retry = !!receipt && turn.receipts.length === 1 && receipt.outcome.canRetry;
  return <LearningFrame key={turn.receipts.length + '/' + turn.pending} header={header}
    primary={receipt ? <Button label={t('action.continue')} onPress={() => act({ type: 'continue' })} />
      : <Button label={t('cards.checkAnswer')} disabled={!turn.draft.trim()} onPress={() => submit(turn.draft)} />}
    secondary={receipt ? retry && <Button variant="secondary" label={t('action.retry')} onPress={() => { if (act({ type: 'retry' })) setExpanded(false); }} />
      : <Button variant="secondary" label={t('cards.iMNotSureYet')} onPress={() => submit(null)} />}>
    <Type variant="eyebrow" color={colors.secondary}>{t(ex.kind === 'multiple_choice' ? 'grammar.practiceRecognition' : 'grammar.practiceTitle').toUpperCase()}</Type>
    {formTask ? <>
      <Type variant="title" accessibilityRole="header">{t(ex.kind === 'multiple_choice' ? 'grammar.pick' :
        admission.negative ? 'grammar.negativeFill' : 'grammar.fill')}</Type>
      <View style={{ gap: 4 }}>
        <Type variant="caption" color={colors.secondary}>{t('grammar.original')}</Type>
        <Type variant="section" accessibilityLanguage={language}>{ex.prompt}</Type>
      </View>
    </> : <Type variant="title" accessibilityRole="header">{emphasis(copy?.instruction ?? overlay?.instruction ?? ex.prompt)}</Type>}
    {copy?.cue && <Type accessibilityLanguage={copy.cue.locale}>{copy.cue.text}</Type>}
    {ex.stimulus && <Type variant="page" accessibilityLanguage={formTask ? language : copy?.stimulusLocale}>{emphasis(copy?.stimulus ?? ex.stimulus)}</Type>}
    {ex.kind === 'transform' && <Type color={colors.secondary}>{copy?.preserve ?? ex.preserve}</Type>}
    {!formTask && locale !== 'en' && !copy?.instruction && !overlay?.instruction && <Type variant="caption">{t('course.englishCueInInstruction')}</Type>}
    {!receipt && <>
      {ex.kind === 'multiple_choice' ? ex.choices.map((choice) =>
        <Button key={choice.id} label={(copy?.choice(choice.id) ?? choice.text).replace(/\*\*/g, '')} align="left"
          variant={turn.draft === choice.id ? 'primary' : 'secondary'} accessibilityState={{ selected: turn.draft === choice.id }}
          onPress={() => act({ type: 'draft', value: choice.id })} />)
        : <AnswerField label={t('cards.yourAnswer')} language={language} value={turn.draft} onChange={(value) => act({ type: 'draft', value })} />}
      {!!assistance.length && <GrammarHelp language={language} assistance={assistance} expanded={expanded}
        onToggle={() => {
          if (expanded) setExpanded(false);
          else if (act({ type: 'help', source: 'hint' })) {
            Keyboard.dismiss();
            setExpanded(true);
          }
        }} onReference={openReference} />}
    </>}
    {receipt && heading && feedbackText && (feedback ?
      <GrammarFeedback content={feedback} language={language} submitted={submitted} model={receipt.outcome.model}
        heading={heading} existingFeedback={feedbackText} onReference={() => openReference(feedback.conceptId)} />
      : <Surface>
        <Type variant="section" accessibilityRole="header">{heading}</Type>
        {submitted !== undefined && <View><Type variant="caption">{t('cards.yourAnswer')}</Type><Type accessibilityLanguage={language}>{submitted}</Type></View>}
        <Type>{emphasis(feedbackText)}</Type>
        {receipt.outcome.classification !== 'accepted' && <Type variant="title" accessibilityLanguage={language}>{receipt.outcome.model}</Type>}
        {pattern && receipt.outcome.classification !== 'accepted' &&
          <EducationalBlocks language={language} blocks={pattern.referenceBlocks} />}
        {grammarTargets(admission).map((id) => <Control key={id} onPress={() => openReference(id)}>
          <Type variant="label">{t('grammar.openReference', { concept: name(id) })}</Type>
        </Control>)}
      </Surface>)}
    {error && <Type accessibilityRole="alert">{t('cards.yourChangeCouldNotBeSavedPlease')}</Type>}
  </LearningFrame>;
}
