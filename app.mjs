import { words } from './food.mjs?v=5';
import { sets } from './catalog.mjs?v=9';
import { assembleDialogue, assembleStory, dialogueLengths, dialogueVocabulary } from './dialogues.mjs?v=13';
import { bankWords, freeWordLimit, rememberBankWord } from './dialogue-bank.mjs?v=3';
import { freePracticeStatus, recordScenario, shownBankIds } from './dialogue-practice.mjs?v=1';
import { addSessionRepeat, chooseDailyCards, planCardReview } from './daily-cards.mjs?v=2';
import { currentStreak, dateKey, profileProgress, streakStage, studyDate, studyMonth, weekdayLabels } from './profile.mjs?v=2';

const byId = id => document.getElementById(id);
const storageKey = 'kotopochta-chinese-food';
const progressKey = 'kotopochta-study-v1';
const claimedSetsKey = 'kotopochta-claimed-sets';
const activityKey = 'kotopochta-study-days';
const seenCardsKey = 'kotopochta-cards-seen';
const masteredWordsKey = 'kotopochta-mastered-words';
const profileNameKey = 'kotopochta-profile-name';
const profileAvatarKey = 'kotopochta-profile-avatar';
const wordCollectionKey = 'kotopochta-dialogue-words';
const seenBankKey = 'kotopochta-bank-seen';
const bankEncountersKey = 'kotopochta-bank-encounters';
const learnedBankKey = 'kotopochta-bank-learned';
const scenarioHistoryKey = 'kotopochta-dialogue-history';
const rewardSetKey = 'kotopochta-reward-set';
const promotionEndsAt = Date.parse('2027-02-01T00:00:00+03:00');
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Keep this session usable when browser storage is unavailable. */ }
}
const storedBankIds = load(wordCollectionKey, []);
const savedBankWords = new Set(Array.isArray(storedBankIds) ? storedBankIds.filter(id => bankWords.has(id)) : []);
function storedBankWords(key) {
  const entries = load(key, []);
  return new Set([...(Array.isArray(entries) ? entries.filter(id => bankWords.has(id)) : []), ...savedBankWords]);
}
const seenBankWords = storedBankWords(seenBankKey);
const learnedBankWords = storedBankWords(learnedBankKey);
save(seenBankKey, [...seenBankWords]);
save(learnedBankKey, [...learnedBankWords]);
let scenarioHistory = load(scenarioHistoryKey, {});
let previousDialogue;

function renderWordCollection() {
  const count = byId('wordCollectionCount');
  count.textContent = 'Сохранено: ' + savedBankWords.size + '. Встречено: ' + seenBankWords.size + ' из ' + freeWordLimit;
  updateDictionaryProgress('collectionProgress', savedBankWords.size, freeWordLimit);
  byId('wordCollectionEmpty').hidden = savedBankWords.size > 0;
  byId('collectionColumns').hidden = savedBankWords.size === 0;
  const list = byId('wordCollectionList');
  list.hidden = savedBankWords.size === 0;
  list.replaceChildren(...[...savedBankWords].reverse().map(id => {
    const word = bankWords.get(id);
    const item = document.createElement('li');
    const chinese = document.createElement('strong');
    chinese.lang = 'zh-CN';
    chinese.className = 'collection-hanzi';
    chinese.textContent = word.zh;
    const pinyin = document.createElement('span');
    pinyin.className = 'collection-pinyin';
    pinyin.textContent = word.pinyin;
    const meaning = document.createElement('span');
    meaning.className = 'collection-meaning';
    meaning.textContent = word.ru;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'collection-remove';
    remove.textContent = 'Удалить';
    remove.setAttribute('aria-label', 'Удалить из копилки: ' + word.ru);
    remove.onclick = () => {
      const nextIndex = [...list.children].indexOf(item);
      savedBankWords.delete(id);
      save(wordCollectionKey, [...savedBankWords]);
      renderWordCollection();
      (list.children[nextIndex]?.querySelector('button') ??
        list.lastElementChild?.querySelector('button') ?? byId('collectionHeading')).focus();
    };
    item.append(chinese, pinyin, meaning, remove);
    return item;
  }));
}
const savedProgress = load(progressKey, {});
const chosen = new Set(Array.isArray(savedProgress.sets)
  ? savedProgress.sets.filter(id => Object.hasOwn(sets, id))
  : []);
const savedClaims = load(claimedSetsKey, []);
const claimedSets = new Set(Array.isArray(savedClaims) ? savedClaims : []);
const promotionActive = () => Date.now() < promotionEndsAt;
let rewardSet = load(rewardSetKey, null);
const hasSetAccess = id => chosen.has(id) || rewardSet === id || (promotionActive() && claimedSets.has(id));
let lessons = Number.isSafeInteger(savedProgress.lessons) ? Math.max(0, savedProgress.lessons) : 0;
let texts = Number.isSafeInteger(savedProgress.texts) ? Math.max(0, savedProgress.texts) : 0;
let dailyCompleted = savedProgress.dailyCompleted;
const saveProgress = () => {
  const latest = load(progressKey, {});
  save(progressKey, { sets: [...chosen], lessons, texts, dailyCompleted: dailyCompleted ?? latest.dailyCompleted });
};
const savedDays = load(activityKey, []);
const studyDays = new Set(Array.isArray(savedDays) ? savedDays.filter(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) : []);
const marks = new Map();
function storedMasteredWords() {
  const saved = load(masteredWordsKey, []);
  return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
}
const masteredWords = new Set(storedMasteredWords());
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  byId('theme').setAttribute('aria-pressed', dark);
}
setTheme(document.documentElement.dataset.theme === 'dark');
byId('theme').onclick = () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  setTheme(dark);
  save('kotopochta-dark', dark);
};
const savedMarks = load(storageKey, {});
for (const id of Object.keys(words)) {
  if (['known', 'learning', 'review'].includes(savedMarks[id])) marks.set(id, savedMarks[id]);
}
rememberMasteredWords(Object.keys(savedMarks).filter(id => savedMarks[id] === 'known'));

function storedSeenCards() {
  const saved = load(seenCardsKey, []);
  return Array.isArray(saved) ? saved.filter(id => Object.hasOwn(words, id)) : [];
}
const seenCards = new Set(storedSeenCards());

function practiceCards() {
  for (const id of storedSeenCards()) seenCards.add(id);
  return new Set([...marks.keys(), ...seenCards]);
}

function knownWords() {
  return new Set([...marks].filter(([, status]) => status === 'known').map(([id]) => id));
}

function rememberMasteredWords(ids) {
  const additions = [...ids].filter(id => !masteredWords.has(id));
  if (!additions.length) return;
  for (const id of [...storedMasteredWords(), ...additions]) masteredWords.add(id);
  save(masteredWordsKey, [...masteredWords]);
}

function storeWordMarks(id, status) {
  if (status === 'known') rememberMasteredWords([id]);
  save(storageKey, { ...load(storageKey, {}), [id]: status });
}

function recordStudyActivity() {
  const key = dateKey(studyDate());
  if (!studyDays.has(key)) {
    studyDays.add(key);
    save(activityKey, [...studyDays]);
  }
  renderHeaderProgress();
}

function counted(count, forms) {
  const lastDigit = count % 10;
  return count + ' ' + forms[count % 100 >= 11 && count % 100 <= 14 ? 2
    : lastDigit === 1 ? 0 : lastDigit >= 2 && lastDigit <= 4 ? 1 : 2];
}

function renderHeaderProgress() {
  byId('homeHeaderWords').textContent = counted(knownWords().size, ['слово', 'слова', 'слов']);
  const streak = currentStreak(studyDays, studyDate());
  byId('homeStreak').textContent = counted(streak, ['день', 'дня', 'дней']);
  byId('homeStreakFlame').dataset.active = streak > 0;
}

function renderHomeProgress() {
  const items = new Set(Object.keys(sets).filter(hasSetAccess).flatMap(id => sets[id].items));
  const known = [...items].filter(id => marks.get(id) === 'known').length;
  const meter = byId('homeWordMeter');
  meter.max = items.size || 1;
  meter.value = known;
  byId('homeKnownWords').textContent = items.size
    ? 'Изучено: ' + known + '/' + items.size
    : 'Выбери наборы для обучения';
}

const catScene = byId('homeCatScene');
let activeCat;
let pinnedCat;
function fitHomeCatInfo() {
  if (!activeCat) return;
  const info = byId(activeCat.getAttribute('aria-controls'));
  info.style.translate = '';
  const bounds = info.getBoundingClientRect();
  const cat = activeCat.getBoundingClientRect();
  const top = byId('topHeader').getBoundingClientRect().bottom;
  const { clientWidth, clientHeight } = document.documentElement;
  if (cat.bottom <= top || cat.top >= clientHeight) return;
  const x = Math.max(12 - bounds.left, Math.min(0, clientWidth - 12 - bounds.right));
  const y = Math.max(top + 8 - bounds.top, Math.min(0, clientHeight - 8 - bounds.bottom));
  info.style.translate = `${x}px ${y}px`;
}
function showHomeCat(button) {
  if (activeCat) {
    activeCat.setAttribute('aria-expanded', 'false');
    byId(activeCat.getAttribute('aria-controls')).hidden = true;
  }
  activeCat = button;
  if (button) {
    button.setAttribute('aria-expanded', 'true');
    byId(button.getAttribute('aria-controls')).hidden = false;
    fitHomeCatInfo();
  }
}
for (const button of catScene.querySelectorAll('.home-cat')) {
  const wrap = button.parentElement;
  wrap.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !pinnedCat) showHomeCat(button);
  });
  wrap.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !pinnedCat && activeCat === button && !button.matches(':focus-visible')) showHomeCat();
  });
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) {
      pinnedCat = undefined;
      showHomeCat(button);
    }
  });
  button.addEventListener('blur', () => {
    if (!pinnedCat && activeCat === button) showHomeCat();
  });
  button.addEventListener('click', () => {
    pinnedCat = pinnedCat === button ? undefined : button;
    showHomeCat(pinnedCat);
  });
}
window.addEventListener('resize', fitHomeCatInfo);
window.addEventListener('scroll', fitHomeCatInfo, { passive: true });
document.addEventListener('pointerdown', event => {
  if (activeCat && !activeCat.parentElement.contains(event.target)) {
    pinnedCat = undefined;
    showHomeCat();
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && activeCat) {
    pinnedCat = undefined;
    showHomeCat();
  }
});

let cardIndex = 0;
let currentSet = 'daily';
let cardFlip;
let cardSession;
const scheduleKey = 'kotopochta-fsrs-v1';
const schedule = load(scheduleKey, {});
const memoryCards = schedule.cards ?? {};
const legacyDates = load('kotopochta-card-review-dates', {});
const ratings = [
  ['unknownCard', 'unknownInterval', 'learning'],
  ['reviewCard', 'reviewInterval', 'review'],
  ['knowCard', 'knowInterval', 'known'],
];
function availableCardSets() {
  return [...new Set([...chosen, ...Object.keys(sets)])].filter(hasSetAccess);
}
function newCardSession(ids, day) {
  return { day, size: ids.length, queue: ids.map(id => ({ id })) };
}
function openDailySession() {
  const day = dateKey(studyDate());
  const decks = availableCardSets().map(id => sets[id].items);
  const available = new Set(decks.flat());
  const saved = schedule.session;
  if (saved?.day === day && Array.isArray(saved.queue) && saved.queue.length) {
    const queue = saved.queue.filter(entry => available.has(entry.id));
    const index = saved.queue.slice(0, saved.index).filter(entry => available.has(entry.id)).length;
    cardSession = { ...saved, queue, size: queue.filter(entry => !entry.repeat).length };
    cardIndex = Math.min(index, Math.max(0, queue.length - 1));
  } else {
    const previous = load('kotopochta-daily-cards', {});
    const ids = previous.day === day && Array.isArray(previous.ids)
      ? previous.ids.filter(id => available.has(id) && !Object.hasOwn(previous.answers ?? {}, id))
      : chooseDailyCards(decks, marks, legacyDates, memoryCards, new Date());
    cardSession = newCardSession(ids, day);
    cardIndex = 0;
  }
  saveCardSchedule();
}
function saveCardSchedule() {
  if (currentSet === 'daily') schedule.session = { ...cardSession, index: cardIndex };
  save(scheduleKey, { ...schedule, cards: memoryCards });
}
const legacyScenes = ['hello', 'want', 'dumplings', 'rice', 'okay', 'thanks',
  'train', 'station', 'name', 'friend', 'price', 'buy', 'one', 'three', 'today', 'tomorrow'];
const foodScenes = [
  '面条', '包子', '馒头', '小笼包', '炒饭', '火锅', '粥', '汤', '面包', '鸡蛋', '鸡肉', '猪肉', '牛肉', '鱼', '虾', '豆腐',
  '蔬菜', '水果', '苹果', '香蕉', '西红柿', '土豆', '水', '茶', '咖啡', '牛奶', '果汁', '奶茶', '筷子', '勺子', '叉子', '刀',
  '碗', '盘子', '杯子', '菜单', '好吃', '不好吃', '好喝', '辣', '甜', '酸', '咸', '真香', '吃', '喝', '点菜',
];
function createCard() {
  const entry = cardSession.queue[cardIndex];
  const { id } = entry;
  const topic = currentSet === 'daily' ? availableCardSets().find(key => sets[key].items.includes(id)) : currentSet;
  const revealed = entry.shown;
  const [chinese, pinyin, reading, translation] = words[id];
  const card = document.createElement('article');
  const title = document.createElement('h2');
  title.lang = 'zh-CN';
  title.textContent = chinese;
  const prompt = document.createElement('div');
  prompt.className = 'card-prompt';
  prompt.append(title, pronunciation(chinese));
  card.append(prompt);
  if (!revealed) return card;
  card.classList.add('card-revealed');
  const transcription = document.createElement('p');
  transcription.className = 'card-pinyin';
  transcription.textContent = pinyin;
  const detail = document.createElement('p');
  detail.textContent = reading;
  const meaning = document.createElement('p');
  meaning.className = 'card-meaning';
  meaning.textContent = translation;
  const answer = document.createElement('div');
  answer.className = 'card-answer';
  answer.setAttribute('role', 'status');
  answer.append(detail, meaning);
  const illustration = document.createElement('span');
  const specific = topic === 'food' ? foodScenes.indexOf(chinese) : -1;
  const legacy = legacyScenes.indexOf(id);
  if (specific >= 0 || legacy >= 0) {
    const index = specific >= 0 ? specific % 16 : legacy;
    illustration.className = 'word-scene';
    if (specific >= 0) illustration.style.backgroundImage = "url('./food-art-" + (Math.floor(specific / 16) + 1) + ".png')";
    illustration.style.backgroundPosition = (index % 4 * 100 / 3) + '% ' + (Math.floor(index / 4) * 100 / 3) + '%';
  } else {
    illustration.className = 'postal-art card-topic-art art-' + topic;
  }
  illustration.setAttribute('aria-hidden', 'true');
  prompt.insertBefore(transcription, prompt.lastChild);
  prompt.append(answer);
  card.append(illustration);
  return card;
}
const cardGuideStates = {
  question: ['Вспомни значение', 'Посмотри на слово, послушай произношение и попробуй вспомнить перевод.', 'mark-thinking.webp'],
  answer: ['Как хорошо ты помнишь?', 'Выбери, насколько легко удалось вспомнить перевод.', 'mark-pointing.webp'],
  summary: ['Почта доставлена!', 'Отличная работа!', 'mark-postmark.webp'],
  empty: ['На сегодня всё!', 'Можно применить знакомые слова в диалоге.', 'mark-postmark.webp'],
};
function updateCardGuide(state) {
  const [title, text, image] = cardGuideStates[state];
  byId('cards').dataset.state = state;
  byId('cardGuideTitle').textContent = title;
  byId('cardGuideText').textContent = text;
  const art = './cards-redesign-art/' + image;
  if (byId('cardGuideArt').getAttribute('src') !== art) byId('cardGuideArt').setAttribute('src', art);
}
function reviewPlan(rating, now) {
  const { id } = cardSession.queue[cardIndex];
  const shortReviews = cardSession.queue.slice(0, cardIndex).filter(entry => entry.id === id && entry.short).length;
  return planCardReview(memoryCards[id], marks.get(id), legacyDates[id], rating, now, shortReviews);
}
function updateCardControls() {
  const { queue, size } = cardSession;
  const entry = queue[cardIndex];
  const position = queue.slice(0, cardIndex + 1).filter(item => !item.repeat).length;
  byId('cardPosition').textContent = (entry.repeat ? 'Повторение · ' : '') + position + ' из ' + size;
  updateCardGuide(entry.shown ? 'answer' : 'question');
  byId('cardMeter').max = size;
  byId('cardMeter').value = position;
  byId('previous').disabled = cardIndex === 0;
  byId('next').hidden = !entry.rating;
  byId('next').textContent = cardIndex === queue.length - 1 ? 'Завершить урок' : 'Дальше ›';
  byId('showCardAnswer').hidden = Boolean(entry.shown);
  byId('cardGrades').hidden = !entry.shown || Boolean(entry.rating);
  byId('finishCardPractice').hidden = !entry.repeat || queue.some(item => !item.repeat && !item.rating);
  if (!byId('cardGrades').hidden) {
    const now = new Date();
    for (const [, hint, value] of ratings) {
      const plan = reviewPlan(value, now);
      byId(hint).textContent = plan.repeat
        ? (value === 'review' ? 'Позже в уроке' : 'Скоро в уроке')
        : 'Через ' + counted(plan.days, ['день', 'дня', 'дней']);
    }
  }
}
function renderCards(focusSummary = false) {
  const pendingFlip = cardFlip;
  cardFlip = undefined;
  pendingFlip?.cancel();
  const completed = currentSet === 'daily'
    ? cardSession.day === dailyCompleted : cardSession.completed;
  const summary = completed || !cardSession.queue.length;
  byId('cardSummary').hidden = !summary;
  for (const id of ['card', 'cardControls', 'cardPosition', 'cardMeter']) byId(id).hidden = Boolean(summary);
  if (summary) {
    updateCardGuide(completed ? 'summary' : 'empty');
    byId('finishCardPractice').hidden = true;
    byId('card').replaceChildren();
    byId('cardSummaryTitle').textContent = completed ? 'Урок завершён' : 'На сегодня карточек больше нет';
    byId('cardSummaryText').textContent = 'Попробуй применить знакомые слова в диалоге.';
    if (focusSummary) byId('cardSummaryTitle').focus();
    return;
  }
  byId('card').replaceChildren(createCard());
  updateCardControls();
}
async function moveCard(direction) {
  const destination = cardIndex + direction;
  if (cardFlip || destination < 0 || destination >= cardSession.queue.length) return;
  stopAudio();
  cardIndex = destination;
  saveCardSchedule();
  const slot = byId('card');
  const previous = slot.firstElementChild;
  if (!previous || matchMedia('(prefers-reduced-motion: reduce)').matches || !slot.animate) {
    renderCards();
    focusCardAction();
    return;
  }
  const incoming = createCard();
  const rotor = document.createElement('div');
  rotor.className = 'card-rotor';
  rotor.inert = true;
  incoming.classList.add('card-opposite');
  rotor.append(previous, incoming);
  slot.append(rotor);
  const turn = direction > 0 ? -180 : 180;
  const animation = rotor.animate(
    [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(' + turn + 'deg)' }],
    { duration: 530, easing: 'cubic-bezier(.38, .1, .24, 1)', fill: 'forwards' }
  );
  cardFlip = animation;
  try {
    await animation.finished;
  } catch {
    return;
  }
  if (cardFlip !== animation) return;
  cardFlip = undefined;
  incoming.classList.remove('card-opposite');
  slot.replaceChildren(incoming);
  updateCardControls();
  focusCardAction();
}
function focusCardAction() {
  const id = !byId('showCardAnswer').hidden ? 'showCardAnswer'
    : !byId('cardGrades').hidden ? 'unknownCard' : 'next';
  byId(id).focus({ preventScroll: true });
}
function markCard(value) {
  if (cardFlip) return;
  const entry = cardSession.queue[cardIndex];
  if (!entry?.shown || entry.rating) return;
  const { id } = entry;
  const plan = reviewPlan(value, new Date());
  memoryCards[id] = plan.card;
  entry.rating = value;
  entry.short = Boolean(plan.repeat);
  if (plan.repeat) addSessionRepeat(cardSession.queue, cardIndex, value);
  marks.set(id, value);
  storeWordMarks(id, value);
  recordStudyActivity();
  clearDialogue();
  if (cardIndex < cardSession.queue.length - 1) void moveCard(1);
  else finishCardLesson();
}
byId('previous').onclick = () => void moveCard(-1);
byId('next').onclick = () => {
  if (cardIndex === cardSession.queue.length - 1) finishCardLesson();
  else void moveCard(1);
};
byId('showCardAnswer').onclick = () => {
  const entry = cardSession.queue[cardIndex];
  if (cardFlip || entry.shown) return;
  entry.shown = true;
  if (!practiceCards().has(entry.id)) {
    seenCards.add(entry.id);
    save(seenCardsKey, [...seenCards]);
  }
  saveCardSchedule();
  renderCards();
  focusCardAction();
};
function finishCardLesson() {
  if (cardFlip) return;
  saveCardSchedule();
  if (currentSet === 'daily') {
    const latest = load(progressKey, {});
    if (latest.dailyCompleted === cardSession.day || dailyCompleted === cardSession.day) {
      dailyCompleted = cardSession.day;
      renderCards(true);
      return;
    }
    dailyCompleted = cardSession.day;
    lessons = Math.max(lessons, Number(latest.lessons) || 0);
  } else {
    cardSession.completed = true;
  }
  lessons++;
  recordStudyActivity();
  saveProgress();
  renderCards(true);
}
byId('finishCardPractice').onclick = finishCardLesson;
for (const [button, , value] of ratings) byId(button).onclick = () => markCard(value);

function selectCardSet(id) {
  currentSet = id;
  byId('cardSet').value = id;
  if (id === 'daily') openDailySession();
  else {
    cardSession = newCardSession(sets[id].items);
    cardIndex = 0;
  }
}
byId('openDaily').onclick = () => selectCardSet('daily');
byId('cardSet').onchange = event => {
  selectCardSet(event.target.value);
  renderCards();
};

let scene;
const synth = window.speechSynthesis;
let playback = 0;
let wordRecording;
let dialoguePlaying = false;
let dialogueSpeechRows = [];
let highlightedSentence;
let highlightedWord;
const recordings = { '你好': './audio/hello.mp3', '火车': './audio/train.mp3' };
// Request the list early, and read it again on each click as browsers can populate it asynchronously.
synth?.getVoices();
function mandarinVoice() {
  const voices = synth?.getVoices().filter(voice => {
    const tag = voice.lang.replaceAll('_', '-');
    return /^(cmn|zh)(-|$)/i.test(tag) &&
      !/(^|-)yue(-|$)/i.test(tag) &&
      (/^cmn(-|$)/i.test(tag) || !/(^|-)(HK|MO)(-|$)/i.test(tag)) &&
      !/cantonese|粵語|粤语/i.test(voice.name);
  }) ?? [];
  const preferred = candidates => candidates.find(voice => /^(cmn|zh(?:-hans)?-cn)(-|$)/i.test(voice.lang.replaceAll('_', '-')))
    ?? candidates[0];
  return preferred(voices.filter(voice => voice.localService)) ?? preferred(voices);
}
const noMandarinVoice = 'Браузер не нашёл голос для мандаринского китайского. Попробуйте нажать «Слушать» ещё раз или добавьте китайский голос в настройках устройства.';
function speakMandarin(text, voice, rate, onError, onEnd, onBoundary, onStart) {
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    utterance.onerror = onError;
    utterance.onend = onEnd ?? null;
    utterance.onboundary = onBoundary ?? null;
    utterance.onstart = onStart ?? null;
    synth.speak(utterance);
  } catch {
    onError();
  }
}
function pronunciation(text) {
  const button = document.createElement('button');
  button.className = 'listen';
  button.textContent = 'Слушать';
  button.setAttribute('aria-label', 'Прослушать ' + text);
  button.onclick = () => {
    stopAudio();
    const status = byId('wordAudio');
    button.closest('section').prepend(status);
    if (recordings[text]) {
      const token = playback;
      wordRecording = new Audio(recordings[text]);
      wordRecording.play().then(() => recordStudyActivity()).catch(() => {
        if (token === playback) status.textContent = 'Не удалось воспроизвести запись.';
      });
      return;
    }
    const voice = mandarinVoice();
    if (!voice) {
      status.textContent = noMandarinVoice;
      return;
    }
    const token = playback;
    speakMandarin(text, voice, 0.85, () => {
      if (token === playback) status.textContent = 'Не удалось озвучить слово. Попробуйте ещё раз.';
    }, undefined, undefined, recordStudyActivity);
  };
  return button;
}

function vocabularyAudio(text) {
  const button = pronunciation(text);
  button.classList.add('word-audio-button');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l4-4v14l-4-4H4z M15 9a4 4 0 0 1 0 6 M18 6a8 8 0 0 1 0 12"/></svg>';
  return button;
}

function stopAudio() {
  wordRecording?.pause();
  wordRecording = undefined;
  byId('wordAudio').textContent = '';
  playback++;
  dialoguePlaying = false;
  clearSpeechHighlight();
  for (const part of dialogueSpeechRows.flat()) {
    part.status.textContent = '';
    part.listen.setAttribute('aria-pressed', 'false');
  }
  synth?.cancel();
  byId('stop').hidden = true;
  byId('audioStatus').textContent = '';
  byId('play').textContent = 'Слушать';
  byId('play').dataset.playState = 'idle';
}

function clearDialogue() {
  closeWordHint();
  stopAudio();
  scene = undefined;
  byId('reader').replaceChildren();
  dialogueSpeechRows = [];
  byId('result').hidden = true;
  byId('dialoguePreview').hidden = false;
  byId('dialogueSettings').hidden = false;
  byId('dialogueSettingsHeader').hidden = false;
  byId('dialogue').dataset.state = 'settings';
  byId('storyNarrator').hidden = true;
  byId('coverage').textContent = '';
  byId('play').hidden = true;
  byId('translate').hidden = true;
}

const pages = {
  learn: 'Выбирай свой маршрут обучения!', sets: 'Наборы слов', cards: 'Карточки слов', dialogue: 'Диалоги и рассказы',
  vocabulary: 'Слова', shop: 'Магазин', profile: 'Профиль',
};
let vocabularyScope;
function showPage(page, focus = true) {
  stopAudio();
  document.body.dataset.page = page;
  const inStudy = ['sets', 'cards', 'dialogue'].includes(page);
  updateTopHeader(inStudy ? 'learn' : page);
  byId('exitStudy').hidden = !inStudy;
  for (const id of Object.keys(pages)) byId(id).hidden = page !== id;
  const workspaceHeading = byId('heading');
  workspaceHeading.hidden = ['shop', 'dialogue', 'profile'].includes(page);
  workspaceHeading.textContent = pages[page];
  let heading = page === 'shop' ? byId('shopHeading')
    : page === 'dialogue' ? (byId('result').hidden ? byId('dialogueHeading') : byId('dialogueTitle')) : workspaceHeading;
  if (page === 'sets') renderLearning();
  if (page === 'cards') {
    updateCardSetOptions();
    renderCards();
  }
  if (page === 'shop') renderShop();
  if (page === 'dialogue') renderDialogueSets();
  if (page === 'vocabulary') {
    const scope = location.hash.split('/')[1];
    const nextScope = ['all', 'collection'].includes(scope) || (Object.hasOwn(sets, scope) && hasSetAccess(scope))
      ? scope : undefined;
    if (nextScope !== vocabularyScope) {
      byId('search').value = '';
      for (const button of byId('filters').querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === ''));
      }
    }
    vocabularyScope = nextScope;
    byId('vocabularyOverview').hidden = Boolean(vocabularyScope);
    byId('vocabularyDetail').hidden = !vocabularyScope || vocabularyScope === 'collection';
    byId('wordCollection').hidden = vocabularyScope !== 'collection';
    workspaceHeading.textContent = vocabularyScope === 'collection' ? 'Копилка слов'
      : vocabularyScope === 'all' ? 'Словарь' : sets[vocabularyScope]?.title ?? 'Мой словарь';
    workspaceHeading.hidden = true;
    if (vocabularyScope === 'collection') {
      heading = byId('collectionHeading');
      renderWordCollection();
    } else if (vocabularyScope) {
      heading = byId('dictionaryHeading');
      renderDictionaryHeader();
      renderVocabulary();
    }
    else {
      workspaceHeading.hidden = true;
      heading = byId('vocabularyHeading');
      renderVocabularyOverview();
    }
  }
  if (page === 'profile') {
    heading = byId('profileHeading');
    renderProfile();
  }
  document.documentElement.removeAttribute('data-legacy-scenery');
  if (focus) heading.focus({ preventScroll: ['shop', 'sets', 'cards', 'dialogue', 'vocabulary'].includes(page) });
}
const catalogItems = Object.values(sets).flatMap(set => set.items);
function renderLearning() {
  function tile(id) {
    const set = sets[id];
    const known = set.items.filter(item => marks.get(item) === 'known').length;
    const available = hasSetAccess(id);
    const row = document.createElement('li');
    row.dataset.available = available;
    const description = document.createElement('div');
    description.className = 'learn-set-details';
    const title = document.createElement('h3');
    title.textContent = set.title;
    const chinese = document.createElement('span');
    chinese.lang = 'zh-CN';
    chinese.textContent = set.chinese;
    const count = document.createElement('p');
    count.textContent = `${known} из ${set.items.length}${available ? ' изучено' : ''}`;
    description.append(title, chinese, count);
    if (available) {
      const meter = document.createElement('div');
      meter.className = 'sets-meter';
      const progress = document.createElement('progress');
      progress.max = set.items.length;
      progress.value = known;
      progress.setAttribute('aria-label', 'Изучено в наборе «' + set.title + '»');
      const percent = document.createElement('span');
      percent.textContent = Math.round(known / set.items.length * 100) + '%';
      percent.setAttribute('aria-hidden', 'true');
      meter.append(progress, percent);
      description.append(meter);
    }
    const start = document.createElement('button');
    start.type = 'button';
    start.disabled = !available;
    start.textContent = start.disabled ? 'Недоступно' : 'Учить';
    start.setAttribute('aria-label', start.textContent + ' — ' + set.title);
    start.onclick = () => {
      selectCardSet(id);
      navigateTo('cards');
    };
    description.append(start);
    row.append(renderSetArt(id, available), description);
    return row;
  }
  byId('starterSets').replaceChildren(...[...chosen].map(tile));
  byId('otherSetsTitle').textContent = promotionActive() ? 'Другие наборы' : 'Недоступные наборы';
  byId('otherSets').replaceChildren(...Object.keys(sets).filter(id => !chosen.has(id)).map(tile));
  byId('learnCatalogTotal').textContent = catalogItems.length;
  const totals = [
    ['Изучено', catalogItems.filter(id => marks.get(id) === 'known').length, 'step-book'],
    ['На повторение', catalogItems.filter(id => ['review','learning'].includes(marks.get(id))).length, 'nav-words'],
    ['Не изучено', catalogItems.filter(id => !marks.has(id)).length, 'step-envelope'],
  ];
  byId('learnTotals').replaceChildren(...totals.map(([label, value, art]) => {
    const cell = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    const count = document.createElement('dd');
    count.textContent = value;
    const illustration = document.createElement('img');
    illustration.src = './home-redesign/' + art + '.svg';
    illustration.alt = '';
    cell.append(illustration, term, count);
    return cell;
  }));
}
function renderSetArt(id, available) {
  const visual = document.createElement('div');
  visual.className = 'vocabulary-set-visual';
  visual.dataset.set = id;
  visual.setAttribute('aria-hidden', 'true');
  const pictorialTopic = ['food', 'travel', 'introduction'].includes(id);
  const art = document.createElement('img');
  art.className = 'vocabulary-set-art' + (pictorialTopic ? ' vocabulary-set-scene' : '');
  art.src = './vocabulary-art/topic-' + id + (pictorialTopic ? '.webp' : '.svg');
  if (id === 'food') art.src += '?v=2';
  art.alt = '';
  visual.append(art);
  if (id === 'travel' || id === 'introduction') {
    const decorations = document.createElement('span');
    decorations.className = 'vocabulary-set-decoration';
    const labels = id === 'travel' ? ['北京'] : ['你好!', '我很好!'];
    for (const text of labels) {
      const label = document.createElement('span');
      label.lang = 'zh-CN';
      label.textContent = text;
      decorations.append(label);
    }
    visual.append(decorations);
  }
  if (!available) {
    const lock = document.createElement('img');
    lock.className = 'vocabulary-set-lock';
    lock.src = './vocabulary-art/lock.svg';
    lock.alt = '';
    visual.append(lock);
  }
  return visual;
}
function renderVocabularyOverview() {
  function tile(id) {
    const set = sets[id];
    const available = hasSetAccess(id);
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'vocabulary-set';
    link.href = available ? '#vocabulary/' + id : '#shop';
    link.dataset.available = available;
    if (!available) link.setAttribute('aria-label', set.title + ', набор закрыт. Открыть в магазине');
    const visual = renderSetArt(id, available);
    const footer = document.createElement('div');
    footer.className = 'vocabulary-set-footer';
    const title = document.createElement('strong');
    title.textContent = set.title;
    const caption = document.createElement('span');
    caption.className = 'vocabulary-set-status';
    const meter = document.createElement('div');
    meter.className = 'vocabulary-set-meter';
    if (available) {
      const known = set.items.filter(item => marks.get(item) === 'known').length;
      const progress = document.createElement('progress');
      progress.max = set.items.length;
      progress.value = known;
      progress.setAttribute('aria-label', 'Изучено в наборе «' + set.title + '»');
      caption.textContent = 'Изучено: ' + known + ' из ' + set.items.length;
      const percent = document.createElement('span');
      percent.textContent = Math.round(known / set.items.length * 100) + '%';
      percent.setAttribute('aria-hidden', 'true');
      meter.append(progress, percent);
    } else {
      caption.textContent = 'Набор закрыт';
      const track = document.createElement('span');
      track.className = 'vocabulary-set-track';
      track.setAttribute('aria-hidden', 'true');
      meter.append(track);
    }
    footer.append(title, caption, meter);
    link.append(visual, footer);
    row.append(link);
    return row;
  }
  const ids = Object.keys(sets);
  const locked = ids.filter(id => !hasSetAccess(id));
  const owned = ids.filter(hasSetAccess);
  byId('ownedWordSets').replaceChildren(...owned.map(tile));
  byId('lockedWordSets').replaceChildren(...locked.map(tile));
  byId('lockedWordSets').hidden = !locked.length;
  const items = new Set(owned.flatMap(id => sets[id].items));
  const known = [...items].filter(id => marks.get(id) === 'known').length;
  byId('vocabularyKnown').textContent = counted(known, ['слово', 'слова', 'слов']);
  byId('vocabularyRemaining').textContent = counted(items.size - known, ['слово', 'слова', 'слов']);
}
function updateDictionaryProgress(id, current, total) {
    const progress = byId(id);
    const percent = total ? Math.round(current / total * 100) : 0;
    progress.setAttribute('aria-valuemax', String(total));
    progress.setAttribute('aria-valuenow', String(current));
    progress.setAttribute('aria-valuetext', current + ' из ' + total);
    progress.firstElementChild.style.width = (total ? current / total * 100 : 0) + '%';
    return percent;
}
function renderDictionaryHeader() {
    const set = sets[vocabularyScope];
    byId('dictionaryTitle').textContent = set?.title ?? 'Словарь';
    byId('dictionaryChinese').textContent = set?.chinese ?? '';
    const art = byId('dictionaryArt');
    if (art.dataset.scope === vocabularyScope) return;
    art.dataset.scope = vocabularyScope;
    if (set) art.replaceChildren(renderSetArt(vocabularyScope, true));
    else {
      const image = document.createElement('img');
      image.src = './vocabulary-art/dictionary-route.webp';
      image.alt = '';
      image.width = 900;
      image.height = 414;
      art.replaceChildren(image);
    }
}
function syncDictionarySummary(availableItems) {
    const count = availableItems.filter(item => marks.get(item) === 'known').length;
    byId('filters').querySelector('[data-filter="known"]').textContent = 'Изученные (' + count + ')';
    byId('dictionaryKnown').textContent = 'Изучено ' + count + ' из ' + availableItems.length;
    byId('dictionaryPercent').textContent = updateDictionaryProgress('dictionaryProgress', count, availableItems.length) + '%';
}
function renderVocabulary() {
    const query = byId('search').value.trim().toLocaleLowerCase();
    const filter = byId('filters').querySelector('[aria-pressed="true"]').dataset.filter;
    const availableItems = vocabularyScope === 'all'
      ? Object.keys(sets).filter(hasSetAccess).flatMap(id => sets[id].items)
      : sets[vocabularyScope].items;
    syncDictionarySummary(availableItems);
    byId('wordList').replaceChildren(...availableItems.filter(item => (!filter || marks.get(item) === filter) &&
        words[item].join(' ').toLocaleLowerCase().includes(query)).map(item => {
        const row = document.createElement('li');
        const hanzi = document.createElement('strong');
        hanzi.lang = 'zh-CN';
        hanzi.className = 'dictionary-hanzi';
        hanzi.textContent = words[item][0];
        const pinyin = document.createElement('span');
        pinyin.className = 'dictionary-pinyin';
        pinyin.textContent = words[item][1];
        const reading = document.createElement('span');
        reading.className = 'dictionary-reading';
        reading.textContent = words[item][2];
        const meaning = document.createElement('span');
        meaning.className = 'dictionary-meaning';
        meaning.textContent = words[item][3];
        const rating = document.createElement('select');
        const control = document.createElement('div');
        control.className = 'rating-control';
        const result = document.createElement('span');
        result.className = 'rating-result';
        result.setAttribute('aria-hidden', 'true');
        rating.setAttribute('aria-label', 'Знание слова ' + words[item][0]);
        for (const [value,label] of [['','Без оценки'],['review','Сложно'],['learning','Учу'],['known','Знаю']]) rating.add(new Option(label,value));
        rating.value = marks.get(item) ?? '';
        const showRating = () => {
          result.textContent = rating.selectedOptions[0].textContent;
          result.dataset.rating = rating.value;
          control.dataset.rating = rating.value;
        };
        showRating();
        control.append(result, rating);
        rating.onchange = () => {
          if (rating.value) marks.set(item,rating.value);
          else marks.delete(item);
          storeWordMarks(item, rating.value);
          if (rating.value) recordStudyActivity();
          clearDialogue();
          if (filter) {
            renderVocabulary();
            byId('filters').querySelector('[aria-pressed="true"]').focus();
          } else {
            showRating();
            syncDictionarySummary(availableItems);
          }
        };
        row.append(hanzi, pinyin, reading, vocabularyAudio(words[item][0]), meaning, control);
        return row;
      }));
    byId('noWords').hidden = byId('wordList').childElementCount > 0;
}
byId('search').oninput = renderVocabulary;
for (const button of byId('filters').querySelectorAll('button')) {
  button.onclick = () => {
    for (const option of byId('filters').querySelectorAll('button')) {
      option.setAttribute('aria-pressed', option === button);
    }
    renderVocabulary();
  };
}
const storedName = load(profileNameKey, '');
let profileName = typeof storedName === 'string' ? storedName.trim().slice(0, 40) : '';
const profileAvatars = new Map([
  ['mark', 'Марк'], ['listen', 'Марк в наушниках'], ['microphone', 'Марк с микрофоном'],
  ['thinking', 'Марк задумчивый'], ['happy', 'Марк радостный'], ['barista', 'Марк-бариста'],
  ['raincoat', 'Марк в дождевике'], ['detective', 'Марк-сыщик'], ['winter', 'Марк в зимнем шарфе'],
]);
const savedAvatar = load(profileAvatarKey, 'mark');
let selectedAvatar = profileAvatars.has(savedAvatar) ? savedAvatar : 'mark';
const avatarPath = id => id === 'mark' ? './home-redesign/brand-mark-bust.webp' : `./profile-redesign-art/avatar-${id}.webp?v=2`;
function renderAvatar() {
  for (const id of ['headerAvatar', 'profileAvatar']) {
    const image = byId(id);
    image.src = avatarPath(selectedAvatar);
    image.dataset.avatar = selectedAvatar;
  }
}
renderAvatar();
const avatarDialog = byId('profileAvatarDialog');
const avatarForm = byId('profileAvatarForm');
let avatarOptionsReady = false;
byId('editProfileAvatar').onclick = () => {
  if (!avatarOptionsReady) {
    for (const [id, name] of profileAvatars) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'avatar';
      input.value = id;
      const image = document.createElement('img');
      image.src = avatarPath(id);
      image.alt = '';
      image.width = image.height = 240;
      const caption = document.createElement('span');
      caption.textContent = name;
      label.append(input, image, caption);
      byId('profileAvatarOptions').append(label);
    }
    avatarOptionsReady = true;
  }
  const current = avatarForm.elements.avatar;
  current.value = selectedAvatar;
  avatarDialog.showModal();
  avatarForm.querySelector('input:checked').focus();
};
byId('cancelProfileAvatar').onclick = () => avatarDialog.close();
avatarForm.onsubmit = event => {
  event.preventDefault();
  const choice = new FormData(avatarForm).get('avatar');
  if (!profileAvatars.has(choice)) return;
  selectedAvatar = choice;
  save(profileAvatarKey, choice);
  renderAvatar();
  avatarDialog.close();
};
function editName(edit) {
  byId('profileNameDisplay').hidden = edit;
  byId('profileNameForm').hidden = !edit;
  if (edit) {
    const input = byId('profileNameInput');
    input.value = profileName;
    input.setCustomValidity('');
    input.focus();
    input.select();
  } else {
    byId('profileName').textContent = profileName || 'Ученик';
    byId('editProfileName').focus();
  }
}
byId('editProfileName').onclick = () => editName(true);
byId('cancelProfileName').onclick = () => editName(false);
byId('profileNameInput').oninput = event => event.target.setCustomValidity('');
byId('profileNameForm').onsubmit = event => {
  event.preventDefault();
  const input = byId('profileNameInput');
  const name = input.value.trim();
  if (!name) {
    input.setCustomValidity('Введите имя.');
    input.reportValidity();
    return;
  }
  profileName = name;
  save(profileNameKey, name);
  editName(false);
};

let profileMonthOffset = 0;
const profileDayLabels = {
  studied: 'были занятия', missed: 'день пропущен', today: 'занятий пока нет', future: 'будущий день',
};
function renderProfileCalendar(today = studyDate()) {
  const { label, days } = studyMonth(today, profileMonthOffset, studyDays);
  byId('profileMonth').textContent = label[0].toUpperCase() + label.slice(1).replace(/\sг\.$/, '');
  byId('profileNextMonth').disabled = profileMonthOffset === 0;
  const weeks = document.createDocumentFragment();
  for (let offset = 0; offset < days.length; offset += 7) {
    const row = document.createElement('tr');
    for (const day of days.slice(offset, offset + 7)) {
      const cell = document.createElement('td');
      if (day) {
        const date = document.createElement('time');
        const description = day.label + ' · ' + profileDayLabels[day.state];
        date.dateTime = day.key;
        date.textContent = day.number;
        date.className = 'profile-day';
        date.dataset.state = day.state;
        date.setAttribute('aria-label', description);
        date.title = description;
        if (day.today) date.setAttribute('aria-current', 'date');
        cell.append(date);
      }
      row.append(cell);
    }
    weeks.append(row);
  }
  byId('profileDays').replaceChildren(weeks);
}
byId('profilePrevMonth').onclick = () => { profileMonthOffset--; renderProfileCalendar(); };
byId('profileNextMonth').onclick = () => {
  if (profileMonthOffset < 0) profileMonthOffset++;
  renderProfileCalendar();
  if (!profileMonthOffset) byId('profilePrevMonth').focus();
};

const profileNumber = new Intl.NumberFormat('ru');
function renderProfile() {
  const today = studyDate();
  const { canRedeem } = freePracticeStatus(chosen, rewardSet, knownWords(), seenBankWords, learnedBankWords);
  byId('setRewardLink').hidden = !canRedeem;
  const practicedSets = Object.entries(sets).filter(([id, set]) =>
    set.items.some(word => masteredWords.has(word)) || [...masteredWords].some(word => word.startsWith(id + ':'))).length;
  const { xp, level, title, streak, achievements } = profileProgress({
    mastered: masteredWords.size, lessons, texts, studyDays, practicedSets,
  }, today);
  byId('profileName').textContent = profileName || 'Ученик';
  byId('profileRank').textContent = title + ' (ур.\u00a0' + level + ')';
  byId('profileLessons').textContent = profileNumber.format(lessons);
  byId('profileTexts').textContent = profileNumber.format(texts);
  byId('profileWords').textContent = profileNumber.format(knownWords().size);
  byId('profileXP').textContent = profileNumber.format(xp);
  byId('profileXP').setAttribute('aria-label', profileNumber.format(xp) + ' XP');
  byId('profileStreak').textContent = profileNumber.format(streak);
  byId('profileStreak').dataset.long = streak >= 100;
  byId('profileStreakFlame').dataset.active = streak > 0;
  byId('profileStreakCaption').textContent = counted(streak, ['день', 'дня', 'дней']).split(' ')[1];
  const stage = streakStage(streak);
  byId('profileStreakArt').src = './profile-redesign-art/streak-' + stage.art + '.webp';
  byId('profileStreakMessage').textContent = stage.message;
  renderProfileCalendar(today);
  byId('profileAwards').replaceChildren(...achievements.map(([id, name, requirement, earned]) => {
    const item = document.createElement('li');
    item.title = name + ' · ' + (earned ? 'Получена' : requirement);
    const mark = document.createElement('img');
    mark.src = './profile-art/00-reward-' + id + (earned ? '' : '-locked') + '.svg?v=' + (id === 'words-100-mark' ? '3' : '2');
    mark.alt = '';
    mark.width = 144;
    mark.height = 184;
    const caption = document.createElement('strong');
    caption.textContent = name;
    const status = document.createElement('span');
    status.textContent = earned ? 'Получена' : requirement;
    item.append(mark, caption, status);
    return item;
  }));
  byId('setStats').replaceChildren(...Object.entries(sets).map(([id, { title, items }]) => {
    const available = hasSetAccess(id);
    const count = items.filter(item => marks.get(item) === 'known').length;
    const row = document.createElement('li');
    row.dataset.available = available;
    const icon = document.createElement('img');
    const format = ['food', 'travel', 'introduction'].includes(id) ? 'webp' : 'svg';
    icon.src = './vocabulary-art/topic-' + id + '.' + format + (id === 'food' ? '?v=2' : '');
    icon.alt = '';
    const label = document.createElement('strong');
    label.textContent = title;
    const bar = document.createElement('progress');
    bar.max = items.length;
    bar.value = count;
    bar.setAttribute('aria-label', 'Изучено в наборе «' + title + '»');
    const counter = document.createElement('span');
    counter.textContent = count + ' из ' + items.length;
    row.append(icon, label, bar, counter);
    if (!available) {
      const lock = document.createElement('img');
      lock.className = 'profile-set-lock';
      lock.src = './vocabulary-art/lock.svg';
      lock.alt = 'Набор закрыт';
      row.append(lock);
    }
    return row;
  }));
}

for (const button of document.querySelectorAll('[data-page]')) {
  button.onclick = () => navigateTo(button.dataset.page);
}
const dialogueLength = byId('dialogueLength');
for (const { label, turns } of dialogueLengths) {
  dialogueLength.add(new Option(label + ' · ' + turns + ' реплик' + (turns === 4 ? 'и' : ''), turns));
}
dialogueLength.value = '4';
const dialogueSettings = byId('settings');
const dialogueThemes = [
  ['', 'Любая', ['./dialogue-redesign-art/topic-any.svg']],
  ['post', 'На почте', ['./home-art/letter.svg']],
  ['food', 'В кафе', ['./dialogue-redesign-art/topic-cafe.svg']],
  ['travel', 'Путешествие', ['./dialogue-redesign-art/topic-travel.svg']],
  ['introduction', 'Знакомство', ['./home-redesign/kitten-otlichnik.webp', './home-redesign/kitten-pushinka.webp']],
  ['shopping', sets.shopping.title, ['./vocabulary-art/topic-shopping.svg']],
  ['numbers', sets.numbers.title, ['./dialogue-redesign-art/topic-numbers.svg']],
  ['time', sets.time.title, ['./vocabulary-art/topic-time.svg']],
];
byId('dialogueTopics').replaceChildren(...dialogueThemes.map(([id, title, icon]) => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'textTopic';
  input.value = id;
  input.checked = !id;
  const art = document.createElement('span');
  art.className = 'dialogue-topic-art';
  for (const src of icon) {
    const image = document.createElement('img');
    image.src = src;
    image.alt = '';
    art.append(image);
  }
  const text = document.createElement('span');
  text.textContent = title;
  label.append(input, art, text);
  return label;
}));
const dialogueSets = byId('dialogueSets');
const dialogueSetOptions = byId('dialogueSetOptions');
function selectedDialogueTopics() {
  if (dialogueSettings.elements.dialogueSource.value === 'all') return undefined;
  return [...dialogueSetOptions.querySelectorAll('input:checked')].map(input => input.value).filter(hasSetAccess);
}
function updateDialogueSource() {
  const topics = selectedDialogueTopics();
  dialogueSets.hidden = topics === undefined;
  dialogueSets.disabled = dialogueSets.hidden;
  byId('generate').disabled = topics?.length === 0;
  const count = dialogueVocabulary(practiceCards(), topics).size + (topics ? 0 : storedBankWords(seenBankKey).size);
  byId('progress').textContent = 'Слов для практики: ' + count;
  byId('dialogueGenerationStatus').hidden = true;
}
function renderDialogueSets() {
  const previous = new Set([...dialogueSetOptions.querySelectorAll('input:checked')].map(input => input.value));
  const practiced = practiceCards();
  dialogueSetOptions.replaceChildren(...Object.entries(sets).filter(([id]) => hasSetAccess(id)).map(([id, set]) => {
    const option = document.createElement('input');
    option.type = 'checkbox';
    option.value = id;
    option.checked = previous.has(id);
    const label = document.createElement('label');
    const count = set.items.filter(item => practiced.has(item)).length;
    label.append(option, set.title + ' · ' + count + ' из ' + set.items.length);
    return label;
  }));
  updateDialogueSource();
  updateDialogueFormat();
}
function updateDialogueFormat() {
  const isStory = dialogueSettings.elements.textFormat.value === 'story';
  const { strict } = freePracticeStatus(chosen, rewardSet, masteredWords, seenBankWords, learnedBankWords);
  byId('dialogueDifficultyControl').hidden = strict;
  byId('targetControl').hidden = byId('maximizeFamiliar').checked;
  byId('dialogueGenerationStatus').hidden = true;
  dialogueLength.disabled = isStory;
  byId('dialogueLengthControl').hidden = isStory;
}
dialogueSettings.addEventListener('change', event => {
  if (event.target.name === 'dialogueSource' || dialogueSets.contains(event.target)) updateDialogueSource();
  if (event.target.name === 'textFormat' || event.target.id === 'maximizeFamiliar') updateDialogueFormat();
  if (event.target.name === 'textTopic' || event.target === dialogueLength) byId('dialogueGenerationStatus').hidden = true;
});
byId('target').oninput = () => {
  const value = byId('target').value + '%';
  byId('goal').value = value;
  byId('target').style.setProperty('--target-fill', value);
  byId('dialogueGenerationStatus').hidden = true;
};
byId('target').oninput();
updateDialogueFormat();
const segmentsZh = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-CN', { granularity: 'sentence' }) : null;
const segmentsRu = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ru', { granularity: 'sentence' }) : null;
function sentences(text, segmenter) {
  if (segmenter) return [...segmenter.segment(text)];
  return [...text.matchAll(/[^。！？.!?]+[。！？.!?]*|[。！？.!?]+/g)]
    .map(match => ({ segment: match[0], index: match.index }));
}
function clearSpeechHighlight() {
  highlightedSentence?.classList.remove('is-speaking');
  highlightedWord?.classList.remove('is-spoken-word');
  highlightedSentence = undefined;
  highlightedWord = undefined;
}
function highlightSpeech(parts, charIndex, wordBoundary) {
  const part = parts.find(({ index, text }) => charIndex >= index && charIndex < index + text.length);
  const word = wordBoundary ? part?.words.find(({ index, end }) =>
    charIndex - part.index >= index && charIndex - part.index < end) : undefined;
  if (part?.element === highlightedSentence && word?.element === highlightedWord) return;
  clearSpeechHighlight();
  highlightedSentence = part?.element;
  highlightedWord = word?.element;
  highlightedSentence?.classList.add('is-speaking');
  highlightedWord?.classList.add('is-spoken-word');
}
function speakDialogueText(text, parts, voice, onError, onEnd) {
  const token = playback;
  speakMandarin(text, voice, Number(byId('dialogueRate').value), onError, onEnd, event => {
    if (token === playback) highlightSpeech(parts, event.charIndex, event.name === 'word');
  }, () => {
    if (token !== playback) return;
    highlightSpeech(parts, 0, false);
    recordStudyActivity();
  });
}
function updateDialogueSpeedIcon() {
  byId('dialogueSpeedIcon').src = byId('dialogueRate').value === '1'
    ? './dialogue-art/rabbit-icon.svg' : './dialogue-art/turtle-icon.svg';
  for (const button of document.querySelectorAll('[data-dialogue-rate]')) {
    button.setAttribute('aria-pressed', String(button.dataset.dialogueRate === byId('dialogueRate').value));
  }
}
byId('dialogueRate').onchange = updateDialogueSpeedIcon;
for (const button of document.querySelectorAll('[data-dialogue-rate]')) button.onclick = () => {
  byId('dialogueRate').value = button.dataset.dialogueRate;
  updateDialogueSpeedIcon();
};
updateDialogueSpeedIcon();

function setSentenceTranslation(part, visible) {
  part.translation.hidden = !visible;
  part.translate.setAttribute('aria-expanded', String(visible));
  part.translate.textContent = visible ? 'Скрыть перевод' : 'Перевод';
}
function updateTranslationButton() {
  const allShown = dialogueSpeechRows.flat().every(part => !part.translation.hidden);
  byId('translate').setAttribute('aria-expanded', String(allShown));
  byId('translate').textContent = allShown ? 'Скрыть перевод' : 'Показать перевод';
}
function showTranslation(visible) {
  dialogueSpeechRows.flat().forEach(part => setSentenceTranslation(part, visible));
  updateTranslationButton();
}
function playSentence(part) {
  const alreadySpeaking = part.listen.getAttribute('aria-pressed') === 'true';
  stopAudio();
  if (alreadySpeaking) return;
  const voice = mandarinVoice();
  if (!voice) {
    part.status.textContent = noMandarinVoice;
    return;
  }
  const token = playback;
  part.listen.setAttribute('aria-pressed', 'true');
  const finish = () => {
    if (token !== playback) return;
    clearSpeechHighlight();
    part.listen.setAttribute('aria-pressed', 'false');
  };
  speakDialogueText(part.text, [{ ...part, index: 0 }], voice, () => {
    if (token !== playback) return;
    finish();
    part.status.textContent = 'Не удалось озвучить предложение. Попробуйте ещё раз.';
  }, finish);
}
const wordHint = byId('dialogueWordHint');
let wordHighlightEnabled = Boolean(load('kotopochta-highlight-dialogue', false));
function renderWordHighlight() {
  byId('reader').toggleAttribute('data-highlight-words', wordHighlightEnabled);
  byId('highlightDialogueWords').setAttribute('aria-pressed', String(wordHighlightEnabled));
  for (const word of byId('reader').querySelectorAll('.dialogue-lexeme')) {
    word.tabIndex = wordHighlightEnabled || word.classList.contains('dialogue-bank-word') ? 0 : -1;
  }
}
byId('highlightDialogueWords').onclick = () => {
  wordHighlightEnabled = !wordHighlightEnabled;
  save('kotopochta-highlight-dialogue', wordHighlightEnabled);
  closeWordHint();
  renderWordHighlight();
};
renderWordHighlight();
let wordHintAnchor;
let wordHintTimer;
function closeWordHint() {
  clearTimeout(wordHintTimer);
  wordHint.hidden = true;
  wordHintAnchor?.setAttribute('aria-expanded', 'false');
  wordHintAnchor = undefined;
}
function showWordHint(anchor, definition, familiar) {
  closeWordHint();
  wordHintAnchor = anchor;
  anchor.setAttribute('aria-expanded', 'true');
  const text = document.createElement('span');
  text.textContent = [definition?.ru ?? 'Значение смотри в переводе реплики', definition?.pinyin, definition?.reading]
    .filter(Boolean).join(' · ');
  wordHint.replaceChildren(text);
  if (bankWords.has(definition?.id)) {
    const position = [...seenBankWords].indexOf(definition.id) + 1;
    if (position) {
      const progress = document.createElement('small');
      progress.textContent = 'Слово ' + position + ' из ' + freeWordLimit;
      wordHint.append(progress);
    }
    const remember = document.createElement('button');
    remember.type = 'button';
    const update = () => {
      remember.textContent = savedBankWords.has(definition.id) ? 'В копилке' : 'Запомнил';
      remember.disabled = savedBankWords.has(definition.id);
    };
    update();
    remember.onclick = () => {
      for (const id of storedBankWords(learnedBankKey)) learnedBankWords.add(id);
      learnedBankWords.add(definition.id);
      save(learnedBankKey, [...learnedBankWords]);
      const outcome = rememberBankWord(savedBankWords, definition.id);
      if (outcome === 'full') {
        remember.textContent = 'Запомнено, копилка заполнена';
        remember.disabled = true;
        return;
      }
      save(wordCollectionKey, [...savedBankWords]);
      for (const button of byId('reader').querySelectorAll('[data-lexeme]')) {
        if (button.dataset.lexeme === definition.id) button.dataset.knowledge = 'known';
      }
      refreshDialogueCoverage();
      update();
    };
    wordHint.append(remember);
  }
  wordHint.dataset.knowledge = familiar ? 'known' : 'unknown';
  wordHint.hidden = false;
  const box = anchor.getBoundingClientRect();
  const width = wordHint.offsetWidth;
  wordHint.style.left = Math.max(8, Math.min(box.left, innerWidth - width - 8)) + 'px';
  const height = wordHint.offsetHeight;
  wordHint.style.top = (box.bottom + height + 10 <= innerHeight ? box.bottom + 5 :
    Math.max(8, box.top - height - 5)) + 'px';
}
document.addEventListener('pointerdown', event => {
  if (wordHintAnchor && !wordHint.contains(event.target) && !wordHintAnchor.contains(event.target)) closeWordHint();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && wordHintAnchor) {
    const anchor = wordHintAnchor;
    closeWordHint();
    anchor.focus();
    closeWordHint();
  }
});
document.addEventListener('focusin', event => {
  if (wordHintAnchor && event.target !== wordHintAnchor && !wordHint.contains(event.target)) closeWordHint();
});
window.addEventListener('scroll', closeWordHint, { passive: true });
window.addEventListener('resize', closeWordHint);
wordHint.onpointerenter = () => clearTimeout(wordHintTimer);
wordHint.onpointerleave = event => {
  if (event.pointerType === 'mouse' && event.relatedTarget !== wordHintAnchor) wordHintTimer = setTimeout(closeWordHint, 180);
};

function renderSentence({ segment: text, index }, translated, id, tokens) {
  const element = document.createElement('div');
  element.className = 'dialogue-sentence';
  const chinese = document.createElement('p');
  chinese.className = 'sentence-text';
  chinese.lang = 'zh-CN';
  const words = [];
  for (const token of tokens) {
    const start = Math.max(0, token.start - index);
    const end = Math.min(text.length, token.end - index);
    if (start >= end) continue;
    const value = text.slice(start, end);
    if (token.kind !== 'content' || token.start < index || token.end > index + text.length) {
      chinese.append(value);
      continue;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dialogue-lexeme';
    const isBank = bankWords.has(token.definition?.id);
    if (isBank) button.classList.add('dialogue-bank-word');
    button.textContent = value;
    button.dataset.knowledge = token.familiar ? 'known' : 'unknown';
    if (token.definition?.id) button.dataset.lexeme = token.definition.id;
    button.tabIndex = isBank || wordHighlightEnabled ? 0 : -1;
    button.setAttribute('aria-controls', 'dialogueWordHint');
    button.setAttribute('aria-expanded', 'false');
    const open = () => {
      if (wordHighlightEnabled || isBank) showWordHint(button, token.definition, button.dataset.knowledge === 'known');
    };
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') open();
    });
    button.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && wordHintAnchor === button && !wordHint.contains(event.relatedTarget) &&
        !button.matches(':focus-visible')) wordHintTimer = setTimeout(closeWordHint, 180);
    });
    button.onclick = open;
    button.onfocus = () => { if (button.matches(':focus-visible')) open(); };
    chinese.append(button);
    words.push({ index: start, end, element: button });
  }
  const translation = document.createElement('p');
  translation.className = 'translation';
  translation.id = id;
  translation.textContent = translated;
  const actions = document.createElement('div');
  actions.className = 'sentence-actions';
  const translate = document.createElement('button');
  translate.type = 'button';
  translate.setAttribute('aria-controls', id);
  const listen = document.createElement('button');
  listen.type = 'button';
  listen.className = 'sentence-listen';
  listen.textContent = 'Слушать';
  listen.setAttribute('aria-pressed', 'false');
  const status = document.createElement('p');
  status.className = 'sentence-status';
  status.setAttribute('role', 'status');
  const part = { index, text, element, words, translate, translation, listen, status };
  setSentenceTranslation(part, false);
  translate.onclick = () => {
    setSentenceTranslation(part, translation.hidden);
    if (!translation.hidden) recordStudyActivity();
    updateTranslationButton();
  };
  listen.onclick = () => playSentence(part);
  actions.append(listen, translate);
  element.append(chinese, actions, translation, status);
  return part;
}
byId('translate').onclick = () => {
  const reveal = byId('translate').getAttribute('aria-expanded') !== 'true';
  showTranslation(reveal);
  if (reveal) recordStudyActivity();
};
function refreshDialogueCoverage() {
  if (!scene) return;
  const tokens = scene.lines.flatMap(line => line.tokens).filter(token => token.kind === 'content');
  const familiar = tokens.filter(token => token.familiar || learnedBankWords.has(token.definition?.id));
  const actual = tokens.length ? Math.floor(100 * familiar.length / tokens.length) : 0;
  byId('dialogueCoverageText').textContent = 'Уже встречались: ' + actual + '% (' + familiar.length + ' из ' + tokens.length + ')';
  byId('dialogueCoverageMeter').value = actual;
  const distinct = byId('dialogueCoverageDistinct');
  if (distinct) distinct.textContent = 'Разных слов и фраз для практики: ' +
    new Set(familiar.map(token => token.familiarId ?? token.definition?.id)).size;
}
dialogueSettings.onsubmit = event => {
  event.preventDefault();
  const topics = selectedDialogueTopics();
  if (topics?.length === 0) {
    renderDialogueSets();
    return;
  }
  stopAudio();
  closeWordHint();
  const isStory = dialogueSettings.elements.textFormat.value === 'story';
  for (const id of storedBankWords(seenBankKey)) seenBankWords.add(id);
  for (const id of storedBankWords(learnedBankKey)) learnedBankWords.add(id);
  const { strict, wordIds } = freePracticeStatus(chosen, rewardSet, masteredWords, seenBankWords, learnedBankWords);
  const familiar = strict ? wordIds : practiceCards();
  const reviewWords = new Map([...dialogueVocabulary(familiar, topics)].filter(id => marks.get(id) !== 'known')
    .map(id => [id, marks.get(id) === 'review' ? 2 : 1]));
  for (const id of seenBankWords) {
    if (!learnedBankWords.has(id)) reviewWords.set(id, 1);
  }
  const topic = dialogueSettings.elements.textTopic.value;
  const target = strict ? 100 : byId('maximizeFamiliar').checked ? null : byId('target').valueAsNumber;
  const encounters = load(bankEncountersKey, {});
  const options = { saved: seenBankWords, seen: seenBankWords, history: load(scenarioHistoryKey, scenarioHistory),
    strict, previous: previousDialogue, anyTopic: !topic, reviewWords, encounters };
  scene = isStory ? assembleStory(familiar, target, topics, topic, options)
    : assembleDialogue(familiar, target, Number(dialogueLength.value), topics, topic, options);
  const status = byId('dialogueGenerationStatus');
  status.hidden = Boolean(scene);
  if (!scene) {
    status.textContent = isStory
      ? 'Пока не получается собрать рассказ из слов, которые тебе встречались. Попробуй другую тему или потренируй ещё карточки.'
      : 'Пока не получается собрать диалог из слов, которые тебе встречались. Попробуй короткий диалог, другую тему или потренируй ещё карточки.';
    return;
  }
  for (const id of shownBankIds(scene.lines)) {
    encounters[id] = Math.min(2, (encounters[id] ?? Number(seenBankWords.has(id))) + 1);
    seenBankWords.add(id);
  }
  save(bankEncountersKey, encounters);
  save(seenBankKey, [...seenBankWords]);
  const format = isStory ? 'story' : 'dialogue';
  scenarioHistory = recordScenario(options.history, format, scene.topic, scene.id);
  if (!topic) scenarioHistory = recordScenario(scenarioHistory, format, 'any', scene.topic);
  save(scenarioHistoryKey, scenarioHistory);
  if (!isStory) previousDialogue = scene.signature;
  recordStudyActivity();
  byId('dialoguePreview').hidden = true;
  byId('dialogueSettings').hidden = true;
  byId('dialogueSettingsHeader').hidden = true;
  byId('result').hidden = false;
  byId('dialogue').dataset.state = 'reader';
  byId('result').dataset.format = isStory ? 'story' : 'dialogue';
  byId('storyNarrator').hidden = !isStory;
  byId('dialogueTitle').textContent = (isStory ? 'Рассказ: ' : 'Диалог: ') + scene.title;
  const primary = document.createElement('div');
  primary.className = 'dialogue-coverage-main';
  const coverageText = document.createElement('span');
  coverageText.id = 'dialogueCoverageText';
  const meter = document.createElement('progress');
  meter.id = 'dialogueCoverageMeter';
  meter.max = 100; meter.setAttribute('aria-label', 'Доля уже встречавшейся лексики');
  primary.append(coverageText, meter);
  byId('coverage').replaceChildren(primary);
  if (!isStory || target !== null) {
    const extras = document.createElement('div'); extras.className = 'dialogue-coverage-extra';
    if (!isStory) {
      const item = document.createElement('span'); item.id = 'dialogueCoverageDistinct'; extras.append(item);
    }
    if (target !== null) {
      const item = document.createElement('span'); item.textContent = 'Цель: ' + target + '%'; extras.append(item);
    }
    byId('coverage').append(extras);
  }
  refreshDialogueCoverage();
  byId('play').hidden = false;
  const speakers = [...new Set(scene.lines.map(line => line.speaker))];
  dialogueSpeechRows = [];
  byId('reader').replaceChildren(...scene.lines.map((line, rowIndex) => {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Пояснение';
    const explanation = document.createElement('p');
    explanation.textContent = line.grammar;
    if (line.grammar) details.append(summary, explanation);
    const row = document.createElement('article');
    const isBao = line.speaker === 'Бао' || (line.speaker !== 'Марк' && speakers.indexOf(line.speaker) === 1);
    row.dataset.speaker = isBao ? 'bao' : 'mark';
    const portrait = document.createElement('img');
    portrait.className = 'dialogue-portrait';
    portrait.alt = '';
    portrait.src = isBao ? './dialogue-redesign-art/bao-bust.webp' : './home-redesign/brand-mark-bust.webp';
    const speakerBlock = document.createElement('div');
    speakerBlock.className = 'dialogue-speaker';
    const speakerName = document.createElement('strong'); speakerName.textContent = line.speaker;
    speakerBlock.append(portrait, speakerName);
    const number = document.createElement('span'); number.className = 'dialogue-story-number'; number.textContent = rowIndex + 1;
    const content = document.createElement('div');
    content.className = 'dialogue-line-content';
    const chinese = sentences(line.text, segmentsZh);
    const russian = sentences(line.ru, segmentsRu);
    const parts = chinese.map((sentence, index) => renderSentence(sentence,
      chinese.length === 1 ? line.ru : russian.length === chinese.length ? russian[index].segment.trim()
        : 'Перевод этого предложения пока недоступен.', 'sentence-translation-' + rowIndex + '-' + index, line.tokens));
    dialogueSpeechRows.push(parts);
    content.append(...parts.map(part => part.element));
    if (line.grammar) content.append(details);
    row.append(isStory ? number : speakerBlock, content);
    return row;
  }));
  byId('translate').hidden = false;
  showTranslation(false);
  byId('dialogueTitle').focus({ preventScroll: true });
  window.scrollTo(0, 0);
};
byId('newDialogue').onclick = () => {
  clearDialogue();
  byId('dialogueHeading').focus({ preventScroll: true });
  window.scrollTo(0, 0);
};
byId('finishText').onclick = () => {
  if (!scene) return;
  texts++;
  recordStudyActivity();
  saveProgress();
  clearDialogue();
  navigateTo('profile');
};

byId('play').onclick = () => {
  if (!scene) return;
  if (dialoguePlaying) {
    if (synth.paused) {
      synth.resume();
      byId('play').textContent = 'Пауза';
      byId('play').dataset.playState = 'playing';
    } else {
      synth.pause();
      byId('play').textContent = 'Продолжить';
      byId('play').dataset.playState = 'paused';
    }
    return;
  }
  stopAudio();
  const voice = mandarinVoice();
  if (!voice) {
    byId('audioStatus').textContent = noMandarinVoice;
    return;
  }
  const token = playback;
  const lines = scene.lines;
  dialoguePlaying = true;
  byId('stop').hidden = false;
  byId('play').textContent = 'Пауза';
  byId('play').dataset.playState = 'playing';
  function speak(index) {
    if (token !== playback) return;
    clearSpeechHighlight();
    if (index === lines.length) {
      byId('stop').hidden = true;
      byId('audioStatus').textContent = '';
      dialoguePlaying = false;
      byId('play').textContent = 'Слушать';
      byId('play').dataset.playState = 'idle';
      return;
    }
    byId('audioStatus').textContent = 'Реплика ' + (index + 1) + ' из ' + lines.length;
    speakDialogueText(lines[index].text, dialogueSpeechRows[index], voice, () => {
      if (token !== playback) return;
      stopAudio();
      byId('audioStatus').textContent = 'Не удалось озвучить реплику. Нажмите «Слушать», чтобы начать заново.';
    }, () => speak(index + 1));
  }
  speak(0);
};
byId('stop').onclick = stopAudio;
function openWorkspace(focus) {
  byId('welcome').hidden = true;
  byId('workspace').hidden = false;
  showPage(landingDestination(), focus);
}
function updateCardSetOptions() {
  const setIds = availableCardSets();
  byId('cardSet').replaceChildren(new Option('Ежедневная тренировка', 'daily'), ...setIds.map(id => new Option(sets[id].title, id)));
  if (currentSet === 'daily' || !setIds.includes(currentSet)) selectCardSet('daily');
  else byId('cardSet').value = currentSet;
}
function renderShop() {
  showShopHint();
  const savedReward = load(rewardSetKey, rewardSet);
  rewardSet = Object.hasOwn(sets, savedReward) && !chosen.has(savedReward) ? savedReward : null;
  const { canRedeem } = freePracticeStatus(chosen, rewardSet, knownWords(), seenBankWords, learnedBankWords);
  const temporaryAccess = promotionActive();
  byId('shopAccess').textContent = canRedeem ? 'Марка получена. Обменяй её на один набор.'
    : temporaryAccess ? 'До ' + promotionDate + ' — бесплатно'
    : rewardSet ? 'Марка обменяна на набор «' + sets[rewardSet].title + '».'
      : 'Пройди три стартовых набора, чтобы получить марку на четвёртый.';
  byId('shopAccess').toggleAttribute('data-promotion', canRedeem || temporaryAccess);
  const setIds = Object.keys(sets).filter(id => canRedeem ? !chosen.has(id) : !hasSetAccess(id));
  byId('shopEmpty').hidden = setIds.length > 0;
  byId('testSets').replaceChildren(...setIds.map(id => {
    const row = document.createElement('li');
    const card = document.createElement('button');
    card.className = 'shop-set';
    card.type = 'button';
    card.setAttribute('aria-haspopup', 'dialog');
    const set = sets[id];
    const art = document.createElement('img');
    art.className = 'shop-set-art';
    art.src = './shop-redesign-art/parcel-' + id + '.webp';
    art.width = 690;
    art.height = 494;
    art.alt = '';
    const title = document.createElement('strong');
    title.textContent = set.title;
    const chinese = document.createElement('span');
    chinese.className = 'shop-set-chinese';
    chinese.lang = 'zh-CN';
    chinese.textContent = set.chinese;
    const caption = document.createElement('span');
    caption.className = 'shop-set-count';
    caption.textContent = counted(set.items.length, ['слово', 'слова', 'слов']);
    const availability = document.createElement('span');
    availability.className = 'shop-availability';
    availability.textContent = canRedeem ? 'Обменять марку' : temporaryAccess ? 'Открыть бесплатно' : 'Недоступно';
    availability.toggleAttribute('data-claim', canRedeem || temporaryAccess);
    card.disabled = !canRedeem && !temporaryAccess;
    card.onclick = () => {
      if (canRedeem) {
        if (load(rewardSetKey, rewardSet)) { renderShop(); return; }
        rewardSet = id;
        save(rewardSetKey, id);
      } else {
        if (!promotionActive()) { renderShop(); return; }
        claimedSets.add(id);
        save(claimedSetsKey, [...new Set([...load(claimedSetsKey, []), id])]);
      }
      shopPackClaimed = true;
      openShopGift(set.title, canRedeem);
    };
    card.append(art, title, chinese, caption, availability);
    row.append(card);
    return row;
  }));
}
const shopFilters = byId('shopFilters');
let activeShopHint;
function showShopHint(button) {
  if (activeShopHint) {
    activeShopHint.setAttribute('aria-expanded', 'false');
    byId(activeShopHint.getAttribute('aria-controls')).hidden = true;
  }
  activeShopHint = button;
  if (button) {
    button.setAttribute('aria-expanded', 'true');
    byId(button.getAttribute('aria-controls')).hidden = false;
  }
}
for (const button of byId('shop').querySelectorAll('.shop-future')) {
  const card = button.closest('.shop-extra');
  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showShopHint(button);
  });
  card.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && activeShopHint === button && !button.matches(':focus-visible')) showShopHint();
  });
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) showShopHint(button);
  });
  button.addEventListener('blur', () => {
    if (activeShopHint === button) showShopHint();
  });
  button.addEventListener('click', () => showShopHint(activeShopHint === button ? undefined : button));
}
document.addEventListener('pointerdown', event => {
  if (activeShopHint && !activeShopHint.closest('.shop-extra').contains(event.target)) showShopHint();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && activeShopHint) showShopHint();
});
shopFilters.addEventListener('click', event => {
  const filter = event.target.closest('button')?.dataset.shopFilter;
  if (!filter) return;
  showShopHint();
  for (const button of shopFilters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.shopFilter === filter));
  }
  for (const section of byId('shop').querySelectorAll('[data-shop-section]')) {
    section.hidden = filter !== 'all' && section.dataset.shopSection !== filter;
  }
});
const shopGift = byId('shopGift');
let shopPackClaimed = false;
shopGift.addEventListener('close', () => {
  if (!shopPackClaimed) return;
  shopPackClaimed = false;
  if (location.hash !== '#shop') return;
  renderShop();
  (byId('testSets').querySelector('button') ?? byId('shopPacksHeading')).focus({ preventScroll: true });
});
function openShopGift(setTitle, redeemedStamp) {
  byId('shopGiftAccess').textContent = redeemedStamp
    ? 'Марка обменяна. Набор «' + setTitle + '» теперь доступен в «Обучении».'
    : 'Набор «' + setTitle + '» открыт бесплатно до ' + promotionDate + '. Теперь его можно найти в «Обучении».';
  shopGift.showModal();
}
byId('closeShopGift').onclick = () => shopGift.close();
byId('closeShopGiftTop').onclick = () => shopGift.close();
function updateSelection() {
  byId('selectionTotal').textContent = chosen.size + '/3';
  for (const option of byId('topics').querySelectorAll('input')) {
    option.checked = chosen.has(option.value);
    option.disabled = chosen.size === 3 && !option.checked;
  }
  for (const [index, item] of [...byId('selectionProgress').children].entries()) {
    item.toggleAttribute('data-filled', index < chosen.size);
  }
  const selected = [...chosen];
  byId('selectionSlots').replaceChildren(...Array.from({ length: 3 }, (_, index) => {
    const item = document.createElement('li');
    const id = selected[index];
    if (id) {
      item.dataset.selected = '';
      const art = renderSetArt(id, true);
      const title = document.createElement('span');
      title.textContent = sets[id].title;
      const check = document.createElement('span');
      check.className = 'welcome-slot-check';
      check.setAttribute('aria-hidden', 'true');
      item.append(art, title, check);
    } else {
      const icon = document.createElement('img');
      icon.src = './home-redesign/step-envelope.svg';
      icon.alt = '';
      const title = document.createElement('span');
      title.textContent = 'Выбери тему';
      item.append(icon, title);
    }
    return item;
  }));
  const left = 3 - chosen.size;
  byId('selectionTip').textContent = left
    ? 'Осталось выбрать ' + counted(left, ['набор', 'набора', 'наборов']) + '.'
    : 'Чтобы заменить тему, сними галочку.';
  byId('start').disabled = chosen.size !== 3;
}
if (chosen.size !== 3) {
  for (const [id, set] of Object.entries(sets)) {
    const label = document.createElement('label');
    const option = document.createElement('input');
    option.type = 'checkbox';
    option.value = id;
    option.onchange = () => {
      if (option.checked) chosen.add(id);
      else chosen.delete(id);
      updateSelection();
    };
    const art = renderSetArt(id, true);
    const name = document.createElement('strong');
    name.textContent = set.title;
    const caption = document.createElement('span');
    caption.className = 'welcome-topic-caption';
    const chinese = document.createElement('span');
    chinese.lang = 'zh-CN';
    chinese.textContent = set.chinese;
    caption.append(chinese, ' · ' + counted(set.items.length, ['слово', 'слова', 'слов']));
    const copy = document.createElement('span');
    copy.className = 'welcome-topic-copy';
    copy.append(name, caption);
    const check = document.createElement('span');
    check.className = 'welcome-topic-check';
    check.setAttribute('aria-hidden', 'true');
    label.append(option, art, check, copy);
    byId('topics').append(label);
  }
  updateSelection();
}
function landingDestination() {
  const destination = location.hash.slice(1);
  if (destination.startsWith('vocabulary/')) return 'vocabulary';
  return Object.hasOwn(pages, destination) ? destination : 'learn';
}
function navigateTo(page) {
  if (location.hash === '#' + page) showPage(page);
  else location.hash = page;
}
function updateTopHeader(page) {
  renderHeaderProgress();
  for (const link of byId('topHeader').querySelectorAll('nav a')) {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}
function showDestination(focus) {
  const isLanding = !location.hash || ['#home', '#how'].includes(location.hash);
  document.documentElement.toggleAttribute('data-home-view', isLanding);
  document.documentElement.removeAttribute('data-legacy-scenery');
  if (!isLanding && activeCat) {
    pinnedCat = undefined;
    showHomeCat();
  }
  byId('landing').hidden = !isLanding;
  if (isLanding) {
    updateTopHeader('home');
    stopAudio();
    renderHomeProgress();
    byId('welcome').hidden = true;
    byId('workspace').hidden = true;
    if (location.hash === '#how') byId('how').scrollIntoView();
    else if (focus) {
      window.scrollTo(0, 0);
      byId('homeHeading').focus({ preventScroll: true });
    }
    return;
  }
  window.scrollTo(0, 0);
  if (chosen.size === 3 || landingDestination() === 'profile') {
    openWorkspace(focus);
  } else {
    updateTopHeader('learn');
    byId('workspace').hidden = true;
    byId('welcome').hidden = false;
    document.documentElement.setAttribute('data-legacy-scenery', '');
    if (focus) byId('topics').querySelector('input')?.focus();
  }
}
window.addEventListener('hashchange', () => showDestination(true));
showDestination(false);
byId('onboarding').onsubmit = event => {
  event.preventDefault();
  if (chosen.size !== 3) return;
  saveProgress();
  openWorkspace(true);
};
