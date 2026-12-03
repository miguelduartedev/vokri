import { useLocale } from '@/i18n/context';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useLanguage } from '@/cards/discover-controls';
import { PersonalPage } from '@/cards/personal-controls';
import { fileIssue, saveVocabulary, shareVocabulary } from '@/cards/portability-files';
import { countLabel, FilePanel } from '@/cards/portability-panel';
import { type LearningLanguage } from '@/domain/languages';
import { useLearning } from '@/learning/provider';
import { Button, Type } from '@/ui/primitives';

export default function ExportVocabulary() {
  const language = useLanguage();
  return language ? <ExportPage key={language} language={language} /> : null;
}
function ExportPage({ language }: { language: LearningLanguage }) {
  const { t, languageName } = useLocale();
  const store = useLearning();
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  function read() {
    try {
      return { data: store.vocabularyExport(language) };
    } catch (e) {
      return { error: fileIssue(e, t('portability.yourVocabularyCouldNotBeReadTry')) };
    }
  }
  const [snapshot, setSnapshot] = useState(read);
  const data = snapshot.data;
  async function send(save: boolean) {
    if (lock.current || !data) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      if (save) {
        const name = await saveVocabulary(data);
        if (name) setMessage('Saved ' + name);
      } else if (!(await shareVocabulary(data)))
        setMessage(t('portability.sharingIsUnavailableOnThisDevice'));
    } catch {
      setMessage(
        t('portability.theFileCouldNotBeWrittenOr'),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <PersonalPage title={t('portability.exportVocabulary')} language={languageName(language)}>
      <Type variant="eyebrow">{t('portability.yourLocalData')}</Type>
      <Type variant="display" accessibilityRole="header">{t('portability.keepACopy')}</Type>
      <Type>{t('portability.saveYourPersonal') + " "}{languageName(language)}{" " + t('portability.vocabularyAndCollections')}</Type>
      {data ? (
        <>
          <FilePanel>
            <Type variant="eyebrow">{t('portability.readyToExport')}</Type>
            <Type variant="section">
              {countLabel(data.entries, 'personal entry', 'personal entries')}
            </Type>
            <Type>
              {countLabel(data.types[0], 'word')} · {countLabel(data.types[1], t('portability.phrase'))} ·{' '}
              {countLabel(data.types[2], t('portability.sentence'))}
            </Type>
          </FilePanel>
          <FilePanel>
            <Type variant="eyebrow">{t('portability.collections')}</Type>
            <Type variant="section">{countLabel(data.collections, 'collection')}</Type>
            <Type>{t('portability.includesTheirVocabularyReferences')}</Type>
          </FilePanel>
          <FilePanel>
            <Type variant="label">{t('portability.portableJsonFile')}</Type>
            <Type>{data.filename}</Type>
            <Type>{t('portability.learningProgressReviewSchedulesAndAppSettings')}</Type>
          </FilePanel>
          {Platform.OS === 'android' && (
            <Button label={t('backup.saveToFolder')} disabled={busy} onPress={() => void send(true)} />
          )}
          <Button
            label={t('portability.shareFile')}
            variant={Platform.OS === 'android' ? 'secondary' : 'primary'}
            disabled={busy}
            onPress={() => void send(false)}
          />
        </>
      ) : (
        <>
          <Type accessibilityRole="alert">{snapshot.error}</Type>
          <Button label={t('action.retry')} onPress={() => setSnapshot(read())} />
        </>
      )}
      {!!message && <Type accessibilityLiveRegion="polite">{message}</Type>}
    </PersonalPage>
  );
}
