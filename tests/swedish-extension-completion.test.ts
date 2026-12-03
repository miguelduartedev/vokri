import { learningStepWithoutPresentationIds } from './course-fixture';
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, introductionForms, unitLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';
import { extensionExit } from '@/domain/course/extension';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const titles = {
  'public-notices': 'sweden-in-everyday-notices',
  'keeping-in-touch': 'friends-and-digital-life',
} as const;
const allocation = parse(readFileSync('docs/curriculum/swedish/vocabulary/a1_extension_vocabulary_occurrences.csv'), { columns: true }) as {
  unitId: string; lessonId: string; wordId: string; role: string; forms: string; sense: string;
}[];

it.each([
  ['public-notices', { P: 6, R: 6, M: 1 }, 53, 4],
  ['keeping-in-touch', { P: 11, R: 9, M: 1, N: 1 }, 69, 5],
] as const)('reconciles %s manuscript, playable order and exact form roles', (key, counts, time, size) => {
  const title = titles[key];
  const lessons = unitLessons('sv', 'unit.' + key);
  expect(lessons).toHaveLength(size);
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

it('grades both notice checkpoints for hours, price, booking and independent confirmation', () => {
  const hour = grade('public-notices', 'hours-reminder', 'Det är öppet till 16.00.');
  expect(hour.dimensions).toMatchObject({ 'Closing time': 'demonstrated', 'Closing form': 'unverified' });
  expect(grade('public-notices', 'hours-rule', 'a').feedback).toContain('cost');
  for (const [route, rightCost, wrongCost, partial, valid] of [
    ['primary', 'a', 'b', 'Vi ses 2 juni kl. 13.00.', 'Vi ses 2 juni 13:00. Vi måste boka.'],
    ['parallel', 'b', 'c', 'Vi ses 3 maj kl. 14.00.', 'Vi ses 3 maj 14:00. Vi måste boka.'],
  ]) {
    expect(grade('public-notices', 'visit-' + route + '-select', 'a').classification).toBe('accepted');
    expect(grade('public-notices', 'visit-' + route + '-select', 'b').classification).toBe('conflict');
    expect(grade('public-notices', 'visit-' + route + '-hours', 'b').classification).toBe('accepted');
    expect(grade('public-notices', 'visit-' + route + '-hours', 'a').classification).toBe('conflict');
    expect(grade('public-notices', 'visit-' + route + '-cost', rightCost).classification).toBe('accepted');
    expect(grade('public-notices', 'visit-' + route + '-cost', wrongCost).classification).toBe('conflict');
    expect(grade('public-notices', 'visit-' + route + '-rule', 'a').classification).toBe('accepted');
    expect(grade('public-notices', 'visit-' + route + '-message', partial).dimensions)
      .toMatchObject({ Date: 'demonstrated', Time: 'demonstrated', Booking: 'unverified', Confirmation: 'unverified' });
    expect(grade('public-notices', 'visit-' + route + '-message', valid).capability?.result).toBe('demonstrated');
    expect(grade('public-notices', 'visit-' + route + '-message', null).assisted).toBe(true);
  }
});

it('separates chat intent, polarity, and definite link evidence', () => {
  const unit = 'keeping-in-touch';
  expect(grade(unit, 'chat-repeat-request', 'Kan du skicka en länk igen?').dimensions)
    .toMatchObject({ 'Repeat request': 'demonstrated', 'Known link': 'difficulty' });
  expect(grade(unit, 'chat-repeat-request', 'Kan du skicka dörren igen?').observations[0].evidence).toBe('unverified');
  expect(grade(unit, 'agreement-negative', 'Jag vill inte dit.').dimensions)
    .toMatchObject({ Polarity: 'demonstrated', 'Agreement form': 'unverified' });
  expect(grade(unit, 'agreement-positive', 'Inte jag heller.').dimensions)
    .toMatchObject({ Polarity: 'difficulty' });
  expect(grade(unit, 'exit-primary-opener-reply', 'a').classification).toBe('accepted');
  expect(grade(unit, 'exit-parallel-opener-reply', 'a').classification).toBe('conflict');
  expect(grade(unit, 'exit-parallel-opener-reply', 'b').classification).toBe('accepted');
  expect(grade(unit, 'exit-parallel-opener-reply', 'c').classification).toBe('conflict');
});

it('keeps eight exit responses separate from the opener in both variants', () => {
  const unit = 'keeping-in-touch';
  const { lesson } = unitLessons('sv', 'unit.' + unit).at(-1)!;
  const stations = lesson.steps.filter((step) => step.kind === 'checkpoint');
  expect(stations.map((step) => [step.children.length, step.parallel?.length])).toEqual([[2, 2], [3, 3], [3, 3], [2, 2]]);
  for (const [route, rightPlace, rightTime, correctReading] of [
    ['primary', 'vid hållplatsen', '13.45', 'a'],
    ['parallel', 'utanför stationen', '15.50', 'b'],
  ]) {
    const key = 'exit-' + route;
    expect(grade(unit, key + '-visit-select', 'b').classification).toBe('conflict');
    expect(grade(unit, key + '-visit-rule', 'a').classification).toBe('accepted');
    expect(grade(unit, key + '-service', 'b').classification).toBe('conflict');
    expect(grade(unit, key + '-meeting-question', 'Var ska vi ses?').modality).toBe('independent_retrieval');
    expect(grade(unit, key + '-meeting-question', 'När ska vi ses?').dimensions).toEqual({ 'Location question': 'difficulty' });
    expect(grade(unit, key + '-meeting-read', correctReading).modality).toBe('written_recognition');
    const write = key + '-booking-update';
    const good = 'Platsen är bokad.\nVi ses ' + rightPlace + ' ' + rightTime.replace('.', ':') + '.';
    expect(grade(unit, write, good)).toMatchObject({
      classification: 'accepted',
      dimensions: { Booking: 'demonstrated', Place: 'demonstrated', Time: 'demonstrated' },
    });
    expect(grade(unit, write, good.replace('\n', ' ')).classification).not.toBe('accepted');
    expect(grade(unit, write, 'Platsen är bokad.\nI do not know.').dimensions).toEqual({ Booking: 'demonstrated' });
    expect(grade(unit, write, 'Unknown.\nVi ses ' + rightPlace + '.').dimensions)
      .toMatchObject({ Place: 'demonstrated', Time: 'unverified' });
    const eventVenue = route === 'primary' ? 'vid parken' : 'i rummet';
    expect(grade(unit, write, 'Platsen är bokad.\nVi ses ' + eventVenue + ' kl. ' + rightTime + '.').dimensions)
      .toMatchObject({ Booking: 'demonstrated', Place: 'difficulty', Time: 'demonstrated' });
    expect(grade(unit, write, 'Jag bokar en plats nu.\nVi ses ' + rightPlace + ' kl. ' + rightTime + '.').dimensions)
      .toMatchObject({ Booking: 'difficulty', Place: 'demonstrated', Time: 'demonstrated' });
    expect(grade(unit, write, null).assisted).toBe(true);
    expect(grade(unit, key + '-time-first',
      route === 'primary' ? 'Klockan 13.50 Lo väntar vid hållplatsen.' : 'Klockan 15.55 Liv väntar utanför stationen.'
    ).dimensions).toMatchObject({ Time: 'demonstrated', 'Time first': 'difficulty' });
  }
});

it('reconciles all Swedish canonical vocabulary through the end of Extension', () => {
  const known = new Map<string, 'production' | 'recognition'>();
  for (const unit of courseLessons('sv').filter((u) => u.stageId !== 'stage.a2-confidence'))
    for (const step of unit.lesson.steps)
      for (const form of introductionForms(unit, step))
        if (form.target.startsWith('sv-') && form.role !== 'support' && known.get(form.target) !== 'production')
          known.set(form.target, form.role);
  expect(known.size).toBe(288);
  expect([...known.values()].filter((role) => role === 'production')).toHaveLength(189);
  expect([...known.values()].filter((role) => role === 'recognition')).toHaveLength(99);
});

it.each([false, true])('completes the full first sitting with reveal mode %s', (reveal) => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const { course } = new LearningStore(db, () => true);
    for (const { lesson } of courseLessons('sv').filter((u) => u.stageId !== 'stage.a2-confidence')) {
      expect(course.extensionComplete('sv')).toBe(false);
      const done = walkLesson(course, course.begin('sv', lesson.id), () => false, reveal);
      expect(done.status).toBe('completed');
      if (lesson.id === extensionExit.lessonId) {
        expect(done.checkpoint.variant).toBe('extension-primary');
        expect(done.checkpoint.acknowledged.slice(-4)).toEqual([extensionExit.opener, ...extensionExit.stations]);
      }
    }
    expect(course.extensionComplete('sv')).toBe(true);
    expect(course.foundationsComplete('sv')).toBe(true);
    expect(course.foundationsEvidence('sv')).toHaveLength(8);
    const labels = new Set(course.extensionEvidence('sv').map(({ label }) => label));
    expect(labels).toEqual(new Set(reveal
      ? ['With support']
      : ['Understood in writing', 'Communicated independently in writing']));
  } finally {
    db.closeSync();
  }
});
