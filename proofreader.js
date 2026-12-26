/* Context rules are review suggestions; dictionary misses are not declared errors. */
(function (root) {
  'use strict';
  const engine = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.RVNEditor;
  const numerals = typeof module !== 'undefined' && module.exports ? require('./numeral-agreement.js') : root.RVNNumeralAgreement;
  const grammarRules = typeof module !== 'undefined' && module.exports ? require('./grammar-rules.js') : root.RVNGrammarRules;
  // Римські числа кирилицею й дні тижня, які пишуть без крапки («пн–пт»).
  const UNDOTTED = /^(?:[ІХ]{2,}|пн|вт|ср|чт|пт|сб|нд)$/u;
  const UK = /[а-яіїєґ]/iu;
  const norm = word => word.normalize('NFC').replace(/[’ʼ`]/g, "'").replace(/\u0301/g, '');
  const DEFAULTS = { initial: true, loans: true, ending: true, euphony: true, typography: true, spelling: true, punctuation: true, grammar: true, numerals: true };
  // Знаки ©, ®, ™ — не смайлики; «Тел.:(048)», «Список:Dima», «:point_down:» — теж.
  const SMILE = String.raw`(?:\p{Regional_Indicator}{2}|(?![©®™])\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*|[:;]-?\)|[:;]-?[(DPp](?![\p{L}\d_]))`;

  const wordSet = list => new Set(list.split(' '));
  // Скорочення з крапкою: не «невідоме слово» й не кінець речення. Одну літеру (р., Ю., т. в. о.) приймаємо завжди.
  const ABBREVIATIONS = wordSet('абз акад англ арк бл бульв буд вип вул год гр грн див доц дод зам заст зб зв ім ін інж каб кв кг кін км ' +
    'кн коп корп лат млн млрд мм напр нар нім обл оз оп оф пер пл пом поч пор пп прим пров просп проф ред рис рос розд рр св сек спр сс ст стор табл тел тис укр упоряд хв шт');
  const isAbbreviation = word => word.length === 1 || ABBREVIATIONS.has(word.toLocaleLowerCase('uk'));

  // Діапазон чисел чи щось инше: «Гаряча лінія 15-35», «Боїнг 737-800», «кабінет 5-12» і «о 18-30» — не діапазони.
  const NOT_RANGE_AFTER = /(?<!\p{L})(?:тел|телефон\p{L}*|(?:за)?телефонуйте|(?:за)?дзвоніть|ліні[яїюєй]\p{L}*|номер(?:а|у|і|ом)?|(?:контакт-)?центр(?:у|і|ом)?|рахун(?:ок|ку|ком)|модел[ьі]|артикул\p{L}*|кімнат[аіиу]|авдиторі[яїю]|аудиторі[яїю]|каб|кабінет(?:у|і)?|офіс(?:у|і)?|боїнг\p{L}*|boeing|о|об)\.?\s*$/iu;
  const COUNTED = /^\s*(?:[%°₴$€]|(?:р|рр|ст|хв|год|сек|дн|міс|грн|тис|млн|млрд|км|м|см|кг|г|л|осіб|особ(?:а|и|ам|ами|ах)|раз(?:и|ів)?)(?!\p{L})|(?:ро[кц]|століт|люд|чолов|учасни|волонтер|хвил|годин|секунд|дн[іяю]|тиж|місяц|грив|тисяч|мільйон|відсот|сторін|кляс|клас|градус)\p{L}*)/iu;
  const CLOCK_AFTER = /(?<!\p{L})(?:з|із|від|до|після|на)\s*$/iu;
  const CLOCK_ENDS = /^(?:\s*(?:$|[.,;:!?)»…—–\n])|\s+(?:до|по|та|і|й|у|в|на|біля|за)(?!\p{L}))/u;
  const SHORT_PHONES = new Set(['15-35']);
  function isRange(from, sign, to, before, after) {
    // «У 2025 — 3000 учасників», «модуль 2 — 11 відео»: довге тире з пробілами стоїть між частинами речення.
    if (/—/u.test(sign) && sign.length > 1) return [from, to].every(year => /^(?:1\d|20)\d\d$/u.test(year));
    if (sign.length > 1 && /^(?:19|20)\d\d$/u.test(from) && !/^(?:19|20|21)\d\d$/u.test(to)) return false;
    if (COUNTED.test(after)) return true;
    if (NOT_RANGE_AFTER.test(before)) return false;
    if (SHORT_PHONES.has(from + '-' + to)) return /(?<!\p{L})(?:сторін\p{L}+|стор|с|вік\p{L}*|рок\p{L}+|від|кабінети)\.?\s*$/iu.test(before);
    return !(/^(?:[01]?\d|2[0-3])$/u.test(from) && /^[0-5]\d$/u.test(to) && CLOCK_AFTER.test(before) && CLOCK_ENDS.test(after));
  }
  // «9г кляса», «буд. 5г», «вул. Садова, 5г»: літера кляси чи будинку, а не грами.
  const HOUSE_BEFORE = /(?<!\p{L})(?:(?:[Бб]уд(?:ин\p{L}+)?|кв|[Кк]орп(?:ус\p{L}*)?)\.?|[Кк]л[ая]с\p{L}*|[Гг]руп\p{L}+|(?:[Вв]ул(?:иц\p{L}+)?|[Пп]росп(?:ект\p{L}*)?|[Пп]ров(?:ул\p{L}+)?|[Бб]ульв(?:ар\p{L}*)?)\.?\s+\p{Lu}[^,\n]{1,40},?)\s*\d*$/u;

  // Перед сполучником чи сполучним словом кома потрібна не завжди (правопис, § 158, ч. 2, п. 3).
  const NO_COMMA_AFTER = wordSet('і й та або чи ні не лише тільки саме якраз будь а але бо проте однак навіть ось ну що щоб хіба майже навряд хай нехай особливо зокрема принаймні');
  // Після цих — лише якщо далі не «але», «бо», «щоб»: «мало що вміє», але «багато, але дарма».
  const NO_COMMA_AFTER_ADVERB = wordSet('то мало багато рідко поки щойно дарма хоч');
  const NO_COMMA_AFTER_PREPOSITION = wordSet('в у на за про до від з із зі по при над під через для без о об крізь перед між після серед біля щодо завдяки');
  const ALWAYS_SEPARATED = wordSet('але проте однак бо щоб оскільки');
  const INTERROGATIVES = wordSet('хто кого кому ким що чого чому чим де куди звідки як');
  // Вислови, яких кома не розриває: що стоїть перед сполучником, сам сполучник, що після нього.
  const GLUED = [
    // «не те що», «тим більше що», «хай там що», «бог знає що»
    [/(?<!\p{L})(?:не те|(?:не)?хай там|тим (?:більш|більше|паче)|(?:бог|біс|чорт) знає|хтозна)\s+$/iu, /^/u, /^/u],
    // «є що обговорити», «матимеш що відповісти»
    [/(?<!\p{L})(?:є|немає|нема|має|маю|маєш|маємо|маєте|мають|мав|мала|мали|матим\p{L}+|було|буде|знайд\p{L}+)\s+$/iu, /^(?:що|коли)$/u, /^\s+(?:[\p{L}’']+\s+)?\p{L}+ти(?:ся|сь)?(?!\p{L})/u],
    // «робив що міг»
    [/(?<!\p{L})роб\p{L}+\s+$/iu, /^що$/u, /^\s+(?:міг|могла|могли|мож\p{L}+|хоч\p{L}+|треба)(?!\p{L})/u],
    // «Вам що треба?», «Ви що робите?»: головної частини перед «що» немає.
    [/(?:^|[,:—–(«]\s*)(?:я|ти|він|вона|воно|ми|ви|вони|мені|тобі|йому|їй|нам|вам|їм)\s+$/iu, /^що$/u, /^/u],
    // «хоча б», «як мінімум», «куди більше», «що-небудь», «коли завгодно»
    [/^/u, /^хоча$/u, /^\s+(?:б|би)(?!\p{L})/u],
    [/^/u, /^як$/u, /^\s+(?:мінімум|максимум|правило|слід)(?!\p{L})/u],
    [/^/u, /^куди$/u, /^\s+(?:більш|менш|кращ|гірш|\p{L}+іш)/u],
    [/^/u, /^/u, /^(?:-|\s+(?:завгодно|попало|попадя)(?!\p{L}))/u],
    // Одиничне слово: «не пояснив навіщо», «домовилися коли, а не де».
    [/^/u, /^(?!але$|проте$|однак$|бо$)/u, /^\s*(?:$|[.;:!?…»)\]—–])/u],
    [/^/u, /^(?:як|де|куди|звідки|чому|навіщо|скільки|наскільки|хто|кого|кому|ким|коли)$/u, /^\s*,/u]
  ];

  // Зворотна помилка: -и в давальному, місцевому чи множині («в области», «наші можливости»). Відмінок доводить лише слово, що стоїть
  // поруч: прийменник, числівник, означення; між ними можуть бути хіба «його», «лише» тощо. Цифра не доводить: «розділ 2 повісти».
  const LOCATIVE = wordSet('у в на при по'), ACCUSATIVE = wordSet('про через'), BETWEEN = wordSet('його її їх дуже надто лише тільки навіть саме');
  const DATIVE = wordSet('дякую дякуємо дякувати вдячний вдячна вдячні шкодить шкодять шкодити служимо служити завдяки всупереч наперекір назустріч сприяти сприяє сприяють сприяв сприяла сприяння запобігти запобігає запобігати запобігання присвячений присвячена');
  const PLURAL_BEFORE = wordSet('наші ваші їхні мої твої свої ці ті всі усі такі деякі інші инші різні дві три чотири обидві');
  const FEMININE_OBLIQUE = wordSet('цій тій моїй твоїй своїй нашій вашій всій усій самій одній');
  // «У хаті, повній радости», «люди, гідні чести»: ці означення самі керують родовим.
  const RULES_GENITIVE = /^(?:не)?(?:с?повн|(?:с|пере|ви|на)повнен|гідн|достойн|варт|позбавлен|спрагл|певн|[ву]певнен|свідом)/u;
  // Инше означення в множині певне лише біля слів, звичних у множині: «широкі можливости», але «відповідальні области» — це люди.
  const OFTEN_PLURAL = /^(?:(?:(?:не)?можлив|здібн|потужн|цінн|особлив|відом|домовлен|нов|розбіжн|властив|суперечн|закономірн|складн|(?:не)?приємн|відмінн|неточн)ости|повісти)$/u;
  // «Усі участи не брали», «у смерти свої закони» — тут родовий можливий.
  const DENIED = /^(?:[ \t\u00a0]+\p{L}+){0,3}[ \t\u00a0]+(?:не|немає|нема|бракує|бракувало|забракло|вистачає|вистачило|досить)(?!\p{L})/u;
  // «У більшости закладів удома…», «у громадськости виникли запитання» — у кого? родовий.
  const HOLDERS = wordSet('більшости меншости громадськости');
  const OWNED = /^(?:(?:[ \t\u00a0]+\p{L}+){0,3}[ \t\u00a0]+(?:не[ \t\u00a0]+)?(?:є|немає|нема)|[ \t\u00a0]+(?:не[ \t\u00a0]+)?(?:завжди[ \t\u00a0]+)?(?:був|була|було|були|буде|будуть|сво\p{L}+|власн\p{L}+))(?!\p{L})/u;

  // Лайливі й образливі основи: перевірка ці слова знає, але варіянтом заміни їх не пропонуємо ніколи.
  const RUDE = new RegExp('^(?:(?:в|від|за|на|об|обі|о|під|по|попід|про|роз|у|чорно)?(?:с?курв|сра[клнтч]|сця|сцик|бзді|дроч|трах(?:ат|ан|н)|перд[іну]|жоп|какат|пісят)|' +
    '(?:по-)?(?:с?кацап|жид(?!ач|ич))|гівн|гімно$|гімню|гімнян|муда[кц]|мудил|підар|педераст|хохо?л$|хохля|шльондр|шлю[хш]|повія$|лярв|мінет|дебіл|кретин|ідіот|(?:напів)?з?бидл|' +
    'гнид[аиіуо]|байстр[юя]|вирод(?:ок|к)|вилупок$|дупа$|гузно$|лайно$|стерва$|хвойда$|мразота$|проститут|путана$|дурепа$|покидьок$|вузькоок|чорномаз|імбецил|олігофрен|пеніс$|вагіна$|сперма$|' +
    'сука$|сучка$|сучий$|сучарт|нахер|нахрін|херач|падл|сволот|негр(?:$|ит|ен))', 'u');
  // Злите «не»: з цими словами воно теж пишеться окремо, а форм дієслова в них зі словника не видно.
  const NOT_WITH = wordSet('є був буду буде будете будь будьте будьмо бувши міг можу може можете жене можна треба варто слід видно дивно тільки лише всі усі завжди менше більше раз так такий такі така таке тут там твій твоя мій моя свій своя');
  // Сполуки, які часто зливають.
  const JOINED = new Map([['доречі', 'до речі'], ['вцілому', 'в цілому'], ['наврядчи', 'навряд чи'], ['всеодно', 'все одно'], ['будьласка', 'будь ласка'], ['нажаль', 'на жаль']]);
  const HYPHENS = [
    [/^(будь|казна|хтозна)(\p{L}{2,})$/u, '$1-$2'], [/^(\p{L}{2,})(небудь|таки)$/u, '$1-$2'], [/^(із|з)(за|під|над|поза|перед|поміж)$/u, '$1-$2'],
    [/^(по)(перше|друге|третє|четверте|п'яте|моєму|твоєму|своєму|нашому|вашому|іншому|иншому|\p{L}+[сц]ьк[иі])$/u, '$1-$2']
  ];
  const PREPOSITION = /^(на|до|по|за|від|під|без|для|про|при|через)(\p{L}{3,})$/u;
  // Російські літери й зайве «ґ»: орґанізація → організація, объект → об'єкт.
  const FOREIGN_LETTERS = [[/ъе/gu, "'є"], [/ъ/gu, "'"], [/ы/gu, 'и'], [/э/gu, 'е'], [/ё/gu, 'йо'], [/ґ/gu, 'г']];
  // Типові помилки письма, від певнішої до сумнівнішої: [місце, чим замінити]. Щоразу міняємо одне місце.
  const TYPICAL = [
    [/(?<=[бпвмфркгхдтзсцнлжшч])(?=[яюєї])/gu, "'"], // памятник, обєкт, зїзд
    [/(?<=[нлтдсзц])ьск/gu, 'ськ'], [/(?<=[нлдтсзц])(?=[бвгґджзклмнпрстфхцчшщ]|$)/gu, 'ь'], [/ь/gu, ''], // україньский, громадскість, меньше
    [/[нтлдзсцчжш]/gu, letter => letter + letter], [/(\p{L})(?=\1)/gu, ''], // навчаня, коммісія
    [/^з(?=[кпстфхц])/gu, 'с'], [/^с(?=[бвгґджзлмнр])/gu, 'з'], [/(?<=^(?:ро|бе|чере))с/gu, 'з'], // зпитали, сробив, росказали
    [/нац(?=ят)/gu, 'надц'], [/(?<=[снр])(?=[снцчк])/gu, 'т'], [/(?<=[сж])т(?=[нл])/gu, ''], [/(?:тс|ц)я$/gu, 'ться'], // шістнацять, агенство, честний, станеця
    [/дь?$/gu, 'ть'], [/дь?$/gu, 'т'], [/(?<=[бвгґджзклмнпрстфхцчш])я/gu, 'ія'], [/іі/gu, 'иї'], // мабудь, матерял, Кіів
    [/е/gu, 'и'], [/и/gu, 'е'], [/и/gu, 'і'], [/і/gu, 'ї'], [/і/gu, 'и'], [/є/gu, 'е'], [/а/gu, 'о'], [/о/gu, 'а'] // вулеця, украінський, калеги
  ];

  // Регістр цілої фрази: усі великі або лише перша літера.
  const phraseCase = (from, to) => from === from.toLocaleUpperCase('uk') ? to.toLocaleUpperCase('uk')
    : from[0] === from[0].toLocaleUpperCase('uk') ? to[0].toLocaleUpperCase('uk') + to.slice(1) : to;

  function create(spell) {
    const suggestionCache = new Map(), NOBODY = new Set();
    const rules = grammarRules.create(spell);
    // Похідне слово РВН (плянування, матеріялізм) приймаємо, якщо словник знає його стандартне написання.
    const knownForm = (word, form) => spell.correct(form) || spell.correct(engine.caseLike(word, form));
    const correct = word => spell.correct(word)
      || engine.standardForms(word.toLocaleLowerCase('uk')).some(form => knownForm(word, form))
      || engine.shiftedSources(word.toLocaleLowerCase('uk')).some(form => knownForm(word, form));
    // Власна назва, що збігається зі звичайним словом: село Гвардійське, газета «Марафон». На початку речення велика
    // літера нічого не каже, тож назвою вважаємо лише слово, якого немає серед звичайних основ (Гвардійське, але не Марафон).
    const capitalized = word => word[0] !== word[0].toLocaleLowerCase('uk');
    const isUpper = word => word.length > 1 && word === word.toLocaleUpperCase('uk') && word !== word.toLocaleLowerCase('uk');
    // «Лагуна Олена», «Балон Іван»: далі ім'я в називному відмінку (словник знає його лише з великої літери).
    const isNameLemma = word => capitalized(word) && [norm(word), ...engine.standardForms(norm(word).toLocaleLowerCase('uk')).map(form => engine.caseLike(norm(word), form))]
      .some(form => spell.bases(form).includes(form) && !spell.bases(form.toLocaleLowerCase('uk')).length);
    function properName(word, sentenceStart, next = '') {
      const names = capitalized(word) ? spell.bases(norm(word)).filter(capitalized) : [];
      if (sentenceStart && next && capitalized(word) && isNameLemma(next)) return true;
      return names.length > 0 && !(sentenceStart && names.every(name => spell.bases(name.toLocaleLowerCase('uk')).includes(name.toLocaleLowerCase('uk'))));
    }
    function accepted(word, personal, sharedGenitive = []) {
      const w = norm(word), lower = w.toLocaleLowerCase('uk');
      if (personal.has(lower) || engine.accepted(lower) || ['РВН', 'ГО'].includes(word)) return true;
      if (correct(w)) return true;
      if (engine.isRvnGenitive(lower, sharedGenitive)) {
        const modern = lower.slice(0, -1) + 'і';
        if (correct(modern)) return true;
      }
      return false;
    }

    // Чому слово на -и (чи на -і) тут не може бути родовим однини: пояснення й заміни або null, коли певности немає.
    function notGenitive(words, index, text, sharedGenitive) {
      const word = words[index], { value } = word, modern = word.lower.replace(/и$/u, 'і'), lower = modern.slice(0, -1) + 'и', rest = text.slice(word.end);
      if (!/[иі]$/u.test(word.lower) || engine.genitiveForm(modern, sharedGenitive) !== lower || !correct(modern)) return null;
      const like = [...words.slice(0, index), { ...word, lower: modern }, ...words.slice(index + 1)];
      if (engine.genitiveContext(like, index, text).kind === 'genitive') return null;
      const fix = (message, ...singular) => ({ message: message + ', а -и має лише родовий однини.', forms: [value.slice(0, -1) + 'і', ...singular].map(form => isUpper(value) ? form.toLocaleUpperCase('uk') : form) });
      const plural = () => DENIED.test(rest) ? null : fix('Тут множина: у ній закінчення -і'), oblique = () => fix('Давальний і місцевий відмінки мають закінчення -і');
      // «Критерій», «рівні» (рівень), «молоді» (молодь) — іменники; дієслово («повній!») не заважає.
      const isNoun = lemma => spell.kinds(lemma).some(kind => ['m', 'f', 'n', 'plural'].includes(kind));
      const adjective = item => spell.bases(item.lower).some(lemma => spell.kinds(lemma).includes('adjective')) && (/ій$/u.test(item.lower) || !spell.bases(item.lower).some(isNoun));
      const joined = i => i >= 0 && !words[i].protected && /^[ \t\u00a0]+[«„]?$/u.test(text.slice(words[i].end, words[i + 1].start));
      // «Дві пасти», «добрі вісти» — ще й множина від «паста», «віст».
      const twin = spell.bases(lower).some(lemma => !/ь$/u.test(lemma) && isNoun(lemma));
      let many = false;
      for (let i = index - 1; joined(i); i--) {
        const { lower: before } = words[i];
        if (BETWEEN.has(before)) continue;
        if (FEMININE_OBLIQUE.has(before) || (/ій$/u.test(before) && adjective(words[i]))) return RULES_GENITIVE.test(before) && !(joined(i - 1) && LOCATIVE.has(words[i - 1].lower)) ? null : oblique();
        if (twin && value !== 'Руси') return null;
        if (LOCATIVE.has(before)) return many || (['у', 'в'].includes(before) && (HOLDERS.has(lower) || OWNED.test(rest))) ? null : oblique();
        if (DATIVE.has(before)) return many ? null : oblique();
        // «Про смерти» — або «смерті», або «смерть».
        if (ACCUSATIVE.has(before)) return fix(`Після «${before}» — знахідний відмінок: у множині закінчення -і, в однині закінчення немає`,
          ...(many ? [] : /ости$/u.test(lower) ? [value.slice(0, -4) + 'ість'] : /ти$/u.test(lower) ? [value.slice(0, -1) + 'ь'] : []));
        if (PLURAL_BEFORE.has(before)) return plural();
        if (!/і$/u.test(before) || !adjective(words[i]) || RULES_GENITIVE.test(before)) return null;
        if (OFTEN_PLURAL.test(lower)) return plural();
        many = true;
      }
      return null;
    }

    // Прямі лапки замінюємо лише в рядку, де всі вони складаються в пари без вкладення: перед лівою й після правої немає
    // ні літери, ні цифри. Дюйми (24" монітор), вкладені й непарні лапки не чіпаємо.
    function quotePairs(text, ranges) {
      const pairs = new Set(), unclear = [];
      let lineStart = 0;
      for (const line of text.split('\n')) {
        const marks = [...line.matchAll(/"/gu)].map(match => lineStart + match.index).filter(index => !ranges.some(r => index >= r.start && index < r.end));
        lineStart += line.length + 1;
        const opens = index => !/[\p{L}\p{N}]/u.test(text[index - 1] ?? '') && /[^\s"]/u.test(text[index + 1] ?? '');
        const closes = index => !/[\p{L}\p{N}]/u.test(text[index + 1] ?? '') && /[^\s"]/u.test(text[index - 1] ?? '');
        if (marks.length % 2 === 0 && marks.every((index, i) => i % 2 ? closes(index) : opens(index))) marks.forEach((index, i) => { if (i % 2 === 0) pairs.add(index); });
        else unclear.push(...marks.filter(index => !/\d/u.test(text[index - 1] ?? '')).slice(0, 1));
      }
      return { pairs, unclear };
    }

    function typography(text) {
      const changes = [];
      function replace(pattern, replaceWith, rule) {
        const ranges = engine.protectedRanges(text);
        const priorChangeCount = changes.length;
        const edits = [];
        let shift = 0;
        text = text.replace(pattern, (...args) => {
          const value = args[0], start = args[args.length - 2];
          if (ranges.some(r => start < r.end && start + value.length > r.start)) return value;
          const to = typeof replaceWith === 'function' ? replaceWith(...args) : replaceWith;
          if (to !== value) {
            const outputStart = start + shift;
            changes.push({ from: value, to, rule, start: outputStart, end: outputStart + to.length });
            edits.push({ start, end: start + value.length, to });
            shift += to.length - value.length;
          }
          return to;
        });
        if (edits.length) {
          for (const change of changes.slice(0, priorChangeCount)) {
            const map = (position, isEnd) => {
              let delta = 0;
              for (const edit of edits) {
                if (position < edit.start) break;
                if (position >= edit.end) { delta += edit.to.length - (edit.end - edit.start); continue; }
                if (position === edit.start) return edit.start + delta;
                return edit.start + delta + (isEnd ? edit.to.length : 0);
              }
              return position + delta;
            };
            change.start = map(change.start, false);
            change.end = map(change.end, true);
          }
        }
      }
      replace(/([а-яіїєґ])['ʼ`’]([а-яіїєґ])/giu, (_, a, b) => a + '’' + b, 'Уніфіковано апостроф.');
      // Табуляції не чіпаємо: дві поспіль — порожня клітинка таблиці.
      replace(/(\S) {2,}(?=\S)/gu, (_, a) => a + ' ', 'Зайві пробіли між словами.');
      replace(/[ \t]+([,!?]|;(?!-?[)(]))/gu, (_, mark) => mark, 'Пробіл перед розділовим знаком.');
      replace(/,{2,}/gu, ',', 'Повторена кома.');
      // Telegram та Instagram далі стануть кирилицею, тож тут і біля тире рахуємо їх як кириличні: друга перевірка нічого не змінить.
      replace(/([,;:!?])(?=[А-Яа-яІіЇїЄєҐґ]|(?:telegram|instagram)(?![\p{L}\d:]|\.\p{L}))/giu, (_, mark) => mark + ' ', 'Пропущений пробіл після розділового знака.');
      replace(/\.\.\./gu, '…', 'Уніфіковано три крапки.');
      // Діапазон чисел — коротке тире без пробілів (2020–2024), але не телефони, дати ISO, номери й «1-й».
      replace(/(?<![\d№/.:,-]\s?|[\d-])(\d{1,4})([ \t]?[-–—][ \t]?)(\d{1,4})(?![\d\p{L}]|[-–/.:,]\d)/gu, (match, from, sign, to, at, whole) =>
        Number(to) > Number(from) && isRange(from, sign, to, whole.slice(Math.max(0, at - 40), at), whole.slice(at + match.length)) ? from + '–' + to : match, 'Діапазон чисел пишемо через коротке тире без пробілів.');
      // Число й одиниця міри або знак номера: «100 грн», «5 кг», «№ 5».
      replace(/(\d)(грн|коп|кг|км|см|мм|мл|га|год|хв|тис|млн|млрд|л|г|м|т)(?![\p{L}\d])/gu, (match, number, unit, at, whole) =>
        unit.length === 1 && (/^\s+(?:кляс|клас)/iu.test(whole.slice(at + match.length)) || HOUSE_BEFORE.test(whole.slice(Math.max(0, at - 60), at))) ? match : number + ' ' + unit, 'Між числом і скороченою назвою одиниці ставимо пробіл.');
      replace(/№(?=\d)/gu, '№ ', 'Після знака номера ставимо пробіл.');
      const { pairs } = quotePairs(text, engine.protectedRanges(text));
      replace(/"([^"\n]+)"/gu, (match, inside, start, whole) => {
        if (!pairs.has(start)) return match;
        // Усередині «…» — лапки иншого рисунка: «Товариство „Просвіта“».
        const before = whole.slice(whole.lastIndexOf('\n', start) + 1, start);
        return before.split('«').length > before.split('»').length ? '„' + inside + '“' : '«' + inside + '»';
      }, 'Українські парні лапки.');
      replace(/([А-Яа-яІіЇїЄєҐґ»]|(?<![\p{L}\d])(?:telegram|instagram)) - (?=[А-Яа-яІіЇїЄєҐґ«]|(?:telegram|instagram)(?![\p{L}\d]))/giu, (_, before) => before + ' — ', 'Тире між частинами вислову.');
      // Не розсуваємо варіянтів закінчення й скорочень — учасник(ця), ОУН(б), — виносок і кодів: Одеса[1], +38(048).
      replace(/([\p{L}\p{M}\p{N}])(?=[([{])(?!\(-?\p{Ll}{1,4}(?:\/-?\p{Ll}{1,4})*\)|\[\^?\d+\]|(?<=\d)\(\d+\))/gu, (_, before) => before + ' ', 'Пробіл перед відкривною дужкою.');
      // «[ ]» — позначка в списку справ, «:( » — смайлик.
      replace(/(?<![:;]-?)([([{])[ \t]+(?![\])}])/gu, (_, bracket) => bracket, 'Після відкривної дужки пробіл не ставимо.');
      // Знак варіянта в «❤️» й рамка в «1️⃣» — не літери: ряд смайликів не розсуваємо.
      replace(new RegExp(`((?![\\uFE0F\\u20E3])[\\p{L}\\p{M}\\p{N}])(${SMILE})`, 'gu'), (_, before, smile) => before + ' ' + smile, 'Пробіл між словом і смайликом.');
      replace(new RegExp(`(${SMILE})(?!\\d\\uFE0F?\\u20E3)([\\p{L}\\p{N}])`, 'gu'), (_, smile, after) => smile + ' ' + after, 'Пробіл між смайликом і словом.');
      return { text, changes };
    }

    // Чи обійдеться сполучник без коми: previous — слово перед ним, clause — речення до нього, rest — текст після нього.
    function needsNoComma(previous, word, clause, rest, relative) {
      const starts = /(?:^|[,:—–(«]\s*)\p{L}+\s+$/u.test(clause);
      if (NO_COMMA_AFTER.has(previous) || (!relative && NO_COMMA_AFTER_PREPOSITION.has(previous))) return true;
      if (!ALWAYS_SEPARATED.has(word) && (NO_COMMA_AFTER_ADVERB.has(previous) || (['це', 'так'].includes(previous) && starts))) return true;
      if (['що', 'коли'].includes(word) && INTERROGATIVES.has(previous)) return true;
      if (['коли', 'якщо'].includes(word) && ['ще', 'вже', 'уже'].includes(previous)) return true;
      if (GLUED.some(([before, value, after]) => value.test(word) && before.test(clause) && after.test(rest))) return true;
      // «Антимайдан, учасники якого…»: кома вже стоїть перед іменником, від якого залежить «якого».
      // «Учора, 5 травня, ми відвідали музей якого…»: після коми вже є присудок чи підмет, тож це инша кома.
      const phrase = /^(?:як|котр)(?:ого|ої|их)$/u.test(word) && !NO_COMMA_AFTER_PREPOSITION.has(previous)
        && clause.match(/(?:,\s+|\()(?!(?:і|й|та|але|а|бо|що|коли|щоб)\s)((?:[\p{L}’'-]+\s+){1,4})$/u);
      return Boolean(phrase) && !phrase[1].trim().split(/\s+/u).some(item => /^(?:я|ти|він|вона|воно|ми|ви|вони)$/iu.test(item) || rules.verbForm(item));
    }

    function analyze(input, options = {}, personalWords = [], sharedData = {}) {
      const settings = { ...DEFAULTS, ...options };
      const formatted = settings.typography ? typography(input) : { text: input, changes: [] };
      const sharedGenitive = Array.isArray(sharedData.genitive) ? sharedData.genitive : [];
      const sharedAbbreviations = new Set((Array.isArray(sharedData.abbreviations) ? sharedData.abbreviations : []).map(value => norm(value).toLocaleLowerCase('uk')));
      const edited = engine.edit(formatted.text, { ...settings, genitiveOverrides: sharedGenitive, known: word => spell.correct(word), properName, own: personalWords });
      // Map earlier typography edits through later word-level replacements so their
      // coordinates refer to the final text shown in the result pane.
      let precedingDelta = 0;
      const laterEdits = edited.changes.map(change => {
        const start = change.start - precedingDelta;
        const end = start + change.from.length;
        precedingDelta += change.to.length - change.from.length;
        return { start, end, to: change.to };
      });
      for (const change of formatted.changes) {
        let delta = 0;
        for (const edit of laterEdits) {
          if (change.start >= edit.end) { delta += edit.to.length - (edit.end - edit.start); continue; }
          if (change.end <= edit.start) break;
          change.start = edit.start + delta;
          change.end = edit.start + delta + edit.to.length;
          delta = null;
          break;
        }
        if (delta !== null) { change.start += delta; change.end += delta; }
      }
      const text = edited.text;
      const words = engine.tokenize(text);
      const ranges = engine.protectedRanges(text);
      const personal = new Set(personalWords.map(w => norm(w).toLocaleLowerCase('uk')));
      const personalRanges = [...text.matchAll(/[\p{L}\p{M}]+(?:['’ʼ-][\p{L}\p{M}]+)*/gu)]
        .filter(m => personal.has(norm(m[0]).toLocaleLowerCase('uk')))
        .map(m => ({ start: m.index, end: m.index + m[0].length }));
      const issues = [];
      function issue(start, end, type, message, replacements = [], extra = {}) {
        if (ranges.some(r => start < r.end && Math.max(end, start + 1) > r.start)) return;
        const from = text.slice(start, end);
        const choices = [...new Set(replacements)].filter(value => value !== from);
        if (issues.some(i => i.start === start && i.end === end && i.type === type && i.message === message)) return;
        issues.push({ start, end, from, type, message, replacements: choices, ...extra });
      }
      function matches(pattern, handle) { for (const match of text.matchAll(pattern)) handle(match); }
      const contiguous = (left, right) => /^[ \t]+$/u.test(text.slice(left.end, right.start));

      // Складене через дефіс слово, відоме словникові цілим («конференц-заля»): його частин окремо не перевіряємо.
      const hyphenated = [...text.matchAll(/[\p{L}\p{M}'’ʼ]+(?:-[\p{L}\p{M}'’ʼ]+)+/gu)].map(m => ({ start: m.index, end: m.index + m[0].length, value: m[0] }));
      const knownWhole = word => hyphenated.some(item => word.start >= item.start && word.end <= item.end && accepted(item.value, personal, sharedGenitive));

      // Частина слова або скорочення: «100-річчя», «1920-х», «учасник(ця)», «волонтер(к)и», «р.», «Ю. Липа».
      const shortened = word => (/\d[-‑–]$/u.test(text.slice(Math.max(0, word.start - 2), word.start)) && (word.value.length < 4 || accepted('сто' + word.value, personal, sharedGenitive)))
        || /(?:\p{L}\((?:\p{Ll}{1,4}\/)?-?|\p{L}\(\p{Ll}{1,4}\))$/u.test(text.slice(Math.max(0, word.start - 8), word.start))
        || (text[word.end] === '.' && (isAbbreviation(word.value) || engine.acceptedAbbreviation(word.value + '.') || sharedAbbreviations.has(norm(word.value + '.').toLocaleLowerCase('uk'))));

      for (const item of edited.reviews) issue(item.start, item.end, 'rvn', item.message, item.replacements);
      words.forEach((word, index) => {
        if (word.protected || !UK.test(word.value)) return;
        if (settings.ending && engine.genitiveForm(word.lower, sharedGenitive)) {
          const context = engine.genitiveContext(words, index, text);
          // «У своїй спроможності» — місцевий, тож про родовий не питаємо.
          if (context.kind === 'ambiguous' && !notGenitive(words, index, text, sharedGenitive)) issue(word.start, word.end, 'case', context.reason, [engine.caseLike(word.value, engine.genitiveForm(word.lower, sharedGenitive))]);
        }
        const personalWord = personalRanges.some(r => word.start >= r.start && word.end <= r.end);
        if (settings.spelling && !personalWord && /[a-z]/iu.test(word.value)) {
          const alphabet = { a: 'а', c: 'с', e: 'е', i: 'і', o: 'о', p: 'р', x: 'х', y: 'у', A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', I: 'І', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х' };
          const repaired = [...word.value].map(c => alphabet[c] || c).join('');
          issue(word.start, word.end, 'spelling', 'У слові змішані латинські та кириличні літери.', accepted(repaired, personal, sharedGenitive) ? [repaired] : [], { word: word.value });
        } else if (settings.spelling && !personalWord && !UNDOTTED.test(word.value) && !accepted(word.value, personal, sharedGenitive) && !knownWhole(word) && !shortened(word)) {
          issue(word.start, word.end, 'spelling', 'Слово не знайдено в українському словнику та винятках РВН. Можлива помилка; власну назву можна додати до особистого словника.', [], { word: word.value });
        }
        const prev = words[index - 1];
        if (settings.grammar && prev && !prev.protected && prev.lower === word.lower && contiguous(prev, word)) {
          issue(prev.start, word.end, 'grammar', 'Можливий випадковий повтор слова. Якщо це навмисне підсилення, його можна лишити.', [prev.value]);
        }
      });

      if (settings.typography) for (const index of quotePairs(text, ranges).unclear)
        issue(index, index + 1, 'punctuation', 'Прямі лапки не складаються в однозначні пари. Потрібні українські: «…», а всередині — „…“.');

      if (settings.punctuation) {
        // A comma is suggested, never silently inserted at a conjectured clause boundary.
        matches(/(^|[.!?]\s+)(На жаль|На щастя|Без сумніву|Безперечно|По-перше|По-друге|По-третє|Отже|Будь ласка|Звичайно|Мабуть|Напевно|Наприклад|До речі|Щоправда|Як відомо|На мою думку|На нашу думку|Зрештою|Очевидно|Крім того(?! (?:що|як)))([ \t]+)(?!же?(?!\p{L}))(?=[А-Яа-яІіЇїЄєҐґ])/gimu, m => {
          const start = m.index + m[1].length;
          issue(start, start + m[2].length, 'punctuation', 'Ймовірний вставний вислів: його відокремлюють комою, якщо він не є членом речення.', [m[2] + ',']);
        });
        // Звертання без наказового способу після нього: «Шановні колеги прошу…», «Друже маємо…».
        matches(/(^|[.!?]\s+)((?:Шановні|Дорогі|Любі)\s+(?:колеги|друзі|учасники|учасниці|партнери|волонтери|читачі|підписники)|Друже|Командо)([ \t]+)(?=[А-Яа-яІіЇїЄєҐґ])/gimu, m => {
          const start = m.index + m[1].length;
          if (/\s/u.test(m[2]) && !rules.addressEnds(words, words.findIndex(word => word.end === start + m[2].length), contiguous)) return;
          issue(start, start + m[2].length, 'punctuation', 'Ймовірне звертання: його відокремлюють комами.', [m[2] + ',']);
        });
        // Будь-яке ім'я чи звертання перед наказовим способом або після привітання: «Тарасе, зроби», «Дякую, Олено».
        rules.addresses({ text, words, issue, joined: contiguous });
        rules.parentheticals({ text, issue });
        rules.participles({ text, words, issue, joined: contiguous });
        const subordinators = new Set(['що', 'щоб', 'якщо', 'коли', 'хоча', 'оскільки', 'бо', 'якби', 'доки']);
        const contrasts = new Set(['але', 'проте', 'однак']);
        words.forEach((word, index) => {
          if (word.protected || index === 0 || index === words.length - 1) return;
          const previous = words[index - 1];
          if (!contiguous(previous, word) || previous.protected) return;
          const clause = text.slice(Math.max(0, word.start - 180), word.start).split(/[.!?;\n]/u).at(-1);
          if (!/[а-яіїєґ]/iu.test(clause)) return;
          // Підрядне речення після дієслова знання («бачив, як»), відносне після іменника («місто, в якому»).
          const clauseStart = rules.clauseStart(words, index, contiguous);
          if (subordinators.has(word.lower) || contrasts.has(word.lower) || clauseStart > -1) {
            if (needsNoComma(previous.lower, word.lower, clause, text.slice(word.end), clauseStart > -1)) return;
            let boundary = clauseStart > -1 ? words[clauseStart].start : word.start;
            // Keep compound conjunctions together: comma before the whole group.
            const compound = clause.match(/(?:тому|через те|для того|попри те|незважаючи на те|після того|перед тим|завдяки тому|замість того)\s+$/iu)
              || (word.lower === 'щоб' && clause.match(/з тим\s+$/iu));
            if (compound && ['що', 'щоб', 'як'].includes(word.lower)) boundary = word.start - compound[0].length;
            let position = boundary;
            while (position > 0 && /[ \t]/u.test(text[position - 1])) position--;
            if (position === 0 || /[,;:.!?—–\n]/u.test(text[position - 1])) return;
            issue(position, boundary, 'punctuation', 'Можлива межа частин речення: перед сполучником може бракувати коми.', [', ']);
          }
        });
        matches(/(^|[.!?]\s+)([а-яіїєґ][а-яіїєґ’']*)/gu, m => {
          const start = m.index + m[1].length;
          if (engine.writtenSmall(m[2])) return;
          // Рядок до знака, яким могло закінчитися попереднє речення.
          const before = m[1] ? text.slice(text.lastIndexOf('\n', m.index) + 1, m.index + 1) : '';
          const last = before.slice(-30).match(/(\p{L}+)\.$/u);
          if (last && isAbbreviation(last[1])) return;
          // Малу літеру мають рядки списку («1. купити…», «папір;»), слово після «?..» і ряд коротких питань («Скасувати? перенести?»).
          if (/^\s*\d+\.$|\.\.$/u.test(before) || /^[^\n]*;[ \t\r]*(?:\n|$)/u.test(text.slice(start))) return;
          if (before.endsWith('?') && /^[^.!?…\n]*\?/u.test(text.slice(start)) && (before.slice(0, -1).split(/[.!?…:«]/u).at(-1).match(/\p{L}+/gu) || []).length < 4) return;
          issue(start, start + m[2].length, 'punctuation', 'Можливий початок речення: тут може бути потрібна велика літера.', [m[2][0].toLocaleUpperCase('uk') + m[2].slice(1)]);
        });
        let spare = 0, closed = -1;
        // «Привіт :)», «Дякую))», «Готові?)» — усмішка, а не загублена дужка; «(стор. 15))» — не усмішка.
        const smile = i => {
          let from = i, to = i;
          while (text[from - 1] === ')') from--;
          while (text[to + 1] === ')') to++;
          if (/[:;]-?$/u.test(text.slice(Math.max(0, from - 2), from))) return true;
          return closed < from && ((to > from ? /[\p{L}?!…]$/u : /[?!…]$/u).test(text.slice(Math.max(0, from - 1), from)) && /^(?:[\s»“.,]|$)/u.test(text[to + 1] ?? ''));
        };
        const stack = [], pairs = { ')': '(', ']': '[', '}': '{', '»': '«' };
        for (let i = 0; i < text.length; i++) {
          const protectedRange = ranges.find(r => i >= r.start && i < r.end);
          if (protectedRange) { i = protectedRange.end - 1; continue; }
          const c = text[i];
          // Смайлик «:(» — не дужка.
          if (c === '(' && /[:;]-?\(*$/u.test(text.slice(Math.max(0, i - 6), i)) && !/[\p{L}\d]/u.test(text[i + 1] ?? '')) continue;
          if (c === '\n') spare = 0;
          if ('([{«'.includes(c)) stack.push({ c, i });
          else if (pairs[c]) {
            // «1) папір», «а) ручки»: дужка нумерації пари не має, а якщо закрила чужу, то наступна «)» — не зайва.
            const marker = c === ')' && /(?:^|[\s(«])(?:\d{1,3}\p{L}?|\p{L})$/u.test(text.slice(Math.max(0, i - 5), i));
            // «Прийшов о 7)»: номер серед речення — позначка лише після попереднього («1) …, 2) …»).
            const count = marker && text.slice(0, i).match(/(?<=\p{L}[ \t]+)(\d{1,3})$/u)?.[1];
            const listed = marker && (!count || count === '1' || new RegExp(`(?<!\\d)${count - 1}\\)`, 'u').test(text.slice(0, i)));
            if (stack.at(-1)?.c === pairs[c]) { stack.pop(); closed = i; if (listed && /^[ \t]+[\p{L}\d«]/u.test(text.slice(i + 1, i + 9))) spare++; }
            else if (listed || (c === ')' && smile(i))) continue;
            else if (c === ')' && spare > 0) spare--;
            else issue(i, i + 1, 'punctuation', 'Закривальна дужка або лапка не має відповідного відкривального знака.');
          }
        }
        for (const item of stack) issue(item.i, item.i + 1, 'punctuation', 'Відкривальна дужка або лапка не має відповідного закривального знака.');
      }

      if (settings.numerals) numerals.check(text, ranges, (start, end, reason, replacements) =>
        issue(start, end, 'number', reason, replacements.map(value => engine.caseLike(text.slice(start, end), value))), spell, rules);

      if (settings.ending) words.forEach((word, index) => {
        const found = !word.protected && /и$/u.test(word.lower) && notGenitive(words, index, text, sharedGenitive);
        // Правило числівників могло вже сказати те саме: «3 области» → «області».
        if (found && !issues.some(item => item.type === 'number' && item.start <= word.start && item.end >= word.end)) issue(word.start, word.end, 'case', found.message, found.forms);
      });

      if (settings.grammar) {
        const phrases = [
          [/згідно (?:до |з )?(наказу|статуту|рішення|договору)/giu, m => (/^с/iu.test(m[1]) ? 'згідно зі ' : 'згідно з ') + engine.caseLike(m[1], { наказу: 'наказом', статуту: 'статутом', рішення: 'рішенням', договору: 'договором' }[m[1].toLowerCase()]), '«Згідно з» вимагає орудного відмінка.'],
          [/відповідно (?:з|із) (наказом|статутом|рішенням|договором)/giu, m => 'відповідно до ' + engine.caseLike(m[1], { наказом: 'наказу', статутом: 'статуту', рішенням: 'рішення', договором: 'договору' }[m[1].toLowerCase()]), '«Відповідно до» вимагає родового відмінка.'],
          [/на протязі (року|місяця|тижня|дня|години)/giu, m => 'протягом ' + m[1], 'Для проміжку часу вживають «протягом» або «упродовж».'],
          [/будьласка/giu, () => 'будь ласка', '«Будь ласка» пишемо окремо.'],
          [/нажаль/giu, () => 'на жаль', '«На жаль» пишемо окремо.']
        ];
        for (const [pattern, replace, reason] of phrases) matches(pattern, m => {
          if (m.index > 0 && /\p{L}/u.test(text[m.index - 1]) || /\p{L}/u.test(text[m.index + m[0].length] || '')) return;
          issue(m.index, m.index + m[0].length, 'grammar', reason, [phraseCase(m[0], replace(m))]);
        });
        // Узгодження займенника з дієсловом і прикметника з іменником, кальки в усіх формах (за словником).
        rules.grammar({ text, words, issue, joined: contiguous });
      }
      issues.sort((a, b) => a.start - b.start || a.end - b.end || a.type.localeCompare(b.type));
      return { text, changes: [...formatted.changes, ...edited.changes], issues: issues.map((item, i) => ({ ...item, id: i })), dictionaryReady: true };
    }

    const lemmasOf = word => [word, ...engine.standardForms(word)].flatMap(form => spell.bases(form));
    const isVerb = word => lemmasOf(word).some(lemma => /(?:ти|тися|тись)$/u.test(lemma)
        // Безособові й неповні дієслова словник подає самими формами: «вистачає», «довелося», «могла».
        || (lemma === word && !spell.inflected(lemma) && /(?:ся|сь|є|[уюаяиї]ть|л[аоиі]|[еєи]мо|[еєи]ш)$/u.test(lemma)));
    const isRude = text => text.split(/[\s-]/u).concat(text).some(word => {
      const lemmas = spell.bases(word.toLocaleLowerCase('uk'));
      return !lemmas.includes('гімн') && lemmas.some(lemma => RUDE.test(lemma));
    });
    const titled = word => word[0].toLocaleUpperCase('uk') + word.slice(1);
    // Варіянти без пошуку: спершу злиті слова, далі слово з однією типовою помилкою письма.
    function quickVariants(word) {
      const lower = word.toLocaleLowerCase('uk'), title = capitalized(word), found = [];
      const known = form => accepted(form, NOBODY);
      const put = form => {
        if (known(form)) { if (form !== lower) found.push(form); }
        else if (title && accepted(titled(form), NOBODY)) found.push(titled(form));
      };
      if (JOINED.has(lower)) found.push(JOINED.get(lower));
      for (const [pattern, to] of HYPHENS) if (pattern.test(lower)) put(lower.replace(pattern, to));
      const plain = FOREIGN_LETTERS.reduce((form, [from, to]) => form.replace(from, to), lower);
      for (const form of new Set([lower, plain])) put(form);
      for (const [pattern, to] of TYPICAL) for (const form of new Set([lower, plain])) for (const { 0: from, index } of form.matchAll(pattern))
        put(form.slice(0, index) + (typeof to === 'string' ? to : to(from)) + form.slice(index + from.length));
      const [, preposition, rest] = lower.match(PREPOSITION) || [];
      if (rest && known(rest) && !isVerb(rest)) found.push(preposition + ' ' + rest);
      return found;
    }
    function similar(word) {
      const lower = word.toLocaleLowerCase('uk'), rest = /^не./u.test(lower) ? lower.slice(2) : '';
      const denied = rest && accepted(rest, NOBODY);
      if (lower === 'небудь') return []; // «хто небудь»: бракує дефіса, а не пробілу
      // «Нмає», «нможливо»: загублено «е», тож слово без «не» каже протилежне.
      const lost = /^н[бвгґджзклмнпрстфхцчшщ]/u.test(lower) && accepted('не' + lower.slice(1), NOBODY) ? 'не' + lower.slice(1) : '';
      if (lost) return [capitalized(word) ? titled(lost) : lost];
      // «Непорушує» — це «не порушує»; схоже «порушує» каже протилежне, тож иншого не пропонуємо.
      if (denied && (NOT_WITH.has(rest) || isVerb(rest))) return ['не ' + rest];
      // Друге, довге коло пошуку потрібне лише тоді, коли типової помилки не знайдено.
      const quick = quickVariants(word), opposite = denied ? lemmasOf(rest) : [], found = [...quick, ...spell.suggest(word, quick.length ? 0 : undefined)];
      const [, preposition, noun] = lower.match(/^([вуз])(\p{L}{4,})$/u) || [];
      if (noun && accepted(noun, NOBODY) && !isVerb(noun)) found.push(preposition + ' ' + noun);
      // «Пра'», «авто-» словник знає лише як частини слів.
      return found.filter(form => !/['-]$/u.test(form) && !isRude(form) && !spell.bases(form.toLocaleLowerCase('uk')).some(lemma => opposite.includes(lemma)))
        // Прізвище, знайдене з малої літери, nspell віддає самими великими.
        .map(form => isUpper(form) && !isUpper(word) && spell.correct(titled(form.toLocaleLowerCase('uk'))) ? titled(form.toLocaleLowerCase('uk')) : form);
    }

    function suggestions(word, options = {}) {
      const key = norm(word);
      if (!key) return [];
      if (!suggestionCache.has(key)) {
        suggestionCache.set(key, [...new Set(similar(key))].slice(0, 12));
        if (suggestionCache.size > 500) suggestionCache.delete(suggestionCache.keys().next().value);
      }
      return [...new Set(suggestionCache.get(key).map(form => engine.edit(phraseCase(key, form), { ...options, ending: false, euphony: false, known: item => spell.correct(item), properName }).text.replace(/'/g, '’')))].filter(form => norm(form) !== key).slice(0, 6);
    }
    return { analyze, suggestions };
  }
  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RVNProofreader = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
