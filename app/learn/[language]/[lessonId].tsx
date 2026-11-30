import { Redirect, useLocalSearchParams } from 'expo-router';
import { useLanguage } from '@/cards/discover-controls';
import { LessonRunner } from '@/course/LessonRunner';
import { courseLessons } from '@/domain/course';

export default function LearnRoute() {
  const language = useLanguage();
  const p = useLocalSearchParams<{ language: string; lessonId: string; caller?: string }>();
  if (
    !language ||
    p.language !== language ||
    !courseLessons(language).some(
      (u) => u.lesson.id === p.lessonId && u.lesson.availability === 'playable',
    )
  )
    return <Redirect href="/course" />;
  return (
    <LessonRunner
      key={p.lessonId}
      lessonId={p.lessonId}
      language={language}
      caller={p.caller === 'home' ? 'home' : 'course'}
    />
  );
}
