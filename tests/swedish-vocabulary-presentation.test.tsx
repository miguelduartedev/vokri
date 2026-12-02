import { render, screen } from '@testing-library/react-native';
import { getVocabularyItem } from '@/domain/vocabulary/registry';
import { Flashcard } from '@/ui/flashcard';

it('shows Swedish forms and a usage note only after revealing a curated card', async () => {
  const content = getVocabularyItem({ languageId: 'sv', wordId: 'sv-gifta-00135fe4' })!;
  const item = { source: 'curated', content } as const;
  const reveal = jest.fn();
  const view = await render(<Flashcard item={item} direction="recognition" revealed={false} reveal={reveal} />);
  expect(screen.queryByText(/Change sig with the subject/)).toBeNull();
  expect(screen.queryByText(/Present · gifter sig/)).toBeNull();
  await view.rerender(<Flashcard item={item} direction="recognition" revealed reveal={reveal} />);
  expect(screen.getByText(/Change sig with the subject/)).toBeOnTheScreen();
  expect(screen.getByText(/Present · gifter sig/)).toBeOnTheScreen();
});
