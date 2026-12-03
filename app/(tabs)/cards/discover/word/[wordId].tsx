import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { WordEnrolment } from '@/cards/Enrolment';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { getVocabularyItem } from '@/domain/vocabulary/registry';
import { BackLink, DiscoverPage, MissingContent, useLanguage } from '@/cards/discover-controls';
import { VocabularyDetail } from '@/ui/vocabulary';
import { Type } from '@/ui/primitives';
export default function WordPage() {
  const { t, languageName } = useLocale();
  const { wordId, language } = useLocalSearchParams();
  const active = useLanguage();
  if (active !== language) return <Redirect href={cardsRoutes.discover} />;
  const item = getVocabularyItem({ wordId, languageId: active });
  if (!item) return <MissingContent />;
  return (
    <DiscoverPage>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32, gap: 22 }}>
        <BackLink label={t('action.back')} />
        <Type variant="eyebrow">{t('cards.builtIn') + " "}{languageName(item.languageId).toUpperCase()}{" " + t('cards.vocabulary')}</Type>
        <VocabularyDetail item={item} />
      </ScrollView>
      <View style={{ paddingHorizontal: 24, paddingVertical: 10 }}>
        <WordEnrolment language={item.languageId} id={item.wordId} />
      </View>
    </DiscoverPage>
  );
}
