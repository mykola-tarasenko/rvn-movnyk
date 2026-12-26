/* Граматичні правила на основі словника. Основу слова («працює» → «працювати») і всі її форми дає
   lazy-spell.js, а граматичну форму дієслова визначаємо за закінченням. Усі правила лише пропонують зміни. */
(function (root) {
  'use strict';
  const engine = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.RVNEditor;

  // Закінчення → форма дієслова (-ся/-сь відкидаємо): 1s…3p — теперішній або простий майбутній час,
  // f1s…f3p — складений майбутній, pm/pf/pn/pl — минулий час, i… — наказовий спосіб.
  const VERB_ENDINGS = Object.entries({
    тимуть: 'f3p', тимете: 'f2p', тимемо: 'f1p', тимем: 'f1p', тимеш: 'f2s', тиметь: 'f3s', тиме: 'f3s', тиму: 'f1s',
    вши: 'gp', чи: 'ga', ймо: 'i1p', імо: 'i1p', ьмо: 'i1p', йте: 'i2p', іть: 'i2p', ьте: 'i2p', ти: 'inf',
    ли: 'pl', ла: 'pf', ло: 'pn', в: 'pm',
    ємо: '1p', емо: '1p', имо: '1p', їмо: '1p', єте: '2p', ете: '2p', ите: '2p', їте: '2p',
    ють: '3p', уть: '3p', ять: '3p', ать: '3p', єш: '2s', еш: '2s', иш: '2s', їш: '2s',
    єть: '3s', еть: '3s', ить: '3s', їть: '3s', є: '3s', е: '3s', ю: '1s', у: '1s', й: 'i2s', и: 'i2s', ь: 'i2s'
  }).sort((a, b) => b[0].length - a[0].length);
  const TENSES = [['1s', '2s', '3s', '1p', '2p', '3p'], ['f1s', 'f2s', 'f3s', 'f1p', 'f2p', 'f3p'], ['pm', 'pf', 'pn', 'pl']];
  // Займенник → допустимі форми в кожному часі (той самий порядок, що й TENSES).
  const PERSONS = {
    я: [['1s'], ['f1s'], ['pm', 'pf']], ти: [['2s'], ['f2s'], ['pm', 'pf']], він: [['3s'], ['f3s'], ['pm']], вона: [['3s'], ['f3s'], ['pf']],
    воно: [['3s'], ['f3s'], ['pn']], ми: [['1p'], ['f1p'], ['pl']], ви: [['2p'], ['f2p'], ['pl']], вони: [['3p'], ['f3p'], ['pl']]
  };
  // Дієслова сприймання й знання: після них підрядне речення з «як», «де», «хто»… відокремлюємо комою.
  const COGNITION = new Set(('бачити побачити знати дізнатися дізнаватися розуміти зрозуміти помітити помічати пояснити пояснювати чути почути ' +
    'відчувати відчути дивитися подивитися спостерігати пам\'ятати запам\'ятати уявити уявляти розповісти розповідати показати показувати ' +
    'вчити навчити навчитися згадати згадувати питати запитати спитати розказати дивуватися здивуватися вирішити вирішувати ' +
    'з\'ясувати з\'ясовувати перевірити перевіряти обговорити обговорювати цікавитися').split(' '));
  const QUESTION_WORDS = new Set('як де куди звідки чому навіщо скільки наскільки хто кого кому ким чий чия чиє чиї який яка яке які якого якої якому якій яку яким якою яких якими'.split(' '));
  const RELATIVE = new Set('який яка яке які якого якої якому якій яку яким якою яких якими котрий котра котре котрі котрого котрої котрому котрій котру котрим котрою котрих котрими'.split(' '));
  const PREPOSITIONS = new Set('в у на з із зі до від для про за під над при без після через між серед перед по крізь біля коло щодо завдяки'.split(' '));
  // Звертання: загальні назви осіб і слова, що їх супроводжують.
  const ADDRESS_LEMMAS = new Set(('друг друзі подруга колега пан пані панство команда брат сестра мама мати тато батько син донька дитина ' +
    'учасник учасниця волонтер волонтерка читач читачка підписник підписниця побратим посестра товариш товаришка громада ' +
    'студент студентка учень учениця вчитель вчителька пан-отець добродій добродійка').split(' '));
  const ADDRESS_TITLES = new Set('пане пані панове шановний шановна шановні дорогий дорога дорогі любий люба любі'.split(' '));
  const MASCULINE_VOCATIVE_U = new Set('тату сину синку діду батьку'.split(' '));
  const GREETINGS = /(?:^|[\s,.!?…])((?:щиро\s+)?(?:привіт|вітаю|дякую|дякуємо|спасибі|бувай|бувайте|прощавай|добраніч|добрий\s+(?:день|вечір|ранок)|доброго\s+(?:дня|ранку|вечора)|до\s+(?:зустрічі|побачення)))(?=\s)/giu;
  // Іменники спільного та чоловічого роду на -а/-я: словник відмінює їх як жіночі, тож рід не визначаємо.
  const COMMON_GENDER = new Set(('голова суддя староста колега сирота слуга бідолаха нероба листоноша воєвода задира базіка вбивця убивця п\'яниця гуляка ' +
    'собака мужчина старшина владика тамада хлопчина козачина парубчина невдаха каліка юнга тезка бурлака гайдамака писака вояка забіяка друзяка козарлюга дідуга ' +
    'лівша заїка волоцюга бродяга роботяга трудяга гульвіса сірома сіромаха музика плакса воротила розбишака шибайголова приблуда заброда підлиза скнара ненажера ' +
    'нездара нечема самоучка непосида рева сплюха тихоня роззява недоторка предтеча вельможа катюга злодюга').split(' '));
  // Службові й присудкові слова, які словник знає ще й як іменники: «відома як порт», «написана під псевдонімом», «саме треба».
  const FUNCTION_WORDS = new Set('як під перед поперек поверх поза коло ніж пак гаразд треба слід шкода жаль'.split(' '));
  // Прислівники й підсилення, схожі на прикметник: «саме мова», «вона сама текст написала», «напередодні свята клуб».
  const NOT_ATTRIBUTES = new Set('саме сама само добре зле певне свята права'.split(' '));
  // Прислівники вищого ступеня: «раніше вулиця мала», «детальніше програма описана», але не «перше місце».
  const COMPARATIVE = /(?<!^(?:пер|ин|ін|хоро))(?:ш|жч|щ)е$/u;
  // Після них дієслово буває і в множині: «решта відмовилися», «половина проголосували».
  const QUANTITY_NOUNS = new Set('решта половина третина чверть частина більшість меншість сотня десятка пара тисяча низка маса купа'.split(' '));
  const TIME_NOUNS = new Set('рік місяць тиждень день вечір ранок раз'.split(' '));
  const CONJUNCTIONS = new Set('і й та або чи ні ані'.split(' '));
  const DETERMINERS = new Set('його її їх їхня наша ваша моя твоя своя вся уся ця кожна'.split(' '));
  // Прізвища діячів, що збігаються зі звичайними словами. Посеред речення їх видає велика літера, а на початку — лише цей перелік.
  const SURNAMES = new Set('липа тичина вишня сковорода мазепа бандера чупринка гребінка косинка скрипка черемшина кочерга'.split(' '));
  const NOT_ADJECTIVES = new Set('мій твій свій чий'.split(' '));
  // Вставні слова всередині речення: «Ми, на жаль, не встигли».
  // «звичайно» всередині речення часто означає «зазвичай» («Він звичайно приходить о 9»), тож його тут немає.
  const PARENTHETICALS = ['на жаль', 'на щастя', 'до речі', 'наприклад', 'мабуть', 'напевно', 'безперечно', 'без сумніву', 'щоправда',
    'по-перше', 'по-друге', 'по-третє', 'як відомо', 'на мою думку', 'на нашу думку', 'крім того', 'можливо', 'очевидно', 'зрештою'];
  const PARENTHETICAL = new RegExp(`(?<![\\p{L}-])(${PARENTHETICALS.join('|')})(?![\\p{L}-])`, 'giu');
  // Після цих слів вставне слово є присудком або обставиною: «Це можливо», «дуже до речі», «як звичайно».
  const NOT_PARENTHETICAL_AFTER = new Set('це цілком не дуже було буде є все теж також як вже абсолютно так зовсім'.split(' '));
  const PREDICATE_BEFORE = new Set('чи хіба якщо коли де стало стане наскільки'.split(' '));
  // Дієприслівник без залежних слів часто вжито як прислівник: «працював сидячи», «ішов не поспішаючи».
  const ADVERBIAL = new Set('сидячи стоячи лежачи мовчки жартома поспішаючи'.split(' '));
  // Сталі звороти без ком (правопис, § 158) і «починаючи з», що стало прийменником.
  const SET_PARTICIPLES = /^(?:не покладаючи рук|склавши руки|згорнувши руки|затамувавши подих|не чуючи (?:ніг|землі)|спустивши рукави|не змигнувши оком|не кажучи вже|починаючи (?:з|із|зі|від))(?!\p{L})/iu;
  // Слова, що разом із прислівниками на -о («уважно прочитавши») належать до самого звороту.
  const PARTICIPLE_ADVERBS = new Set('добре одразу відразу ледве ледь спершу спочатку навіть майже вже уже ще знову вперше вкотре нарешті нічого нікого нікому ніде ніколи час раз'.split(' '));
  // Назви осіб: їхній називний множини не збігається зі знахідним, тож «Учні прийшли» — підмет.
  const ANIMATE = new Set(('людина учень учениця студент студентка волонтер волонтерка учасник учасниця працівник працівниця жінка чоловік ' +
    'хлопець гість член експерт партнер лікар вчитель вчителька батько друг сусід ветеран захисник захисниця мешканець активіст активістка ' +
    'журналіст журналістка депутат науковець фахівець організатор викладач викладачка тренер читач слухач глядач').split(' '));
  const PLURAL_ONLY_PEOPLE = new Set(['діти', 'люди', 'друзі', 'батьки']);
  const DATIVE_PRONOUN = { вас: 'вам', тебе: 'тобі', нас: 'нам', мене: 'мені' };

  function create(spell) {
    const available = ['bases', 'forms', 'kinds'].every(name => typeof spell[name] === 'function');
    const cache = new Map();
    // Написання РВН (плян, спеціяльний, радости) зводимо до стандартного, якого шукаємо у словнику.
    const standard = word => {
      const lower = word.toLocaleLowerCase('uk');
      const forms = engine.standardForms(lower);
      if (/ости$/u.test(lower)) forms.push(lower.slice(0, -1) + 'і', ...engine.standardForms(lower.slice(0, -1) + 'і'));
      return forms.map(form => word === lower ? form : engine.caseLike(word, form));
    };
    const bases = word => {
      if (!available) return [];
      if (!cache.has(word)) {
        let found = spell.bases(word);
        for (const form of found.length ? [] : standard(word)) if (!found.length) found = spell.bases(form);
        cache.set(word, found);
        if (cache.size > 5000) cache.delete(cache.keys().next().value);
      }
      return cache.get(word);
    };
    // Підказку для слова в написанні РВН теж подаємо в написанні РВН: «плянує» → «плянуємо».
    const likeWritten = (written, form) => spell.bases(written).length ? form : engine.rootForm(form)?.to || form;
    const isVerbLemma = lemma => /(?:ти|тися|тись)$/u.test(lemma);
    const isNounLemma = lemma => !FUNCTION_WORDS.has(lemma) && spell.kinds(lemma).some(kind => ['m', 'f', 'n', 'plural'].includes(kind));
    // «Водій», «критерій», «сценарій» закінчуються як прикметники, але відмінюються як іменники.
    const isAdjectiveLemma = lemma => lemma.length > 3 && /(?:ий|ій|їй)$/u.test(lemma) && !NOT_ADJECTIVES.has(lemma) && !isNounLemma(lemma);
    const allOf = (word, test) => { const found = bases(word); return found.length && found.every(test) ? found : null; };
    const verbLemmas = word => allOf(word, isVerbLemma);
    function slot(form, lemma) {
      const plain = form.replace(/(?:ся|сь)$/u, '');
      // Після приголосного -те/-мо — лише наказовий спосіб: «перевірте», «перевірмо».
      if (/[бвгґджзклмнпрстфхцчшщ](?:те|мо)$/u.test(plain)) return plain.endsWith('те') ? 'i2p' : 'i1p';
      const hit = VERB_ENDINGS.find(([ending]) => plain.endsWith(ending));
      const result = hit ? hit[1] : /[бвгґджзклмнпрстфхцчшщ]$/u.test(plain) ? 'i2s' : null;
      // «сядь», «познайом» — наказовий спосіб, лише якщо є «сядьте», «познайомте»; инакше це «розповість», «допоміг» або
      // коротке «візьмем», «дам», форму якого не визначаємо.
      if (result === 'i2s' && lemma && /[бвгґджзклмнпрстфхцчшщь]$/u.test(plain) && !spell.forms(lemma).some(other => other.startsWith(plain + 'те')))
        return /ь$/u.test(plain) ? '3s' : !/м$/u.test(plain) ? 'pm' : /ім$/u.test(plain) && spell.forms(lemma).includes(plain + 'о') ? 'i1p' : null;
      // «надішли» — наказовий спосіб, а не минулий час: у словнику є пара «надішліть».
      if (result === 'pl' && lemma && spell.forms(lemma).includes(form.replace(/и((?:ся|сь)?)$/u, 'іть$1'))) return 'i2s';
      return result;
    }
    const commonPrefix = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
    // Форма основи в потрібній граматичній формі, найближча до написаного слова (вигравають / виграють).
    function formFor(lemma, wanted, like) {
      const reflexive = /(?:ся|сь)$/u.test(like);
      return spell.forms(lemma).filter(form => slot(form, lemma) === wanted && /(?:ся|сь)$/u.test(form) === reflexive)
        .sort((a, b) => commonPrefix(b, like) - commonPrefix(a, like))[0] || null;
    }
    // Іменник у початковій формі: рід бере зі словника; основи з двома родами пропускаємо.
    function nounGender(word) {
      // «Кляса» й «заля» — жіночого роду, хоча словник знає лише «клас» і «зал».
      const shifted = engine.shiftedGender(word.toLocaleLowerCase('uk'));
      if (shifted !== undefined) return shifted;
      const candidates = [word, ...standard(word)].flatMap(form => [form.toLocaleLowerCase('uk'), form]);
      const lemma = candidates.find(isNounLemma);
      if (!lemma || COMMON_GENDER.has(lemma.replace(/^(?:спів|віце|екс|держ|євро|кіно|теле)-?/u, ''))) return null;
      const kinds = spell.kinds(lemma);
      return kinds.length === 1 && kinds[0] !== 'plural' ? kinds[0] : null;
    }
    // Рід іменника, до якого належить означення перед словом words[index]. У складному через дефіс перша частина часто
    // незмінна («цікава майстер-кляса», «нова веб-сторінка»), тож рід певний лише тоді, коли обидві частини однакові.
    function headGender(words, index, text) {
      let last = index;
      while (words[last + 1] && text.slice(words[last].end, words[last + 1].start) === '-') last++;
      const gender = nounGender(words[last].value);
      return last === index || engine.shiftedGender(words[last].lower) !== undefined || nounGender(words[index].value) === gender ? gender : null;
    }
    function adjectiveForms(lemma) {
      const soft = !/ий$/u.test(lemma), stem = lemma.slice(0, -2);
      return { m: lemma, f: stem + (soft ? 'я' : 'а'), n: stem + (soft ? 'є' : 'е') };
    }
    const isCapitalized = value => value[0] !== value[0].toLocaleLowerCase('uk') && value.slice(1) === value.slice(1).toLocaleLowerCase('uk');
    // Кличний жіночих імен — «Маріє», «Олесю», «Олено»; «Марію» — знахідний, «Марією», «Олесею» — орудний.
    const vocativeOf = (lemma, form) => /ія$/u.test(lemma) ? /іє$/u.test(form) : /я$/u.test(lemma) ? !/[еє]ю$/u.test(form) : !/а$/u.test(lemma) || /о$/u.test(form);
    // Ім'я у звертанні: власна назва зі словника в кличному чи називному відмінку («Маріє», «Марія», але не
    // «Марії» — «Дякую Марії за допомогу») або невідоме слово з великої літери без закінчень непрямих відмінків.
    function isName(word) {
      if (!isCapitalized(word.value)) return false;
      const found = bases(word.value).filter(isCapitalized);
      if (found.length) return found.includes(word.value) || (/(?:е|о|ю|є)$/u.test(word.lower) && found.every(lemma => vocativeOf(lemma, word.lower)));
      return !bases(word.value).length && !bases(word.lower).length && !/(?:і|ї|у|ові|еві|ом|ем|ою|ею|ам|ах|ами)$/u.test(word.lower);
    }
    function isAddressNoun(word) {
      const found = bases(word.lower).filter(lemma => ADDRESS_LEMMAS.has(lemma));
      if (!found.length) return false;
      if (/у$/u.test(word.lower)) return MASCULINE_VOCATIVE_U.has(word.lower);
      // «Команді», «мамі», «подрузі» — лише давальний або місцевий.
      if (/і$/u.test(word.lower) && found.every(lemma => /а$/u.test(lemma))) return false;
      return /(?:е|о|ю|є|і|и)$/u.test(word.lower) && !/(?:ові|еві)$/u.test(word.lower);
    }
    // Кличний збігається з відмінком, якого вимагає привітання: дякую Андрію, учасниці (кому?); вітаю Олесю (кого?).
    const objectForm = (word, greeting) => /^(?:щиро\s+)?(?:дяку|спасибі)/iu.test(greeting)
      ? /[іїюу]$/u.test(word.lower) && bases(word.value).some(lemma => /[йьр]$/u.test(lemma) || (/я$/u.test(lemma) && /[ії]$/u.test(word.lower)))
      : /^вітаю/iu.test(greeting) && /ю$/u.test(word.lower) && bases(word.value).some(lemma => /я$/u.test(lemma));
    const addressWord = word => !word.protected && (isName(word) || isAddressNoun(word));
    // Наказовий спосіб або 2-га особа після звертання: «Маріє, перевір», «Друзі, ви знаєте».
    const callsListener = word => ['ти', 'ви'].includes(word.lower)
      || (verbLemmas(word.lower) && ['i2s', 'i1p', 'i2p', '2s', '2p', 'f2s', 'f2p'].includes(slot(word.lower, verbLemmas(word.lower)[0])));
    const nounLike = word => { const found = bases(word.lower); return found.length > 0 && found.every(lemma => spell.inflected(lemma) && !isVerbLemma(lemma) && !isAdjectiveLemma(lemma)); };

    // Прямі форми іменника для узгодження з числівником: lemma — називний однини, few — називний множини (2–4),
    // many — родовий множини (5+), genSing — родовий однини (дроби). Неоднозначні основи пропускаємо.
    function nounParadigm(value) {
      const written = value.toLocaleLowerCase('uk').replace(/[’ʼ]/gu, "'");
      // «Фавни» — і множина від «фавн», і «фавна» за РВН; «капсуль» — і детонатор, і родовий множини від «капсуля»:
      // такі слова неоднозначні.
      if (spell.bases(written).length && engine.accepted(written)) return null;
      const every = [...new Set([...bases(written), ...standard(written).flatMap(form => spell.bases(form))])];
      // «Кафедра» — лише стандартне написання «катедри», а не друге слово.
      const found = every.filter(lemma => !every.some(other => other !== lemma && engine.rootForm(lemma)?.to === other));
      const lemma = found[0];
      if (found.length !== 1 || !spell.inflected(lemma) || isVerbLemma(lemma) || isAdjectiveLemma(lemma)) return null;
      // Відмінювання певне й там, де рід ні: «собака», «колега», «коло».
      const forms = spell.forms(lemma), gender = nounGender(lemma), declension = spell.kinds(lemma).join();
      // Орудний і давальний (будинками, дневі, ніччю) — не прямі форми, тож відкидаємо їх одразу.
      // «Програми», «мам» теж закінчуються на -ами, -ам, але непрямі відмінки («книгами», «книгам») завжди довші за початкову форму.
      const pick = test => forms.filter(form => test(form) && !/(?:ові|еві|єві|ою|ею|єю|([бвгґджзклмнпрстфхцчшщ])\1ю)$/u.test(form)
        && !(/(?:ам|ям|ах|ях|ами|ями)$/u.test(form) && form.length > lemma.length));
      // Родовий множини з нульовим закінченням (книг, міст, гривень, подій, програм), але не -ом (містом).
      // Якщо є форма на -и (зошити, книги), то форма на -і — місцевий чи давальний (зошиті, книзі).
      const plural = list => list.some(form => /и$/u.test(form)) ? list.filter(form => !/[ії]$/u.test(form)) : list;
      const zero = () => pick(form => /(?:ей|ів|їв|[бвгґджзклмнпрстфхцчшщьй])$/u.test(form) && (/[ая]$/u.test(lemma) || !/(?:ом|ем|єм)$/u.test(form)));
      let few, many, genSing;
      if (/[бвгґджзклмнпрстфхцчшщй]$/u.test(lemma)) {
        // Жіночий рід (ніч, подорож) має родовий однини на -і; без певного роду приймаємо всі закінчення.
        few = plural(pick(form => /[иії]$/u.test(form)));
        many = pick(form => /(?:ів|їв|ей)$/u.test(form));
        genSing = pick(form => (gender === 'm' ? /[аяую]$/u : gender === 'f' ? /[иі]$/u : /[аяуюиі]$/u).test(form));
      } else if (/ь$/u.test(lemma)) {
        // «3 області»: форма на -и («области») — лише родовий однини.
        few = pick(form => /і$/u.test(form));
        many = pick(form => /(?:ів|їв|ей)$/u.test(form));
        genSing = pick(form => (gender === 'm' ? /[аяую]$/u : gender === 'f' ? /[іи]$/u : /[аяіи]$/u).test(form));
      } else if (/[ая]$/u.test(lemma) && declension === 'f') {
        few = genSing = plural(pick(form => /[иії]$/u.test(form)));
        many = zero();
      } else if (declension === 'n' && (!/я$/u.test(lemma) || /([бвгґджзклмнпрстфхцчшщ])\1я$/u.test(lemma))) {
        few = genSing = /я$/u.test(lemma) ? [lemma] : pick(form => /[ая]$/u.test(form));
        many = zero();
      } else return null;
      // Для одиниць міри родовий однини на -а звичніший: «1,5 літра», «2,5 метра».
      genSing = [...genSing].sort((a, b) => /[ая]$/u.test(b) - /[ая]$/u.test(a));
      return many.length && few.length ? { lemma, gender, few, many, genSing } : null;
    }

    // Підмет-іменник, рід якого видно напевно: жіночий рід однини (знахідний інший: книгу) або назви осіб у множині.
    function subjectNumber(word) {
      if (PLURAL_ONLY_PEOPLE.has(word.lower)) return 'plural';
      const found = bases(word.lower);
      if (found.length !== 1) return null;
      const lemma = found[0];
      if (word.lower === lemma && nounGender(lemma) === 'f' && /[ая]$/u.test(lemma) && spell.inflected(lemma)) return 'feminine';
      // Назва особи чоловічого роду в називному множини: «учні», «студенти» (не «учневі»).
      if (ANIMATE.has(lemma) && word.lower !== lemma && /[бвгґджзклмнпрстфхцчшщйь]$/u.test(lemma) && /[иі]$/u.test(word.lower) && !/(?:ові|еві|єві)$/u.test(word.lower)) return 'plural';
      return null;
    }
    // Особова форма дієслова; форма може збігатися з дієприкметником (відпочила — відпочилий).
    const finiteVerb = word => {
      const found = bases(word.lower), lemma = found.find(isVerbLemma);
      if (!lemma || !found.every(item => isVerbLemma(item) || isAdjectiveLemma(item))) return null;
      const current = slot(word.lower, lemma);
      return TENSES.some(list => list.includes(current)) ? current : null;
    };
    const joinedIn = (text, words, index) => index >= 0 && Boolean(words[index + 1]) && /^[ \t]+$/u.test(text.slice(words[index].end, words[index + 1].start));
    const isUpper = value => value.length > 1 && value === value.toLocaleUpperCase('uk');
    // Крапка після ініціяла чи скорочення («Ю. Липа», «проф. Липа») речення не закінчує.
    function startsSentence(words, index, text) {
      if (index === 0) return true;
      const previous = words[index - 1], gap = text.slice(previous.end, words[index].start);
      return /[.!?…\n:]/u.test(gap) && !(/^\.\s*$/u.test(gap) && /^(?:\p{Lu}|ім|св|проф|доц|акад|гр|м|с|смт|вул)$/u.test(previous.value));
    }
    // Прізвище, назва чи абревіятура, що збігається з іменником: «Юрій Липа розпочав», «селище Затока», «Департамент ОДА надали».
    // На початку речення велика літера нічого не каже, тож там шукаємо те саме слово з великої літери деінде або серед прізвищ.
    function properName(words, index, text) {
      const { value, lower } = words[index];
      if (isUpper(value)) return !isUpper(words[index + 1].value);
      if (!isCapitalized(value)) return false;
      if (!startsSentence(words, index, text) || SURNAMES.has(lower)) return true;
      const lemma = bases(lower)[0];
      return words.some((other, i) => i !== index && isCapitalized(other.value) && bases(other.lower)[0] === lemma && !startsSentence(words, i, text));
    }
    // Складений підмет з означеннями вимагає множини: «Тарас і його команда прийшли», «рада, адміністрація, громада підтримали».
    function coordinatedSubject(words, index, text) {
      for (let k = index - 1; k >= Math.max(0, index - 5); k--) {
        if (CONJUNCTIONS.has(words[k].lower)) return true;
        // Одна кома ще нічого не доводить: «Друзі, команда вирішили» — це звертання й помилка в дієслові.
        const comma = i => i >= 0 && /^,\s*$/u.test(text.slice(words[i].end, words[i + 1].start));
        if (comma(k)) return comma(k - 1) && nounLike(words[k]);
        if (!joinedIn(text, words, k) || !(DETERMINERS.has(words[k].lower) || bases(words[k].lower).some(isAdjectiveLemma))) return false;
      }
      return false;
    }
    // Слово схоже на прикметник, але означенням не є: дієслово («мала право», «живе письменник»), прислівник («по-друге») або «який».
    // Наказовий спосіб не рахуємо: «синій» — це ще й «синій» від «синіти».
    const notAttribute = (word, text) => RELATIVE.has(word.lower) || NOT_ATTRIBUTES.has(word.lower) || COMPARATIVE.test(word.lower)
      || /(?<!\p{L})по-$/iu.test(text.slice(Math.max(0, word.start - 4), word.start))
      || (word.lower === 'третій' && /(?<!\p{L})об? $/iu.test(text.slice(Math.max(0, word.start - 4), word.start))) // о третій (годині) лекція
      || bases(word.lower).some(lemma => isVerbLemma(lemma) && TENSES.some(list => list.includes(slot(word.lower, lemma))));
    const participle = word => word.lower === 'незважаючи' || (verbLemmas(word.lower) && ['ga', 'gp'].includes(slot(word.lower, verbLemmas(word.lower)[0])));

    const adverb = word => PARTICIPLE_ADVERBS.has(word.lower)
      || (/о$/u.test(word.lower) && !PERSONS[word.lower] && bases(word.lower).some(lemma => !spell.inflected(lemma) || isAdjectiveLemma(lemma)));
    // Присудок (і неозначений чи наказовий) або підмет-займенник чи ім'я.
    const predicative = word => Boolean(PERSONS[word.lower] || isName(word)) || (bases(word.lower).some(isVerbLemma) && !participle(word));

    return {
      available,
      // Вставні слова в середині речення; на початку речення їх перевіряє proofreader.js.
      parentheticals({ text, issue }) {
        const message = 'Ймовірний вставний вислів: його відокремлюють комами, якщо він не є членом речення.';
        for (const match of text.matchAll(PARENTHETICAL)) {
          const start = match.index, end = start + match[0].length;
          const before = text.slice(0, start), after = text.slice(end);
          if (/(?:^|[.!?…\n])\s*$/u.test(before)) continue;
          const previous = (before.match(/(\p{L}+)\s*$/u) || [])[1]?.toLocaleLowerCase('uk');
          const next = (after.match(/^\s*(\p{L}+)/u) || [])[1]?.toLocaleLowerCase('uk');
          if (NOT_PARENTHETICAL_AFTER.has(previous) || !next || (match[0].toLocaleLowerCase('uk') === 'крім того' && ['що', 'як'].includes(next))) continue;
          const left = /[\p{L}\d»"')][ \t]+$/u.test(before), right = /^[ \t]+\p{L}/u.test(after);
          if (!left && !right) continue;
          // «Чи можливо змінити», «тут можливо купити» — присудок; «звичайно ж»; «заходи, наприклад толоки» — кома лише перед словом.
          const value = match[0].toLocaleLowerCase('uk');
          if (value === 'можливо' && (PREDICATE_BEFORE.has(previous) || (verbLemmas(next) && slot(next, verbLemmas(next)[0]) === 'inf'))) continue;
          if (['ж', 'же'].includes(next) || (value === 'наприклад' && /,\s*$/u.test(before))) continue;
          const from = left ? before.match(/[ \t]+$/u).index : start, to = right ? end + after.match(/^[ \t]+/u)[0].length : end;
          issue(from, to, 'punctuation', message, [(left ? ', ' : '') + match[0] + (right ? ', ' : '')]);
        }
      },
      // Дієприслівниковий зворот: «Читаючи книгу, він заснув», «Він пішов, не попрощавшись».
      participles({ text, words, issue, joined }) {
        if (!available) return;
        const message = 'Ймовірний дієприслівниковий зворот: його відокремлюють комою.';
        const comma = index => {
          let position = words[index].start;
          while (position > 0 && /[ \t]/u.test(text[position - 1])) position--;
          if (position > 0 && !/[,;:.!?—–(\n]/u.test(text[position - 1])) issue(position, words[index].start, 'punctuation', message, [', ']);
        };
        words.forEach((word, index) => {
          if (word.protected || !participle(word) || ADVERBIAL.has(word.lower)) return;
          const next = words[index + 1];
          if (!next || !joined(word, next)) return;
          const negated = index > 0 && words[index - 1].lower === 'не' && joined(words[index - 1], word);
          const head = negated ? index - 1 : index;
          const sentenceStart = head === 0 || /[.!?…\n]/u.test(text.slice(words[head - 1].end, words[head].start));
          if (!sentenceStart) {
            const previous = words[head - 1];
            if (!joined(previous, words[head]) || ['і', 'й', 'та', 'а', 'але', 'або', 'чи', 'не'].includes(previous.lower)) return;
            // Прислівник належить до звороту: «уважно прочитавши», «Щойно прийшовши». Так само «Вчора повернувшись додому…»:
            // поки в реченні немає ні присудка, ні підмета, відокремлювати нема від чого.
            if (adverb(previous) || SET_PARTICIPLES.test(text.slice(words[head].start))) return;
            let first = head - 1;
            while (first > 0 && !/[.!?…;:\n]/u.test(text.slice(words[first - 1].end, words[first].start))) first--;
            const subject = nounLike(previous) && bases(previous.lower).includes(previous.lower);
            if (subject || words.slice(first, head).some(predicative)) comma(head);
            return;
          }
          // На початку речення зворот закінчується перед підметом-займенником або перед присудком (і його підметом).
          for (let k = index + 1; k < Math.min(words.length, index + 9) && joined(words[k - 1], words[k]); k++) {
            if (PERSONS[words[k].lower]) { comma(k); return; }
            if (finiteVerb(words[k])) { comma(k - 1 > index + 1 && words[k - 1].lower === bases(words[k - 1].lower)[0] && subjectNumber(words[k - 1]) ? k - 1 : k); return; }
          }
        });
      },
      nounParadigm: word => available ? nounParadigm(word) : null,
      lemmas: word => available ? bases(word.toLocaleLowerCase('uk').replace(/[’ʼ]/gu, "'")) : [],
      isNoun: isNounLemma,
      isVerb: isVerbLemma,
      isPerson: lemma => ANIMATE.has(lemma) || PLURAL_ONLY_PEOPLE.has(lemma),
      // Форма дієслова (3s, pl…), якщо слово не може бути нічим иншим.
      verbForm: word => available && finiteVerb({ lower: word.toLocaleLowerCase('uk').replace(/[’ʼ]/gu, "'") }),
      adjective: word => available && bases(word.toLocaleLowerCase('uk').replace(/[’ʼ]/gu, "'")).some(isAdjectiveLemma),
      // Початок підрядного речення, перед яким потрібна кома, або -1.
      clauseStart(words, index, joined) {
        if (!available) return -1;
        const word = words[index], previous = words[index - 1];
        if (QUESTION_WORDS.has(word.lower) && bases(previous.lower).some(lemma => COGNITION.has(lemma))) {
          // «Знали як дисидентку»: без дієслова далі «як» приєднує не речення, а прикладку.
          let last = index;
          while (words[last + 1] && joined(words[last], words[last + 1])) last++;
          return word.lower !== 'як' || words.slice(index + 1, last + 1).some(item => bases(item.lower).some(isVerbLemma)) ? index : -1;
        }
        if (!RELATIVE.has(word.lower)) return -1;
        if (PREPOSITIONS.has(previous.lower)) return index > 1 && joined(words[index - 2], previous) && nounLike(words[index - 2]) ? index - 1 : -1;
        return nounLike(previous) ? index : -1;
      },
      // Чи закінчується звертання словом words[index]: «Шановні колеги прошу…», але не «Шановні колеги та друзі!»,
      // «Дорогі друзі української мови!», «Дорогі учасники отримали листи».
      addressEnds(words, index, joined) {
        const rest = [];
        for (let k = index + 1; k < words.length && joined(words[k - 1], words[k]); k++) rest.push(words[k]);
        const next = rest[0];
        if (!available || !next) return true;
        if (['і', 'й', 'та'].includes(next.lower) || (/(?:[оеє]го|[оеє]ї|[иії]х)$/u.test(next.lower) && bases(next.lower).some(isAdjectiveLemma))) return false;
        const verb = verbLemmas(next.lower);
        if (verb && ['3p', 'f3p', 'pl'].includes(slot(next.lower, verb[0]))) return false;
        // Без дієслова далі іменник, назва чи прийменник лише продовжують звертання: «Любі друзі РВН!», «Дорогі колеги з Одеси!».
        const continues = next.value === next.value.toLocaleUpperCase('uk') || PREPOSITIONS.has(next.lower) || nounLike(next);
        return !continues || rest.some(word => PERSONS[word.lower] || bases(word.lower).some(isVerbLemma));
      },
      addresses({ text, words, issue, joined }) {
        if (!available) return;
        const message = 'Ймовірне звертання: його відокремлюють комами.';
        // Звертання з 1–3 слів: [шановна] Олено [Петрівно]; «Пане» саме теж є звертанням.
        const addressAt = start => {
          const titled = ADDRESS_TITLES.has(words[start]?.lower) && words[start + 1] && joined(words[start], words[start + 1]) && addressWord(words[start + 1]);
          let end = titled ? start + 1 : start;
          if (!words[end] || !addressWord(words[end])) return -1;
          // «Дякуємо пані Олені»: ім'я не в кличному, тож і «пані» — не звертання.
          if (words[end].lower === 'пані' && words[end + 1] && joined(words[end], words[end + 1]) && isCapitalized(words[end + 1].value)) return -1;
          if (words[end + 1] && joined(words[end], words[end + 1]) && isName(words[end + 1]) && isName(words[end])) end++;
          return end;
        };
        words.forEach((word, index) => {
          const sentenceStart = index === 0 || /[.!?…\n]/u.test(text.slice(words[index - 1].end, word.start));
          if (!sentenceStart) return;
          const end = addressAt(index);
          const next = words[end + 1];
          if (end < 0 || !next || !joined(words[end], next) || !callsListener(next)) return;
          issue(word.start, words[end].end, 'punctuation', message, [text.slice(word.start, words[end].end) + ',']);
        });
        for (const match of text.matchAll(GREETINGS)) {
          const greetingEnd = match.index + match[0].length;
          const first = words.findIndex(word => word.start > greetingEnd);
          if (first < 0 || !/^[ \t]+$/u.test(text.slice(greetingEnd, words[first].start))) continue;
          const end = addressAt(first);
          if (end < 0) continue;
          const after = text.slice(words[end].end).match(/^[ \t]*(\S?)/u)[1];
          const address = text.slice(words[first].start, words[end].end);
          const continues = /\p{L}/u.test(after);
          // Перед продовженням це радше давальний чи знахідний: «Дякую пані за…», «Дякуємо Андрію за…», «Вітаю Олесю з…».
          if (continues && first === end && (words[end].lower === 'пані' || objectForm(words[end], match[1]))) continue;
          issue(greetingEnd, words[end].end, 'punctuation', message, [', ' + address + (continues ? ',' : '')]);
        }
      },
      grammar({ text, words, issue, joined }) {
        if (!available) return;
        words.forEach((word, index) => {
          if (word.protected) return;
          const next = words[index + 1];
          // Займенник-підмет і дієслово: «Ми працює» → «працюємо», «Вона працював» → «працювала».
          const persons = PERSONS[word.lower];
          const previous = words[index - 1];
          const coordinated = previous && CONJUNCTIONS.has(previous.lower) && joined(previous, word);
          if (persons && !coordinated && next && joined(word, next)) {
            const verb = next.lower === 'не' && words[index + 2] && joined(next, words[index + 2]) ? words[index + 2] : next;
            // «є» вживаємо з усіма особами: «ми є», «ви є».
            const lemmas = !verb.protected && verb.lower !== 'є' && verbLemmas(verb.lower);
            const current = lemmas && slot(verb.lower, lemmas[0]);
            const tense = TENSES.findIndex(list => list.includes(current));
            if (tense > -1 && !persons[tense].includes(current)) {
              const options = [...new Set(persons[tense].map(wanted => formFor(lemmas[0], wanted, verb.lower)).filter(Boolean).map(form => likeWritten(verb.lower, form)))];
              if (options.length) issue(verb.start, verb.end, 'grammar', `Форма дієслова має узгоджуватися із займенником «${word.value}».`, options.map(option => engine.caseLike(verb.value, option)));
            }
          }
          // Підмет-іменник і дієслово: «Дівчина прийшов» → «прийшла», «Діти грає» → «грають».
          const number = next && joined(word, next) && !coordinated && !(previous && PREPOSITIONS.has(previous.lower)) && subjectNumber(word);
          if (number) {
            const verb = next.lower === 'не' && words[index + 2] && joined(next, words[index + 2]) ? words[index + 2] : next;
            const current = !verb.protected && verb.lower !== 'є' && finiteVerb(verb);
            const tense = TENSES.findIndex(list => list.includes(current));
            const allowed = number === 'plural' ? [['3p'], ['f3p'], ['pl']] : [['3s'], ['f3s'], ['pf']];
            // «Решта відмовилися», «Друзі дякуємо» (тут бракує коми, а не иншої форми) не позначаємо.
            const agreed = () => ['3p', 'f3p', 'pl'].includes(current) ? QUANTITY_NOUNS.has(word.lower) || coordinatedSubject(words, index, text)
              : number === 'plural' && ['1p', '2p', 'f1p', 'f2p'].includes(current);
            if (tense > -1 && !allowed[tense].includes(current) && !agreed() && !properName(words, index, text)) {
              const lemma = bases(verb.lower).find(isVerbLemma);
              const options = [...new Set(allowed[tense].map(wanted => formFor(lemma, wanted, verb.lower)).filter(Boolean).map(form => likeWritten(verb.lower, form)))];
              if (options.length) issue(verb.start, verb.end, 'grammar', `Форма дієслова має узгоджуватися з підметом «${word.value}».`, options.map(option => engine.caseLike(verb.value, option)));
            }
          }
          // Керування: «дякую вас» → «дякую вам»; «вибачаюсь» → «перепрошую».
          if (next && joined(word, next) && DATIVE_PRONOUN[next.lower] && bases(word.lower).includes('дякувати'))
            issue(next.start, next.end, 'grammar', '«Дякувати» вимагає давального відмінка: дякую кому?', [engine.caseLike(next.value, DATIVE_PRONOUN[next.lower])]);
          if (bases(word.lower).includes('вибачатися') && ['1s', '1p'].includes(slot(word.lower, 'вибачатися')))
            issue(word.start, word.end, 'grammar', 'Про власну провину кажемо «перепрошую» або «вибачте».', [engine.caseLike(word.value, slot(word.lower, 'вибачатися') === '1s' ? 'перепрошую' : 'перепрошуємо')]);
          // Прикметник у називному відмінку однини та іменник у початковій формі.
          // Слово з великої літери може бути ім'ям чи назвою («Шановний Микола», «Широкий Дніпро»), тож його рід не певний.
          if (next && joined(word, next) && !next.protected && !isCapitalized(next.value) && (isUpper(word.value) || !isUpper(next.value)) && !notAttribute(word, text)) {
            // Прикметник може збігатися з формою дієслова (синій — синіти), тож досить однієї основи-прикметника.
            const adjectives = bases(word.lower).filter(isAdjectiveLemma);
            const gender = adjectives.length > 0 && headGender(words, index + 1, text);
            if (gender) {
              // Порівнюємо в стандартному написанні, а пропонуємо форму РВН: «спеціяльна плятформа».
              const written = spell.bases(word.lower).length ? word.lower : standard(word.lower)[0] || word.lower;
              const forms = adjectiveForms(adjectives[0]);
              const current = Object.keys(forms).find(key => forms[key] === written);
              // «Вона хвора тиждень», «стаття, написана рік тому»: ознака належить слову ліворуч, а далі — знахідний часу.
              const predicative = TIME_NOUNS.has(next.lower) && previous && /^,?[ \t]+$/u.test(text.slice(previous.end, word.start))
                && (PERSONS[previous.lower] || /^бу(?:в|ла|ло|де)$/u.test(previous.lower) || nounGender(previous.value) === current);
              const wanted = current && current !== gender && !predicative && spell.forms(adjectives[0]).includes(forms[gender]) && forms[gender];
              // У «нова зустріч» і «нову зустріч» іменник однаковий, тож відмінка не вгадуємо.
              const accusative = wanted && gender === 'f' && !/[ая]$/u.test(next.lower) ? [wanted.slice(0, -1) + (/я$/u.test(wanted) ? 'ю' : 'у')] : [];
              if (wanted) issue(word.start, word.end, 'grammar', `Означення має узгоджуватися з іменником «${next.value}» у роді та числі.`,
                [wanted, ...accusative].map(form => engine.caseLike(word.value, likeWritten(word.lower, form))));
            }
          }
          // Кальки в будь-якій формі: «приймав участь» → «брав участь», «являється» → «є».
          if (next && next.lower === 'участь' && joined(word, next)) {
            const lemma = bases(word.lower).find(item => item === 'приймати' || item === 'прийняти');
            const target = lemma && formFor(lemma === 'приймати' ? 'брати' : 'взяти', slot(word.lower, lemma), word.lower);
            if (target) issue(word.start, next.end, 'grammar', 'Усталена сполука — «брати участь».', [engine.caseLike(word.value, target) + text.slice(word.end, next.start) + next.value]);
          }
          // Лише перед орудним відмінком («являється членом»): «являється уві сні» — це «з'являється».
          if (bases(word.lower).includes('являтися') && ['3s', '3p'].includes(slot(word.lower, 'являтися')) && next && joined(word, next)
            && /(?:ом|ем|єм|ою|ею|єю|ами|ями|им|ім)$/u.test(next.lower))
            issue(word.start, word.end, 'grammar', 'Калька: у значенні «бути» пишемо «є».', [engine.caseLike(word.value, 'є')]);
        });
        for (const match of text.matchAll(/(?<!\p{L})(слідуюч)(ий|ого|ому|им|ім|а|ої|ій|ою|у|е|і|их|ими)(?!\p{L})/giu))
          issue(match.index, match.index + match[0].length, 'grammar', 'Калька: пишемо «наступний».', [engine.caseLike(match[0], 'наступн' + match[2].toLocaleLowerCase('uk'))]);
      }
    };
  }
  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RVNGrammarRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
