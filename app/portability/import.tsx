import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { countLabel, FilePanel } from '@/cards/portability-panel';
import { router } from 'expo-router';
import { useLanguage } from '@/cards/discover-controls';
import { PersonalPage } from '@/cards/personal-controls';
import { ImportDecisions, unresolved } from '@/cards/import-decisions';
import { fileIssue, pickVocabulary } from '@/cards/portability-files';
import { useLearning } from '@/learning/provider';
import { freshChoices, StalePreview, type ImportPreview } from '@/learning/portability';
import { Button, Type } from '@/ui/primitives';

export default function ImportVocabulary() {
  const { t, languageName } = useLocale();
  const language = useLanguage(),
    store = useLearning();
  const [picked, setPicked] = useState<Awaited<ReturnType<typeof pickVocabulary>>>(null);
  const [preview, setPreview] = useState<ImportPreview>(),
    [choices, update] = useState(freshChoices);
  const [result, setResult] = useState<ReturnType<typeof store.importVocabulary>>();
  const [review, setReview] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [stale, setStale] = useState(false),
    [edgeLimit, setEdgeLimit] = useState(5);
  const lock = useRef(false);
  useEffect(() => {
    if (!review) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setReview(false);
      return true;
    });
    return () => sub.remove();
  }, [review]);
  function inspect(file: NonNullable<typeof picked>) {
    try {
      setPreview(store.importPreview(file.document));
      update(freshChoices());
      setError('');
      setStale(false);
      setReview(false);
    } catch (e) {
      setError(fileIssue(e, t('portability.yourVocabularyCouldNotBeReadTry2')));
    }
  }
  async function select() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const file = await pickVocabulary();
      if (file) {
        setPicked(file);
        if (file.document.learningLanguage === language) inspect(file);
      }
    } catch (e) {
      setError(
        fileIssue(e, t('portability.theFileCouldNotBeReadChoose')),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function confirm() {
    if (!preview || lock.current) return;
    lock.current = true;
    setBusy(true);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      setResult(store.importVocabulary(preview, choices));
      setError('');
    } catch (e) {
      lock.current = false;
      setStale(e instanceof StalePreview);
      setError(
        e instanceof StalePreview
          ? e.message
          : t('portability.theImportCouldNotBeSavedAll'),
      );
    } finally {
      setBusy(false);
    }
  }
  if (!language) return null;
  const target = picked?.document.learningLanguage ?? language;
  const name = languageName(target);
  const pending = preview ? unresolved(preview, choices) : 0;
  const issues = preview
    ? preview.summary.identityConflicts +
      preview.summary.possibleDuplicates +
      preview.collections.filter((c) => c.status === 'conflict').length
    : 0;
  if (review && preview)
    return (
      <ImportDecisions
        preview={preview}
        choices={choices}
        update={update}
        done={() => setReview(false)}
      />
    );
  return (
    <PersonalPage
      key={result ? 'complete' : preview ? 'preview' : 'pick'}
      onBack={() => router.dismissTo('/settings')}
      title={t('portability.importVocabulary')}
      language={name}
    >
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
      {result ? (
        <>
          <Type variant="eyebrow">{t('portability.importComplete')}</Type>
          <Type variant="display" accessibilityRole="header">
            {result.entriesAdded + result.collectionsAdded + result.membershipsAdded
              ? t('portability.vocabularyImported')
              : t('portability.noAdditionsNeeded')}
          </Type>
          <FilePanel>
            <Type variant="section">{t('portability.languageVocabulary', { language: name })}</Type>
            <Type>
              {countLabel(result.entriesAdded, 'entry', 'entries')}{" " + t('portability.added') + " "}{result.entriesReused}{' '}{t('portability.reused') + " "}{result.entriesSkipped}{" " + t('portability.skipped')}</Type>
            <Type>
              {countLabel(result.collectionsAdded, 'collection', 'collections')}{" " + t('portability.created')}{' '}
              {result.collectionsReused}{" " + t('portability.reused') + " "}{result.collectionsSkipped}{" " + t('portability.skipped')}</Type>
            <Type>
              {countLabel(result.membershipsAdded, 'membership', 'memberships')}{" " + t('portability.added')}{' '}
              {result.membershipsSkipped}{" " + t('portability.skipped')}</Type>
          </FilePanel>
          <Button
            label={target === language ? t('portability.openMyWords') : t('portability.backToSettings')}
            onPress={() =>
              target === language ? router.dismissTo(cardsRoutes.myWords) : router.dismissTo('/settings')
            }
          />
        </>
      ) : preview && picked ? (
        <>
          <Type variant="eyebrow">{t('portability.importPreview')}</Type>
          <Type variant="display" accessibilityRole="header">{t('portability.reviewBeforeYouAdd')}</Type>
          <FilePanel>
            <Type variant="eyebrow">{t('portability.yourFile')}</Type>
            <Type variant="label">{picked.name}</Type>
            <Type>
              {name} · {countLabel(preview.summary.entries, 'entry', 'entries')} ·{' '}
              {countLabel(preview.summary.collections, 'collection', 'collections')} ·{' '}
              {countLabel(preview.summary.memberships, 'membership', 'memberships')}
            </Type>
          </FilePanel>
          <FilePanel>
            <Type variant="section">{t('portability.readyToImport')}</Type>
            <Type>
              {countLabel(preview.summary.newEntries, 'new entry', 'new entries')} ·{' '}
              {countLabel(
                preview.summary.matchingIdentities,
                'matching identity',
                'matching identities',
              )}
            </Type>
            <Type>{t('portability.newEntriesAreSavedInMyWords')}</Type>
          </FilePanel>
          {issues > 0 && (
            <FilePanel>
              <Type variant="section">{t('portability.requiresAttention')}</Type>
              <Type>
                {countLabel(preview.summary.possibleDuplicates, 'similar entry', 'similar entries')}{' '}
                ·{' '}
                {countLabel(
                  preview.summary.identityConflicts,
                  'identity conflict',
                  'identity conflicts',
                )}{' '}
                ·{' '}
                {countLabel(
                  preview.collections.filter((g) => g.status === 'conflict').length,
                  'collection conflict',
                  'collection conflicts',
                )}
              </Type>
              <Button
                label={(t('portability.reviewMatches') + " ") + pending + (" " + t('portability.remaining'))}
                variant="secondary"
                onPress={() => setReview(true)}
              />
            </FilePanel>
          )}
          {!!preview.missing.size && (
            <FilePanel>
              <Type variant="section">{t('portability.unavailableCuratedVocabulary')}</Type>
              <Type>{preview.missingEdges.length}{" " + t('portability.membershipsReferToUnavailableItems')}</Type>
              {preview.missingEdges.slice(0, edgeLimit).map((m) => (
                <Type key={JSON.stringify([m.collectionId, m.wordId])}>
                  {preview.doc.collections.find((c) => c.collectionId === m.collectionId)?.name} ·{' '}
                  {m.wordId}
                </Type>
              ))}
              {preview.missingEdges.length > edgeLimit && (
                <Button
                  label={t('portability.showMoreReferences')}
                  variant="secondary"
                  onPress={() => setEdgeLimit((n) => n + 5)}
                />
              )}
              <Button
                label={
                  choices.skipMissing
                    ? t('portability.unavailableReferencesWillBeSkipped')
                    : t('portability.skipUnavailableReferences')
                }
                variant="secondary"
                onPress={() => update({ ...choices, skipMissing: !choices.skipMissing })}
              />
            </FilePanel>
          )}
          {stale ? (
            <Button label={t('portability.refreshPreview')} onPress={() => inspect(picked)} />
          ) : (
            <Button
              label={busy ? t('portability.importing') : t('portability.confirmImport')}
              disabled={busy || !!pending || (!!preview.missing.size && !choices.skipMissing)}
              onPress={() => void confirm()}
            />
          )}
          <Button
            label={t('portability.cancelImport')}
            variant="secondary"
            onPress={() => router.dismissTo('/settings')}
          />
        </>
      ) : picked ? (
        <>
          <Type variant="display">{t('portability.importInto') + " "}{name}?</Type>
          <Type>
            {t('portability.languageMismatch', { file: picked.name, source: name, target: languageName(language) })}
          </Type>
          <Button label={(t('portability.preview') + " ") + name + ' vocabulary'} onPress={() => inspect(picked)} />
          <Button
            label={t('portability.cancelImport')}
            variant="secondary"
            onPress={() => router.dismissTo('/settings')}
          />
        </>
      ) : (
        <>
          <Type variant="eyebrow">{t('portability.vocabularyImport')}</Type>
          <Type variant="display" accessibilityRole="header">{t('portability.bringYourWords')}</Type>
          <Type>{t('portability.chooseAVokriCardsVocabularyFileYou')}</Type>
          <Button
            label={busy ? t('portability.openingFile') : t('portability.chooseJsonFile')}
            disabled={busy}
            onPress={() => void select()}
          />
        </>
      )}
    </PersonalPage>
  );
}
