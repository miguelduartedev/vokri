import { unitTitle } from '@/i18n/authored-course';
import { deckPresentation, topicLabel, tierLabel } from '@/i18n/taxonomy';
import { useLocale } from '@/i18n/context';
import { useHapticFeedback } from '@/feedback/haptics';
import { courseWordsRoute } from '../navigation/destinations';
import { courseUnits } from '../domain/course';
import { reachedWords } from '../domain/course/references';
import { ActionRow } from '../ui/CoursePage';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  FlatList,
  Keyboard,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { type LearningLanguage } from '../domain/languages';
import { getDecks, type CuratedDeck } from '../domain/vocabulary/decks';
import { browseVocabulary, vocabularyTopics } from '../domain/vocabulary/catalogue';
import { getVocabularyCount } from '../domain/vocabulary/registry';
import { tiers, type VocabularyTier } from '../domain/vocabulary/schema';
import { Control, Icon, Type } from '../ui/primitives';
import { Sheet } from '../ui/preferences';
import { useInventory, useLearning } from '../learning/provider';
import { VocabularyRow } from '../ui/vocabulary';
import { useTheme } from '../ui/theme';
import { BackLink, DiscoverPage, useOpenWord } from './discover-controls';

function Chip({
  label,
  selected,
  onPress,
  trigger,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  trigger?: React.Ref<React.ComponentRef<typeof View>>;
}) {
  const { colors } = useTheme();
  return (
    <Control
      ref={trigger}
      onPress={onPress}
      accessibilityState={{ selected: !!selected }}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderBottomWidth: selected ? 3 : 1,
        borderColor: selected ? colors.onSelected : colors.border,
        backgroundColor: selected ? colors.selected : colors.surface,
      }}
    >
      <Type variant="caption" color={selected ? colors.onSelected : colors.ink}>
        {label}
      </Type>
    </Control>
  );
}

function DeckCard({ deck, featured = false }: { deck: CuratedDeck; featured?: boolean }) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const open = () =>
    router.push({
      pathname: '/cards/discover/deck/[deckId]',
      params: { deckId: deck.deckId, language: deck.languageId },
    });
  if (featured)
    return (
      <Control
        accessibilityLabel={(t('cards.explore') + " ") + deckPresentation(deck, t).title}
        onPress={open}
        style={{ padding: 18, borderRadius: 22, gap: 14, backgroundColor: colors.action }}
      >
        <Type variant="eyebrow" color={colors.onAction}>{t('cards.aGoodPlaceToBegin')}</Type>
        <Type variant="title" color={colors.onAction} style={{ fontSize: 28, lineHeight: 32 }}>
          {deckPresentation(deck, t).title}
        </Type>
        <Type color={colors.onAction}>
          {deck.languageId === 'fi'
            ? t('cards.usefulWordsForGettingStarted')
            : t('cards.buildYourEverydaySwedishVocabulary')}
        </Type>
        <View
          style={{
            minHeight: 44,
            justifyContent: 'center',
            paddingHorizontal: 16,
            marginTop: 8,
            borderRadius: 13,
            backgroundColor: colors.onAction,
          }}
        >
          <Type variant="label" color={colors.action}>{t('cards.exploreCollection')}</Type>
        </View>
      </Control>
    );
  return (
    <Control
      accessibilityLabel={deckPresentation(deck, t).title}
      onPress={open}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 16,
        borderWidth: 1,
        borderRadius: 13,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ flex: 1, gap: 5 }}>
        <Type variant="label">{deckPresentation(deck, t).title}</Type>
        <Type variant="caption" color={colors.secondary}>
          {deckPresentation(deck, t).description}
        </Type>
      </View>
      <Icon name="collectionArrow" tint={colors.secondary} />
    </Control>
  );
}

export function Discover({
  language,
  all = false,
  initialTopic,
}: {
  language: LearningLanguage;
  all?: boolean;
  initialTopic?: string;
}) {
  const { t, languageName, locale } = useLocale();
  const { colors, fonts } = useTheme();
  const { height } = useWindowDimensions();
  const tap = useHapticFeedback();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (e) =>
      setKeyboardHeight(e.endCoordinates.height),
    );
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  const store = useLearning(),
    units = courseUnits(language);
  const name = languageName(language);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const compactSearch = focused && height - keyboardHeight < 550;
  const [topic, setTopic] = useState(initialTopic);
  const [tier, setTier] = useState<VocabularyTier>();
  const [panel, setPanel] = useState<'Topic' | 'Tier'>();
  const topicTrigger = useRef<React.ComponentRef<typeof View>>(null);
  const tierTrigger = useRef<React.ComponentRef<typeof View>>(null);
  const topics = useMemo(() => vocabularyTopics(language, tier), [language, tier]);
  const possibleTiers = useMemo(
    () => tiers.filter((t) => browseVocabulary(language, '', topic, t).length),
    [language, topic],
  );
  const resultsMode = all || focused || !!query || !!topic || !!tier;
  const list = useRef<FlatList>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const results = useMemo(
    () => (resultsMode ? browseVocabulary(language, query, topic, tier) : []),
    [resultsMode, language, query, topic, tier],
  );
  const decks = useMemo(() => getDecks(language), [language]);
  const count = getVocabularyCount(language).toLocaleString('en-US');
  const openWord = useOpenWord();
  const { enrolled } = useInventory(language);
  function openCatalogue(selected?: string) {
    router.push({
      pathname: '/cards/discover/all',
      params: { language, ...(selected ? { topic: selected } : {}) },
    });
  }
  function choosePanel(which: 'Topic' | 'Tier') {
    Keyboard.dismiss();
    setPanel(which);
  }
  function closePanel() {
    const trigger = panel === 'Topic' ? topicTrigger : tierTrigger;
    setPanel(undefined);
    requestAnimationFrame(() => {
      if (trigger.current) AccessibilityInfo.sendAccessibilityEvent(trigger.current, 'focus');
    });
  }
  function moveToStart() {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }
  const heading = topic
    ? topic === 'Transport'
      ? t('cards.wordsForTheRoad')
      : topic
    : all
      ? 'All ' + name + ' words.'
      : resultsMode
        ? (t('cards.findA') + " ") + name + ' word.'
        : t('cards.wordsWorthRemembering');
  const header = (
    <View style={{ gap: 16, paddingBottom: 12 }}>
      {all && !focused && <BackLink />}
      {!compactSearch && <View style={{ gap: 8 }}>
        <Type variant="eyebrow" color={colors.secondary}>
          {(topic
            ? t('cards.discoverTopic', { topic: topicLabel(topic, t) }).toUpperCase()
            : resultsMode && !all
              ? 'SEARCH / ' + name + (" " + t('cards.orEnglish'))
              : 'DISCOVER / ' + name
          ).toUpperCase()}
        </Type>
        <Type accessibilityRole="header" variant={resultsMode ? 'page' : 'display'}>
          {heading}
        </Type>
        {!focused && (
          <Type color={colors.secondary}>
            {all
              ? (t('cards.browseOurCurated') + " ") + name + ' vocabulary.'
              : 'Explore ' + name + (" " + t('cards.atYourOwnPace'))}
          </Type>
        )}
      </View>}
      <View
        style={{
          minHeight: 54,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          gap: 10,
          borderWidth: 1,
          borderRadius: 13,
          borderColor: focused ? colors.focus : colors.fieldBorder,
          backgroundColor: colors.surface,
        }}
      >
        <Icon name="search" tint={colors.secondary} />
        <TextInput
          ref={input}
          onPress={() => tap()}
          accessibilityLabel={(t('cards.search') + " ") + name + (" " + t('cards.orEnglish2'))}
          placeholder={(t('cards.search') + " ") + name + (" " + t('cards.orEnglish2'))}
          placeholderTextColor={colors.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={query}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChangeText={(value) => {
            setQuery(value);
            moveToStart();
          }}
          style={{
            flex: 1,
            minHeight: 52,
            fontSize: 15,
            fontFamily: fonts ? 'Inter' : undefined,
            color: colors.ink,
          }}
        />
        {(!!query || focused) && (
          <Control
            accessibilityLabel={query ? t('cards.clearSearch') : t('cards.closeSearch')}
            onPress={() => {
              if (query) {
                setQuery('');
                input.current?.focus();
              } else {
                input.current?.blur();
                Keyboard.dismiss();
                setFocused(false);
              }
              moveToStart();
            }}
            style={{ alignItems: 'center' }}
          >
            <Icon name="close" tint={colors.secondary} />
          </Control>
        )}
      </View>
      {resultsMode && (
        <>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Chip
              trigger={topicTrigger}
              label={topic ? topicLabel(topic, t) : t('cards.allTopics')}
              selected={!!topic}
              onPress={() => choosePanel('Topic')}
            />
            <Control
              ref={tierTrigger}
              accessibilityLabel={(t('cards.filterByTier') + " ") + (tier ? tierLabel(tier, t) : t('cards.allTiers'))}
              onPress={() => choosePanel('Tier')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                backgroundColor: tier ? colors.selected : colors.surface,
              }}
            >
              <Icon name="filter" tint={colors.secondary} />
              <Type variant="caption">{tier ? tierLabel(tier, t) : t('cards.allTiers')}</Type>
            </Control>
            {(topic || tier) && (
              <Chip
                label={t('cards.clearFilters')}
                onPress={() => {
                  setTopic(undefined);
                  setTier(undefined);
                  moveToStart();
                }}
              />
            )}
          </View>
          <Type variant="eyebrow" color={colors.secondary} accessibilityLiveRegion="polite">
            {results.length.toLocaleString('en-US')} {results.length === 1 ? t('cards.word') : t('cards.words')}
          </Type>
        </>
      )}
      {!resultsMode && (
        <>
          <DeckCard deck={decks[0]} featured />
          {units.map((unit) => (
            <ActionRow
              key={unit.unitId}
              title={t('cards.courseVocabulary')}
              detail={
                unitTitle(unit, locale) +
                ' · ' +
                reachedWords(language, unit.unitId, store.course.encounters(language)).length +
                (" " + t('cards.reached'))
              }
              onPress={() => router.push(courseWordsRoute(language, unit.unitId, 'discover'))}
            />
          ))}
          <View style={{ gap: 8, marginTop: 4 }}>
            <Type variant="eyebrow" color={colors.secondary}>{t('cards.handpickedCollections')}</Type>
            {decks.slice(1).map((deck) => (
              <DeckCard deck={deck} key={deck.deckId} />
            ))}
          </View>
          <Control
            accessibilityLabel={t('cards.allLanguageWords', { language: name })}
            onPress={() => openCatalogue()}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <Type variant="section">{t('cards.allLanguageWords', { language: name })}</Type>
            <Type variant="caption">{t('count.words', { count })}</Type>
          </Control>
          <Type variant="eyebrow" color={colors.secondary}>{t('cards.browseByTopic')}</Type>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {topics.map(([topic, count]) => (
              <Chip key={topic} label={t('cards.topicCount', { topic: topicLabel(topic, t), count })} onPress={() => openCatalogue(topic)} />
            ))}
          </View>
        </>
      )}
    </View>
  );
  return (
    <DiscoverPage>
      <FlatList
        ref={list}
        data={results}
        keyExtractor={(item) => item.wordId}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32, gap: 8 }}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <VocabularyRow item={item} inStudy={enrolled.has(item.wordId)} onOpen={openWord} />
        )}
        ListEmptyComponent={
          resultsMode ? (
            <View style={{ gap: 8, paddingVertical: 16 }}>
              <Type variant="title">{t('cards.noWordsFound')}</Type>
              <Type color={colors.secondary}>{t('cards.tryAnotherWordOrClearYourFilters')}</Type>
            </View>
          ) : undefined
        }
      />
      {panel && (
        <Sheet
          title={panel}
          description={
            panel === 'Topic' ? (t('cards.browseATopicIn') + " ") + name + '.' : t('cards.chooseAVocabularyTier')
          }
          onClose={closePanel}
        >
          {(panel === 'Topic'
            ? [[undefined, t('cards.allTopics')], ...topics.map(([topic, count]) => [topic, t('cards.topicCount', { topic: topicLabel(topic, t), count })])]
            : [[undefined, t('cards.allTiers')], ...possibleTiers.map((t) => [t, t])]
          ).map(([value, label]) => (
            <Chip
              key={label}
              label={label!}
              selected={(panel === 'Topic' ? topic : tier) === value}
              onPress={() => {
                if (panel === 'Topic') setTopic(value);
                else setTier(value as VocabularyTier | undefined);
                closePanel();
                moveToStart();
              }}
            />
          ))}
        </Sheet>
      )}
    </DiscoverPage>
  );
}
