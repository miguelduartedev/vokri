import { Redirect, useLocalSearchParams, useSegments } from 'expo-router';
import { useLanguage } from '../cards/discover-controls';
import { getVocabularyItem } from '../domain/vocabulary/registry';
import { getDeck } from '../domain/vocabulary/decks';
import { useLearning } from '../learning/provider';
import { cardsRoutes } from './destinations';

// Only the legacy files re-export this component. Match route templates so an ID cannot become a path.
export function LegacyCardsRoute() {
  const language = useLanguage();
  const store = useLearning();
  const params = useLocalSearchParams<{
    language?: string;
    wordId?: string;
    deckId?: string;
    id?: string;
    topic?: string;
  }>();
  const path = useSegments().slice(1).join('/');
  if (!language) return <Redirect href="/language-selection" />;
  const scoped = !params.language || params.language === language;
  switch (path) {
    case 'today':
      return <Redirect href={cardsRoutes.today} />;
    case 'my-words/collections':
      return <Redirect href={cardsRoutes.collections} />;
    case 'my-words/[id]':
      return (
        <Redirect
          href={
            scoped && params.id && store.collection(language, params.id)
              ? { pathname: '/cards/my-words/[id]', params: { language, id: params.id } }
              : cardsRoutes.collections
          }
        />
      );
    case 'my-words':
      return <Redirect href={cardsRoutes.myWords} />;
    case 'discover/all':
      if (scoped)
        return (
          <Redirect
            href={{
              pathname: '/cards/discover/all',
              params: { language, ...(params.topic && { topic: params.topic }) },
            }}
          />
        );
      break;
    case 'discover/deck/[deckId]':
      if (scoped && params.deckId && getDeck(language, params.deckId))
        return (
          <Redirect
            href={{
              pathname: '/cards/discover/deck/[deckId]',
              params: { language, deckId: params.deckId },
            }}
          />
        );
      break;
    case 'discover/word/[wordId]':
      if (
        scoped &&
        params.wordId &&
        getVocabularyItem({ languageId: language, wordId: params.wordId })
      )
        return (
          <Redirect
            href={{
              pathname: '/cards/discover/word/[wordId]',
              params: { language, wordId: params.wordId },
            }}
          />
        );
      break;
  }
  return <Redirect href={cardsRoutes.discover} />;
}
