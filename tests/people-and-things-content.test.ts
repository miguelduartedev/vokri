import { readFileSync } from 'node:fs';
import {
  courseLessons,
  courseUnits,
  introductionForms,
  packageRevision,
  reviewBank,
  unitLessons,
} from '@/domain/course';
import { validateUnit } from '@/domain/course/schema';
import { evaluate } from '@/domain/course/interaction';
import { getVocabularyItem } from '@/domain/vocabulary/registry';
import content from '@/content/course/fi-people-and-things.json';

const units = unitLessons('fi', content.unitId);
const source = readFileSync(content.source.manuscript, 'utf8');
const records = [
  ...source.matchAll(
    /^\*\*([A-ER]\d\d) — `([^`]+)`\*\* · `([^`]+)` · ([^\n]+)\n([\s\S]+?)(?=\n\s*\n)/gm,
  ),
];
const all = [...units.flatMap((u) => u.lesson.exercises), ...reviewBank('fi', content.unitId)];
const ids = (s: string) => [...s.matchAll(/`((?:vocab|phrase|grammar)\.[^`]+)`/g)].map((m) => m[1]);
const quoted = (s: string) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
function field(record: string, name: string) {
  return new RegExp('\\*\\*(?:' + name + '):\\*\\* (.+)').exec(record)![1].trim();
}

it('keeps both Hello packages intact and orders stages, units, lessons and recovery revisions', () => {
  const fi = courseLessons('fi'),
    sv = courseLessons('sv');
  expect(courseUnits('fi').map((u) => u.unitId)).toEqual(['unit.hello', content.unitId, 'unit.everyday-actions', 'unit.where-are-you', 'unit.food-and-quantities', 'unit.daily-life', 'unit.people-and-descriptions', 'unit.getting-around', 'unit.fi-ext-verbs', 'unit.fi-ext-housing', 'unit.fi-ext-shopping', 'unit.fi-ext-dates', 'unit.fi-ext-past', 'unit.fi-ext-visits', 'unit.fi-ext-work', 'unit.fi-ext-arrangements']);
  expect(courseUnits('sv').map((u) => u.unitId)).toEqual([
    'unit.first-meetings',
    'unit.personal-profiles', 'unit.belongings', 'unit.daily-timetable', 'unit.cafe-and-market', 'unit.leisure-plans', 'unit.finished-events', 'unit.people-close-to-me', 'unit.then-and-now', 'unit.choosing-goods', 'unit.sharing-experiences', 'unit.weather-and-dates', 'unit.transport-choices', 'unit.route-changes', 'unit.public-notices', 'unit.keeping-in-touch', 'unit.food-preferences', 'unit.restaurant-requests', 'unit.working-day', 'unit.work-history', 'unit.shared-occasions', 'unit.invitation-replies', 'unit.small-talk', 'unit.study-and-work-plans',
  ]);
  expect([fi.length, sv.length, packageRevision('fi'), packageRevision('sv')]).toEqual([
    86, 124, 13, 17,
  ]);
  for (const lessons of [fi, sv]) {
    lessons.forEach((u, i) => {
      validateUnit(u);
      expect(u.stageId).toBe(i < 46 ? 'stage.a1-foundations'
        : u.language === 'fi' || i < 80 ? 'stage.a1-everyday' : 'stage.a2-confidence');
      const correctedPossessionLesson = u.lesson.id === 'lesson.people-and-descriptions.people-close-to-you';
      expect(u.source.contentRevision).toBe(!i || correctedPossessionLesson ? 2 : 1);
      expect(u.lesson.compatibleRecoveryRevision).toBe(correctedPossessionLesson ? 1 : undefined);
      expect(u.lesson.prerequisites).toEqual(i ? [lessons[i - 1].lesson.id] : []);
    });
  }
  expect(
    units.map((u) => [
      u.lesson.steps.filter((s) => s.required).length,
      u.lesson.steps.length,
      u.lesson.exercises.length,
    ]),
  ).toEqual([
    [17, 18, 11],
    [19, 20, 13],
    [20, 20, 13],
    [13, 13, 9],
    [16, 16, 16],
  ]);
  expect([...fi.slice(0, 46), ...sv].flatMap((u) => u.lesson.steps)).toHaveLength(1902);
  expect([...fi.slice(0, 46), ...sv].flatMap((u) => u.lesson.exercises)).toHaveLength(1671);
  expect(
    units.reduce(([a, b], u) => [a + u.lesson.minutes[0], b + u.lesson.minutes[1]], [0, 0]),
  ).toEqual([41, 61]);
  expect(reviewBank('fi')).toHaveLength(67);
  expect(all.map((e) => e.id)).toEqual(records.map((m) => m[2]));
  const route = units.flatMap((u) => u.lesson.exercises);
  expect(
    ['multiple_choice', 'text_input', 'token_build', 'transform', 'matching'].map(
      (k) => route.filter((e) => e.kind === k).length,
    ),
  ).toEqual([19, 29, 6, 3, 5]);
  expect(route.flatMap((e) => (e.kind === 'matching' ? [e.pairs.length] : []))).toEqual([
    3, 4, 4, 3, 2,
  ]);
  expect(route.reduce((n, e) => n + (e.kind === 'matching' ? e.pairs.length : 1), 0)).toBe(73);
});

it('preserves each manuscript step, teaching passage, optional note placement and checkpoint child', () => {
  const sections = source.split(/\n## Lesson 2\.\d — /).slice(1);
  const prose = (v: string) => v.replace(/[\s*“”"—]/g, '');
  units.forEach(({ lesson }, i) => {
    const section = sections[i].split('### Fully authored exercises')[0];
    const rows = [...section.matchAll(/^\| \d+ \| `([^`]+)` \| `([^`]+)` \| (.*?) \| (.*?) \|$/gm)];
    const required = lesson.steps.filter((s) => s.required);
    expect(rows).toHaveLength(required.length);
    rows.forEach(([, suffix, kind, copy, targets], j) => {
      const step = required[j];
      expect(step.id).toBe(lesson.id.replace('lesson.', 'step.') + '.' + suffix);
      expect(step.kind).toBe(kind);
      if ('blocks' in step) {
        expect(prose(step.blocks.flatMap((b) => [b.text, b.translation ?? '']).join(' '))).toBe(
          prose(copy),
        );
        expect(step.encounters).toEqual(
          expect.arrayContaining(quoted(targets).map((t) => (t.includes('.') ? t : 'vocab.' + t))),
        );
      } else {
        const expected = (copy.match(/[A-E]\d\d/g) ?? []).map(
          (tag) => records.find((m) => m[1] === tag)![2],
        );
        expect(step.kind === 'exercise' ? [step.exerciseId] : step.children).toEqual(expected);
      }
    });
    for (const step of lesson.steps.filter((s) => !s.required)) {
      expect(step.kind).toBe('spoken_note');
      if (step.kind !== 'spoken_note') throw Error(step.id);
      expect(section).toContain(step.blocks[0].text);
      expect(lesson.steps[lesson.steps.indexOf(step) - 1].id.split('.').at(-1)).toBe(
        i === 0 ? 'compare-contexts' : 'recognise-han',
      );
      expect(step.encounters).toEqual([]);
      expect(step.linked).toEqual(
        i === 0 ? ['spoken.tama-taa', 'spoken.tuo-toi'] : ['spoken.han-se-colloquial'],
      );
    }
  });
});

it.each(records.map((m) => [m[1], m] as const))(
  'preserves the authored %s record, feedback, constituents and target contract',
  (_, m) => {
    const [, tag, id, kind, meta, body] = m;
    const e = all.find((x) => x.id === id)!;
    const answer = field(body, 'Answer'),
      incorrect = field(body, 'Incorrect(?: feedback)?'),
      near = field(body, 'Near feedback');
    expect(e.kind).toBe(kind);
    expect(meta).toContain(e.demand);
    expect(e.prompt).toBe(field(body, 'Prompt'));
    const stimulus = field(body, 'Stimulus').replace(/^`|`$/g, '');
    expect(e.stimulus).toBe(
      ['No separate stimulus.', 'The prompt alone.'].includes(stimulus) ? null : stimulus,
    );
    expect(e.hint).toBeNull();
    expect(e.linked).toEqual(
      ids(body.split(/\*\*Linked(?: targets)?:\*\*/)[1].split('**Scored')[0]),
    );
    expect(e.scored).toEqual(
      ids(body.split(/\*\*Scored(?: targets)?:\*\*/)[1].split('**Review')[0]),
    );
    expect(e.reviewCandidate).toBe(field(body, 'Review eligible').startsWith('yes'));
    expect(e.feedback.correct).toBe(field(body, 'Correct(?: feedback)?'));
    expect(e.feedback.notSure).toBe(field(body, 'Not sure'));
    if (!incorrect.startsWith('`')) expect(e.feedback.other).toBe(incorrect);
    else
      for (const [id, msg] of Object.entries(e.feedback.specific))
        expect(incorrect).toContain('`' + id + '`: ' + msg);
    expect(Object.keys(e.feedback.near ?? {})).toEqual(near.startsWith('`') ? quoted(near) : []);
    for (const feedback of Object.values(e.feedback.near ?? {})) expect(near).toContain(feedback);
    if (e.kind === 'multiple_choice') {
      expect(e.accepted).toEqual(quoted(answer).slice(-1));
      expect(e.choices.map((c) => '`' + c.id + '` ' + c.text).join(' · ')).toBe(
        answer.slice(answer.indexOf('`'), answer.lastIndexOf('. ')).replace(/ \(shuffle\)$/, ''),
      );
      expect(Object.keys(e.feedback.specific).sort()).toEqual(
        e.choices
          .map((c) => c.id)
          .filter((c) => !e.accepted.includes(c))
          .sort(),
      );
    } else if (e.kind === 'matching') {
      expect(e.pairs.map((p) => [p.leftText, p.rightText, p.target])).toEqual(
        [...answer.matchAll(/\*\*([^*]+)\*\* ↔ \*\*([^*]+)\*\* [^`]*`([^`]+)`/g)].map((m) =>
          m.slice(1),
        ),
      );
    } else {
      expect(e.accepted).toEqual(quoted(answer));
      if (e.kind === 'token_build') {
        expect(answer).toContain(': ' + e.tokens.map((t) => t.text).join(' / '));
        const joined = e.sequences[0]
          .map((id) => e.tokens.find((t) => t.id === id)!.text)
          .join(' ');
        expect(joined.replace(/[?.!]$/, '')).toBe(e.accepted[0].replace(/[?.!]$/, ''));
      }
    }
    if (tag.startsWith('R')) {
      const index = [1, 1, 1, 1, 2, 2, 4, 1, 4][Number(tag.slice(1)) - 1];
      expect(e.lessonId).toBe(units[index].lesson.id);
      expect(e.eligibility).toEqual([
        'originating_encounter',
        'source_lesson_attempted',
        'approved_editorial_state',
        'selected_due_target',
      ]);
    }
  },
);

it('binds 24 scoped lemmas, six phrases and five grammar concepts to authored introductions and senses', () => {
  const expected = [
    'ei se han tama tuo mika kuka puhua asua ihminen mies nainen lapsi suomalainen kieli suomi englanti',
    'me te he ystava miten hyvin maa',
  ];
  for (const [i, role] of ['production', 'recognition'].entries())
    expect(content.vocabulary.filter((w) => w.role === role).map((w) => w.wordId)).toEqual(
      expected[i].split(' ').map((t) => 'vocab.' + t),
    );
  expect(content.phrases).toHaveLength(6);
  expect(content.concepts.filter((c) => c.id.startsWith('grammar.'))).toHaveLength(5);
  const forms = units.flatMap((u) =>
    u.lesson.steps.flatMap((s) =>
      introductionForms(u, s).map((f) => ({ ...f, step: s.id.split('.').at(-1) })),
    ),
  );
  for (const w of content.vocabulary) {
    expect(getVocabularyItem({ languageId: 'fi', wordId: w.wordId })).toBeDefined();
    expect(forms.some((f) => f.target === w.wordId)).toBe(true);
    if (w.role === 'recognition')
      expect(
        all
          .filter((e) => e.scored.includes(w.wordId))
          .every((e) => e.kind === 'multiple_choice' || e.kind === 'matching'),
      ).toBe(true);
  }
  expect(
    forms.filter((f) => f.target === 'vocab.suomi').map((f) => [f.form, f.step, f.role]),
  ).toEqual([
    ['suomi', 'language-names', 'production'],
    ['Suomi', 'language-names', 'recognition'],
    ['suomea', 'puhun-language', 'production'],
    ['Suomessa', 'living-chunk', 'production'],
  ]);
  expect(forms.filter((f) => f.target === 'vocab.ei').map((f) => [f.form, f.role])).toEqual([
    ['ei', 'production'],
    ['en', 'production'],
    ['et', 'recognition'],
    ['ei', 'recognition'],
  ]);
  expect(
    forms.filter((f) => f.target === 'phrase.puhutko-suomea').map((f) => [f.step, f.role]),
  ).toEqual([
    ['hear-the-question', 'recognition'],
    ['question-patterns', 'production'],
  ]);
  expect(
    units[4].lesson.steps.find((s) => 'promotions' in s && s.promotions?.length),
  ).toMatchObject({ promotions: ['phrase.puhutko-suomea'] });
});

it('retains bounded N1 answers, contextual corrections and the actual response modality', () => {
  function score(lesson: number, n: number, raw: string, help = false) {
    const l = units[lesson - 1].lesson,
      e = l.exercises[n - 1];
    return evaluate(l, e, 1, e.id, raw, help);
  }
  for (const [l, n, inputs] of [
    [3, 12, ['Puhun suomea.', 'Minä puhun suomea!']],
    [4, 5, ['Asun Suomessa.']],
    [5, 3, ['Puhutko suomea?']],
    [5, 5, ['En puhu suomea.', 'Minä en puhu suomea.']],
  ] as const)
    for (const raw of inputs) expect(score(l, n, raw).classification).toBe('accepted');
  for (const [l, n, raw] of [
    [1, 6, 'tama'],
    [3, 12, 'puhun suomi'],
    [4, 5, 'asun suomea'],
    [5, 3, 'puhunko suomea'],
    [5, 5, 'en puhun suomea'],
  ] as const)
    expect(score(l, n, raw)).toMatchObject({
      classification: 'near',
      feedback: units[l - 1].lesson.exercises[n - 1].feedback.near![raw],
    });
  expect(score(2, 9, 'mikä').classification).toBe('conflict');
  expect(score(5, 3, 'Puhutko suomea?').modality).toBe('cued_retrieval');
  expect(score(5, 14, 'Puhutko suomea?').modality).toBe('independent_retrieval');
  expect(score(2, 4, 'ihminen').modality).toBe('cued_retrieval');
  expect(score(3, 12, 'puhunsuomea').classification).toBe('unresolved');
  expect(score(3, 12, 'puhun suomea').observations.map((o) => o.target)).toEqual([
    'phrase.puhun-language',
  ]);
  expect(score(5, 5, 'En puhu suomea.', true).modality).toBe('supported_production');
});
