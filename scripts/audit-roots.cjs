// Аудит коренів і загальних правил РВН за повним словником: які слова змінюються, які лише пропонуються, які пропущено.
// Запуск: node scripts/audit-roots.cjs [корінь ...] [--all], наприклад «клуб», «євро» чи загальне «іа», «іу», «нг».
// Без --all автоматичні зміни показано лише кількістю.
// Окремо — «лише у формах»: літери кореня з'являються аж у відміненому слові («зректися» → «зреклася»), і в переліку
// основ такого не видно. Саме там ховаються омоніми. Ще окремо — форми, з якими правило поводиться инакше, ніж з основою.
const fs = require('node:fs');
const path = require('node:path');
const engine = require('../engine.js');
const { createSpell } = require('../lazy-spell.js');
const project = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const showAll = args.includes('--all');
const only = args.filter(arg => !arg.startsWith('--')).map(arg => arg.toLocaleLowerCase('uk'));
const dic = fs.readFileSync(path.join(project, 'vendor', 'dictionary-uk-index.dic'), 'utf8');
const plain = word => word.toLocaleLowerCase('uk').replace(/[’ʼ]/g, "'");
const stems = [...new Set(dic.split('\n').slice(1).map(line => line.split('/')[0].trim()).filter(Boolean))];
const lemmas = [...new Set(stems.map(plain))];
// Слова, відомі лише з великої літери: з них загальне правило міняє підказкою тільки названі в ньому (names), а Діану чи Флемінга не чіпає.
const common = new Set(stems.filter(stem => stem === stem.toLocaleLowerCase('uk')).map(plain));
const roots = engine.roots().filter(rule => !only.length || only.includes(rule.from));

const spell = createSpell(fs.readFileSync(path.join(project, 'vendor', 'dictionary-uk-index.aff'), 'utf8'), dic);
const hidden = new Map(roots.map(rule => [rule.from, new Map()])), uneven = new Map(roots.map(rule => [rule.from, new Map()]));
const note = (map, key, value) => map.set(key, (map.get(key) || new Set()).add(value));
for (const stem of stems) {
  const lemma = plain(stem);
  for (const form of spell.forms(stem).map(plain)) {
    for (const rule of roots) {
      if (!form.includes(rule.from)) continue;
      const status = rule.status(form), own = rule.status(lemma);
      if (status && !own) note(hidden.get(rule.from), lemma, `${form} (${status})`);
      else if (status && own !== status) note(uneven.get(rule.from), `${lemma} (${own})`, `${form} (${status})`);
    }
  }
}
const list = map => [...map].map(([lemma, forms]) => `${lemma}: ${[...forms].join(', ')}`).join('; ');

let total = 0;
for (const rule of roots) {
  const groups = { auto: [], review: [], skip: [], names: [] };
  for (const lemma of lemmas) {
    const status = rule.status(lemma), named = status && status !== 'skip' && !common.has(lemma) && rule.names && !rule.names.test(lemma);
    if (named) groups.names.push(lemma);
    else if (status) groups[status].push(status === 'skip' ? lemma : lemma + ' → ' + engine.rootForm(lemma).to);
  }
  total += groups.auto.length;
  console.log(`\n${rule.from} → ${rule.to} (${rule.label}): змінюється ${groups.auto.length}, на перевірку ${groups.review.length}, пропущено ${groups.skip.length}`);
  if (showAll && groups.auto.length) console.log('  змінюється: ' + groups.auto.join('; '));
  if (groups.review.length) console.log('  на перевірку: ' + groups.review.join('; '));
  if (groups.skip.length) console.log('  пропущено: ' + groups.skip.join(', '));
  if (groups.names.length) console.log('  імена й назви, яких не чіпаємо: ' + groups.names.join(', '));
  if (hidden.get(rule.from).size) console.log('  лише у формах: ' + list(hidden.get(rule.from)));
  if (uneven.get(rule.from).size) console.log('  форма инакше, ніж основа: ' + list(uneven.get(rule.from)));
}
console.log(`\nСловникових статей: ${lemmas.length}; автоматичних змін за коренями: ${total}.`);
