import { Redirect, useLocalSearchParams } from 'expo-router';
import { WordMatch } from '@/word-match/WordMatch';
import { usePreferences } from '@/preferences/context';
import { cardsRoutes } from '@/navigation/destinations';

export default function WordMatchRoute() {
  const { language } = useLocalSearchParams<{ language: string }>();
  const { state } = usePreferences();
  if (state.status !== 'ready') return null;
  const active = state.preferences.activeLearningLanguage;
  if (!active || active !== language) return <Redirect href={cardsRoutes.today} />;
  return <WordMatch key={active} language={active} />;
}
