import { sets } from './catalog.mjs?v=9';
import { bankWords, dialogueBank, freeWordLimit } from './dialogue-bank.mjs?v=3';
import { scoreDialogue } from './dialogue-lexicon.mjs?v=3';
import { cafeDialogues, cafePracticeStories } from './dialogue-cafe.mjs?v=5';
import { cardPracticeDialogs } from './dialogue-card-practice.mjs?v=1';
import { fitsBankLimit, recentScenarios, shownBankIds } from './dialogue-practice.mjs?v=1';
import {
  instantiateScenarioCandidates,
  instantiateStoryCandidates,
} from './dialogue-scenarios-core.mjs?v=1';
import {
  introductionScenarios,
  introductionStories,
  shoppingScenarios,
  shoppingStories,
  travelScenarios,
  travelStories,
} from './dialogue-topics-a.mjs?v=1';
import {
  numbersScenarios,
  numbersStories,
  postScenarios,
  postStories,
  timeScenarios,
  timeStories,
} from './dialogue-topics-b.mjs?v=1';

export const dialogueLengths = [
  { label: 'Короткий', turns: 4, exchanges: [0, 3] },
  { label: 'Средний', turns: 6, exchanges: [0, 1, 3] },
  { label: 'Длинный', turns: 8, exchanges: [0, 1, 2, 3] },
];

const TOPIC_SCENARIOS = {
  travel: travelScenarios,
  introduction: introductionScenarios,
  shopping: shoppingScenarios,
  numbers: numbersScenarios,
  time: timeScenarios,
  post: postScenarios,
};

const TOPIC_STORIES = {
  travel: travelStories,
  introduction: introductionStories,
  shopping: shoppingStories,
  numbers: numbersStories,
  time: timeStories,
  post: postStories,
};

const distance = ({ familiar, total }, target) =>
  total ? Math.abs((target ?? 100) - (100 * familiar) / total) : Infinity;

export function dialogueVocabulary(known, topics) {
  if (!topics) return known;
  return new Set(topics.flatMap((topic) => sets[topic].items).filter((id) => known.has(id)));
}

function isRequested(id, topics, topic) {
  return topic ? topic === id : !topics || topics.includes(id);
}

function selectCandidate(candidates, target, options, format) {
  const { strict, seen, saved = new Set(), history, previous, anyTopic, encounters, reviewWords } =
    options;

  const eligible = candidates.filter((candidate) => {
    if (
      !candidate.total ||
      ((strict || target === 100) && candidate.familiar !== candidate.total) ||
      !fitsBankLimit(candidate.lines, seen)
    ) {
      return false;
    }
    if (!seen) return true;
    const bank = shownBankIds(candidate.lines);
    if ([...bank].filter((id) => !seen.has(id)).length > 2) return false;
    return (
      !candidate.fallback ||
      candidate.lines.every((line) =>
        line.tokens.every(
          (token) => token.kind !== 'content' || token.familiar || bankWords.has(token.definition?.id)
        )
      )
    );
  });

  if (!eligible.length) return undefined;

  const bestDistance = eligible.reduce(
    (best, candidate) => Math.min(best, distance(candidate, target)),
    Infinity
  );
  const margin = strict || target === 100 ? 0 : target == null ? 8 : 5;
  const comparable = eligible.filter(
    (candidate) => distance(candidate, target) <= bestDistance + margin
  );

  for (const candidate of comparable) {
    candidate.signature ??= candidate.lines.map((line) => line.text).join('\n');
    candidate.age = recentScenarios(history, format, candidate.topic).indexOf(candidate.id);
    candidate.topicAge = anyTopic
      ? recentScenarios(history, format, 'any').indexOf(candidate.topic)
      : -1;
    candidate.practice = 0;
    candidate.bankPractice = 0;
    if (reviewWords) {
      const used = new Set(
        candidate.lines.flatMap((line) => line.tokens.map((token) => token.familiarId))
      );
      for (const id of used) candidate.practice += reviewWords.get(id) ?? 0;
    }
    if (seen && !strict && target !== 100) {
      for (const id of shownBankIds(candidate.lines)) {
        const priority = !seen.has(id)
          ? 2
          : (encounters?.[id] ?? 1) === 1
          ? 3
          : Number(!saved.has(id));
        candidate.bankPractice = Math.max(candidate.bankPractice, priority);
      }
    }
    candidate.random = Math.random();
  }

  return comparable.sort(
    (a, b) =>
      a.topicAge - b.topicAge ||
      a.age - b.age ||
      Number(a.signature === previous) - Number(b.signature === previous) ||
      b.bankPractice - a.bankPractice ||
      b.practice - a.practice ||
      distance(a, target) - distance(b, target) ||
      b.distinct - a.distinct ||
      a.random - b.random
  )[0];
}

export function assembleDialogue(known, target, turns, topics, topic, options = {}) {
  const { saved = new Set(), seen, strict } = options;
  const lengthMeta = dialogueLengths.find((length) => length.turns === turns);
  if (!lengthMeta) return;

  const permitted = (word) =>
    !seen || seen.has(word.id) || (!strict && target !== 100 && seen.size < freeWordLimit);
  const candidates = [];
  const cache = new Map();

  if (options.reviewWords) {
    for (const practice of cardPracticeDialogs(turns, (id) => isRequested(id, topics, topic))) {
      candidates.push({
        ...practice,
        fallback: true,
        ...scoreDialogue(practice.lines, known, saved, cache),
      });
    }
  }

  if (isRequested('food', topics, topic)) {
    const cafeBank = dialogueBank.food.filter(permitted);
    for (const cafe of cafeDialogues(turns, cafeBank, known, { ...options, target }, cache)) {
      candidates.push(cafe);
    }
  }

  for (const [topicId, scenarios] of Object.entries(TOPIC_SCENARIOS)) {
    if (!isRequested(topicId, topics, topic)) continue;
    const topicCandidates = instantiateScenarioCandidates(
      scenarios,
      turns,
      known,
      { ...options, target },
      cache
    );
    candidates.push(...topicCandidates);
  }

  return selectCandidate(candidates, target, options, 'dialogue');
}

export function assembleStory(known, target, topics, topic, options = {}) {
  const candidates = [];
  const cache = new Map();

  if (isRequested('food', topics, topic)) {
    for (const story of cafePracticeStories(known, { ...options, target }, cache)) {
      candidates.push(story);
    }
  }

  for (const [topicId, storyTemplates] of Object.entries(TOPIC_STORIES)) {
    if (!isRequested(topicId, topics, topic)) continue;
    const topicStories = instantiateStoryCandidates(
      storyTemplates,
      known,
      { ...options, target },
      cache
    );
    candidates.push(...topicStories);
  }

  return selectCandidate(candidates, target, options, 'story');
}
