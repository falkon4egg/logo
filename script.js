// ===================================================
// Просодический практикум — логика сайта
// Упражнения описаны в массиве EXERCISES: чтобы добавить новое,
// допишите ещё один объект по образцу — остальной код трогать не нужно.
// ===================================================

// ---------- 1. Вкладки ----------
const tabButtons = document.querySelectorAll('.tab-btn');
const tabs = document.querySelectorAll('.tab');

function openTab(name) {
  tabButtons.forEach(function (b) { b.classList.toggle('active', b.dataset.tab === name); });
  tabs.forEach(function (t) { t.classList.toggle('active', t.id === name); });
  window.scrollTo(0, 0);
}
tabButtons.forEach(function (b) {
  b.addEventListener('click', function () { openTab(b.dataset.tab); });
});
// Кнопка «Начать занятие» на главной
document.getElementById('start-btn').addEventListener('click', function () {
  openTab('exercises');
  speak('Начинаем! Выбери игру.');
});

// ---------- 2. Звук и голос ----------
// Создать фразу для озвучки.
// p — { text, pitch, rate, volume, voice }: высота (0.1–2), скорость, громкость (0–1), голос
function makeUtterance(p) {
  const phrase = new SpeechSynthesisUtterance(p.text);
  if (p.voice) {
    phrase.voice = p.voice;
    phrase.lang = p.voice.lang;
  } else {
    phrase.lang = 'ru-RU';
  }
  phrase.pitch = p.pitch || 1;
  phrase.rate = p.rate || 0.9;
  phrase.volume = p.volume === undefined ? 1 : p.volume;
  return phrase;
}

// Озвучка текста голосом браузера (Web Speech API)
function speak(text, pitch, rate) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(makeUtterance({ text: text, pitch: pitch, rate: rate }));
}

// Произнести несколько фраз по очереди с паузой gap (мс) между ними
function speakSeq(parts, gap) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  let i = 0;
  (function next() {
    if (i >= parts.length) return;
    const phrase = makeUtterance(parts[i++]);
    phrase.onend = function () { setTimeout(next, gap || 300); };
    window.speechSynthesis.speak(phrase);
  })();
}

// Список голосов браузера. Он загружается не сразу, поэтому ловим событие voiceschanged.
let VOICES = [];
function loadVoices() {
  if ('speechSynthesis' in window) VOICES = window.speechSynthesis.getVoices();
}
loadVoices();
if ('speechSynthesis' in window) window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

// Ищем мужской и женский русские голоса по имени
const MALE_RE = /\bmale\b|\bman\b|dmitr|pavel|yuri|maxim|artem|mikhail|ivan|aleksandr|alexander|nikolai|дмитрий|павел|юрий|максим|арт[её]м|михаил|иван|александр|николай/i;
const FEMALE_RE = /female|woman|irina|milena|svetlana|ekaterina|dari|alena|alyona|anna|tatyana|elena|katya|google|ирина|милена|светлана|екатерина|дари|ал[её]на|анна|татьяна|елена/i;
function findTimbreVoices() {
  const ru = VOICES.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf('ru') === 0; });
  const isMale = function (v) { return MALE_RE.test(v.name) && !/female|woman/i.test(v.name); };
  const isFemale = function (v) { return FEMALE_RE.test(v.name); };

  // «папин»: мужской русский → первый русский → любой мужской → первый в списке
  const papa = ru.find(isMale) || ru[0] || VOICES.find(isMale) || VOICES[0] || null;
  // «детский»: женский русский → другой русский → любой женский → любой другой голос
  const notPapa = function (v) { return v !== papa; };
  const child = ru.find(function (v) { return notPapa(v) && isFemale(v); }) ||
    ru.find(notPapa) ||
    VOICES.find(function (v) { return notPapa(v) && isFemale(v); }) ||
    VOICES.find(notPapa) || null;
  return { papa: papa, child: child, ruCount: ru.length };
}

// Вывести в консоль (F12 → Console) все голоса и выбранную пару — для отладки
let voicesLogged = false;
function logTimbreVoices() {
  const f = findTimbreVoices();
  if (!voicesLogged) {
    voicesLogged = true;
    console.log('Все голоса браузера (' + VOICES.length + '):');
    console.table(VOICES.map(function (v) { return { name: v.name, lang: v.lang }; }));
  }
  console.log('«Чей голосок?» папин:', f.papa ? f.papa.name + ' (' + f.papa.lang + ')' : 'нет',
    '| детский:', f.child ? f.child.name + ' (' + f.child.lang + ')' : 'нет',
    '| русских голосов:', f.ruCount);
  return f;
}

// Превратить описание «как говорить» в параметры для makeUtterance.
// s — { text, pitch, rate, volume, voice, timbre, pitchK, rateK }:
//   voice: 'papa' | 'child' — взять мужской или женский голос из getVoices() (высота и скорость заданы прямо);
//   timbre: 'papa' | 'child' — как в «Чей голосок?»: профиль timbreProfile из ex.voices,
//           pitchK и rateK — множители, чтобы получить, например, «басовитого медведя» или «мышку».
// text — если задан, заменяет s.text (так добавляют знак ? . ! к одной и той же фразе).
function clampNum(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }
function resolveSpeech(ex, s, text) {
  const p = { text: text !== undefined ? text : s.text, pitch: s.pitch, rate: s.rate, volume: s.volume };
  if (s.timbre) {
    loadVoices();
    const t = timbreProfile(ex, s.timbre);
    p.voice = t.voice;
    p.pitch = t.pitch * (s.pitchK || 1);
    p.rate = t.rate * (s.rateK || 1);
    p.volume = t.volume;
  } else if (s.voice) {
    loadVoices();
    p.voice = findTimbreVoices()[s.voice] || undefined;
  }
  if (p.pitch !== undefined) p.pitch = clampNum(p.pitch, 0.1, 2);
  if (p.rate !== undefined) p.rate = clampNum(p.rate, 0.1, 3);
  return p;
}

// Короткие звуковые сигналы (Web Audio API)
let audioCtx = null;
function beep(startDelay, duration, volume, freq) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = freq || 800;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const start = audioCtx.currentTime + startDelay;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

// Случайная похвала
const PRAISE = ['Молодец!', 'Отлично!', 'Умница!', 'Здорово получилось!', 'Супер, так держать!'];
function praise() {
  return PRAISE[Math.floor(Math.random() * PRAISE.length)];
}

// Перемешать массив (чтобы предметы лежали в случайном порядке)
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Быстро создать элемент: el('div', 'класс', 'текст')
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------- 3. Перетаскивание мышью и пальцем (Pointer Events) ----------
// Работает и на компьютере, и на планшете.
// Зона, куда можно бросить, имеет класс .drop.
// data-cap="1" — в зоне помещается только один предмет.
function makeDraggable(item, card, onTap) {
  item.classList.add('draggable');

  item.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    const rect = item.getBoundingClientRect();
    const shiftX = e.clientX - rect.left;
    const shiftY = e.clientY - rect.top;
    const startX = e.clientX;
    const startY = e.clientY;
    const homeParent = item.parentNode;       // откуда взяли
    const homeNext = item.nextSibling;
    let moved = false;
    let overZone = null;

    function zoneUnder(x, y) {
      const below = document.elementFromPoint(x, y);
      const zone = below ? below.closest('.drop') : null;
      return zone && card.contains(zone) ? zone : null; // только зоны этого упражнения
    }

    function onMove(ev) {
      if (!moved && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) < 6) return;
      if (!moved) {
        moved = true;
        // «поднимаем» предмет и ведём его за пальцем
        item.classList.add('dragging');
        item.style.position = 'fixed';
        item.style.width = rect.width + 'px';
      }
      item.style.left = ev.clientX - shiftX + 'px';
      item.style.top = ev.clientY - shiftY + 'px';
      const zone = zoneUnder(ev.clientX, ev.clientY);
      if (zone !== overZone) {
        if (overZone) overZone.classList.remove('over');
        if (zone) zone.classList.add('over');
        overZone = zone;
      }
    }

    function onUp(ev) {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      if (overZone) overZone.classList.remove('over');

      if (!moved) { // это было просто нажатие
        if (onTap) onTap(item);
        return;
      }
      const zone = zoneUnder(ev.clientX, ev.clientY);
      item.classList.remove('dragging');
      item.style.position = '';
      item.style.left = '';
      item.style.top = '';
      item.style.width = '';

      if (zone) {
        // если в ячейке уже есть предмет — возвращаем его в общую зону
        if (zone.dataset.cap === '1') {
          const old = zone.querySelector('.draggable');
          if (old && old !== item) card.querySelector('.pool').appendChild(old);
        }
        zone.appendChild(item);
      } else {
        homeParent.insertBefore(item, homeNext); // бросили мимо — вернётся на место
      }
      card.classList.remove('win', 'wrong');
      card.querySelector('.message').textContent = '';
    }

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  });
}

// ---------- 4. Описание всех упражнений ----------
// type — механика: count, sequence, sort, stressDrag, timbre, choice
// Общие настройки «папиного» и «детского» голосов (используют все упражнения на тембр)
const TIMBRE_VOICES = {
  papa: {
    icon: '👨', label: 'Папин',
    withVoice: { pitch: 0.7, rate: 0.85 },           // свой голос + низкий тон
    fallback: { pitch: 0.4, rate: 0.7, volume: 0.5 }  // если второго голоса нет
  },
  child: {
    icon: '👧', label: 'Детский',
    withVoice: { pitch: 1.5, rate: 1.15 },           // другой голос + высокий тон
    fallback: { pitch: 1.7, rate: 1.4, volume: 1.0 }
  }
};

const EXERCISES = [
  // --- ТЕМП ---
  {
    comp: 'tempo', type: 'count',
    title: 'Снежинки по хлопкам',
    instr: 'Послушай хлопки. Сколько раз хлопнули — столько снежинок перетащи в домики. Похлопай вместе со мной!',
    item: '❄', items: 6, cells: 5, beats: 3, interval: 0.35
  },
  // Сортировка: карточки озвучиваются медленно (rate 0.5) или быстро (rate 1.6)
  {
    comp: 'tempo', type: 'sort',
    title: 'Медведь и зайчик',
    instr: 'Нажми на карточку и послушай. Если говорят медленно, как медведь, — неси к медведю. Если быстро, как зайчик, — к зайчику.',
    bins: [{ id: 'slow', title: '🐻 Медленно, как медведь' }, { id: 'fast', title: '🐰 Быстро, как зайчик' }],
    cards: [
      { text: 'Сугробы белые', bin: 'slow', pitch: 0.9, rate: 0.5 },
      { text: 'Санки едут', bin: 'fast', pitch: 1.1, rate: 1.7 },
      { text: 'Мороз трещит', bin: 'slow', pitch: 0.9, rate: 0.5 },
      { text: 'Снег летит', bin: 'fast', pitch: 1.1, rate: 1.7 }
    ]
  },
  // Последовательность: одна и та же фраза звучит с разной скоростью (say.rate)
  {
    comp: 'tempo', type: 'sequence',
    title: 'Санки с горки',
    instr: 'Санки катятся с горки всё быстрее. Нажимай на картинки и слушай. Выложи от самого медленного к самому быстрому.',
    show: '🐢 медленно → 🐇 быстро',
    pieces: {
      slow: { s: '🐢', say: { text: 'Санки едут с горки', pitch: 0.9, rate: 0.45 } },
      mid: { s: '🦊', say: { text: 'Санки едут с горки', pitch: 1, rate: 0.9 } },
      fast: { s: '🐇', say: { text: 'Санки едут с горки', pitch: 1.1, rate: 1.8 } }
    },
    pattern: ['slow', 'mid', 'fast']
  },
  // --- РИТМ ---
  {
    comp: 'rhythm', type: 'sequence',
    title: 'Сосульки на ритм',
    instr: 'Повтори ритм: хлоп-хлоп-пауза-хлоп. Сосулька — это хлопок, сугробик — пауза.',
    show: '● ● _ ●',
    pieces: { clap: { s: '🧊', tone: [0.15, 0.5] }, pause: { s: '☁️', tone: null } },
    pattern: ['clap', 'clap', 'pause', 'clap']
  },
  {
    comp: 'rhythm', type: 'sequence',
    title: 'Лыжня',
    instr: 'Послушай: долгий шаг — короткий шаг. Лыжа — долгий звук, снежинка — короткий. Выложи лыжню по образцу.',
    show: '— • — •',
    pieces: { long: { s: '🎿', tone: [0.55, 0.5] }, short: { s: '❄', tone: [0.12, 0.5] } },
    pattern: ['long', 'short', 'long', 'short']
  },
  // Счёт слогов: слово произносится по слогам, на каждый слог — одна снежинка
  {
    comp: 'rhythm', type: 'count',
    title: 'Снеговик хлопает слоги',
    instr: 'Снеговик называет слово по слогам. Сколько слогов услышишь — столько снежинок перетащи в домики. Хлопай вместе с ним!',
    items: 6, cells: 5, gap: 450, rate: 0.75,
    words: [
      { word: 'снеговик', icon: '⛄', syl: ['сне', 'го', 'вик'] },
      { word: 'ёлка', icon: '🎄', syl: ['ёл', 'ка'] },
      { word: 'санки', icon: '🛷', syl: ['сан', 'ки'] },
      { word: 'варежки', icon: '🧤', syl: ['ва', 'реж', 'ки'] },
      { word: 'снегурочка', icon: '👧', syl: ['сне', 'гу', 'роч', 'ка'] },
      { word: 'сосулька', icon: '🧊', syl: ['со', 'суль', 'ка'] },
      { word: 'снег', icon: '❄', syl: ['снег'] },
      { word: 'лыжи', icon: '🎿', syl: ['лы', 'жи'] }
    ]
  },
  // Длинные и короткие звуки: один и тот же слог «ляп» — быстро (короткий) или очень медленно (длинный)
  {
    comp: 'rhythm', type: 'sequence',
    title: 'Лепим снежки',
    instr: 'Мы лепим снежки. Маленький снежок — короткий звук, большой снежок — длинный. Послушай ритм и выложи снежки по порядку.',
    show: '• • — • —',
    pieces: {
      short: { s: '⚪', cls: 'size-s', say: { text: 'ляп', pitch: 1.3, rate: 2 } },
      long: { s: '⚪', cls: 'size-l', say: { text: 'ляп', pitch: 0.9, rate: 0.3 } }
    },
    pattern: ['short', 'short', 'long', 'short', 'long'],
    gap: 250
  },
  // --- ИНТОНАЦИЯ ---
  // pitch у карточки — с какой высотой голоса её произносить
  {
    comp: 'intonation', type: 'sort',
    title: 'Ёлочки вверх-вниз',
    instr: 'Нажми на фразу и послушай. Если голос поднимается — неси на высокую ёлочку, если опускается — на низкую.',
    bins: [{ id: 'up', title: '🎄⬆️ Голос вверх' }, { id: 'down', title: '🌲⬇️ Голос вниз' }],
    cards: [
      { text: 'Снег идёт?', bin: 'up', pitch: 1.5 },
      { text: 'Снег идёт.', bin: 'down', pitch: 0.6 },
      { text: 'Это санки?', bin: 'up', pitch: 1.5 },
      { text: 'Это санки.', bin: 'down', pitch: 0.6 }
    ]
  },
  {
    comp: 'intonation', type: 'sort',
    title: 'Спокойно или восклицательно',
    instr: 'Сначала сравни: нажми «Послушать спокойно» и «Послушать восклицательно». Потом нажимай на карточки, слушай и раскладывай.',
    // переключатель для сравнения: одна фраза двумя голосами
    compare: {
      text: 'Пришла зима',
      calm: { pitch: 0.7, rate: 0.8 },
      excl: { pitch: 1.8, rate: 1.05 }
    },
    bins: [{ id: 'calm', title: '😌 Спокойно' }, { id: 'excl', title: '🤩 Восклицательно' }],
    cards: [
      { text: 'Пришла зима.', bin: 'calm', pitch: 0.7, rate: 0.8 },
      { text: 'Пришла зима!', bin: 'excl', pitch: 1.8, rate: 1.05 },
      { text: 'Снег идёт.', bin: 'calm', pitch: 0.7, rate: 0.8 },
      { text: 'Снег идёт!', bin: 'excl', pitch: 1.8, rate: 1.05 }
    ]
  },
  // Выбор: одна и та же фраза звучит как вопрос, рассказ или восклицание (знак в конце + высота голоса)
  {
    comp: 'intonation', type: 'choice',
    title: 'Вопрос снеговика',
    instr: 'Снеговик что-то говорит. Послушай: он спросил, рассказал или воскликнул? Выбери карточку.',
    stage: '⛄',
    texts: ['Снег идёт', 'Это твои санки', 'Пришла зима', 'Ёлка зелёная'],
    options: [
      { key: 'ask', icon: '❓', label: 'Спросил', style: { suffix: '?', pitch: 1.5, rate: 0.9 } },
      { key: 'tell', icon: '💬', label: 'Рассказал', style: { suffix: '.', pitch: 0.7, rate: 0.85 } },
      { key: 'shout', icon: '❗', label: 'Воскликнул', style: { suffix: '!', pitch: 1.8, rate: 1.1 } }
    ],
    compare: true
  },
  // Выбор: эмоция Деда Мороза передаётся высотой и скоростью, голос — мужской из getVoices()
  {
    comp: 'intonation', type: 'choice',
    title: 'Эмоции Деда Мороза',
    instr: 'Дед Мороз говорит фразу. Послушай голос: он радуется, грустит или удивляется?',
    stage: '🎅',
    texts: ['Вот и Новый год', 'Выпал снег', 'Пришли дети', 'Я принёс подарки'],
    options: [
      { key: 'joy', icon: '😄', label: 'Радостно', style: { suffix: '!', voice: 'papa', pitch: 1.5, rate: 1.15 } },
      { key: 'sad', icon: '😢', label: 'Грустно', style: { suffix: '.', voice: 'papa', pitch: 0.4, rate: 0.55 } },
      { key: 'wow', icon: '😮', label: 'Удивлённо', style: { suffix: '?!', voice: 'papa', pitch: 1.9, rate: 0.85 } }
    ],
    compare: true
  },
  // --- СИЛА ГОЛОСА ---
  {
    comp: 'voice', type: 'sequence',
    title: 'Снегопад: тише — громче',
    instr: 'Разложи снегопад от самого тихого к самому громкому. Скажи «у-у-у» сначала тихо, потом громче, потом громко, как вьюга!',
    show: '🤫 → 🔉 → 📢',
    pieces: {
      quiet: { s: '❄', cls: 'size-s', tone: [0.4, 0.08] },
      mid: { s: '❄', cls: 'size-m', tone: [0.4, 0.3] },
      loud: { s: '🌨️', cls: 'size-l', tone: [0.4, 0.8] }
    },
    pattern: ['quiet', 'mid', 'loud']
  },
  // Последовательность: эхо затихает — громкость 1 → 0.5 → 0.15 (плюс скорость и высота, чтобы разница слышалась на любом голосе)
  {
    comp: 'voice', type: 'sequence',
    title: 'Эхо в зимнем лесу',
    instr: 'Ты крикнул в лесу «Ау!», и эхо отвечает всё тише. Нажимай на ёлочки и слушай. Выложи от самого громкого эха к самому тихому.',
    show: '📢 → 🔉 → 🤫',
    pieces: {
      loud: { s: '🌲', cls: 'size-l', say: { text: 'Ау', pitch: 1.2, rate: 0.9, volume: 1 } },
      mid: { s: '🌲', cls: 'size-m', say: { text: 'Ау', pitch: 1, rate: 0.8, volume: 0.5 } },
      quiet: { s: '🌲', cls: 'size-s', say: { text: 'Ау', pitch: 0.8, rate: 0.7, volume: 0.15 } }
    },
    pattern: ['loud', 'mid', 'quiet'],
    gap: 500
  },
  // Выбор: фраза сказана шёпотом (тихо) или громко
  {
    comp: 'voice', type: 'choice',
    title: 'Тихо, мишка спит',
    instr: 'В берлоге спит мишка. Послушай фразу: её сказали тихо, чтобы не разбудить мишку, или громко?',
    stage: '🐻💤',
    texts: ['Идёт снегопад', 'Мы лепим снеговика', 'Бегут санки', 'Светит луна'],
    options: [
      { key: 'quiet', icon: '🤫', label: 'Тихо', style: { pitch: 0.8, rate: 0.7, volume: 0.15 } },
      { key: 'loud', icon: '📢', label: 'Громко', style: { pitch: 1.2, rate: 1, volume: 1 } }
    ],
    compare: true
  },
  // --- УДАРЕНИЕ ---
  {
    comp: 'stress', type: 'stressDrag',
    title: 'Большая снежинка',
    instr: 'Послушай слово (нажми 🔊). Положи большую снежинку на слог, который звучит сильнее всех.',
    words: [
      { word: 'сугроб', syl: ['СУГ', 'РОБ'], stress: 1 },
      { word: 'снежинка', syl: ['СНЕ', 'ЖИН', 'КА'], stress: 1 },
      { word: 'варежки', syl: ['ВА', 'РЕЖ', 'КИ'], stress: 0 }
    ]
  },
  {
    comp: 'stress', type: 'stressDrag',
    title: 'Ёлка, мороз, коньки',
    instr: 'Послушай слово (нажми 🔊). Положи большую снежинку на слог, который звучит сильнее всех.',
    rate: 0.7,
    words: [
      { word: 'ёлка', syl: ['ЁЛ', 'КА'], stress: 0 },
      { word: 'мороз', syl: ['МО', 'РОЗ'], stress: 1 },
      { word: 'коньки', syl: ['КОНЬ', 'КИ'], stress: 1 }
    ]
  },
  // В этом упражнении есть подсказка 🐢: слово по слогам, ударный слог звучит громче и выше
  {
    comp: 'stress', type: 'stressDrag',
    title: 'Метель, лопата, валенки',
    instr: 'Нажми 🔊 — слово целиком, или 🐢 — по слогам. Положи большую снежинку на слог, который звучит сильнее всех.',
    rate: 0.8, syllableHint: true,
    words: [
      { word: 'метель', syl: ['МЕ', 'ТЕЛЬ'], stress: 1 },
      { word: 'лопата', syl: ['ЛО', 'ПА', 'ТА'], stress: 1 },
      { word: 'валенки', syl: ['ВА', 'ЛЕН', 'КИ'], stress: 0 }
    ]
  },
  // --- ТЕМБР ---
  {
    id: 'timbre', comp: 'timbre', type: 'timbre',
    title: 'Чей голосок?',
    instr: 'Послушай слово и угадай — чей это голос: папин или детский?',
    words: ['снежинка', 'варежки', 'сугроб', 'санки', 'снеговик'],
    // Как звучит голос:
    // 1) берём ДВА РАЗНЫХ voice из speechSynthesis.getVoices(): мужской — «папин»,
    //    женский — «детский» (если русских мало — любые два разных из списка);
    // 2) если в браузере всего один голос — отличаем высотой, скоростью и громкостью (fallback).
    voices: TIMBRE_VOICES,
    comparePause: 1000 // пауза между голосами в «Сравнить оба голоса», мс
  },
  // Выбор среди трёх героев: «папин» голос (низкий) — медведь, «детский» — Снегурочка и мышка (мышка выше и быстрее)
  {
    comp: 'timbre', type: 'choice',
    title: 'Кто в теремке?',
    instr: 'В зимнем теремке кто-то говорит. Послушай голос и угадай: это медведь, Снегурочка или мышка?',
    stage: '🏠',
    texts: ['Здравствуйте, ребята', 'Пустите погреться', 'Какой мороз сегодня'],
    voices: TIMBRE_VOICES,
    showVoices: true,
    options: [
      { key: 'bear', icon: '🐻', label: 'Медведь', style: { timbre: 'papa', pitchK: 0.8, rateK: 0.9 } },
      { key: 'girl', icon: '👧', label: 'Снегурочка', style: { timbre: 'child', pitchK: 1, rateK: 1 } },
      { key: 'mouse', icon: '🐭', label: 'Мышка', style: { timbre: 'child', pitchK: 1.3, rateK: 1.25 } }
    ],
    compare: true
  },
  // Сортировка: каждая фраза звучит «большим» (низкий мужской голос) или «маленьким» (тонкий женский голос) снеговиком
  {
    comp: 'timbre', type: 'sort',
    title: 'Большой и маленький снеговик',
    instr: 'Нажми на карточку и послушай. Низкий голос — у большого снеговика, тонкий голосок — у маленького. Разложи карточки.',
    voices: TIMBRE_VOICES,
    bins: [{ id: 'big', title: '⛄ Большой — низкий голос' }, { id: 'small', title: '☃️ Маленький — тонкий голосок' }],
    cards: [
      { text: 'Я самый большой', bin: 'big', timbre: 'papa', pitchK: 0.85, rateK: 0.9 },
      { text: 'Я совсем маленький', bin: 'small', timbre: 'child', pitchK: 1.15, rateK: 1.1 },
      { text: 'Сугроб мне по пояс', bin: 'big', timbre: 'papa', pitchK: 0.85, rateK: 0.9 },
      { text: 'Хочу кататься на санках', bin: 'small', timbre: 'child', pitchK: 1.15, rateK: 1.1 }
    ]
  }
];

// Подписи для кнопок меню компонентов, которых нет в index.html
const COMP_LABELS = { timbre: '🎭 Тембр' };

// ---------- 5. Механики упражнений ----------
// Каждая функция рисует игру внутри area и возвращает функцию проверки.
// Проверка возвращает true (верно), false (ошибка) или текст-подсказку.

// Счёт: послушай N сигналов — перетащи N предметов
// Если у упражнения задан список words — каждый раунд берётся случайное слово,
// которое произносится по слогам (один слог = одна снежинка).
function buildCount(ex, card, area) {
  const round = ex.words ? ex.words[Math.floor(Math.random() * ex.words.length)] : null;
  const beats = round ? round.syl.length : ex.beats;

  if (round) area.appendChild(el('div', 'pattern', round.icon)); // картинка слова
  const listen = el('button', 'big-btn light', round ? '👂 Слушать по слогам' : '👂 Послушать');
  listen.addEventListener('click', function () {
    if (round) {
      // слоги по очереди, с паузой между ними
      speakSeq(round.syl.map(function (s) { return { text: s, pitch: 1.1, rate: ex.rate }; }), ex.gap);
    } else {
      for (let i = 0; i < beats; i++) beep(i * ex.interval, 0.12, 0.6, 700);
    }
  });
  area.appendChild(listen);
  if (round) {
    const whole = el('button', 'big-btn light', '🔊 Слово целиком');
    whole.addEventListener('click', function () { speak(round.word, 1.1, 0.8); });
    area.appendChild(whole);
  }

  const pool = el('div', 'pool drop');
  for (let i = 0; i < ex.items; i++) {
    const item = el('div', '', ex.item);
    makeDraggable(item, card);
    pool.appendChild(item);
  }
  const slots = el('div', 'slots');
  for (let i = 0; i < ex.cells; i++) {
    const slot = el('div', 'slot drop');
    slot.dataset.cap = '1';
    slots.appendChild(slot);
  }
  area.append(pool, slots);

  return function check() {
    const placed = slots.querySelectorAll('.draggable').length;
    if (placed === 0) return 'Перетащи предметы в домики ⬇️';
    return placed === beats;
  };
}

// Последовательность: выложи предметы в окошки по образцу
function buildSequence(ex, card, area) {
  area.appendChild(el('div', 'pattern', ex.show));
  // Если у предметов есть say ({ text, pitch, rate, volume }) — образец проговаривается голосом,
  // а нажатие на предмет озвучивает его отдельно. Иначе звучат короткие сигналы (tone).
  const spoken = ex.pattern.every(function (t) { return ex.pieces[t].say; }) && 'speechSynthesis' in window;
  const listen = el('button', 'big-btn light', '👂 Послушать');
  listen.addEventListener('click', function () {
    if (spoken) {
      speakSeq(ex.pattern.map(function (t) { return resolveSpeech(ex, ex.pieces[t].say); }), ex.gap || 350);
      return;
    }
    ex.pattern.forEach(function (type, i) {
      const tone = ex.pieces[type].tone;
      if (tone) beep(i * 0.8, tone[0], tone[1], 650);
    });
  });
  area.appendChild(listen);

  const pool = el('div', 'pool drop');
  shuffle(ex.pattern).forEach(function (type) {
    const p = ex.pieces[type];
    const item = el('div', p.cls || '', p.s);
    item.dataset.type = type;
    makeDraggable(item, card, p.say ? function () { speakSeq([resolveSpeech(ex, p.say)]); } : undefined);
    pool.appendChild(item);
  });
  const slots = el('div', 'slots');
  ex.pattern.forEach(function (_, i) {
    const slot = el('div', 'slot drop');
    slot.dataset.cap = '1';
    slot.dataset.num = i + 1;
    slots.appendChild(slot);
  });
  area.append(pool, slots);

  return function check() {
    const answer = Array.from(slots.children).map(function (s) {
      const item = s.querySelector('.draggable');
      return item ? item.dataset.type : null;
    });
    if (answer.includes(null)) return 'Заполни все окошки ❄';
    return answer.every(function (t, i) { return t === ex.pattern[i]; });
  };
}

// Сортировка: разложи карточки по корзинам
function buildSort(ex, card, area) {
  if (ex.compare) area.appendChild(buildCompare(ex.compare));

  const pool = el('div', 'pool drop');
  shuffle(ex.cards).forEach(function (c) {
    const item = el('div', 'card-item', c.text);
    item.dataset.bin = c.bin;
    // нажатие — озвучка со своей высотой, скоростью, громкостью и голосом (см. resolveSpeech)
    makeDraggable(item, card, function () { speakSeq([resolveSpeech(ex, c)]); });
    pool.appendChild(item);
  });
  const bins = el('div', 'bins');
  ex.bins.forEach(function (b) {
    const bin = el('div', 'bin drop');
    bin.dataset.id = b.id;
    bin.appendChild(el('div', 'bin-title', b.title));
    bins.appendChild(bin);
  });
  area.append(pool, bins);

  return function check() {
    if (pool.querySelector('.draggable')) return 'Разложи все карточки 👆';
    let ok = true;
    bins.querySelectorAll('.draggable').forEach(function (item) {
      if (item.dataset.bin !== item.parentNode.dataset.id) ok = false;
    });
    return ok;
  };
}

// Переключатель «Послушать спокойно / Послушать восклицательно»
function buildCompare(cmp) {
  const box = el('div', 'compare');
  box.appendChild(el('div', 'compare-phrase', '«' + cmp.text + '»'));
  const sw = el('div', 'switch');
  const options = [
    { key: 'calm', label: '😌 Послушать спокойно', caption: 'спокойно' },
    { key: 'excl', label: '🤩 Послушать восклицательно', caption: 'восклицательно' }
  ];
  options.forEach(function (o) {
    const col = el('div', 'switch-col');
    const btn = el('button', 'switch-btn', o.label);
    btn.addEventListener('click', function () {
      sw.querySelectorAll('.switch-btn').forEach(function (b) { b.classList.remove('on'); });
      btn.classList.add('on');
      const v = cmp[o.key];
      speak(cmp.text + (o.key === 'excl' ? '!' : '.'), v.pitch, v.rate);
    });
    col.append(btn, el('div', 'switch-cap', o.caption));
    sw.appendChild(col);
  });
  box.appendChild(sw);
  return box;
}

// Ударение: положи большую снежинку на ударный слог
function buildStressDrag(ex, card, area) {
  const pool = el('div', 'pool drop');
  const words = el('div', 'words');
  ex.words.forEach(function (w) {
    const flake = el('div', '', '❄');
    makeDraggable(flake, card);
    pool.appendChild(flake);

    const row = el('div', 'word-row');
    const say = el('button', 'say-btn', '🔊');
    say.addEventListener('click', function () { speak(w.word, ex.pitch, ex.rate); });
    row.appendChild(say);
    if (ex.syllableHint) {
      // подсказка: слово по слогам, ударный слог громче, выше и протяжнее
      const slow = el('button', 'say-btn', '🐢');
      slow.title = 'Слово по слогам';
      slow.addEventListener('click', function () {
        speakSeq(w.syl.map(function (s, i) {
          return i === w.stress
            ? { text: s.toLowerCase(), pitch: 1.4, rate: 0.5, volume: 1 }
            : { text: s.toLowerCase(), pitch: 0.9, rate: 0.8, volume: 0.6 };
        }), 250);
      });
      row.appendChild(slow);
    }
    w.syl.forEach(function (s, i) {
      const syl = el('div', 'slot syl drop');
      syl.dataset.cap = '1';
      syl.dataset.index = i;
      syl.appendChild(el('span', '', s));
      row.appendChild(syl);
    });
    row.dataset.stress = w.stress;
    words.appendChild(row);
  });
  area.append(pool, words);

  return function check() {
    if (pool.querySelector('.draggable')) return 'Положи все снежинки ❄';
    let ok = true;
    words.querySelectorAll('.word-row').forEach(function (row) {
      const flakes = row.querySelectorAll('.draggable');
      if (flakes.length !== 1 || flakes[0].parentNode.dataset.index !== row.dataset.stress) ok = false;
    });
    return ok;
  };
}

// Настройки голоса для «папиного» (papa) или «детского» (child) варианта
function timbreProfile(ex, key) {
  const f = findTimbreVoices();
  const v = ex.voices[key];
  if (f.papa && f.child && f.papa !== f.child) {
    // два разных голоса: обязательно передаём voice в SpeechSynthesisUtterance
    return { voice: f[key], pitch: v.withVoice.pitch, rate: v.withVoice.rate, volume: 1, mode: 'voices' };
  }
  // голос один или голосов нет — отличаем высотой, скоростью и громкостью
  return { voice: f.papa, pitch: v.fallback.pitch, rate: v.fallback.rate, volume: v.fallback.volume, mode: 'one' };
}

// Тембр: послушай слово и угадай, чей голос — папин или детский
function buildTimbre(ex, card, area) {
  // каждый раунд (и после «Заново») — случайное слово и случайный голос
  const word = ex.words[Math.floor(Math.random() * ex.words.length)];
  const answer = Math.random() < 0.5 ? 'papa' : 'child';
  let heard = false;
  let chosen = null;

  const top = el('div', 'timbre-top');
  const listen = el('button', 'big-btn', '👂 Послушать');
  listen.addEventListener('click', function () {
    heard = true;
    loadVoices();
    const p = timbreProfile(ex, answer);
    p.text = word;
    speakSeq([p]);
    showInfo();
  });
  // образец: то же слово сначала мужским («папиным»), потом женским («детским») голосом
  const sample = el('button', 'big-btn light', '🔁 Сравнить оба голоса');
  sample.addEventListener('click', function () {
    loadVoices();
    const papa = timbreProfile(ex, 'papa');
    const child = timbreProfile(ex, 'child');
    papa.text = word;
    child.text = word;
    speakSeq([papa, child], ex.comparePause); // явная пауза между голосами
    showInfo();
  });
  top.append(listen, sample);
  area.appendChild(top);

  const choices = el('div', 'timbre-choices');
  ['papa', 'child'].forEach(function (key) {
    const v = ex.voices[key];
    const btn = el('button', 'timbre-card');
    btn.dataset.key = key;
    btn.append(el('span', 'timbre-icon', v.icon), el('span', 'timbre-label', v.label));
    btn.addEventListener('click', function () {
      chosen = key;
      choices.querySelectorAll('.timbre-card').forEach(function (b) { b.classList.remove('chosen'); });
      btn.classList.add('chosen');
      card.querySelector('.check-btn').click(); // сразу проверяем выбор
    });
    choices.appendChild(btn);
  });
  area.appendChild(choices);

  // подсказка для взрослого: какие голоса нашёл браузер
  const info = el('div', 'timbre-info');
  info.style.cssText = 'font-size:15px;color:#6b8bb0;margin-top:6px';
  area.appendChild(info);
  function showInfo() {
    const f = logTimbreVoices();
    if (f.papa && f.child && f.papa !== f.child) {
      info.textContent = 'Папин: ' + f.papa.name + ' · Детский: ' + f.child.name;
    } else {
      info.textContent = 'В браузере найден только один голос — отличаем высотой, скоростью и громкостью';
    }
  }

  return function check() {
    if (!heard) return 'Сначала нажми «Послушать» 👂';
    if (!chosen) return 'Выбери: папин или детский 👆';
    return chosen === answer;
  };
}

// Выбор: послушай фразу и выбери карточку, которая ей подходит
// (вопрос или рассказ, радость или грусть, тихо или громко, медведь или мышка…).
// ex.texts — фразы, ex.options — варианты: { key, icon, label, style },
// style — как говорить (см. resolveSpeech); style.suffix — знак в конце фразы (? . !).
// Каждый раунд (и после «Заново») — случайная фраза и случайный правильный ответ.
function buildChoice(ex, card, area) {
  const text = ex.texts[Math.floor(Math.random() * ex.texts.length)];
  const answer = ex.options[Math.floor(Math.random() * ex.options.length)].key;
  let heard = false;
  let chosen = null;
  const buttons = {};

  // Параметры озвучки фразы в стиле варианта o
  function utteranceFor(o) {
    return resolveSpeech(ex, o.style, text + (o.style.suffix || ''));
  }

  if (ex.stage) area.appendChild(el('div', 'pattern', ex.stage)); // картинка героя

  const top = el('div', 'timbre-top');
  const listen = el('button', 'big-btn', '👂 Послушать');
  listen.addEventListener('click', function () {
    heard = true;
    loadVoices();
    speakSeq([utteranceFor(ex.options.find(function (o) { return o.key === answer; }))]);
    showInfo();
  });
  top.appendChild(listen);

  if (ex.compare) {
    // образец: та же фраза во всех вариантах по очереди, карточка подсвечивается, пока звучит
    const all = el('button', 'big-btn light', '🔁 Послушать все варианты');
    all.addEventListener('click', function () {
      if (!('speechSynthesis' in window)) return;
      loadVoices();
      window.speechSynthesis.cancel();
      let i = 0;
      (function next() {
        Object.keys(buttons).forEach(function (k) { buttons[k].classList.remove('playing'); });
        if (i >= ex.options.length) return;
        const o = ex.options[i++];
        const phrase = makeUtterance(utteranceFor(o));
        phrase.onstart = function () { buttons[o.key].classList.add('playing'); };
        phrase.onend = function () { setTimeout(next, 700); };
        window.speechSynthesis.speak(phrase);
      })();
      showInfo();
    });
    top.appendChild(all);
  }
  area.appendChild(top);

  const choices = el('div', 'timbre-choices' + (ex.options.length > 2 ? ' three' : ''));
  ex.options.forEach(function (o) {
    const btn = el('button', 'timbre-card');
    btn.dataset.key = o.key;
    btn.append(el('span', 'timbre-icon', o.icon), el('span', 'timbre-label', o.label));
    btn.addEventListener('click', function () {
      chosen = o.key;
      choices.querySelectorAll('.timbre-card').forEach(function (b) { b.classList.remove('chosen'); });
      btn.classList.add('chosen');
      card.querySelector('.check-btn').click(); // сразу проверяем выбор
    });
    buttons[o.key] = btn;
    choices.appendChild(btn);
  });
  area.appendChild(choices);

  // подсказка для взрослого (только там, где важны голоса): какие голоса нашёл браузер
  const info = el('div', 'timbre-info');
  info.style.cssText = 'font-size:15px;color:#6b8bb0;margin-top:6px';
  area.appendChild(info);
  function showInfo() {
    if (!ex.showVoices) return;
    const f = logTimbreVoices();
    info.textContent = f.papa && f.child && f.papa !== f.child
      ? 'Низкий: ' + f.papa.name + ' · Высокий: ' + f.child.name
      : 'В браузере найден только один голос — отличаем высотой, скоростью и громкостью';
  }

  return function check() {
    if (!heard) return 'Сначала нажми «Послушать» 👂';
    if (!chosen) return 'Выбери ответ 👆';
    return chosen === answer;
  };
}

const BUILDERS = {
  count: buildCount,
  sequence: buildSequence,
  sort: buildSort,
  stressDrag: buildStressDrag,
  timbre: buildTimbre,
  choice: buildChoice
};

// ---------- 6. Карточка упражнения ----------
function renderExercise(ex, number) {
  const card = el('div', 'exercise');
  card.dataset.comp = ex.comp;
  if (ex.id) card.id = 'ex-' + ex.id; // например, ex-timbre
  card.appendChild(el('h3', '', 'Упражнение ' + number + '. ' + ex.title));

  const instr = el('p', 'instruction', ex.instr + ' ');
  const sayInstr = el('button', 'say-btn', '🔊');
  sayInstr.title = 'Прослушать задание';
  sayInstr.addEventListener('click', function () { speak(ex.instr); });
  instr.appendChild(sayInstr);
  card.appendChild(instr);

  const area = el('div', 'area');
  card.appendChild(area);
  const message = el('p', 'message');

  let check;
  function build() {
    area.innerHTML = '';
    check = BUILDERS[ex.type](ex, card, area);
  }
  build();

  const controls = el('div', 'controls');
  const checkBtn = el('button', 'big-btn check-btn', '✅ Проверить');
  const resetBtn = el('button', 'big-btn light', '🔄 Заново');
  checkBtn.addEventListener('click', function () {
    card.classList.remove('win', 'wrong');
    void card.offsetWidth; // перезапуск анимации
    const result = check();
    if (result === true) {
      const text = praise();
      message.textContent = text + ' 🎉';
      card.classList.add('win');
      speak(text);
    } else if (result === false) {
      message.textContent = 'Почти! Попробуй ещё раз 💙';
      card.classList.add('wrong');
      speak('Почти! Попробуй ещё раз');
    } else {
      message.textContent = result; // подсказка
      speak(result.replace(/[^\p{L}\p{N}\s,.!?-]/gu, ''));
    }
  });
  resetBtn.addEventListener('click', function () {
    card.classList.remove('win', 'wrong');
    message.textContent = '';
    build();
  });
  controls.append(checkBtn, resetBtn);
  card.append(controls, message);
  return card;
}

// ---------- 7. Список упражнений и меню компонентов ----------
const list = document.getElementById('exercise-list');
EXERCISES.forEach(function (ex, i) {
  list.appendChild(renderExercise(ex, i + 1));
});

// Если у упражнения новый компонент (например, тембр) — добавляем кнопку в меню
const compMenu = document.querySelector('.comp-menu');
EXERCISES.forEach(function (ex) {
  if (!compMenu.querySelector('[data-comp="' + ex.comp + '"]')) {
    const b = el('button', 'comp-btn', COMP_LABELS[ex.comp] || ex.comp);
    b.dataset.comp = ex.comp;
    compMenu.appendChild(b);
  }
});

const compButtons = document.querySelectorAll('.comp-btn');
function showComp(comp) {
  compButtons.forEach(function (b) { b.classList.toggle('active', b.dataset.comp === comp); });
  list.querySelectorAll('.exercise').forEach(function (card) {
    card.style.display = card.dataset.comp === comp ? '' : 'none';
  });
}
compButtons.forEach(function (b) {
  b.addEventListener('click', function () { showComp(b.dataset.comp); });
});
showComp('tempo');

// ---------- 8. Падающий снег на фоне ----------
for (let i = 0; i < 25; i++) {
  const f = el('div', 'bg-flake', '❄');
  f.style.left = Math.random() * 100 + 'vw';
  f.style.fontSize = 10 + Math.random() * 18 + 'px';
  f.style.opacity = 0.4 + Math.random() * 0.5;
  f.style.animationDuration = 8 + Math.random() * 10 + 's';
  f.style.animationDelay = -Math.random() * 15 + 's';
  document.body.appendChild(f);
}

// ---------- 9. Стили переключателя и «угадаек» (добавляются из JS, style.css менять не нужно) ----------
const extraStyle = document.createElement('style');
extraStyle.textContent =
  '.compare{background:#eaf6ff;border-radius:20px;padding:14px;margin:8px 0 12px}' +
  '.compare-phrase{font-size:28px;font-weight:bold;margin-bottom:10px}' +
  '.switch{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}' +
  '.switch-col{display:flex;flex-direction:column;align-items:center}' +
  '.switch-btn{font-size:20px;min-height:64px;padding:12px 20px;border:3px solid #2b7bd6;' +
  'border-radius:16px;background:#fff;color:#1a3a5c;cursor:pointer;font-family:inherit}' +
  '.switch-btn.on{background:#2b7bd6;color:#fff}' +
  '.switch-cap{font-size:18px;color:#6b8bb0;margin-top:6px}' +
  // выбор из трёх карточек (упражнения-«угадайки»): три в ряд и подсветка звучащего варианта
  '.timbre-choices.three{grid-template-columns:repeat(3,1fr);max-width:760px}' +
  '.timbre-choices.three .timbre-icon{font-size:64px}' +
  '.timbre-choices.three .timbre-label{font-size:22px}' +
  '.timbre-card.playing{border-color:#2b7bd6;background:#fff;transform:scale(1.05)}' +
  '@media (max-width:600px){.timbre-choices.three{gap:8px}.timbre-choices.three .timbre-icon{font-size:44px}' +
  '.timbre-choices.three .timbre-label{font-size:16px}.timbre-choices.three .timbre-card{min-height:120px;padding:12px 4px}}';
document.head.appendChild(extraStyle);
