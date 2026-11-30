import { Text, View, useWindowDimensions } from 'react-native';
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
export function Construction({
  ex,
  cp,
  act,
}: InteractionProps & { ex: Extract<Exercise, { kind: 'token_build' }> }) {
  const selected = cp.tokens!;
  const { colors } = useTheme();
  const label = (id: string) => ex.tokens.find((t) => t.id === id)!.text;
  function move(from: number, to: number) {
    const next = [...selected];
    next.splice(to, 0, next.splice(from, 1)[0]);
    act({ type: 'tokens', tokens: next });
  }
  return (
    <View style={{ gap: 12 }}>
      <Type variant="label">Your construction</Type>
      <View
        style={{
          padding: 12,
          borderWidth: 1,
          borderColor: colors.fieldBorder,
          borderRadius: 10,
          gap: 8,
        }}
      >
        {!selected.length && <Type color={colors.secondary}>Choose words from the bank.</Type>}
        {selected.map((id, i) => (
          <View
            key={id}
            style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}
          >
            <Control
              accessibilityLabel={'Remove ' + label(id)}
              disabled={cp.pending}
              onPress={() => act({ type: 'tokens', tokens: selected.filter((t) => t !== id) })}
              style={{ flexGrow: 1, maxWidth: '100%' }}
            >
              <Type variant="section">
                {ex.capitalizeFirst && i === 0 ? label(id).replace(/^./u, (first) => first.toUpperCase()) : label(id)}
              </Type>
            </Control>
            {!cp.pending && selected.length > 1 && (
              <>
                <Control
                  accessibilityLabel={'Move ' + label(id) + ' earlier'}
                  disabled={i === 0}
                  onPress={() => move(i, i - 1)}
                >
                  <Type>Earlier</Type>
                </Control>
                <Control
                  accessibilityLabel={'Move ' + label(id) + ' later'}
                  disabled={i === selected.length - 1}
                  onPress={() => move(i, i + 1)}
                >
                  <Type>Later</Type>
                </Control>
              </>
            )}
          </View>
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
}: InteractionProps & { ex: Matching; pendingPair?: string }) {
  const { width, fontScale } = useWindowDimensions(),
    { colors } = useTheme();
  const board = cp.board!;
  const page = boardPage(ex, cp, pendingPair);
  return (
    <View style={{ gap: 10 }}>
      <Type variant="caption">
        {board.resolved.length} of {ex.pairs.length} pairs resolved
      </Type>
      <View style={{ flexDirection: width / fontScale < 330 ? 'column' : 'row', gap: 10 }}>
        {(['left', 'right'] as const).map((side) => (
          <View key={side} style={{ flex: 1, gap: 6 }}>
            <Type variant="label">{side === 'left' ? 'Left' : 'Right'}</Type>
            {page[side].map((id) => {
              const pair = ex.pairs.find((p) => p[side] === id)!;
              const value = side === 'left' ? pair.leftText : pair.rightText;
              const selected = board.selected?.side === side && board.selected.id === id,
                resolved = board.resolved.includes(pair.id);
              const mark = value.match(/\*\*(.+?)\*\*/)?.[1];
              const status = resolved ? 'Matched' : selected ? 'Selected' : '';
              return (
                <Control
                  key={id}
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
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? colors.action : colors.fieldBorder,
                    borderRadius: 8,
                  }}
                >
                  <Type>{emphasis(value)}</Type>
                  {!!status && <Type variant="caption">{status}</Type>}
                </Control>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
