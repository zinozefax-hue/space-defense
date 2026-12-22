// All the numbers and words of the game. Change balance or text here, nowhere else.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});

  TD.config = {
    startMoney: 220,
    startLives: 20,
    sellShare: 0.7,
    maxLevel: 5,
    jumpFade: 0.4, // how much of the lightning is left after each jump
    waveBonus: (n) => 20 + n * 5,
    hpScale: (n) => 1.09 ** (n - 1),
  };

  // Grid cells. Enemies walk from the portal (first point) to the station (last point).
  TD.map = {
    cols: 16,
    rows: 10,
    path: [[0, 1], [5, 1], [5, 3], [2, 3], [2, 8], [5, 8], [5, 6], [8, 6], [8, 1], [14, 1], [14, 3], [11, 3], [11, 6], [14, 6], [14, 8], [8, 8]],
    rocks: [[0, 5], [0, 9], [6, 0], [15, 0], [9, 4], [15, 9], [6, 9], [15, 4]],
  };

  // rate = shots per second, range = cells. Every weapon hits ground and flying enemies alike.
  TD.towers = {
    laser: {
      name: 'לייזר', about: 'יורה מהר', color: '#4fe6ff', cost: 50,
      damage: 9, rate: 2.5, range: 2.3,
      tracks: ['power', 'rate', 'range', 'split', 'burn'],
    },
    particle: {
      name: 'חלקיקים', about: 'זרם שחודר את כולם', color: '#5dffa0', cost: 75,
      damage: 9, rate: 1.6, range: 2.4, width: 0.16,
      tracks: ['power', 'rate', 'range', 'beam', 'weaken'],
    },
    missile: {
      name: 'טילים', about: 'פיצוץ בקבוצה', color: '#ffd23f', cost: 100,
      damage: 24, rate: 0.8, range: 2.7, splash: 0.9,
      tracks: ['power', 'rate', 'range', 'blast', 'twin'],
    },
    tesla: {
      name: 'טסלה', about: 'ברק שקופץ בין אויבים', color: '#b9a2ff', cost: 160,
      damage: 55, rate: 0.7, range: 3, jumps: 2,
      tracks: ['power', 'rate', 'range', 'chain', 'giant'],
    },
  };

  // Upgrade tracks. at = the value at level 0..5; price = share of the tower's own cost for level 1.
  // power, rate and range multiply the tower's number. The others are that tower's own trick.
  TD.trackCost = [1, 1.6, 2.5, 3.8, 5.6];
  TD.tracks = {
    power: { name: 'עוצמה', price: 0.6, at: [1, 1.3, 1.65, 2.1, 2.65, 3.3] },
    rate: { name: 'קצב', price: 0.6, at: [1, 1.14, 1.3, 1.47, 1.66, 1.9] },
    range: { name: 'טווח', price: 0.4, at: [1, 1.07, 1.14, 1.21, 1.29, 1.38] },
    split: { name: 'פיצול', price: 0.9, at: [0, 1, 2, 3, 4, 5], show: (v) => `עוד ${v} קרניים` },
    burn: { name: 'צריבה', price: 0.6, at: [0, 4, 8, 14, 22, 32], show: (v) => `${v} לשנייה` },
    beam: { name: 'רוחב זרם', price: 0.6, at: [0, 0.08, 0.17, 0.27, 0.38, 0.5], show: (v) => `רוחב ${(0.16 + v).toFixed(2)}` },
    weaken: { name: 'החלשה', price: 0.8, at: [0, 0.1, 0.2, 0.3, 0.4, 0.5], show: (v) => `נזק +${Math.round(v * 100)}%` },
    blast: { name: 'רדיוס', price: 0.5, at: [0, 0.12, 0.24, 0.38, 0.52, 0.7], show: (v) => `פיצוץ ${(0.9 + v).toFixed(1)}` },
    twin: { name: 'טיל תאום', price: 0.7, at: [0, 0.2, 0.4, 0.6, 0.8, 1], show: (v) => `בעוצמה ${Math.round(v * 100)}%` },
    chain: { name: 'קפיצות', price: 0.6, at: [0, 1, 2, 3, 4, 6], show: (v) => `עד ${3 + v} אויבים` },
    giant: { name: 'נגד שריון', price: 0.5, at: [0, 0.2, 0.4, 0.65, 0.9, 1.2], show: (v) => `נזק +${Math.round(v * 100)}%` },
  };

  // speed = cells per second, armor = taken off every hit, harm = lives lost if it gets through.
  // air = it flies. It still follows the one path, above the ground.
  TD.enemies = {
    grunt: { name: 'ירקרקים', hp: 42, speed: 1.05, armor: 0, reward: 6, harm: 1, size: 0.3 },
    scout: { name: 'זריזים', hp: 28, speed: 1.9, armor: 0, reward: 5, harm: 1, size: 0.25 },
    tank: { name: 'משוריינים', hp: 150, speed: 0.75, armor: 6, reward: 15, harm: 2, size: 0.38 },
    blob: { name: 'מתפצלים', hp: 95, speed: 0.9, armor: 0, reward: 8, harm: 2, size: 0.36, splitInto: 'mini', splitCount: 3 },
    mini: { name: 'קטנטנים', hp: 22, speed: 1.4, armor: 0, reward: 2, harm: 1, size: 0.18 },
    drone: { name: 'רחפנים', hp: 30, speed: 1.6, armor: 0, reward: 5, harm: 1, size: 0.27, air: true },
    manta: { name: 'מנטות', hp: 125, speed: 1.05, armor: 2, reward: 12, harm: 2, size: 0.42, air: true },
    crusher: { name: 'מלך החרקים', hp: 1500, speed: 0.45, armor: 6, reward: 150, harm: 10, size: 0.62, boss: true },
    mothership: { name: 'ספינת האם', hp: 2100, speed: 0.4, armor: 6, reward: 300, harm: 20, size: 0.78, boss: true, air: true, calls: 'drone', callCount: 3, callEvery: 4 },
  };

  // [enemy, how many, seconds between them, seconds from the start of the wave]
  TD.waves = [
    [['grunt', 8, 1.2, 0]],
    [['grunt', 8, 1, 0], ['drone', 5, 1, 5]],
    [['scout', 12, 0.7, 0], ['grunt', 6, 0.9, 5]],
    [['drone', 16, 0.6, 0]],
    [['tank', 4, 2.2, 0], ['grunt', 12, 0.8, 3]],
    [['blob', 8, 1.4, 0], ['drone', 8, 0.7, 6]],
    [['manta', 7, 1.6, 0], ['scout', 12, 0.6, 4]],
    [['grunt', 26, 0.45, 0], ['tank', 5, 2, 4]],
    [['blob', 10, 1.1, 0], ['manta', 6, 1.6, 4]],
    [['grunt', 14, 0.6, 0], ['crusher', 1, 1, 5], ['drone', 14, 0.7, 8]],
    [['scout', 30, 0.35, 0], ['manta', 6, 1.4, 4]],
    [['tank', 12, 1.2, 0], ['drone', 18, 0.5, 4]],
    [['blob', 16, 0.8, 0], ['scout', 14, 0.5, 6]],
    [['manta', 18, 0.9, 0]],
    [['tank', 14, 1, 0], ['blob', 10, 1.2, 4], ['drone', 16, 0.6, 8]],
    [['drone', 40, 0.3, 0], ['grunt', 24, 0.45, 3]],
    [['crusher', 2, 7, 0], ['scout', 24, 0.5, 4]],
    [['manta', 18, 0.8, 0], ['tank', 14, 1, 3]],
    [['blob', 22, 0.7, 0], ['manta', 14, 1, 4], ['scout', 24, 0.4, 8]],
    [['tank', 10, 1, 0], ['mothership', 1, 1, 6], ['manta', 12, 1.6, 10], ['blob', 12, 1.6, 12], ['crusher', 1, 1, 22]],
  ];

  TD.text = {
    title: 'מגיני החלל',
    intro: 'החייזרים יוצאים מהשער וצועדים על הגשר אל תחנת החלל. בונים מגדלים לצידו ועוצרים אותם.',
    help: ['גוררים מגדל אל המפה, או בוחרים ונוגעים במקום פנוי', 'נוגעים במגדל שבנית: 25 שדרוגים לכל אחד', 'כל נשק פוגע גם בהולכים וגם במעופפים', 'עשרים גלים, ובסוף ספינת האם'],
    play: 'מתחילים', carryOn: (n) => `ממשיכים מגל ${n}`, fresh: 'משחק חדש', best: 'השיא שלך',
    lives: 'חיים', money: 'מטבעות', wave: 'גל',
    startWave: (n) => `שחרור גל ${n}`, waveRunning: (n) => `גל ${n} בעיצומו`, left: (n) => `נשארו ${n} אויבים`,
    sell: 'מכירה', close: 'סגירה', full: 'מלא', upgrades: (n, of) => `${n} מתוך ${of} שדרוגים`,
    pause: 'עצירה', speed: 'מהירות', sound: 'צליל',
    paused: 'המשחק בעצירה', resume: 'ממשיכים', restart: 'מתחילים מחדש',
    won: 'התחנה ניצלה!', wonNote: (n) => `ספינת האם הושמדה ונשארו ${n} חיים.`,
    lost: 'התחנה נפלה', lostNote: (n) => `החייזרים פרצו בגל ${n}. כדאי לשלב תותח חלקיקים עם טילים, וטסלה נגד המשוריינים.`,
    again: 'עוד משחק',
    pickFirst: 'קודם בוחרים מגדל', noMoney: 'אין מספיק מטבעות', blocked: 'כאן אי אפשר לבנות',
    waveDone: (n, bonus) => `גל ${n} נעצר! בונוס ${bonus}`, bossComing: (name) => `${name} בדרך!`,
  };
})();
