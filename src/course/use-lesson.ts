import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { LearningLanguage } from '../domain/languages';
import { openingUnit } from '../domain/course';
import { useLearning } from '../learning/provider';

export function useLesson(language: LearningLanguage) {
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  const unit = openingUnit(language),
    attempt = store.course.current(language);
  const label =
    attempt?.status === 'completed'
      ? 'View lesson summary'
      : attempt
        ? 'Resume lesson'
        : 'Start lesson';
  const open = (caller: 'home' | 'course') => {
    // An external URL can restore an existing attempt. Only this learner action starts one.
    if (!attempt) store.course.start(language);
    router.push({
      pathname: '/learn/[language]/[lessonId]',
      params: { language, lessonId: unit.lesson.id, caller },
    });
  };
  return { unit, attempt, label, open };
}
