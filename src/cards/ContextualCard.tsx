import type { ReactNode } from 'react';
import { Keyboard } from 'react-native';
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
};

export function contextualControls({
  occurrence,
  shown,
  onSubmit,
  onPractise,
  onNext,
}: ContextualCardProps) {
  const { prompt, draft, receipt, practising, practice } = occurrence;
  const writing = !receipt || (practising && !practice);
  const submit = (value: string | null) => {
    Keyboard.dismiss();
    onSubmit(value);
  };
  const next = (variant: 'primary' | 'secondary') => (
    <Button
      label="Next card"
      variant={variant}
      onPress={() => {
        Keyboard.dismiss();
        onNext();
      }}
    />
  );
  const primary = writing ? (
    <Button
      label={practising ? 'Check practice answer' : 'Check answer'}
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
        label="I’m not sure yet"
        variant="secondary"
        disabled={!shown}
        onPress={() => submit(null)}
      />
    );
  } else if (writing) {
    secondary = next('secondary');
  } else if (!practising && receipt.outcome.classification !== 'accepted') {
    secondary = <Button label="Try with feedback" variant="secondary" onPress={onPractise} />;
  }
  return { primary, secondary };
}

export function ContextualCard({
  occurrence,
  shown,
  onDraft,
}: Pick<ContextualCardProps, 'occurrence' | 'shown' | 'onDraft'>) {
  const { prompt, draft, receipt, practising, practice } = occurrence;
  const writing = !receipt || (practising && !practice);
  const result = practice?.outcome ?? receipt?.outcome;
  return (
    <>
      <Type variant="title" accessibilityRole="header">
        {emphasis(prompt.exercise.prompt)}
      </Type>
      {prompt.exercise.stimulus && <Type>{emphasis(prompt.exercise.stimulus)}</Type>}
      {result && (
        <Surface>
          <Type variant="label" accessibilityLiveRegion="polite">
            {practice ? 'Supported practice' : 'Objective feedback'}
          </Type>
          <Type>{emphasis(result.feedback)}</Type>
          {result.classification !== 'accepted' && <Type>{emphasis(result.model)}</Type>}
          {receipt?.next ? (
            <Type variant="caption">
              Next production review · {localDueTime(receipt.next.dueAt)}
            </Type>
          ) : (
            <Type variant="caption">
              This word is still due. Your next batch will offer a flashcard for this direction.
            </Type>
          )}
        </Surface>
      )}
      {!!writing && (
        <AnswerField
          label="Your answer"
          value={draft}
          language={prompt.languageId}
          editable={shown}
          onChange={onDraft}
        />
      )}
    </>
  );
}
