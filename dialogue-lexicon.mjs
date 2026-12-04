import { sets } from './catalog.mjs?v=9';
import { words } from './food.mjs?v=5';
import { bankWords } from './dialogue-bank.mjs?v=3';

const entries = new Map();
for (const id of new Set(Object.values(sets).flatMap(set => set.items))) {
  const [zh, pinyin, reading, ru] = words[id];
  entries.set(zh, { id, zh, pinyin, reading, ru });
}
for (const entry of bankWords.values()) {
  if (!entries.has(entry.zh)) entries.set(entry.zh, entry);
}

// Only unambiguous markers in these scenes. 包, 跟, 过, 地 and 得
// can carry lexical meaning, so they are not ignored by surface form.
const particles = new Set(['的', '了', '吗', '呢', '吧', '啊', '呀', '和']);
const names = new Set(['马克', '阿包']);
const extras = new Map(Object.entries({
  '我': ['wǒ', 'во', 'я'], '你': ['nǐ', 'ни', 'ты'], '很': ['hěn', 'хэнь', 'очень'],
  '没': ['méi', 'мэй', 'нет, не'], '没有': ['méiyǒu', 'мэйю', 'нет, не иметь'],
  '还': ['hái', 'хай', 'ещё'], '也': ['yě', 'е', 'тоже'],
  '都': ['dōu', 'доу', 'все, оба'], '好': ['hǎo', 'хао', 'хорошо'],
  '对': ['duì', 'дуй', 'да, верно'], '能': ['néng', 'нэн', 'мочь'],
  '给': ['gěi', 'гэй', 'дать; для'], '吗': ['ma', 'ма', 'частица общего вопроса'],
  '呢': ['ne', 'нэ', 'частица встречного вопроса'], '吧': ['ba', 'ба', 'частица предложения'],
  '的': ['de', 'дэ', 'частица определения'], '了': ['le', 'лэ', 'частица изменения или завершения'],
  '啊': ['a', 'а', 'эмоциональная частица'], '和': ['hé', 'хэ', 'и'],
  '买单': ['mǎidān', 'майдань', 'оплатить счёт'], '结账': ['jiézhàng', 'цзечжан', 'рассчитаться'],
  '打包': ['dǎbāo', 'дабао', 'упаковать с собой'], '冰': ['bīng', 'бин', 'лёд'],
  '不辣': ['bù là', 'бу ла', 'неострый'], '一起': ['yìqǐ', 'ици', 'вместе'],
  '服务员': ['fúwùyuán', 'фуююань', 'официант'], '推荐': ['tuījiàn', 'туйцзянь', 'рекомендовать'],
  '什么': ['shénme', 'шэньмэ', 'что'], '那': ['nà', 'на', 'тогда; тот'],
  '份': ['fèn', 'фэнь', 'порция'], '拿': ['ná', 'на', 'взять, принести'],
  '做': ['zuò', 'цзо', 'делать, готовить'], '就': ['jiù', 'цзю', 'тогда, сразу; как раз'],
  '用': ['yòng', 'юн', 'использовать; с помощью'], '够': ['gòu', 'гоу', 'хватать'],
  '先': ['xiān', 'сянь', 'сначала'], '慢慢': ['mànmàn', 'маньмань', 'не спеша'],
  '看看': ['kànkan', 'канькань', 'посмотреть'], '有点': ['yǒudiǎn', 'юдянь', 'немного'],
  '钱': ['qián', 'цянь', 'деньги'], '需要': ['xūyào', 'сюйяо', 'нужно, требоваться'],
  '扫': ['sǎo', 'сао', 'сканировать'], '付': ['fù', 'фу', 'платить'],
  '收到': ['shōudào', 'шоудао', 'получить'], '分开': ['fēnkāi', 'фэнькай', 'раздельно'],
  '请': ['qǐng', 'цин', 'пожалуйста, прошу'], '人': ['rén', 'жэнь', 'человек'],
  '坐': ['zuò', 'цзо', 'сидеть, садиться'], '来': ['lái', 'лай', 'приходить; принести при заказе'],
  '不好意思': ['bù hǎoyìsi', 'бу хаоисы', 'извините, неловко'], '这': ['zhè', 'чжэ', 'это, этот'],
  '这下': ['zhèxià', 'чжэся', 'теперь, вот теперь'], '里': ['lǐ', 'ли', 'внутри, в'],
  '放': ['fàng', 'фан', 'класть, добавлять'], '把': ['bǎ', 'ба', 'показатель объекта действия'],
  '换成': ['huànchéng', 'хуаньчэн', 'заменить на'], '改': ['gǎi', 'гай', 'изменить'],
  '不用': ['bú yòng', 'бу юн', 'не нужно'], '带走': ['dàizǒu', 'дайцзоу', 'взять с собой'],
  '他们': ['tāmen', 'тамэнь', 'они'],
  '邮局': ['yóujú', 'юцзюй', 'почта'],
  '包裹': ['bāoguǒ', 'баого', 'посылка'],
  '信': ['xìn', 'синь', 'письмо'],
  '寄': ['jì', 'цзи', 'отправлять по почте'],
  '发': ['fā', 'фа', 'отправлять'],
  '拿取': ['náqǔ', 'нацюй', 'забирать'],
  '取': ['qǔ', 'цюй', 'получать, забирать'],
  '签收': ['qiānshōu', 'цяньшоу', 'расписаться в получении'],
  '地址': ['dìzhǐ', 'дичжи', 'адрес'],
  '聊天': ['liáotiān', 'ляотянь', 'болтать, общаться'],
  '跟': ['gēn', 'гэнь', 'с (кем-либо)'],
  '约': ['yuē', 'юэ', 'договариваться о встрече'],
  '约好': ['yuēhǎo', 'юэхао', 'договориться заранее'],
  '还是': ['háishi', 'хайши', 'или (в вопросе)'],
  '或者': ['huòzhě', 'хочжэ', 'или'],
  '因为': ['yīnwèi', 'иньвэй', 'потому что'],
  '所以': ['suǒyǐ', 'сои', 'поэтому'],
  '虽然': ['suīrán', 'суйжань', 'хотя'],
  '但是': ['dànshì', 'даньши', 'но'],
  '如果': ['rúguǒ', 'жуго', 'если'],
  '真': ['zhēn', 'чжэнь', 'действительно, правда'],
  '太': ['tài', 'тай', 'слишком, очень'],
  '挺': ['tǐng', 'тин', 'довольно'],
  '最': ['zuì', 'цзуй', 'самый'],
  '只': ['zhǐ', 'чжи', 'только'],
  '刚': ['gāng', 'ган', 'только что'],
  '快': ['kuài', 'куай', 'скоро, быстро'],
  '慢': ['màn', 'мань', 'медленно'],
  '别': ['bié', 'бе', 'не (запрет)'],
  '让': ['ràng', 'жан', 'позволять, просить'],
  '帮': ['bāng', 'бан', 'помогать'],
  '问': ['wèn', 'вэнь', 'спрашивать'],
  '告诉': ['gàosu', 'гаосу', 'сказать, сообщить'],
  '觉得': ['juéde', 'цзюэдэ', 'считать, казаться'],
  '喜欢': ['xǐhuan', 'сихуань', 'нравиться'],
  '需要': ['xūyào', 'сюйяо', 'нужно'],
  '应该': ['yīnggāi', 'ингай', 'следует, должен'],
  '会': ['huì', 'хуэй', 'уметь; будет (в будущем)'],
  '可以': ['kěyǐ', 'кэи', 'можно'],
  '一下': ['yíxià', 'ися', 'немного, разок'],
  '一点': ['yìdiǎn', 'идянь', 'немного'],
  '每': ['měi', 'мэй', 'каждый'],
  '次': ['cì', 'цы', 'раз'],
  '天': ['tiān', 'тянь', 'день'],
  '封': ['fēng', 'фэн', 'счётное слово для писем'],
  '另外': ['lìngwài', 'линвай', 'кроме того, другой'],
  '成了': ['chéngle', 'чэнлэ', 'стали'],
  '自己的': ['zìjǐ de', 'цзыцзи дэ', 'свой'],
  '大家': ['dàjiā', 'дацзя', 'все'],
  '外面': ['wàimiàn', 'ваймянь', 'снаружи'],
  '里面': ['lǐmiàn', 'лимянь', 'внутри'],
  '旁边': ['pángbiān', 'панбянь', 'рядом, сбоку'],
  '以后': ['yǐhòu', 'ихоу', 'после, потом'],
  '以前': ['yǐqián', 'ицянь', 'раньше, до'],
  '时候': ['shíhou', 'шихоу', 'время, момент'],
  '地方': ['dìfang', 'дифан', 'место'],
  '东西': ['dōngxi', 'дунси', 'вещь, вещи'],
  '问题': ['wèntí', 'вэньти', 'вопрос, проблема'],
  '事': ['shì', 'ши', 'дело'],
  '工作': ['gōngzuò', 'гунцзо', 'работа'],
  '回家': ['huíjiā', 'хуэйцзя', 'возвращаться домой'],
  '家': ['jiā', 'цзя', 'дом, семья'],
  '门口': ['ménkǒu', 'мэнькоу', 'у входа, у двери'],
  '路上': ['lùshang', 'лушан', 'по дороге'],
  '网上': ['wǎngshàng', 'ваншан', 'в интернете, онлайн'],
  '照片': ['zhàopiàn', 'чжаопянь', 'фотография'],
  '单子': ['dānzi', 'даньцзы', 'бланк, квитанция'],
  '写': ['xiě', 'се', 'писать'],
  '填': ['tián', 'тянь', 'заполнять'],
  '称': ['chēng', 'чэн', 'взвешивать'],
  '重': ['zhòng', 'чжун', 'тяжёлый'],
  '轻': ['qīng', 'цин', 'лёгкий'],
  '忙': ['máng', 'ман', 'занятой'],
  '累': ['lèi', 'лэй', 'усталый'],
  '热': ['rè', 'жэ', 'горячий, жарко'],
  '冷': ['lěng', 'лэн', 'холодный, холодно'],
  '尝': ['cháng', 'чан', 'пробовать на вкус'],
  '尝尝': ['chángchang', 'чанчан', 'попробовать'],
  '点': ['diǎn', 'дянь', 'заказывать; час'],
  '要': ['yào', 'яо', 'хотеть, заказывать'],
  '吧': ['ba', 'ба', 'частица предложения'],
  '怎么样': ['zěnmeyàng', 'цзэньмэян', 'как насчёт, как'],
  '大概': ['dàgài', 'дагай', 'примерно'],
  '休息': ['xiūxi', 'сюси', 'отдыхать'],
  '开心': ['kāixīn', 'кайсинь', 'радостный, довольный'],
  '放心': ['fàngxīn', 'фансинь', 'быть спокойным'],
  '小心': ['xiǎoxīn', 'сяосинь', 'осторожно'],
  '一定': ['yídìng', 'идин', 'обязательно, точно'],
  '方便': ['fāngbiàn', 'фанбянь', 'удобно'],
  '门牌号': ['ménpáihào', 'мэньпайхао', 'номер дома'],
  '服务台': ['fúwùtái', 'фуутай', 'стойка информации'],
  '顺便': ['shùnbiàn', 'шуньбянь', 'заодно'],
  '顺路': ['shùnlù', 'шуньлу', 'по пути'],
  '回见': ['huíjiàn', 'хуэйцзянь', 'увидимся позже'],
  '慢走': ['mànzǒu', 'маньцзоу', 'всего доброго'],
  '欢迎': ['huānyíng', 'хуаньин', 'добро пожаловать'],
  '打扰': ['dǎrǎo', 'дажао', 'беспокоить'],
  '刚才': ['gāngcái', 'ганцай', 'только что'],
}));
const transparent = new Map([
  ['我想吃', ['我', '想', '吃']],
  ['我想喝', ['我', '想', '喝']],
  ['我叫', ['我', '叫']],
  ['不辣', ['不', '辣']],
  ['早上好', ['早上', '好']],
  ['晚上好', ['晚上', '好']],
  ['多少钱', ['多少', '钱']],
]);
const surfaces = [...new Set([...entries.keys(), ...extras.keys(), ...transparent.keys(), ...names, ...particles])]
  .sort((a, b) => b.length - a.length);
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-CN') : null;
const punctuation = /^[\p{P}\p{S}\s]+$/u;

export function tokenizeDialogue(text, known, saved = new Set(), bankWord) {
  const tokens = [];
  const fallback = new Map(segmenter ? [...segmenter.segment(text)].map(part => [part.index, part.segment]) : []);
  function add(surface, start, phraseId, entry = entries.get(surface)) {
    const kind = punctuation.test(surface) ? 'punct'
      : names.has(surface) ? 'name' : particles.has(surface) ? 'particle' : 'content';
    const extra = extras.get(surface);
    const definition = entry ?? (extra && { pinyin: extra[0], reading: extra[1], ru: extra[2] });
    const familiarId = kind === 'content'
      ? entry && (known.has(entry.id) || saved.has(entry.id)) ? entry.id : phraseId
      : undefined;
    tokens.push({ surface, start, end: start + surface.length, kind, definition, familiarId,
      familiar: Boolean(familiarId) });
  }
  for (let offset = 0; offset < text.length;) {
    if (bankWord?.start === offset) {
      add(bankWord.word.zh, offset, undefined, bankWord.word);
      offset += bankWord.word.zh.length;
      continue;
    }
    const limit = bankWord?.start > offset ? bankWord.start : text.length;
    const tail = text.slice(offset, limit);
    const surface = surfaces.find(value => tail.startsWith(value)) ??
      (fallback.get(offset)?.slice(0, limit - offset) || [...tail][0]);
    const parts = transparent.get(surface);
    if (parts) {
      const phrase = entries.get(surface);
      const phraseId = phrase && known.has(phrase.id) ? phrase.id : undefined;
      let start = offset;
      for (const part of parts) {
        add(part, start, phraseId);
        start += part.length;
      }
    } else {
      add(surface, offset);
    }
    offset += surface.length;
  }
  return tokens;
}

export function scoreDialogue(lines, known, saved, cache) {
  const tokens = lines.flatMap(line => {
    if (line.tokens) return line.tokens;
    const key = line.bankWord ? JSON.stringify([line.text, line.bankWord.start, line.bankWord.word.id]) : line.text;
    line.tokens = cache?.get(key) ?? tokenizeDialogue(line.text, known, saved, line.bankWord);
    cache?.set(key, line.tokens);
    return line.tokens;
  });
  const content = tokens.filter(token => token.kind === 'content');
  const familiar = content.filter(token => token.familiar);
  return { total: content.length, familiar: familiar.length,
    distinct: new Set(familiar.map(token => token.familiarId)).size };
}
