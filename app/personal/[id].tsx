import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { useActionAlert } from '@/ui/alert';
import { useSaveConfirmation } from '@/feedback/haptics';
import { OrganizeButton } from '@/cards/collection-controls';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useLanguage } from '@/cards/discover-controls';
import { PersonalPage } from '@/cards/personal-controls';
import { useLearning, useInventory } from '@/learning/provider';
import { Button, Surface, Type } from '@/ui/primitives';
import { type LearningLanguage } from '@/domain/languages';
import { StudyStart, useLearningAction } from '@/cards/study-controls';
export default function DetailRoute() {
  const active = useLanguage(),
    p = useLocalSearchParams<{ id: string; language: string }>();
  return active === p.language && active ? (
    <Detail language={active} id={p.id} />
  ) : (
    <Redirect href={cardsRoutes.myWords} />
  );
}
function Detail({ language, id }: { language: LearningLanguage; id: string }) {
  const { t, languageName } = useLocale();
  const alert = useActionAlert();
  const confirmSave = useSaveConfirmation();
  const store = useLearning(),
    { enrolled, eligible } = useInventory(language),
    { run, error } = useLearningAction();
  const entry = store.personal(language, id);
  if (!entry) return <Redirect href={cardsRoutes.myWords} />;
  const learning = enrolled.has(id);
  return (
    <PersonalPage title={t('myWords.personalEntry')} language={languageName(language)}>
      <Type variant="eyebrow">{t('myWords.myWords') + " "}{entry.type.toUpperCase()}</Type>
      <Type variant="display" accessibilityRole="header">
        {entry.displayForm}
      </Type>
      <Type variant="title">{entry.english}</Type>
      {[
        [t('myWords.dictionaryForm'), entry.lemma],
        [t('myWords.context'), entry.context],
        [t('myWords.forms'), entry.forms],
        [t('myWords.personalNote'), entry.note],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <Surface key={k}>
            <Type variant="eyebrow">{k.toUpperCase()}</Type>
            <Type>{v}</Type>
          </Surface>
        ))}
      <Surface>
        <Type variant="eyebrow">{t('myWords.studyStatus')}</Type>
        <Type variant="section">
          {learning
            ? eligible.includes(id)
              ? t('myWords.inStudyNew')
              : t('myWords.inStudyIntroduced')
            : t('myWords.savedNotInStudy')}
        </Type>
        {!learning ? (
          <Button haptic="action" label={t('myWords.addToStudy')} onPress={() => run(() => confirmSave(store.enrol(language, [id])))} />
        ) : eligible.includes(id) ? (
          <StudyStart language={language} origin={{ kind: 'word', id }} />
        ) : (
          <Button label={t('myWords.goToToday')} onPress={() => router.navigate(cardsRoutes.today)} />
        )}
      </Surface>
      <OrganizeButton language={language} wordId={id} />
      <Button
        variant="secondary"
        label={t('myWords.editEntry')}
        onPress={() => router.push({ pathname: '/personal/edit', params: { language, id } })}
      />
      <Button
        variant="secondary"
        label={t('myWords.deleteEntry')}
        onPress={() =>
          alert(
            t('myWords.deleteThisEntry'),
            t('myWords.thisRemovesItFromMyWordsAnd'),
            [
              { text: t('myWords.cancel'), style: 'cancel' },
              {
                text: t('myWords.delete'),
                style: 'destructive',
                onPress: () =>
                  run(() => {
                    store.archiveEntry(language, id);
                    router.dismissTo(cardsRoutes.myWords);
                  }),
              },
            ],
          )
        }
      />
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
    </PersonalPage>
  );
}
