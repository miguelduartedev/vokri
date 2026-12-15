import { authoredReference } from '@/i18n/authored-course';
import { counterpartLanguage, getCounterpart } from '@/domain/vocabulary/localisation';
import { vocabularyPresentation } from '@/i18n/education';
import { EducationalBlocks } from '../ui/grammar';
import { useLocale } from '@/i18n/context';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { Keyboard, View } from 'react-native';
import { useLanguage } from '../cards/discover-controls';
import { type LearningLanguage } from '../domain/languages';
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

const categoryKeys = { vocabulary: 'library.categoryVocabulary', grammar: 'library.categoryGrammar', expressions: 'library.categoryExpressions', spoken: 'library.categorySpoken' } as const satisfies Record<Category, string>;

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
  const { t, languageName, locale, counterpart } = useLocale();
  const [query, change] = useState('');
  const refs = useIndex(language);
  const { colors } = useTheme();
  const results = useMemo(() => searchReferences(refs, query, category, (ref) => [
    authoredReference(ref, locale, counterpart).meaning,
    ref.wordId ? getCounterpart(language, ref.wordId, counterpartLanguage[language])?.[0] ?? '' : '',
  ]).map((ref) => authoredReference(ref, locale, counterpart)), [refs, query, category, language, locale, counterpart]);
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
            accessibilityLabel={t('course.backToLibrary')}
            onPress={() => router.navigate('/library')}
            style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center' }}
          >
            <Icon name="back" />
            <Type variant="label">{t('nav.library')}</Type>
          </Control>
        )
      }
    >
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">{languageName(language).toUpperCase()}{" " + t('course.reference')}</Type>
        <Type variant="display" accessibilityRole="header">
          {category ? t(categoryKeys[category]) + '.' : t('nav.library') + '.'}
        </Type>
      </View>
      <SearchField
        query={query}
        change={change}
        label={category ? t('library.searchCategory', { category: t(categoryKeys[category]).toLocaleLowerCase(locale) }) : t('course.searchTheLibrary')}
      />
      {!category && !query.trim() ? (
        <View>
          {(Object.keys(categories) as Category[]).map((c) => (
            <ActionRow
              key={c}
              title={t(categoryKeys[c])}
              detail={t('library.availableCount', { count: refs.filter((r) => r.category === c).length })}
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
                  {met ? t('course.metInYourCourse') : t('course.laterInYourCourse')}
                </Type>
                {group.map((r) => (
                  <View key={r.id}>
                    <ActionRow
                      title={r.title}
                      detail={r.meaning || r.sources[0].title}
                      onPress={() => open(r)}
                    />
                    {category === 'vocabulary' && (
                      <Type variant="caption" color={colors.secondary}>{t('course.metInYourLesson')}</Type>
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
            ? t('course.noMatchingReferencesTryAnotherWordOr')
            : category === 'vocabulary'
              ? t('course.wordsAppearHereAsYouMeetThem')
              : t('course.thereAreNoAuthoredEntriesInThis')}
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
      lessonOrigin={p.from === 'lesson' && typeof p.lessonId === 'string' && typeof p.attemptId === 'string'
        ? { lessonId: p.lessonId, attemptId: p.attemptId, caller: p.caller === 'home' ? 'home' : 'course' } : undefined}
    />
  );
}
function ScopedDetail({
  fromSearch,
  lessonOrigin,
  language,
  category,
  id,
}: {
  language: LearningLanguage;
  category: Category;
  id: unknown;
  fromSearch: boolean;
  lessonOrigin?: { lessonId: string; attemptId: string; caller: 'home' | 'course' };
}) {
  const { t, languageName, locale, counterpart } = useLocale();
  const { course } = useLearning();
  const attempt = lessonOrigin && course.current(language, lessonOrigin.lessonId);
  const fromLesson = !!lessonOrigin && attempt?.id === lessonOrigin.attemptId && attempt.status === 'active';
  const canonical = useIndex(language).find((r) => r.category === category && r.id === id);
  const ref = canonical && authoredReference(canonical, locale, counterpart);
  const interact = useStudyActivity(
    language,
    ref ? 'library' : undefined,
    ref && language + '/' + category + '/' + ref.id,
  );
  const { colors } = useTheme(),
    listing = categoryRoute(language, category);
  const fallback = fromLesson && lessonOrigin ? { pathname: '/learn/[language]/[lessonId]' as const,
    params: { language, lessonId: lessonOrigin.lessonId, caller: lessonOrigin.caller } } : fromSearch ? '/library' as const : listing;
  if (!ref) return <Redirect href={fallback} />;
  const item = ref.wordId ? getVocabularyItem({ languageId: language, wordId: ref.wordId }) : undefined;
  const local = item ? vocabularyPresentation(item, counterpart, locale) : undefined;
  const catalogueMeaning = local && local.meaningLocale !== 'en' ? local.meaning : undefined;
  const catalogueForms = item && item.languageId === 'sv' ? suppliedForms(item, t) : [];
  return (
    <ReadingPage
      back={fromLesson ? t('grammar.lesson') : fromSearch ? t('nav.library') : t(categoryKeys[category])}
      fallback={fallback}
      onRead={interact}
    >
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">
          {languageName(language).toUpperCase()} · {t(categoryKeys[category]).toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {fromLesson && ref.grammar ? ref.grammar.title[locale] : ref.title}
        </Type>
        {fromLesson && ref.grammar ? <Type color={colors.secondary}>{ref.grammar.terminology[locale]}</Type>
          : !!ref.meaning && <Type color={colors.secondary}>{ref.meaning}</Type>}
        {item && counterpart !== 'en' && ref.meaning === canonical?.meaning && <Type variant="caption">{t('language.fallback')}</Type>}
        {catalogueMeaning && <Type>{t('library.catalogueMeaning', { meaning: catalogueMeaning })}</Type>}
        {item && counterpart !== 'en' && !catalogueMeaning && <Type variant="caption">{t('language.fallback')}</Type>}
        {ref.role === 'recognition' && <Type variant="caption">{t('course.introducedForRecognition')}</Type>}
      </View>
      {fromLesson && ref.grammar ? <EducationalBlocks blocks={ref.grammar.referenceBlocks} language={language} /> : ref.blocks.map((b, i) => (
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
        {ref.met ? t('course.metInYourCourse2') : t('course.laterInYourCourse2')} ·{' '}
        {ref.sources
          .map(
            (s, i) =>
              (i === 0 || s.unit !== ref.sources[i - 1].unit ? s.unit + ' · ' : '') + s.title,
          )
          .join(' / ')}
      </Type>
      {item && item.languageId === 'fi' && (item.morphology || item.notes || item.spokenForms) && (
        <View style={{ gap: 4 }}>
          <Type variant="eyebrow" color={colors.secondary}>{t('course.catalogueFormsAndUsage')}</Type>
          <FinnishCatalogueForms key={item.wordId} item={item} />
        </View>
      )}
      {catalogueForms.length > 0 && (
        <View style={{ gap: 4 }}>
          <Type variant="eyebrow" color={colors.secondary}>{t('course.catalogueForms')}</Type>
          {catalogueForms.map(([label, form]) => (
            <Type key={label} variant="caption">
              {label} · {form}
            </Type>
          ))}
        </View>
      )}
      {local?.notes && item?.languageId === 'sv' && (
        <View style={{ gap: 4 }}>
          <Type variant="eyebrow" color={colors.secondary}>{t('vocabulary.usageNote')}</Type>
          <Type variant="caption">{local.notes}</Type>
        </View>
      )}
      {item && (
        <ActionRow
          title={(t('course.view') + " ") + item.displayForm + (" " + t('course.inCards'))}
          detail={local?.meaning ?? item.english}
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
