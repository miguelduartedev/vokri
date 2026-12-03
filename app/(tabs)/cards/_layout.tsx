import { useLocale } from '@/i18n/context';
import { router, Tabs, useFocusEffect, useSegments } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { usePreferences } from '@/preferences/context';
import { cardsRoutes } from '@/navigation/destinations';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '@/cards/discover-controls';
import { Masthead } from '@/ui/Masthead';
import { Control, Type } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

const destinations = [
  ['today', 'cards.today'],
  ['discover', 'cards.discover'],
  ['my-words', 'cards.myWords'],
] as const;
export default function CardsWorkspace() {
  const { t } = useLocale();
  const language = useLanguage();
  const { colors } = useTheme();
  const { state, store } = usePreferences();
  const initialArea =
    state.status === 'ready' && language
      ? state.preferences.cardsDestinations?.[language]
      : undefined;
  // The first visible nested tab is Expo Router's default on ordinary tab entry.
  const [first] = useState(initialArea ?? 'today');
  const segments: readonly string[] = useSegments();
  const area = segments[2];
  const previous = useRef(language);
  const [error, setError] = useState('');
  const lastArea = useRef<string | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      if (!language || (area !== 'today' && area !== 'discover' && area !== 'my-words')) return;
      const snapshot = store.getSnapshot();
      if (snapshot.status !== 'ready') return;
      const saved = snapshot.preferences.cardsDestinations?.[language];
      if (previous.current !== language) {
        previous.current = language;
        lastArea.current = undefined;
        const dest = saved ?? 'today';
        if (dest !== area) {
          router.replace(dest === 'my-words' ? cardsRoutes.myWords : cardsRoutes[dest]);
          return;
        }
      }
      const changed = lastArea.current !== undefined && lastArea.current !== area;
      lastArea.current = area;
      if (changed || (saved ?? 'today') !== area) {
        void store.setCardsDestination(language, area).then(
          () => setError(''),
          () => setError(t('cards.couldNotRememberThisCardsDestination')),
        );
      }
    }, [area, language, store, t]),
  );
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {!!error && <Type accessibilityRole="alert">{error}</Type>}
      <Tabs
        backBehavior="history"
        screenOptions={{ headerShown: false, tabBarPosition: 'top' }}
        tabBar={({ state, navigateToTab }) => (
          <View style={{ paddingHorizontal: 24 }}>
            {language && <Masthead language={language} />}
            <View
              accessibilityRole="tablist"
              style={{
                flexDirection: 'row',
                marginBottom: 6,
                borderBottomWidth: 1,
                borderColor: colors.border,
              }}
            >
              {destinations.map(([id, label]) => {
                const route = state.routes.find((r) => r.name === id)!;
                const selected = state.routes[state.index].key === route.key;
                return (
                  <Control
                    key={id}
                    accessibilityRole="tab"
                    accessibilityLabel={t(label)}
                    accessibilityState={{ selected }}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      borderBottomWidth: 2,
                      borderColor: selected ? colors.ink : 'transparent',
                    }}
                    onPress={() => navigateToTab(route.key)}
                  >
                    <Type variant="label" color={selected ? colors.ink : colors.secondary}>
                      {t(label)}
                    </Type>
                  </Control>
                );
              })}
            </View>
          </View>
        )}
      >
        <Tabs.Screen name="index" options={{ href: null }} />
        <Tabs.Screen name={first} />
        {destinations
          .filter(([id]) => id !== first)
          .map(([id]) => (
            <Tabs.Screen key={id} name={id} />
          ))}
      </Tabs>
    </SafeAreaView>
  );
}
