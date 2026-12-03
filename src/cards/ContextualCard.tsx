import { resolveLesson } from '../domain/course';
import { authoredFeedbackFor, authoredPresentation } from '../i18n/authored-course';
import type { Translator } from '@/i18n/messages';
import { useLocale } from '@/i18n/context';
import type { ReactNode } from 'react';
import { Keyboard } from 'react-native';
import { contextualDisplayCue } from '../domain/learning/contextual-review';
import type { FlashcardSnapshot } from '../domain/learning/flashcard-content';
import { normalizeResponse } from '../domain/course/interaction';
import { emphasis } from '../course/CourseManipulatives';
import type { ContextualOccurrence } from '../learning/contextual-review';
import { AnswerField } from '../ui/AnswerField';
import { Button, Surface, Type } from '../ui/primitives';
import { localDueTime } from './use-daily-learning';

type ContextualCardProps = {
  occurrence: ContextualOccurrence;
  shown: boolean;
  onDraft: (value: string) => void;
  onSubmit: (value: string | null) => void;
  onPractise: () => void;
  onNext: () => void;
  snapshot?: FlashcardSnapshot;
};

export function contextualControls({
  occurrence,
  shown,
  onSubmit,
  onPractise,
  onNext,
}: ContextualCardProps, t: Translator['t']) {
  const { prompt, draft, receipt, practising, practice } = occurrence;
  const writing = !receipt || (practising && !practice);
  const submit = (value: string | null) => {
    Keyboard.dismiss();
    onSubmit(value);
  };
  const next = (variant: 'primary' | 'secondary') => (
    <Button
      label={t('cards.nextCard')}
      variant={variant}
      onPress={() => {
        Keyboard.dismiss();
        onNext();
      }}
    />
  );
  const primary = writing ? (
    <Button
      label={practising ? t('cards.checkPracticeAnswer') : t('cards.checkAnswer')}
      disabled={!shown || !normalizeResponse(draft, prompt.normalization)}
      onPress={() => submit(draft)}
    />
  ) : (
    next('primary')
  );
  let secondary: ReactNode;
  if (!receipt) {
    secondary = (
      <Button
        label={t('cards.iMNotSureYet')}
        variant="secondary"
        disabled={!shown}
        onPress={() => submit(null)}
      />
    );
  } else if (writing) {
    secondary = next('secondary');
  } else if (!practising && receipt.outcome.classification !== 'accepted') {
    secondary = <Button label={t('cards.tryWithFeedback')} variant="secondary" onPress={onPractise} />;
  }
  return { primary, secondary };
}

export function ContextualCard({
  occurrence,
  shown,
  onDraft,
  snapshot,
}: Pick<ContextualCardProps, 'occurrence' | 'shown' | 'onDraft' | 'snapshot'>) {
  const { t, locale, languageName } = useLocale();
  const { prompt, draft, receipt, practising, practice } = occurrence;
  const writing = !receipt || (practising && !practice);
  const result = practice?.outcome ?? receipt?.outcome;
  const cue = contextualDisplayCue(prompt, snapshot);
  const unit = resolveLesson(prompt.languageId, prompt.exercise.lessonId);
  const presentation = authoredPresentation(unit, locale, 'en')?.exercise(prompt.exercise.id, cue?.locale);
  const instruction = cue && prompt.languageId === 'sv' ? presentation?.instruction : undefined;
  const feedback = result && authoredFeedbackFor(unit, prompt.exercise, {
    outcome: result, raw: practice?.raw ?? receipt?.raw ?? null,
  }, locale);
  return (
    <>
      <Type variant="title" accessibilityRole="header">
        {instruction ? emphasis(instruction) : cue ? t('cards.writeDictionaryForm') : emphasis(prompt.exercise.prompt)}
      </Type>
      {cue ? (
        <>
          <Type variant="caption">{languageName(cue.locale)}</Type>
          <Type accessibilityLanguage={cue.locale}>{cue.text}</Type>
        </>
      ) : (
        <>
          <Type variant="caption">{t('language.englishCue')}</Type>
          {prompt.exercise.stimulus && <Type accessibilityLanguage="en">{emphasis(prompt.exercise.stimulus)}</Type>}
        </>
      )}
      {result && (
        <Surface>
          <Type variant="label" accessibilityLiveRegion="polite">
            {practice ? t('cards.supportedPractice') : t('cards.objectiveFeedback')}
          </Type>
          <Type>{emphasis(feedback ?? result.feedback)}</Type>
          {result.classification !== 'accepted' && <Type>{emphasis(result.model)}</Type>}
          {receipt?.next ? (
            <Type variant="caption">{t('cards.nextProductionReview') + " "}{localDueTime(receipt.next.dueAt, locale)}
            </Type>
          ) : (
            <Type variant="caption">{t('cards.thisWordIsStillDueYourNext')}</Type>
          )}
        </Surface>
      )}
      {!!writing && (
        <AnswerField
          label={t('cards.yourAnswer')}
          value={draft}
          language={prompt.languageId}
          editable={shown}
          onChange={onDraft}
        />
      )}
    </>
  );
}
