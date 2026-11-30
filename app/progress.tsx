import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useLanguage } from '@/cards/discover-controls';
import { unitLessons } from '@/domain/course';
import { practicalProgress } from '@/domain/course/progress';
import { languages, type LearningLanguage } from '@/domain/languages';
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
          <Type variant="label">Show more {heading.toLowerCase()}</Type>
        </Control>
      )}
    </View>
  );
}
function Progress({ language }: { language: LearningLanguage }) {
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  const unit = store.course.recommended(language),
    units = unitLessons(language, unit.unitId),
    done = store.course.completed(language),
    met = store.course.encounters(language),
    { recent, revisit } = practicalProgress(language, store.course.responses(language));
  return (
    <ReadingPage back="Course" fallback="/course" onBack={() => router.dismissTo('/course')}>
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">
          {languages[language].name.toUpperCase()} · {unit.stageTitle.toUpperCase()}
        </Type>
        <Type variant="display" accessibilityRole="header">
          Your progress.
        </Type>
        <Type>
          {unit.unitTitle} · {units.filter((u) => done.has(u.lesson.id)).length} of {units.length}{' '}
          lessons complete
        </Type>
      </View>
      <EvidenceSection
        heading="Recently practised"
        initialCount={2}
        rows={recent}
        empty={
          met.length
            ? 'You have met ' + met[0].form + ' in a lesson. Your responses will appear here.'
            : 'Your first lesson responses will appear here.'
        }
      />
      <EvidenceSection
        heading="Worth revisiting"
        initialCount={1}
        rows={revisit}
        empty="No practice to revisit here yet."
      />
      <ActionRow
        title="Learning time"
        detail="Your study history across both languages"
        onPress={() => router.push('/learning-time')}
      />
    </ReadingPage>
  );
}
export default function ProgressRoute() {
  const language = useLanguage();
  return language && <Progress key={language} language={language} />;
}
