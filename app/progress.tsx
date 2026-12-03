import { authoredProgress, unitTitle } from '@/i18n/authored-course';
import { stageName } from '@/i18n/education';
import { useLocale } from '@/i18n/context';
import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useLanguage } from '@/cards/discover-controls';
import { unitLessons } from '@/domain/course';
import { practicalProgress } from '@/domain/course/progress';
import { type LearningLanguage } from '@/domain/languages';
import { useLearning } from '@/learning/provider';
import { ActionRow } from '@/ui/CoursePage';
import { ReadingPage } from '@/ui/ReadingPage';
import { Type, Control } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

function EvidenceSection({
  heading,
  rows,
  initialCount,
  empty,
}: {
  initialCount: number;
  heading: string;
  rows: ReturnType<typeof practicalProgress>['recent'];
  empty: string;
}) {
  const { t } = useLocale();
  const { colors } = useTheme(),
    [count, setCount] = useState(initialCount);
  return (
    <View style={{ gap: 12, borderTopWidth: 1, paddingTop: 16, borderColor: colors.border }}>
      <Type variant="eyebrow">{heading.toUpperCase()}</Type>
      {rows.slice(0, count).map((r) => (
        <View key={r.key} style={{ gap: 4 }}>
          <Type variant="title">{r.title}</Type>
          <Type>{r.description}</Type>
          {r.dimensions.map((d) => (
            <Type key={d} variant="caption">
              {d}
            </Type>
          ))}
          <Type color={colors.secondary} variant="caption">
            {r.source}
            {r.form && r.form !== r.title ? ' · ' + r.form : ''} · {r.prompt}
          </Type>
        </View>
      ))}
      {!rows.length && <Type color={colors.secondary}>{empty}</Type>}
      {rows.length > count && (
        <Control onPress={() => setCount(count + 5)}>
          <Type variant="label">{t('common.showMore') + " "}{heading.toLowerCase()}</Type>
        </Control>
      )}
    </View>
  );
}
function Progress({ language }: { language: LearningLanguage }) {
  const { t, languageName, locale } = useLocale();
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  const unit = store.course.recommended(language),
    units = unitLessons(language, unit.unitId),
    done = store.course.completed(language),
    met = store.course.encounters(language),
    { recent, revisit } = practicalProgress(language, store.course.responses(language),
      (item, lesson, exercise, row) => authoredProgress(item, lesson, exercise, row, locale));
  return (
    <ReadingPage back={t('nav.course')} fallback="/course" onBack={() => router.dismissTo('/course')}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">
          {languageName(language).toUpperCase()} · {stageName(unit, t).toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">{t('common.yourProgress')}</Type>
        <Type>
          {unitTitle(unit, locale)} · {t('course.lessonsCompleted', { count: units.filter((u) => done.has(u.lesson.id)).length, total: units.length })}</Type>
      </View>
      <EvidenceSection
        heading={t('common.recentlyPractised')}
        initialCount={2}
        rows={recent}
        empty={
          met.length
            ? t('course.progressWordMet', { form: met[0].form })
            : t('common.yourFirstLessonResponsesWillAppearHere')
        }
      />
      <EvidenceSection
        heading={t('common.worthRevisiting')}
        initialCount={1}
        rows={revisit}
        empty={t('common.noPracticeToRevisitHereYet')}
      />
      <ActionRow
        title={t('common.learningTime')}
        detail={t('common.yourStudyHistoryAcrossBothLanguages')}
        onPress={() => router.push('/learning-time')}
      />
    </ReadingPage>
  );
}
export default function ProgressRoute() {
  const language = useLanguage();
  return language && <Progress key={language} language={language} />;
}
