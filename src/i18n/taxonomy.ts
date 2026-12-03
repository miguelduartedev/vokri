import type { CuratedDeck } from '../domain/vocabulary/decks';
import type { VocabularyTier } from '../domain/vocabulary/schema';
import type { MessageKey, Translator } from './messages';

const topics: Readonly<Record<string, MessageKey | undefined>> = {
  "Actions": 'topic.actions',
  "Basics": 'topic.basics',
  "Body": 'topic.body',
  "Communication": 'topic.communication',
  "Descriptions": 'topic.descriptions',
  "Feelings": 'topic.feelings',
  "Food & Drink": 'topic.food',
  "Health": 'topic.health',
  "Home": 'topic.home',
  "Leisure": 'topic.leisure',
  "Money": 'topic.money',
  "Nature": 'topic.nature',
  "Numbers": 'topic.numbers',
  "Opinions": 'topic.opinions',
  "Other": 'topic.other',
  "People": 'topic.people',
  "Relationships": 'topic.relationships',
  "School": 'topic.school',
  "Shopping": 'topic.shopping',
  "Society": 'topic.society',
  "Technology": 'topic.technology',
  "Time": 'topic.time',
  "Transport": 'topic.transport',
  "Travel": 'topic.travel',
  "Weather": 'topic.weather',
  "Work": 'topic.work',
};

export const topicLabel = (topic: string, t: Translator['t']) => {
  const key = topics[topic];
  return key ? t(key) : topic;
};

export const tierLabel = (tier: VocabularyTier, t: Translator['t']) => t(`tier.${tier}`);

export function deckPresentation(deck: CuratedDeck, t: Translator['t']) {
  switch (deck.deckId) {
    case 'fi.essentials':
    case 'sv.essentials':
      return {
        title: t(deck.languageId === 'fi' ? 'deck.finnishEssentials' : 'deck.swedishEssentials'),
        description: t('deck.essentialsDescription'),
      };
    case 'fi.everyday-verbs':
    case 'sv.everyday-verbs':
      return { title: t('deck.everydayVerbs'), description: t('deck.verbsDescription') };
    case 'fi.food-drink':
    case 'sv.food-drink':
      return { title: t('deck.foodAndDrink'), description: t('deck.foodDescription') };
    default:
      return { title: deck.title, description: deck.description };
  }
}
