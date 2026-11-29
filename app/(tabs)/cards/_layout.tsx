import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '@/cards/discover-controls';
import { Masthead } from '@/ui/Masthead';
import { Control, Type } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

const destinations = [
  ['today', 'Today'],
  ['discover', 'Discover'],
  ['my-words', 'My Words'],
] as const;
export default function CardsWorkspace() {
  const language = useLanguage();
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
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
                    accessibilityLabel={label}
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
                      {label}
                    </Type>
                  </Control>
                );
              })}
            </View>
          </View>
        )}
      >
        <Tabs.Screen name="today" />
        <Tabs.Screen name="discover" />
        <Tabs.Screen name="my-words" />
        <Tabs.Screen name="index" options={{ href: null }} />
      </Tabs>
    </SafeAreaView>
  );
}
