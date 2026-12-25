// Перевірки за всім словником: «певне» виправлення приймають не дивлячись, тож тут шукаємо хибні й зворотні.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const engine = require('./engine.js');
const { create } = require('./proofreader.js');
const dic = fs.readFileSync('node_modules/dictionary-uk/index.dic', 'utf8');
const spell = require('./lazy-spell.js').createSpell(fs.readFileSync('node_modules/dictionary-uk/index.aff', 'utf8'), dic);
const proofreader = create(spell);
const analyze = (text, options) => proofreader.analyze(text, options);
const lemmas = [...new Set(dic.split('\n').slice(1).map(line => line.split('/')[0].trim()).filter(Boolean))];
const edit = (text, options = {}) => engine.edit(text, { euphony: false, known: word => spell.correct(word), ...options });
const hints = (text, ...types) => analyze(text).issues.filter(item => types.includes(item.type)).map(item => `${text}: ${item.from} → ${item.replacements.join('/')}`);

test('дієслова на -клася, -клась — не «кляса»', () => {
  const verbs = lemmas.filter(lemma => /(?:к|г|кну)тися$/u.test(lemma)).flatMap(lemma => spell.forms(lemma)).filter(form => /клас[яь]$/u.test(form));
  assert.ok(verbs.length > 100);
  for (const form of verbs) { const result = edit(form); assert.equal(result.text, form); assert.equal(result.reviews.length, 0, form); }
  assert.equal(edit('Вона зреклася слави, картопля спеклася, рана запеклась.').text, 'Вона зреклася слави, картопля спеклася, рана запеклась.');
});

test('корінь РВН: відмінки, апостроф, омоніми', () => {
  for (const [from, to] of [['У міфі.', 'У міті.'], ['Багато міфів.', 'Багато мітів.'], ['Міфічний, міфізувати.', 'Мітичний, мітизувати.'],
    ['Пан’європейський рух.', 'Паневропейський рух.'], ['Безефірний.', 'Безетерний.'], ['Кількаплановий, неспланований.', 'Кількапляновий, несплянований.'],
    ['Звуколабораторія.', 'Звуколябораторія.']]) assert.equal(edit(from).text, to);
  for (const text of ['Карфагенцю, карфагенців.', 'Колаборант, колаборатор.', 'Атріум.']) assert.equal(engine.edit(text).text, text);
  // Похідні, яких путівник не визначає, лише пропонуємо — в усіх відмінках.
  for (const form of ['планка', 'планці', 'планок', 'планкою', 'Ломбардія', 'Ломбардії', 'Ломбардію']) {
    assert.equal(edit(form).text, form); assert.equal(edit(form).reviews.length, 1, form);
  }
});

test('власну назву, що збігається зі звичайним словом, лише пропонуємо', () => {
  const inside = analyze('Ми їздили в Гвардійське й читали газету Марафон.', { euphony: false });
  assert.equal(inside.text, 'Ми їздили в Гвардійське й читали газету Марафон.');
  assert.deepEqual(inside.issues.filter(item => item.type === 'rvn').map(item => item.replacements), [['Ґвардійське'], ['Маратон']]);
  assert.equal(edit('Марафон відбувся.', {}).text, 'Маратон відбувся.');
  assert.equal(analyze('Марафон відбувся. Наш марафон.').text, 'Маратон відбувся. Наш маратон.');
  assert.equal(analyze('Гвардійське розташоване поруч.').text, 'Гвардійське розташоване поруч.');
});

test('«залом» — орудний відмінок лише після прийменника, инакше це може бути залом криги', () => {
  assert.equal(edit('Сидимо за залом. За кінозалом парк.').text, 'Сидимо за залею. За кінозалею парк.');
  const result = edit('На річці утворився залом.');
  assert.equal(result.text, 'На річці утворився залом.');
  assert.equal(result.reviews.length, 1);
});

test('«класу» й «залу»: давальний не сплутуємо з родовим', () => {
  assert.equal(edit('Завдяки класу. Завдяки залу. Учні 9 класу прийшли. Журнал класу.').text, 'Завдяки клясі. Завдяки залі. Учні 9 кляси прийшли. Журнал кляси.');
  for (const text of ['Вона дала класу завдання.', 'Він допоміг класу.', 'Подякували класу.']) {
    assert.equal(edit(text).text, text);
    assert.deepEqual(edit(text).reviews.map(item => item.replacements), [['кляси', 'клясі']]);
  }
  assert.deepEqual(edit('Нашому класу. Нашого класу.').reviews.map(item => item.replacements), [['Нашій клясі'], ['Нашої кляси']]);
  assert.equal(edit('Там були клас і зала.').reviews.length, 1);
});

test('«який» і присудок після «клас», «зал» узгоджуємо разом з іменником', () => {
  for (const [text, from, replacements] of [
    ['Зайшли до залу, який ремонтують.', 'залу, який', ['залі, яка', 'залі, яку']],
    ['Живе у класі, який не прибрав ніхто.', 'класі, який не прибрав', ['клясі, яка не прибрала']],
    ['За залом, у якому тихо.', 'залом, у якому', ['залею, у якій']],
    ['Клас, що був першим.', 'Клас, що був', ['Кляса, що була']]
  ]) {
    const result = edit(text);
    assert.equal(result.text, text);
    assert.deepEqual(result.reviews.map(item => [item.from, item.replacements]), [[from, replacements]]);
  }
  assert.equal(edit('Він сказав у класі, що прийде. Класи, які перемогли.').text, 'Він сказав у клясі, що прийде. Кляси, які перемогли.');
});

test('родовий на -ости не чіпає множини й нової частини речення', () => {
  for (const text of ['Крім того, прості люди прийшли.', 'Після вечері, гості пішли.', 'Подарунок для Кості.', 'Не було світла, і гості пішли.',
    'Для людей, можливості яких обмежені, це важливо.', 'Крім того, можливості й ресурси зросли.'])
    assert.equal(edit(text).text, text);
  assert.equal(edit('Без радості, гідності й сміливості. Не було ні щедрості, ні милості.').text, 'Без радости, гідности й сміливости. Не було ні щедрости, ні милости.');
  assert.deepEqual(hints('Прості люди. Гості прийшли.', 'case'), []);
});

test('прямі лапки: певна лише однозначна пара', () => {
  const quotes = text => analyze(text, { euphony: false, spelling: false, grammar: false });
  for (const [from, to] of [['Гурт "Мова" і "Слово".', 'Гурт «Мова» і «Слово».'], ['"Так", — сказав він ("друг").', '«Так», — сказав він («друг»).'], ['"Одеса 600" запросила.', '«Одеса 600» запросила.']])
    assert.equal(quotes(from).text, to);
  for (const text of ['Він сказав: "а "б" в".', 'Гурт "Океан Ельзи" і "Мова.', '24" монітор і 27" монітор.', 'Монітор 24" і "Мова".', 'слово"слово"слово']) assert.equal(quotes(text).text, text);
  // Непарна лапка в одному рядку не заважає иншим рядкам.
  assert.equal(quotes('Гурт "Мова.\nГурт "Слово".').text, 'Гурт "Мова.\nГурт «Слово».');
  const unclear = text => quotes(text).issues.filter(item => item.message.startsWith('Прямі лапки')).length;
  assert.equal(unclear('Він сказав: "а "б" в".'), 1);
  assert.equal(unclear('24" монітор і 27" монітор.'), 0);
});

test('друге застосування нічого не міняє, а форми РВН відомі словникові', () => {
  // Усі форми слів, де є літери кореня або «клас» чи «зал», та кожне тридцяте слово словника.
  const letters = new RegExp([...engine.roots().map(rule => rule.from), 'клас', 'зал', 'бацил', 'медіа', 'телеграм', 'інстаграм'].join('|'), 'iu');
  const forms = [...new Set(lemmas.filter((lemma, i) => i % 30 === 0 || letters.test(lemma)).flatMap(lemma => spell.forms(lemma)))];
  assert.ok(forms.length > 100000, String(forms.length));
  const options = { euphony: false, typography: false };
  const changed = forms.filter(form => { const result = edit(form); return result.text !== form || result.reviews.length; });
  assert.ok(changed.length > 20000, String(changed.length));
  for (let i = 0; i < changed.length; i += 40) {
    const source = changed.slice(i, i + 40).join('\n'), first = analyze(source, options), second = analyze(first.text, options);
    assert.equal(second.text, first.text);
    const spelling = result => result.issues.filter(item => item.type === 'spelling');
    // Слово, невідоме й у стандартному написанні (частини складних слів), не рахуємо.
    const unknown = spelling(second);
    if (unknown.length) assert.ok(unknown.length <= spelling(analyze(source, { ...options, initial: false, loans: false, ending: false })).length, unknown.map(item => item.from).join(', '));
    assert.deepEqual(second.issues.filter(item => ['grammar', 'number'].includes(item.type)), []);
  }
});

test('милозвучність не залежить від того, котрим проходом виправлено сусіднє слово', () => {
  for (const text of ['Мама і Європа.', 'Мама і Instagram.', 'Тато і інша мама в Європі.', 'Він у ефірі й у Європі.', 'Брат з спеціальним агентом.']) {
    const first = engine.edit(text).text;
    assert.equal(engine.edit(first).text, first, text);
  }
  assert.equal(engine.edit('Мама і Європа.').text, 'Мама й Европа.');
});

test('узгодження з «кляса» й «заля» в усіх відмінках, з означенням до й після', () => {
  const cases = { nom: ['цікава', 'кляса', 'заля'], gen: ['цікавої', 'кляси', 'залі'], dat: ['цікавій', 'клясі', 'залі'], acc: ['цікаву', 'клясу', 'залю'], ins: ['цікавою', 'клясою', 'залею'],
    pl: ['цікаві', 'кляси', 'залі'], genPl: ['цікавих', 'кляс', 'заль'], datPl: ['цікавим', 'клясам', 'залям'], insPl: ['цікавими', 'клясами', 'залями'], locPl: ['цікавих', 'клясах', 'залях'] };
  const wrong = [];
  for (const [adjective, first, second] of Object.values(cases)) {
    for (const noun of [first, 'майстер-' + first, 'бізнес-' + first, 'спец' + first, second, 'конференц-' + second, 'кіно' + second, 'спорт' + second]) {
      for (const text of [`${adjective} ${noun}`, `${noun} ${adjective}`, `Це ${adjective} й велика ${noun}`, `${noun} була ${adjective}`]) {
        const result = analyze(text, { euphony: false, punctuation: false, typography: false });
        if (result.text !== text) wrong.push(text + ' → ' + result.text);
        wrong.push(...result.issues.map(item => `${text}: ${item.from} → ${item.replacements.join('/')} (${item.type})`));
      }
    }
  }
  assert.deepEqual(wrong, []);
  // Хибний рід і далі помічаємо, а в складному слові з різними частинами роду не вгадуємо.
  assert.ok(analyze('Відбулася цікавий майстер-кляса.').issues.some(item => item.type === 'grammar' && item.replacements.includes('цікава')));
  assert.ok(analyze('Новий заля.').issues.some(item => item.type === 'grammar' && item.replacements.includes('Нова')));
  for (const text of ['Нова веб-сторінка.', 'Важлива прес-конференція.', 'Гарна топ-модель.', 'Дві майстер-кляси.', 'П’ять майстер-кляс.', 'Три веб-сторінки.', 'Дві нові кляси.', 'Обидві залі.', 'П’ять заль.', 'Півтори кляси.'])
    assert.deepEqual(hints(text, 'grammar', 'number', 'spelling', 'rvn').filter(hint => !/: веб /u.test(hint)), [], text);
});

test('прийнята підказка для «клас» і «зал» не дістає нових підказок', () => {
  for (const text of ['Відбувся цікавий майстер-клас.', 'Великий зал.', 'Два нові класи.', 'Зал був повний.', 'Наш клас переміг.', 'Ми зайшли у великий зал.', 'У новому класі тихо.', 'Перед великим залом стояли люди.', 'Обидва зали.', 'Клас.']) {
    const first = analyze(text, { euphony: false });
    const fixes = first.issues.filter(item => item.type === 'rvn');
    assert.equal(fixes.length, 1, text);
    for (const replacement of fixes[0].replacements) {
      const accepted = first.text.slice(0, fixes[0].start) + replacement + first.text.slice(fixes[0].end), second = analyze(accepted, { euphony: false });
      assert.equal(second.text, accepted);
      assert.deepEqual(second.issues.filter(item => item.type !== 'case').map(item => `${accepted}: ${item.from} → ${item.replacements.join('/')}`), []);
    }
  }
});

// Текст, уже написаний за путівником: різні правила, відмінки, складні слова.
const RVN_TEXT = `
Відбулася цікава майстер-кляса.
Наша майстер-кляса була безплатна й корисна.
Ми провели дві цікаві майстер-кляси.
На майстер-клясі навчали писати дописи.
Перед майстер-клясою ми підготували велику залю.
Після цікавої майстер-кляси учасники не розходилися.
Нову майстер-клясу проведе Олена.
Велика заля вміщує двісті людей.
У великій залі було тихо.
Ми зайшли у велику залю.
Світла й простора заля сподобалася всім.
Конференц-заля вже готова.
Біля конференц-залі стояли волонтери.
За спортзалею починається парк.
Обидві залі були повні.
Кінозаля стара, але гарна.
Дев’ята кляса прийшла першою.
Учні сьомої кляси написали твір.
У нашій клясі двадцять учнів.
П’ять кляс пішли до театру.
Першоклясники вивчили вірш.
Клясична музика лунала в авдиторії.
Вона зреклася посади.
Картопля спеклася швидко.
Рана вже запеклася.
Міжклясові змагання відбудуться восени.
Плян роботи готовий.
Ми плянуємо нову зустріч.
Плянований захід перенесли на середу.
Позаплянова нарада тривала годину.
Генеральний плян міста змінили.
Матеріяли для авдиторії вже надруковано.
Ці матеріяли корисні для викладачів.
Обидва варіянти добрі.
Найкращий варіянт обрала спільнота.
Геніяльний задум потребує праці.
Соціяльна мережа зросла.
Спеціяльний аґент написав звіт.
Аґентство підготувало новий проєкт.
Ініціятива громади отримала підтримку.
Без ініціятивности немає розвитку.
Українська інтеліґенція творила нову культуру.
Лінґвісти досліджують діялекти.
Міґрація птахів почалася рано.
Европейський союз ухвалив рішення.
Европейська спільнота підтримала нас.
Мама й Европа — головні слова в цьому вірші.
Мітологія давніх народів цікавить учнів.
У міті йдеться про героя.
Багато мітів записали мандрівники.
Етер почнеться о сьомій.
Катедра української мови запрошує на лекцію.
Маратон відбудеться в неділю.
Ортографія змінювалася кілька разів.
Невтральний тон кращий за гнівний.
Фавна Карпат дуже багата.
Авдит завершили вчасно.
Инший шлях довший, але безпечніший.
Иноді варто відпочити.
Иноземні гості приїхали вранці.
Инакше ми не встигнемо.
Без любови й радости немає життя.
Боротьба за незалежність потребує єдности.
До смерти поета минуло два роки.
День незалежности святкує вся країна.
Для повної відповідальности бракує досвіду.
Крім того, прості люди теж мають право голосу.
Гості прийшли вчасно.
Завдяки можливості навчатися ми зросли.
Меморіял відкрили навесні.
Тріюмф команди був заслужений.
Радіюс кола дорівнює п’яти сантиметрам.
Лямпа на столі світить яскраво.
Нова плятформа працює добре.
Балянс сил змінився.
Шабльон листа лежить у теці.
Лябораторія отримала нове обладнання.
Блокпост стоїть біля мосту.
Клявіша зламалася.
Деклямація вірша тривала дві хвилини.
Бльокада міста скінчилася.
Кольорит старої Одеси неповторний.
Гурт «Слово» виступив із новою піснею.
Нова веб-сторінка вже працює.
Важлива прес-конференція відбудеться завтра.
Телеґрам-канал читають тисячі людей.
Наш Інстаґрам оновлюємо щодня.
Медіяпростір потребує якісного змісту.
Планета Земля має один супутник.
Кефір корисний для здоров’я.
Паневропейський рух зародився давно.
Волонтерки ґарантують безпеку дітей.
Елеґантна сукня висить у шафі.
Дириґент підняв руку.
`.trim().split('\n');

test('текст за путівником не дістає ні виправлень, ні підказок', () => {
  assert.ok(RVN_TEXT.length >= 90);
  for (const text of [...RVN_TEXT, RVN_TEXT.join(' ')]) {
    const result = analyze(text);
    assert.deepEqual(result.changes.map(change => `${change.from} → ${change.to}`), [], text);
    assert.deepEqual(result.issues.map(item => `${item.type}: ${item.from} → ${item.replacements.join('/')}`), [], text);
  }
});

test('іменники РВН узгоджуються з означенням і числівником', () => {
  const rules = require('./grammar-rules.js').create(spell);
  const written = word => { const result = edit(word); return result.text !== word ? result.text : result.reviews[0]?.replacements[0] || word; };
  const found = [];
  let count = 0;
  for (const lemma of lemmas) {
    if (lemma[0] !== lemma[0].toLocaleLowerCase('uk') || written(lemma) === lemma) continue;
    const forms = rules.nounParadigm(lemma);
    // «Клас» і «зал» міняють рід, їх перевірено окремо.
    if (!forms?.gender || /(?:клас|зал)$/u.test(lemma)) continue;
    count++;
    const pick = (m, f, n) => ({ m, f, n })[forms.gender];
    found.push(...[`${pick('новий', 'нова', 'нове')} ${written(lemma)}`, `${pick('два', 'дві', 'два')} ${written(forms.few[0])}`, `п’ять нових ${written(forms.many[0])}`]
      .flatMap(text => analyze(text, { euphony: false, punctuation: false }).issues.map(item => `${text}: ${item.from} → ${item.replacements.join('/')}`)));
  }
  assert.ok(count > 600, String(count));
  assert.deepEqual(found, []);
});
