import { Redirect, useLocalSearchParams } from 'expo-router';
import { useLanguage } from '@/cards/discover-controls';
import { LessonRunner } from '@/course/LessonRunner';
import { openingUnit } from '@/domain/course';

export default function LearnRoute() {
  const language = useLanguage();
  const p = useLocalSearchParams<{ language: string; lessonId: string; caller?: string }>();
  if (!language || p.language !== language || p.lessonId !== openingUnit(language).lesson.id)
    return <Redirect href="/course" />;
  return (
    <LessonRunner
      key={language}
      language={language}
      caller={p.caller === 'home' ? 'home' : 'course'}
    />
  );
}
