import { fireEvent, render, screen } from '@testing-library/react-native';
import { Construction } from '@/course/CourseManipulatives';
import { resolveLesson } from '@/domain/course';
import { enterStep } from '@/domain/course/interaction';

it('moves and removes the selected occurrence when two tiles have the same text', async () => {
  const { lesson } = resolveLesson('fi', 'lesson.hello.i-am-you-are');
  const authored = lesson.exercises.find((exercise) => exercise.id === 'ex.hello.i-am-you-are.build-you-are');
  if (authored?.kind !== 'token_build') throw Error('Expected an authored construction.');
  const step = lesson.steps.find((item) => item.kind === 'exercise' && item.exerciseId === authored.id)!;
  const checkpoint = enterStep(lesson, step.id, 0, [], []);
  const [first, middle, last] = authored.tokens;
  const exercise = { ...authored, tokens: [first, middle, { ...last, text: first.text }] };
  checkpoint.order = [first.id, middle.id, last.id];
  checkpoint.tokens = [first.id, middle.id, last.id];
  const act = jest.fn();
  await render(<Construction ex={exercise} cp={checkpoint} act={act} onDragChange={jest.fn()} />);

  const repeated = screen.getAllByRole('button', { name: 'Remove ' + first.text });
  expect(repeated.map((tile) => tile.props.accessibilityValue.text)).toEqual(['1 of 3', '3 of 3']);
  await fireEvent(repeated[1], 'accessibilityAction', { nativeEvent: { actionName: 'earlier' } });
  expect(act).toHaveBeenLastCalledWith({ type: 'tokens', tokens: [first.id, last.id, middle.id] });
  await fireEvent.press(repeated[1]);
  expect(act).toHaveBeenLastCalledWith({ type: 'tokens', tokens: [first.id, middle.id] });
});
