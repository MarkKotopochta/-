import { sets } from './catalog.mjs?v=9';
import { words } from './food.mjs?v=5';
import { dialogueBank } from './dialogue-bank.mjs?v=3';

function grammarForms(gender = 'm') {
  if (gender === 'f') {
    return {
      gender: 'f',
      relAcc: 'которую',
      thisNom: 'эта',
      thisAcc: 'эту',
      thisGen: 'этой',
      smallAdj: 'мала',
      newAdj: 'новая',
      cheapAdj: 'недорогая',
      goodAdj: 'вкусная',
      readyAdj: 'готова',
    };
  }
  if (gender === 'n') {
    return {
      gender: 'n',
      relAcc: 'которое',
      thisNom: 'это',
      thisAcc: 'это',
      thisGen: 'этого',
      smallAdj: 'мало',
      newAdj: 'новое',
      cheapAdj: 'недорогое',
      goodAdj: 'вкусное',
      readyAdj: 'готово',
    };
  }
  if (gender === 'pl') {
    return {
      gender: 'pl',
      relAcc: 'которые',
      thisNom: 'эти',
      thisAcc: 'эти',
      thisGen: 'этих',
      smallAdj: 'малы',
      newAdj: 'новые',
      cheapAdj: 'недорогие',
      goodAdj: 'вкусные',
      readyAdj: 'готовы',
    };
  }
  return {
    gender: 'm',
    relAcc: 'который',
    thisNom: 'этот',
    thisAcc: 'этот',
    thisGen: 'этого',
    smallAdj: 'мал',
    newAdj: 'новый',
    cheapAdj: 'недорогой',
    goodAdj: 'вкусный',
    readyAdj: 'готов',
  };
}

function item(id, cat, nom, acc = nom, gen = nom, gender = 'm', extra = {}) {
  const entry = words[id];
  return {
    id,
    zh: entry ? entry[0] : id.replace(/^bank:/, ''),
    cat,
    nom,
    acc,
    gen,
    ...grammarForms(gender),
    ...extra,
  };
}

function bankItem(word, cat, gender = 'm', extra = {}) {
  const nom = word.ru || word.inLine;
  const acc = word.inLine || word.ru;
  const gen = extra.gen || nom;
  return {
    id: word.id,
    zh: word.zh,
    cat,
    nom,
    acc,
    gen,
    classifier: word.classifier || extra.classifier || '个',
    isBank: true,
    bankWord: word,
    ...grammarForms(gender),
    ...extra,
  };
}

const FEM_RE = /(?:а|я|овь|ечь|сть)$/i;
function guessGender(nom) {
  const clean = nom.trim().toLowerCase();
  if (/(?:брюки|джинсы|шорты|брюки|перчатки|носки|тапочки|сапоги|сандалии|кроссовки|макароны|пельмени|фрукты|овощи|тарталетки|лепёшки|булочки|вонтоны|рулетики|креветки|рёбрышки|спринг-роллы|ножки|наушники|очки|документы|материалы|наклейки|открытки|билеты|телефоны|ключи|полотенца|стаканчики|подставки|пуговицы|шарики|ластики|мелки|кисти|скрепки|резинки|батарейки|значки|куриные)$/i.test(clean)) {
    return 'pl';
  }
  if (/^(?:тофу|кофе|молоко|мясо|яблоко|мороженое|печенье|тело|письмо|приглашение|удостоверение|устройство|пальто|кино|метро|такси|какао|суфле|безе|платье|бельё|пиво|вино|солнце|время)$/i.test(clean) || /(?:о|е|ё|ье)$/i.test(clean.split(/\s+/).pop() || '')) {
    if (/(?:ое|ее)$/i.test(clean.split(/\s+/).pop() || '')) return 'm';
    return 'n';
  }
  if (FEM_RE.test(clean.split(/\s+/).pop() || '')) return 'f';
  return 'm';
}

const CARD_SEMANTICS = [
  // === FOOD (50) ===
  item('dumplings', 'dish', 'пельмени', 'пельмени', 'пельменей', 'pl', { classifier: '份' }),
  item('rice', 'dish', 'варёный рис', 'варёный рис', 'варёного риса', 'm', { classifier: '碗' }),
  item('food:面条', 'dish', 'лапша', 'лапшу', 'лапши', 'f', { classifier: '碗' }),
  item('food:包子', 'dish', 'баоцзы', 'баоцзы', 'баоцзы', 'pl', { classifier: '个' }),
  item('food:馒头', 'dish', 'маньтоу', 'маньтоу', 'маньтоу', 'pl', { classifier: '个' }),
  item('food:小笼包', 'dish', 'сяолунбао', 'сяолунбао', 'сяолунбао', 'pl', { classifier: '份' }),
  item('food:炒饭', 'dish', 'жареный рис', 'жареный рис', 'жареного риса', 'm', { classifier: '份' }),
  item('food:火锅', 'dish', 'хого', 'хого', 'хого', 'n', { classifier: '份' }),
  item('food:粥', 'dish', 'рисовая каша', 'рисовую кашу', 'рисовой каши', 'f', { classifier: '碗' }),
  item('food:汤', 'dish', 'суп', 'суп', 'супа', 'm', { classifier: '碗', isLiquid: true }),
  item('food:面包', 'dish', 'хлеб', 'хлеб', 'хлеба', 'm', { classifier: '个' }),
  item('food:鸡蛋', 'dish', 'яйцо', 'яйцо', 'яйца', 'n', { classifier: '个' }),
  item('food:鸡肉', 'dish', 'курица', 'курицу', 'курицы', 'f', { classifier: '份' }),
  item('food:猪肉', 'dish', 'свинина', 'свинину', 'свинины', 'f', { classifier: '份' }),
  item('food:牛肉', 'dish', 'говядина', 'говядину', 'говядины', 'f', { classifier: '份' }),
  item('food:鱼', 'dish', 'рыба', 'рыбу', 'рыбы', 'f', { classifier: '份' }),
  item('food:虾', 'dish', 'креветки', 'креветки', 'креветок', 'pl', { classifier: '份' }),
  item('food:豆腐', 'dish', 'тофу', 'тофу', 'тофу', 'n', { classifier: '份' }),
  item('food:蔬菜', 'dish', 'овощи', 'овощи', 'овощей', 'pl', { classifier: '份' }),
  item('food:土豆', 'dish', 'картофель', 'картофель', 'картофеля', 'm', { classifier: '份' }),
  item('food:水果', 'fruit', 'фрукты', 'фрукты', 'фруктов', 'pl', { classifier: '份' }),
  item('food:苹果', 'fruit', 'яблоко', 'яблоко', 'яблока', 'n', { classifier: '个' }),
  item('food:香蕉', 'fruit', 'банан', 'банан', 'банана', 'm', { classifier: '根' }),
  item('food:水', 'drink', 'вода', 'воду', 'воды', 'f', { classifier: '杯' }),
  item('food:茶', 'drink', 'чай', 'чай', 'чая', 'm', { classifier: '杯' }),
  item('food:咖啡', 'drink', 'кофе', 'кофе', 'кофе', 'm', { classifier: '杯' }),
  item('food:牛奶', 'drink', 'молоко', 'молоко', 'молока', 'n', { classifier: '杯' }),
  item('food:果汁', 'drink', 'сок', 'сок', 'сока', 'm', { classifier: '杯' }),
  item('food:奶茶', 'drink', 'чай с молоком', 'чай с молоком', 'чая с молоком', 'm', { classifier: '杯' }),
  item('food:筷子', 'utensil', 'палочки', 'палочки', 'палочек', 'pl', { classifier: '双' }),
  item('food:勺子', 'utensil', 'ложка', 'ложку', 'ложки', 'f', { classifier: '把' }),
  item('food:叉子', 'utensil', 'вилка', 'вилку', 'вилки', 'f', { classifier: '把' }),
  item('food:碗', 'utensil', 'пиала', 'пиалу', 'пиалы', 'f', { classifier: '个' }),
  item('food:盘子', 'utensil', 'тарелка', 'тарелку', 'тарелки', 'f', { classifier: '个' }),
  item('food:杯子', 'utensil', 'стакан', 'стакан', 'стакана', 'm', { classifier: '个' }),

  // === TRAVEL (50) ===
  item('travel:飞机', 'transport', 'самолёт', 'самолёт', 'самолёта', 'm', { byRu: 'на самолёте', isAir: true }),
  item('travel:高铁', 'transport', 'скоростной поезд', 'скоростной поезд', 'скоростного поезда', 'm', { byRu: 'на скоростном поезде', isGround: true }),
  item('train', 'transport', 'поезд', 'поезд', 'поезда', 'm', { byRu: 'на поезде', isGround: true }),
  item('travel:地铁', 'transport', 'метро', 'метро', 'метро', 'n', { byRu: 'на метро', isGround: true }),
  item('travel:公交车', 'transport', 'автобус', 'автобус', 'автобуса', 'm', { byRu: 'на автобусе', isGround: true }),
  item('travel:出租车', 'transport', 'такси', 'такси', 'такси', 'n', { byRu: 'на такси', isGround: true }),
  item('station', 'place', 'вокзал', 'вокзал', 'вокзала', 'm', { toRu: 'на вокзал', atRu: 'на вокзале', isHub: true }),
  item('travel:机场', 'place', 'аэропорт', 'аэропорт', 'аэропорта', 'm', { toRu: 'в аэропорт', atRu: 'в аэропорту', isHub: true }),
  item('travel:火车站', 'place', 'ж/д вокзал', 'ж/д вокзал', 'ж/д вокзала', 'm', { toRu: 'на ж/д вокзал', atRu: 'на ж/д вокзале', isHub: true }),
  item('travel:地铁站', 'place', 'станция метро', 'станцию метро', 'станции метро', 'f', { toRu: 'к станции метро', atRu: 'на станции метро', isHub: true }),
  item('travel:酒店', 'place', 'отель', 'отель', 'отеля', 'm', { toRu: 'в отель', atRu: 'в отеле', isCity: true }),
  item('travel:前台', 'place', 'стойка регистрации', 'стойку регистрации', 'стойки регистрации', 'f', { toRu: 'к стойке регистрации', atRu: 'у стойки регистрации' }),
  item('travel:房间', 'place', 'номер', 'номер', 'номера', 'm', { toRu: 'в номер', atRu: 'в номере' }),
  item('travel:厕所', 'place', 'туалет', 'туалет', 'туалета', 'm', { toRu: 'в туалет', atRu: 'в туалете' }),
  item('travel:路口', 'place', 'перекрёсток', 'перекрёсток', 'перекрёстка', 'm', { toRu: 'к перекрёстку', atRu: 'на перекрёстке' }),
  item('travel:左边', 'direction', 'слева', 'налево', 'слева', 'n'),
  item('travel:右边', 'direction', 'справа', 'направо', 'справа', 'n'),
  item('travel:前面', 'direction', 'впереди', 'прямо впереди', 'впереди', 'n'),
  item('travel:附近', 'direction', 'поблизости', 'рядом', 'поблизости', 'n'),
  item('travel:钥匙', 'travelDoc', 'ключ', 'ключ', 'ключа', 'm', { classifier: '把' }),
  item('travel:行李', 'travelDoc', 'багаж', 'багаж', 'багажа', 'm', { classifier: '件' }),
  item('travel:行李箱', 'travelDoc', 'чемодан', 'чемодан', 'чемодана', 'm', { classifier: '个' }),
  item('travel:护照', 'travelDoc', 'паспорт', 'паспорт', 'паспорта', 'm', { classifier: '本', isIdDoc: true }),
  item('travel:签证', 'travelDoc', 'виза', 'визу', 'визы', 'f', { classifier: '张', isIdDoc: true }),
  item('travel:机票', 'travelDoc', 'авиабилет', 'авиабилет', 'авиабилета', 'm', { classifier: '张', isTicket: true }),
  item('travel:车票', 'travelDoc', 'билет', 'билет', 'билета', 'm', { classifier: '张', isTicket: true }),
  item('travel:地图', 'travelDoc', 'карта', 'карту', 'карты', 'f', { classifier: '张' }),

  // === INTRODUCTION (50) ===
  item('friend', 'role', 'друг', 'друга', 'друга', 'm'),
  item('introduction:同学', 'role', 'однокурсник', 'однокурсника', 'однокурсника', 'm'),
  item('introduction:同事', 'role', 'коллега', 'коллегу', 'коллеги', 'm'),
  item('introduction:老师', 'role', 'учитель', 'учителя', 'учителя', 'm'),
  item('introduction:学生', 'role', 'студент', 'студента', 'студента', 'm'),
  item('introduction:家人', 'role', 'семья', 'семью', 'семьи', 'f'),
  item('introduction:中国', 'country', 'Китай', 'Китай', 'Китая', 'm', { fromRu: 'из Китая', inRu: 'в Китае' }),
  item('introduction:俄罗斯', 'country', 'Россия', 'Россию', 'России', 'f', { fromRu: 'из России', inRu: 'в России' }),
  item('introduction:汉语', 'language', 'китайский язык', 'китайский', 'китайского', 'm', { speakRu: 'по-китайски' }),
  item('introduction:俄语', 'language', 'русский язык', 'русский', 'русского', 'm', { speakRu: 'по-русски' }),

  // === SHOPPING (50) ===
  item('shopping:商店', 'place', 'магазин', 'магазин', 'магазина', 'm', { toRu: 'в магазин', atRu: 'в магазине', isCity: true }),
  item('shopping:超市', 'place', 'супермаркет', 'супермаркет', 'супермаркета', 'm', { toRu: 'в супермаркет', atRu: 'в супермаркете', isCity: true }),
  item('shopping:市场', 'place', 'рынок', 'рынок', 'рынка', 'm', { toRu: 'на рынок', atRu: 'на рынке', isCity: true }),
  item('shopping:衣服', 'clothes', 'одежда', 'одежду', 'одежды', 'f', { classifier: '件', isWearable: true }),
  item('shopping:裤子', 'clothes', 'брюки', 'брюки', 'брюк', 'pl', { classifier: '条', isWearable: true }),
  item('shopping:鞋', 'clothes', 'обувь', 'обувь', 'обуви', 'f', { classifier: '双', isWearable: true }),
  item('shopping:袜子', 'clothes', 'носки', 'носки', 'носков', 'pl', { classifier: '双', isWearable: true }),
  item('shopping:帽子', 'clothes', 'шапка', 'шапку', 'шапки', 'f', { classifier: '顶', isWearable: true }),
  item('shopping:外套', 'clothes', 'куртка', 'куртку', 'куртки', 'f', { classifier: '件', isWearable: true }),
  item('shopping:裙子', 'clothes', 'юбка', 'юбку', 'юбки', 'f', { classifier: '条', isWearable: true }),
  item('shopping:包', 'clothes', 'сумка', 'сумку', 'сумки', 'f', { classifier: '个', isAccessory: true }),
  item('shopping:礼物', 'postItem', 'подарок', 'подарок', 'подарка', 'm', { classifier: '份' }),
  item('shopping:袋子', 'postItem', 'пакет', 'пакет', 'пакета', 'm', { classifier: '个' }),
  item('shopping:红色', 'color', 'красный', 'красный цвет', 'красного', 'm', { shortRu: 'красном' }),
  item('shopping:黑色', 'color', 'чёрный', 'чёрный цвет', 'чёрного', 'm', { shortRu: 'чёрном' }),
  item('shopping:白色', 'color', 'белый', 'белый цвет', 'белого', 'm', { shortRu: 'белом' }),
  item('shopping:蓝色', 'color', 'синий', 'синий цвет', 'синего', 'm', { shortRu: 'синем' }),
  item('shopping:银行卡', 'payment', 'банковская карта', 'картой', 'карты', 'f'),
  item('shopping:现金', 'payment', 'наличные', 'наличными', 'наличных', 'pl'),
  item('shopping:扫码', 'payment', 'QR-код', 'по QR-коду', 'QR-кода', 'm'),

  // === NUMBERS (50) ===
  item('numbers:二十', 'priceNum', 'двадцать', '20', '20', 'm', { val: 20 }),
  item('numbers:三十', 'priceNum', 'тридцать', '30', '30', 'm', { val: 30 }),
  item('numbers:五十', 'priceNum', 'пятьдесят', '50', '50', 'm', { val: 50 }),
  item('numbers:一百', 'priceNum', 'сто', '100', '100', 'm', { val: 100 }),

  // === TIME (50) ===
  item('today', 'timeDay', 'сегодня', 'сегодня', 'сегодня', 'm'),
  item('tomorrow', 'timeDay', 'завтра', 'завтра', 'завтра', 'm'),
  item('time:后天', 'timeDay', 'послезавтра', 'послезавтра', 'послезавтра', 'm'),
  item('time:周末', 'timeDay', 'в выходные', 'в выходные', 'выходных', 'pl'),
  item('time:星期一', 'timeDay', 'в понедельник', 'в понедельник', 'понедельника', 'm'),
  item('time:星期五', 'timeDay', 'в пятницу', 'в пятницу', 'пятницы', 'f'),
  item('time:星期六', 'timeDay', 'в субботу', 'в субботу', 'субботы', 'f'),
  item('time:星期天', 'timeDay', 'в воскресенье', 'в воскресенье', 'воскресенья', 'n'),
  item('time:早上', 'timePart', 'утром', 'утром', 'утра', 'n'),
  item('time:上午', 'timePart', 'до обеда', 'до обеда', 'первой половины дня', 'f'),
  item('time:中午', 'timePart', 'в полдень', 'в полдень', 'полудня', 'm'),
  item('time:下午', 'timePart', 'после обеда', 'после обеда', 'второй половины дня', 'f'),
  item('time:晚上', 'timePart', 'вечером', 'вечером', 'вечера', 'm'),
];

const NO_SIZE_SHOP_BANK = new Set(['围巾', '皮带', '背包', '钱包']);
const BANK_POST_NOT_FOR_BUY = new Set(['身份证', '原件', '表格', '复印件', '合同', '发票', '文件', '资料']);
const BANK_HUB_TRAVEL = new Set(['码头', '汽车站', '停车场']);

const BANK_SEMANTICS = [
  ...dialogueBank.food.map((w) => {
    const isFruit = ['草莓', '西瓜', '葡萄', '橙子'].includes(w.zh);
    const nom = w.ru || w.inLine;
    return bankItem(w, isFruit ? 'fruit' : 'dish', guessGender(nom), {
      classifier: isFruit ? '个' : '份',
    });
  }),
  ...dialogueBank.travel.map((w) => {
    const nom = w.ru || w.inLine;
    const isHub = BANK_HUB_TRAVEL.has(w.zh);
    return bankItem(w, 'place', guessGender(nom), {
      toRu: w.inLine,
      atRu: w.inLine,
      isHub,
      isCity: !isHub && w.zh !== '洗手间',
    });
  }),
  ...dialogueBank.introduction.map((w) => bankItem(w, 'hobby', 'n')),
  ...dialogueBank.shopping.map((w) => {
    const cls = [
      '风衣', '毛衣', '羽绒服', '西装', '马甲', '连衣裙', '旗袍', '卫衣',
      '夹克', '雨衣', '短袖', '牛仔外套', '运动服', '内衣',
    ].includes(w.zh)
      ? '件'
      : ['牛仔裤', '短裤', '运动裤', '背带裤', '围裙', '围巾', '长裙', '皮带'].includes(w.zh)
      ? '条'
      : ['运动鞋', '拖鞋', '靴子', '凉鞋', '手套'].includes(w.zh)
      ? '双'
      : '个';
    const nom = w.ru || w.inLine;
    const isAccessory = NO_SIZE_SHOP_BANK.has(w.zh);
    return bankItem(w, 'clothes', guessGender(nom), {
      classifier: cls,
      isWearable: !isAccessory,
      isAccessory,
    });
  }),
  ...dialogueBank.numbers.map((w) => bankItem(w, 'countable', guessGender(w.ru || w.inLine))),
  ...dialogueBank.time.map((w) => bankItem(w, 'timeExpr', 'n')),
  ...dialogueBank.post
    .filter((w) => !BANK_POST_NOT_FOR_BUY.has(w.zh))
    .map((w) => bankItem(w, 'postItem', guessGender(w.ru || w.inLine))),
];

export const SEMANTIC_ITEMS = [...CARD_SEMANTICS, ...BANK_SEMANTICS];

// Формируем производные узкие категории (ученику не показываются)
export const BY_CATEGORY = new Map();
export const BY_ID = new Map();

function addToCat(cat, entry) {
  if (!BY_CATEGORY.has(cat)) BY_CATEGORY.set(cat, []);
  BY_CATEGORY.get(cat).push(entry);
}

for (const entry of SEMANTIC_ITEMS) {
  BY_ID.set(entry.id, entry);
  addToCat(entry.cat, entry);
  if (entry.isWearable) addToCat('wearableSized', entry);
  if (entry.isAccessory) addToCat('shopAccessory', entry);
  if (entry.isTicket) addToCat('ticketDoc', entry);
  if (entry.isGround) addToCat('groundTransport', entry);
  if (entry.isCity) addToCat('cityPlace', entry);
  if (entry.isHub) addToCat('transitHub', entry);
}

export function pickPoolForCategory(cat, known, options = {}, limit = 10) {
  const { saved = new Set(), seen, strict, target, reviewWords, encounters } = options;
  const all = BY_CATEGORY.get(cat) || [];
  const allowNewBank = Boolean(!strict && target !== 100 && (!seen || seen.size < 200));

  const familiar = [];
  const seenBank = [];
  const newBank = [];
  const otherCards = [];

  for (const entry of all) {
    if (entry.isBank) {
      if (known.has(entry.id) || saved.has(entry.id) || seen?.has(entry.id)) {
        seenBank.push(entry);
      } else if (allowNewBank) {
        newBank.push(entry);
      }
    } else if (known.has(entry.id)) {
      familiar.push(entry);
    } else {
      otherCards.push(entry);
    }
  }

  familiar.sort((a, b) => (reviewWords?.get(b.id) ?? 0) - (reviewWords?.get(a.id) ?? 0));
  seenBank.sort((a, b) => {
    const pa = (encounters?.[a.id] ?? 1) === 1 ? 4 : Number(!saved.has(a.id)) * 2 + 1;
    const pb = (encounters?.[b.id] ?? 1) === 1 ? 4 : Number(!saved.has(b.id)) * 2 + 1;
    return pb - pa;
  });

  const result = [];
  const pushUnique = (list, cap) => {
    let added = 0;
    for (const x of list) {
      if (added >= cap) break;
      if (!result.includes(x)) {
        result.push(x);
        added += 1;
      }
    }
  };

  pushUnique(familiar, Math.max(3, Math.ceil(limit * 0.6)));
  pushUnique(seenBank, 3);
  if (allowNewBank) {
    const shuffledNew = [...newBank].sort(() => Math.random() - 0.5);
    pushUnique(shuffledNew, 3);
  }
  if (!strict && target !== 100) {
    pushUnique(otherCards, Math.max(1, limit - result.length));
  }

  return result.slice(0, limit);
}

export function getSetWordsCount() {
  return Object.values(sets).reduce((acc, s) => acc + s.items.length, 0);
}
