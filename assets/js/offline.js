import { normalizeStory } from './api.js';

const settings = {
  forest: ['a moonlit forest', 'айлы орманда', 'в лунном лесу', '🌲'],
  sea: ['a quiet cove', 'тыныш теңіз жағасында', 'на тихом берегу', '🐚'],
  space: ['a garden on a tiny moon', 'кішкентай Айда', 'на маленькой луне', '🪐'],
  steppe: ['the starry steppe', 'жұлдызды далада', 'в звёздной степи', '🌙'],
  castle: ['a candlelit castle', 'шам жағылған қамалда', 'в замке при свечах', '🏰']
};

const values = {
  Kindness: ['made room for the owl beside the light', 'үкіге шамның жанынан орын ұсынды', 'уступает совёнку место у фонаря',
    'Kindness makes room for someone else.', 'Мейірімділік басқаларға орын беруден басталады.', 'Доброта начинается с заботы о других.'],
  Honesty: ['admitted the little mistake and helped put it right', 'қателескенін айтып, оны түзетуге көмектесті', 'честно рассказывает об ошибке и помогает её исправить',
    'Telling the truth gives us a chance to put things right.', 'Шындықты айту қатені түзетуге жол ашады.', 'Честность помогает исправить ошибку.'],
  Courage: ['took one small brave step and invited the owl along', 'батылдық танытып, үкіні бірге жүруге шақырды', 'делает один смелый шаг и зовёт совёнка с собой',
    'Courage can begin with one small step.', 'Батылдық кішкентай қадамнан басталады.', 'Смелость может начаться с одного маленького шага.'],
  Sharing: ['shared the warm light so everyone could see', 'әркім көре алсын деп шамның жарығын бөлісті', 'делится тёплым светом, чтобы всем было видно',
    'Joy can grow when we share it.', 'Қуаныш бөліскенде көбейеді.', 'Когда мы делимся радостью, её становится больше.'],
  Respect: ['listened while the old owl finished its story', 'қарт үкінің әңгімесін бөлмей, аяғына дейін тыңдады', 'выслушивает старую сову до конца',
    'Listening with care shows respect.', 'Ықыласпен тыңдау құрметті білдіреді.', 'Уважение видно в том, как мы слушаем друг друга.'],
  Friendship: ['stayed by the owl’s side until they finished together', 'істі бірге аяқтағанша үкінің жанында қалды', 'остаётся рядом с совёнком, пока они вместе не заканчивают дело',
    'A friend stays close when a job feels hard.', 'Нағыз дос қиын сәтте қасыңда болады.', 'Друг остаётся рядом, когда тебе трудно.'],
  'Helping Others': ['noticed the owl’s heavy basket and helped carry it', 'үкінің себеті ауыр екенін байқап, көтерісіп жіберді', 'замечает, что корзинка совёнка тяжёлая, и помогает её донести',
    'A little help makes a big difference.', 'Аз ғана көмек үлкен өзгеріс әкеледі.', 'Даже небольшая помощь многое меняет.'],
  Gratitude: ['thanked the owl and remembered every kind thing it had done', 'үкіге рақмет айтып, көрсеткен көмегін есіне алды', 'благодарит совёнка и вспоминает всё доброе, что он сделал',
    'Saying thank you helps others feel seen.', 'Алғыс айту өзгенің еңбегін бағалауды білдіреді.', 'Благодарность показывает, что мы ценим других.']
};

function theme(brief) {
  const topic = brief.topic.toLowerCase();
  const aliases = [
    ['Honesty', /honest|truth/], ['Courage', /courag|brav|confiden/],
    ['Sharing', /shar|generos/], ['Respect', /respect|elder|listen/],
    ['Friendship', /friend|team|together/], ['Helping Others', /help|care for/], ['Gratitude', /grati|thank|appreciat/]
  ];
  return values[aliases.find(([, pattern]) => pattern.test(topic))?.[0] || 'Kindness'];
}

const languages = {
  English: {
    start: (n, spot, part) => part ? n + ' returned to ' + spot + ' to visit the owl. A new lantern waited by the path. The owl waved from a little bench.' :
      n + ' found a soft golden light in ' + spot + '. An owl hopped down from a branch. “Our lantern festival needs one more light,” it said.',
    title: (n, part) => n + (part ? ' and the Lantern Parade' : ' and the Little Lantern'),
    beats: (n, h, act) => [
      'The lantern had no handle. ' + n + ' looked at its golden glow. “Let’s find a way to carry it,” said ' + h + '.',
      n + ' found a strip of soft cloth. It was too short to tie a bow. The owl set it aside for later.',
      'A rabbit had a long blue ribbon. ' + n + ' waved and asked to borrow it. The rabbit brought two ribbons.',
      n + ' tried a knot, and the ribbon slipped. The owl showed how to make a loop. This time, the knot held.',
      'The way to the festival was dark. ' + n + ' lifted the lantern. Its soft light turned the stones gold.',
      n + ' heard little feet behind a bush. A rabbit was waiting in the shadow. ' + h + ' smiled and invited it to walk with them.',
      n + ' ' + act + '. The owl smiled. Together, they carried the lantern to the festival.',
      'The festival lanterns shone in a circle. ' + n + ' found one space left. It was the perfect place for their little lantern.',
      'The rabbit brought a folded paper star. ' + n + ' put it beside the lantern. The owl tapped its feet to a gentle tune.',
      n + ' saw the light reach the far bench. A little guest came closer. Everyone moved over to make space.',
      'The owl shared a basket of tiny biscuits. ' + n + ' passed the basket around. Each guest took one and left some for the next.',
      n + ' helped gather the ribbons when the song was over. They saved the blue one for tomorrow. The owl offered to walk home together.',
      'Back by the path, ' + n + ' watched the last lantern flicker. Its light was small and warm. “Let’s do this again,” said ' + h + '.'
    ],
    questions: ['What did the owl and the hero need?', 'What did the hero do for someone else?', 'What would you do if you were there?'],
    helper: 'the owl', tone: { calm: 'The air was still, and the light was soft.', adventurous: 'The next bend in the path felt full of possibilities.', funny: 'The owl bowed so quickly that one feather tickled its nose.', regenerate: 'For a moment, the lantern shone a little brighter.' }
  },
  Kazakh: {
    start: (n, spot, part) => part ? n + ' үкімен кездесу үшін қайта келді. Соқпақ бойында жаңа шам тұр екен. Үкі орындықта отырып, қол бұлғады.' :
      spot[0].toUpperCase() + spot.slice(1) + ' ' + n + ' жылы сәуле көрді. Бұтақтан үкі секіріп түсті. «Мерекемізге тағы бір шам керек», – деді ол.',
    title: (n, part) => n + (part ? ' және шамдар шеруі' : ' және кішкентай шам'),
    beats: (n, h, act) => [
      'Шамның тұтқасы жоқ екен. ' + n + ' оның жарығына қарады. «Оны көтерудің амалын табайық», – деді ' + h + '.',
      n + ' жұмсақ мата қиындысын тапты. Ол бау байлауға тым қысқа болды. Үкі оны кейінге алып қойды.',
      'Қоян ұзын көк таспа тауып алды. ' + n + ' таспаны сұрап көрді. Қоян оған екі таспа әкелді.',
      n + ' түйін байлап еді, таспа сырғып кетті. Үкі ілмек жасауды көрсетті. Бұл жолы түйін шешілмеді.',
      'Мерекеге апаратын жол қараңғы еді. ' + n + ' шамды жоғары көтерді. Жұмсақ сәуле тастарды алтын түске бояды.',
      n + ' бұтаның ар жағынан сыбдыр естіді. Көлеңкеде қоян күтіп тұр екен. ' + h + ' күлімсіреп, оны өздерімен бірге жүруге шақырды.',
      n + ' ' + act + '. Үкі жымиып қойды. Олар шамды мерекеге бірге көтеріп апарды.',
      'Мерекенің шамдары шеңбер болып жанып тұрды. ' + n + ' бос орынды көрді. Кішкентай шам сол жерге дәл келді.',
      'Қоян қағаздан бүктелген жұлдыз әкелді. ' + n + ' оны шамның қасына қойды. Үкі әуеннің ырғағына ілесіп биледі.',
      n + ' жарықтың алыс орындыққа да жеткенін көрді. Бір кішкентай қонақ жақындап келді. Оған бәрі орын босатты.',
      'Үкі себетке салып печенье әкелді. ' + n + ' себетті қонақтарға ұсынды. Әрқайсысы бір-бірден алып, қалғанын келесі қонаққа қалдырды.',
      'Ән біткенде ' + n + ' таспаларды жинауға көмектесті. Көк таспаны ертеңге сақтап қойды. Үкі үйге бірге қайтуды ұсынды.',
      'Соқпақ басында ' + n + ' соңғы шамның жарығына қарады. Ол алыстан да жылы көрінді. «Тағы да осылай жасайық», – деді ' + h + '.'
    ],
    questions: ['Үкі мен кейіпкерге не керек болды?', 'Кейіпкер басқаға қалай көмектесті?', 'Сен оның орнында не істер едің?'],
    helper: 'үкі', tone: { calm: 'Айнала тып-тыныш, шамның жарығы жылы еді.', adventurous: 'Соқпақтың келесі бұрылысы жаңа қызыққа жетелегендей болды.', funny: 'Үкі асығыс иіліп еді, бір қауырсыны тұмсығын қытықтады.', regenerate: 'Шам бір сәт жарығырақ жанды.' }
  },
  Russian: {
    start: (n, spot, part) => part ? n + ' снова здесь, в гостях у совёнка. У тропинки ждал новый фонарь. Знакомый совёнок помахал крылом.' :
      'Тихий золотой огонёк горел ' + spot + '. Рядом стоял главный герой нашей сказки — ' + n + '. «Для праздника нам нужен ещё один фонарь», — сказал совёнок.',
    title: (n, part) => n + (part ? ' и парад фонариков' : ' и маленький фонарик'),
    beats: (n, h, act) => [
      'У фонаря не оказалось ручки. ' + n + ' смотрит на золотой свет. «Давай придумаем, как его нести», — предлагает ' + h + '.',
      n + ' находит лоскуток ткани. Он слишком короткий для банта. Совёнок откладывает его на потом.',
      'У кролика нашлась длинная синяя лента. ' + n + ' просит одолжить её. Кролик приносит сразу две ленты.',
      n + ' завязывает узел, но лента скользит. Совёнок показывает, как сделать петлю. Теперь узел держится.',
      'На тропинке темно. ' + n + ' поднимает фонарь. Камешки становятся золотыми.',
      n + ' слышит тихие шаги за кустом. В тени ждёт кролик. ' + h + ' зовёт его с собой.',
      n + ' ' + act + '. Совёнок улыбается. Вместе они несут фонарик на праздник.',
      'Праздничные фонари стоят кругом. ' + n + ' замечает свободное место. Маленький фонарь как раз туда помещается.',
      'Кролик приносит бумажную звезду. ' + n + ' кладёт её рядом с фонарём. Совёнок притопывает под тихую музыку.',
      n + ' замечает, что свет доходит до дальней скамейки. Маленький гость подходит ближе. Все сдвигаются, чтобы ему хватило места.',
      'Совёнок приносит корзинку печенья. ' + n + ' передаёт её по кругу. Каждый берёт по одной штучке и оставляет печенье для остальных.',
      n + ' собирает ленты, когда песня заканчивается. Синюю ленту оставляют на завтра. Совёнок предлагает всем вместе пойти домой.',
      'У тропинки ' + n + ' замечает последний огонёк. От него тепло, хотя он совсем маленький. «Давай повторим», — говорит ' + h + '.'
    ],
    questions: ['Что нужно было совёнку и герою?', 'Как герой кому-то помог?', 'Что бы ты сделал на месте героя?'],
    helper: 'совёнок', tone: { calm: 'Вокруг тихо, и свет ложится на землю мягкими пятнами.', adventurous: 'За поворотом тропинки может ждать ещё одна находка.', funny: 'Совёнок кланяется, и перо щекочет ему нос.', regenerate: 'На миг фонарь загорается чуть ярче.' }
  }
};

function makePages(meta, part) {
  const index = ['English', 'Kazakh', 'Russian'].indexOf(meta.language);
  const language = languages[meta.language];
  const setting = Object.hasOwn(settings, meta.setting) ? meta.setting : 'steppe';
  const where = settings[setting];
  const actors = meta.characters;
  const n = actors[0].name;
  const h = actors[1]?.name || language.helper;
  const value = theme(meta);
  const beats = [language.start(n, where[index], part), ...language.beats(n, h, value[index])];
  const indices = { 6: [0, 1, 4, 7, 8, 13], 10: [0, 1, 3, 4, 5, 6, 7, 8, 11, 13], 14: Array.from({length: 14}, (_, i) => i) }[meta.length];
  const pages = indices.map(beat => {
    const addTone = (meta.ageGroup !== '3-5' && beat === 4) || (meta.ageGroup === '9-12' && beat === 10);
    const text = addTone ? beats[beat] + ' ' + language.tone[meta.bedtime ? 'calm' : meta.tone || 'calm'] : beats[beat];
    return { text, illustration_prompt: setting + ' with a warm lantern', emoji: beat === 0 ? where[3] : beat === 8 ? '🏮' : '✨' };
  });
  return { title: language.title(n, part), pages, moral: value[index + 3], questions: meta.askQuestions ? language.questions : undefined };
}

/** Uses original, age-aware local story templates when no provider is reachable. */
export function offlineStory(meta, sequel = false) {
  return normalizeStory(makePages(meta, sequel), { ...meta, source: 'offline' });
}
export function canReadOffline(error) {
  return !error.status || error.status >= 500;
}
export function offlineRewrite(story, index, style) {
  const page = story.pages[index];
  const language = languages[story.language];
  const base = page.originalText || page.text;
  const next = style === 'funnier' ? 'funny' : style === 'calmer' ? 'calm' : (page.localStyle === 'regenerate' ? 'adventurous' : 'regenerate');
  const replacement = { ...page, text: base + ' ' + language.tone[next], originalText: base, localStyle: next };
  return { ...story, pages: story.pages.map((item, i) => i === index ? replacement : item) };
}
