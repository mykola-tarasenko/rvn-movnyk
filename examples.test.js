// Приклади з теки examples: правильного не чіпаємо, а помилки виправляємо саме так, як записано.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { create } = require('./proofreader.js');
const dictionary = name => fs.readFileSync('node_modules/dictionary-uk/' + name, 'utf8');
const proofreader = create(require('./lazy-spell.js').createSpell(dictionary('index.aff'), dictionary('index.dic')));
const files = (dir, extension) => fs.readdirSync(path.join('examples', dir)).filter(name => name.endsWith(extension)).sort();
const lines = (dir, name) => fs.readFileSync(path.join('examples', dir, name), 'utf8').split(/\r?\n/u).filter(line => line.trim() && !line.startsWith('##'));
const hint = item => `${item.from}→${item.replacements.join('/')}`;

for (const name of files('right', '.txt')) test(`правильні речення без змін і підказок: ${name}`, () => {
  const wrong = [];
  for (const text of lines('right', name)) {
    const result = proofreader.analyze(text);
    if (result.text !== text) wrong.push(`${text}\n    змінено: ${result.text}`);
    for (const item of result.issues) wrong.push(`${text}\n    підказка: ${hint(item)} (${item.message})`);
  }
  assert.equal(wrong.length, 0, `\n  ${wrong.length}:\n  ${wrong.join('\n  ')}`);
});

for (const name of files('changes', '.tsv')) test(`виправлення й підказки за зразком: ${name}`, () => {
  const wrong = [];
  for (const line of lines('changes', name)) {
    const [text, expected, hints] = line.split('\t');
    const result = proofreader.analyze(text), wanted = expected === '=' ? text : expected;
    if (result.text !== wanted) wrong.push(`${text}\n    вийшло: ${result.text}\n    має бути: ${wanted}`);
    const found = result.issues.map(hint).join('; ') || '—';
    if (hints !== '*' && found !== hints) wrong.push(`${text}\n    підказки: ${found}\n    мають бути: ${hints}`);
  }
  assert.equal(wrong.length, 0, `\n  ${wrong.length}:\n  ${wrong.join('\n  ')}`);
});

// Заголовок чи рядок без крапки — теж межа: слово з кінця одного рядка не керує першим словом наступного.
test('сусідні рядки не впливають один на одного', () => {
  const wrong = [];
  for (const name of files('right', '.txt')) {
    const list = lines('right', name).map(line => line.replace(/[.!?…]+$/u, ''));
    for (let index = 1; index < list.length; index++) {
      const text = list[index - 1] + '\n\n' + list[index], result = proofreader.analyze(text).text;
      if (result !== text) wrong.push(JSON.stringify(text) + '\n    змінено: ' + JSON.stringify(result));
    }
  }
  assert.equal(wrong.length, 0, `\n  ${wrong.length}:\n  ${wrong.join('\n  ')}`);
});

test('повторна перевірка прикладів нічого не міняє', () => {
  for (const name of files('changes', '.tsv')) for (const line of lines('changes', name)) {
    const once = proofreader.analyze(line.split('\t')[0]).text;
    assert.equal(proofreader.analyze(once).text, once, line);
  }
});

test('пояснення підказок не звертаються до людини: їх показують і сайт, і адмінка', () => {
  const messages = new Set(files('changes', '.tsv').flatMap(name => lines('changes', name)).flatMap(line => proofreader.analyze(line.split('\t')[0]).issues.map(item => item.message)));
  assert.ok(messages.size > 15);
  for (const message of messages) assert.doesNotMatch(message.replace(/«[^»]*»|„[^“]*“/gu, ''), /(?<!\p{L})(?:\p{L}+(?:іть|йте|рте|ьте)|ви|ти|ваш\p{L}*|твій|твоє?)(?!\p{L})/u);
});
