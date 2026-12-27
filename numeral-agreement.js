/* Контекстні підказки для кількісних числівників; жодних автоматичних замін. */
(function (root) {
  'use strict';
  const engine = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.RVNEditor;

  const TOKEN = /\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[,.]\d+)?|\d+(?:[,.]\d+)?|[\p{L}\p{M}]+(?:['’ʼ][\p{L}\p{M}]+)*/gu;
  const numberWords = new Set((
    'нуль один одна одне два дві три чотири п’ять шість сім вісім дев’ять десять ' +
    'одинадцять дванадцять тринадцять чотирнадцять п’ятнадцять шістнадцять сімнадцять вісімнадцять дев’ятнадцять ' +
    'двадцять тридцять сорок п’ятдесят шістдесят сімдесят вісімдесят дев’яносто ' +
    'сто двісті триста чотириста п’ятсот шістсот сімсот вісімсот дев’ятсот ' +
    'тисяча тисячі тисяч мільйон мільйони мільйонів мільярд мільярди мільярдів трильйон трильйони трильйонів ' +
    'півтора півтори півтораста обидва обидві двоє троє четверо п’ятеро кілька декілька'
  ).split(' '));
  const prepositions = new Set('до від для без після перед поміж між серед із зі з понад біля коло навколо поблизу завдяки'.split(' '));
  // Після цих слів у родовому стоїть уся сполука, тож «2 тижнів», «3 осіб», «3 тисяч» — правильно.
  const GENITIVE_BEFORE = new Set(('протягом упродовж впродовж уподовж близько більше менше довше коротше далі вище нижче старше молодше пізніше раніше ' +
    'крім окрім щодо стосовно проти замість заради задля внаслідок унаслідок посеред участи участю').split(' '));
  // Міра й склад керують родовим і після прийменника: «у віці 22 років», «за результатами 2 перевірок», «у команді 3 дизайнерів».
  const GENITIVE_HEADS = new Set(('вік склад розмір кількість обсяг сума вартість термін строк тривалість висота ширина довжина глибина відстань вага місткість потужність ' +
    'результат підсумок підтримка перелік список аналіз перевірка огляд група команда загін гурт комісія').split(' '));
  const GENITIVE_VERBS = new Set('досягти досягнути досягати сягнути сягати бракувати забракнути вистачити вистачати потребувати вимагати дотримуватися дотриматися уникати уникнути позбутися зазнати зазнавати домогтися'.split(' '));
  // Число після цих слів — номер, а не кількість: «стаття 10 Конституції», «автобус 145 маршруту».
  const LABELS = new Set(('стаття частина пункт підпункт абзац розділ підрозділ глава параграф додаток таблиця рисунок форма тема модуль блок урок лекція слайд крок вправа тур етап ' +
    'група клас кляса курс школа гімназія ліцей лікарня поліклініка будинок корпус квартира під\'їзд поверх кабінет авдиторія аудиторія кімната маршрут автобус трамвай тролейбус маршрутка рейс потяг ' +
    'номер том випуск серія епізод сезон версія рівень варіянт варіант станція сторінка рядок колонка графа наказ рішення розпорядження постанова закон лист протокол квиток').split(' '));
  const LABEL_ABBREVIATIONS = new Set('ст ч п пп гл розд дод буд кв корп каб стор т вип'.split(' '));
  const MONTHS = new Set('січень лютий березень квітень травень червень липень серпень вересень жовтень листопад грудень'.split(' '));
  // Те, що завжди лічать: «за 1500 гривень» — не рік, «група 5 осіб» — не номер групи.
  const COUNTED = new Set('гривня копійка долар євро евро злотий особа людина учасник учасниця мешканець мешканка студент волонтер глядач слово примірник наліпка кілометр метр кілограм грам літр тонна година хвилина відсоток раз'.split(' '));
  // Лічильні іменники: з числом узгоджуються самі («2 тисячі», «5 тисяч»), а наступний іменник — завжди в родовому множини.
  const SCALES = new Map();
  for (const [one, few, many, genSing, gender] of [['тисяча', 'тисячі', 'тисяч', 'тисячі', 'f'], ['мільйон', 'мільйони', 'мільйонів', 'мільйона', 'm'],
    ['мільярд', 'мільярди', 'мільярдів', 'мільярда', 'm'], ['трильйон', 'трильйони', 'трильйонів', 'трильйона', 'm']])
    for (const form of [one, few, many]) SCALES.set(form, { one, few, many, fraction: genSing, gender });
  const SCALE_ABBREVIATIONS = new Set(['тис', 'млн', 'млрд', 'трлн']);
  // З цифрою ці іменники зазвичай порядкові: «5 клас», «3 курс», «посів 2 місце».
  const ORDINAL = new Set('клас кляса курс поверх корпус пункт розділ том етап тур сезон раунд рівень ряд місце номер семестр блок сектор'.split(' '));
  // Ці з цифрою теж порядкові, коли стоять в однині: «28 бригада», «8 скликання», «20 століття», «3 ступеня».
  const NUMBERED = new Set('століття сторіччя тисячоліття скликання ступінь категорія розряд маршрут трамвай автобус тролейбус станція бригада батальйон полк дивізія канал число річниця'.split(' '));
  // А ці частіше рахують, тож порядковими вважаємо їх лише без дієслова в множині перед числом: «10 стаття визначає», але «Провели 5 урок».
  const SOMETIMES_ORDINAL = new Set('стаття година день тиждень місяць рік крок правило урок лекція група школа гімназія випуск серія епізод тема модуль особа відміна зміна сторінка частина глава відділення фестиваль район мікрорайон округ квартал загін курінь перемога'.split(' '));
  const TIME_NOUNS = new Set('рік місяць тиждень день година хвилина вечір ранок ніч'.split(' '));
  const DAYTIME = new Set('ранку вечора ночі дня'.split(' '));
  // Назви істот, у яких знахідний множини збігається з родовим (крім тих, що є в grammar-rules.js).
  const PEOPLE = new Set(('інспектор модератор оператор копірайтер спонсор водій продавець відвідувач відвідувачка власник власниця офіціант офіціянт турист туристка біженець біженка побратим мовознавець тарасівець пташка кіт пес собака автор авторка актор актриса архітектор боєць воїн вояк брат сестра дід бабуся онук онука приятель приятелька гравець громадянин громадянка дизайнер дизайнерка директор директорка донька дочка дослідник дослідниця історик кандидат кандидатка ' +
    'керівник керівниця командир координатор координаторка лектор лекторка лікарка лавреат лавреатка менеджер менеджерка митець мисткиня музикант одесит одеситка окупант офіцер перекладач перекладачка ' +
    'переможець переможниця письменник письменниця підписник підписниця підприємець підприємиця помічник помічниця поет поетеса поліціянт правник правниця професор режисер режисерка редактор редакторка родич ' +
    'росіянин солдат спікер спікерка син співак співачка товариш українець українка фотограф хлопчик дівчинка художник художниця школяр школярка юнак юрист юристка').split(' '));
  const SPAN_BEFORE = new Set('протягом упродовж впродовж уподовж кожні через'.split(' '));
  const ACCUSATIVE_BEFORE = new Set('на про через за у в'.split(' '));
  // Дієслова без прямого додатка: «прийшло 3 волонтерів» — помилка, а «нагородили 3 волонтерів» — ні.
  const INTRANSITIVE = new Set(('прийти приходити прибути прибувати приїхати приїздити приїжджати бути жити працювати стати ставати вийти виходити зайти заходити увійти входити ' +
    'піти йти загинути гинути померти вмирати стояти сидіти чергувати служити виступити виступати захворіти зникнути').split(' '));
  const DETERMINERS = new Set('наш наша наше наші наших ваш ваша ваше ваші ваших мій моя моє мої моїх твій твоя твоє твої твоїх свій своя своє свої своїх цей ця це ці цих той те ті тих всі всіх усі усіх їхні їхніх його її їх'.split(' '));
  const months = new Set('січня лютого березня квітня травня червня липня серпня вересня жовтня листопада грудня'.split(' '));
  const formIndex = new Map();
  function noun(one, few, many, gender, genSing, animate = false) {
    const entry = { one, few, many, gender, genSing, animate };
    for (const form of new Set([one, few, many, genSing])) {
      if (!formIndex.has(form)) formIndex.set(form, []);
      formIndex.get(form).push(entry);
    }
  }
  for (const forms of [
    ['документ', 'документи', 'документів', 'm', 'документа'],
    ['текст', 'тексти', 'текстів', 'm', 'тексту'],
    ['лист', 'листи', 'листів', 'm', 'листа'],
    ['звіт', 'звіти', 'звітів', 'm', 'звіту'],
    ['проєкт', 'проєкти', 'проєктів', 'm', 'проєкту'],
    ['захід', 'заходи', 'заходів', 'm', 'заходу'],
    ['плян', 'пляни', 'плянів', 'm', 'пляну'],
    ['план', 'плани', 'планів', 'm', 'плану'],
    ['меморіял', 'меморіяли', 'меморіялів', 'm', 'меморіялу'],
    ['донат', 'донати', 'донатів', 'm', 'донату'],
    ['день', 'дні', 'днів', 'm', 'дня'],
    ['рік', 'роки', 'років', 'm', 'року'],
    ['раз', 'рази', 'разів', 'm', 'раза'],
    ['тиждень', 'тижні', 'тижнів', 'm', 'тижня'],
    ['місяць', 'місяці', 'місяців', 'm', 'місяця'],
    ['метр', 'метри', 'метрів', 'm', 'метра'],
    ['кілометр', 'кілометри', 'кілометрів', 'm', 'кілометра'],
    ['відсоток', 'відсотки', 'відсотків', 'm', 'відсотка'],
    ['студент', 'студенти', 'студентів', 'm', 'студента', true],
    ['учасник', 'учасники', 'учасників', 'm', 'учасника', true],
    ['працівник', 'працівники', 'працівників', 'm', 'працівника', true],
    ['волонтер', 'волонтери', 'волонтерів', 'm', 'волонтера', true],
    ['учень', 'учні', 'учнів', 'm', 'учня', true],
    ['друг', 'друзі', 'друзів', 'm', 'друга', true],
    ['герой', 'герої', 'героїв', 'm', 'героя', true],
    ['член', 'члени', 'членів', 'm', 'члена', true],
    ['книга', 'книги', 'книг', 'f', 'книги'],
    ['особа', 'особи', 'осіб', 'f', 'особи', true],
    ['людина', 'людини', 'людей', 'f', 'людини', true],
    ['дитина', 'дитини', 'дітей', 'f', 'дитини', true],
    ['жінка', 'жінки', 'жінок', 'f', 'жінки', true],
    ['дівчина', 'дівчини', 'дівчат', 'f', 'дівчини', true],
    ['команда', 'команди', 'команд', 'f', 'команди'],
    ['організація', 'організації', 'організацій', 'f', 'організації'],
    ['ініціятива', 'ініціятиви', 'ініціятив', 'f', 'ініціятиви'],
    ['зустріч', 'зустрічі', 'зустрічей', 'f', 'зустрічі'],
    ['лекція', 'лекції', 'лекцій', 'f', 'лекції'],
    ['подія', 'події', 'подій', 'f', 'події'],
    ['заява', 'заяви', 'заяв', 'f', 'заяви'],
    ['година', 'години', 'годин', 'f', 'години'],
    ['хвилина', 'хвилини', 'хвилин', 'f', 'хвилини'],
    ['гривня', 'гривні', 'гривень', 'f', 'гривні'],
    ['стаття', 'статті', 'статей', 'f', 'статті'],
    ['місто', 'міста', 'міст', 'n', 'міста'],
    ['село', 'села', 'сіл', 'n', 'села'],
    ['слово', 'слова', 'слів', 'n', 'слова'],
    ['вікно', 'вікна', 'вікон', 'n', 'вікна'],
    ['яблуко', 'яблука', 'яблук', 'n', 'яблука'],
    ['питання', 'питання', 'питань', 'n', 'питання'],
    ['завдання', 'завдання', 'завдань', 'n', 'завдання'],
    ['рішення', 'рішення', 'рішень', 'n', 'рішення'],
    ['запрошення', 'запрошення', 'запрошень', 'n', 'запрошення'],
    ['місце', 'місця', 'місць', 'n', 'місця']
  ]) noun(...forms);

  function category(token) {
    if (/^\d/u.test(token.value)) {
      const value = token.value.replace(/[ \u00a0\u202f]/gu, '');
      if (/[,.]/u.test(value)) return 'fraction';
      const lastTwo = Number(value.slice(-2));
      const last = Number(value.slice(-1));
      return lastTwo >= 11 && lastTwo <= 14 ? 'many' : last === 1 ? 'one' : last >= 2 && last <= 4 ? 'few' : 'many';
    }
    if (['півтора', 'півтори'].includes(token.lower)) return 'fraction';
    if (['один', 'одна', 'одне'].includes(token.lower)) return 'one';
    if (['два', 'дві', 'три', 'чотири', 'обидва', 'обидві'].includes(token.lower)) return 'few';
    return 'many';
  }
  function expectedNumeral(lower, gender) {
    if (['один', 'одна', 'одне'].includes(lower)) return { m: 'один', f: 'одна', n: 'одне' }[gender];
    if (['два', 'дві'].includes(lower)) return gender === 'f' ? 'дві' : 'два';
    if (['обидва', 'обидві'].includes(lower)) return gender === 'f' ? 'обидві' : 'обидва';
    if (['півтора', 'півтори'].includes(lower)) return gender === 'f' ? 'півтори' : 'півтора';
    return null;
  }
  // Форму вгадуємо за літерами лише для іменників: «5 таксі», «25 мали», «275 проти 65» — не вони.
  function inferredForm(lower, type, spell, rules) {
    if (!spell || !['few', 'many'].includes(type)) return null;
    if (rules?.available) {
      const written = lower.replace(/’/gu, "'"), lemmas = rules.lemmas(lower), nouns = lemmas.filter(rules.isNoun);
      // «Запити», «плакати» — ще й неозначена форма дієслова; иншого прочитання бути не може.
      // «Назви», «зміни» — ще й наказовий спосіб (назвіть), а «авторів», «клубів» — присвійний прикметник чи минулий час: після числа це іменник.
      const imperative = lemma => rules.isVerb(lemma) && /и$/u.test(written) && spell.forms(lemma).includes(written.slice(0, -1) + 'іть');
      if (!nouns.length || !lemmas.every(lemma => nouns.includes(lemma) || (lemma === written && rules.isVerb(lemma)) || imperative(lemma) || (type === 'few' && /ів$/u.test(written)))) return null;
      const form = guessedForm(lower, type, spell);
      return form && nouns.some(lemma => spell.forms(lemma).includes(form.replace(/’/gu, "'"))) ? form : null;
    }
    return guessedForm(lower, type, spell);
  }
  function guessedForm(lower, type, spell) {
    if (type === 'few' && /ів$/u.test(lower)) {
      const stem = lower.slice(0, -2);
      const suffix = /[жчшщц]$/u.test(stem) ? 'і' : 'и';
      const form = stem + suffix;
      return spell.correct(form) ? form : null;
    }
    if (type === 'many' && /[иі]$/u.test(lower)) {
      const stem = lower.slice(0, -1);
      const candidates = [stem + 'ів', stem + 'ей', stem + 'й', stem].filter(form => form !== lower && spell.correct(form));
      if (candidates.length === 1) return candidates[0];
      if (candidates.includes(stem + 'ів') && /[нртвкгцчшщж]$/u.test(stem)) return stem + 'ів';
    }
    return null;
  }
  const commonPrefix = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
  const closest = (options, written) => [...options].sort((a, b) => commonPrefix(b, written) - commonPrefix(a, written))[0];
  // Знаменник дробу: «дві треті учасників», «три п’яті опитаних».
  const FRACTIONS = /^(?:трет|четверт|п’ят|шост|сьом|восьм|дев’ят|десят|сот)(?:я|а|і|ої|ої|их|іх)$/u;
  const REASONS = {
    fraction: 'Після дробового числівника або «півтора/півтори» іменник ставимо в родовому однини.',
    one: 'Після числівника, що закінчується на 1 (крім 11), уживаємо форму однини.',
    few: 'Після 2–4 (крім 12–14) уживаємо лічильну форму множини.',
    many: 'Для цієї кількости іменник уживаємо в родовому відмінку множини (як у «5 документів», «11 документів», «20 документів»).'
  };
  // rules — словникові правила (grammar-rules.js): форми іменників поза переліком вище.
  function check(text, ranges, report, spell, rules) {
    const tokens = [...text.matchAll(TOKEN)].map(match => ({
      value: match[0], lower: match[0].toLocaleLowerCase('uk').replace(/['ʼ]/gu, '’'),
      start: match.index, end: match.index + match[0].length
    }));
    const protectedToken = token => ranges.some(range => token.start < range.end && token.end > range.start);
    const onlySpaces = (left, right) => /^[ \t\u00a0\u202f]+$/u.test(text.slice(left.end, right.start));
    const dictionary = word => rules?.available ? rules.nounParadigm(word.value) : null;
    const known = word => formIndex.has(word.lower) || Boolean(dictionary(word));
    const lemmas = word => rules?.available ? rules.lemmas(word.value) : [];
    const isPerson = lemma => PEOPLE.has(lemma) || Boolean(rules?.available && rules.isPerson(lemma));
    const isDigit = token => /^\d/u.test(token.value);
    const gapBefore = index => text.slice(tokens[index - 1].end, tokens[index].start);
    const nounOnly = word => { const found = lemmas(word); return found.length > 0 && found.every(lemma => rules.isNoun(lemma) && !TIME_NOUNS.has(lemma)); };
    // Число — номер, час, дата, частка чи рік, а не кількість: «№ 5», «18:00», «28.12», «2/3», «COVID-19», «ст. 30».
    const verdicts = new Map();
    function notQuantity(index) {
      if (!verdicts.has(index)) verdicts.set(index, judge(index));
      return verdicts.get(index);
    }
    function judge(index) {
      const token = tokens[index], before = text.slice(Math.max(0, token.start - 3), token.start);
      if (/№\s?$|\d[:./]$|[\p{L}\d]-$/u.test(before) || /^\d+\.\d+$/u.test(token.value)) return true;
      const previous = tokens[index - 1];
      if (!previous) return false;
      const gap = gapBefore(index), next = tokens[index + 1];
      // «Кожен 5 мешканець» — кожен п’ятий; «кожні 5 хвилин» лишається кількістю.
      if (onlySpaces(previous, token) && /^кож(?:ен|ний|на|не|ного|ної|ному|ній|ну)$/u.test(previous.lower)) return true;
      if (LABEL_ABBREVIATIONS.has(previous.lower) && /^\.\s*$/u.test(gap)) return true;
      // «О 18 лекція», «на 7 вечора».
      if (onlySpaces(previous, token) && (['о', 'об'].includes(previous.lower) || (previous.lower === 'на' && next && DAYTIME.has(next.lower)))) return true;
      // «У 2025 вийшла книга», «у грудні 2025 команда», «1989–1991 років»; але «за 1500 гривень».
      if (/^(?:1\d|20|21)\d\d$/u.test(token.value) && !(next && lemmas(next).some(lemma => COUNTED.has(lemma)))
        && (/[–—(]\s?$/u.test(before) || (onlySpaces(previous, token) && (['у', 'в', 'на', 'за', 'про', 'станом', 'навесні', 'влітку', 'восени', 'взимку'].includes(previous.lower) || lemmas(previous).some(lemma => MONTHS.has(lemma)))))) return true;
      // Перелік номерів: «статей 1, 3 і 15 Закону».
      const listed = isDigit(previous) && /^\s*[,–—-]\s*$/u.test(gap) ? index - 1
        : ['і', 'й', 'та', 'або', 'чи'].includes(previous.lower) && tokens[index - 2] && isDigit(tokens[index - 2]) && onlySpaces(previous, token) && onlySpaces(tokens[index - 2], previous) ? index - 2 : -1;
      return listed > -1 && (notQuantity(listed) || labelled(listed));
    }
    // «Рік тому 3 заклади» — прислівник, а не «том».
    const labelled = index => index > 0 && tokens[index - 1].lower !== 'тому' && onlySpaces(tokens[index - 1], tokens[index]) && lemmas(tokens[index - 1]).some(lemma => LABELS.has(lemma));
    // Уся сполука в родовому: «протягом 2 тижнів», «у віці 22 років», «проведення 3 лекцій», «бракує 2 підписів», «з 12 волонтерів і 2 координаторок».
    let genitiveUntil = -1;
    function genitivePhrase(index) {
      const previous = tokens[index - 1];
      if (!previous) return false;
      if (onlySpaces(previous, tokens[index])) {
        const verb = lemmas(previous).find(lemma => rules.isVerb(lemma)) && (rules.verbForm(previous.value) || lemmas(previous).every(rules.isVerb));
        if (verb && (tokens[index - 2]?.lower === 'не' || lemmas(previous).some(lemma => GENITIVE_VERBS.has(lemma)))) return true;
        // «Останніх 2 тижнів»
        if (/(?:их|іх)$/u.test(previous.lower) && rules?.adjective(previous.value)) return true;
        if (!verb && (GENITIVE_BEFORE.has(previous.lower) || lemmas(previous).some(lemma => GENITIVE_HEADS.has(lemma) || /(?:нн|тт)я$/u.test(lemma)))) return true;
        // «Копії 2 документів», «чоловік 43 років»; але «на площі 2 вивісок», «дітям 3 подарунків», «рік тому 3 закладів» — помилки.
        const place = [2, 3].some(back => ['у', 'в', 'на', 'при', 'по'].includes(tokens[index - back]?.lower));
        if (nounOnly(previous) && !place && !/(?:ам|ям|ові|еві|єві|ами|ями|ою|ею|єю|ом|ем|єм)$/u.test(previous.lower)) return true;
      }
      const joined = ['і', 'й', 'та', 'або'].includes(previous.lower) && index > 1 ? onlySpaces(tokens[index - 2], previous) && index - 2 : /^,\s*$/u.test(gapBefore(index)) && index - 1;
      if (joined !== false && joined <= genitiveUntil) return true;
      return !TIME_NOUNS.has(lemmas(previous)[0]) && engine.genitiveContext(tokens, index, text).kind === 'genitive';
    }
    // Найближче дієслово ліворуч у тій самій частині речення.
    function verbBefore(index, across = false) {
      if (!rules?.available) return null;
      for (let k = index - 1; k >= Math.max(0, index - 8); k--) {
        if (across && k === index - 1) { /* двокрапка перед переліком */ } else if (/[.!?…:;\n—–]/u.test(gapBefore(k + 1)) || (/,/u.test(gapBefore(k + 1)) && !(tokens[k - 1] && isDigit(tokens[k - 1])))) return null;
        const form = rules.verbForm(tokens[k].value), found = lemmas(tokens[k]);
        if (form || (found.length && found.every(rules.isVerb))) return { form, lemma: found.find(rules.isVerb), last: k };
        if (/(?:[аяеєу]но|[иіуо]то)$/u.test(tokens[k].lower) && !found.some(rules.isNoun)) return { form: 'impersonal', lemma: null, last: k };
      }
      return null;
    }
    // «Шукаємо: 3 волонтерів», «Шукаємо:⏎• 2 волонтерів⏎• 3 дизайнерів» — дієслово перед двокрапкою керує всім переліком.
    function leadVerb(index) {
      const from = Math.max(0, tokens[index].start - 400), lead = text.slice(from, tokens[index].start).match(/:[ \t]*(?:[^\n:.]*,[ \t]*|(?:\n+[ \t]*(?:[–—•*-]|\d+[.)])[^\n:]*)+)?$/u);
      const first = lead ? tokens.findIndex(token => token.start > from + lead.index) : -1;
      return first > 0 ? verbBefore(first, true) : null;
    }
    // Знахідний істот: «нагородили 3 волонтерів», «на 2 учасників», але не «прийшло 3 волонтерів», «взяли участь 3 студентів».
    function accusativePersons(index) {
      const previous = tokens[index - 1];
      if (!previous) return false;
      if (onlySpaces(previous, tokens[index]) && ACCUSATIVE_BEFORE.has(previous.lower)) return true;
      const verb = verbBefore(index) || leadVerb(index);
      return Boolean(verb) && !INTRANSITIVE.has(verb.lemma) && !/(?:ся|сь)$/u.test(tokens[verb.last].lower) && !tokens.slice(verb.last, index).some(token => token.lower === 'участь');
    }
    // «Уже 5 день без світла», «учора 5 школа отримала листи», «вийшов 5 випуск», але «минуло 5 день», «провели 5 урок».
    function ordinalNominative(index, gender) {
      const verb = verbBefore(index);
      return !verb || ['3s', 'f3s', { m: 'pm', f: 'pf', n: 'pn' }[gender]].includes(verb.form);
    }
    for (let i = 0; i < tokens.length; i++) {
      const first = tokens[i];
      const digit = /^\d/u.test(first.value);
      if ((!digit && !numberWords.has(first.lower)) || protectedToken(first)) continue;
      if (digit && (/[-\p{L}]/u.test(text[first.end] || '') || text[first.end] === '.' || notQuantity(i))) continue;
      let end = i;
      if (!digit) {
        while (end + 1 < tokens.length && numberWords.has(tokens[end + 1].lower) && onlySpaces(tokens[end], tokens[end + 1]) && !protectedToken(tokens[end + 1])) end++;
      } else if (tokens[end + 1] && onlySpaces(first, tokens[end + 1]) && (SCALES.has(tokens[end + 1].lower) || SCALE_ABBREVIATIONS.has(tokens[end + 1].lower))) end++;
      const last = tokens[end];
      if (i > 0 && prepositions.has(tokens[i - 1].lower) && onlySpaces(tokens[i - 1], first)) { genitiveUntil = end + 2; i = end; continue; }
      const genitive = digit && genitivePhrase(i);
      if (genitive) genitiveUntil = end + 2;
      let type = category(last);
      const scale = SCALES.get(last.lower), abbreviation = SCALE_ABBREVIATIONS.has(last.lower);
      if (scale && end > i) {
        // «2 тисячі», «п’ять тисяч», «1,5 тисячі»; «два тисячі» → «дві».
        const count = tokens[end - 1], countType = category(count);
        const wanted = scale[countType];
        if (wanted !== last.lower && !(genitive && last.lower === { one: scale.fraction, few: scale.many }[countType])) report(last.start, last.end, `Після «${count.value}» уживаємо форму «${wanted}».`, [wanted]);
        const numeral = expectedNumeral(count.lower, scale.gender);
        if (numeral && numeral !== count.lower) report(count.start, count.end, `Числівник має узгоджуватися з іменником «${scale.one}» за родом.`, [numeral]);
      }
      if (scale || abbreviation) type = 'many';
      let nounIndex = end + 1;
      const gap = nounIndex < tokens.length ? text.slice(last.end, tokens[nounIndex].start) : '';
      if (nounIndex >= tokens.length || !(onlySpaces(last, tokens[nounIndex]) || (abbreviation && /^\.[ \t\u00a0\u202f]+$/u.test(gap)))) { i = end; continue; }
      // Одне означення між числівником і іменником: «5 нових документів».
      const between = tokens[nounIndex], after = tokens[nounIndex + 1];
      // «24 лютого війна»; «дві треті учасників»; «Близько 20 тис. Друк треба замовити».
      if (months.has(between.lower) || (!digit && FRACTIONS.test(between.lower)) || (gap.includes('.') && /^\p{Lu}/u.test(between.value))) { i = end; continue; }
      // Число означення те саме, що в іменника: «5 нових», «один цікавий», але не «двадцять перше століття», «один з учасників», «5 л води».
      const attribute = !rules?.available || DETERMINERS.has(between.lower)
        || (rules.adjective(between.value) && (['one', 'fraction'].includes(type) || /(?:і|ї|их|іх)$/u.test(between.lower)));
      if (attribute && !known(between) && after && onlySpaces(between, after) && (formIndex.has(after.lower) || dictionary(after) || inferredForm(after.lower, type, spell, rules))) nounIndex++;
      const target = tokens[nounIndex];
      if (!target || protectedToken(target)) { i = end; continue; }
      // Велика літера після цифри — заголовок або назва: «2 Пріоритети», «15 Закону».
      if (digit && !scale && !abbreviation && /^\p{Lu}\p{Ll}/u.test(target.value)) { i = end; continue; }
      // «Дві майстер-кляси», «п’ять веб-сторінок»: число узгоджується з останньою частиною, а перша може бути незмінна.
      if (/^-\p{L}/u.test(text.slice(target.end))) { i = end; continue; }
      if (months.has(target.lower) || (/^\d{3,4}$/u.test(first.value) && Number(first.value) <= 2100 && ['рік', 'року', 'році'].includes(target.lower) && tokens[nounIndex + 1]?.lower !== 'тому')) { i = end; continue; }
      // «20 чоловік», «50 грам» — теж правильні лічильні форми; «1 прим.» — скорочення.
      if ((type === 'many' && ['чоловік', 'грам'].includes(target.lower)) || (target.lower === 'прим' && text[target.end] === '.')) { i = end; continue; }
      const candidates = formIndex.get(target.lower);
      const paradigm = !candidates && dictionary(target);
      const lemma = candidates?.[0]?.one || paradigm?.lemma;
      if (digit && !scale && !abbreviation && ORDINAL.has(lemma)) { i = end; continue; }
      const expectedKey = type === 'fraction' ? 'genSing' : type;
      let correctForm = null, gender = null, base = null;
      if (candidates) {
        const matching = candidates.filter(entry => entry[expectedKey] === target.lower);
        const entry = matching[0] || (candidates.length === 1 ? candidates[0] : null);
        correctForm = entry ? entry[expectedKey] : inferredForm(target.lower, type, spell, rules);
        // Знахідний відмінок назв істот збігається з родовим: «запросили 1 студента».
        if (entry && type === 'one' && entry.animate && target.lower === entry.genSing) correctForm = target.lower;
        gender = entry?.gender; base = entry?.one;
      } else if (paradigm) {
        // Словникові форми; непрямі відмінки («5 документам») не перевіряємо.
        const written = target.lower.replace(/’/gu, "'");
        const direct = new Set([paradigm.lemma, ...paradigm.few, ...paradigm.many, ...paradigm.genSing]);
        if (direct.has(written)) {
          const accepted = type === 'one' ? [paradigm.lemma, ...(paradigm.gender === 'm' ? paradigm.genSing : [])]
            : type === 'fraction' ? paradigm.genSing : paradigm[type];
          // Для однини пропонуємо називний (будинок), а не родовий, що допустимий лише як знахідний істот.
          correctForm = !accepted.length || accepted.includes(written) ? target.lower : type === 'one' ? paradigm.lemma : closest(accepted, written);
        }
        gender = paradigm.gender; base = paradigm.lemma;
      } else correctForm = inferredForm(target.lower, type, spell, rules);
      if (!correctForm) { i = end; continue; }
      const written = target.lower.replace(/’/gu, "'"), has = forms => forms.includes(written);
      const singular = candidates ? candidates.map(entry => entry.genSing) : paradigm ? paradigm.genSing : [], plural = candidates ? candidates.map(entry => entry.many) : paradigm ? paradigm.many : [];
      if (digit && !scale && !abbreviation) {
        const nominative = written === lemma, inGenitive = has(singular), measured = COUNTED.has(lemma) || TIME_NOUNS.has(lemma);
        // Номер, а не кількість: «частина 1 статті», «28 бригада тримає», «учениця 35 школи». «У школі 25 учні», «тур 3 дня» — кількість.
        if (labelled(i) && !measured && (inGenitive || !['у', 'в'].includes(tokens[i - 2]?.lower))) { i = end; continue; }
        if (NUMBERED.has(lemma) && (nominative || inGenitive)) { i = end; continue; }
        const previous = i > 0 && onlySpaces(tokens[i - 1], first) ? tokens[i - 1] : null;
        const afterNoun = Boolean(previous) && nounOnly(previous);
        // «У 21 області», «на 1 сесії»: місцевий однини збігається з родовим лише в словах на -і, -ї («у школи» — вже помилка).
        const locative = ['у', 'в', 'на', 'при', 'по'].includes(previous?.lower) && /[ії]$/u.test(written);
        // «Учениця 35 школи», «особа з інвалідністю 1 групи», «близько 10 години», «дієслово 2 особи однини»; але «тур 3 дня», «лекція 2 година» — помилки.
        const governed = locative || ['близько', 'наприкінці'].includes(previous?.lower) || (!measured && afterNoun);
        const person = ['однини', 'множини'].includes(tokens[nounIndex + 1]?.lower);
        // Сам вислів доводить кількість: «протягом 15 день», «кожні 3 місяць», «100 рік тому», «через 2 година», «на 5 сторінка».
        const following = tokens[nounIndex + 1];
        const counted = nominative && (SPAN_BEFORE.has(previous?.lower) || (measured && following?.lower === 'тому' && onlySpaces(target, following))
          || (gender === 'f' && /[ая]$/u.test(written) && ACCUSATIVE_BEFORE.has(previous?.lower)));
        if (!counted && SOMETIMES_ORDINAL.has(lemma) && (person || (nominative ? type !== 'one' && !(measured && afterNoun) && ordinalNominative(i, gender) : inGenitive && governed))) { i = end; continue; }
        // Родовий або знахідний істот: «у складі 3 осіб», «нагородили 3 волонтерів», «протягом 1 години», «у 21 області».
        // Присвійний прикметник («авторів», «козаків») буває лише від назв істот.
        const inferred = !candidates && !paradigm;
        const animate = candidates?.some(entry => entry.animate) || isPerson(paradigm?.lemma) || (inferred && lemmas(target).some(other => isPerson(other) || (!rules.isNoun(other) && !rules.isVerb(other))));
        if (type === 'few' && (has(plural) || (inferred && /ів$/u.test(written))) && (genitive || (animate && accusativePersons(i)))) { i = end; continue; }
        if (type === 'one' && inGenitive && (genitive || locative)) { i = end; continue; }
      }
      if (target.lower !== correctForm.replace(/'/gu, '’')) report(target.start, target.end, REASONS[type], [correctForm]);
      const numeral = gender && !scale && expectedNumeral(last.lower, gender);
      if (numeral && numeral !== last.lower) report(last.start, last.end, `Числівник має узгоджуватися з іменником «${base}» за родом.`, [numeral]);
      i = end;
    }
  }
  const api = { check };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RVNNumeralAgreement = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
