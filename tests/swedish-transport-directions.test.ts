import { learningStepWithoutPresentationIds } from './course-fixture';
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, introductionForms, unitLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

const titles = {
  'transport-choices': 'getting-around',
  'route-changes': 'directions-and-travel-planning',
} as const;
const allocation = parse(readFileSync('docs/curriculum/swedish/vocabulary/a1_extension_vocabulary_occurrences.csv'), { columns: true }) as {
  unitId: string; lessonId: string; wordId: string; role: string; forms: string; sense: string;
}[];

it.each([
  ['transport-choices', { P: 9, R: 6, M: 1, F: 3, N: 1 }, 66],
  ['route-changes', { P: 13, R: 6, F: 1 }, 66],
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
    const used: string[] = [];
    for (const step of steps) {
      expect(authored.shift()).toEqual(learningStepWithoutPresentationIds(step));
      const uses: string[] = step.exerciseId ? [step.exerciseId] : [...step.children ?? [], ...step.parallel ?? []];
      for (const id of uses) expect(authored.shift()).toEqual(exercises.find((e: { id: string }) => e.id === id));
      used.push(...uses);
    }
    expect(exercises.map((e: { id: string }) => e.id).sort()).toEqual(used.sort());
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

it('grades travel, service time and the alighting phrase at their own scope', () => {
  const unit = 'transport-choices';
  expect(grade(unit, 'transport-plan', 'Jag ska ta bussen.').dimensions)
    .toMatchObject({ Traveller: 'demonstrated', Means: 'demonstrated', 'Travel verb': 'unverified' });
  expect(grade(unit, 'transport-plan', 'Liv ska åka buss.').dimensions)
    .toMatchObject({ Traveller: 'difficulty', Means: 'demonstrated' });
  expect(grade(unit, 'board-write-departure', 'Bussen åker 08.45.').dimensions)
    .toMatchObject({ Departure: 'demonstrated', 'Service form': 'difficulty' });
  expect(grade(unit, 'board-write-departure', 'Bussen går 09.15.').dimensions)
    .toMatchObject({ Departure: 'difficulty', 'Service form': 'demonstrated' });
  expect(grade(unit, 'board-write-departure', 'Bussen avgår 08.45.').dimensions)
    .toMatchObject({ Departure: 'demonstrated', 'Service form': 'unverified' });
  expect(grade(unit, 'travel-actual', 'a').classification).toBe('conflict');
  expect(grade(unit, 'boarding-follow', 'a').modality).toBe('written_recognition');
  expect(grade(unit, 'alight-fresh', 'Stig av vid stationen.').dimensions)
    .toMatchObject({ Stop: 'demonstrated', 'Verb group': 'unverified' });
  expect(grade(unit, 'alight-fresh', 'Gå på vid stationen.').dimensions)
    .toMatchObject({ Stop: 'demonstrated', 'Verb group': 'difficulty' });
  expect(grade(unit, 'journey-primary-handover', 'Jag åker med linje 4.').dimensions)
    .toMatchObject({ Line: 'demonstrated', Stop: 'unverified' });
  expect(grade(unit, 'journey-parallel-departure', 'Linje 2 går kl. 09.40.').dimensions)
    .toMatchObject({ Departure: 'demonstrated', 'Service form': 'demonstrated' });
  expect(grade(unit, 'journey-parallel-departure', null).assisted).toBe(true);
});

it('separates place-first form, route meaning, instruction order and delay', () => {
  const unit = 'route-changes';
  expect(grade(unit, 'landmark-message', 'Mira väntar utanför stationen.').dimensions)
    .toMatchObject({ Location: 'demonstrated', 'Place first': 'unverified' });
  expect(grade(unit, 'landmark-message', 'Utanför stationen Mira väntar.').dimensions)
    .toMatchObject({ Location: 'demonstrated', 'Place first': 'difficulty' });
  expect(grade(unit, 'direction-ask', 'Var ligger hållplatsen?').dimensions)
    .toMatchObject({ Inquiry: 'demonstrated', Destination: 'demonstrated', 'Route construction': 'unverified' });
  expect(grade(unit, 'direction-ask', 'Hur kommer jag till parken?').dimensions)
    .toMatchObject({ Destination: 'difficulty', 'Route construction': 'demonstrated' });
  expect(grade(unit, 'route-order-read', 'b').feedback).toContain('second');
  expect(grade(unit, 'route-chunks', '["b","a"]').modality).toBe('guided_construction');
  expect(grade(unit, 'route-new-turn', 'Gå till höger vid hållplatsen.').dimensions)
    .toMatchObject({ Landmark: 'demonstrated', 'Left turn': 'difficulty' });
  expect(grade(unit, 'delay-necessity-write', 'Jag måste åker tåg.').classification).toBe('near');
  expect(grade(unit, 'delay-time-until', 'i fem minuter').dimensions)
    .toMatchObject({ Interval: 'difficulty', Quantity: 'demonstrated' });
  expect(grade(unit, 'delay-duration', 'i två minuter').classification).toBe('accepted');
  expect(grade(unit, 'meeting-route-primary-update', 'Jag kommer kl. 18.40.').dimensions)
    .toMatchObject({ Arrival: 'demonstrated', 'Interval form': 'unverified' });
  expect(grade(unit, 'meeting-route-primary-update', 'Jag kommer 18.30.').dimensions)
    .toMatchObject({ Arrival: 'difficulty' });
  expect(grade(unit, 'meeting-route-parallel-update', 'Jag kommer 10:55.').dimensions)
    .toMatchObject({ Arrival: 'demonstrated', 'Interval form': 'unverified' });
  expect(grade(unit, 'meeting-route-parallel-update', null).model).not.toContain('hållplatsen');
  expect(grade(unit, 'meeting-route-parallel-wait', 'Vänta vid hållplatsen.').assisted).toBe(false);
  expect(grade(unit, 'meeting-route-parallel-place-first', 'Utanför stationen väntar Noor.').dimensions)
    .toMatchObject({ 'Place first': 'demonstrated' });
});

it('reconciles all Swedish canonical vocabulary through Unit 14', () => {
  const known = new Map<string, 'production' | 'recognition'>();
  for (const unit of courseLessons('sv').slice(0, 71))
    for (const step of unit.lesson.steps)
      for (const form of introductionForms(unit, step))
        if (form.target.startsWith('sv-') && form.role !== 'support' && known.get(form.target) !== 'production')
          known.set(form.target, form.role);
  expect(known.size).toBe(256);
  expect([...known.values()].filter((role) => role === 'production')).toHaveLength(170);
  expect([...known.values()].filter((role) => role === 'recognition')).toHaveLength(86);
});
