import { Keyboard } from 'react-native';
import { normalizeResponse } from '../domain/course/interaction';
import { emphasis } from '../course/CourseManipulatives';
import type { ContextualOccurrence } from '../learning/contextual-review';
import { AnswerField } from '../ui/AnswerField';
import { Button, Surface, Type } from '../ui/primitives';
import { localDueTime } from './use-daily-learning';

export function ContextualCard({
  occurrence,
  shown,
  onDraft,
  onSubmit,
  onPractise,
  onNext,
}: {
  occurrence: ContextualOccurrence;
  shown: boolean;
  onDraft: (value: string) => void;
  onSubmit: (value: string | null) => void;
  onPractise: () => void;
  onNext: () => void;
}) {
  const { prompt, draft, receipt, practising, practice } = occurrence;
  const writing = !receipt || (practising && !practice);
  const result = practice?.outcome ?? receipt?.outcome;
  const submit = (value: string | null) => {
    Keyboard.dismiss();
    onSubmit(value);
  };
  return (
    <>
      <Type variant="title" accessibilityRole="header">{emphasis(prompt.exercise.prompt)}</Type>
      {prompt.exercise.stimulus && <Type>{emphasis(prompt.exercise.stimulus)}</Type>}
      {result && (
        <Surface>
          <Type variant="label" accessibilityLiveRegion="polite">
            {practice ? 'Supported practice' : 'Objective feedback'}
          </Type>
          <Type>{emphasis(result.feedback)}</Type>
          {result.classification !== 'accepted' && <Type>{emphasis(result.model)}</Type>}
          {receipt?.next ? (
            <Type variant="caption">Next production review · {localDueTime(receipt.next.dueAt)}</Type>
          ) : (
            <Type variant="caption">This word is still due. Your next batch will offer a flashcard for this direction.</Type>
          )}
        </Surface>
      )}
      {!!writing && (
        <>
          <AnswerField label="Your answer" value={draft} language={prompt.languageId} editable={shown} onChange={onDraft} />
          <Button label={practising ? 'Check practice answer' : 'Check answer'}
            disabled={!shown || !normalizeResponse(draft, prompt.normalization)} onPress={() => submit(draft)} />
          {!receipt && (
            <Button label="I’m not sure yet" variant="secondary" disabled={!shown} onPress={() => submit(null)} />
          )}
        </>
      )}
      {receipt && !practising && receipt.outcome.classification !== 'accepted' && (
        <Button label="Try with feedback" variant="secondary" onPress={onPractise} />
      )}
      {receipt && <Button label="Next card" variant={writing ? 'secondary' : 'primary'} onPress={() => {
        Keyboard.dismiss();
        onNext();
      }} />}
    </>
  );
}
