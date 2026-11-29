import { Redirect } from 'expo-router';
import { usePreferences } from '@/preferences/context';
import { cardsRoutes } from '@/navigation/destinations';
export default function CardsEntry() {
  const { state } = usePreferences();
  if (state.status !== 'ready' || !state.preferences.activeLearningLanguage) return null;
  const area =
    state.preferences.cardsDestinations?.[state.preferences.activeLearningLanguage] ?? 'today';
  return <Redirect href={area === 'my-words' ? cardsRoutes.myWords : cardsRoutes[area]} />;
}
