import { directionLabel } from '@/ui/preferences';
import { counterpart } from '@/i18n/locale';
import { useLocale } from '@/i18n/context';
import { useActionAlert } from '@/ui/alert';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PersonalPage } from '@/cards/personal-controls';
import { FilePanel } from '@/cards/portability-panel';
import { usePreferences } from '@/preferences/context';
import { useRestore } from '@/backup/boundary';
import { BackupError } from '@/backup/format';
import { chooseBackup, createBackup, discardCandidate, type Candidate } from '@/backup/native';
import { saveBackup, shareBackup } from '@/backup/files';
import { Type, Button } from '@/ui/primitives';

export default function BackupPage() {
  const i18n = useLocale();
  const { t, date, languageName } = i18n;
  const alert = useActionAlert();
  const picking = useLocalSearchParams<{ mode?: string }>().mode === 'restore';
  const { store } = usePreferences(),
    restore = useRestore();
  const [candidate, setCandidate] = useState<Candidate>(),
    [output, setOutput] = useState<Awaited<ReturnType<typeof createBackup>>>();
  const [busy, setBusy] = useState(''),
    [message, setMessage] = useState('');
  const lock = useRef(false),
    mounted = useRef(true),
    owned = useRef<Candidate | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (owned.current) discardCandidate(owned.current);
    };
  }, []);
  const summary = candidate?.summary ?? output?.summary,
    header = candidate?.header ?? output?.header;
  const localePreferences = header?.version === 5 ? header.preferences : undefined;
  async function run(label: string, action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(label);
    setMessage('');
    try {
      await action();
    } catch (error) {
      if (mounted.current)
        setMessage(
          error instanceof BackupError
            ? error.message
            : t('backup.thisOperationCouldNotFinishCheckThe'),
        );
    } finally {
      lock.current = false;
      if (mounted.current) setBusy('');
    }
  }
  async function pick() {
    if (owned.current) discardCandidate(owned.current);
    owned.current = undefined;
    setCandidate(undefined);
    const value = await chooseBackup();
    if (!value) return;
    if (!mounted.current) {
      discardCandidate(value);
      return;
    }
    owned.current = value;
    setCandidate(value);
  }
  function confirm() {
    if (!candidate || lock.current) return;
    alert(
      t('backup.replaceYourCurrentData'),
      t('backup.yourCurrentVocabularyLearningProgressReviewSchedules'),
      [
        { text: t('myWords.cancel'), style: 'cancel' },
        {
          text: t('backup.replaceAndRestore'),
          style: 'destructive',
          onPress: () => {
            if (owned.current !== candidate) return;
            owned.current = undefined;
            restore(candidate, store);
          },
        },
      ],
      { cancelable: true },
    );
  }
  return (
    <PersonalPage
      title={t('backup.backupRestore')}
      language=""
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
    >
      <Type variant="display" accessibilityRole="header">
        {picking ? (candidate ? t('backup.restorePreview') : t('backup.restoreFromBackup')) : t('backup.fullLocalBackup')}
      </Type>
      <Type>
        {picking
          ? candidate
            ? t('backup.reviewTheSavedContentsForBothLanguages')
            : t('backup.chooseAVokribackupFileToPreviewYour')
          : t('backup.keepBothLanguagesCollectionsLearningHistoryReview')}
      </Type>
      {!picking && (
        <Type>{t('backup.backupFilesAreUnencryptedAnyoneWithThe')}</Type>
      )}
      {summary && header && (
        <>
          <FilePanel>
            <Type variant="eyebrow">{t('backup.created')}</Type>
            <Type variant="section">{date(new Date(header.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}</Type>
            <Type>
              {header.preferences?.activeLearningLanguage
                ? languageName(header.preferences.activeLearningLanguage)
                : t('backup.noLanguageSelected')}{' '}
              · {t('backup.appearance', { appearance: t(header.preferences?.appearance === 'light' ? 'settings.light' : header.preferences?.appearance === 'dark' ? 'settings.dark' : 'settings.system') })}
            </Type>
          </FilePanel>
          {summary.languages.map((l) => (
            <FilePanel key={l.language}>
              <Type variant="section">{languageName(l.language)}</Type>
              <Type>{t('backup.lessonsInProgress') + " "}{l.activeLessons ?? 0}{" " + t('backup.completed') + " "}{l.completedLessons ?? 0}
              </Type>
              <Type>{t('backup.personalEntries') + " "}{l.personal}{" " + t('backup.archived') + " "}{l.archived}{" " + t('backup.collections') + " "}{l.collections}
              </Type>
              <Type>{t('backup.enrolled') + " "}{l.enrolled}{" " + t('backup.ratings') + " "}{l.ratings}{" " + t('backup.directionalSchedules') + " "}{l.schedules}
              </Type>
              <Type>{t('backup.openSessions') + " "}{l.open} ·{' '}
                {t('backup.direction', { direction: directionLabel(
                  l.language,
                  header.preferences?.directions?.[l.language] ?? 'recognition',
                  i18n,
                  counterpart(localePreferences?.appLocale ?? 'en', localePreferences?.translationLanguage ?? 'automatic', l.language),
                ) })}
              </Type>
            </FilePanel>
          ))}
          {candidate?.courseRevisionChanged && (
            <Type>{t('backup.theCourseContentHasChangedSinceThis')}</Type>
          )}
          {(candidate?.catalogueChanged || !!summary.missing) && (
            <Type>{t('backup.theBundledCatalogueDiffersUnavailableVocabularyReferences')}{summary.missing}{t('backup.retainTheirHistory')}</Type>
          )}
        </>
      )}
      {!!busy && (
        <>
          <ActivityIndicator />
          <Type accessibilityLiveRegion="polite">{busy}</Type>
        </>
      )}
      {!!message && <Type accessibilityLiveRegion="polite">{message}</Type>}
      {picking ? (
        <>
          {candidate && (
            <>
              <Type>{t('backup.restoringReplacesYourCurrentDataForBoth')}</Type>
              <Button disabled={!!busy} label={t('backup.restoreThisBackup')} onPress={confirm} />
            </>
          )}
          <Button
            variant={candidate ? 'secondary' : 'primary'}
            disabled={!!busy}
            label={candidate ? t('backup.chooseADifferentFile') : t('backup.chooseBackupFile')}
            onPress={() => void run(t('backup.checkingBackup'), pick)}
          />
        </>
      ) : output ? (
        <>
          {Platform.OS === 'android' && (
            <Button
              label={t('backup.saveToFolder')}
              disabled={!!busy}
              onPress={() =>
                void run(t('backup.savingBackup'), async () => {
                  const name = await saveBackup(output.file);
                  if (name) setMessage('Saved ' + name);
                })
              }
            />
          )}
          <Button
            variant={Platform.OS === 'android' ? 'secondary' : 'primary'}
            disabled={!!busy}
            label={t('backup.shareBackup')}
            onPress={() => void run(t('backup.openingSharing'), () => shareBackup(output.file))}
          />
        </>
      ) : (
        <Button
          disabled={!!busy}
          label={t('backup.createBackup')}
          onPress={() =>
            void run(t('backup.creatingBackup'), async () => {
              const result = await createBackup(store);
              if (mounted.current) setOutput(result);
            })
          }
        />
      )}
    </PersonalPage>
  );
}
