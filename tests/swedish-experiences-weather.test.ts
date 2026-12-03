import { learningStepWithoutPresentationIds } from './course-fixture';
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, introductionForms, unitLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

const titles = {
  'sharing-experiences': 'experiences-and-memories',
  'weather-and-dates': 'weather-and-dates',
} as const;
const allocation = parse(readFileSync('docs/curriculum/swedish/vocabulary/a1_extension_vocabulary_occurrences.csv'), { columns: true }) as {
  unitId: string; lessonId: string; wordId: string; role: string; forms: string; sense: string;
}[];

it.each([
  ['sharing-experiences', { P: 4, R: 3, M: 1, F: 9, G: 1, N: 1 }, 66],
  ['weather-and-dates', { P: 14, R: 4, F: 1 }, 64],
] as const)('reconciles %s manuscript, playable order and exact form roles', (key, counts, time) => {
  const title = titles[key];
  const lessons = unitLessons('sv', 'unit.' + key);
  expect(lessons).toHaveLength(5);
  expect(lessons.reduce((mins, u) => mins + u.lesson.minutes[0], 0)).toBe(time);
  const pkg = JSON.parse(readFileSync('src/content/course/sv-' + title + '.json', 'utf8'));
  const authored = Array.from(readFileSync(pkg.source.manuscript, 'utf8').matchAll(/^~~~json\n(.*)\n~~~$/gm), ([, row]) => JSON.parse(row));
  const { lessons: records, ...metadata } = pkg;
  expect(authored.shift()).toEqual(metadata);
  for (const { steps, exercises, ...header } of records) {
    expect(authored.shift()).toEqual(header);
    for (const step of steps) {
      expect(authored.shift()).toEqual(learningStepWithoutPresentationIds(step));
      const uses: string[] = step.exerciseId ? [step.exerciseId] : [...step.children ?? [], ...step.parallel ?? []];
      for (const id of uses) expect(authored.shift()).toEqual(exercises.find((e: { id: string }) => e.id === id));
    }
  }
  expect(authored).toEqual([]);

  const all = courseLessons('sv');
  const actual: string[] = [];
  const productive = new Set<string>();
  for (const unit of all.slice(0, all.indexOf(lessons.at(-1)!) + 1)) {
    const inside = unit.unitId === 'unit.' + key;
    if (inside) {
      validateUnit(unit);
      expect(unit.lesson.prerequisites).toEqual([all[all.indexOf(unit) - 1].lesson.id]);
    }
    for (const step of unit.lesson.steps) {
      for (const form of introductionForms(unit, step)) {
        if (!form.target.startsWith('sv-')) continue;
        if (form.role === 'production') productive.add(form.target + '|' + form.form);
        if (inside) actual.push([unit.lesson.id, form.target, form.role, form.form, form.sense].join('|'));
      }
      if (!inside) continue;
      const uses = step.kind === 'exercise' ? [step.exerciseId] :
        step.kind === 'checkpoint' ? [...step.children, ...step.parallel ?? []] : [];
      for (const id of uses) {
        const ex = unit.lesson.exercises.find((e) => e.id === id)!;
        if (ex.kind === 'text_input' && ex.scoredForm)
          expect(productive.has(ex.scored[0] + '|' + ex.scoredForm)).toBe(true);
        expect(ex.reviewCandidate).toBe(false);
      }
    }
  }
  const exact = allocation.filter((r) => r.unitId === 'unit.' + key && 'PRMFGN'.includes(r.role));
  expect(exact.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.role]: (acc[r.role] ?? 0) + 1 }), {})).toEqual(counts);
  expect(actual.sort()).toEqual(exact.flatMap((r) => r.forms.split(' | ').map((form) =>
    [r.lessonId, r.wordId, 'PMFN'.includes(r.role) ? 'production' : 'recognition', form, r.sense].join('|'),
  )).sort());
});

function grade(unit: keyof typeof titles, key: string, raw: string | null, prior = false) {
  const id = 'ex.' + unit + '.' + key;
  const u = unitLessons('sv', 'unit.' + unit).find((lesson) => lesson.lesson.exercises.some((e) => e.id === id))!;
  return evaluate(u.lesson, u.lesson.exercises.find((e) => e.id === id)!, 1, id, raw, prior);
}

it('keeps experience, perfect form, dated facts and support independent', () => {
  const unit = 'sharing-experiences';
  expect(grade(unit, 'experience-ask-read', 'Läst boken?').dimensions)
    .toMatchObject({ 'Question purpose': 'demonstrated', 'Perfect group': 'unverified' });
  expect(grade(unit, 'experience-ask-read', 'Har du läser boken?').classification).toBe('near');
  expect(grade(unit, 'experience-ask-read', 'Har du last boken?').classification).toBe('unresolved');
  expect(grade(unit, 'status-new-message', 'Det är klart.').dimensions)
    .toMatchObject({ Status: 'demonstrated', 'Perfect group': 'unverified' });
  expect(grade(unit, 'status-adverb-probe', 'Jag inte har gjort det.').dimensions)
    .toEqual({ 'Negative meaning': 'demonstrated', 'Adverb position': 'difficulty' });
  expect(grade(unit, 'memory-primary-report', 'Liv skrev i går.').dimensions)
    .toMatchObject({ Actor: 'difficulty', Event: 'demonstrated', Date: 'demonstrated', Preterite: 'demonstrated' });
  expect(grade(unit, 'memory-primary-report', 'Mira skrev.').dimensions?.Date).toBe('unverified');
  expect(grade(unit, 'memory-parallel-report', 'Bo har rest till Lund i går.').dimensions)
    .toMatchObject({ Event: 'demonstrated', Preterite: 'difficulty' });
  expect(grade(unit, 'memory-parallel-reply', 'b').modality).toBe('supported_recognition');
  expect(grade(unit, 'memory-primary-ask', null).assisted).toBe(true);
  expect(grade(unit, 'memory-primary-ask', 'Har du sett filmen?', true).modality).toBe('supported_production');
});

it('separates forecast, date components and location from exact written forms', () => {
  const unit = 'weather-and-dates';
  expect(grade(unit, 'forecast-gloss', 'a').modality).toBe('supported_recognition');
  expect(grade(unit, 'date-report', '2/6').dimensions)
    .toMatchObject({ Day: 'demonstrated', Month: 'demonstrated', Ordinal: 'unverified' });
  expect(grade(unit, 'date-report', '2 maj').dimensions)
    .toMatchObject({ Day: 'demonstrated', Month: 'difficulty' });
  expect(grade(unit, 'date-ordinal-andra', '2').classification).toBe('unresolved');
  expect(grade(unit, 'date-ordinal-andra', 'andra').observations[0].form).toBe('andra');
  expect(grade(unit, 'meeting-primary-confirm', 'Vi ses vid parken den andra juni kl. 18.00.').dimensions)
    .toMatchObject({ Confirmation: 'demonstrated', Ordinal: 'demonstrated' });
  expect(grade(unit, 'meeting-primary-confirm', 'Vi ses vid parken 2/6.').dimensions)
    .toMatchObject({ Place: 'demonstrated', Confirmation: 'demonstrated', Ordinal: 'unverified' });
  expect(grade(unit, 'meeting-parallel-confirm', 'Vi ses inne den tredje maj.').dimensions)
    .toMatchObject({ Day: 'demonstrated', Month: 'demonstrated', Place: 'difficulty' });
  expect(grade(unit, 'static-write-inside', 'Jag är inne.').classification).toBe('accepted');
  expect(grade(unit, 'endpoint-visit', 'Jag kommer till lokalen.').dimensions)
    .toMatchObject({ Destination: 'demonstrated', 'Directional word': 'unverified' });
  expect(grade(unit, 'endpoint-visit', 'Jag kommer hit.').dimensions)
    .toMatchObject({ Destination: 'difficulty', 'Directional word': 'difficulty' });
  expect(grade(unit, 'meeting-parallel-motion', 'Kan du komma här?').dimensions)
    .toMatchObject({ Destination: 'demonstrated', 'Directional word': 'difficulty' });
});

it('reconciles cumulative Swedish canonical vocabulary through Unit 12', () => {
  const role = new Map<string, 'production' | 'recognition'>();
  const all = courseLessons('sv');
  const last = unitLessons('sv', 'unit.weather-and-dates').at(-1)!;
  for (const unit of all.slice(0, all.indexOf(last) + 1))
    for (const step of unit.lesson.steps)
      for (const form of introductionForms(unit, step))
        if (form.target.startsWith('sv-') && form.role !== 'support' && role.get(form.target) !== 'production')
          role.set(form.target, form.role);
  expect(role.size).toBe(222);
  expect([...role.values()].filter((r) => r === 'production')).toHaveLength(147);
  expect([...role.values()].filter((r) => r === 'recognition')).toHaveLength(75);
});
