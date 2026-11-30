import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { languages } from '../../domain/languages';
import { historyDetailRoute, type HistoryScope } from '../../navigation/destinations';
import { ReadingPage } from '../../ui/ReadingPage';
import { Control, Icon, Type } from '../../ui/primitives';
import { Sheet } from '../../ui/preferences';
import { useTheme } from '../../ui/theme';
import { useLearning } from '../provider';
import { activities, elapsedLabel, localDay, shiftDay } from './calendar';
import { DailyRows } from './Today';
import {
  accessibleBucket,
  buckets,
  civilDate,
  dateLabel,
  fullDate,
  goalLabel,
  inScope,
  lifetimeGrouping,
  rangeLabel,
  scaleMaximum,
  scopeName,
  type Grouping,
  type History,
} from './presentation';

const periods = { week: 'Week', month: 'Month', all: 'All time' } as const;
type Period = keyof typeof periods;
function useTime() {
  const store = useLearning();
  useSyncExternalStore(store.subscribe, store.getRevision);
  return { time: store.time, today: localDay(new Date(store.now())) };
}
function Totals({ h, scope }: { h: History; scope: HistoryScope }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Type variant="display">{elapsedLabel(h.milliseconds)}</Type>
      {scope === 'both' && (
        <Type color={colors.secondary}>
          {'Finnish ' + elapsedLabel(h.totals.fi) + ' · Swedish ' + elapsedLabel(h.totals.sv)}
        </Type>
      )}
    </View>
  );
}
function ActivityRows({ h }: { h: History }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderColor: colors.border, paddingTop: 16 }}>
      <Type variant="title" accessibilityRole="header">
        Time by activity
      </Type>
      {activities.map((a) => (
        <View
          key={a}
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <Type>{a[0].toUpperCase() + a.slice(1)}</Type>
          <Type>{elapsedLabel(h.activity[a])}</Type>
        </View>
      ))}
    </View>
  );
}
function GoalSummary({ h, scope }: { h: History; scope: HistoryScope }) {
  const { colors } = useTheme(),
    off = h.days.filter((d) => d.status === 'completed' && d.target === null).length;
  return (
    <View style={{ gap: 4, borderTopWidth: 1, borderColor: colors.border, paddingTop: 16 }}>
      <Type variant="title">Daily goals</Type>
      <Type>
        {h.goals.eligible
          ? (scope === 'both' ? 'Both languages reached' : scopeName(scope) + ' reached') +
            ' on ' +
            h.goals[scope] +
            ' of ' +
            h.goals.eligible +
            ' completed days with a goal.'
          : 'No completed days with an enabled goal in this period.'}
      </Type>
      {(off > 0 || h.days.some((d) => d.status === 'today')) && (
        <Type variant="caption" color={colors.secondary}>
          {[
            off ? off + (off === 1 ? ' day' : ' days') + ' with no goal' : '',
            h.days.some((d) => d.status === 'today') ? 'Today is still in progress.' : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </Type>
      )}
    </View>
  );
}
function Comparison({ h, scope, group }: { h: History; scope: HistoryScope; group: Grouping }) {
  const rows = buckets(h.days, group),
    max = scaleMaximum(rows, scope),
    ids = inScope(scope),
    { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions(),
    stack = width / fontScale < 310,
    [limit, show] = useState(24);
  const label = group === 'days' ? 'Day' : group === 'months' ? 'Month' : 'Dates';
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 10, paddingBottom: 6 }}>
        <Type variant="caption" style={{ flex: 1 }}>
          {label}
        </Type>
        {!stack &&
          ids.map((id) => (
            <Type variant="caption" key={id} style={{ flex: 1 }}>
              {languages[id].name}
            </Type>
          ))}
        <View style={{ width: 20 }} />
      </View>
      {rows.slice(0, limit).map((r) => {
        const short = r.day
          ? dateLabel(r.start, { weekday: 'short', day: 'numeric' })
          : group === 'months'
            ? dateLabel(r.start, { month: 'short', year: 'numeric' })
            : group === 'weeks'
              ? (r.start === r.end ? '' : Number(r.start.slice(-2)) + '–') +
                dateLabel(r.end, { day: 'numeric', month: 'short' })
              : rangeLabel(r.start, r.end);
        const unavailable = r.day?.status === 'untracked' || r.day?.status === 'future';
        const child =
          group === 'days'
            ? 'day'
            : group === 'weeks'
              ? 'days'
              : group === 'months'
                ? 'weeks'
                : 'months';
        return (
          <Control
            key={r.start}
            accessibilityLabel={accessibleBucket(r, scope)}
            disabled={unavailable}
            accessibilityState={{ disabled: unavailable }}
            onPress={() => router.push(historyDetailRoute(scope, r.start, r.end, child))}
            style={{
              borderTopWidth: 1,
              borderColor: colors.border,
              minHeight: 48,
              paddingVertical: 7,
              flexDirection: stack ? 'column' : 'row',
              alignItems: stack ? 'stretch' : 'center',
              gap: 8,
            }}
          >
            <Type variant="label" style={stack ? undefined : { flex: 1 }}>
              {short}
            </Type>
            {unavailable ? (
              <Type variant="caption" color={colors.secondary} style={{ flex: ids.length }}>
                {r.day?.status === 'future' ? 'Upcoming' : 'Before tracking'}
              </Type>
            ) : (
              ids.map((id) => (
                <View key={id} style={{ flex: stack ? undefined : 1, gap: 4 }}>
                  <Type variant="caption">
                    {(stack ? languages[id].name + ' · ' : '') + elapsedLabel(r.ms[id])}
                  </Type>
                  <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border }}>
                    <View
                      style={{
                        backgroundColor: id === 'fi' ? colors.action : colors.secondary,
                        width: `${max ? (r.ms[id] / max) * 100 : 0}%`,
                        height: 4,
                        borderRadius: 2,
                      }}
                    />
                  </View>
                </View>
              ))
            )}
            {!unavailable && <Icon name="right" tint={colors.secondary} />}
          </Control>
        );
      })}
      {rows.length > limit && (
        <Control onPress={() => show(limit + 24)}>
          <Type variant="label">Show more dates</Type>
        </Control>
      )}
    </View>
  );
}
export function LearningTime() {
  const { time, today } = useTime(),
    { colors } = useTheme(),
    [period, setPeriod] = useState<Period>('week'),
    [anchor, setAnchor] = useState<string>(),
    [scope, setScope] = useState<HistoryScope>('both'),
    [filter, setFilter] = useState(false);
  const h = time.history(period, anchor ?? today, today, scope),
    has = time.hasHistory(today);
  const group =
    period === 'week' ? 'days' : period === 'month' ? 'weeks' : lifetimeGrouping(h.start, h.end);
  const title =
    period === 'all'
      ? 'Since ' + fullDate(h.start)
      : period === 'month'
        ? dateLabel(h.start, { month: 'long', year: 'numeric' })
        : rangeLabel(h.start, h.end);
  return (
    <ReadingPage
      back="Your progress"
      fallback="/progress"
      onBack={() => router.dismissTo('/progress')}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <Type variant="display" accessibilityRole="header">
          Learning time.
        </Type>
        <Control
          accessibilityLabel={'Language filter, ' + scopeName(scope)}
          onPress={() => setFilter(true)}
          style={{
            paddingHorizontal: 14,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 22,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Type variant="label">{scopeName(scope)}</Type>
          <Icon name="down" />
        </Control>
      </View>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row' }}>
        {(Object.keys(periods) as Period[]).map((p) => (
          <Control
            key={p}
            accessibilityRole="tab"
            accessibilityState={{ selected: p === period }}
            onPress={() => {
              setPeriod(p);
              setAnchor(undefined);
            }}
            style={{
              flex: 1,
              alignItems: 'center',
              borderBottomWidth: p === period ? 3 : 1,
              borderColor: p === period ? colors.ink : colors.border,
            }}
          >
            <Type variant="label">{periods[p]}</Type>
          </Control>
        ))}
      </View>
      {!has ? (
        <View style={{ gap: 8 }}>
          <Type variant="title">No recorded learning time yet.</Type>
          <Type>
            History begins with measured study after time tracking became available. Your first
            study session will appear here.
          </Type>
          {h.coverageStart && (
            <Type variant="caption">Tracking since {fullDate(h.coverageStart)}</Type>
          )}
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {period !== 'all' && (
              <Control
                accessibilityLabel="Previous period"
                disabled={!h.coverageStart || h.start <= h.coverageStart}
                accessibilityState={{ disabled: !h.coverageStart || h.start <= h.coverageStart }}
                onPress={() => setAnchor(shiftDay(h.start, -1))}
              >
                <Icon name="back" />
              </Control>
            )}
            <Type
              variant="section"
              style={{ flex: 1, textAlign: period === 'all' ? 'left' : 'center' }}
            >
              {title}
            </Type>
            {period !== 'all' && (
              <Control
                accessibilityLabel="Next period"
                disabled={h.end >= today}
                accessibilityState={{ disabled: h.end >= today }}
                onPress={() => setAnchor(shiftDay(h.end, 1))}
              >
                <Icon name="right" />
              </Control>
            )}
          </View>
          {h.end >= today && (
            <Type variant="caption">Through {fullDate(today)} · Today in progress</Type>
          )}
          <Totals h={h} scope={scope} />
          {!h.milliseconds && <Type>No recorded time for this selection.</Type>}
          <Comparison key={period + h.start + scope} h={h} scope={scope} group={group} />
          <GoalSummary h={h} scope={scope} />
          <ActivityRows h={h} />
        </>
      )}
      {filter && (
        <Sheet
          title="Language filter"
          description="Choose the learning time to display."
          onClose={() => setFilter(false)}
        >
          {(['both', 'fi', 'sv'] as const).map((id) => (
            <Control
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: id === scope }}
              onPress={() => {
                setScope(id);
                setFilter(false);
              }}
            >
              <Type variant="label">{scopeName(id)}</Type>
            </Control>
          ))}
        </Sheet>
      )}
    </ReadingPage>
  );
}
export function HistoryDetail() {
  const { time, today } = useTime(),
    { scope, start, end, level } = useLocalSearchParams();
  if (
    (scope !== 'both' && scope !== 'fi' && scope !== 'sv') ||
    !civilDate(start) ||
    !civilDate(end) ||
    start > end ||
    end > today ||
    (level !== 'day' && level !== 'days' && level !== 'months' && level !== 'weeks') ||
    (level === 'day' && start !== end)
  )
    return <Redirect href="/learning-time" />;
  const day = level === 'day',
    h = time.history(day ? 'day' : 'all', start, today, scope, { start, end });
  if (!h.days.length || h.start !== start || h.days.every((d) => d.status === 'untracked'))
    return <Redirect href="/learning-time" />;
  const d = h.days[0];
  return (
    <ReadingPage back="Learning time" fallback="/learning-time">
      <View style={{ gap: 6 }}>
        <Type variant="eyebrow">
          {day ? dateLabel(start, { weekday: 'long' }).toUpperCase() : 'RECORDED PERIOD'}
        </Type>
        <Type variant="page" accessibilityRole="header">
          {day ? fullDate(start) : rangeLabel(start, end)}
        </Type>
        <Type>{scope === 'both' ? 'Both languages' : scopeName(scope)}</Type>
      </View>
      <Totals h={h} scope={scope} />
      {day ? (
        <>
          {d.target !== null && <Type>{goalLabel(d, scope)}.</Type>}
          <Type variant="caption">
            {d.target === null
              ? 'Daily goal off'
              : 'Target that day · ' + d.target + ' min per language'}
          </Type>
          <DailyRows totals={d.ms} target={d.target} ids={inScope(scope)} />
        </>
      ) : (
        <>
          <Comparison
            h={h}
            scope={scope}
            group={level === 'months' ? 'months' : level === 'weeks' ? 'weeks' : 'days'}
          />
          <GoalSummary h={h} scope={scope} />
        </>
      )}
      <ActivityRows h={h} />
    </ReadingPage>
  );
}
