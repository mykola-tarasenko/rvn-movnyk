/* Правила укладено за путівником ГО «РВН». Не застосовуємо глобальних замін літер. */
(function (root) {
  'use strict';

  const shared = typeof module !== 'undefined' && module.exports ? require('./shared-exceptions.js') : root.RVNSharedExceptions;

  const WORDS = /[\p{L}\p{M}]+(?:['’ʼ][\p{L}\p{M}]+)*/gu;
  const HARD_NOUN = ['', 'а', 'у', 'ові', 'еві', 'ом', 'і', 'е', 'и', 'ів', 'ам', 'ами', 'ах'];
  const MEDIA_COMPOUND = /^(?:прост|контент|грамотн|платформ|проєкт|ресурс|центр|компані|текст|освіт|комунікац|ринк|сфер|дослідж|відділ|пол|продукт|виробниц|експерт|партнер|план)/u;
  const entries = new Map();
  const ROOTS = [];

  function add(from, to, group, label, review = '') {
    const key = from.toLocaleLowerCase('uk');
    if (key !== to.toLocaleLowerCase('uk')) entries.set(key, { to, group, label, review });
  }
  function stem(from, to, endings, group, label) {
    for (const ending of endings) add(from + ending, to + ending, group, label);
  }
  function pair(from, to, group, label) { add(from, to, group, label); }
  // Корінь РВН діє в кожному слові, яке його містить: у відмінках, похідних і складних словах
  // (плян, плянування, заплянувати, генплян). skip — слова, де ці літери не є коренем
  // (планета, вагітна, кефір); review — похідні, яких путівник не визначає: лише підказка;
  // other — друге написання, яке дозволяє путівник; note — пояснення до підказки;
  // then — поправка після заміни кореня; back — зворотний шлях до стандартного написання, якщо він не дзеркальний.
  // Повний перелік змін за словником: node scripts/audit-roots.cjs.
  function addRoot(from, to, group, label, rule = {}) { ROOTS.push({ from, to, group, label, start: false, skip: null, review: null, ...rule }); }
  // М'яка група: у «гіперболя», «новеля» міняється не корінь, а закінчення (новели → новелі, новелою → новелею).
  // Родового множини («новель») путівник не подає, тож його лише пропонуємо.
  const SOFT_ENDINGS = { а: 'я', и: 'і', у: 'ю', ою: 'ею', о: 'е', ам: 'ям', ами: 'ями', ах: 'ях' };
  function soft(noun, prefixes = ['']) {
    for (const base of prefixes.map(prefix => prefix + noun)) {
      for (const [from, to] of Object.entries(SOFT_ENDINGS)) add(base + from, base + to, 'loans', 'Запозичення');
      add(base, base + 'ь', 'loans', 'Запозичення', 'За РВН це слово м’якої групи; родовий множини — на -ь.');
    }
  }
  function derivedLoan(lower) {
    if (lower.startsWith('медіа') && MEDIA_COMPOUND.test(lower.slice('медіа'.length))) return 'медія' + lower.slice('медіа'.length);
    return null;
  }

  for (const [from, to, rule] of [['інш', 'инш', { skip: /^іншин/u }], ['інак', 'инак', { skip: /^інакт/u }], ['інозем', 'инозем'], ['ірод', 'ирод']])
    addRoot(from, to, 'initial', 'Початкове и', { start: true, ...rule });
  for (const [from, to] of [['іноді', 'иноді'], ['інколи', 'инколи']]) pair(from, to, 'initial', 'Початкове и');

  for (const [from, to, rule] of [
    // Після т у суфіксах -ичн-, -из- пишемо и (правило дев'ятки): міфічний → мітичний. Відмінки не чіпаємо: «у міті», «мітів».
    ['марафон', 'маратон'], ['міф', 'міт', { skip: /міфік|міфер|таміф|деміфіз/u, then: [/міті(?=[чз])/gu, 'міти'], back: form => [form.replace(/міти(?=[чз])/gu, 'міфі').replaceAll('міт', 'міф')] }],
    ['ефір', 'етер', { skip: /(?:[кш]|(?<!бе)з)ефір|олефір|нефірм/u }],
    ['логарифм', 'логаритм'], ['пафос', 'патос'], ['кафедр', 'катедр'], ['анафем', 'анатем'],
    ['орфограф', 'ортограф', { skip: /морфограф/u }], ['орфоеп', 'ортоеп'],
    ['аудит', 'авдит', { skip: /саудит/u }], ['аудієнц', 'авдієнц'], ['фаун', 'фавн', { skip: /фаунд/u }], 
    // Перед «е» апострофа немає: пан'європейський → паневропейський.
    ['європ', 'европ', {
      skip: /європ(?!е[йєїо]|і[йєїю]|(?:|а|и|і|у|ою|о|ам|ами|ах)$)/u, then: [/'(?=европ)/gu, ''],
      back: form => [form.replaceAll('европ', 'європ'), form.replace(/(?<=[бвгґджзклмнпрстфхцчшщ])европ/gu, "'європ")]
    }],
    ['нейтрал', 'невтрал'],
    ['матеріал', 'матеріял'], ['тріум', 'тріюм', { skip: /(?<!з)атріум/u }], ['радіус', 'радіюс'], ['консиліум', 'консиліюм'],
    ['медіум', 'медіюм', { review: /ремедіум/u }], ['медіал', 'медіял'], ['діалект', 'діялект'], ['спеціал', 'спеціял'], ['соціал', 'соціял'],
    ['мініатюр', 'мініятюр'], ['паліатив', 'паліятив'], ['меморіал', 'меморіял'], ['ініціатив', 'ініціятив'],
    ['агент', 'аґент'], ['агенц', 'аґенц', { skip: /карфагенц/u }], ['агроном', 'аґроном'], ['диригент', 'дириґент'], ['лінгвіст', 'лінґвіст'],
    ['агіт', 'аґіт', { skip: /вагіт|пагіт|фагіт|сагіт|ютагіт/u }], ['мігр', 'міґр', { skip: /мігрен/u, review: /мігрів/u }],
    ['гвард', 'ґвард', { skip: /гвардіол|гвардьол/u }], ['гірлянд', 'ґірлянд'], ['гарант', 'ґарант'], ['елегант', 'елеґант'], ['інтеліген', 'інтеліґен'],
    ['плантац', 'плянтац', { skip: /трансплант|імплант|експлант|реплант/u }], ['плантатор', 'плянтатор'],
    ['план', 'плян', {
      skip: /планет|планкт|плант|планш|планид|планин|планиц|планул|планд|апланат|(?<!н)есплан|експлан|(?<!кіль)каплан|спланх/u,
      review: /планк|планц|планок|планоч|планер|планар|планім|планісф|планіг|планотрон|планальн/u
    }],
    ['баланс', 'балянс'], ['шаблон', 'шабльон'], ['ломбард', 'льомбард', { review: /ломбарді[яюїє]|ломбардськ/u }], ['колорит', 'кольорит'],
    ['блокад', 'бльокад'], ['платформ', 'плятформ'], ['платин', 'плятин', { skip: /заплатин|неплатин/u }],
    ['ламп', 'лямп', { skip: /арламп|євламп|галамп|екламп|лампед|лампр/u, review: /лампад|лампас/u }],
    ['лаборатор', 'ляборатор', { skip: /(?<!зву|нар)колабор/u }], ['лаборант', 'ляборант', { skip: /(?<!зву|нар)колабор/u }], ['деклам', 'деклям'], ['клавіш', 'клявіш'],
    // Іменник «клас» змінює рід (кляса), тому його відмінки обробляє SHIFTED, а не корінь.
    // «-клася», «-клась» — минулий час дієслів на -ктися (зреклася, запеклась), а не «клас».
    ['клас', 'кляс', { skip: /класт|клас[яь]$|ніклас|клас(?:|а|у|ом|і|е|и|ів|ам|ами|ах)$/u }],
    // Путівник, «Лямпа, бальон, заля?»: льо, ля, ль, лю.
    ['балон', 'бальон', { skip: /абалон|рибалон/u }], ['блуз', 'блюз', { skip: /облуз/u, review: /блузон/u }], ['колоквіум', 'кольоквіюм'], ['лозунг', 'льозунґ'],
    // «Віолончель» і «віолончеллю» міняють відміну: перше — у SHIFTED, друге — серед окремих слів нижче.
    ['віолонч', 'віольонч', { skip: /віолончел(?:ь|лю|ей)$/u }],
    ['пломб', 'пльомб', { skip: /^апломб/u, review: /пломбір/u }],
    ['флор', 'фльор', { skip: /сафлор|флор(?!(?:|а|и|і|у|ою|о|ам|ами|ах)$|альн|аріум|ист|отерап|омоза|н)/u, review: /пасифлор|флор(?:альн|аріум|ист|отерап|омоза|н)/u }],
    // «Флот» змінює рід (фльота) — у SHIFTED. Флотація збагачує руду, а не плаває: путівник про неї не каже.
    // Повітрофлотський — здебільшого проспект.
    ['флот', 'фльот', { skip: /афлоток|тифлот|флот(?:|а|у|ові|ом|і|е|и|ів|ам|ами|ах)$/u, review: /(?:повітро|червоно|красно)флот|флот(?:ац|ат|ов(?!од)|у[вюєй]|оконц|ореаг)/u }],
    ['балад', 'баляд'], ['лагун', 'ляґун', { skip: /благун/u }], ['ландшафт', 'ляндшафт'], ['макулатур', 'макулятур'], ['номенклатур', 'номенклятур'],
    ['парламент', 'парлямент', { review: /парламентер/u }], ['плацкарт', 'пляцкарт'], ['постулат', 'постулят'], ['проклам', 'проклям'], ['флакон', 'флякон'],
    ['фламінг', 'флямінґ'], ['циферблат', 'циферблят'], ['балкон', 'балькон'], ['бухгалтер', 'бухгальтер'], ['целюлоз', 'целюльоз'],
    ['алфавіт', 'альфабет', { review: /./u, other: 'алфавит', note: 'Путівник подає обидва написання: «альфабет» і «алфавит». Оберіть одне на весь текст.' }],
    // «Маратон чи марафон?»
    ['арифмет', 'аритмет'], ['коринф', 'корінт'], ['коринт', 'корінт', { review: /./u }],
    ['афін', 'атен', { start: true, skip: /^афін(?!ськ|ян|е?ц|(?:а|у|ою|і|о)$)/u, review: /^афін(?:а|у|ою|і|о)$/u }],
    // «H — Г, G — Ґ» та «Европа, Еспанія?». «Гум» — лише ґума й вироби з неї, а не гуманний, гумор чи гумус.
    ['гладіат', 'ґлядіят'], ['грандіоз', 'ґрандіоз'], ['металург', 'металюрґ'], ['енерг', 'енерґ', { skip: /адренерг/u, review: /енерго$|енергодар/u }],
    ['гум', 'ґум', {
      skip: /(?:ар|екс|ін|кушу)гум|гум(?!(?:|а|и|і|у|ою|о|ам|ами|ах|к[аиуо]|кою|кам|ками|ках|ці|ок)$|оч|ов(?!ц)|у[вюєй]|отехн|откан|оподіб|озміш|ометал|оазб|оасф|остріл|іараб|ілак)/u,
      review: /^гум$|дегум|іараб|ілак/u
    }],
    ['іспан', 'еспан', { skip: /[гр]іспан/u }]
  ]) addRoot(from, to, 'loans', 'Запозичення', rule);
  soft('бацил');
  soft('гіпербол');
  soft('капел', ['', 'агіт', 'хор']);
  soft('капсул', ['', 'мікро', 'міні', 'радіо']);
  soft('новел', ['', 'відео', 'кіно', 'мікро', 'радіо', 'теле', 'фото']);
  pair('віолончеллю', 'віольончелею', 'loans', 'Запозичення');
  add('віолончелей', 'віольончель', 'loans', 'Запозичення', 'За РВН це слово м’якої групи; родовий множини — на -ь.');
  stem('Іспані', 'Еспані', ['я', 'ї', 'ю', 'єю', 'є'], 'loans', 'Початкове е');
  stem('Афін', 'Атен', ['', 'и', 'ам', 'ами', 'ах'], 'loans', 'Грецьке θ → т');
  stem('Коринф', 'Корінт', ['', 'а', 'у', 'ові', 'ом', 'і', 'е'], 'loans', 'Грецьке θ → т');
  pair('медіа', 'медія', 'loans', 'Іа → ія в запозиченні');
  stem('інстаграм', 'інстаґрам', HARD_NOUN, 'loans', 'G → ґ у назві соцмережі');
  stem('телеграм', 'телеґрам', ['', 'у', 'ові', 'ом', 'і'], 'loans', 'G → ґ у назві соцмережі');
  pair('instagram', 'інстаґрам', 'loans', 'Передавання назви Instagram');
  pair('telegram', 'телеґрам', 'loans', 'Передавання назви Telegram');
  pair('тг', 'тґ', 'loans', 'Скорочення «тґ-канал»');
  stem('європ', 'европ', ['', 'а', 'и', 'і', 'у', 'ою', 'о', 'ам', 'ами', 'ах'], 'loans', 'Запозичення');
  pair('Євфрат', 'Евфрат', 'loans', 'Запозичення');

  // За РВН «клас», «зал» і «флот» — жіночого роду (кляса, заля, фльота). Кожна форма має прочитання [відмінок, форма РВН, рід
  // стандартної форми: m — чоловічий, f — «зала», p — множина]. Неоднозначні форми та сполуки з означенням
  // чоловічого роду не змінюємо автоматично, а пропонуємо на перевірку.
  const SHIFTED = new Map([
    ['клас', [['nom', 'кляса'], ['acc', 'клясу']]], ['класу', [['gen', 'кляси'], ['dat', 'клясі']]], ['класові', [['dat', 'клясі'], ['adj', 'клясові', 'p']]],
    ['класом', [['ins', 'клясою']]], ['класі', [['loc', 'клясі']]], ['класи', [['pl', 'кляси', 'p']]], ['класів', [['pl', 'кляс', 'p']]],
    ['класам', [['pl', 'клясам', 'p']]], ['класами', [['pl', 'клясами', 'p']]], ['класах', [['pl', 'клясах', 'p']]],
    ['зал', [['nom', 'заля'], ['acc', 'залю']]], ['залу', [['gen', 'залі'], ['dat', 'залі'], ['acc', 'залю', 'f']]], ['залові', [['dat', 'залі']]],
    ['залом', [['ins', 'залею']]], ['зали', [['pl', 'залі', 'p']]], ['зала', [['nom', 'заля', 'f']]], ['залою', [['ins', 'залею', 'f']]],
    ['залам', [['pl', 'залям', 'p']]], ['залами', [['pl', 'залями', 'p']]], ['залах', [['pl', 'залях', 'p']]],
    ['флот', [['nom', 'фльота'], ['acc', 'фльоту']]], ['флоту', [['gen', 'фльоти'], ['dat', 'фльоті']]], ['флотові', [['dat', 'фльоті']]],
    ['флотом', [['ins', 'фльотою']]], ['флоті', [['loc', 'фльоті']]], ['флоти', [['pl', 'фльоти', 'p']]], ['флотів', [['pl', 'фльот', 'p']]],
    ['флотам', [['pl', 'фльотам', 'p']]], ['флотами', [['pl', 'фльотами', 'p']]], ['флотах', [['pl', 'фльотах', 'p']]],
    // Рід той самий, але «віолончель» — і називний, і знахідний, а за РВН це різні форми.
    ['віолончель', [['nom', 'віольончеля', 'f'], ['acc', 'віольончелю', 'f']]]
  ]);
  // Основна форма іменника (для підказок) і форма РВН → стандартні: «залю» → «зал», «залу».
  const SHIFTED_BASES = [['клас', 'кляса'], ['зал', 'заля'], ['флот', 'фльота'], ['віолончель', 'віольончеля']];
  const SHIFTED_SOURCES = new Map();
  // Родовий множини м'якої групи («п'ять заль») сам Мовник не ставить, але це правильна форма.
  SHIFTED_SOURCES.set('заль', ['залів']);
  for (const [key, readings] of SHIFTED) for (const [, form] of readings) SHIFTED_SOURCES.set(form, [...(SHIFTED_SOURCES.get(form) || []), key]);
  // «Класу» — родовий («учні класу») або давальний («завдяки класу», «дала класу завдання»): давальний видно з дієслова.
  const DATIVE_VERB = /(?:ла|ло|ли|ти|(?<!с)ть|є|мо|те|[ауюя]ю|[аяиіїу]в|іг)$/u;
  // «Залом» — ще й окреме слово (залом криги), тож певним орудний відмінок є лише після прийменника.
  const INSTRUMENTAL_GOVERNORS = new Set('за над під перед поза понад між поміж з із зі'.split(' '));
  const CASE_NAMES = { nom: 'називний', acc: 'знахідний', gen: 'родовий', dat: 'давальний', ins: 'орудний', loc: 'місцевий', pl: 'множина', adj: 'прикметник' };
  const ACCUSATIVE_GOVERNORS = new Set('у в на за через про крізь під понад поза'.split(' '));
  const DATIVE_GOVERNORS = new Set('завдяки всупереч наперекір назустріч'.split(' '));
  const FEMININE = {
    nom: [['ій', 'я'], ['ий', 'а']], acc: [['ій', 'ю'], ['ий', 'у']], gen: [['ього', 'ьої'], ['ого', 'ої']],
    dat: [['ьому', 'ій'], ['ому', 'ій']], ins: [['їм', null], ['ім', 'ьою'], ['им', 'ою']], loc: [['ьому', 'ій'], ['ому', 'ій'], ['ім', 'ій']]
  };
  const PRONOUNS = new Map(Object.entries({
    цей: ['ця', 'цю'], той: ['та', 'ту'], мій: ['моя', 'мою'], твій: ['твоя', 'твою'], свій: ['своя', 'свою'], наш: ['наша', 'нашу'],
    ваш: ['ваша', 'вашу'], весь: ['вся', 'всю'], увесь: ['уся', 'усю'], один: ['одна', 'одну'], кожен: ['кожна', 'кожну']
  }));
  const OBLIQUE_PRONOUNS = new Map(Object.entries({
    цього: 'цієї', того: 'тієї', мого: 'моєї', твого: 'твоєї', свого: 'своєї', всього: 'всієї', усього: 'усієї', одного: 'однієї',
    цьому: 'цій', моєму: 'моїй', твоєму: 'твоїй', своєму: 'своїй', всьому: 'всій', усьому: 'усій', одному: 'одній',
    цим: 'цією', тим: 'тією', одним: 'однією', моїм: 'моєю', твоїм: 'твоєю', своїм: 'своєю'
  }));
  // Відносний займенник після іменника: «до залу, який ремонтують» → «до залі, яку ремонтують». «Який» — називний або знахідний.
  const RELATIVE = new Map(['як', 'котр'].flatMap(stem => [[stem + 'ий', [stem + 'а', stem + 'у']], [stem + 'ого', [stem + 'ої']], [stem + 'ому', [stem + 'ій']], [stem + 'им', [stem + 'ою']], [stem + 'ім', [stem + 'ій']]]));
  const RELATIVE_PREPOSITIONS = new Set('в у на з із зі до від для про за під над при без через між перед по біля навколо щодо'.split(' '));
  const NOT_MODIFIERS = new Set('тому чому кому ньому ним нім їм всім усім якому якім'.split(' '));
  const TRANSPARENT = new Set(['його', 'її', 'їх']);
  const COUNTED = new Map([['два', 'дві'], ['обидва', 'обидві'], ['півтора', 'півтори']]);
  // Злиті складні слова: «спортзал», «майстерклас». Перелік перших частин закритий, бо закінчення
  // -зала/-зали мають і дієслова (сказала, сказали), а -зал — «вокзал», «футзал». Скорочення з «флот»
  // («морфлот») путівник не подає, тож їх лише пропонуємо.
  // Присудок до підмета «зал/клас» у називному: «Зал був повний» → «Заля була повна».
  const COPULAS = new Set('був став виявився здавався залишався залишився лишався лишився'.split(' '));
  function feminineVerb(lower) {
    if (/(?:ав|яв|ив|ув|ів|їв)ся$/u.test(lower)) return lower.slice(0, -3) + 'лася';
    if (/шов$/u.test(lower)) return lower.slice(0, -2) + 'ла';
    // -ів/-їв без -ся пропускаємо: так закінчуються й іменники (учнів, Київ).
    if (/(?:ав|яв|ив|ув)$/u.test(lower) && lower.length > 2) return lower.slice(0, -1) + 'ла';
    return null;
  }
  const SHIFTED_COMPOUND = /^(аван|авдієнц|аудієнц|бізнес|відео|віп|кіно|стереокіно|конференц|кур|маш|прес|род|спорт|танц|економ|екстра|еліт|євро|майстер|мета|над|під|преміум|псевдо|спец|супер|пів)((?:клас|зал)\p{L}*)$/u;
  const FLEET_COMPOUND = /^(авіа|гідро|космо|мор|порто|річ|торг)(флот\p{L}*)$/u;
  const shiftedCompound = lower => lower.match(SHIFTED_COMPOUND) || lower.match(FLEET_COMPOUND);

  const GENITIVE = new Map([
    ['радості', 'радости'], ['вісті', 'вісти'], ['смерті', 'смерти'], ['чверті', 'чверти'],
    ['осені', 'осени'], ['солі', 'соли'], ['крові', 'крови'], ['любові', 'любови'], ['русі', 'руси'],
    ['імені', 'імени'], ['честі', 'чести'], ['совісті', 'совісти'],
    ['повісті', 'повісти'], ['користі', 'користи'], ['ненависті', 'ненависти'],
    ['шерсті', 'шерсти'], ['кісті', 'кісти'], ['кості', 'кости'], ['масті', 'масти'],
    ['пасті', 'пасти'], ['скатерті', 'скатерти']
  ]);
  // Путівник: іменники жіночого роду на -ть за другим приголосним — «з вісти», «без чверти», «участи», «области».
  // Перелік закритий: «тесть» — чоловічого роду, «четверті» — здебільшого порядковий числівник, а «люті», «ночі» лишаються.
  for (const stem of ('участ неучаст співучаст област підобласт мікрообласт радіообласт напаст пристраст страст кінопристраст телепристраст почест безчест ' +
    'доблест пошест нечист кист п\'яст снаст жерст напівшерст повст склоповст паперт водоверт коловерт круговерт крутоверт потерт дерт півсмерт зненавист самоненавист').split(' ')) GENITIVE.set(stem + 'і', stem + 'и');
  for (const [from, to] of shared.genitive) GENITIVE.set(from, to);
  const GENITIVE_GOVERNORS = new Set(('до без від для з із зі після серед проти уподовж упродовж впродовж протягом біля коло навколо довкола поблизу крім окрім замість заради задля внаслідок унаслідок посеред щодо стосовно немає нема бракує забракло достатньо досить мало багато потребує потребують потребуємо потребував потребувала потребувати вимагає вимагають вимагати досяг досягла досягти досягнути уникати уникає уникнути позбутися позбувся позбулася дотримуватися дотримується дотримуються стосується стосуються').split(' '));
  const GENITIVE_HEADS = new Set(('рівень рівня рівнем почуття брак браку вияв вияву символ символом стан стану день дня питання показник показника ознака ознаки джерело втрата втрати збереження захист захисту досягнення розвиток розвитку обмеження позбавлення наявність відсутність доказ докази прояв прояву').split(' '));
  for (const form of ['відсутності', 'відсутности', 'наявності', 'наявности', 'нестача', 'нестачі', 'нестачу', 'почуттям', 'почуттів', 'відчуття', 'відчуттям', 'вияви', 'виявів', 'станом']) GENITIVE_HEADS.add(form);
  const OBLIQUE_GOVERNORS = new Set(('в у на при по завдяки всупереч наперекір радіти радіє раділи радіємо сприяти сприяє сприяють сприяв сприяла сприяння запобігти запобігає запобігати запобігання завадити перешкоджати перешкодити допомогли допомагає допомагати допомогти присвятили присвятити присвячений присвячена вірити віримо служити завдячувати').split(' '));
  const MODIFIERS = new Set(('її його їх дуже надто такої такої-то моєї твоєї своєї нашої вашої цієї тієї жодної будь-якої всієї усякої').split(' '));
  // Означення жіночого роду на -ої, -єї доводить родовий («Одеської области», «цієї участи»). Не означення: «свої можливості»,
  // «герої області» — множина, а «якої» може належати до попереднього речення («держава, до складу якої області увійшли»).
  const FEMININE_GENITIVE = /(?:ої|єї)$/u;
  const NOT_FEMININE = /^(?:мої|твої|свої|двої|якої|котрої|(?:анти|кіно|супер)?герої|(?:дво|за|на|по|роз|ви|пере|при|від|го|ков|плей)?бої|(?:с|при)?покої|[нз]апої|(?:роз)?крої|рої|гної|устої|застої|(?:при|на|у)строї|сувої|ізгої|конвої)$/u;
  // Прийменники з двох слів, після яких завжди родовий.
  const PHRASE_GOVERNORS = new Set(['під час', 'у разі', 'в разі', 'на підставі', 'за допомогою', 'за умови', 'у рамках', 'в рамках', 'у межах', 'в межах', 'з метою', 'за рахунок', 'на користь', 'на честь', 'на знак']);
  // Керівні іменники, певні лише для окремих слів: «умови участи», «мешканці области», «очільник области».
  const HEADS_FOR = [
    [/участі$/u, new Set('умови умов правила правил право права досвід досвіду факт факту форма форми формат строк термін вартість заявка заявки заявку підтвердження сертифікат можливість'.split(' '))],
    [/області$/u, new Set(('територія території територію територією мешканці мешканців мешканцям мешканцями жителі жителів жителям межі меж межах центр центру центрі громади громад ' +
      'голова голови очільник очільника очільниця очільниці чверть третина третини третину половина половини половину більшість частина частину решта решту').split(' '))]
  ];
  // Іменники, що часто вживаються в множині: «Наступного дня області підписали», «свої можливості», «про особливості».
  const PLURAL_PRONE = /(?:област|пристраст|страст|снаст|напаст|кист|почест|повіст|віст|чверт|можливост|здібност|потужност|особистост|відомост|цінност|якост|властивост|особливост|новост|місцевост|спеціальност|спеціяльност|неприємност|приємност|суперечност|закономірност|слабкост|радост|вартост|швидкост|ємност|спільност|національност|народност|індивідуальност|послідовност|(?<!не)залежност|складност|труднощ|потребност|реальност|діяльност|чисельност|кількост|відмінност|схожост|випадковост|несправност|неточност|можност|посадовост|солодкост|цікавост|мудрост|дрібност|делікатност|тонкост)і$/u;
  const PLURAL_VERB = /(?<!\p{L})\p{L}+(?:ли|лися|лись|уть|ють|уться|ються|ать|ять|аться|яться)(?!\p{L})/u;
  const PLURAL_GOVERNORS = new Set('потребують вимагають дотримуються стосуються мають'.split(' '));
  // Після них форма на -і — знахідний множини, а після числівника й означення на -і — називний: «про можливості», «три області», «ці області».
  const PLURAL_BEFORE = /^(?:про|через|крізь|попри|понад|під|за|дві|три|чотири|обидві|ці|ті|усі|всі|які|деякі|самі|інші|мої|твої|свої|наші|ваші|їхні|\p{L}+(?:[сцз]ьк|[бвгґдзклмнпрстфхцчшщ]н|ов|ев|лив|ш|ч)і)$/u;
  const VERBAL = /(?:ти|тися|ть|ться|ли|лися|ла|лася|ло|лося|ав|яв|ив|ув|мо|мося|те|еш|єш|иш|ує|ює|ає|яє|іє)$/u;
  const LACKING = /^\s+(?:не|немає|нема|бракує|бракувало|забракло|вистачає|вистачило|вистачало|досить|мало|багато)(?!\p{L})/u;
  // -ості тут не від -ість: множина прикметників та іменників (прості люди, гості, довгохвості).
  const NOT_ABSTRACT = /^(?:\p{L}*(?:прості|хвості)|(?:кіно)?гості|шості|дев'яності|холості|корості|безості|(?:без|грубо|сухо|худо)кості)$/u;
  // «Крім того, …» — вставний вислів, а не початок переліку в родовому.
  const NOT_LISTED = new Set('того цього чого кого нього неї них нас вас мене тебе себе'.split(' '));
  const LIST_CONTINUES = /^\s*(?:[,.;:!?…)»]|$|(?:і|й|та|чи|або)\s)/u;
  const VOWEL = /[аеєиіїоуюя]$/u;
  const FIRST_VOWEL = /^[аеєиіїоуюя]/u;

  function caseLike(original, replacement) {
    if (original.includes('’')) replacement = replacement.replace(/['ʼ]/g, '’');
    else if (original.includes('ʼ')) replacement = replacement.replace(/['’]/g, 'ʼ');
    if (original.length > 1 && original === original.toLocaleUpperCase('uk')) return replacement.toLocaleUpperCase('uk');
    const upper = char => char === char.toLocaleUpperCase('uk') && char !== char.toLocaleLowerCase('uk');
    // Змішаний регістр (ЄвроПравда) переносимо посимвольно, якщо довжина не змінилася.
    if (original.length === replacement.length && [...original.slice(1)].some(upper)) return [...replacement].map((char, i) => upper(original[i]) ? char.toLocaleUpperCase('uk') : char).join('');
    if (original[0] === original[0].toLocaleUpperCase('uk')) return replacement[0].toLocaleUpperCase('uk') + replacement.slice(1);
    return replacement;
  }
  function protectedRanges(text) {
    const pattern = /```[\s\S]*?(?:```|$)|`[^`\n]*`|\(!?\[[^\]\n]*\]\((?:\\.|[^\\)\n])*\)\)|!?\[[^\]\n]*\]\((?:\\.|[^\\)\n])*\)|(?:https?:\/\/|www\.)[^\s<>]+|[\p{L}\d._%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}|<[^>\n]+>|\b[A-Za-z]:[\\/][^\s]+/gu;
    return [...text.matchAll(pattern)].map(match => {
      let end = match.index + match[0].length;
      if (/^(?:https?:\/\/|www\.)/u.test(match[0])) {
        // A bare URL may sit inside prose parentheses. Keep balanced parentheses
        // in the address, but leave an unmatched closing one for punctuation.
        let depth = 0;
        for (let i = 0; i < match[0].length; i++) {
          if (match[0][i] === '(') depth++;
          else if (match[0][i] === ')') {
            if (depth === 0) { end = match.index + i; break; }
            depth--;
          }
        }
        while (end > match.index && /[.,;!?]/u.test(text[end - 1])) end--;
      }
      return { start: match.index, end };
    });
  }
  function tokenize(text) {
    const ranges = protectedRanges(text);
    return [...text.matchAll(WORDS)].map(match => ({ value: match[0], lower: match[0].toLocaleLowerCase('uk').replace(/[’ʼ]/g, "'"), start: match.index, end: match.index + match[0].length, protected: ranges.some(r => match.index < r.end && match.index + match[0].length > r.start) }));
  }
  function genitiveForm(lower, overrides = []) {
    const override = overrides.find(item => item.from.toLocaleLowerCase('uk') === lower);
    return GENITIVE.get(lower) || override?.to || (/^[а-яіїєґ']+ості$/u.test(lower) && !NOT_ABSTRACT.test(lower) ? lower.slice(0, -1) + 'и' : null);
  }
  function genitiveContext(words, index, text, depth = 0) {
    const lower = words[index].lower, rest = text.slice(words[index].end);
    const pluralProne = PLURAL_PRONE.test(lower);
    // «Розвитку можливості завадили»: за множиною дієслова слово може бути підметом, тож керівний іменник нічого не доводить.
    const maybeSubject = pluralProne && PLURAL_VERB.test(rest.split(/[,.!?…;:\n]/u)[0]);
    const ambiguous = { kind: 'ambiguous', reason: 'Ця форма може бути родовим, давальним, місцевим відмінком або множиною. Якщо тут «кого? чого?», потрібне -и.' };
    const plural = { kind: 'other', reason: 'Тут імовірніша множина.' };
    if (/\d[ \t]*$/u.test(text.slice(0, words[index].start))) return plural;
    let j = index - 1;
    for (; j >= Math.max(0, index - 7); j--) {
      const prev = words[j], gap = text.slice(prev.end, words[j + 1].start), before = words[j - 1]?.lower;
      if (prev.protected || /[.!?;:\n—–]/u.test(gap)) break;
      if (PHRASE_GOVERNORS.has(before + ' ' + prev.lower) && !/,/u.test(gap)) return { kind: 'genitive', reason: `Родовий відмінок після «${before} ${prev.value}».` };
      if (prev.lower === 'за' && ['відсутності', 'наявності', 'можливості', 'необхідності', 'участі'].includes(lower)) return { kind: 'genitive', reason: 'Родовий у сполуці «за наявности / відсутности / можливости / участи».' };
      if (FEMININE_GENITIVE.test(prev.lower) && !NOT_FEMININE.test(prev.lower) && !(j === index - 1 && /,/u.test(gap))) return { kind: 'genitive', reason: 'Узгоджене означення на -ої / -єї вказує на родовий відмінок.' };
      if (OBLIQUE_GOVERNORS.has(prev.lower)) return { kind: 'other', reason: `«${prev.value}» вказує на давальний або місцевий відмінок.` };
      if (GENITIVE_GOVERNORS.has(prev.lower)) return pluralProne && PLURAL_GOVERNORS.has(prev.lower) ? ambiguous : { kind: 'genitive', reason: `Родовий відмінок після «${prev.value}».` };
      if (GENITIVE_HEADS.has(prev.lower) || HEADS_FOR.some(([noun, heads]) => noun.test(lower) && heads.has(prev.lower)))
        return maybeSubject || /,/u.test(gap) ? ambiguous : { kind: 'genitive', reason: `Залежне слово після «${prev.value}» відповідає на питання «чого?».` };
      if (['було', 'буде', 'вистачає', 'вистачило', 'має', 'мають', 'мав', 'мала'].includes(prev.lower) && before === 'не') return pluralProne && prev.lower === 'мають' ? ambiguous : { kind: 'genitive', reason: `Родовий відмінок при запереченні «не ${prev.value}».` };
      if (MODIFIERS.has(prev.lower)) continue;
      if (/ій$/u.test(prev.lower)) return { kind: 'other', reason: 'Означення на -ій підказує давальний або місцевий відмінок.' };
      if (/(?:ого|ього)$/u.test(prev.lower) && lower === 'імені') return { kind: 'genitive', reason: 'Узгоджене означення на -ого вказує на родовий відмінок.' };
      if (depth < 3 && (['і', 'й', 'та', 'ні'].includes(prev.lower) || /,/u.test(gap))) {
        const n = ['і', 'й', 'та', 'ні'].includes(prev.lower) ? j - 1 : j;
        // Після коми може починатися нова частина речення: «Для людей, можливості яких обмежені…».
        const listed = n >= 0 && !NOT_LISTED.has(words[n].lower) && !maybeSubject
          && (!/,/u.test(text.slice(words[n].end, words[j + 1].start)) || LIST_CONTINUES.test(rest));
        if (listed) {
          const inherited = genitiveContext(words, n, text, depth + 1);
          if (inherited.kind === 'genitive') return { kind: 'genitive', reason: 'Родовий відмінок в однорідному переліку зі спільним керуванням.' };
          if (inherited.kind === 'other') return inherited;
        }
      }
      if (prev.lower === 'ні') continue;
      if (PLURAL_BEFORE.test(prev.lower) || (pluralProne && VERBAL.test(prev.lower) && before !== 'не')) return plural;
      return ambiguous;
    }
    // На початку речення форма на -і — здебільшого підмет: «Можливості зросли», «Області отримали кошти».
    return depth === 0 && j === index - 1 && !LACKING.test(rest) ? plural : ambiguous;
  }
  // out — виправлені слова: ліворуч остаточні («у школу й у кімнату», а не «й в кімнату»), праворуч — ще без
  // милозвучности («мама й Европа»). Инакше повторна перевірка тексту давала б нові зміни.
  function euphony(word, words, index, text, out) {
    const lower = word.lower;
    if (!['у', 'в', 'і', 'й', 'з'].includes(lower)) return null;
    const written = i => words[i] && { ...words[i], lower: out[i].toLocaleLowerCase('uk').replace(/[’ʼ]/g, "'") };
    const next = written(index + 1);
    const plain = (left, right) => !right.protected && /^[а-яіїєґ]/u.test(right.lower) && !/[^\s«»„“”"']/u.test(text.slice(left.end, right.start));
    if (!next || !plain(word, next)) return null;
    const prev = words[index - 1];
    const before = prev && !/[,.!?;:\n—–]/u.test(text.slice(prev.end, word.start)) ? out[index - 1].toLocaleLowerCase('uk') : '';
    if (lower === 'з') {
      if (/^(?:[сзшжщ][бвгґджзклмнпрстфхцчшщ]|мною|льв)/u.test(next.lower)) return 'зі';
      // Між приголосними перед свистячим чи шиплячим — «із»: «пішов із сестрою», «брат із Чернігова».
      return before && !VOWEL.test(before) && !['й', 'і'].includes(before) && /^[зсцчшщж][аеєиіїоуюя]/u.test(next.lower) ? 'із' : null;
    }
    if (lower === 'у' || lower === 'в') {
      if (/^(?:в|ф|св|хв|тв|льв)/u.test(next.lower)) return 'у';
      if (FIRST_VOWEL.test(next.lower)) return 'в';
      return before && VOWEL.test(before) ? 'в' : 'у';
    }
    // Повторювані сполучники та частки («і мама, і тато») зберігаємо, але лише в межах речення.
    const sameSentence = other => !/[.!?…\n]/u.test(text.slice(Math.min(other.end, word.end), Math.max(other.start, word.start)));
    if ([...words.slice(Math.max(0, index - 5), index), ...words.slice(index + 1, index + 5)].some(w => ['і', 'й'].includes(w.lower) && sameSentence(w))) return null;
    if (/^[йяюєї]/u.test(next.lower)) return 'і';
    // Перед «в» + голосний прийменник лишається «в», тож сполучник — «і»: «мама і в Одесі».
    const after = written(index + 2);
    if (['в', 'у'].includes(next.lower) && after && plain(next, after) && FIRST_VOWEL.test(after.lower)) return 'і';
    return before && VOWEL.test(before) ? 'й' : 'і';
  }
  function socialPlatformContext(words, index, text) {
    const word = words[index];
    if (['телеграм', 'telegram'].includes(word.lower) && words[index - 1]?.lower !== 'багато') return true;
    const nearby = words.slice(Math.max(0, index - 5), index + 6)
      .filter(item => !/[.!?;\n]/u.test(text.slice(Math.min(item.end, word.end), Math.max(item.start, word.start))));
    return nearby.some(item => /^(?:соцмереж|месенджер|канал|чат|бот|допис|сториз|підпис|директ|інстаґрам|інстаграм)/u.test(item.lower))
      || (word.value[0] === word.value[0].toLocaleUpperCase('uk') && word.value[0] !== word.value[0].toLocaleLowerCase('uk'));
  }
  function rootStatus(rule, lower) {
    if (rule.start ? !lower.startsWith(rule.from) : !lower.includes(rule.from)) return null;
    return rule.skip?.test(lower) ? 'skip' : rule.review?.test(lower) ? 'review' : 'auto';
  }
  // Форма РВН для слова без точного запису: «медіа»-складні слова й корені з ROOTS.
  function rootForm(lower, enabled = {}) {
    let form = (enabled.loans !== false && derivedLoan(lower)) || lower, review = false, other = null, note = '';
    const labels = form === lower ? [] : ['Іа → ія в медійних складних словах'];
    for (const rule of ROOTS) {
      const status = enabled[rule.group] !== false && form.includes(rule.from) && rootStatus(rule, lower);
      if (!status || status === 'skip') continue;
      if (rule.other) other = form.replaceAll(rule.from, rule.other);
      form = rule.start ? rule.to + form.slice(rule.from.length) : form.replaceAll(rule.from, rule.to);
      if (rule.then) form = form.replace(...rule.then);
      review ||= status === 'review';
      note ||= rule.note || '';
      labels.push(`${rule.label}: ${rule.from} → ${rule.to}`);
    }
    return form === lower ? null : { to: form, options: other ? [form, other] : [form], review, note, label: labels.join('; ') };
  }
  // Путівник: IA — ІЯ, IU — ІЮ («варіянт», «геніяльний»). Самі не виправляємо, але таке написання знаємо.
  const softened = lower => lower.replace(/^медіа/u, 'медія').replace(/іа(?=[бвгґджзклмнпрстфхцчшщ])/gu, 'ія').replace(/іу(?=[бвгґджзклмнпрстфхцчшщ])/gu, 'ію');
  const hardened = lower => lower.replace(/ія(?=[бвгґджзклмнпрстфхцчшщ])/gu, 'іа').replace(/ію(?=[бвгґджзклмнпрстфхцчшщ])/gu, 'іу');
  // Стандартне написання, з якого правила РВН утворюють це слово (для перевірки словником). Літери кореня РВН
  // можуть траплятися в слові й самі собою, тож беремо всі поєднання замін і лишаємо ті, що ведуть назад до слова.
  function standardForms(lower) {
    const forms = new Set([lower]);
    const widen = variants => { for (const form of [...forms]) for (const other of variants(form)) forms.add(other); };
    if (lower.startsWith('медія')) widen(form => ['медіа' + form.slice('медія'.length)]);
    for (const rule of ROOTS) {
      if (rule.start ? lower.startsWith(rule.to) : lower.includes(rule.to))
        widen(form => rule.back ? rule.back(form) : [rule.start ? rule.from + form.slice(rule.to.length) : form.replaceAll(rule.to, rule.from)]);
      if (rule.other && lower.includes(rule.other)) widen(form => [form.replaceAll(rule.other, rule.from)]);
    }
    widen(form => [hardened(form)]);
    forms.delete(lower);
    return [...forms].filter(form => (rootForm(form)?.options || [form]).some(option => softened(option) === softened(lower)));
  }
  // Стандартні форми слова з «кляса» чи «заля»: «кінозалею» → «кінозалом», «конференц-заля» → «конференц-зал».
  function shiftedSources(lower) {
    const match = lower.match(/^(.*?)((?:кляс|зал|фльот|віольончел)\p{L}*)$/u);
    return match ? (SHIFTED_SOURCES.get(match[2]) || []).map(key => match[1] + key) : [];
  }
  // Рід іменників, які РВН переводить у жіночий: «кляса», «кінозаля», «фльота» — f; для «клас», «зал», «флот» рід не визначаємо,
  // бо їх замінює shiftedNoun. Для решти слів — undefined.
  function shiftedGender(lower) {
    const base = SHIFTED_BASES.find(([from, to]) => lower.endsWith(from) || lower.endsWith(to));
    if (!base) return undefined;
    const prefix = lower.slice(0, -(lower.endsWith(base[1]) ? base[1] : base[0]).length);
    if (prefix && !shiftedCompound(prefix + base[0])) return undefined;
    return lower.endsWith(base[1]) ? 'f' : null;
  }
  function feminine(lower, grammaticalCase) {
    if (PRONOUNS.has(lower)) return { nom: PRONOUNS.get(lower)[0], acc: PRONOUNS.get(lower)[1] }[grammaticalCase] || null;
    if (OBLIQUE_PRONOUNS.has(lower)) return OBLIQUE_PRONOUNS.get(lower);
    const ending = (FEMININE[grammaticalCase] || []).find(([from]) => lower.endsWith(from));
    return ending && ending[1] ? lower.slice(0, -ending[0].length) + ending[1] : null;
  }
  const masculineModifier = lower => PRONOUNS.has(lower) || OBLIQUE_PRONOUNS.has(lower)
    || (lower.length > 3 && !NOT_MODIFIERS.has(lower) && /(?:ий|ій|ого|ього|ому|ьому|им|ім)$/u.test(lower));
  function shiftedParts(lower) {
    if (SHIFTED.has(lower)) return { prefix: '', key: lower };
    const match = shiftedCompound(lower);
    return match && SHIFTED.has(match[2]) ? { prefix: match[1], key: match[2] } : null;
  }
  // Дієслово перед іменником у множині, інфінітиві чи 1–2 особі вимагає додатка (знахідний): «провели майстер-клас».
  // Після іменника — множина чи безособова форма: «Зал прикрасили», «Зал прикрашено».
  const OBJECT_VERB = /^(?!(?:були|стали)$)\p{L}{2,}(?:ли|ти|мо|те|ють|ять)$/u, OBJECT_VERB_AFTER = /\p{L}{2,}(?:ли|но|то|ють|ять)$/u;
  function shiftedNoun(words, index, text, out, { prefix, key }) {
    const word = words[index];
    const gapAfter = k => text.slice(words[k].end, words[k + 1].start);
    const spaced = k => words[k + 1] && !words[k + 1].protected && /^[ \t]+$/u.test(gapAfter(k));
    // Узгоджені слова підрядного речення одразу після іменника — варіянти замін { номер слова: форма } — або null.
    const relativeClause = () => {
      if (!words[index + 1] || words[index + 1].protected || !/^,[ \t]+$/u.test(gapAfter(index))) return null;
      const pronoun = RELATIVE_PREPOSITIONS.has(words[index + 1].lower) && spaced(index + 1) ? index + 2 : index + 1;
      const forms = RELATIVE.get(words[pronoun].lower), subject = pronoun === index + 1 && (words[pronoun].lower === 'що' || forms?.length === 2);
      const verb = subject && spaced(pronoun) ? words[pronoun + 1].lower === 'не' && spaced(pronoun + 1) ? pronoun + 2 : pronoun + 1 : null;
      const verbForm = verb && feminineVerb(words[verb].lower);
      if (verbForm) return [{ ...(forms && { [pronoun]: forms[0] }), [verb]: verbForm }];
      return forms ? forms.map(form => ({ [pronoun]: form })) : null;
    };
    // «майстер-клас»: перша частина через дефіс не є означенням, шукаємо далі ліворуч.
    const head = index > 0 && gapAfter(index - 1) === '-' ? index - 1 : index;
    const modifiers = [];
    let governor = null, governorIndex = -1, sentenceStart = false, j = head - 1;
    for (; j >= 0 && head - j <= 5; j--) {
      const gap = gapAfter(j);
      if (words[j].protected || !/^[\s\d]*$/u.test(gap)) { sentenceStart = /[.!?…\n]/u.test(gap); break; }
      const lower = words[j].lower;
      if (TRANSPARENT.has(lower)) continue;
      if (!masculineModifier(lower)) { governor = lower; governorIndex = j; break; }
      modifiers.unshift(j);
    }
    if (j < 0) sentenceStart = true;
    let readings = SHIFTED.get(key).map(([grammaticalCase, form, gender]) => [grammaticalCase, prefix + form, gender]);
    if (modifiers.length) readings = readings.filter(([, , gender = 'm']) => gender === 'm');
    // Числівник може стояти перед прикметниками множини: «два нові класи», «півтора залу».
    let counted = head - 1;
    while (counted >= 0 && spaced(counted) && /\p{L}{2,}(?:і|ї|их|іх)$/u.test(words[counted].lower) && !COUNTED.has(words[counted].lower)) counted--;
    counted = counted >= 0 && counted < head && COUNTED.has(words[counted].lower) && spaced(counted) ? counted : null;
    // Присудок після іменника: дієслово минулого часу (можна з «не» та прислівником на -о) і прикметники після зв'язки.
    const predicate = [];
    let k = index;
    if (spaced(k) && words[k + 1].lower === 'не' && spaced(k + 1)) k++;
    if (spaced(k) && /^\p{L}{3,}о$/u.test(words[k + 1].lower) && spaced(k + 1) && feminineVerb(words[k + 2].lower)) k++;
    const verb = spaced(k) && feminineVerb(words[k + 1].lower);
    const objectAfter = !verb && spaced(k) && OBJECT_VERB_AFTER.test(words[k + 1].lower);
    if (verb) predicate.push(++k);
    if (!verb || COPULAS.has(words[k].lower)) {
      while (spaced(k) && /\p{L}{2,}(?:ий|ій)$/u.test(words[k + 1].lower) && !PRONOUNS.has(words[k + 1].lower)) {
        predicate.push(++k);
        if (spaced(k) && ['і', 'й', 'та'].includes(words[k + 1].lower) && spaced(k + 1) && /\p{L}{2,}(?:ий|ій)$/u.test(words[k + 2]?.lower || '')) k++;
      }
    }
    // Присудок перед підметом: «Відбувся майстер-клас» → «Відбулася майстер-кляса».
    const verbBefore = counted === null && governorIndex > -1 && feminineVerb(governor) ? governorIndex : null;
    let governed = counted !== null ? (words[counted].lower === 'півтора' ? 'gen' : 'pl')
      : ACCUSATIVE_GOVERNORS.has(governor) ? 'acc' : DATIVE_GOVERNORS.has(governor) ? 'dat'
        : GENITIVE_GOVERNORS.has(governor) || genitiveContext(words, index, text).kind === 'genitive' ? 'gen'
          : verbBefore !== null || verb ? 'nom' : (governor && OBJECT_VERB.test(governor)) || objectAfter ? 'acc'
            // На початку речення без дієслова на -ли/-но/-то («Зал прикрасили») іменник — підмет.
            : sentenceStart && !modifiers.length && !/\p{L}(?:ли|но|то)(?!\p{L})/u.test(text.slice(word.end).split(/[.!?…\n]/u)[0]) ? 'nom' : null;
    const possible = grammaticalCase => readings.some(([own]) => own === grammaticalCase);
    if (!possible(governed) && possible('gen') && !possible('acc') && !modifiers.length && governor && !DATIVE_VERB.test(governor)) governed = 'gen';
    if (possible(governed)) readings = readings.filter(([grammaticalCase]) => grammaticalCase === governed);
    // Означення відкидає невластиві відмінки: «нашому класу» — лише давальний.
    const fitting = readings.filter(([grammaticalCase]) => modifiers.every(k => feminine(words[k].lower, grammaticalCase)));
    if (fitting.length) readings = fitting;
    const masculine = readings.some(([, , gender = 'm']) => gender === 'm');
    const nominative = masculine && readings.length === 1 && readings[0][0] === 'nom';
    const agree = counted !== null ? [counted] : masculine ? modifiers : [];
    if (nominative && verbBefore !== null) agree.unshift(verbBefore);
    const agreeAfter = nominative ? predicate : [];
    // Чоловічий рід у називному змінює й присудок, тож автоматично не замінюємо навіть однозначну форму.
    const clause = masculine && relativeClause();
    const homonym = word.lower === 'залом' && head === index && !INSTRUMENTAL_GOVERNORS.has(governor);
    // «Морфлот» — скорочення, а «віолончель» без прийменника може бути й називним, і знахідним.
    const unsure = homonym || (prefix && key.startsWith('флот')) || (key === 'віолончель' && !ACCUSATIVE_GOVERNORS.has(governor));
    if (new Set(readings.map(([, form]) => form)).size === 1 && !agree.length && !nominative && !unsure && !clause) return { to: readings[0][1] };
    const base = SHIFTED_BASES.find(([from]) => key.startsWith(from));
    const first = agree.length ? agree[0] : index, last = clause ? Math.max(...Object.keys(clause[0]).map(Number)) : agreeAfter.length ? agreeAfter.at(-1) : index;
    const phrase = ([grammaticalCase, form], related = {}) => {
      let result = '';
      for (let k = first; k <= last; k++) {
        const value = out[k], lower = value.toLocaleLowerCase('uk');
        const changed = k === index ? form : related[k] ? related[k] : k === verbBefore ? feminineVerb(lower)
          : agree.includes(k) ? COUNTED.get(lower) || feminine(lower, grammaticalCase)
            : agreeAfter.includes(k) ? feminineVerb(lower) || feminine(lower, 'nom') : lower;
        if (!changed) return null;
        result += caseLike(k === index ? word.value : value, changed) + (k < last ? gapAfter(k) : '');
      }
      return result;
    };
    const message = (key === 'віолончель' ? 'За РВН це слово першої відміни: «віольончеля», «віольончелю». ' : `За РВН «${base[0]}» — жіночого роду («${base[1]}»). `)
      + (homonym ? 'Але «залом» — ще й окреме слово (залом криги). ' : '')
      + (agree.length || agreeAfter.length || clause ? 'Разом з іменником змінюємо й узгоджені слова. '
        : nominative ? 'Якщо в реченні є присудок чоловічого роду («був», «готовий»), узгодьте й його. ' : '')
      + (readings.length > 1 ? 'Оберіть форму за відмінком: ' + readings.map(([grammaticalCase, form]) => `«${form}» — ${CASE_NAMES[grammaticalCase]}`).join(', ') + '.' : '');
    return { review: { message: message.trim(),
      // Варіянти будуємо після проходу тексту: слова праворуч ще можуть змінитися (милозвучність).
      build: () => {
        const whole = readings.flatMap(reading => (clause || [{}]).map(related => phrase(reading, related)));
        if (whole.every(Boolean)) return { first, last, replacements: [...new Set(whole)] };
        return { first: index, last: index, replacements: [...new Set(readings.map(([, form]) => caseLike(word.value, form)))] };
      } } };
  }
  function edit(text, options = {}) {
    const enabled = { initial: true, loans: true, ending: true, euphony: true, ...options };
    // known перевіряє стандартне слово за словником: власні назви та друкарські помилки не змінюємо.
    const known = options.known ? word => options.known(word) || (/ости$/u.test(word) && options.known(word.slice(0, -1) + 'і')) : () => true;
    // properName(слово, чи воно на початку речення) — власна назва, що збігається зі звичайним словом (село Гвардійське).
    const properName = options.properName || (() => false);
    const words = tokenize(text);
    const changes = [], reviews = [], pending = [], out = [], labels = [], hints = [], starts = [];
    // Спершу корені й відмінки, а тоді милозвучність: вона залежить від уже виправлених сусідніх слів.
    words.forEach((word, index) => {
      let replacement = word.value, label = '';
      out[index] = word.value;
      if (word.protected) return;
      const sentenceStart = index === 0 || /[.!?…\n]/u.test(text.slice(words[index - 1].end, word.start));
      const rule = entries.get(word.lower);
      const isTelegram = word.lower.startsWith('телеграм') || word.lower === 'telegram';
      const isTgChannel = word.lower === 'тг' && text.slice(word.end, words[index + 1]?.start) === '-' && words[index + 1]?.lower.startsWith('канал');
      if (rule) {
        if (enabled[rule.group] && rule.review) hints[index] = { to: [rule.to], message: rule.review };
        else if (enabled[rule.group] && (!isTelegram || socialPlatformContext(words, index, text)) && (word.lower !== 'тг' || isTgChannel)) {
          replacement = caseLike(word.value, rule.to); label = rule.label;
        }
      } else if (shiftedParts(word.lower)) {
        const shifted = enabled.loans && shiftedNoun(words, index, text, out, shiftedParts(word.lower));
        if (shifted?.to && properName(word.value, sentenceStart)) hints[index] = { to: [shifted.to], message: `Можлива власна назва, а назв не виправляємо. Якщо це звичайне слово, за РВН воно пишеться «${shifted.to}».` };
        else if (shifted?.to) { replacement = caseLike(word.value, shifted.to); label = 'Запозичення: жіночий рід за РВН'; }
        else if (shifted?.review) pending.push(shifted.review);
      } else {
        const derived = rootForm(word.lower, enabled);
        // Слово, яке словник знає лише з великої літери, — власна назва: тільки підказка.
        const common = derived && known(word.lower), name = derived && !common && known(word.value.replace(/[’ʼ]/g, "'"));
        if (common || name) {
          if (common && !derived.review && !properName(word.value, sentenceStart)) { replacement = caseLike(word.value, derived.to); label = derived.label; }
          else hints[index] = { to: derived.options, message: derived.note || `Можливе похідне від кореня РВН (${derived.label.replace(/^[^:]+: /u, '')}). Путівник не визначає цього слова однозначно, тож вирішіть самі.` };
        }
      }
      const overrides = enabled.genitiveOverrides || [];
      // «Для Кості» — ім'я Костя, а не кість.
      const genitive = enabled.ending && word.value !== 'Кості' && genitiveForm(replacement.toLocaleLowerCase('uk').replace(/[’ʼ]/g, "'"), overrides);
      if (genitive) {
        const context = genitiveContext(words, index, text);
        if (context.kind === 'genitive') { replacement = caseLike(word.value, genitive); label = label ? label + '; ' + context.reason : context.reason; }
      }
      out[index] = replacement; labels[index] = label;
    });
    let output = '', cursor = 0;
    words.forEach((word, index) => {
      output += text.slice(cursor, word.start);
      const start = starts[index] = output.length;
      const candidate = enabled.euphony && !word.protected && out[index] === word.value && euphony(word, words, index, text, out);
      if (candidate) { out[index] = caseLike(word.value, candidate); labels[index] = 'Милозвучність'; }
      if (out[index] !== word.value) changes.push({ from: word.value, to: out[index], rule: labels[index], start, end: start + out[index].length });
      if (hints[index]) reviews.push({ start, end: start + out[index].length, from: out[index], replacements: hints[index].to.map(form => caseLike(word.value, form)), message: hints[index].message });
      output += out[index]; cursor = word.end;
    });
    for (const review of pending) {
      const { first, last, replacements } = review.build();
      const start = starts[first], end = starts[last] + out[last].length;
      reviews.push({ start, end, from: output.slice(start, end), replacements, message: review.message });
    }
    reviews.sort((a, b) => a.start - b.start);
    return { text: output + text.slice(cursor), changes, reviews };
  }

  const accepted = new Set([...entries.values()].map(entry => entry.to.toLocaleLowerCase('uk')));
  for (const form of SHIFTED_SOURCES.keys()) accepted.add(form);
  for (const word of shared.words) accepted.add(word.toLocaleLowerCase('uk'));
  const abbreviations = new Set(shared.abbreviations.map(word => word.toLocaleLowerCase('uk')));
  const api = { edit, tokenize, protectedRanges, genitiveForm, genitiveContext, caseLike, rootForm, standardForms, shiftedSources, shiftedGender,
    roots: () => ROOTS.map(rule => ({ ...rule, status: lower => rootStatus(rule, lower) })),
    accepted: word => {
      const lower = word.toLocaleLowerCase('uk');
      const compound = lower.match(/^(\p{L}+?)((?:кляс|зал|фльот)\p{L}*)$/u);
      return accepted.has(lower) || (lower.startsWith('медія') && MEDIA_COMPOUND.test(lower.slice('медія'.length)))
        || Boolean(compound && shiftedCompound(compound[1] + (compound[2].startsWith('фльот') ? 'флот' : 'клас')) && accepted.has(compound[2]));
    },
    acceptedAbbreviation: word => abbreviations.has(word.toLocaleLowerCase('uk')),
    rvnWords: () => [...accepted],
    isRvnGenitive: (word, overrides = []) => [...GENITIVE.values()].includes(word) || overrides.some(item => item.to.toLocaleLowerCase('uk') === word) || /ости$/u.test(word)
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RVNEditor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
