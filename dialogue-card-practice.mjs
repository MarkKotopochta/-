const routes = [
  [['地铁站', 'метро'], ['左边', 'слева'], ['入口', 'Вход']],
  [['火车站', 'вокзалу'], ['右边', 'справа'], ['出口', 'Выход']],
  [['机场', 'аэропорту'], ['前面', 'прямо впереди'], ['入口', 'Вход']],
];
const goods = [
  ['帽子', 'шапка'], ['衣服', 'одежда'],
  ['外套', 'куртка'], ['包', 'сумка'],
];
const prices = [['二十', '20'], ['三十', '30'], ['五十', '50'], ['一百', '100']];
const times = [['明天', 'завтра'], ['后天', 'послезавтра'], ['周末', 'в выходные']];

const practiceTopics = {
  travel: ['В дороге', function* () {
    for (const [[place, placeRu], [side, sideRu], [gate, gateRu]] of routes) yield ['directions', [
      [`${place}怎么走？`, `Как пройти к ${placeRu}?`],
      ['直走。', 'Иди прямо.'],
      [`${gate}在哪里？`, `А где ${gateRu.toLowerCase()}?`],
      [`${gate}在${side}。`, `${gateRu} ${sideRu}.`],
    ]];
  }],
  introduction: ['Знакомство', function* () {
    yield ['greeting', [
      ['你好！', 'Привет!'],
      ['你好！', 'Привет!'],
      ['再见！', 'До встречи!'],
      ['拜拜！', 'Пока!'],
    ]];
    for (const [greeting, greetingRu] of [['你好', 'Привет'], ['早上好', 'Доброе утро'], ['晚上好', 'Добрый вечер']]) yield ['names', [
      [`${greeting}！你叫什么名字？`, `${greeting}! Как тебя зовут?`],
      ['我叫阿包。你呢？', 'Меня зовут Бао. А тебя?'],
      ['我叫马克。很高兴认识你！', 'Меня зовут Марк. Приятно познакомиться!'],
      ['我也很高兴认识你！', 'Мне тоже приятно познакомиться!'],
    ]];
  }],
  shopping: ['В магазине', function* () {
    for (const [item, label] of goods) yield ['purchase', [
      [`有${item}吗？`, `У вас есть ${label}?`],
      ['有。这个。', 'Да. Вот.'],
      ['可以试一下吗？', 'Можно примерить?'],
      ['可以。', 'Можно.'],
    ]];
  }],
  numbers: ['Считаем покупки', function* () {
    for (const [item, label] of goods) {
      for (const [price, priceRu] of prices) yield ['price', [
        [`${item}多少钱？`, `Сколько стоит ${label}?`],
        [`${price}元。`, `${priceRu} юаней.`],
        [`${price}元吗？`, `${priceRu} юаней?`],
        [`${price}元。`, `Да, ${priceRu} юаней.`],
      ]];
    }
  }],
  time: ['Планируем встречу', function* () {
    for (const [day, dayRu] of times) {
      for (const [hour, hourRu] of [['三', 'три'], ['四', 'четыре'], ['五', 'пять']]) yield ['appointment', [
        [`${day}有空吗？`, `Ты свободен ${dayRu}?`],
        ['有空。几点见面？', 'Да. Во сколько встречаемся?'],
        [`下午${hour}点，${hour}点。`, `После обеда, в ${hour}.`],
        [`${day}见面！`, `До встречи ${dayRu}!`],
      ]];
    }
  }],
  post: ['На почте', function* () {
    for (const [side, sideRu] of [['左边', 'слева'], ['右边', 'справа']]) yield ['directions', [
      ['邮局怎么走？', 'Как пройти к почте?'],
      ['直走。', 'Иди прямо.'],
      [`邮局在${side}吗？`, `Почта ${sideRu}?`],
      [`在${side}。`, `Да, ${sideRu}.`],
    ]];
  }],
};

export function* cardPracticeDialogs(turns, matches) {
  if (turns !== 4) return;
  for (const [topic, [title, variants]] of Object.entries(practiceTopics)) {
    if (!matches(topic)) continue;
    for (const [id, rows] of variants()) yield {
      id: topic + ':practice-' + id, topic, title,
      lines: rows.map(([text, ru], index) => ({ text, ru, speaker: index % 2 === 0 ? 'Марк' : 'Бао' })),
    };
  }
}
