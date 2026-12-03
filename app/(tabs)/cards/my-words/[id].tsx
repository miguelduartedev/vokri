import { counterpartLanguage, getCounterpart, vocabularyPresentation } from '@/domain/vocabulary/localisation';
import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { useActionAlert } from '@/ui/alert';
import { useSaveConfirmation } from '@/feedback/haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useLanguage, DiscoverPage } from '@/cards/discover-controls';
import { useCollectionStore, MyWordsSections, SectionAction } from '@/cards/collection-controls';
import { useDailyLearning } from '@/cards/use-daily-learning';
import { Field, Chips, openEntry } from '@/cards/personal-controls';
import { openStudy, StudyStart, useLearningAction } from '@/cards/study-controls';
import { Button, Control, Surface, Type } from '@/ui/primitives';
import type { LearningLanguage } from '@/domain/languages';
import { searchKey, entryTypes, type EntryType, personalPrefix } from '@/domain/learning/personal';
export default function DetailRoute() {
  const p = useLocalSearchParams<{ language: string; id: string }>(),
    language = useLanguage();
  return language && language === p.language ? (
    <Detail key={language + p.id} language={language} id={p.id} />
  ) : (
    <Redirect href={cardsRoutes.collections} />
  );
}
function Detail({ language, id }: { language: LearningLanguage; id: string }) {
  const { t, locale, counterpart } = useLocale();
  const alert = useActionAlert();
  const confirmSave = useSaveConfirmation();
  const store = useCollectionStore(),
    daily = useDailyLearning(language),
    { run, error } = useLearningAction();
  const [query, setQuery] = useState(''),
    [type, setType] = useState<'All' | EntryType>('All');
  const collection = store.collection(language, id);
  const revision = store.getRevision();
  // Commits may change content or membership while the store identity remains stable.
  const members = useMemo(
    () =>
      store.memberIds(language, id).flatMap((wordId) => {
        const item = store.resolve(language, wordId);
        return item ? [item] : [];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, language, id, revision],
  );
  if (!collection) return <Redirect href={cardsRoutes.collections} />;
  const current =
    daily.session?.originKind === 'collection' && daily.session.originId === id
      ? daily.session
      : undefined;
  const inventory = store.inventory(language),
    newIds = new Set(inventory.eligible),
    due = new Set(daily.due.map((c) => c.wordId));
  const unenrolled = members
    .filter((m) => !inventory.enrolled.has(m.content.wordId))
    .map((m) => m.content.wordId);
  const matches = members.filter(
    ({ source, content }) =>
      (type === 'All' || (source === 'curated' ? 'Word' : content.type) === type) &&
      [content.displayForm, content.english, source === 'curated' ? getCounterpart(language, content.wordId, counterpartLanguage[language])?.[0] ?? '' : ''].some((s) => searchKey(s).includes(searchKey(query))),
  );
  const remove = () =>
    alert(
      t('myWords.deleteCollection'),
      t('myWords.thisRemovesTheCollectionAndItsMemberships'),
      [
        { text: t('myWords.cancel'), style: 'cancel' },
        {
          text: t('myWords.deleteCollection2'),
          style: 'destructive',
          onPress: () =>
            run(() => {
              store.deleteCollection(language, id);
              router.dismissTo(cardsRoutes.collections);
            }),
        },
      ],
    );
  return (
    <DiscoverPage>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={matches}
        keyExtractor={(m) => m.content.wordId}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, gap: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>

            <Type variant="eyebrow">{t('myWords.yourCollections')}</Type>
            <Type variant="display" accessibilityRole="header">
              {collection.name}
            </Type>
            {!!collection.description && <Type>{collection.description}</Type>}
            <MyWordsSections collections />
            <SectionAction
              title={t('myWords.collectionItems')}
              label={t('myWords.addItems')}
              onPress={() =>
                router.push({
                  pathname: '/collection/picker',
                  params: { language, collectionId: id },
                })
              }
            />
            {!!members.length && (
              <>
                <Field label={t('myWords.searchThisCollection')} value={query} onChangeText={setQuery} />
                <Chips values={['All', ...entryTypes]} value={type} onSelect={setType} />
              </>
            )}
            <Type variant="caption">
              {members.length} {members.length === 1 ? 'item' : 'items'} ·{' '}
              {members.length - unenrolled.length}{" " + t('myWords.inStudy')}{' '}
              {members.filter((m) => due.has(m.content.wordId)).length}{" " + t('myWords.due')}</Type>
            {!!unenrolled.length && (
              <Button
                variant="secondary"
                haptic="action"
                label={(t('course.add') + " ") + unenrolled.length + (" " + t('myWords.toStudy'))}
                onPress={() => run(() => confirmSave(store.enrol(language, unenrolled)))}
              />
            )}
            {current ? (
              <Button
                label={current.phase === 'completed' ? t('myWords.viewSessionSummary') : t('myWords.resumeSession')}
                onPress={() => openStudy(language, { kind: 'collection', id })}
              />
            ) : (
              members.some((m) => newIds.has(m.content.wordId)) && (
                <StudyStart language={language} origin={{ kind: 'collection', id }} />
              )
            )}
            {!!error && <Type accessibilityRole="alert">{error}</Type>}
          </View>
        }
        ListEmptyComponent={
          <Surface>
            <Type>
              {members.length
                ? t('myWords.noMatchingEntries')
                : t('myWords.yourCollectionIsEmptyAddVocabularyFrom')}
            </Type>
          </Surface>
        }
        renderItem={({ item }) => (
          <Control
            accessibilityLabel={item.content.displayForm}
            onPress={() =>
              item.content.wordId.startsWith(personalPrefix)
                ? openEntry(language, item.content.wordId)
                : router.push({
                    pathname: '/cards/discover/word/[wordId]',
                    params: { language, wordId: item.content.wordId },
                  })
            }
          >
            <Surface>
              <Type variant="section">{item.content.displayForm}</Type>
              <Type>{item.source === 'curated' ? vocabularyPresentation(item.content, counterpart, locale).meaning : item.content.english}</Type>
              <Type variant="caption">
                {item.content.wordId.startsWith(personalPrefix) ? 'Personal' : 'Curated'} ·{' '}
                {due.has(item.content.wordId)
                  ? t('myWords.reviewDue')
                  : inventory.enrolled.has(item.content.wordId)
                    ? t('myWords.inStudy2')
                    : t('myWords.inCollection')}
              </Type>
            </Surface>
          </Control>
        )}
        ListFooterComponent={
          <View style={{ gap: 10 }}>
            <Button
              variant="secondary"
              label={t('myWords.editCollection')}
              onPress={() =>
                router.push({ pathname: '/collection/edit', params: { language, id } })
              }
            />
            <Button variant="secondary" label={t('myWords.deleteCollection2')} onPress={remove} />
          </View>
        }
      />
    </DiscoverPage>
  );
}
