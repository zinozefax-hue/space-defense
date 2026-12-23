// All the numbers and words of the game. Change balance or text here, nowhere else.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});

  TD.config = {
    startMoney: 220,
    startLives: 20,
    sellShare: 0.7,
    maxLevel: 5,
    netCrowd: 10, // robots on one electric net that still add to its strength
    jumpFade: 0.4, // how much of the lightning is left after each jump
    waveBonus: (n) => 20 + n * 5,
    hpScale: (n) => 1.07 ** (n - 1),
  };

  // Grid cells. Enemies walk from the gate (first point) around the fortress and inwards to the keep (last point).
  TD.map = {
    cols: 19,
    rows: 13,
    path: [[0, 2], [3, 2], [3, 0], [8, 0], [8, 2], [12, 2], [12, 0], [18, 0], [18, 5], [15, 5], [15, 8], [18, 8], [18, 12], [13, 12], [13, 10],
      [9, 10], [9, 12], [4, 12], [4, 10], [0, 10], [0, 5], [3, 5], [3, 7], [6, 7], [6, 4], [10, 4], [10, 6], [12, 6], [12, 8], [8, 8], [8, 6]],
    // Scenery, no building there.
    decor: [[5, 2, 'house'], [10, 1, 'house'], [14, 2, 'house'], [16, 3, 'house'], [17, 6, 'house'], [16, 10, 'house'], [11, 11, 'house'], [6, 10, 'house'], [2, 8, 'house'], [13, 4, 'house'], [5, 5, 'house'],
      [15, 2, 'pool'], [15, 3, 'pool'], [5, 9, 'pool'], [6, 9, 'pool'], [1, 7, 'pool'], [1, 8, 'pool'],
      [6, 1, 'tree'], [7, 2, 'tree'], [1, 4, 'tree'], [14, 7, 'tree'], [17, 10, 'tree'], [6, 11, 'tree'], [2, 11, 'tree'], [8, 11, 'tree'], [14, 3, 'tree'], [2, 9, 'tree']],
    // Missing cells, open sky: they give the fortress its ragged edge.
    holes: [[0, 0], [1, 0], [0, 1], [10, 0], [0, 11], [0, 12], [1, 12], [2, 12], [11, 12], [12, 12]],
  };

  // rate = shots per second, range = cells. Every weapon hits ground and flying enemies alike.
  TD.towers = {
    laser: {
      name: 'לייזר', about: 'יורה מהר', color: '#1797b0', cost: 50,
      damage: 9, rate: 2.5, range: 2.3,
      tracks: ['power', 'rate', 'range', 'split', 'burn'],
    },
    particle: {
      name: 'חלקיקים', about: 'רשת חשמל על השביל', color: '#2a9464', cost: 75,
      damage: 9, rate: 1.1, range: 2.4,
      tracks: ['power', 'rate', 'range', 'beam', 'weaken'],
    },
    missile: {
      name: 'מיסל טאוור', about: 'טילים שממריאים וצוללים', color: '#cf7a12', cost: 100,
      damage: 24, rate: 0.8, range: 2.7, splash: 0.9, speed: 3.6, // speed = how fast a missile flies
      tracks: ['power', 'rate', 'range', 'blast', 'twin'],
    },
    tesla: {
      name: 'טסלה', about: 'ברק שקופץ בין אויבים', color: '#7a4fc9', cost: 160,
      damage: 55, rate: 0.5, range: 2.6, jumps: 2,
      tracks: ['power', 'rate', 'range', 'chain', 'giant'],
    },
    // Does not shoot. It makes explosive barrels while a wave is running, and the player drags them onto the path.
    barrel: {
      name: 'חביות נפץ', about: 'מוקשים שמניחים בשביל', color: '#b8432f', cost: 90,
      damage: 80, every: 7, splash: 0.9, store: 3,
      tracks: ['power', 'make', 'blast', 'store', 'fire'],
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
    beam: { name: 'מטען', price: 0.6, at: [0, 0.02, 0.04, 0.06, 0.09, 0.12], show: (v) => `+${Math.round(v * 100)}% לכל נתפס` }, // the more robots on the net, the stronger it is
    weaken: { name: 'החלשה', price: 0.8, at: [0, 0.1, 0.2, 0.3, 0.4, 0.5], show: (v) => `נזק +${Math.round(v * 100)}%` },
    blast: { name: 'רדיוס', price: 0.5, at: [0, 0.12, 0.24, 0.38, 0.52, 0.7], show: (v) => `פיצוץ ${(0.9 + v).toFixed(1)}` },
    twin: { name: 'טיל תאום', price: 0.7, at: [0, 0.2, 0.4, 0.6, 0.8, 1], show: (v) => `בעוצמה ${Math.round(v * 100)}%` },
    make: { name: 'קצב ייצור', price: 0.6, at: [1, 1.2, 1.45, 1.75, 2.1, 2.6], show: (v) => `כל ${(7 / v).toFixed(1)} שניות` },
    store: { name: 'מחסן', price: 0.4, at: [0, 1, 2, 3, 4, 5], show: (v) => `עד ${3 + v} חביות` },
    fire: { name: 'אש', price: 0.6, at: [0, 6, 12, 20, 30, 45], show: (v) => `${v} לשנייה` },
    chain: { name: 'קפיצות', price: 0.6, at: [0, 1, 2, 3, 4, 6], show: (v) => `עד ${3 + v} אויבים` },
    giant: { name: 'נגד שריון', price: 0.5, at: [0, 0.2, 0.4, 0.65, 0.9, 1.2], show: (v) => `נזק +${Math.round(v * 100)}%` },
  };

  // speed = cells per second, armor = taken off every hit, harm = lives lost if it gets through.
  // air = it flies. It still follows the one path, above the ground.
  TD.enemies = {
    grunt: { name: 'רובוטי קרב', hp: 42, speed: 1.31, armor: 0, reward: 6, harm: 1, size: 0.3 },
    scout: { name: 'גלגלונים', hp: 28, speed: 2.38, armor: 0, reward: 5, harm: 1, size: 0.25 },
    tank: { name: 'כבדים', hp: 150, speed: 0.94, armor: 6, reward: 15, harm: 2, size: 0.38 },
    blob: { name: 'נושאי כדורונים', hp: 95, speed: 1.13, armor: 0, reward: 8, harm: 2, size: 0.36, splitInto: 'mini', splitCount: 3 },
    mini: { name: 'כדורונים', hp: 22, speed: 1.75, armor: 0, reward: 2, harm: 1, size: 0.18 },
    drone: { name: 'רחפנים', hp: 30, speed: 2, armor: 0, reward: 5, harm: 1, size: 0.27, air: true },
    manta: { name: 'רובוטי סילון', hp: 125, speed: 1.31, armor: 2, reward: 12, harm: 2, size: 0.42, air: true },
    crusher: { name: 'ענק הברזל', hp: 800, speed: 0.56, armor: 8, reward: 150, harm: 10, size: 0.62, boss: true },
    mothership: { name: 'המפעל המעופף', hp: 1200, speed: 0.5, armor: 9, reward: 300, harm: 20, size: 0.78, boss: true, air: true, calls: 'drone', callCount: 3, callEvery: 4 },
  };

  // [enemy, how many, seconds between them, seconds from the start of the wave]. Bosses come only in the last wave.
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
    [['grunt', 18, 0.6, 0], ['tank', 5, 2, 5], ['drone', 14, 0.7, 8]],
    [['scout', 30, 0.35, 0], ['manta', 6, 1.4, 4]],
    [['tank', 12, 1.2, 0], ['drone', 18, 0.5, 4]],
    [['blob', 16, 0.8, 0], ['scout', 14, 0.5, 6]],
    [['manta', 18, 0.9, 0]],
    [['tank', 14, 1, 0], ['blob', 10, 1.2, 4], ['drone', 16, 0.6, 8]],
    [['drone', 40, 0.3, 0], ['grunt', 24, 0.45, 3]],
    [['grunt', 30, 0.4, 0], ['tank', 12, 1.2, 3], ['scout', 24, 0.5, 6]],
    [['manta', 18, 0.8, 0], ['tank', 14, 1, 3]],
    [['blob', 22, 0.7, 0], ['manta', 14, 1, 4], ['scout', 24, 0.4, 8]],
    [['tank', 10, 1, 0], ['mothership', 1, 1, 6], ['manta', 12, 1.6, 10], ['blob', 12, 1.6, 12], ['crusher', 1, 1, 22]],
  ];

  TD.text = {
    title: 'מגיני החלל',
    help: ['גוררים מגדל אל המפה, או בוחרים ונוגעים במקום פנוי', 'נוגעים במגדל שבנית, והשדרוגים נפתחים סביבו', 'ממגדל חביות נפץ גוררים חבית באצבע אל השביל', 'מזיזים את המפה באצבע, ומקרבים בשתי אצבעות', 'כל נשק פוגע גם בהולכים וגם במעופפים', 'עשרים גלים, ובסוף המפעל המעופף'],
    play: 'מתחילים', carryOn: (n) => `ממשיכים מגל ${n}`, fresh: 'משחק חדש', best: 'השיא שלך',
    lives: 'חיים', money: 'מטבעות', wave: 'גל',
    startWave: (n) => `שחרור גל ${n}`, waveRunning: (n) => `גל ${n} בעיצומו`, left: (n) => `נשארו ${n} אויבים`,
    sell: 'מכירה', full: 'מלא', upgrades: (n, of) => `${n} מתוך ${of} שדרוגים`,
    pause: 'עצירה', sound: (on) => (on ? 'צליל פועל' : 'צליל כבוי'), how: 'איך משחקים', tones: 'בחירת צלילים', tonesNote: 'נוגעים בצליל כדי לשמוע אותו. האחרון שנגעת בו הוא זה שיישמע במשחק.',
    toneNames: { kill: 'רובוט מתפרק', leak: 'רובוט פגע בטירה', build: 'בניית מגדל', upgrade: 'שדרוג', boss: 'הבוס מגיע', waveDone: 'סוף גל', won: 'ניצחון', lost: 'הפסד' }, back: 'חזרה למשחק',
    save: 'שמירה', saved: 'המשחק נשמר', leave: 'שמירה ויציאה', quit: 'יציאה בלי שמירה', quitSure: 'לצאת בלי לשמור?', quitYes: 'כן, יוצאים', quitLost: 'המשחק הזה יימחק, ובפעם הבאה מתחילים מהתחלה.', quitBack: (n) => `המשחק יחזור לשמירה האחרונה שלך, לפני גל ${n}. מה שעשית מאז יימחק.`, midWave: (n) => `ההמשך יהיה מתחילת גל ${n}`,
    exit: 'יציאה', bye: 'להתראות!', byeNote: 'הטאבלט לא מרשה למשחק לסגור את עצמו. לחיצה על כפתור הבית תוציא אותך, ואפשר לסגור.', byeBack: 'חזרה למשחק',
    sure: 'להתחיל מחדש?', sureNote: 'המשחק הנוכחי יימחק: המגדלים, השדרוגים והמטבעות.', sureYes: 'כן, מתחילים מחדש', sureNo: 'לא, ממשיכים לשחק',
    paused: 'המשחק בעצירה', resume: 'ממשיכים', restart: 'מתחילים מחדש',
    won: 'המבצר ניצל!', wonNote: (n) => `המפעל המעופף הושמד ונשארו ${n} חיים.`,
    lost: 'המבצר נפל', lostNote: (n) => `הרובוטים פרצו בגל ${n}. כדאי לשלב רשת חלקיקים עם טילים, וטסלה נגד הכבדים.`,
    again: 'עוד משחק', version: (d) => `גרסה מ־${d.toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
    barrelHint: 'גוררים חבית מהמגדל אל השביל', offPath: 'חבית מניחים על השביל', tooClose: 'צמוד מדי לחבית אחרת',
    pickFirst: 'קודם בוחרים מגדל', noMoney: 'אין מספיק מטבעות', blocked: 'כאן אי אפשר לבנות',
    waveDone: (n, bonus) => `גל ${n} נעצר! בונוס ${bonus}`, bossComing: (name) => `${name} בדרך!`,
  };
})();
