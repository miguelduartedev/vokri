import { useLocale } from '@/i18n/context';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { type LearningLanguage } from '@/domain/languages';
import { searchKey } from '@/domain/learning/personal';
import { DiscoverPage, useLanguage } from '@/cards/discover-controls';
import {
  collectionRoute,
  MyWordsSections,
  SectionAction,
  useCollectionStore,
} from '@/cards/collection-controls';
import { Field } from '@/cards/personal-controls';
import { Control, Surface, Type } from '@/ui/primitives';

export default function Collections() {
  const language = useLanguage();
  return language && <Overview key={language} language={language} />;
}
function Overview({ language }: { language: LearningLanguage }) {
  const { t, languageName } = useLocale();
  const store = useCollectionStore(),
    all = store.collections(language);
  const [query, setQuery] = useState('');
  return (
    <DiscoverPage>
      <FlatList
        data={all.filter((c) => searchKey(c.name).includes(searchKey(query)))}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, gap: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>

            <Type variant="eyebrow">{t('myWords.yourCollections')}</Type>
            <Type variant="display" accessibilityRole="header">{t('collection.collections')}</Type>
            <Type>{t('collection.littleCollectionsOfUseful') + " "}{languageName(language)}.</Type>
            <MyWordsSections collections />
            <SectionAction
              title={t('collection.yourCollections')}
              shortLabel={t('collection.new')}
              label={t('collection.createCollection')}
              onPress={() => router.push({ pathname: '/collection/edit', params: { language } })}
            />
            {!!all.length && (
              <Field
                label={t('collection.searchCollections')}
                value={query}
                onChangeText={setQuery}
                placeholder={t('collection.searchCollectionNames')}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          <Surface>
            <Type variant="title">
              {all.length ? t('collection.noMatchingCollections') : t('collection.aPlaceForYourWords')}
            </Type>
            {!all.length && (
              <Type>{t('collection.groupWordsPhrasesAndSentencesForA')}</Type>
            )}
          </Surface>
        }
        renderItem={({ item }) => (
          <Control
            accessibilityLabel={item.name}
            onPress={() => router.push(collectionRoute(language, item.id))}
          >
            <Surface>
              <Type variant="section">{item.name}</Type>
              <Type variant="caption">
                {item.count} {item.count === 1 ? 'item' : 'items'} · {item.enrolled}{" " + t('collection.inStudy')}</Type>
              <Type variant="eyebrow">{t('collection.personalCollection')}</Type>
            </Surface>
          </Control>
        )}
      />
    </DiscoverPage>
  );
}
