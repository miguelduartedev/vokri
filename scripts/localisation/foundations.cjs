const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function checkFoundationsLocalisation(root = path.resolve(__dirname, '../..'), units = []) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  const directory = 'src/i18n/course/foundations';
  const coverage = read('docs/curriculum/swedish/swedish_a1_foundations_localisation_coverage.json');
  const errors = [];
  const check = (condition, label) => { if (!condition) errors.push(label); };
  const pair = (copy) => copy && Object.keys(copy).sort().join() === 'fi,sv' &&
    ['fi', 'sv'].every((locale) => typeof copy[locale] === 'string' && copy[locale].trim().length > 0);
  const keysMatch = (record, ids) => Object.keys(record ?? {}).sort().join() === [...ids].sort().join();
  check(Object.keys(coverage.units).length === 9, 'Foundations must have nine units.');
  check(Object.values(coverage.units).reduce((sum, unit) => sum + unit.lessons, 0) === 46, 'Foundations must have 46 lessons.');
  for (const [unit, summary] of Object.entries(coverage.units)) {
    if (units.length && !units.includes(unit)) continue;
    const overlay = read(directory + '/' + unit.slice(5) + '.json');
    const words = Object.values(overlay.lessons).reduce((sum, lesson) => sum +
      Object.values(lesson.senses ?? {}).reduce((total, step) => total + Object.keys(step).length, 0), 0);
    check(pair(overlay.unitTitle) && pair(overlay.completion?.body) && pair(overlay.completion?.heading), unit + ' requires unit labels.');
    check(words === summary.scopedSenses, unit + ' scoped-sense total drifted.');
    let cues = 0;
    let glosses = 0;
    const expectedLessons = [];
    for (const [file, hash] of Object.entries(summary.canonical)) {
      const canonical = read('src/content/course/' + file);
      const lessons = canonical.lessons ?? [canonical.lesson];
      for (const lesson of lessons) {
        expectedLessons.push(lesson.id);
        const copy = overlay.lessons[lesson.id];
        check(copy, 'Missing Foundations lesson ' + lesson.id);
        if (!copy) continue;
        check(pair(copy.title) && pair(copy.objective) && pair(copy.completion), lesson.id + ' requires presentation.');
        check(keysMatch(copy.exercises, lesson.exercises.map(({ id }) => id)), lesson.id + ' exercise IDs drifted.');
        check(keysMatch(copy.checkpoints, lesson.steps.filter((step) => step.kind === 'checkpoint').map(({ id }) => id)), lesson.id + ' checkpoint IDs drifted.');
        for (const step of lesson.steps) {
          if (!step.blocks) continue;
          check(keysMatch(copy.blocks[step.id], step.blocks.map(({ id }) => id)), step.id + ' block IDs drifted.');
          for (const block of step.blocks) {
            check(typeof block.id === 'string' && pair(copy.blocks[step.id]?.[block.id]?.text), step.id + ' requires localised prose for ' + block.id);
            const examples = copy.blocks[step.id]?.[block.id]?.exampleGlosses;
            if (examples) {
              glosses += Object.keys(examples.counterparts).length;
              for (const locale of ['en', 'sv', 'fi']) {
                const slots = [...examples.templates[locale].matchAll(/\{\{(\d+)\}\}/gu)].map((match) => match[1]);
                check(keysMatch(examples.counterparts, slots), step.id + ' has unresolved or repeated example slots.');
              }
            }
            delete block.id;
          }
        }
        for (const exercise of lesson.exercises) {
          const item = copy.exercises[exercise.id];
          if (!item) continue;
          check(pair(item.instruction), exercise.id + ' requires translated instructions.');
          if (item.cue) {
            cues++;
            check(exercise.prompt.includes('“' + item.cue.english + '”') &&
              item.cue.english !== item.cue.finnish && pair(item.cueInstruction) &&
              !exercise.accepted.some((answer) => answer.toLowerCase() === item.cue.finnish.toLowerCase()),
            exercise.id + ' has an invalid Finnish cue.');
          }
          for (const [id, label] of Object.entries(item.choices ?? {})) {
            check(exercise.choices?.some((choice) => choice.id === id) && pair(label), exercise.id + ' has an invalid option translation.');
          }
          for (const [id, text] of Object.entries(item.pairs ?? {})) {
            check(exercise.pairs?.some((pair) => pair.id === id) && Object.values(text).every(pair), exercise.id + ' has an invalid pair translation.');
          }
          for (const [kind, field] of Object.entries(item.feedback ?? {})) {
            check(exercise.feedback[kind] !== undefined, exercise.id + ' has an invalid feedback field.');
            if (typeof exercise.feedback[kind] === 'string') check(pair(field), exercise.id + ' has invalid feedback copy.');
            else for (const [key, value] of Object.entries(field))
              check(Object.hasOwn(exercise.feedback[kind] ?? {}, key) && pair(value), exercise.id + ' has an invalid feedback key.');
          }
        }
      }
      check(crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex') === hash, file + ' changed outside presentation metadata.');
    }
    check(keysMatch(overlay.lessons, expectedLessons) && expectedLessons.length === summary.lessons, unit + ' lesson IDs drifted.');
    check(cues === summary.translationCues, unit + ' Finnish cue total drifted.');
    check(glosses === summary.separatedExampleGlosses, unit + ' example gloss total drifted.');
  }
  return errors;
}

module.exports = { checkFoundationsLocalisation };
if (require.main === module) {
  const errors = checkFoundationsLocalisation(undefined, process.argv.slice(2));
  for (const error of errors) process.stderr.write(error + '\n');
  if (errors.length) process.exitCode = 1;
}
