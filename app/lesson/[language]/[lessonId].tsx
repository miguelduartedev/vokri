import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '@/cards/discover-controls';
import { openingUnit } from '@/domain/course';
import { languages } from '@/domain/languages';
import { Control, Icon, Type } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

export default function LessonPreview() {
  const language = useLanguage();
  const params = useLocalSearchParams<{ language: string; lessonId: string; caller?: string }>();
  const { colors } = useTheme();
  if (!language || params.language !== language) return <Redirect href="/course" />;
  const { lesson } = openingUnit(language);
  if (params.lessonId !== lesson.id) return <Redirect href="/course" />;
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace(params.caller === 'home' ? '/home' : '/course');
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingHorizontal: 20,
          minHeight: 56,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Type variant="label">{languages[language].name} · Lesson preview</Type>
        <Control
          accessibilityLabel="Close lesson preview"
          onPress={close}
          style={{ alignItems: 'center' }}
        >
          <Icon name="close" tint={colors.ink} />
        </Control>
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 20,
          paddingBottom: 40,
          gap: 22,
        }}
      >
        <View style={{ gap: 8 }}>
          <Type variant="display" accessibilityRole="header">
            {lesson.title}
          </Type>
          <Type color={colors.secondary}>{lesson.objective}</Type>
        </View>
        {lesson.steps.map(
          (step) =>
            'blocks' in step && (
              <View
                key={step.id}
                style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 16, gap: 12 }}
              >
                {step.kind === 'spoken_note' && (
                  <Type variant="eyebrow" color={colors.secondary}>
                    OPTIONAL · SPOKEN LANGUAGE
                  </Type>
                )}
                {step.blocks.map((block, i) => (
                  <View key={i} style={{ gap: 3 }}>
                    {block.context && (
                      <Type variant="caption" color={colors.secondary}>
                        {block.context}
                      </Type>
                    )}
                    <Type
                      variant={
                        block.kind === 'heading'
                          ? 'title'
                          : block.kind === 'example'
                            ? 'section'
                            : 'body'
                      }
                    >
                      {block.text}
                    </Type>
                    {block.translation && <Type color={colors.secondary}>{block.translation}</Type>}
                  </View>
                ))}
              </View>
            ),
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
