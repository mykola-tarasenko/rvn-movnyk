/* nspell без попереднього розгортання словоформ. nspell під час завантаження утворює всі 3,4 млн форм
   (~10 с); тут словник лише читається, а форму розпізнаємо під час перевірки: відкидаємо суфікс із .aff
   і шукаємо основу з відповідним прапорцем. Результати correct() ті самі, що в nspell; suggest() дає ті самі
   слова на відстані однієї помилки, а далі шукає швидше й не довше за відведений час. */
'use strict';
const nspell = require('nspell');

const NO_RULES = [];
// Прапорець .aff — це зразок відмінювання, тож він уже каже частину мови й рід основи: X — дієслово, j — прикметник,
// % — жіночий рід. Прапорці прізвищ і займенників (C, H, R, q) про це нічого не кажуть, тому їх тут немає.
const KINDS = new Map(Object.entries({ verb: "XYytOLNJZl']=M^>7)", adjective: 'j+Ee_', m: '1034`"(:$2@zI*KuwxsgdB86', f: '%;<hkW9AmD-!F?Pi', n: 'QSTrb[V.&fUva\\', plural: 'pnoc{' })
  .flatMap(([kind, list]) => [...list].map(flag => [flag, kind])));

function createSpell(aff, dic) {
  const spell = nspell(aff);
  const flags = spell.flags;
  // Різних наборів прапорців — 488 на 322 682 слова: той самий набір — той самий масив.
  const sets = new Map();
  const parseCodes = value => flags.FLAG === 'long' ? value.match(/..?/gu) : value.split(flags.FLAG === 'num' ? ',' : '');
  const codesOf = value => { if (!value) return NO_RULES; if (!sets.has(value)) sets.set(value, parseCodes(value)); return sets.get(value); };
  if (spell.compoundRules.length) throw new Error('Складені слова (COMPOUNDRULE) не підтримано.');

  // Закінчення → відкинута частина → прапорець → записи .aff: «ами» → { «а» → { % → […] } }. Основу шукаємо раз на кожну
  // відкинуту частину, а не на кожен запис. Коли умова запису не гарантує, що ця частина справді є, пробуємо й без неї — як у nspell.
  const suffixes = new Map();
  let longest = 0, order = 0;
  const child = (map, key, value) => { if (!map.has(key)) map.set(key, value()); return map.get(key); };
  for (const [flag, rule] of Object.entries(spell.rules)) {
    if (rule.type !== 'SFX') throw new Error('Префікси (PFX) не підтримано.');
    for (const entry of rule.entries) {
      if (entry.continuation.length) throw new Error('Вкладені афікси не підтримано.');
      const strip = entry.remove ? entry.remove.source.slice(0, -1) : '';
      for (const part of strip && !entry.match?.source.slice(0, -1).endsWith(strip) ? [strip, ''] : [strip])
        child(child(child(suffixes, entry.add, () => new Map()), part, () => new Map()), flag, () => []).push({ entry, rank: order++ });
      longest = Math.max(longest, entry.add.length);
    }
  }

  // Основи словника з прапорцями (повторені рядки об’єднуємо, як nspell).
  const stems = new Map();
  const text = typeof dic === 'string' ? dic : dic.toString('utf8');
  for (const raw of text.slice(text.indexOf('\n') + 1).split('\n')) {
    if (raw.charCodeAt(0) === 9) continue;
    const line = raw.replace(/\\\//g, '\u0000');
    const hash = line.indexOf('#'), slash = line.indexOf('/');
    let word = line, codes = '';
    // Як у nspell: після «#» прапорці закінчуються на пробілі, без «#» — до кінця рядка.
    if (slash > -1 && (hash < 0 || slash < hash)) { word = line.slice(0, slash); codes = hash > -1 ? line.slice(slash + 1).split(/\s/u)[0] : line.slice(slash + 1); }
    else if (hash > -1) word = line.slice(0, hash);
    word = word.trim().replace(/\u0000/g, '/');
    if (!word) continue;
    const parsed = codesOf(codes.trim());
    stems.set(word, stems.has(word) ? stems.get(word).concat(parsed) : parsed);
  }
  const needAffix = flags.NEEDAFFIX;
  let search = null; // чинний пошук схожих слів: коло, межа часу, чи вже щось знайшлося

  // Сусіди слова в упорядкованому переліку основ мають із ним найдовший спільний початок. Отже, один двійковий пошук каже, скільки
  // перших літер слова взагалі трапляється в словнику, і закінчень, перед якими основи бути не може, не перебираємо.
  const sorted = [...stems.keys()].sort();
  const shared = (a, b) => { const end = Math.min(a.length, b.length); let size = 0; while (size < end && a.charCodeAt(size) === b.charCodeAt(size)) size++; return size; };
  function knownStart(word) {
    let low = 0, high = sorted.length;
    while (low < high) { const middle = (low + high) >> 1; if (sorted[middle] < word) low = middle + 1; else high = middle; }
    return Math.max(low < sorted.length ? shared(sorted[low], word) : 0, low ? shared(sorted[low - 1], word) : 0);
  }
  // Усі основи словника, від яких утворено слово: «працює» → [«працювати»].
  function bases(word, first = false) {
    const found = [];
    const own = stems.get(word);
    if (own && !(needAffix && own.includes(needAffix))) { found.push(word); if (first) return found; }
    for (let size = Math.min(longest, word.length), least = word.length - knownStart(word); size >= least; size--) {
      const strips = suffixes.get(word.slice(word.length - size));
      if (!strips) continue;
      const stem = word.slice(0, word.length - size), hits = [];
      for (const [strip, byFlag] of strips) {
        const base = stem + strip;
        for (const code of stems.get(base) || NO_RULES) for (const { entry, rank } of byFlag.get(code) || NO_RULES) {
          if ((entry.match && !entry.match.test(base)) || (entry.remove ? base.replace(entry.remove, '') : base) + entry.add !== word) continue;
          if (first) return [base];
          hits.push([rank, base]);
        }
      }
      // Порядок основ — за порядком записів у .aff.
      for (const [, base] of hits.sort((a, b) => a[0] - b[0])) if (!found.includes(base)) found.push(base);
    }
    return found;
  }
  function lookup(word) {
    if (typeof word !== 'string') return undefined;
    const own = stems.get(word), known = own && !(needAffix && own.includes(needAffix)) ? own : bases(word, true).length ? NO_RULES : undefined;
    if (search?.until) watch(known);
    return known;
  }
  // Усі форми основи: «брати» → беру, береш, бере, брав…
  function forms(base) {
    const codes = stems.get(base);
    if (!codes) return [];
    const result = needAffix && codes.includes(needAffix) ? [] : [base];
    for (const code of codes) {
      for (const entry of spell.rules[code]?.entries || []) {
        if (entry.match && !entry.match.test(base)) continue;
        const form = (entry.remove ? base.replace(entry.remove, '') : base) + entry.add;
        if (!result.includes(form)) result.push(form);
      }
    }
    return result;
  }
  spell.bases = word => typeof word === 'string' ? bases(word) : [];
  spell.forms = forms;
  spell.inflected = word => (stems.get(word) || NO_RULES).length > 0;
  spell.kinds = word => [...new Set((stems.get(word) || NO_RULES).map(flag => KINDS.get(flag)).filter(Boolean))];
  spell.data = new Proxy(Object.create(null), {
    get: (_, word) => lookup(word),
    has: (_, word) => lookup(word) !== undefined
  });

  // nspell дописує до TRY латинку й великі літери, а «ICONV a 0» («літеру прибрати») розуміє як заміну на «0». Українському слову
  // те й те марне, а пошук подовжує втричі.
  const letters = flags.TRY.filter(letter => /[а-яіїєґ'-]/u.test(letter));
  spell.conversion.in = spell.conversion.in.filter(([, to]) => to !== '0');
  // Схожі слова nspell шукає двома колами: за одну помилку від слова, а як таких немає — за дві. Перше коло коротке, його не уриваємо
  // ніколи. Друге може тривати десятки секунд, тож має межу часу (0 — друге коло не потрібне); щойно щось знайшлося, коло завершується саме.
  const TOO_LONG = new Error('Час на пошук схожих слів вийшов.');
  function watch(known) {
    if (known) search.found = true;
    else if (!search.found && ++search.count % 256 === 0 && performance.now() > search.until) throw TOO_LONG;
  }
  // На початку кожного кола nspell читає flags.TRY: за цим і дізнаємося, що перше скінчилося.
  Object.defineProperty(flags, 'TRY', { enumerable: true, get() {
    if (search && search.round++ === 1) {
      if (!search.budget) throw TOO_LONG;
      search.until = performance.now() + search.budget;
    }
    return letters;
  } });
  const suggest = spell.suggest;
  spell.suggest = (word, budget = 1200) => {
    search = { round: 0, budget, until: 0, count: 0, found: false };
    try { return suggest.call(spell, word); } catch (error) { if (error !== TOO_LONG) throw error; return []; } finally { search = null; }
  };
  return spell;
}

module.exports = { createSpell };
