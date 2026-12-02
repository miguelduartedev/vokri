import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { Keyboard, View } from 'react-native';
import { useLanguage } from '../cards/discover-controls';
import { languages, type LearningLanguage } from '../domain/languages';
import {
  categories,
  isCategory,
  referenceIndex,
  searchReferences,
  type Reference,
  type Category,
} from '../domain/course/references';
import { getVocabularyItem } from '../domain/vocabulary/registry';
import { useLearning } from '../learning/provider';
import { useStudyActivity } from '../learning/time/runtime';
import { categoryRoute, referenceRoute } from '../navigation/destinations';
import { ActionRow, ShellPage } from '../ui/CoursePage';
import { SearchField } from '../ui/SearchField';
import { ReadingPage } from '../ui/ReadingPage';
import { Control, Icon, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import { FinnishCatalogueForms, suppliedForms } from '../ui/vocabulary';

function useIndex(language: LearningLanguage) {
  const store = useLearning(),
    revision = useSyncExternalStore(store.subscribe, store.getRevision);
  // The course tables can change whenever the learner returns from another destination.
  return useMemo(
    () =>
      referenceIndex(language, store.course.encounters(language), store.course.readSteps(language)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- SQLite rows change on commit.
    [store, language, revision],
  );
}
export function Library() {
  const language = useLanguage();
  return language && <Listing key={language} language={language} />;
}
export function LibraryCategory() {
  const { category, language } = useLocalSearchParams(),
    active = useLanguage();
  if (active !== language || !active || !isCategory(category)) return <Redirect href="/library" />;
  return <Listing key={active + category} language={active} category={category} />;
}
function Listing({ language, category }: { language: LearningLanguage; category?: Category }) {
  const [query, change] = useState('');
  const refs = useIndex(language),
    { colors } = useTheme(),
    results = searchReferences(refs, query, category);
  const open = (r: Reference) => {
    Keyboard.dismiss();
    router.push(referenceRoute(language, r.category, r.id, category ? 'category' : 'search'));
  };
  return (
    <ShellPage
      language={language}
      header={
        category && (
          <Control
            accessibilityLabel="Back to Library"
            onPress={() => router.navigate('/library')}
            style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center' }}
          >
            <Icon name="back" />
            <Type variant="label">Library</Type>
          </Control>
        )
      }
    >
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">{languages[language].name.toUpperCase()} · REFERENCE</Type>
        <Type variant="display" accessibilityRole="header">
          {category ? categories[category] + '.' : 'Library.'}
        </Type>
      </View>
      <SearchField
        query={query}
        change={change}
        label={category ? 'Search ' + categories[category].toLowerCase() : 'Search the Library'}
      />
      {!category && !query.trim() ? (
        <View>
          {(Object.keys(categories) as Category[]).map((c) => (
            <ActionRow
              key={c}
              title={categories[c]}
              detail={refs.filter((r) => r.category === c).length + ' available'}
              onPress={() => router.push(categoryRoute(language, c))}
            />
          ))}
        </View>
      ) : results.length ? (
        [true, false].map((met) => {
          const group = results.filter((r) => r.met === met);
          return (
            group.length > 0 && (
              <View key={String(met)}>
                <Type variant="eyebrow" color={colors.secondary}>
                  {met ? 'MET IN YOUR COURSE' : 'LATER IN YOUR COURSE'}
                </Type>
                {group.map((r) => (
                  <View key={r.id}>
                    <ActionRow
                      title={r.title}
                      detail={r.meaning || r.sources[0].title}
                      onPress={() => open(r)}
                    />
                    {category === 'vocabulary' && (
                      <Type variant="caption" color={colors.secondary}>
                        Met in your lesson
                      </Type>
                    )}
                  </View>
                ))}
              </View>
            )
          );
        })
      ) : (
        <Type color={colors.secondary}>
          {query.trim()
            ? 'No matching references. Try another word or clear your search.'
            : category === 'vocabulary'
              ? 'Words appear here as you meet them in a lesson.'
              : 'There are no authored entries in this category yet.'}
        </Type>
      )}
    </ShellPage>
  );
}
function RichText({ value }: { value: string }) {
  return (
    <Type>
      {value.split(/(\*\*.*?\*\*)/g).map((part, i) =>
        part.startsWith('**') ? (
          <Type key={i} variant="label">
            {part.slice(2, -2)}
          </Type>
        ) : (
          part
        ),
      )}
    </Type>
  );
}
export function ReferenceDetail() {
  const active = useLanguage(),
    p = useLocalSearchParams();
  if (!active || active !== p.language || !isCategory(p.category))
    return <Redirect href="/library" />;
  return (
    <ScopedDetail
      language={active}
      category={p.category}
      id={p.id}
      fromSearch={p.from === 'search'}
    />
  );
}
function ScopedDetail({
  fromSearch,
  language,
  category,
  id,
}: {
  language: LearningLanguage;
  category: Category;
  id: unknown;
  fromSearch: boolean;
}) {
  const ref = useIndex(language).find((r) => r.category === category && r.id === id);
  const interact = useStudyActivity(
    language,
    ref ? 'library' : undefined,
    ref && language + '/' + category + '/' + ref.id,
  );
  const { colors } = useTheme(),
    listing = categoryRoute(language, category);
  if (!ref) return <Redirect href={listing} />;
  const item = ref.wordId && getVocabularyItem({ languageId: language, wordId: ref.wordId });
  const catalogueForms = item && item.languageId === 'sv' ? suppliedForms(item) : [];
  return (
    <ReadingPage
      back={fromSearch ? 'Library' : categories[category]}
      fallback={fromSearch ? '/library' : listing}
      onRead={interact}
    >
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">
          {languages[language].name.toUpperCase()} · {categories[category].toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {ref.title}
        </Type>
        {!!ref.meaning && <Type color={colors.secondary}>{ref.meaning}</Type>}
        {ref.role === 'recognition' && <Type variant="caption">Introduced for recognition</Type>}
      </View>
      {ref.blocks.map((b, i) => (
        <View
          key={i}
          style={
            b.kind === 'example'
              ? { borderLeftWidth: 3, borderColor: colors.action, paddingLeft: 12, gap: 4 }
              : { gap: 4 }
          }
        >
          {b.context && <Type variant="caption">{b.context}</Type>}
          <RichText value={b.text} />
          {b.translation && <Type color={colors.secondary}>{b.translation}</Type>}
        </View>
      ))}
      <Type variant="caption" color={colors.secondary}>
        {ref.met ? 'Met in your course' : 'Later in your course'} ·{' '}
        {ref.sources
          .map(
            (s, i) =>
              (i === 0 || s.unit !== ref.sources[i - 1].unit ? s.unit + ' · ' : '') + s.title,
          )
          .join(' / ')}
      </Type>
      {item && item.languageId === 'fi' && (item.morphology || item.notes || item.spokenForms) && (
        <View style={{ gap: 4 }}>
          <Type variant="eyebrow" color={colors.secondary}>
            CATALOGUE FORMS AND USAGE
          </Type>
          <FinnishCatalogueForms key={item.wordId} item={item} />
        </View>
      )}
      {catalogueForms.length > 0 && (
        <View style={{ gap: 4 }}>
          <Type variant="eyebrow" color={colors.secondary}>
            CATALOGUE FORMS
          </Type>
          {catalogueForms.map(([label, form]) => (
            <Type key={label} variant="caption">
              {label} · {form}
            </Type>
          ))}
        </View>
      )}
      {item && (
        <ActionRow
          title={'View ' + item.displayForm + ' in Cards'}
          detail={item.english}
          onPress={() =>
            router.push({
              pathname: '/cards/discover/word/[wordId]',
              params: { language, wordId: item.wordId },
            })
          }
        />
      )}
    </ReadingPage>
  );
}
