const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const stageInventory = {
  foundations: { units: 9, lessons: 46 },
  extension: { units: 7, lessons: 34 },
  confidence: { units: 8, lessons: 44 },
  finnish: { units: 8, lessons: 46 },
  finnishExtension: { units: 6, lessons: 30 },
};

function checkStageLocalisation(stage, root = path.resolve(__dirname, '../..'), units = []) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  const finnishExtension = stage === 'finnishExtension';
  const directory = 'src/i18n/course/' + (finnishExtension ? 'finnish/extension' : stage);
  const confidence = stage === 'confidence';
  const finnish = finnishExtension || stage === 'finnish';
  const coverage = read(finnish ? 'docs/curriculum/finnish_a1_' + (finnishExtension ? 'extension' : 'foundations') + '_localisation_coverage.json'
    : 'docs/curriculum/swedish/swedish_' + (confidence ? 'a2_foundations' : 'a1_' + stage) + '_localisation_coverage.json');
  const errors = [];
  const check = (condition, label) => { if (!condition) errors.push(label); };
  const pair = (copy) => copy && Object.keys(copy).sort().join() === 'fi,sv' &&
    ['fi', 'sv'].every((locale) => typeof copy[locale] === 'string' && copy[locale].trim().length > 0);
  const counterpartCopy = (copy) => finnish
    ? copy && Object.keys(copy).join() === 'sv' && typeof copy.sv === 'string' && copy.sv.trim().length > 0
    : pair(copy);
  const keysMatch = (record, ids) => Object.keys(record ?? {}).sort().join() === [...ids].sort().join();
  const expected = stageInventory[stage];
  check(Object.keys(coverage.units).length === expected.units, stage + ' unit count drifted.');
  check(Object.values(coverage.units).reduce((sum, unit) => sum + unit.lessons, 0) === expected.lessons, stage + ' lesson count drifted.');
  for (const id of units) check(Object.hasOwn(coverage.units, id), 'Unknown ' + stage + ' unit ' + id);
  for (const [unit, summary] of Object.entries(coverage.units)) {
    if (units.length && !units.includes(unit)) continue;
    const overlay = read(confidence ? 'src/i18n/course/' + Object.keys(summary.canonical)[0] : directory + '/' + unit.slice(5) + '.json');
    const words = Object.values(overlay.lessons).reduce((sum, lesson) => sum +
      Object.values(lesson.senses ?? {}).reduce((total, step) => total + Object.keys(step).length, 0), 0);
    check(pair(overlay.unitTitle) && pair(overlay.completion?.body) && pair(overlay.completion?.heading), unit + ' requires unit labels.');
    check(words === summary.scopedSenses, unit + ' scoped-sense total drifted.');
    let cues = 0;
    let sourceProse = 0;
    let protectedBlocks = 0;
    let blockCount = 0;
    let hints = 0;
    let checkpointCount = 0;
    let glosses = 0;
    let translations = 0;
    let stimuli = 0;
    let choices = 0;
    let repairs = 0;
    let replies = 0;
    let protectedChoices = 0;
    let protectedStimuli = 0;
    let instructions = 0;
    let feedback = 0;
    let matchingFields = 0;
    let checklists = 0;
    let sourceBlocks = 0;
    let legacyChoiceSets = 0;
    const retainedCues = [];
    const scope = !finnish && stage !== 'foundations';
    const clocks = (value) => [...value.matchAll(/\b\d{1,2}\.\d{2}\b/gu)].map(([clock]) => clock).join();
    const references = new Set();
    const expectedLessons = [];
    for (const [file, hash] of Object.entries(summary.canonical)) {
      const canonical = read('src/content/course/' + file);
      const lessons = canonical.lessons ?? [canonical.lesson];
      for (const reference of [...canonical.concepts ?? [], ...canonical.phrases ?? []]) references.add(reference.id);
      for (const lesson of lessons) {
        expectedLessons.push(lesson.id);
        const copy = overlay.lessons[lesson.id];
        check(copy, 'Missing ' + stage + ' lesson ' + lesson.id);
        if (!copy) continue;
        check(pair(copy.title) && pair(copy.objective) && pair(copy.completion), lesson.id + ' requires presentation.');
        check(keysMatch(copy.exercises, lesson.exercises.map(({ id }) => id)), lesson.id + ' exercise IDs drifted.');
        check(keysMatch(copy.checkpoints, lesson.steps.filter((step) => step.kind === 'checkpoint').map(({ id }) => id)), lesson.id + ' checkpoint IDs drifted.');
        for (const step of lesson.steps) {
          if ((scope || finnish) && step.kind === 'checkpoint') {
            checkpointCount++;
            const checkpoint = copy.checkpoints[step.id] ?? {};
            check(pair(checkpoint.heading) && pair(checkpoint.instruction), step.id + ' requires checkpoint labels.');
            check(keysMatch(checkpoint.routes, Object.values(step.routes ?? {}).flatMap((route) => route.id ? [route.id] : [])), step.id + ' route labels drifted.');
            check(keysMatch(checkpoint.repairs, Object.keys(step.visitorRepairs ?? {})) &&
              keysMatch(checkpoint.repairLabels, Object.keys(step.visitorRepairs ?? {})), step.id + ' repair references drifted.');
            check(keysMatch(checkpoint.facts, Object.keys(step.facts ?? {})), step.id + ' disclosed reply references drifted.');
            for (const [id, source] of Object.entries(step.facts ?? {})) {
              const reply = source.slice(source.indexOf(': ') + 2);
              const label = checkpoint.facts?.[id];
              check(pair(label) && Object.values(label).every((text) => text.endsWith(': ' + reply)),
                id + ' changed the canonical wording of a disclosed reply.');
              replies++;
            }
            for (const id of Object.keys(step.visitorRepairs ?? {})) {
              check(pair(checkpoint.repairs?.[id]) && pair(checkpoint.repairLabels?.[id]), id + ' requires repair text.');
              repairs++;
            }
          }
          if (step.kind === 'spoken_note') references.add(step.id);
          if (!step.blocks) continue;
          check(keysMatch(copy.blocks[step.id], step.blocks.map(({ id }) => id)), step.id + ' block IDs drifted.');
          for (const block of step.blocks) {
            const presentation = copy.blocks[step.id]?.[block.id];
            const swedishSource = confidence && summary.canonicalSourceBlocks?.[step.id]?.includes(block.id);
            if (swedishSource) sourceBlocks++;
            const protectedBlock = finnish && summary.protectedTeachingIds.includes(step.id + '/' + block.id);
            if (finnish) {
              blockCount++;
              protectedBlocks += Number(protectedBlock);
              sourceProse += Number(!!presentation?.text) + Number(!!presentation?.context);
            }
            const translated = finnish
              ? (protectedBlock || !!block.translation || pair(presentation?.text) || !!presentation?.exampleGlosses) &&
                (!block.translation || (finnishExtension ? counterpartCopy(presentation?.translation) : pair(presentation?.translation))) &&
                (!block.context || pair(presentation?.context))
              : block.kind === 'example'
              ? !presentation?.text && (!block.translation || pair(presentation?.translation))
              : swedishSource ? !presentation?.text && pair(presentation?.context) : pair(presentation?.text);
            if ((finnish || block.kind === 'example') && block.translation) translations++;
            check(typeof block.id === 'string' && translated, step.id + ' requires localised prose for ' + block.id);
            const examples = presentation?.exampleGlosses;
            if (examples) {
              glosses += Object.keys(examples.counterparts).length;
              if (finnish) {
                for (const copy of Object.values(examples.counterparts)) {
                  check(typeof copy.sv === 'string' && copy.sv.trim().length > 0 && copy.fi === undefined,
                    step.id + ' requires Swedish example counterparts.');
                }
              }
              for (const locale of ['en', 'sv', 'fi']) {
                const slots = [...examples.templates[locale].matchAll(/\{\{(\d+)\}\}/gu)].map((match) => match[1]);
                check(keysMatch(examples.counterparts, slots), step.id + ' has unresolved or repeated example slots.');
              }
            }
            if ((!confidence && !finnishExtension) || summary.addedPresentationIds) delete block.id;
          }
        }
        for (const exercise of lesson.exercises) {
          const item = copy.exercises[exercise.id];
          if (!item) continue;
          check(pair(item.instruction), exercise.id + ' requires translated instructions.');
          instructions++;
          if (finnish && exercise.hint) {
            hints++;
            check(pair(item.hint), exercise.id + ' requires a hint translation.');
          }
          if (item.retainedEnglishCue) retainedCues.push(exercise.id);
          if (item.stimulus) {
            stimuli++;
            check(typeof exercise.stimulus === 'string' && counterpartCopy(item.stimulus) &&
              (finnish || Object.values(item.stimulus).every((text) => clocks(text) === clocks(exercise.stimulus))),
              exercise.id + ' has an invalid stimulus translation or changed a clock time.');
          } else if (exercise.stimulus) protectedStimuli++;
          protectedChoices += (exercise.choices?.length ?? 0) - Object.keys(item.choices ?? {}).length;
          choices += Object.keys(item.choices ?? {}).length;
          if (item.cue) {
            cues++;
            if (finnish) {
              const canonicalCue = finnishExtension
                ? exercise.cue?.text === item.cue.english
                : exercise.prompt.includes(item.cue.english);
              check(canonicalCue && !!item.cue.swedish?.trim() && item.cue.finnish === undefined &&
                pair(item.cueInstruction) && (!finnishExtension || clocks(item.cue.swedish) === clocks(item.cue.english)) &&
                !(exercise.accepted ?? []).some((answer) => answer.toLowerCase() === item.cue.swedish.toLowerCase()),
              exercise.id + ' has an invalid Swedish cue.');
            } else check((exercise.prompt.includes('“' + item.cue.english + '”') ||
              (stage === 'foundations' && item.retainedEnglishCue && exercise.prompt === item.cue.english) ||
              (scope && exercise.prompt === item.cue.english) ||
              (confidence && exercise.cue?.language === 'en' && exercise.cue.text === item.cue.english)) &&
              (!confidence || (clocks(item.cue.finnish) === clocks(item.cue.english) && item.cue.finnish.trim().length > 0)) &&
              item.cue.english !== item.cue.finnish && pair(item.cueInstruction) &&
              !(exercise.accepted ?? []).some((answer) => answer.toLowerCase() === item.cue.finnish.toLowerCase()),
            exercise.id + ' has an invalid Finnish cue.');
          }
          if (finnishExtension) {
            check(!exercise.cue || item.cue?.swedish, exercise.id + ' requires a Swedish counterpart for its explicit cue.');
            for (const [kind, field] of Object.entries(exercise.feedback))
              check(typeof field === 'string' ? pair(item.feedback?.[kind]) : keysMatch(item.feedback?.[kind], Object.keys(field)),
                exercise.id + ' requires complete feedback for ' + kind + '.');
          }
          if (confidence) {
            if (item.legacyChoiceIds) {
              legacyChoiceSets++;
              check(new Set(item.legacyChoiceIds).size === item.legacyChoiceIds.length &&
                item.legacyChoiceIds.every((id) => Object.hasOwn(item.choices ?? {}, id)),
                exercise.id + ' has an invalid legacy choice label.');
            }
            check(!exercise.cue || item.cue || item.retainedEnglishCue, exercise.id + ' has an unclassified explicit assessment cue.');
            if (exercise.hint) check(pair(item.hint), exercise.id + ' requires translated hint text.');
          }
          if ((confidence || finnishExtension) && exercise.selfCheck) {
            check(keysMatch(item.checklist, exercise.selfCheck.map(({ id }) => id)) &&
              Object.values(item.checklist ?? {}).every(pair), exercise.id + ' requires a complete writing checklist.');
            checklists += exercise.selfCheck.length;
            if (summary.addedPresentationIds) exercise.selfCheck = exercise.selfCheck.map(({ text }) => text);
          }
          for (const [id, label] of Object.entries(item.choices ?? {})) {
            check(exercise.choices?.some((choice) => choice.id === id) && counterpartCopy(label), exercise.id + ' has an invalid option translation.');
          }
          for (const [id, text] of Object.entries(item.pairs ?? {})) {
            matchingFields += Object.keys(text).length;
            check(exercise.pairs?.some((pair) => pair.id === id) && Object.entries(text).every(([field, value]) =>
              field === 'leftText' || field === 'rightText' ? counterpartCopy(value) : pair(value)), exercise.id + ' has an invalid pair translation.');
          }
          for (const [kind, field] of Object.entries(item.feedback ?? {})) {
            feedback += typeof exercise.feedback[kind] === 'string' ? 1 : Object.keys(field).length;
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
    if (stage === 'foundations') {
      check(retainedCues.length === summary.newFinnishCues && retainedCues.every((id) =>
        typeof coverage.historicalInlineEnglishCues[id] === 'string' &&
        Object.values(overlay.lessons).some((lesson) => !!lesson.exercises[id]?.cue?.finnish?.trim())),
      unit + ' requires complete versioned Finnish cues for historical inline prompts.');
    }
    if (finnish) {
      for (const [label, count] of Object.entries({
        exercises: instructions, counterpartCues: cues, hints, feedback, choiceTranslations: choices,
        matchingFields, stimulusTranslations: stimuli, checkpoints: checkpointCount, teachingBlocks: blockCount,
        teachingProse: sourceProse, exampleTranslations: translations, inlineExampleTranslations: glosses,
        protectedTeachingBlocks: protectedBlocks, libraryReferences: references.size,
      })) check(count === summary[label], unit + ' ' + label + ' total drifted.');
      if (finnishExtension) check(checklists === (summary.checklistItems ?? 0), unit + ' writing checklist total drifted.');
      check(keysMatch(overlay.references, [...references]) && Object.values(overlay.references).every((copy) =>
        (copy.meaning || copy.title) && Object.values(copy).every(pair)), unit + ' Library references drifted.');
    } else {
      check(cues === summary.translationCues, unit + ' Finnish cue total drifted.');
      check(glosses === summary.separatedExampleGlosses, unit + ' example gloss total drifted.');
    }
    if (scope) {
      for (const [label, count] of Object.entries({
        translatedExampleGlosses: translations, localisedStimuli: stimuli, localisedChoiceLabels: choices,
        localisedRepairs: repairs, captionedSwedishReplies: replies, canonicalChoiceLabels: protectedChoices,
        canonicalStimuli: protectedStimuli, exercises: instructions, translatedFeedbackFields: feedback,
        translatedMatchingFields: matchingFields,
        ...(confidence ? { checklistItems: checklists, protectedTeachingSources: sourceBlocks, legacyChoiceSets } : {}),
      })) check(count === summary[label], unit + ' ' + label + ' total drifted.');
      check(Object.entries(overlay.references).every(([id, reference]) => (id.startsWith('grammar.') || confidence) ? pair(reference.meaning) : pair(reference.title)),
        unit + ' requires bilingual Library reference presentation.');
      check(keysMatch(overlay.references, [...references]), unit + ' Library references drifted.');
      const reportCount = Object.values(overlay.report ?? {});
      check(reportCount.length === summary.reportCapabilities && reportCount.every(pair), unit + ' report coverage drifted.');
      check(retainedCues.every((id) => typeof coverage.intentionallyRetainedEnglishCues[id] === 'string') &&
        retainedCues.length === summary.retainedEnglishCues, unit + ' requires a justification for each retained English cue.');
    }
  }
  return errors;
}

function checkFoundationsLocalisation(root, units) {
  return checkStageLocalisation('foundations', root, units);
}

function checkExtensionLocalisation(root, units) {
  return checkStageLocalisation('extension', root, units);
}

function checkConfidenceLocalisation(root, units) {
  return checkStageLocalisation('confidence', root, units);
}

function checkFinnishLocalisation(root, units) {
  return checkStageLocalisation('finnish', root, units);
}

function checkFinnishExtensionLocalisation(root, units) {
  return checkStageLocalisation('finnishExtension', root, units);
}

module.exports = {
  checkFoundationsLocalisation, checkExtensionLocalisation, checkConfidenceLocalisation,
  checkFinnishLocalisation, checkFinnishExtensionLocalisation,
};
if (require.main === module) {
  const args = process.argv.slice(2);
  const check = args[0] === '--finnish' ? checkFinnishLocalisation
    : args[0] === '--confidence' ? checkConfidenceLocalisation
    : args[0] === '--extension' ? checkExtensionLocalisation : checkFoundationsLocalisation;
  const errors = check(undefined, args.filter((arg) => !arg.startsWith('--')));
  for (const error of errors) process.stderr.write(error + '\n');
  if (errors.length) process.exitCode = 1;
}
