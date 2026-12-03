import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { router } from 'expo-router';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { FlatList, View } from 'react-native';
import { type LearningLanguage } from '../domain/languages';
import { searchEntries, type EntryType } from '../domain/learning/personal';
import { Button, Control, Surface, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import { useLearning } from '../learning/provider';
import { DiscoverPage, useLanguage } from './discover-controls';
import { Field, Chips, openEntry } from './personal-controls';

import { MyWordsSections } from './collection-controls';

export function MyWords() {
  const language = useLanguage();
  return language && <List key={language} language={language} />;
}
const filterKeys = { All: 'myWords.filterAll', Words: 'myWords.filterWords', Phrases: 'myWords.filterPhrases', Sentences: 'myWords.filterSentences' } as const;
const filters = Object.keys(filterKeys) as (keyof typeof filterKeys)[];
function List({ language }: { language: LearningLanguage }) {
  const { t, languageName } = useLocale();
  const { colors } = useTheme();
  const store = useLearning();
  const revision = useSyncExternalStore(store.subscribe, store.getRevision);
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState<(typeof filters)[number]>('All');
  // A committed write changes the rows while the store instance stays the same.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => store.entries(language), [store, language, revision]);
  const rows = searchEntries(
    all,
    query,
    filter === 'All' ? undefined : (filter.slice(0, -1) as EntryType),
  );
  const name = languageName(language);
  const add = () => router.push({ pathname: '/personal/edit', params: { language } });
  return (
    <DiscoverPage>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={rows}
        keyExtractor={(e) => e.wordId}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, gap: 10 }}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>

            <Type variant="eyebrow">{t('myWords.yourVocabulary')}</Type>
            <Type variant="display" accessibilityRole="header">{t('myWords.myWords2')}</Type>
            <Type>{t('myWords.savedLanguage', { language: name })}</Type>
            <MyWordsSections />
            <View
              style={{
                marginTop: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <Type variant="title">{t('myWords.savedEntries')}</Type>
              {all.length > 0 && (
                <Control
                  accessibilityLabel={t('myWords.addEntry')}
                  onPress={add}
                  style={{
                    backgroundColor: colors.selected,
                    paddingHorizontal: 16,
                    borderRadius: 12,
                  }}
                >
                  <Type variant="label" color={colors.onSelected}>{t('myWords.add')}</Type>
                </Control>
              )}
            </View>
            {all.length ? (
              <>
                <Field
                  label={t('myWords.searchMyWords')}
                  placeholder={(t('cards.search') + " ") + name + (" " + t('cards.orEnglish2'))}
                  value={query}
                  onChangeText={setQuery}
                />
                <Chips values={filters} value={filter} onSelect={setFilter} label={(option) => t(filterKeys[option])} />
                <Type variant="caption">
                  {t('myWords.entryCount', { count: rows.length })}
                </Type>
              </>
            ) : (
              <>
                <Surface style={{ backgroundColor: colors.selected, padding: 24, gap: 18 }}>
                  <Type
                    variant="display"
                    color={colors.onSelected}
                    accessible={false}
                    importantForAccessibility="no"
                  >
                    Aa ✦
                  </Type>
                  <Type variant="title" color={colors.onSelected}>{t('myWords.your') + " "}{name}{" " + t('myWords.wordsWillLiveHere')}</Type>
                  <Type color={colors.onSelected}>{t('myWords.saveAWordPhraseOrSentenceFrom')}</Type>
                </Surface>
                <Button label={t('myWords.addYourFirstWord')} onPress={add} />
                <Button
                  variant="secondary"
                  label={(t('cards.explore') + " ") + name + ' words'}
                  onPress={() => router.navigate(cardsRoutes.discover)}
                />
              </>
            )}
          </View>
        }
        ListEmptyComponent={all.length > 0 ? <Type>{t('myWords.noMatchingEntries')}</Type> : undefined}
        renderItem={({ item }) => (
          <Control
            accessibilityLabel={item.displayForm + ', ' + item.english}
            onPress={() => openEntry(language, item.wordId)}
          >
            <Surface>
              <Type variant="section">{item.displayForm}</Type>
              <Type>{item.english}</Type>
              <Type variant="eyebrow">{item.type.toUpperCase()}</Type>
            </Surface>
          </Control>
        )}
      />
    </DiscoverPage>
  );
}
