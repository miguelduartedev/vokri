import { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
import { usePreferences } from '../preferences/context';
import { counterpart } from './locale';
import { translator } from './messages';

const english = { ...translator('en'), counterpart: 'en' as const };
const Context = createContext<ReturnType<typeof translator> & { counterpart: ReturnType<typeof counterpart> }>(english);
const formatters = { en: english, sv: translator('sv'), fi: translator('fi') };

export function LocaleProvider({ children }: PropsWithChildren) {
  const { state } = usePreferences();
  const preferences = state.status === 'ready' ? state.preferences : undefined;
  const locale = preferences?.appLocale ?? 'en';
  const translation = counterpart(locale, preferences?.translationLanguage ?? 'automatic', preferences?.activeLearningLanguage ?? null);
  const value = useMemo(() => ({ ...formatters[locale], counterpart: translation }), [locale, translation]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useLocale() {
  return useContext(Context);
}
