import { sets } from './catalog.mjs?v=9';
import { bankWords, freeWordLimit } from './dialogue-bank.mjs?v=3';

export const recentScenarioLimit = 5;

export function freePracticeStatus(chosen, rewardSet, known, seen, learned) {
  const valid = [...chosen].filter(id => Object.hasOwn(sets, id));
  const canRedeem = valid.length === 3 && !rewardSet &&
    valid.every(id => sets[id].items.every(word => known.has(word)));
  const freeSets = rewardSet && sets[rewardSet] ? [...new Set([...valid, rewardSet])] : valid;
  const wordIds = new Set(freeSets.flatMap(id => sets[id].items));
  const strict = freeSets.length === 4 && wordIds.size === 200 &&
    [...wordIds].every(id => known.has(id)) && seen.size >= freeWordLimit &&
    [...seen].every(id => learned.has(id));
  return { canRedeem, strict, wordIds };
}

export function shownBankIds(lines) {
  return new Set(lines.flatMap(line => [
    line.bankWord?.word.id,
    ...(line.tokens ?? []).filter(token => token.kind === 'content').map(token => token.definition?.id),
  ]).filter(id => bankWords.has(id)));
}

export function fitsBankLimit(lines, seen) {
  return !seen || [...shownBankIds(lines)].filter(id => !seen.has(id)).length <=
    Math.max(0, freeWordLimit - seen.size);
}

export function recentScenarios(history, format, topic) {
  const list = history?.[format]?.[topic];
  return Array.isArray(list) ? list.filter(id => typeof id === 'string').slice(-recentScenarioLimit) : [];
}

export function recordScenario(history, format, topic, scenarioId) {
  if (!scenarioId) return history;
  const recent = recentScenarios(history, format, topic).filter(id => id !== scenarioId);
  return { ...history, [format]: { ...history?.[format],
    [topic]: [...recent, scenarioId].slice(-recentScenarioLimit) } };
}
