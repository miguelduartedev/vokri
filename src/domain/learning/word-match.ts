import { z } from 'zod';
import type { LearningLanguage } from '../languages';
import { comparable } from './personal';

export const matchLimit = 2500;
const index = z
  .int()
  .min(0)
  .max(matchLimit - 1);
const key = z.string().min(1).max(200);
const label = z.string().min(1).max(64);
const slots = z.array(index.nullable()).length(4);
const sides = ['left', 'right'] as const;
const tile = z.strictObject({ side: z.enum(sides), slot: z.int().min(0).max(3), pair: index });
export const matchConfigSchema = z
  .strictObject({
    source: z.enum(['learned', 'unit', 'personal', 'collection', 'combined']),
    unitId: key.optional(),
    collectionId: key.optional(),
    size: z.union([z.literal(10), z.literal(20), z.literal('all')]),
  })
  .refine((value) =>
    (value.source === 'unit') === !!value.unitId &&
    (value.source === 'collection') === !!value.collectionId,
  );
const pairSchema = z.strictObject({
  wordId: key,
  english: label,
  target: label,
  personalRevision: z.int().positive().optional(),
  translation: z.strictObject({ locale: z.enum(['sv', 'fi']), text: label }).optional(),
});
export const matchDeckSchema = z.strictObject({
  version: z.union([z.literal(1), z.literal(2)]),
  config: matchConfigSchema,
  pairs: z.array(pairSchema).min(4).max(matchLimit),
  opening: z.array(index).length(4),
});
const indices = z.array(index).max(matchLimit);
export const matchCheckpointSchema = z.strictObject({
  phase: z.enum(['first', 'revisit', 'summary']),
  dismissed: z.boolean(),
  left: slots,
  right: slots,
  selected: tile.nullable(),
  feedback: z
    .strictObject({
      kind: z.enum(['correct', 'incorrect']),
      first: tile,
      second: tile,
    })
    .nullable(),
  matched: indices,
  missed: indices,
  skipped: indices,
  revisit: z.strictObject({ queue: indices, matched: indices }).nullable(),
});
export type MatchConfig = z.infer<typeof matchConfigSchema>;
export type MatchPair = z.infer<typeof pairSchema>;
export type MatchDeck = z.infer<typeof matchDeckSchema>;
export type MatchCheckpoint = z.infer<typeof matchCheckpointSchema>;
export type MatchTile = z.infer<typeof tile>;
export type MatchRound = {
  id: string;
  languageId: LearningLanguage;
  revision: number;
  deck: MatchDeck;
  checkpoint: MatchCheckpoint;
};

const normalize = (text: string) =>
  comparable(text)
    .toLowerCase()
    .replace(/[.!?]+$/u, '')
    .replace(/[’‘]/gu, "'")
    .trim();
const terms = (text: string) =>
  text
    .split(/\s*(?:[;,/]|\bor\b)\s*/iu)
    .map(normalize)
    .filter(Boolean);
const glossKeys = (text: string) => {
  const full = normalize(text);
  // Compare explicit alternatives and common register/context annotations without
  // changing either of the labels the learner sees.
  const alternatives = [...terms(text), ...terms(text.replace(/\s*\([^()]*\)/gu, ''))];
  return new Set(
    [
      full,
      ...alternatives,
      ...alternatives.map((term) =>
        term
          .replace(/^(?:(?:a|an|the|to|casual|formal|polite)\s+)+/u, '')
          .replace(/\s+(?:on arrival|when leaving|in context)$/u, ''),
      ),
    ].filter(Boolean),
  );
};

export const matchGloss = (pair: MatchPair) => pair.translation?.text ?? pair.english;

function keysFor(pair: MatchPair, version: MatchDeck['version']) {
  const gloss = matchGloss(pair);
  const target = normalize(pair.target);
  const glosses = glossKeys(gloss);
  if (version === 2) {
    for (const component of gloss.split(/\s+(?:eller|tai|vai)\s+/iu)) {
      for (const key of glossKeys(component)) {
        glosses.add(key);
        glosses.add(key.replace(/^(?:en|ett|att)\s+/u, ''));
      }
    }
    glosses.delete('');
  }
  return { id: pair.wordId, target, glosses };
}
function compatibleKeys(a: ReturnType<typeof keysFor>, b: ReturnType<typeof keysFor>) {
  return (
    a.id !== b.id && a.target !== b.target && ![...b.glosses].some((key) => a.glosses.has(key))
  );
}

export function compatiblePair(a: MatchPair, b: MatchPair, version: MatchDeck['version'] = 2) {
  return compatibleKeys(keysFor(a, version), keysFor(b, version));
}

export function matchLabels(pair: MatchPair): MatchPair | undefined {
  const clean = (text: string) => comparable(text.replace(/\*\*/gu, ''));
  const english = clean(pair.english);
  const target = clean(pair.target);
  const fits = (value: string) =>
    value.length > 0 &&
    value.length <= 64 &&
    value.split(' ').length <= 6 &&
    !/[.!?]\s|[\r\n]/u.test(value);
  const sentence = /[.!?]$/u.test(target) && target.split(' ').length > 2;
  if (/[\r\n]/u.test(pair.english + pair.target) || sentence || !fits(english) || !fits(target))
    return;
  if (!pair.translation) return { ...pair, english, target };
  const text = clean(pair.translation.text);
  if (!fits(text) || /[\r\n]/u.test(pair.translation.text)) return;
  return { ...pair, english, target, translation: { ...pair.translation, text } };
}

export function deduplicatePairs(candidates: MatchPair[]) {
  const ids = new Set<string>();
  const equivalents = new Set<string>();
  return candidates.filter((pair) => {
    const equivalent = JSON.stringify([
      normalize(pair.target),
      [...new Set(terms(matchGloss(pair)))].sort(),
    ]);
    if (ids.has(pair.wordId) || equivalents.has(equivalent)) return false;
    ids.add(pair.wordId);
    equivalents.add(equivalent);
    return true;
  });
}

export function matchOpening(pairs: readonly MatchPair[]) {
  // At most four levels. The common path stops as soon as four compatible entries are found.
  const keys = pairs.map((pair) => keysFor(pair, 2));
  if (new Set(keys.map(({ target }) => target)).size < 4) return;

  // Identical gloss sets can contribute only one tile. Four distinct target
  // spellings per set suffice because the other slots can block at most three.
  const groups = new Map<string, Set<string>>();
  const choices = keys.flatMap(({ target, glosses }, i) => {
    const signature = JSON.stringify([...glosses].sort());
    const targets = groups.get(signature) ?? new Set<string>();
    if (targets.size === 4 || targets.has(target)) return [];
    targets.add(target);
    groups.set(signature, targets);
    return [i];
  });
  if (groups.size < 4) return;
  function find(start: number, picked: number[]): number[] | undefined {
    if (picked.length === 4) return picked;
    for (let i = start; i <= choices.length - (4 - picked.length); i++) {
      const candidate = choices[i];
      if (!picked.every((other) => compatibleKeys(keys[candidate], keys[other]))) continue;
      const result = find(i + 1, [...picked, candidate]);
      if (result) return result;
    }
  }
  return find(0, []);
}

export function shuffleMatch<T>(values: readonly T[], random: () => number) {
  const shuffled = [...values];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

const blank = (): (number | null)[] => [null, null, null, null];
const present = (slots: (number | null)[]) => slots.filter((value) => value !== null);
const pad = (values: number[]) => [...values, ...blank().slice(values.length)];
const distinct = (values: number[]) => [...new Set(values)];

export function beginMatch(pool: MatchPair[], config: MatchConfig, random: () => number) {
  const shuffled = shuffleMatch(pool, random);
  const start = matchOpening(shuffled);
  if (!start) return;
  const pairs = [
    ...start.map((i) => shuffled[i]),
    ...shuffled.filter((_, i) => !start.includes(i)),
  ].slice(0, config.size === 'all' ? matchLimit : config.size);
  const opening = [0, 1, 2, 3];
  const deck: MatchDeck = { version: 2, pairs, config, opening };
  const checkpoint: MatchCheckpoint = {
    phase: 'first',
    dismissed: false,
    left: shuffleMatch(opening, random),
    right: shuffleMatch(opening, random),
    selected: null,
    feedback: null,
    matched: [],
    missed: [],
    skipped: [],
    revisit: null,
  };
  return { deck, checkpoint };
}

function queue(round: Pick<MatchRound, 'deck' | 'checkpoint'>) {
  const { deck, checkpoint: cp } = round;
  const roster = cp.revisit?.queue ?? deck.pairs.map((_, i) => i);
  const resolved = new Set([...(cp.revisit?.matched ?? cp.matched), ...cp.skipped]);
  return roster.filter((id) => !resolved.has(id));
}

function refill(deck: MatchDeck, cp: MatchCheckpoint): MatchCheckpoint {
  const left = [...cp.left],
    right = [...cp.right];
  const active = present(left);
  const remaining = queue({ deck, checkpoint: cp });
  for (const id of remaining) {
    if (active.length === 4) break;
    if (
      active.includes(id) ||
      active.some((other) => !compatiblePair(deck.pairs[id], deck.pairs[other], deck.version))
    )
      continue;
    left[left.indexOf(null)] = id;
    right[right.indexOf(null)] = id;
    active.push(id);
  }
  return { ...cp, left, right, phase: remaining.length ? cp.phase : 'summary' };
}

export function settleMatch(round: MatchRound): MatchCheckpoint | undefined {
  const { deck, checkpoint: cp } = round;
  if (!cp.feedback) return;
  const { first, second, kind } = cp.feedback;
  if (kind === 'incorrect') return { ...cp, feedback: null };
  const left = [...cp.left],
    right = [...cp.right];
  const position = { [first.side]: first.slot, [second.side]: second.slot };
  left[position.left] = null;
  right[position.right] = null;
  // Prefer the two slots just vacated. Only pre-existing empty slots can also fill.
  const next = queue(round).find(
    (id) =>
      !left.includes(id) &&
      present(left).every((other) => compatiblePair(deck.pairs[id], deck.pairs[other], deck.version)),
  );
  if (next !== undefined) {
    left[position.left] = next;
    right[position.right] = next;
  }
  return refill(deck, { ...cp, left, right, feedback: null });
}

export function tapMatch(round: MatchRound, pressed: MatchTile): MatchCheckpoint | undefined {
  const cp = round.checkpoint;
  if (
    cp.phase === 'summary' ||
    cp.feedback?.kind === 'correct' ||
    cp[pressed.side][pressed.slot] !== pressed.pair
  )
    return;
  const first = cp.selected;
  if (!first || first.side === pressed.side) {
    const selected = first?.slot === pressed.slot ? null : pressed;
    return { ...cp, selected, feedback: null };
  }
  if (first.pair !== pressed.pair) {
    return {
      ...cp,
      missed: cp.phase === 'first' ? distinct([...cp.missed, first.pair, pressed.pair]) : cp.missed,
      feedback: { kind: 'incorrect', first, second: pressed },
    };
  }
  return {
    ...cp,
    selected: null,
    matched: cp.revisit ? cp.matched : [...cp.matched, pressed.pair],
    revisit: cp.revisit && { ...cp.revisit, matched: [...cp.revisit.matched, pressed.pair] },
    feedback: { kind: 'correct', first, second: pressed },
  };
}

export function removeStalePairs(round: MatchRound, stale: (pair: MatchPair) => boolean) {
  const { deck, checkpoint: cp } = round;
  if (cp.phase === 'summary' || cp.feedback?.kind === 'correct') return;
  const staleIds = queue(round).filter((i) => stale(deck.pairs[i]));
  if (!staleIds.length) return;
  const clear = (slots: (number | null)[]) =>
    slots.map((id) => (id !== null && staleIds.includes(id) ? null : id));
  const skipped = distinct([...cp.skipped, ...staleIds.filter((id) => !cp.matched.includes(id))]);
  const revisit = cp.revisit && {
    ...cp.revisit,
    queue: cp.revisit.queue.filter((id) => !staleIds.includes(id)),
  };
  return refill(deck, {
    ...cp,
    left: clear(cp.left),
    right: clear(cp.right),
    skipped,
    feedback: null,
    selected: cp.selected && !staleIds.includes(cp.selected.pair) ? cp.selected : null,
    revisit,
  });
}

export function beginMatchRevisit(
  round: MatchRound,
  stale: (pair: MatchPair) => boolean,
  random: () => number,
) {
  const { checkpoint: cp, deck } = round;
  if (cp.phase !== 'summary' || cp.revisit) return;
  const queue = shuffleMatch(
    cp.missed.filter((id) => cp.matched.includes(id) && !stale(deck.pairs[id])),
    random,
  );
  if (!queue.length) return;
  const next = refill(deck, {
    ...cp,
    phase: 'revisit',
    dismissed: false,
    left: blank(),
    right: blank(),
    revisit: { queue, matched: [] },
  });
  return {
    ...next,
    left: pad(shuffleMatch(present(next.left), random)),
    right: pad(shuffleMatch(present(next.right), random)),
  };
}
