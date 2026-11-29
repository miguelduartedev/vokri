import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { LearningLanguage } from '../domain/languages';
import { resolveLesson } from '../domain/course';
import { useLearning } from '../learning/provider';

export function useLesson(language: LearningLanguage, lessonId?: string) {
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  const unit = lessonId ? resolveLesson(language, lessonId) : store.course.recommended(language);
  const attempt = store.course.current(language, unit.lesson.id);
  const label =
    attempt?.status === 'completed'
      ? 'View lesson summary'
      : attempt
        ? 'Resume lesson'
        : 'Start lesson';
  const open = (
    caller: 'home' | 'course',
    id = unit.lesson.id,
    replace = false,
    practice = false,
  ) => {
    if (practice || !store.course.current(language, id))
      store.course.begin(language, id, { practice });
    const route = {
      pathname: '/learn/[language]/[lessonId]' as const,
      params: { language, lessonId: id, caller },
    };
    if (replace) router.replace(route);
    else router.push(route);
  };
  return { unit, attempt, label, open };
}
