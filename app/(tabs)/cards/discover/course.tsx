import { counterpartLanguage, getCounterpart, vocabularyPresentation } from '@/domain/vocabulary/localisation';
import { authoredReference, unitTitle } from '@/i18n/authored-course';
import { useLocale } from '@/i18n/context';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { DiscoverPage, useLanguage, useOpenWord } from '@/cards/discover-controls';
import { useLearningAction } from '@/cards/study-controls';
import { SearchField } from '@/ui/SearchField';
import { unitLessons } from '@/domain/course';
import { reachedWords, normalizeSearch } from '@/domain/course/references';
import type { LearningLanguage } from '@/domain/languages';
import { useLearning, useInventory } from '@/learning/provider';
import { cardsRoutes } from '@/navigation/destinations';
import { ActionRow } from '@/ui/CoursePage';
import { Button, Control, Type } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

export default function CourseWords() {
  const active = useLanguage(),
    { language, unit, from } = useLocalSearchParams();
  if (
    !active ||
    language !== active ||
    typeof unit !== 'string' ||
    !unitLessons(active, unit).length
  )
    return <Redirect href={cardsRoutes.discover} />;
  return (
    <Words key={active + unit} language={active} unitId={unit} fromCourse={from === 'course'} />
  );
}
function Words({
  language,
  unitId,
  fromCourse,
}: {
  language: LearningLanguage;
  unitId: string;
  fromCourse: boolean;
}) {
  const { t, locale, counterpart } = useLocale();
  const store = useLearning(),
    { enrolled } = useInventory(language),
    { run, error } = useLearningAction(),
    open = useOpenWord();
  const { colors } = useTheme(),
    [query, change] = useState('');
  const rows = reachedWords(language, unitId, store.course.encounters(language)),
    unit = unitLessons(language, unitId)[0];
  const filtered = rows.filter(({ item, forms }) =>
    [item.displayForm, item.english, getCounterpart(language, item.wordId, counterpartLanguage[language])?.[0] ?? '', ...forms.flatMap((r) => [r.title, r.meaning, authoredReference(r, locale, counterpart).meaning])].some((t) =>
      normalizeSearch(t).includes(normalizeSearch(query)),
    ),
  );
  return (
    <DiscoverPage>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 24, gap: 16 }}
      >
        <Control
          style={{ alignSelf: 'flex-start' }}
          onPress={() =>
            fromCourse
              ? router.navigate('/course')
              : router.canGoBack()
                ? router.back()
                : router.replace(cardsRoutes.discover)
          }
        >
          <Type variant="label">{fromCourse ? t('course.backToCourse') : t('course.backToDiscover')}</Type>
        </Control>
        <Type variant="eyebrow">{t('course.courseVocabulary') + " "}{unitTitle(unit, locale).toUpperCase()}</Type>
        <Type variant="page" accessibilityRole="header">{t('course.wordsFromYourCourse')}</Type>
        <Type>
          {rows.length} {rows.length === 1 ? 'word' : 'words'}{" " + t('course.reachedIn') + " "}{unitTitle(unit, locale)}
          {/[.!?]$/.test(unitTitle(unit, locale)) ? '' : '.'}
        </Type>
        <SearchField query={query} change={change} label={t('course.searchCourseWords')} />
        {filtered.map(({ item, forms }) => (
          <View key={item.wordId} style={{ gap: 8, paddingBottom: 12 }}>
            <ActionRow
              title={forms.length === 1 ? forms[0].title : item.displayForm}
              detail={t('library.catalogueMeaning', { meaning: vocabularyPresentation(item, counterpart, locale).meaning })}
              onPress={() => open(item)}
            />
            {forms.map((ref) => (
              <Type key={ref.id} color={colors.secondary}>
                {ref.title} · {authoredReference(ref, locale, counterpart).meaning}
                {counterpart !== 'en' && authoredReference(ref, locale, counterpart).meaning === ref.meaning && (' · ' + t('language.fallback'))}
                {ref.role === 'recognition' ? ' · recognition' : ''}
              </Type>
            ))}
            {enrolled.has(item.wordId) ? (
              <Type variant="label">{t('course.inYourStudyWords')}</Type>
            ) : (
              <Button
                variant="secondary"
                label={t('course.addToCards')}
                accessibilityLabel={
                  (t('course.add') + " ") + (forms.length === 1 ? forms[0].title : item.displayForm) + (" " + t('course.toCards'))
                }
                onPress={() =>
                  run(() => {
                    store.enrol(language, [item.wordId]);
                  })
                }
              />
            )}
          </View>
        ))}
        {!filtered.length && (
          <Type>
            {rows.length
              ? t('course.noMatchingCourseWords')
              : t('course.wordsWillAppearHereAfterALesson')}
          </Type>
        )}
        {!!error && <Type accessibilityRole="alert">{error}</Type>}
      </ScrollView>
    </DiscoverPage>
  );
}
