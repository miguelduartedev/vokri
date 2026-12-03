import { useLocale } from '@/i18n/context';
import type { StudyCaller } from '../navigation/destinations';
import { router } from 'expo-router';
import { useState } from 'react';
import type { Origin, SessionMode } from '../domain/learning/model';
import type { LearningLanguage } from '../domain/languages';
import { Button } from '../ui/primitives';

export function openStudy(
  language: LearningLanguage,
  origin: Origin,
  {
    selected,
    mode = 'learn_new',
    started,
    caller = origin.kind === 'today' ? 'today' : 'origin',
  }: {
    selected?: string[];
    mode?: SessionMode;
    started?: string;
    caller?: StudyCaller;
  } = {},
) {
  router.push({
    pathname: '/study',
    params: {
      language,
      mode,
      ...(caller && { caller }),
      ...(started && { started }),
      origin: origin.kind,
      ...(origin.kind !== 'today' && { id: origin.id }),
      ...(selected && { selection: JSON.stringify(selected) }),
    },
  });
}
export function useLearningAction() {
  const { t } = useLocale();
  const [error, setError] = useState('');
  function run(action: () => void) {
    try {
      setError('');
      action();
    } catch {
      setError(t('cards.yourChangeCouldNotBeSavedPlease'));
    }
  }
  return { run, error };
}
export function StudyStart({
  language,
  origin,
  selected,
}: {
  language: LearningLanguage;
  origin: Origin;
  selected?: string[];
}) {
  const { t } = useLocale();
  return <Button label={t('cards.learnNew')} onPress={() => openStudy(language, origin, { selected })} />;
}
