import { fireEvent, render, screen } from '@testing-library/react-native';
import { getVocabularyItem } from '@/domain/vocabulary/registry';
import { Flashcard } from '@/ui/flashcard';

it('keeps Finnish reference forms on the revealed side and puts additional material behind a disclosure', async () => {
  const content = getVocabularyItem({ languageId: 'fi', wordId: 'vocab.haluta' })!;
  const item = { source: 'curated', content } as const;
  const props = { item, direction: 'recognition' as const, reveal: jest.fn() };
  const view = await render(<Flashcard {...props} revealed={false} />);
  expect(screen.queryByText('Present (minä) · haluan')).toBeNull();
  expect(screen.queryByRole('button', { name: 'More forms and usage' })).toBeNull();

  await view.rerender(<Flashcard {...props} revealed />);
  expect(screen.getByText('Present (minä) · haluan')).toBeOnTheScreen();
  expect(screen.getByText('Past (minä) · halusin')).toBeOnTheScreen();
  expect(screen.queryByText('Present negative · en halua')).toBeNull();
  expect(screen.queryByText(/haluan → haluun/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'More forms and usage' }));

  expect(screen.getByText('Present negative · en halua')).toBeOnTheScreen();
  expect(screen.getByText('Past participle · halunnut')).toBeOnTheScreen();
  expect(screen.getByText('SPOKEN FINNISH')).toBeOnTheScreen();
  expect(screen.getByText(/haluan → haluun/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Hide forms and usage' }));
  expect(screen.queryByText(/haluan → haluun/)).toBeNull();
});
