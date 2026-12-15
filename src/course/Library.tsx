import { authoredReference } from '@/i18n/authored-course';
import { counterpartLanguage, getCounterpart } from '@/domain/vocabulary/localisation';
import { vocabularyPresentation } from '@/i18n/education';
import { EducationalBlocks } from '../ui/grammar';
import { useLocale } from '@/i18n/context';
import { Redirect, router, useCanGoBack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
import { GrammarPracticeEntry } from './GrammarReview';
import { categoryRoute, grammarBrowseRoute, grammarPracticeRoute, referenceRoute, type GrammarOrigin, type GrammarReviewOrigin } from '../navigation/destinations';
import { grammarCategory, grammarComparison, grammarComparisonsFor, grammarGroups, type GrammarCategory, type GrammarFilter } from '../domain/course/grammar-library';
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
  if (!active || !isCategory(category)) return <Redirect href="/library" />;
  if (active !== language) return <Redirect href={category === 'grammar' ? categoryRoute(active, 'grammar') : '/library'} />;
  if (category === 'grammar') return <GrammarCatalogue key={active} language={active} />;
  return <Listing key={active + category} language={active} category={category} />;
}
function useGrammarLabels(language: LearningLanguage) {
  const { t } = useLocale();
  return {
    categoryLabel: (category: GrammarCategory) => t(language === 'sv' && category === 'nouns_cases'
      ? 'grammar.category.agreement' : `grammar.category.${category}`),
    statusLabel: (met: boolean) => t(met ? 'grammar.status.introduced' : 'grammar.status.unintroduced'),
  };
}

function GrammarCatalogue({ language }: { language: LearningLanguage }) {
  const { t, languageName, locale, counterpart } = useLocale();
  const { categoryLabel, statusLabel } = useGrammarLabels(language);
  const { colors } = useTheme();
  const refs = useIndex(language);
  const [query, change] = useState('');
  const [filter, setFilter] = useState<GrammarFilter>('all');
  const catalogue = useMemo(() => refs.filter((r) => r.category === 'grammar'), [refs]);
  const localized = useMemo(() => new Map(catalogue.map((r) =>
    [r.id, authoredReference(r, locale, counterpart)])), [catalogue, locale, counterpart]);
  const groups = useMemo(() => grammarGroups(catalogue, query.replace(/\s+/g, ' '), filter, (r) => {
    const local = localized.get(r.id);
    return local ? [local.title, local.meaning] : [];
  }).map((g) => ({ ...g, refs: g.refs.map((r) => localized.get(r.id) ?? r) })), [catalogue, localized, query, filter]);
  const count = groups.reduce((sum, group) => sum + group.refs.length, 0);
  const filters = ['all', 'introduced', 'unintroduced'] as const;
  const opening = useRef(false);
  useFocusEffect(useCallback(() => { opening.current = false; }, []));
  return (
    <ShellPage language={language}>
      <Control accessibilityLabel={t('course.backToLibrary')} onPress={() => router.navigate('/library')}
        style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="back" tint={colors.secondary} />
        <Type variant="label">{t('nav.library')}</Type>
      </Control>
      <View style={{ gap: 8 }}>
        <Type variant="display" accessibilityRole="header">{t('library.categoryGrammar')}</Type>
        <Type>{t('grammar.catalogueIntro', { language: languageName(language) })}</Type>
      </View>
      <View style={{ gap: 12 }}>
        <SearchField query={query} change={change}
          label={t('library.searchCategory', { category: t('library.categoryGrammar').toLocaleLowerCase(locale) })} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 3, gap: 3, borderWidth: 1,
          borderColor: colors.border, borderRadius: 13, backgroundColor: colors.surface }}>
          {filters.map((value) => (
            <Control key={value} accessibilityLabel={t(`grammar.filter.${value}`)}
              accessibilityState={{ selected: filter === value }} onPress={() => setFilter(value)}
              style={{ flexGrow: 1, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10,
                backgroundColor: filter === value ? colors.selected : undefined }}>
              <Type variant="caption" color={filter === value ? colors.onSelected : colors.secondary}
                style={{ textAlign: 'center' }}>{t(`grammar.filter.${value}`)}</Type>
            </Control>
          ))}
        </View>
        <Type variant="caption" color={colors.secondary}>{t('library.availableCount', { count })}</Type>
      </View>
      {groups.map((group) => (
        <View key={group.category}>
          <Type variant="section" accessibilityRole="header">{categoryLabel(group.category)}</Type>
          {group.refs.map((ref) => {
            const title = ref.grammar?.title[locale] ?? ref.title;
            const detail = ref.grammar ? ref.grammar.terminology[locale] +
              (ref.grammar.forms.length ? ' · ' + ref.grammar.forms.join(' / ') : '') : ref.meaning || ref.sources[0]?.title;
            return (
              <Control key={ref.id} accessibilityLabel={[title, detail, statusLabel(ref.met)].filter(Boolean).join(', ')}
                onPress={() => {
                  if (opening.current) return;
                  opening.current = true;
                  Keyboard.dismiss();
                  router.push(referenceRoute(language, 'grammar', ref.id));
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12,
                  borderBottomWidth: 1, borderColor: colors.border }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Type variant="section">{title}</Type>
                  {!!detail && <Type variant="caption" color={colors.secondary}>{detail}</Type>}
                  <Type variant="caption" color={colors.secondary}>{statusLabel(ref.met)}</Type>
                </View>
                <Icon name="right" tint={colors.secondary} />
              </Control>
            );
          })}
        </View>
      ))}
      {!count && <View style={{ gap: 8 }}>
        <Type color={colors.secondary}>{!catalogue.length ? t('course.thereAreNoAuthoredEntriesInThis')
          : query.trim() ? filter === 'all' ? t('course.noMatchingReferencesTryAnotherWordOr') : t('grammar.noFiltered')
          : filter === 'introduced' ? t('grammar.noIntroduced') : t('grammar.noUnintroduced')}</Type>
        {!!catalogue.length && <Control onPress={() => { change(''); setFilter('all'); }}>
          <Type variant="label">{t('grammar.resetFilter')}</Type>
        </Control>}
      </View>}
    </ShellPage>
  );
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
      comparisonId={p.category === 'grammar' && p.kind === 'comparison' ? p.id : undefined}
      trail={typeof p.trail === 'string' ? p.trail.split(',').filter(Boolean).slice(0, 12) : []}
      reviewOrigin={p.from === 'grammar-review' && typeof p.reviewSessionId === 'string' && typeof p.reviewPosition === 'string' &&
        /^\d+$/.test(p.reviewSessionId) && /^\d+$/.test(p.reviewPosition) ? { sessionId: Number(p.reviewSessionId), position: Number(p.reviewPosition) } : undefined}
      lessonOrigin={p.from === 'lesson' && typeof p.lessonId === 'string' && typeof p.attemptId === 'string'
        ? { lessonId: p.lessonId, attemptId: p.attemptId, caller: p.caller === 'home' ? 'home' : 'course' } : undefined}
    />
  );
}
function ScopedDetail({
  fromSearch,
  comparisonId,
  trail,
  lessonOrigin,
  reviewOrigin,
  language,
  category,
  id,
}: {
  language: LearningLanguage;
  category: Category;
  id: unknown;
  fromSearch: boolean;
  lessonOrigin?: GrammarOrigin;
  reviewOrigin?: GrammarReviewOrigin;
  comparisonId?: unknown;
  trail: string[];
}) {
  const { t, languageName, locale, counterpart } = useLocale();
  const { course, grammarReview } = useLearning();
  const review = reviewOrigin && grammarReview.current(language);
  const fromReview = !!reviewOrigin && review?.id === reviewOrigin.sessionId && review.cursor === reviewOrigin.position;
  const attempt = lessonOrigin && course.current(language, lessonOrigin.lessonId);
  const fromLesson = !!lessonOrigin && attempt?.id === lessonOrigin.attemptId && attempt.status === 'active';
  const allRefs = useIndex(language);
  const comparison = typeof comparisonId === 'string' ? grammarComparison(language, comparisonId) : undefined;
  const canonical = comparisonId === undefined ? allRefs.find((r) => r.category === category && r.id === id) : undefined;
  const ref = canonical && authoredReference(canonical, locale, counterpart);
  const { categoryLabel, statusLabel } = useGrammarLabels(language);
  const opening = useRef(false);
  useFocusEffect(useCallback(() => { opening.current = false; }, []));
  const canGoBack = useCanGoBack();
  const currentKey = comparison ? 'comparison:' + comparison.id : 'concept:' + ref?.id;
  // Do not push another copy of a reference already on this browsing path.
  function openRelated(kind: 'concept' | 'comparison', relatedId: string) {
    if (opening.current) return;
    const targetKey = kind + ':' + relatedId;
    if (targetKey === currentKey) return;
    const ancestor = trail.indexOf(targetKey);
    if (ancestor >= 0) {
      // Only a direct parent link is actionable; older ancestors remain reachable via Back.
      if (ancestor === trail.length - 1 && router.canGoBack()) {
        opening.current = true;
        router.back();
      }
      return;
    }
    if (trail.length >= 12) return;
    opening.current = true;
    router.push(grammarBrowseRoute(language, relatedId, kind, fromLesson ? lessonOrigin : undefined, fromSearch, [...trail, currentKey], fromReview ? reviewOrigin : undefined));
  }
  const canOpen = (kind: 'concept' | 'comparison', relatedId: string) => {
    const key = kind + ':' + relatedId;
    const ancestor = trail.indexOf(key);
    return key !== currentKey && (ancestor === trail.length - 1 && ancestor >= 0 ? canGoBack : ancestor < 0 && trail.length < 12);
  };
  const links = (ids: string[]) => ids.flatMap((relatedId) => {
    const r = allRefs.find((r) => r.category === 'grammar' && r.id === relatedId);
    if (!r || !canOpen('concept', relatedId)) return [];
    return [authoredReference(r, locale, counterpart)];
  });
  const interact = useStudyActivity(
    language,
    ref || comparison ? 'library' : undefined,
    comparison ? language + '/grammar/comparison/' + comparison.id : ref && language + '/' + category + '/' + ref.id,
  );
  const { colors } = useTheme(),
    listing = categoryRoute(language, category);
  const fallback = fromReview && reviewOrigin ? grammarPracticeRoute(language, reviewOrigin.sessionId) : fromLesson && lessonOrigin ? { pathname: '/learn/[language]/[lessonId]' as const,
    params: { language, lessonId: lessonOrigin.lessonId, caller: lessonOrigin.caller } } : fromSearch ? '/library' as const : listing;
  const back = trail.length ? t('library.categoryGrammar') : fromReview ? t('grammar.practiceTitle') : fromLesson ? t('grammar.lesson') : fromSearch ? t('nav.library') : t(categoryKeys[category]);
  if (comparison) {
    const related = links(comparison.conceptIds);
    return (
      <ReadingPage back={back} fallback={fallback} onRead={interact}>
        <View style={{ gap: 6 }}>
          <Type variant="eyebrow" color={colors.secondary}>{categoryLabel(comparison.category)}</Type>
          <Type variant="display" accessibilityRole="header">{comparison.title[locale]}</Type>
          <Type variant="section">{comparison.terminology[locale]}</Type>
          <Type>{comparison.description[locale]}</Type>
        </View>
        <EducationalBlocks blocks={comparison.blocks} language={language} />
        {!!related.length && <View>
          <Type variant="section" accessibilityRole="header">{t('grammar.relatedConcepts')}</Type>
          {related.map((r) => <ActionRow key={r.id} title={r.grammar?.title[locale] ?? r.title}
            detail={r.grammar?.terminology[locale] ?? r.meaning} onPress={() => openRelated('concept', r.id)} />)}
        </View>}
        {!lessonOrigin && !reviewOrigin && <GrammarPracticeEntry language={language} scope={{ kind: 'comparison', id: comparison.id }} />}
      </ReadingPage>
    );
  }
  if (!ref) return <Redirect href={fallback} />;
  const related = category === 'grammar' ? links(ref.grammar?.relatedConceptIds ?? []) : [];
  const comparisons = category === 'grammar' ? grammarComparisonsFor(language, ref.id).filter((c) => canOpen('comparison', c.id)) : [];
  const item = ref.wordId ? getVocabularyItem({ languageId: language, wordId: ref.wordId }) : undefined;
  const local = item ? vocabularyPresentation(item, counterpart, locale) : undefined;
  const catalogueMeaning = local && local.meaningLocale !== 'en' ? local.meaning : undefined;
  const catalogueForms = item && item.languageId === 'sv' ? suppliedForms(item, t) : [];
  return (
    <ReadingPage
      back={back}
      fallback={fallback}
      onRead={interact}
    >
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">
          {category === 'grammar' ? categoryLabel(grammarCategory(ref)).toUpperCase() : languageName(language).toUpperCase() + ' · ' + t(categoryKeys[category]).toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          {ref.grammar ? ref.grammar.title[locale] : ref.title}
        </Type>
        {ref.grammar ? <Type variant="section">{ref.grammar.terminology[locale]}{ref.grammar.forms.length ? ' · ' + ref.grammar.forms.join(' / ') : ''}</Type>
          : !!ref.meaning && <Type color={colors.secondary}>{ref.meaning}</Type>}
        {category === 'grammar' && <Type variant="caption" color={colors.secondary}>{statusLabel(ref.met)}</Type>}
        {item && counterpart !== 'en' && ref.meaning === canonical?.meaning && <Type variant="caption">{t('language.fallback')}</Type>}
        {catalogueMeaning && <Type>{t('library.catalogueMeaning', { meaning: catalogueMeaning })}</Type>}
        {item && counterpart !== 'en' && !catalogueMeaning && <Type variant="caption">{t('language.fallback')}</Type>}
        {ref.role === 'recognition' && <Type variant="caption">{t('course.introducedForRecognition')}</Type>}
      </View>
      {ref.grammar ? <EducationalBlocks blocks={ref.grammar.referenceBlocks} language={language} /> : ref.blocks.map((b, i) => (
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
      {!!ref.grammar?.commonMistakes?.length && <View style={{ gap: 12 }}>
        <Type variant="section" accessibilityRole="header">{t('grammar.commonMistakes')}</Type>
        {ref.grammar.commonMistakes.map((mistake) => <View key={mistake.incorrect}
          style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
          <Type variant="caption" color={colors.secondary}>{t('grammar.incorrectExample')}</Type>
          <Type variant="title" accessibilityLanguage={language} color={colors.onCorrectionSurface}
            style={{ backgroundColor: colors.correctionSurface, alignSelf: 'flex-start' }}>{mistake.incorrect}</Type>
          <Type variant="caption" color={colors.secondary}>{t('grammar.correctForm')}</Type>
          <Type variant="title" accessibilityLanguage={language}>{mistake.correct}</Type>
          <Type>{mistake.explanation[locale]}</Type>
        </View>)}
      </View>}
      {!!(related.length || comparisons.length) && <View>
        <Type variant="section" accessibilityRole="header">{t('grammar.relatedConcepts')}</Type>
        {related.map((r) => <ActionRow key={r.id} title={r.grammar?.title[locale] ?? r.title}
          detail={r.grammar?.terminology[locale] ?? r.meaning} onPress={() => openRelated('concept', r.id)} />)}
        {comparisons.map((c) => <ActionRow key={c.id} title={t('grammar.compare', { title: c.title[locale] })}
          onPress={() => openRelated('comparison', c.id)} />)}
      </View>}
      {category === 'grammar' ? !!ref.sources[0] && <View style={{ gap: 4 }}>
        <Type variant="section" accessibilityRole="header">{t('grammar.coveredIn')}</Type>
        <Type>{ref.sources[0].unit} · {ref.sources[0].title}</Type>
      </View> : <Type variant="caption" color={colors.secondary}>
        {ref.met ? t('course.metInYourCourse2') : t('course.laterInYourCourse2')} ·{' '}
        {ref.sources
          .map(
            (s, i) =>
              (i === 0 || s.unit !== ref.sources[i - 1].unit ? s.unit + ' · ' : '') + s.title,
          )
          .join(' / ')}
      </Type>}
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
      {category === 'grammar' && !lessonOrigin && !reviewOrigin && <GrammarPracticeEntry language={language} scope={{ kind: 'concept', id: ref.id }} />}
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
