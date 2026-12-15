import { useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import type { EducationalBlock } from '@/domain/course/grammar-enrichment';
import type { LearningLanguage } from '@/domain/languages';
import { useLocale } from '@/i18n/context';
import type { AppLocale } from '@/i18n/locale';
import { translator } from '@/i18n/messages';
import { Type } from './primitives';
import { useTheme } from './theme';

type Segment = { text: string; emphasis?: 'ending' | 'stem' | 'cue' };
type Presentation = {
  language: LearningLanguage;
  locale: AppLocale;
  counterpart: AppLocale;
  t: ReturnType<typeof translator>['t'];
};
type Block<K extends EducationalBlock['kind']> = Extract<EducationalBlock, { kind: K }>;

const supportStyle = { fontSize: 13, lineHeight: 19 };
const wordStyle = { fontSize: 22, lineHeight: 28, letterSpacing: -0.5 };

// Measure the actual available container, not the device screen. Before layout,
// use a safe stacked presentation; enlarged text also makes the layout stack.
function useAvailableWidth() {
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  return { width: width / Math.max(1, fontScale || 1), setWidth };
}

function SegmentedForm({ form, segments, language, compact = false }: {
  form: string; segments: readonly Segment[]; language: LearningLanguage; compact?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Type variant="section" style={compact ? undefined : wordStyle} accessibilityLanguage={language} accessibilityLabel={form}>
      {segments.map((segment, i) => (
        <Text key={i} style={segment.emphasis === 'ending' ? {
          backgroundColor: colors.grammarHighlight, color: colors.onGrammarHighlight,
        } : segment.emphasis ? {
          backgroundColor: colors.learningHighlight, color: colors.onLearningHighlight,
        } : undefined}>{segment.text}</Text>
      ))}
    </Type>
  );
}

function EmphasisNotes({ segments, p, includeStem = true }: {
  segments: readonly Segment[]; p: Presentation; includeStem?: boolean;
}) {
  const { colors } = useTheme();
  if (!segments.some((s) => s.emphasis && (includeStem || s.emphasis !== 'stem'))) return null;
  return (
    <View style={{ gap: 2 }}>
      {(['cue', 'stem', 'ending'] as const).map((role) => {
        if (role === 'stem' && !includeStem) return null;
        const forms = segments.filter((s) => s.emphasis === role).map((s) => s.text);
        return forms.length ? (
          <Type key={role} variant="caption" color={colors.secondary} accessibilityLanguage={p.locale}>
            {p.t(role === 'ending' ? 'grammar.ending' : role === 'stem' ? 'grammar.stem' : 'grammar.cue', { form: forms.join(' · ') })}
          </Type>
        ) : null;
      })}
    </View>
  );
}

function WordTransformation({ block, p }: { block: Block<'word_transformation'>; p: Presentation }) {
  const { colors } = useTheme();
  const { width, setWidth } = useAvailableWidth();
  const inline = width >= 280 && Math.max(block.original.length, block.result.length) * 13 <= (width - 48) / 2;
  return (
    <View testID="grammar-transformation" style={{ gap: 4 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View testID="grammar-transformation-forms" style={{ flexDirection: inline ? 'row' : 'column', alignItems: inline ? 'flex-start' : 'stretch', gap: inline ? 12 : 4 }}>
        <View style={{ flex: inline ? 1 : undefined, minWidth: 0 }}>
          <Type variant="caption" color={colors.secondary} accessibilityLanguage={p.locale}>{p.t('grammar.original')}</Type>
          <SegmentedForm form={block.original} segments={block.originalSegments ?? [{ text: block.original }]} language={p.language} />
          <Type style={supportStyle} color={colors.secondary} accessibilityLanguage={p.counterpart}>{block.originalMeaning[p.counterpart]}</Type>
        </View>
        <Type variant="section" color={colors.secondary} accessible={false} importantForAccessibility="no">{inline ? '→' : '↓'}</Type>
        <View style={{ flex: inline ? 1 : undefined, minWidth: 0 }}>
          <Type variant="caption" color={colors.secondary} accessibilityLanguage={p.locale}>{p.t('grammar.result')}</Type>
          <SegmentedForm form={block.result} segments={block.segments} language={p.language} />
          <Type style={supportStyle} color={colors.secondary} accessibilityLanguage={p.counterpart}>{block.resultMeaning[p.counterpart]}</Type>
        </View>
      </View>
      {block.stemChange && (
        <Type variant="caption" color={colors.secondary} accessibilityLanguage={p.locale}>
          {p.t('grammar.stemChange', { change: block.stemChange[p.locale] })}
        </Type>
      )}
      <EmphasisNotes segments={block.segments} p={p} includeStem={!block.stemChange} />
    </View>
  );
}

function SentenceExample({ text, translation, p }: { text: string; translation: string; p: Presentation }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Type variant="title" accessibilityLanguage={p.language}>{text}</Type>
      <Type style={supportStyle} color={colors.secondary} accessibilityLanguage={p.counterpart}>{translation}</Type>
    </View>
  );
}

function SentenceComparison({ block, p }: { block: Block<'sentence_comparison'>; p: Presentation }) {
  const { colors } = useTheme();
  const { width, setWidth } = useAvailableWidth();
  return (
    <View testID="grammar-sentence-comparison" style={{ gap: 12 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {block.sentences.map((sentence, index) => {
        // Position labels remain explicit even when the sequence wraps/ stacks.
        const column = width / sentence.constituents.length;
        const inline = column >= 76 && sentence.constituents.length <= 4 &&
          sentence.constituents.every(part => part.text.split(' ').every(token => token.length * 11 <= column));
        return (
          <View key={index} style={{ gap: 4 }}>
            <View testID="grammar-constituents" style={{ flexDirection: inline ? 'row' : 'column', gap: 4 }}>
              {sentence.constituents.map((part, i) => {
                const emphasized = part.emphasized === true;
                const cue = emphasized && part.role === 'negation';
                const role = p.t(`grammar.role.${part.role}`);
                return (
                  <View key={i} style={{ flex: inline ? 1 : undefined, minWidth: 0, gap: 2 }}>
                    <Type variant="caption" color={colors.secondary} accessibilityLanguage={p.locale}
                      style={{ textAlign: inline ? 'center' : 'left' }}>
                      {p.t('grammar.position', { position: i + 1, role })}
                    </Type>
                    <View style={{ borderRadius: 4, paddingHorizontal: 2,
                      backgroundColor: cue ? colors.learningHighlight : emphasized ? colors.grammarHighlight : undefined }}>
                      <Type variant="title" accessibilityLanguage={p.language}
                        color={cue ? colors.onLearningHighlight : emphasized ? colors.onGrammarHighlight : colors.ink}
                        style={{ textAlign: inline ? 'center' : 'left' }}>{part.text}</Type>
                    </View>
                  </View>
                );
              })}
            </View>
            <Type style={supportStyle} color={colors.secondary} accessibilityLanguage={p.counterpart}>{sentence.translation[p.counterpart]}</Type>
          </View>
        );
      })}
    </View>
  );
}

function FormComparison({ block, p }: { block: Block<'form_comparison'>; p: Presentation }) {
  const { colors } = useTheme();
  const { width, setWidth } = useAvailableWidth();
  const inline = block.layout !== 'stacked' && width / block.forms.length >= 106 && block.forms.every((f) => f.form.length <= 10);
  return (
    <View testID="grammar-form-comparison" style={{ flexDirection: inline ? 'row' : 'column', gap: inline ? 4 : 12 }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {block.forms.map((form, i) => (
        <View key={i} style={{ flex: inline ? 1 : undefined, minWidth: 0, gap: 4 }}>
          <Type variant="caption" color={colors.secondary} accessibilityLanguage={p.locale}>{form.label[p.locale]}</Type>
          <SegmentedForm form={form.form} segments={form.segments} language={p.language} compact={inline} />
          <Type style={supportStyle} color={colors.secondary} accessibilityLanguage={p.counterpart}>{form.translation[p.counterpart]}</Type>
          {form.note && <Type variant="caption" color={colors.secondary} accessibilityLanguage={p.locale}>{form.note[p.locale]}</Type>}
          <EmphasisNotes segments={form.segments} p={p} />
        </View>
      ))}
    </View>
  );
}

function renderBlock(block: EducationalBlock, p: Presentation) {
  switch (block.kind) {
    case 'text': return <Type accessibilityLanguage={p.locale}>{block.text[p.locale]}</Type>;
    case 'model': return <Type variant="title" accessibilityLanguage={p.language}>{block.text}</Type>;
    case 'example': return <SentenceExample text={block.text} translation={block.translation[p.counterpart]} p={p} />;
    case 'word_transformation': return <WordTransformation block={block} p={p} />;
    case 'sentence_comparison': return <SentenceComparison block={block} p={p} />;
    case 'form_comparison': return <FormComparison block={block} p={p} />;
    default: {
      const exhaustive: never = block;
      throw new Error('Unsupported educational block: ' + JSON.stringify(exhaustive));
    }
  }
}

/** Shared rendering boundary for validated, bundled educational content. */
export function EducationalBlocks({ blocks, language, locale, counterpart }: {
  blocks: readonly EducationalBlock[];
  language: LearningLanguage;
  locale?: AppLocale;
  counterpart?: AppLocale;
}) {
  const preferences = useLocale();
  const interfaceLocale = locale ?? preferences.locale;
  const translation = counterpart ?? preferences.counterpart;
  const p: Presentation = {
    language, locale: interfaceLocale, counterpart: translation === language ? 'en' : translation,
    t: translator(interfaceLocale).t,
  };
  return <View style={{ gap: 12 }}>{blocks.map((block, i) => <View key={i}>{renderBlock(block, p)}</View>)}</View>;
}
