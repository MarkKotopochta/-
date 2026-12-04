import { pickPoolForCategory } from './dialogue-semantics.mjs?v=2';
import { scoreDialogue } from './dialogue-lexicon.mjs?v=3';
import { fitsBankLimit, shownBankIds } from './dialogue-practice.mjs?v=1';

const SLOT_RE = /\{(\w+(?:\.\w+)*)\}/g;

function resolvePath(context, path) {
  const parts = path.split('.');
  let cur = context;
  for (const key of parts) {
    if (cur == null) return '';
    cur = cur[key];
  }
  if (typeof cur === 'string' || typeof cur === 'number') return String(cur);
  if (cur && typeof cur === 'object') return cur.zh ?? '';
  return '';
}

function resolveRuPath(context, path) {
  const parts = path.split('.');
  if (parts.length === 1) {
    const val = context[parts[0]];
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    if (val && typeof val === 'object') return val.acc ?? val.nom ?? val.ru ?? '';
    return '';
  }
  return resolvePath(context, path);
}

export function renderLineTemplate(template, context, speaker) {
  const [zhTmpl, ruTmpl, grammarTmpl] = template;
  let text = '';
  let lastIdx = 0;
  let bankWord;

  for (const match of zhTmpl.matchAll(SLOT_RE)) {
    text += zhTmpl.slice(lastIdx, match.index);
    const path = match[1];
    const rootKey = path.split('.')[0];
    const slotObj = context[rootKey];
    const inserted = resolvePath(context, path);

    // Важно: bankWord привязываем ТОЛЬКО к самому слову ({slot} или {slot.zh}),
    // но никогда к счётным словам ({slot.classifier}) или глаголам ({slot.takeVerb})!
    const isMainWordInsert = !path.includes('.') || path.endsWith('.zh');
    if (
      !bankWord &&
      isMainWordInsert &&
      slotObj &&
      slotObj.isBank &&
      slotObj.bankWord &&
      inserted === slotObj.bankWord.zh
    ) {
      bankWord = { word: slotObj.bankWord, start: text.length };
    }

    text += inserted;
    lastIdx = match.index + match[0].length;
  }
  text += zhTmpl.slice(lastIdx);

  const ru = ruTmpl.replace(SLOT_RE, (_, path) => resolveRuPath(context, path));
  const grammar = grammarTmpl
    ? grammarTmpl.replace(SLOT_RE, (_, path) => resolveRuPath(context, path))
    : undefined;

  return {
    speaker,
    text,
    ru,
    ...(grammar && { grammar }),
    ...(bankWord && { bankWord }),
  };
}

function isSlotDistinct(name, candidate, ctx) {
  if (!candidate) return true;
  if (name === 'dish2' && ctx.dish && candidate.zh === ctx.dish.zh) return false;
  if (name === 'dish' && ctx.dish2 && candidate.zh === ctx.dish2.zh) return false;
  if (name === 'drink2' && ctx.drink && candidate.zh === ctx.drink.zh) return false;
  if (name === 'drink' && ctx.drink2 && candidate.zh === ctx.drink2.zh) return false;
  if (name === 'place2' && ctx.place && candidate.zh === ctx.place.zh) return false;
  if (name === 'place' && ctx.place2 && candidate.zh === ctx.place2.zh) return false;
  if (name === 'item2' && ctx.item && candidate.zh === ctx.item.zh) return false;
  if (name === 'clothes2' && ctx.clothes && candidate.zh === ctx.clothes.zh) return false;
  if (name === 'color2' && ctx.color && candidate.zh === ctx.color.zh) return false;
  return true;
}

/**
 * Генерирует разнообразные комбинации слотов для одной ситуации с учётом словаря,
 * приоритета закрепляемых слов и возврата уже показанных слов банка.
 */
function buildContextsForScenario(slotDefs, known, options = {}) {
  const slotNames = Object.keys(slotDefs);
  if (slotNames.length === 0) return [{}];

  const pools = {};
  for (const name of slotNames) {
    const cat = slotDefs[name];
    pools[name] = Array.isArray(cat) ? cat : pickPoolForCategory(cat, known, options, 10);
    if (!pools[name] || pools[name].length === 0) return [];
  }

  const contexts = [];
  const seenSig = new Set();

  const tryPush = (ctx) => {
    for (const name of slotNames) {
      if (!isSlotDistinct(name, ctx[name], ctx)) return;
    }
    const sig = slotNames.map((n) => ctx[n]?.id ?? ctx[n]?.zh ?? String(ctx[n])).join('|');
    if (seenSig.has(sig)) return;
    seenSig.add(sig);
    contexts.push(ctx);
  };

  const buildSingle = (preferNewBankLimit, preferRepeatBankLimit, shuffleFamiliar) => {
    const ctx = {};
    let newBankUsed = 0;
    let repeatBankUsed = 0;

    for (const name of slotNames) {
      const pool = pools[name];
      const familiarCards = pool.filter((x) => !x.isBank && known.has(x.id) && isSlotDistinct(name, x, ctx));
      const repeatBank = pool.filter(
        (x) =>
          x.isBank &&
          (options.seen?.has(x.id) || options.saved?.has(x.id) || known.has(x.id)) &&
          ((options.encounters?.[x.id] ?? 1) === 1 || !options.saved?.has(x.id)) &&
          isSlotDistinct(name, x, ctx)
      );
      const anySeenBank = pool.filter(
        (x) =>
          x.isBank &&
          (known.has(x.id) || options.saved?.has(x.id) || options.seen?.has(x.id)) &&
          isSlotDistinct(name, x, ctx)
      );
      const newBank = pool.filter(
        (x) =>
          x.isBank &&
          !known.has(x.id) &&
          !options.saved?.has(x.id) &&
          !options.seen?.has(x.id) &&
          isSlotDistinct(name, x, ctx)
      );

      let chosen;
      if (repeatBankUsed < preferRepeatBankLimit && repeatBank.length > 0) {
        const list = shuffleFamiliar ? [...repeatBank].sort(() => Math.random() - 0.5) : repeatBank;
        chosen = list[0];
        repeatBankUsed += 1;
      } else if (newBankUsed < preferNewBankLimit && newBank.length > 0) {
        chosen = newBank[Math.floor(Math.random() * newBank.length)];
        newBankUsed += 1;
      } else if (familiarCards.length > 0) {
        const list = shuffleFamiliar ? [...familiarCards].sort(() => Math.random() - 0.5) : familiarCards;
        chosen = list[0];
      } else if (!options.strict && options.target !== 100 && repeatBank.length > 0) {
        const list = shuffleFamiliar ? [...repeatBank].sort(() => Math.random() - 0.5) : repeatBank;
        chosen = list[0];
      } else if (anySeenBank.length > 0) {
        chosen = anySeenBank[Math.floor(Math.random() * anySeenBank.length)];
      } else if (!options.strict && options.target !== 100) {
        chosen = pool.find((x) => isSlotDistinct(name, x, ctx)) || pool[0];
      } else {
        return null;
      }
      ctx[name] = chosen;
    }
    return ctx;
  };

  // Варианты без новых слов банка (сначала карточки, а также с возвратом знакомого слова банка)
  const p0 = buildSingle(0, 0, false);
  if (p0) tryPush(p0);
  const p0s = buildSingle(0, 0, true);
  if (p0s) tryPush(p0s);
  const r1 = buildSingle(0, 1, false);
  if (r1) tryPush(r1);
  const r1s = buildSingle(0, 1, true);
  if (r1s) tryPush(r1s);

  if (!options.strict && options.target !== 100) {
    // Пробуем поочерёдно ввести слово банка (сначала на повтор с encounters===1, иначе новое) в каждый слот
    const baseCtx = p0 || r1;
    if (baseCtx) {
      for (const targetSlot of slotNames) {
        const pool = pools[targetSlot];
        const repeatOpts = pool.filter(
          (x) =>
            x.isBank &&
            options.seen?.has(x.id) &&
            (options.encounters?.[x.id] ?? 1) === 1 &&
            isSlotDistinct(targetSlot, x, baseCtx)
        );
        const newOpts = pool.filter(
          (x) =>
            x.isBank &&
            !options.seen?.has(x.id) &&
            !options.saved?.has(x.id) &&
            isSlotDistinct(targetSlot, x, baseCtx)
        );
        const chosenBank =
          repeatOpts[Math.floor(Math.random() * repeatOpts.length)] ||
          newOpts[Math.floor(Math.random() * newOpts.length)];
        if (chosenBank) {
          tryPush({ ...baseCtx, [targetSlot]: chosenBank });
        }
      }
    }

    const n1 = buildSingle(1, 0, false);
    if (n1) tryPush(n1);
    const n1s = buildSingle(1, 1, true);
    if (n1s) tryPush(n1s);
    const n2 = buildSingle(2, 0, true);
    if (n2) tryPush(n2);
  }

  return contexts;
}

export function instantiateScenarioCandidates(scenarios, turns, known, options = {}, cache = new Map()) {
  const { saved = new Set(), seen } = options;
  const candidates = [];

  for (const sc of scenarios) {
    const contexts = buildContextsForScenario(sc.slots || {}, known, options);
    for (const ctx of contexts) {
      let pairs;
      if (turns === 4) {
        pairs = [sc.pairs[0], sc.pairs[3]];
      } else if (turns === 6) {
        pairs = [sc.pairs[0], sc.pairs[1], sc.pairs[3]];
      } else {
        pairs = sc.pairs;
      }

      const lines = pairs.flatMap((pair) =>
        pair.map((tmpl, idx) =>
          renderLineTemplate(tmpl, ctx, sc.speakers?.[idx] ?? (idx % 2 === 0 ? 'Марк' : 'Бао'))
        )
      );

      if (!fitsBankLimit(lines, seen)) continue;
      if (seen && [...shownBankIds(lines)].filter((id) => !seen.has(id)).length > 2) continue;

      const score = scoreDialogue(lines, known, saved, cache);
      const title =
        typeof sc.title === 'function'
          ? sc.title(ctx)
          : sc.title.replace(SLOT_RE, (_, path) => resolveRuPath(ctx, path));

      candidates.push({
        id: sc.id,
        topic: sc.topic,
        title,
        lines,
        ...score,
      });
    }
  }

  return candidates;
}

export function instantiateStoryCandidates(storyTemplates, known, options = {}, cache = new Map()) {
  const { saved = new Set(), seen } = options;
  const candidates = [];

  for (const st of storyTemplates) {
    const contexts = buildContextsForScenario(st.slots || {}, known, options);
    for (const ctx of contexts) {
      const lines = st.lines.map((tmpl) => renderLineTemplate(tmpl, ctx, 'Рассказчик'));
      if (!fitsBankLimit(lines, seen)) continue;
      if (seen && [...shownBankIds(lines)].filter((id) => !seen.has(id)).length > 2) continue;
      const score = scoreDialogue(lines, known, saved, cache);
      const title = st.title.replace(SLOT_RE, (_, path) => resolveRuPath(ctx, path));
      candidates.push({
        id: st.id,
        topic: st.topic,
        title,
        lines,
        ...score,
      });
    }
  }

  return candidates;
}
