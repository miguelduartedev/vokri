import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { useActionAlert } from '@/ui/alert';
import { Redirect, router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useState, useRef } from 'react';
import { type LearningLanguage } from '@/domain/languages';
import type { Collection } from '@/learning/store';
import { useLanguage } from '@/cards/discover-controls';
import { collectionRoute, useCollectionStore } from '@/cards/collection-controls';
import { PersonalPage, Field } from '@/cards/personal-controls';
import { Button, Surface, Type } from '@/ui/primitives';

export default function EditCollection() {
  const p = useLocalSearchParams<{ language: string; id?: string; picker?: string }>(),
    language = useLanguage(),
    store = useCollectionStore();
  if (!language || p.language !== language) return <Redirect href={cardsRoutes.collections} />;
  const original = p.id ? store.collection(language, p.id) : undefined;
  if (p.id && !original) return <Redirect href={cardsRoutes.collections} />;
  return (
    <Form
      key={language + (p.id ?? 'new')}
      language={language}
      collection={original}
      picker={p.picker === '1'}
    />
  );
}
function Form({
  language,
  collection,
  picker,
}: {
  language: LearningLanguage;
  collection?: Collection;
  picker: boolean;
}) {
  const { t, languageName } = useLocale();
  const store = useCollectionStore(),
    [original] = useState(collection),
    [name, setName] = useState(original?.name ?? ''),
    [description, setDescription] = useState(original?.description ?? ''),
    [error, setError] = useState('');
  const alert = useActionAlert();
  const saving = useRef(false);
  const [saved, setSaved] = useState(false);
  const unguard = usePreventRemove(
    !saved && (name !== (original?.name ?? '') || description !== (original?.description ?? '')),
    ({ repeat }) =>
      alert(t('collection.discardChanges'), t('collection.yourUnsavedCollectionDetailsWillBeLost'), [
        { text: t('collection.keepEditing'), style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            setSaved(true);
            repeat();
          },
        },
      ]),
  );
  function save() {
    if (saving.current) return;
    saving.current = true;
    try {
      const id = store.saveCollection(language, name, description, original);
      setSaved(true);
      unguard();
      if ((picker || original) && router.canGoBack()) router.back();
      else router.replace(collectionRoute(language, id));
    } catch (e) {
      saving.current = false;
      setError(
        e instanceof Error && /^(Enter a collection|A collection|This collection)/.test(e.message)
          ? e.message
          : t('collection.couldNotSaveYourTextIsStill'),
      );
    }
  }
  return (
    <PersonalPage
      title={original ? t('myWords.editCollection') : t('collection.newCollection')}
      language={languageName(language)}
    >
      <Type variant="eyebrow">{t('collection.personalCollection')}</Type>
      <Type variant="display">{original ? t('collection.editCollection') : t('collection.giveTheseWordsAPlace')}</Type>
      <Field label={t('collection.collectionName')} value={name} onChangeText={setName} />
      <Field
        multiline
        label={t('collection.descriptionOptional')}
        value={description}
        onChangeText={setDescription}
      />
      <Surface>
        <Type variant="caption">{t('collection.organizingWordsKeepsYourStudyProgressAnd')}</Type>
      </Surface>
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
      <Button label={original ? t('collection.saveChanges') : 'Create collection'} onPress={save} />
      <Button
        variant="secondary"
        label={t('myWords.cancel')}
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace(cardsRoutes.collections)
        }
      />
    </PersonalPage>
  );
}
