import { memo, useState } from 'react';
import { View } from 'react-native';
import { languages } from '../domain/languages';
import type { VocabularyItem } from '../domain/vocabulary/schema';
import { Control, Icon, Surface, Type } from './primitives';
import { useTheme } from './theme';

export const VocabularyRow = memo(function VocabularyRow({
  item,
  onOpen,
  inStudy = false,
}: {
  item: VocabularyItem;
  onOpen: (item: VocabularyItem) => void;
  inStudy?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Control
      accessibilityLabel={
        item.displayForm +
        ', ' +
        item.english +
        ', ' +
        item.partOfSpeech +
        (inStudy ? ', In study' : '')
      }
      onPress={() => onOpen(item)}
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 13,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Type variant="section">{item.displayForm}</Type>
        <Type variant="caption" color={colors.secondary}>
          {item.english} · {item.partOfSpeech}
          {inStudy && ' · In study'}
        </Type>
      </View>
      <Icon name="right" tint={colors.secondary} />
    </Control>
  );
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Type variant="eyebrow" color={colors.secondary}>
        {title}
      </Type>
      {children}
    </View>
  );
}

type FinnishItem = Extract<VocabularyItem, { languageId: 'fi' }>;
type FormRow = [label: string, value: string];

function definedForms(rows: [label: string, value: string | undefined][]): FormRow[] {
  return rows.filter((row): row is FormRow => row[1] !== undefined);
}

function finnishForms(item: FinnishItem): FormRow[] {
  const forms = item.morphology;
  if (!forms) return [];
  switch (forms.kind) {
    case 'nominal':
      return definedForms([
        ['Genitive', forms.genitive],
        ['Partitive', forms.partitive],
        ['Plural', forms.plural],
        ['Plural genitive', forms.pluralGenitive],
        ['Plural partitive', forms.pluralPartitive],
        ['In', forms.inessive],
        ['Into', forms.illative],
        ['Out of', forms.elative],
        ['At / on', forms.adessive],
        ['To / onto', forms.allative],
        ['From', forms.ablative],
        ['Comparative', forms.comparative],
        ['Superlative', forms.superlative],
        ['Consonant gradation', forms.gradation],
      ]);
    case 'verb':
      return definedForms([
        ['Present (minä)', forms.present1],
        ['Present (third person)', forms.present3],
        ['Past (minä)', forms.past1],
        ['Past (third person)', forms.past3],
        ['Present negative', forms.negative],
        ['Past participle', forms.pastParticiple],
        ['Verb type', forms.verbType?.toString()],
        ['Consonant gradation', forms.gradation],
      ]);
    case 'pronoun':
      return definedForms([
        ['Genitive', forms.genitive],
        ['Partitive', forms.partitive],
        ['Total object', forms.object],
        ['At / on', forms.adessive],
        ['To', forms.allative],
      ]);
    case 'negativeVerb':
      return [
        ['minä', forms.present1],
        ['sinä', forms.present2],
        ['hän', forms.present3],
        ['me', forms.present4],
        ['te', forms.present5],
        ['he', forms.present6],
      ];
  }
}

export function FinnishCatalogueForms({ item }: { item: FinnishItem }) {
  const [expanded, setExpanded] = useState(false);
  const { colors } = useTheme();
  const forms = finnishForms(item);
  const hasMore = forms.length > 3 || !!item.notes || !!item.spokenForms;
  if (!forms.length && !hasMore) return null;
  return (
    <View style={{ gap: 6 }}>
      {forms.slice(0, 3).map(([label, form]) => (
        <Type key={label} variant="caption">
          {label} · {form}
        </Type>
      ))}
      {hasMore && (
        <Control
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={{ alignSelf: 'flex-start' }}
        >
          <Type variant="label" color={colors.action}>
            {expanded ? 'Hide forms and usage' : 'More forms and usage'}
          </Type>
        </Control>
      )}
      {expanded && (
        <View style={{ gap: 6 }}>
          {forms.slice(3).map(([label, form]) => (
            <Type key={label} variant="caption">
              {label} · {form}
            </Type>
          ))}
          {item.spokenForms && (
            <Section title="SPOKEN FINNISH">
              <Type variant="caption">{item.spokenForms}</Type>
            </Section>
          )}
          {item.notes && (
            <Section title="USAGE NOTE">
              <Type variant="caption">{item.notes}</Type>
            </Section>
          )}
        </View>
      )}
    </View>
  );
}

export function suppliedForms(item: VocabularyItem) {
  const swedish = item.languageId === 'sv' ? item : undefined;
  return [
    ['Gender', swedish?.noun?.gender],
    ['Definite singular', swedish?.noun?.definiteSingular],
    ['Indefinite plural', swedish?.noun?.indefinitePlural],
    ['Definite plural', swedish?.noun?.definitePlural],
    ['Present', swedish?.verb?.present],
    ['Preterite', swedish?.verb?.past],
    ['Supine', swedish?.verb?.supine],
    ['Neuter', swedish?.adjective?.neuter],
    ['Plural', swedish?.adjective?.plural],
  ].filter(([, value]) => value);
}

export function VocabularyDetail({ item }: { item: VocabularyItem }) {
  const { colors } = useTheme();
  const forms = item.languageId === 'fi' ? finnishForms(item) : suppliedForms(item);
  return (
    <Surface style={{ padding: 20, gap: 18 }}>
      <Type variant="eyebrow" color={colors.secondary}>
        {languages[item.languageId].name.toUpperCase()} / {item.partOfSpeech.toUpperCase()}
      </Type>
      <Type accessibilityRole="header" variant="display" style={{ fontSize: 42, lineHeight: 47 }}>
        {item.displayForm}
      </Type>
      <Type variant="section">{item.english}</Type>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      {forms.length > 0 && (
        <Section title="FORMS">
          {forms.map(([label, value]) => (
            <Type key={label}>
              {label} · {value}
            </Type>
          ))}
        </Section>
      )}
      {item.example && (
        <Section title="IN CONTEXT">
          <Type>{item.example.learning}</Type>
          <Type color={colors.secondary}>{item.example.english}</Type>
        </Section>
      )}
      {item.spokenForms && (
        <Section title={item.languageId === 'fi' ? 'SPOKEN FINNISH' : 'SPOKEN FORMS'}>
          <Type>{item.spokenForms}</Type>
        </Section>
      )}
      {item.notes && (
        <Section title="USAGE NOTE">
          <Type>{item.notes}</Type>
        </Section>
      )}
      <Type variant="caption" color={colors.secondary}>
        {item.lemma !== item.displayForm ? 'Dictionary lemma · ' + item.lemma + '\n' : ''}
        {item.topic} · {item.tier}
      </Type>
    </Surface>
  );
}
