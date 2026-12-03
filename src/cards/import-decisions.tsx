import { useLocale } from '@/i18n/context';
import { useActionAlert } from '@/ui/alert';
import { View } from 'react-native';
import { PersonalPage } from './personal-controls';
import { FilePanel } from './portability-panel';
import { useState } from 'react';
import { Button, Type } from '../ui/primitives';
import type { Candidate } from '../domain/interchange/preview';
import {
  keepRemainingSeparate,
  suggestedName,
  type Choices,
  type Choice,
  type ImportPreview,
} from '../learning/portability';

export function unresolved(preview: ImportPreview, choices: Choices) {
  return (
    preview.entries.filter(
      (e) =>
        (e.status === 'similar' || e.status === 'conflict') && !choices.words.has(e.item.wordId),
    ).length +
    preview.collections.filter(
      (e) => e.status === 'conflict' && !choices.collections.has(e.item.collectionId),
    ).length
  );
}
function EntryText({ entry }: { entry: Candidate & { type?: string } }) {
  const { t } = useLocale();
  return (
    <>
      <Type variant="section">{entry.displayForm}</Type>
      <Type>{entry.english}</Type>
      {(
        [
          ['Type', entry.type],
          [t('myWords.dictionaryForm'), entry.lemma],
          [t('myWords.forms'), entry.forms],
          [t('myWords.context'), entry.context],
          [t('portability.note'), entry.note],
        ] as const
      ).map(([label, value]) =>
        value ? (
          <Type key={label}>
            {label} · {value}
          </Type>
        ) : null,
      )}
    </>
  );
}
export function ImportDecisions({
  preview,
  choices,
  update,
  done,
}: {
  preview: ImportPreview;
  choices: Choices;
  update: (choices: Choices) => void;
  done: () => void;
}) {
  const { t, languageName } = useLocale();
  const alert = useActionAlert();
  const rows = preview.entries.filter((e) => e.status === 'similar' || e.status === 'conflict');
  const groups = preview.collections.filter((e) => e.status === 'conflict');
  const count = rows.length + groups.length;
  function firstPending(decisions: Choices) {
    const entryIndex = rows.findIndex(({ item }) => !decisions.words.has(item.wordId));
    if (entryIndex >= 0) return entryIndex;
    const groupIndex = groups.findIndex(
      ({ item }) => !decisions.collections.has(item.collectionId),
    );
    return groupIndex < 0 ? -1 : rows.length + groupIndex;
  }
  const [index, move] = useState(() => Math.max(0, firstPending(choices))),
    [limit, show] = useState(5);
  const word = rows[index],
    group = groups[index - rows.length];
  const id = word?.item.wordId ?? group?.item.collectionId;
  const collection = !word;
  const current = (collection ? choices.collections : choices.words).get(id);
  const remaining = rows.filter(
    (e) => e.status === 'similar' && !choices.words.has(e.item.wordId),
  ).length;
  function go(n: number) {
    move(n);
    show(5);
  }
  function choose(choice: Choice) {
    const key = collection ? 'collections' : 'words';
    const next = { ...choices, [key]: new Map(choices[key]).set(id, choice) };
    update(next);
    const nextIndex = firstPending(next);
    if (nextIndex >= 0) go(nextIndex);
    else done();
  }
  const candidates = word ? preview.candidates(word.item) : [];
  const name = group ? suggestedName(preview, choices, group.item) : '';
  return (
    <PersonalPage
      key={index}
      title={t('portability.reviewMatches2')}
      language={languageName(preview.doc.learningLanguage)}
      onBack={done}
    >
      <Type variant="eyebrow">{t('portability.match') + " "}{index + 1}{" " + t('portability.of') + " "}{count}
      </Type>
      <Type variant="display" accessibilityRole="header">{t('portability.reviewPossibleMatches')}</Type>
      <Type>
        {word
          ? word.status === 'conflict'
            ? t('portability.anEntryAlreadyUsesThisIdentity')
            : t('portability.thisExpressionResemblesAnotherEntry')
          : t('portability.theCollectionIdentityOrNameIsAlready')}
      </Type>
      <FilePanel>
        <Type variant="eyebrow">{t('portability.inYourFile')}</Type>
        {word ? (
          <EntryText entry={word.item} />
        ) : (
          <>
            <Type variant="section">{group.item.name}</Type>
            <Type>{group.item.description}</Type>
          </>
        )}
      </FilePanel>
      {candidates.slice(0, limit).map((item) => (
        <FilePanel key={item.wordId} match>
          <Type variant="eyebrow">
            {item.wordId.startsWith('personal:') ? t('portability.myWords') : t('cards.curatedVocabulary')}
          </Type>
          <EntryText entry={item} />
          <Button
            label={
              current?.action === 'reuse' && current.id === item.wordId
                ? t('portability.selectedEntry')
                : t('portability.useThisExistingEntry')
            }
            accessibilityLabel={(t('portability.use') + " ") + item.displayForm + ' · ' + item.english}
            accessibilityState={{ selected: current?.action === 'reuse' && current.id === item.wordId }}
            variant="secondary"
            onPress={() => choose({ action: 'reuse', id: item.wordId })}
          />
        </FilePanel>
      ))}
      {candidates.length > limit && (
        <Button label={t('portability.showMoreMatches')} variant="secondary" onPress={() => show((n) => n + 5)} />
      )}
      {group?.candidates.map((g) => (
        <FilePanel key={g.collectionId} match>
          <Type variant="eyebrow">{t('portability.onThisDevice')}</Type>
          <Type variant="section">{g.name}</Type>
          <Type>{g.description}</Type>
          <Button
            label={
              current?.action === 'reuse' && current.id === g.collectionId
                ? t('portability.selectedCollection')
                : t('portability.useThisCollection')
            }
            accessibilityLabel={(t('portability.useCollection') + " ") + g.name}
            accessibilityState={{ selected: current?.action === 'reuse' && current.id === g.collectionId }}
            variant="secondary"
            onPress={() => choose({ action: 'reuse', id: g.collectionId })}
          />
        </FilePanel>
      ))}
      <Type>
        {collection
          ? t('portability.reusingACollectionAddsAcceptedMembershipsTo')
          : t('portability.reusingAMatchLinksMembershipsToIts')}
      </Type>
      {!!current && (
        <Type variant="label">{t('portability.currentChoice')}{' '}
          {current.action === 'reuse'
            ? t('portability.useExisting')
            : current.action === 'create'
              ? t('portability.keepSeparately')
              : 'Skip'}
        </Type>
      )}
      <Button
        label={collection ? (t('portability.create') + " ") + name : t('portability.keepBoth')}
        onPress={() => choose(collection ? { action: 'create', name } : { action: 'create' })}
      />
      <Button
        label={collection ? t('portability.skipCollection') : t('portability.skipEntry')}
        variant="secondary"
        onPress={() => choose({ action: 'skip' })}
      />
      {remaining > 0 && (
        <Button
          label={t('portability.keepAllSeparately') + remaining + ')'}
          variant="secondary"
          onPress={() =>
            alert(
              t('portability.keepRemainingMatchesSeparately'),
              remaining +
                (" " + t('portability.unresolvedSimilarEntriesWillBeSavedIndependently')),
              [
                { text: t('myWords.cancel'), style: 'cancel' },
                {
                  text: t('portability.keepAllSeparately2'),
                  onPress: () => {
                    update(keepRemainingSeparate(preview, choices));
                    done();
                  },
                },
              ],
            )
          }
        />
      )}
      <View style={{ gap: 8 }}>
        {index > 0 && (
          <Button label={t('portability.previousMatch')} variant="secondary" onPress={() => go(index - 1)} />
        )}
        {index + 1 < count && (
          <Button label={t('portability.nextMatch')} variant="secondary" onPress={() => go(index + 1)} />
        )}
        <Button label={t('portability.returnToPreview')} variant="secondary" onPress={done} />
      </View>
    </PersonalPage>
  );
}
