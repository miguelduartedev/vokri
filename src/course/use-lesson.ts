import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { LearningLanguage } from '../domain/languages';
import { finalFoundationsLesson, resolveLesson } from '../domain/course';
import { extensionExit } from '../domain/course/extension';
import { useLearning } from '../learning/provider';

export function useLesson(language: LearningLanguage, lessonId?: string) {
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  const unit = lessonId ? resolveLesson(language, lessonId) : store.course.recommended(language);
  const attempt = store.course.current(language, unit.lesson.id);
  const label =
    attempt?.status === 'completed'
      ? courseSummaryLabel()
      : attempt
        ? 'Resume lesson'
        : 'Start lesson';
  function courseSummaryLabel() {
    if (unit.lesson.id === extensionExit.lessonId && store.course.extensionComplete(language))
      return 'View A1 Extension summary';
    return unit.lesson.id === finalFoundationsLesson(language).lesson.id && store.course.foundationsComplete(language)
      ? 'View Foundations summary'
      : 'View lesson summary';
  }
  const open = (
    caller: 'home' | 'course',
    id = unit.lesson.id,
    replace = false,
    practice: boolean | string = false,
  ) => {
    if (practice || !store.course.current(language, id))
      store.course.begin(language, id, typeof practice === 'string' ? { stationId: practice } : { practice });
    const route = {
      pathname: '/learn/[language]/[lessonId]' as const,
      params: { language, lessonId: id, caller },
    };
    if (replace) router.replace(route);
    else router.push(route);
  };
  return { unit, attempt, label, open };
}
