import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { useActionAlert } from '@/ui/alert';
import { useSaveConfirmation, useHapticFeedback } from '@/feedback/haptics';
import { CheckRow, useCollectionStore } from '@/cards/collection-controls';
import { Redirect, router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { type LearningLanguage } from '@/domain/languages';
import {
  blankDraft,
  entryTypes,
  materialChange,
  personalPrefix,
  validDraft,
  type PersonalDraft,
  type PersonalEntry,
} from '@/domain/learning/personal';
import { useLearning } from '@/learning/provider';
import { Button, Surface, Type } from '@/ui/primitives';
import { Chips, Field, openEntry, PersonalPage } from '@/cards/personal-controls';
import { useLanguage } from '@/cards/discover-controls';
export default function EditorRoute() {
  const active = useLanguage(),
    store = useLearning(),
    p = useLocalSearchParams<{ language: string; id?: string }>();
  if (!active || p.language !== active) return <Redirect href={cardsRoutes.myWords} />;
  const entry = p.id ? store.personal(active, p.id) : undefined;
  if (p.id && !entry) return <Redirect href={cardsRoutes.myWords} />;
  return <Editor key={active + (p.id ?? 'new')} language={active} entry={entry} />;
}
function Editor({ language, entry }: { language: LearningLanguage; entry?: PersonalEntry }) {
  const { t, languageName } = useLocale();
  const store = useLearning();
  const confirmSave = useSaveConfirmation();
  const alert = useActionAlert();
  const tap = useHapticFeedback();
  const [original] = useState(entry),
    [id] = useState(() => entry?.wordId ?? store.newPersonalId());
  const initial: PersonalDraft = original ?? blankDraft;
  const [draft, setDraft] = useState(initial),
    [details, setDetails] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  const [duplicates, setDuplicates] = useState<ReturnType<typeof store.matches>>([]),
    [combined, setCombined] = useState(false);
  const collections = useCollectionStore().collections(language);
  const [selected, setSelected] = useState<string[]>([]);
  const [articleOnly, setArticleOnly] = useState(false);
  const busy = useRef(false);
  const name = languageName(language);
  const unguard = usePreventRemove(
    !done && (selected.length > 0 || JSON.stringify(initial) !== JSON.stringify(draft)),
    ({ repeat }) =>
      alert(t('collection.discardChanges'), t('myWords.yourUnsavedTextWillBeLost'), [
        { text: t('collection.keepEditing'), style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            setDone(true);
            repeat();
          },
        },
      ]),
  );
  function change<K extends keyof PersonalDraft>(key: K, value: PersonalDraft[K]) {
    if (key === 'displayForm') setArticleOnly(false);
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError('');
  }
  function commit(enrol: boolean, confirmReset = false) {
    if (busy.current) return;
    busy.current = true;
    try {
      store.saveEntry(language, id, draft, {
        original,
        enrol,
        confirmReset,
        collections: selected,
      });
      confirmSave();
      setDone(true);
      unguard();
      if (original && router.canGoBack()) router.back();
      else openEntry(language, id, true);
    } catch (e) {
      setError(
        e instanceof Error && /Reopen/.test(e.message)
          ? e.message
          : t('myWords.yourEntryCouldNotBeSavedYour'),
      );
      busy.current = false;
    }
  }
  function save(enrol: boolean, keepSeparate = false) {
    Keyboard.dismiss();
    setError('');
    if (articleOnly) {
      tap();
      setError(t('myWords.enterTheNounAfterItsArticle'));
      return;
    }
    if (!validDraft(draft)) {
      tap();
      setError((t('myWords.enterBothThe') + " ") + name + (" " + t('myWords.expressionAndItsEnglishMeaning')));
      return;
    }
    if (!keepSeparate && (!original || materialChange(original, draft))) {
      const matches = store.matches(language, draft, id);
      if (matches.length) {
        tap();
        setDuplicates(matches);
        setCombined(enrol);
        return;
      }
    }
    setDuplicates([]);
    if (original && materialChange(original, draft) && store.hasStudyHistory(language, id)) {
      tap();
      alert(
        t('myWords.restartStudyProgress'),
        t('myWords.changingTheExpressionOrMeaningRestartsBoth'),
        [
          { text: t('collection.keepEditing'), style: 'cancel' },
          { text: t('myWords.saveAndRestart'), haptic: 'action', onPress: () => commit(enrol, true) },
        ],
      );
    } else commit(enrol);
  }
  const field = (key: Exclude<keyof PersonalDraft, 'type'>, label: string, multiline = true) => (
    <Field
      label={label}
      value={draft[key]}
      onChangeText={(v) => change(key, v)}
      multiline={multiline}
    />
  );
  return (
    <PersonalPage
      title={duplicates.length ? t('myWords.possibleDuplicate') : original ? t('myWords.editEntry') : t('myWords.addToMyWords')}
      language={name}
    >
      {duplicates.length ? (
        <>
          <Type variant="eyebrow">{t('myWords.beforeYouSave')}</Type>
          <Type variant="display">{t('myWords.thisLooksFamiliar')}</Type>
          {duplicates.map((m) => (
            <Surface key={m.wordId}>
              <Type variant="title">{m.displayForm}</Type>
              <Type>{m.english}</Type>
              <Type variant="caption">
                {m.wordId.startsWith(personalPrefix) ? t('myWords.personalVocabulary') : t('myWords.curatedVocabulary')}
              </Type>
              <Button
                label={t('myWords.viewExistingEntry')}
                accessibilityLabel={(t('myWords.viewExistingEntry2') + " ") + m.displayForm + ', ' + m.english}
                onPress={() =>
                  m.wordId.startsWith(personalPrefix)
                    ? openEntry(language, m.wordId)
                    : router.push({
                        pathname: '/cards/discover/word/[wordId]',
                        params: { language, wordId: m.wordId },
                      })
                }
              />
            </Surface>
          ))}
          <Button
            variant="secondary"
            haptic="action"
            label={original ? t('myWords.saveChangesToThisEntry') : t('myWords.keepAsASeparateEntry')}
            onPress={() => save(combined, true)}
          />
          <Button variant="secondary" label={t('myWords.backToEditing')} onPress={() => setDuplicates([])} />
        </>
      ) : (
        <>
          <Type variant="eyebrow">{t('myWords.myWords') + " "}{original ? t('myWords.edit') : t('myWords.quickCapture')}</Type>
          <Type variant="display" accessibilityRole="header">
            {original ? t('myWords.editYourEntry') : t('myWords.aWordWorthKeeping')}
          </Type>
          <Chips values={entryTypes} value={draft.type} onSelect={(v) => change('type', v)} />
          {field('displayForm', name + ' expression', draft.type !== 'Word')}
          {language === 'sv' && draft.type === 'Word' && (
            <View style={{ gap: 6 }}>
              <Type variant="caption">{t('myWords.nounArticleOptional')}</Type>
              <Chips
                values={[t('myWords.noArticle'), 'en', 'ett'] as const}
                value={
                  /^en\s/i.test(draft.displayForm)
                    ? 'en'
                    : /^ett\s/i.test(draft.displayForm)
                      ? 'ett'
                      : t('myWords.noArticle')
                }
                onSelect={(article) => {
                  const bare = draft.displayForm.replace(/^(en|ett)\s+/i, '');
                  change('displayForm', (article === 'No article' ? '' : article + ' ') + bare);
                  setArticleOnly(article !== 'No article' && !bare.trim());
                }}
              />
            </View>
          )}
          {field('english', t('myWords.englishMeaning'), draft.type !== 'Word')}
          <Button
            label={details ? t('myWords.hideOptionalDetails') : t('myWords.addOptionalDetails')}
            accessibilityState={{ expanded: details }}
            variant="secondary"
            onPress={() => setDetails(!details)}
          />
          {details && (
            <>
              {!original && collections.length > 0 && (
                <>
                  <Type variant="label">{t('myWords.collectionsOptional')}</Type>
                  {collections.map((c) => (
                    <CheckRow
                      key={c.id}
                      name={c.name}
                      checked={selected.includes(c.id)}
                      toggle={() =>
                        setSelected((prev) =>
                          prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id],
                        )
                      }
                    />
                  ))}
                </>
              )}
              {field('note', t('myWords.personalNote'))}
              {field('context', t('myWords.exampleOrContext'))}
              {field('lemma', t('myWords.dictionaryForm'), false)}
              {field('forms', language === 'fi' ? t('myWords.spokenForm') : t('myWords.otherForms'))}
            </>
          )}
          {!!error && <Type accessibilityRole="alert">{error}</Type>}
          <Button
            haptic="action"
            label={original ? t('collection.saveChanges') : (t('myWords.save') + " ") + draft.type.toLowerCase()}
            onPress={() => save(false)}
          />
          {!original && (
            <Button haptic="action" variant="secondary" label={t('myWords.saveAndAddToStudy')} onPress={() => save(true)} />
          )}
        </>
      )}
    </PersonalPage>
  );
}
