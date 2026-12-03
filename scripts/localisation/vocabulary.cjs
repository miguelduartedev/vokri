const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const base = path.join(root, 'src/content/vocabulary');
const canonical = (language) => JSON.parse(fs.readFileSync(path.join(base, 'generated', language + '.json'), 'utf8'));
const same = (text) => text.normalize('NFC').trim().toLowerCase();
const validText = (text) => typeof text === 'string' && text.trim() === text && text.length > 0;
const locales = ['sv', 'fi'];

function dictionary(file, errors) {
  const name = path.join(base, 'localised', file);
  const raw = fs.readFileSync(name, 'utf8');
  const ast = ts.parseJsonText(file, raw);
  function visit(node) {
    if (ts.isObjectLiteralExpression(node)) {
      const keys = new Set();
      for (const prop of node.properties) {
        const key = prop.name?.text;
        if (!key || keys.has(key)) errors.push(file + ' has a missing or duplicate key ' + key);
        keys.add(key);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  const value = JSON.parse(raw);
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    errors.push(file + ' must be keyed by canonical word ID');
    return {};
  }
  return value;
}

function checkVocabularyLocalisation(only) {
  const errors = [];
  const notes = dictionary('notes.json', errors);
  const coverage = JSON.parse(fs.readFileSync(path.join(root, 'docs/curriculum/vocabulary/multilingual-coverage.json'), 'utf8'));
  const all = new Map(locales.flatMap((language) => canonical(language).map((item) => [item.wordId, item])));
  for (const [id, translations] of Object.entries(notes)) {
    if (!all.get(id)?.notes) errors.push('Note without a canonical source: ' + id);
    if (!translations || Array.isArray(translations) || typeof translations !== 'object' ||
        Object.keys(translations).length !== locales.length || !locales.every((locale) => validText(translations[locale])))
      errors.push('A note must have exactly Swedish and Finnish prose: ' + id);
  }
  for (const language of locales.filter((locale) => !only || locale === only)) {
    const target = language === 'sv' ? 'fi' : 'sv';
    const rows = canonical(language);
    const byId = new Map(rows.map((item) => [item.wordId, item]));
    const translated = dictionary(language + '-' + target + '.json', errors);
    const report = coverage.catalogues[language];
    const identical = new Set(report.sharedEnglishSpellings);
    const usedShared = new Set();
    if (rows.length !== 2000 || byId.size !== 2000 || Object.keys(translated).length !== 2000)
      errors.push(language + ' must have exactly 2,000 canonical and translated IDs');
    for (const [id, fields] of Object.entries(translated)) {
      const item = byId.get(id);
      if (!item) { errors.push('Wrong catalogue or unknown word ID: ' + id); continue; }
      if (!Array.isArray(fields) || fields.length !== (item.example ? 2 : 1) || !fields.every(validText)) {
        errors.push('Wrong value or missing meaning/example: ' + id);
        continue;
      }
      const [meaning, example] = fields;
      if (same(meaning) === same(item.english)) {
        usedShared.add(id);
        if (!identical.has(id)) errors.push('Unverified identical English meaning: ' + id);
      }
      if (example && [item.example.english, item.example.learning].some((text) => same(text) === same(example)))
        errors.push('Example appears copied from the original or English: ' + id);
    }
    const exampleCount = rows.filter((item) => item.example).length;
    const noteCount = rows.filter((item) => item.notes).length;
    if (identical.size !== usedShared.size) errors.push('Unused identical-English exceptions for ' + language);
    if (rows.some((item) => item.notes && !Object.hasOwn(notes, item.wordId))) errors.push('Missing note for ' + language);
    if (report.identities !== rows.length || report.examples.canonical !== exampleCount ||
        report.examples.translated !== Object.values(translated).filter((entry) => entry?.length === 2).length ||
        report.notes.canonical !== noteCount || !locales.every((locale) => report.notes[locale] === noteCount) ||
        Object.values(report.meanings).reduce((total, count) => total + count, 0) !== rows.length)
      errors.push('Stale coverage totals for ' + language);
  }
  return errors;
}

module.exports = { checkVocabularyLocalisation };
if (require.main === module) {
  const language = process.argv[2];
  if (language && !locales.includes(language)) throw Error('Expected sv or fi');
  const errors = checkVocabularyLocalisation(language);
  for (const error of errors) process.stderr.write(error + '\n');
  if (errors.length) process.exitCode = 1;
}
