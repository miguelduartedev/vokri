import { fireEvent, render, screen } from '@testing-library/react-native';
import { courseLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { resolveGrammarFeedback } from '@/domain/course/grammar-feedback';
import { GrammarFeedback } from '@/ui/GrammarFeedback';
import { ThemeProvider } from '@/ui/theme';
import type { LearningLanguage } from '@/domain/languages';

function props(language: LearningLanguage, id: string, raw: string | null) {
  const unit = courseLessons(language).find((u) => u.lesson.exercises.some((e) => e.id === id))!;
  const exercise = unit.lesson.exercises.find((e) => e.id === id)!;
  const outcome = evaluate(unit.lesson, exercise, unit.source.contentRevision, id, raw, false);
  return { content: resolveGrammarFeedback(language, unit.lesson, exercise, { raw, outcome })!, language,
    submitted: raw === null ? undefined : exercise.kind === 'multiple_choice' ? exercise.choices.find((c) => c.id === raw)?.text : raw,
    model: outcome.model, heading: 'Feedback', existingFeedback: outcome.feedback };
}
it('shows actual Finnish and Swedish submitted forms and their deterministic corrections', async () => {
  const first = await render(<GrammarFeedback {...props('fi', 'ex.food-and-quantities.a-little-a-lot-two.two-apples-choice', 'c')} />);
  expect(screen.getByLabelText('kaksi omenat')).toBeOnTheScreen();
  expect(screen.getAllByLabelText('kaksi omenaa').length).toBeGreaterThan(0);
  expect(screen.getByText('Partitive after numbers')).toBeOnTheScreen();
  await first.unmount();
  const actual = 'klockan sju hon börjar';
  await render(<GrammarFeedback {...props('sv', 'ex.daily-timetable.file-her-start', actual)} />);
  expect(screen.getByLabelText(actual)).toBeOnTheScreen();
  expect(screen.getByLabelText('Klockan sju börjar hon')).toBeOnTheScreen();
  expect(screen.getByText('3 · Finite verb')).toBeOnTheScreen();
  expect(screen.getByText('2 · Finite verb')).toBeOnTheScreen();
});
it('keeps reinforcement optional, supports dark mode and delegates reference navigation', async () => {
  const onReference = jest.fn();
  await render(<ThemeProvider preference="dark" fonts={false}>
    <GrammarFeedback {...props('sv', 'ex.leisure-plans.describe-the-ett-word', 'roligt')} onReference={onReference} />
  </ThemeProvider>);
  const disclosure = screen.getByLabelText('Why this works');
  expect(disclosure.props.accessibilityState.expanded).toBe(false);
  expect(screen.queryByLabelText('ett roligt spel')).toBeNull();
  await fireEvent.press(disclosure);
  expect(screen.getByLabelText('Why this works').props.accessibilityState.expanded).toBe(true);
  expect(screen.getByLabelText('ett roligt spel')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Learn more: Adjective agreement'));
  expect(onReference).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText('Why this works'));
  expect(screen.queryByLabelText('ett roligt spel')).toBeNull();
});
it('shows three ordered worked steps without inventing a submitted answer', async () => {
  await render(<GrammarFeedback {...props('fi', 'ex.where-are-you.location-review.final-in-shop', null)} />);
  expect(screen.getByText("Let's work through it")).toBeOnTheScreen();
  expect(screen.queryByText('Your answer')).toBeNull();
  expect(screen.getByText('1. Express “I am”')).toBeOnTheScreen();
  expect(screen.getByText('2. Choose the location form')).toBeOnTheScreen();
  expect(screen.getByText('3. Put the forms together')).toBeOnTheScreen();
  expect(screen.getByLabelText('kaupassa')).toBeOnTheScreen();
  expect(screen.getByText('Olen kaupassa.')).toBeOnTheScreen();
});
