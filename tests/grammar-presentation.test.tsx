import { Dimensions } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { educationalBlockSchema, grammarEnrichment } from '@/domain/course/grammar-enrichment';
import { EducationalBlocks } from '@/ui/grammar';
import { palettes, ThemeProvider } from '@/ui/theme';

const copy = (en: string, fi: string, sv: string) => ({ en, fi, sv });
const inessive = grammarEnrichment('fi', 'grammar.inessive-ssa-ssa')!;
const v2 = grammarEnrichment('sv', 'grammar.time-first-main-clause')!;
const gradation = educationalBlockSchema.parse({
  kind: 'word_transformation', original: 'kauppa', result: 'kaupassa',
  originalSegments: [{ text: 'kau' }, { text: 'pp', emphasis: 'stem' }, { text: 'a' }],
  segments: [{ text: 'kau' }, { text: 'p', emphasis: 'stem' }, { text: 'a' }, { text: 'ssa', emphasis: 'ending' }],
  originalMeaning: copy('shop', 'kauppa', 'butik'),
  resultMeaning: copy('in the shop', 'kaupassa', 'i butiken'),
  stemChange: copy('pp → p', 'pp → p', 'pp → p'),
});
const agreement = educationalBlockSchema.parse({
  kind: 'form_comparison',
  forms: [
    { label: copy('En-word', 'En-sana', 'En-ord'), form: 'en stor bil',
      segments: [{ text: 'en', emphasis: 'cue' }, { text: ' stor bil' }],
      translation: copy('a big car', 'iso auto', 'en stor bil') },
    { label: copy('Ett-word', 'Ett-sana', 'Ett-ord'), form: 'ett stort hus',
      segments: [{ text: 'ett', emphasis: 'cue' }, { text: ' stor' }, { text: 't', emphasis: 'ending' }, { text: ' hus' }],
      translation: copy('a big house', 'iso talo', 'ett stort hus') },
    { label: copy('Plural', 'Monikko', 'Plural'), form: 'stora bilar',
      segments: [{ text: 'stor' }, { text: 'a', emphasis: 'ending' }, { text: ' bilar' }],
      translation: copy('big cars', 'isoja autoja', 'stora bilar') },
  ],
});
const location = educationalBlockSchema.parse({
  kind: 'form_comparison', forms: [
    { label: copy('Where?', 'Missä?', 'Var?'), form: 'talossa', segments: [{ text: 'talo' }, { text: 'ssa', emphasis: 'ending' }], translation: copy('in the house', 'talossa', 'i huset') },
    { label: copy('From where?', 'Mistä?', 'Varifrån?'), form: 'talosta', segments: [{ text: 'talo' }, { text: 'sta', emphasis: 'ending' }], translation: copy('out of the house', 'talosta', 'ut ur huset') },
    { label: copy('To where?', 'Mihin?', 'Vart?'), form: 'taloon', segments: [{ text: 'talo' }, { text: 'on', emphasis: 'ending' }], translation: copy('into the house', 'taloon', 'in i huset') },
  ],
});

it('renders all original authored Finnish block kinds with complete words and counterpart translations', async () => {
  await render(<EducationalBlocks blocks={inessive.referenceBlocks} language="fi" locale="en" counterpart="sv" />);
  expect(screen.getByLabelText('talossa')).toBeOnTheScreen();
  expect(screen.getByLabelText('kylässä')).toBeOnTheScreen();
  expect(screen.getAllByText('Ending: ssa')).toHaveLength(2);
  expect(screen.getByText('Ending: ssä')).toBeOnTheScreen();
  expect(screen.getAllByText('i huset').length).toBeGreaterThan(0);
  expect(screen.getByText('Jag är i huset.')).toBeOnTheScreen();
  expect(screen.getByText(/Vowel harmony determines/)).toBeOnTheScreen();
});

it('renders stem alternation, explicit labels and intact original and result words', async () => {
  await render(<EducationalBlocks blocks={[gradation]} language="fi" locale="fi" counterpart="fi" />);
  expect(screen.getByLabelText('kauppa')).toBeOnTheScreen();
  expect(screen.getByLabelText('kaupassa')).toBeOnTheScreen();
  expect(screen.getByText('Vartalonmuutos: pp → p')).toBeOnTheScreen();
  expect(screen.getByText('Pääte: ssa')).toBeOnTheScreen();
  expect(screen.getByText('in the shop')).toBeOnTheScreen();
  expect(educationalBlockSchema.safeParse({ ...gradation, originalSegments: [{ text: 'bad' }] }).success).toBe(false);
});

it('preserves ordered multiword constituents and localized role labels', async () => {
  await render(<EducationalBlocks blocks={v2.referenceBlocks} language="sv" locale="fi" counterpart="fi" />);
  expect(screen.getByText('Klockan åtta')).toBeOnTheScreen();
  expect(screen.getAllByText('2 · Finiittiverbi')).toHaveLength(2);
  expect(screen.getByText('1 · Aika')).toBeOnTheScreen();
  expect(screen.getByText('Kello kahdeksan aloitan.')).toBeOnTheScreen();
});

it('supports variable form counts and preserves spaces and highlighting in complete noun phrases', async () => {
  await render(<EducationalBlocks blocks={[agreement]} language="sv" locale="sv" counterpart="en" />);
  expect(screen.getByLabelText('en stor bil')).toBeOnTheScreen();
  expect(screen.getByLabelText('ett stort hus')).toBeOnTheScreen();
  expect(screen.getByLabelText('stora bilar')).toBeOnTheScreen();
  expect(screen.getByText('Ett-ord')).toBeOnTheScreen();
  expect(screen.getByText('Ändelse: t')).toBeOnTheScreen();
  expect(screen.getByText('Grammatisk ledtråd: ett')).toBeOnTheScreen();
  if (agreement.kind !== 'form_comparison') throw Error('Expected form comparison');
  expect(educationalBlockSchema.safeParse({ ...agreement, forms: [agreement.forms[0], { ...agreement.forms[1], form: 'bad' }] }).success).toBe(false);
});

it('uses actual container width and falls back to stacking on narrow layouts', async () => {
  await render(<EducationalBlocks blocks={[gradation, location]} language="fi" />);
  const fontScale = Math.max(1, Dimensions.get('window').fontScale || 1);
  for (const width of [272, 327, 342, 382, 272 * fontScale, 342 * fontScale]) {
    await fireEvent(screen.getByTestId('grammar-transformation'), 'layout', { nativeEvent: { layout: { width, height: 100, x: 0, y: 0 } } });
    expect(screen.getByTestId('grammar-transformation-forms')).toHaveStyle({ flexDirection: width / fontScale >= 280 ? 'row' : 'column' });
    expect(screen.getByLabelText('kaupassa')).toBeOnTheScreen();
  }
  expect(screen.getByLabelText('taloon')).toBeOnTheScreen();
});

function contrast(a: string, b: string) {
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/../g)!.map((n) => parseInt(n, 16) / 255)
      .map((n) => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const pair = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (pair[0] + 0.05) / (pair[1] + 0.05);
}
it.each(['light', 'dark'] as const)('uses readable %s grammar tokens', async (mode) => {
  const colors = palettes[mode];
  expect(contrast(colors.grammarHighlight, colors.onGrammarHighlight)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.learningHighlight, colors.onLearningHighlight)).toBeGreaterThanOrEqual(4.5);
  await render(<ThemeProvider preference={mode} fonts={false}><EducationalBlocks blocks={[gradation]} language="fi" /></ThemeProvider>);
  expect(screen.getByLabelText('kaupassa')).toBeOnTheScreen();
  expect(screen.getByText('Ending: ssa')).toBeOnTheScreen();
});
