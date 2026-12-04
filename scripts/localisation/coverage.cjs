const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const reportPath = 'docs/curriculum/multilingual-localisation-coverage.json';
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const json = (file) => JSON.parse(read(file));
const files = (directory) => fs.readdirSync(path.join(root, directory)).sort()
  .map((file) => directory + '/' + file);

const stages = {
  swedishFoundations: ['swedish/swedish_a1_foundations', 'foundations'],
  swedishExtension: ['swedish/swedish_a1_extension', 'extension'],
  swedishA2: ['swedish/swedish_a2_foundations', ''],
  finnishFoundations: ['finnish_a1_foundations', 'finnish'],
  finnishExtension: ['finnish_a1_extension', 'finnish/extension'],
};

const values = (record) => Object.values(record ?? {});
const leafCount = (value) => typeof value === 'string' ? Number(!!value.trim())
  : values(value).reduce((sum, child) => sum + leafCount(child), 0);
const both = (copy) => Number(!!(copy?.sv?.trim() && copy?.fi?.trim()));

function propertyNames(file, binding) {
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  return source.statements.filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .filter((decl) => !binding || decl.name.getText(source) === binding)
    .flatMap((decl) => {
      let expression = decl.initializer;
      while (expression && (ts.isAsExpression(expression) || ts.isSatisfiesExpression(expression))) {
        expression = expression.expression;
      }
      if (expression && ts.isNewExpression(expression) && expression.expression.getText(source) === 'Set') {
        const members = expression.arguments?.[0];
        return members && ts.isArrayLiteralExpression(members)
          ? members.elements.filter(ts.isStringLiteral).map((item) => item.text) : [];
      }
      return expression && ts.isObjectLiteralExpression(expression)
        ? expression.properties.filter(ts.isPropertyAssignment)
          .map(({ name }) => ts.isStringLiteral(name) || ts.isIdentifier(name) ? name.text : name.getText(source))
        : [];
    });
}

function stageCoverage([inventoryName, directory]) {
  const inventory = json('docs/curriculum/' + inventoryName + '_localisation_coverage.json');
  const units = Object.entries(inventory.units).map(([id, summary]) => {
    const prefix = 'src/i18n/course/';
    const canonicalNames = Object.keys(summary.canonical);
    const overlay = json(prefix + (directory ? directory + '/' + id.slice(5) + '.json' : canonicalNames[0]));
    const canonicalLessons = canonicalNames.flatMap((file) => {
      const course = json('src/content/course/' + file);
      return course.lessons ?? [course.lesson];
    });
    const blocks = values(overlay.lessons).flatMap((lesson) => values(lesson.blocks).flatMap(values));
    const exerciseById = Object.assign({}, ...values(overlay.lessons).map((lesson) => lesson.exercises));
    const exercises = values(exerciseById);
    const checkpoints = values(overlay.lessons).flatMap((lesson) => values(lesson.checkpoints));
    const sources = canonicalLessons.flatMap(({ exercises: items }) => items);
    const senses = values(overlay.lessons).flatMap((lesson) => values(lesson.senses).flatMap(values));
    const countChoices = (items) => items.reduce((sum, item) => sum + Object.keys(item.choices ?? {}).length, 0);
    return {
      id,
      lessons: canonicalLessons.length,
      translatedLessonTitles: values(overlay.lessons).reduce((sum, lesson) => sum + both(lesson.title), 0),
      translatedObjectives: values(overlay.lessons).reduce((sum, lesson) => sum + both(lesson.objective), 0),
      translatedLessonCompletion: values(overlay.lessons).reduce((sum, lesson) => sum + both(lesson.completion), 0),
      teachingBlocks: blocks.length,
      translatedTeachingProse: blocks.reduce((sum, block) => sum + both(block.text) + both(block.context), 0),
      counterpartExampleGlosses: blocks.reduce((sum, block) =>
        sum + Number(!!block.translation) + Object.keys(block.exampleGlosses?.counterparts ?? {}).length, 0),
      exercises: sources.length,
      translatedInstructions: exercises.reduce((sum, item) => sum + both(item.instruction), 0),
      translatedHints: exercises.reduce((sum, item) => sum + both(item.hint), 0),
      separateCounterpartCues: exercises.filter((item) => item.cue).length,
      historicalInlineEnglishCues: exercises.filter((item) => item.retainedEnglishCue).length,
      canonicalOnlyOptionLabels: sources.reduce((sum, item) => sum + (item.choices ?? []).map(({ id }) => id)
        .filter((id) => !exerciseById[item.id]?.choices?.[id]).length, 0),
      translatedOptionLabels: countChoices(exercises),
      canonicalOnlyStimuli: sources.filter((item) => item.stimulus && !exerciseById[item.id]?.stimulus).length,
      translatedStimuli: exercises.filter(({ stimulus }) => stimulus).length,
      translatedFeedbackValues: exercises.reduce((sum, item) => sum + leafCount(item.feedback), 0),
      translatedMatchingValues: exercises.reduce((sum, item) => sum + leafCount(item.pairs), 0),
      translatedChecklistItems: exercises.reduce((sum, item) => sum + Object.keys(item.checklist ?? {}).length, 0),
      checkpointContainers: checkpoints.length,
      translatedCheckpointHeadings: checkpoints.reduce((sum, item) => sum + both(item.heading), 0),
      translatedCheckpointInstructions: checkpoints.reduce((sum, item) => sum + both(item.instruction), 0),
      translatedCheckpointFactAndFeedbackFields: checkpoints.reduce((sum, item) => sum +
        [item.routes, item.repairs, item.repairLabels, item.context, item.facts].flatMap(values)
          .reduce((fields, copy) => fields + both(copy), 0), 0),
      referenceEntries: Object.keys(overlay.references).length,
      missingLessonNames: canonicalLessons.length - values(overlay.lessons).reduce((sum, lesson) => sum + both(lesson.title), 0),
      missingExerciseInstructions: sources.length - exercises.reduce((sum, item) => sum + both(item.instruction), 0),
      scopedMeanings: senses.length,
      translatedUnitCompletion: both(overlay.completion?.body),
    };
  });
  const totals = {};
  for (const unit of units) {
    for (const [field, count] of Object.entries(unit)) {
      if (field !== 'id') totals[field] = (totals[field] ?? 0) + count;
    }
  }
  return {
    units: units.length,
    ...totals,
    justifiedEnglishOnlyCues: inventory.intentionallyRetainedEnglishCues ?? {},
    byUnit: units,
  };
}

function coverage() {
  const catalogue = json('docs/curriculum/vocabulary/multilingual-coverage.json');
  const notes = json('src/content/vocabulary/localised/notes.json');
  const admissions = json('src/content/review/contextual-v1.json');
  const contextualSource = 'src/domain/learning/contextual-review.ts';
  const dictionaryCues = new Set(propertyNames(contextualSource, 'standaloneDictionaryCues'));
  const scopedCues = new Set(propertyNames(contextualSource, 'scopedCounterpartCues'));
  const interfaceKeys = new Set([
    ...propertyNames('src/i18n/messages.ts', 'messages'),
    ...files('src/i18n/interface').filter((file) => file.endsWith('.ts')).flatMap((file) => propertyNames(file)),
  ]);
  return {
    editorialStatus: 'needs_review',
    independentBilingualReview: false,
    interfaceKeys: interfaceKeys.size,
    interfaceLocales: ['en', 'sv', 'fi'],
    courses: Object.fromEntries(Object.entries(stages).map(([stage, source]) => [stage, stageCoverage(source)])),
    vocabulary: Object.fromEntries(['sv', 'fi'].map((language) => {
      const words = json('src/content/vocabulary/generated/' + language + '.json');
      const translations = json('src/content/vocabulary/localised/' + (language === 'sv' ? 'sv-fi' : 'fi-sv') + '.json');
      return [language, {
        canonicalIds: words.length,
        meanings: Object.keys(translations).length,
        canonicalExamples: words.filter((word) => word.example).length,
        counterpartExamples: values(translations).filter((entry) => entry[1]).length,
        canonicalNotes: words.filter((word) => word.notes).length,
        noteRowsInBothLocales: words.filter((word) => both(notes[word.wordId])).length,
        queued: catalogue.reviewQueue.filter((entry) => entry.languageId === language).length,
      }];
    })),
    reports: {
      swedishFoundations: Object.keys(json('src/i18n/course/foundations/then-and-now.json').report).length,
      swedishExtension: Object.keys(json('src/i18n/course/extension/keeping-in-touch.json').report).length,
      swedishA2: propertyNames('src/i18n/confidence-report.ts', 'tasks').length,
      finnishFoundations: Object.keys(json('src/i18n/course/finnish/report.json')).length,
      finnishExtension: json('src/i18n/course/finnish/extension/report.json').samples.length,
    },
    contextualReview: {
      total: admissions.length,
      fi: admissions.filter((entry) => entry.languageId === 'fi').length,
      sv: admissions.filter((entry) => entry.languageId === 'sv').length,
      dictionaryCounterparts: admissions.filter(({ exercise }) => dictionaryCues.has(exercise.id)).length,
      scopedCounterparts: admissions.filter(({ exercise }) => scopedCues.has(exercise.id)).length,
    },
    classifications: {
      canonicalOnlyOptionLabelsAndStimuli: 'Canonical source material has no translated label in these fields. This includes target-language sources, protected Swedish or Finnish responses, proper names and neutral values.',
      historicalInlineEnglishCues: 'Already saved Swedish Foundations attempts retain their original presentation. New Finnish-counterpart attempts use the separately authored cues.',
      englishCounterpart: 'English remains available by choice, same-language resolution and historical session snapshots. Personal entries keep their authored language.',
      scope: 'Counts measure structural availability. They do not measure semantic accuracy or whether character-level mixed-language captions are fully translated.',
    },
  };
}

function checkCoverage() {
  if (read(reportPath) !== JSON.stringify(coverage(), null, 2) + '\n')
    return ['Localisation coverage changed. Refresh it with node scripts/localisation/coverage.cjs --write.'];
  return [];
}

module.exports = { checkCoverage };
if (require.main === module) {
  if (process.argv[2] !== '--write') throw Error('Use --write to refresh the consolidated localisation inventory.');
  fs.writeFileSync(path.join(root, reportPath), JSON.stringify(coverage(), null, 2) + '\n');
}
