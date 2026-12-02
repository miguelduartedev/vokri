import { useRef, useState } from 'react';
import {
  Animated,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutRectangle,
} from 'react-native';
import {
  boardPage,
  type Checkpoint,
  type Exercise,
  type Matching,
} from '../domain/course/interaction';
import { Button, Control, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import type { CourseAction } from '../learning/course-store';

export function emphasis(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') ? (
      <Text key={index} style={{ fontWeight: '700', textDecorationLine: 'underline' }}>
        {part.slice(2, -2)}
      </Text>
    ) : (
      part
    ),
  );
}
type InteractionProps = { cp: Checkpoint; act: (action: CourseAction) => void };
function SelectedTile({
  text,
  index,
  count,
  disabled,
  onRemove,
  onMove,
  onDrop,
  onDragChange,
  onLayout,
}: {
  text: string;
  index: number;
  count: number;
  disabled: boolean;
  onRemove: () => void;
  onMove: (to: number) => void;
  onDrop: (dx: number, dy: number) => void;
  onDragChange: (dragging: boolean) => void;
  onLayout: (layout: LayoutRectangle) => void;
}) {
  const { colors } = useTheme();
  const [offset] = useState(() => new Animated.ValueXY());
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  function displacement(event: GestureResponderEvent) {
    const { pageX, pageY } = event.nativeEvent;
    return start.current
      ? { x: pageX - start.current.x, y: pageY - start.current.y }
      : { x: 0, y: 0 };
  }
  function finish() {
    start.current = null;
    offset.setValue({ x: 0, y: 0 });
    setDragging(false);
    onDragChange(false);
  }

  return (
    <Animated.View
      onLayout={(event) => onLayout(event.nativeEvent.layout)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        maxWidth: '100%',
        backgroundColor: colors.selected,
        borderColor: dragging ? colors.action : colors.fieldBorder,
        borderWidth: 1,
        borderRadius: 8,
        zIndex: dragging ? 1 : 0,
        transform: offset.getTranslateTransform(),
      }}
    >
      <Control
        accessibilityLabel={'Remove ' + text}
        accessibilityValue={{ text: index + 1 + ' of ' + count }}
        accessibilityActions={[
          ...(!disabled && index > 0 ? [{ name: 'earlier', label: 'Move earlier' }] : []),
          ...(!disabled && index < count - 1 ? [{ name: 'later', label: 'Move later' }] : []),
        ]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (disabled) return;
          if (nativeEvent.actionName === 'earlier' && index > 0) onMove(index - 1);
          if (nativeEvent.actionName === 'later' && index < count - 1) onMove(index + 1);
        }}
        disabled={disabled}
        onPress={onRemove}
        style={{ flexShrink: 1, paddingHorizontal: 10, paddingVertical: 6 }}
      >
        <Type variant="label" color={colors.onSelected}>
          {text}
        </Type>
      </Control>
      {!disabled && count > 1 && (
        <View
          onStartShouldSetResponder={() => true}
          onResponderGrant={(event) => {
            start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
            setDragging(true);
            onDragChange(true);
          }}
          onResponderMove={(event) => offset.setValue(displacement(event))}
          onResponderRelease={(event) => {
            const { x, y } = displacement(event);
            finish();
            if (Math.hypot(x, y) >= 10) onDrop(x, y);
          }}
          onResponderTerminate={finish}
          onResponderTerminationRequest={() => false}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            minWidth: 44,
            alignSelf: 'stretch',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Type color={colors.onSelected}>⠿</Type>
        </View>
      )}
    </Animated.View>
  );
}

export function Construction({
  ex,
  cp,
  act,
  onDragChange,
}: InteractionProps & {
  ex: Extract<Exercise, { kind: 'token_build' }>;
  onDragChange: (dragging: boolean) => void;
}) {
  const selected = cp.tokens!;
  const layouts = useRef(new Map<string, LayoutRectangle>());
  const { colors } = useTheme();
  const label = (id: string) => ex.tokens.find((t) => t.id === id)!.text;
  function move(from: number, to: number) {
    if (from === to) return;
    const next = [...selected];
    next.splice(to, 0, next.splice(from, 1)[0]);
    act({ type: 'tokens', tokens: next });
  }
  function drop(from: number, dx: number, dy: number) {
    const origin = layouts.current.get(selected[from]);
    if (!origin) return;
    const x = origin.x + origin.width / 2 + dx;
    const y = origin.y + origin.height / 2 + dy;
    let to = from;
    let distance = Math.hypot(dx, dy);
    selected.forEach((id, i) => {
      const tile = layouts.current.get(id);
      if (!tile) return;
      const next = Math.hypot(x - tile.x - tile.width / 2, y - tile.y - tile.height / 2);
      if (next < distance) {
        to = i;
        distance = next;
      }
    });
    move(from, to);
  }
  return (
    <View style={{ gap: 12 }}>
      <Type variant="label">Your construction</Type>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 8,
          padding: 8,
          borderWidth: 1,
          borderColor: colors.fieldBorder,
          borderRadius: 10,
        }}
      >
        {!selected.length && <Type color={colors.secondary}>Choose words from the bank.</Type>}
        {selected.map((id, i) => (
          <SelectedTile
            key={id}
            text={
              ex.capitalizeFirst && i === 0
                ? label(id).replace(/^./u, (first) => first.toUpperCase())
                : label(id)
            }
            index={i}
            count={selected.length}
            disabled={cp.pending}
            onRemove={() => act({ type: 'tokens', tokens: selected.filter((t) => t !== id) })}
            onMove={(to) => move(i, to)}
            onDrop={(dx, dy) => drop(i, dx, dy)}
            onDragChange={onDragChange}
            onLayout={(rect) => {
              layouts.current.set(id, rect);
            }}
          />
        ))}
      </View>
      <Type variant="label">Word bank</Type>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {cp.order
          .filter((id) => !selected.includes(id))
          .map((id) => (
            <View key={id} style={{ maxWidth: '100%' }}>
              <Button
                label={label(id)}
                accessibilityLabel={'Add ' + label(id)}
                variant="secondary"
                disabled={cp.pending}
                onPress={() => act({ type: 'tokens', tokens: [...selected, id] })}
              />
            </View>
          ))}
      </View>
    </View>
  );
}
export function MatchBoard({
  ex,
  cp,
  act,
  pendingPair,
  incorrect,
}: InteractionProps & {
  ex: Matching;
  pendingPair?: string;
  incorrect?: { first: { side: 'left' | 'right'; id: string }; second: string | null };
}) {
  const { width, fontScale } = useWindowDimensions(),
    { colors, dark } = useTheme();
  const board = cp.board!;
  const page = boardPage(ex, cp, pendingPair);
  return (
    <View style={{ gap: 10 }}>
      <Type variant="caption" accessibilityLiveRegion="polite">
        {board.resolved.length} of {ex.pairs.length} pairs resolved
      </Type>
      <View style={{ flexDirection: width / fontScale < 330 ? 'column' : 'row', gap: 10 }}>
        {(['left', 'right'] as const).map((side) => (
          <View key={side} style={{ flex: 1, gap: 6 }}>
            {page[side].map((id) => {
              const pair = ex.pairs.find((p) => p[side] === id)!;
              const value = side === 'left' ? pair.leftText : pair.rightText;
              const selected = board.selected?.side === side && board.selected.id === id,
                resolved = board.resolved.includes(pair.id);
              const mark = value.match(/\*\*(.+?)\*\*/)?.[1];
              const missed =
                incorrect &&
                (incorrect.first.side === side ? incorrect.first.id : incorrect.second) === id;
              const status = resolved
                ? 'Matched'
                : missed
                  ? 'Incorrect pair'
                  : selected
                    ? 'Selected'
                    : '';
              return (
                <View key={id} style={{ opacity: resolved ? 0.52 : 1 }}>
                  <Control
                    haptic="action"
                    accessibilityLabel={[
                      side,
                      value.replace(/\*\*/g, ''),
                      mark && 'highlighted ' + mark,
                      status,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    accessibilityState={{ selected, disabled: resolved || cp.pending }}
                    disabled={resolved || cp.pending}
                    onPress={() => act({ type: 'endpoint', endpoint: { side, id } })}
                    style={{
                      padding: 10,
                      borderWidth: 2,
                      borderColor: missed
                        ? dark
                          ? '#DE9D8F'
                          : '#9A4939'
                        : selected
                          ? colors.action
                          : colors.fieldBorder,
                      backgroundColor: selected ? colors.selected : undefined,
                      borderRadius: 8,
                    }}
                  >
                    <Type
                      color={selected ? colors.onSelected : undefined}
                      style={{ textAlign: 'center' }}
                    >
                      {emphasis(value)}
                    </Type>
                  </Control>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
