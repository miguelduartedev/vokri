import { cardsRoutes } from '@/navigation/destinations';
import { Redirect } from 'expo-router';
export default function CardsEntry() {
  return <Redirect href={cardsRoutes.today} />;
}
