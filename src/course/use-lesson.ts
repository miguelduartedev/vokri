import { useLocale } from '../i18n/context';
import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { LearningLanguage } from '../domain/languages';
import { finalFoundationsLesson, resolveLesson } from '../domain/course';
import { confidenceExit } from '../domain/course/confidence';
import { extensionStages } from '../domain/course/extension';
import { useLearning } from '../learning/provider';

export function useLesson(language: LearningLanguage, lessonId?: string) {
  const { t, counterpart } = useLocale();
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  const unit = lessonId ? resolveLesson(language, lessonId) : store.course.recommended(language);
  const attempt = store.course.current(language, unit.lesson.id);
  const label =
    attempt?.status === 'completed'
      ? courseSummaryLabel()
      : attempt
        ? t('course.resumeLesson')
        : t('course.startLesson');
  function courseSummaryLabel() {
    if (unit.lesson.id === confidenceExit.lessonId && store.course.confidenceComplete(language))
      return t('course.viewConfidenceSummary');
    if (unit.lesson.id === extensionStages[language].assessment?.exit.lessonId && store.course.extensionComplete(language))
      return t('course.viewExtensionSummary');
    return unit.lesson.id === finalFoundationsLesson(language).lesson.id && store.course.foundationsComplete(language)
      ? t('course.viewFoundationsSummary')
      : t('course.viewLessonSummary');
  }
  const open = (
    caller: 'home' | 'course',
    id = unit.lesson.id,
    replace = false,
    practice: boolean | string = false,
  ) => {
    if (practice || !store.course.current(language, id))
      store.course.begin(language, id, typeof practice === 'string' ? { stationId: practice, counterpart } : { practice, counterpart });
    const route = {
      pathname: '/learn/[language]/[lessonId]' as const,
      params: { language, lessonId: id, caller },
    };
    if (replace) router.replace(route);
    else router.push(route);
  };
  return { unit, attempt, label, open };
}
