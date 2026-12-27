// Лінивий словник має давати ті самі відповіді, що й повне розгортання nspell.
// Повний словник перевірено один раз (3 396 431 форма, 1,9 млн неслів); тут — кожна 15-та стаття, щоб тест був швидким.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const nspell = require('nspell');
const { createSpell } = require('./lazy-spell.js');
const aff = fs.readFileSync('node_modules/dictionary-uk/index.aff', 'utf8');
const lines = fs.readFileSync('node_modules/dictionary-uk/index.dic', 'utf8').split('\n');
const dic = [lines[0], ...lines.slice(1).filter((_, index) => index % 15 === 0)].join('\n');
const full = nspell(aff, dic), lazy = createSpell(aff, dic);
const forms = Object.keys(full.data);

test('лінивий словник приймає всі форми nspell з тими самими прапорцями', () => {
  assert.ok(forms.length > 100000);
  for (const form of forms) assert.deepEqual(lazy.data[form], full.data[form], form);
});

test('лінивий словник не приймає слів, яких немає в nspell', () => {
  const letters = 'аеиіоуяюєїбвгґдзклмнпрстфхцчшщьй';
  for (let index = 0; index < forms.length; index += 3) {
    const form = forms[index];
    for (const word of [form + letters[index % letters.length], form.slice(0, -1), letters[index % 7] + form]) {
      assert.equal(Boolean(lazy.data[word]), Boolean(full.data[word]), word);
    }
  }
});

// Перше коло пошуку (слова за одну помилку) — те саме, що в nspell, тож звіряємо без винятків. Друге nspell веде стільки, скільки
// треба, а ми — не довше за відведений час і без латинки та великих літер посеред слова. Тому друге коло звіряємо з великою
// межею, а окремо перевіряємо, що межа діє: коли час вийшов, варіянтів немає, а знайдене першим колом лишається.
test('перевірка регістру й варіянти заміни збігаються з nspell', () => {
  for (const word of [forms[100], forms[5000].toUpperCase(), forms[9000][0].toUpperCase() + forms[9000].slice(1), 'помилкка']) {
    assert.equal(lazy.correct(word), full.correct(word), word);
  }
  const typos = [2000, 7000, 21000, 48000, 90000].map(index => forms[index]).flatMap(form => [form + 'к', form.slice(1), form.slice(0, 2) + form.slice(1), form[1] + form[0] + form.slice(2)]);
  for (const word of typos) assert.deepEqual(lazy.suggest(word, 60000), full.suggest(word), word);
  assert.deepEqual(lazy.suggest('словнк', 60000), full.suggest('словнк'));
});

test('друге коло пошуку має межу часу, а перше — ні', () => {
  const typo = forms[2000] + 'к', far = 'перевідклацьований';
  assert.deepEqual(lazy.suggest(typo, 0), full.suggest(typo));
  assert.deepEqual(lazy.suggest(far, 0), []);
  const start = performance.now();
  assert.deepEqual(lazy.suggest(far, 50), []);
  assert.ok(performance.now() - start < 1500);
  // Урваний пошук не псує наступного.
  assert.deepEqual(lazy.suggest(typo), full.suggest(typo));
});
