const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Scoped to literal UI text. Dynamic learner text, authored course fields and canonical IDs
// are outside this check. Translation calls are type-checked against the resource keys.
const visible = new Set([
  'accessibilityLabel', 'accessibilityHint', 'description', 'detail', 'heading', 'label',
  'placeholder', 'title',
]);
function uiFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? uiFiles(file) : file.endsWith('.tsx') ? [file] : [];
  });
}

function audit(root) {
  const issues = [];
  for (const file of [...uiFiles(path.join(root, 'app')), ...uiFiles(path.join(root, 'src'))]) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const add = (node, copy) => {
      const value = copy.trim().replace(/\s+/gu, ' ');
      if (!/\p{L}{2,}/u.test(value) || /^(Aa ✦|Vokri|Vokri Cards|vokri)$/u.test(value)) return;
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      issues.push({ file: path.relative(root, file), line: line + 1, value });
    };
    function visit(node) {
      if (ts.isJsxText(node)) add(node, node.text);
      if (ts.isJsxAttribute(node) && visible.has(node.name.getText(source))) {
        const value = node.initializer;
        if (value && ts.isStringLiteral(value)) add(node, value.text);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return issues;
}

module.exports = { audit };
if (require.main === module) {
  const issues = audit(path.resolve(__dirname, '../..'));
  const vocabulary = require('./vocabulary.cjs').checkVocabularyLocalisation();
  const { checkFoundationsLocalisation, checkExtensionLocalisation, checkConfidenceLocalisation, checkFinnishLocalisation, checkFinnishExtensionLocalisation } = require('./foundations.cjs');
  const course = [...checkFoundationsLocalisation(), ...checkExtensionLocalisation(), ...checkConfidenceLocalisation(), ...checkFinnishLocalisation(), ...checkFinnishExtensionLocalisation(),
    ...require('./coverage.cjs').checkCoverage()];
  for (const error of course) process.stderr.write(error + '\n');
  for (const error of vocabulary) process.stderr.write(error + '\n');
  for (const { file, line, value } of issues) process.stderr.write(`${file}:${line} ${value}\n`);
  if (issues.length || vocabulary.length || course.length) process.exitCode = 1;
}
