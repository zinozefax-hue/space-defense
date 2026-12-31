// All the numbers and words of the game. Change balance or text here, nowhere else.
(function () {
  const STAGE_HP = Array.from({ length: 14 }, (_, i) => 1 + 0.055 * i); // the enemies' strength in each stage: it has to keep up with the hero, who brings his upgrades along
  const TD = (globalThis.TD = globalThis.TD || {});

  TD.config = {
    startMoney: 220,
    startLives: 20,
    sellShare: 0.7,
    maxLevel: 5,
    netCrowd: 10, // robots on one electric net that still add to its strength
    jumpFade: 0.4, // how much of the lightning is left after each jump
    waveBonus: (n) => 20 + n * 5,
    hpScale: (n) => 1.15 * 1.07 ** (n - 1), // how strong the enemies of wave n are
    // Every stage the robots are a bit tougher, and there is a little more money to begin with.
    stageHp: STAGE_HP,
    stageMoney: 10,
    threeStars: 1, twoStars: 2, // stars: how many enemies may get into the castle for 3 stars and for 2; any other win is 1
    starBonus: 150, // extra money at the start of a stage, when the stage before it was won with 3 stars
  };

  // rate = shots per second, range = cells. Every weapon hits ground and flying enemies alike.
  TD.towers = {
    laser: {
      name: 'לייזר', about: 'יורה מהר', color: '#1797b0', cost: 50,
      damage: 9, rate: 2.5, range: 2.3,
      tracks: ['power', 'rate', 'range', 'split', 'burn'],
    },
    particle: {
      name: 'רשת חשמל', about: 'רשת חשמל על השביל', color: '#2a9464', cost: 75,
      damage: 9, rate: 1.1, range: 2.4, unfold: 1.1, // seconds from building until the net has opened in the air and fallen on the path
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
    // Does not shoot. While a wave is running it makes explosive barrels and throws them by itself onto the path around it.
    barrel: {
      name: 'חביות נפץ', about: 'מפזר חביות על השביל', color: '#b8432f', cost: 90,
      damage: 70, every: 6, splash: 0.9, range: 3, store: 4, // store = how many of its barrels can lie on the path at once
      tracks: ['power', 'make', 'blast', 'store', 'fire'],
    },
    // It flies in a high arc to the thickest crowd, follows it, and blows up wide.
    guided: {
      name: 'טיל מונחה', about: 'טיל ענק למקבץ אויבים', color: '#3b67cf', cost: 300, world: 1, // from the second world on
      damage: 170, rate: 0.17, range: 5, splash: 1.7, flight: 2.4, // flight = seconds in the air
      tracks: ['power', 'rate', 'range', 'wide', 'more'],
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
    wide: { name: 'רדיוס', price: 0.5, at: [0, 0.15, 0.3, 0.5, 0.7, 0.9], show: (v) => `פיצוץ ${(1.7 + v).toFixed(1)}` },
    twin: { name: 'טיל תאום', price: 0.7, at: [0, 0.2, 0.4, 0.6, 0.8, 1], show: (v) => `בעוצמה ${Math.round(v * 100)}%` },
    more: { name: 'טיל נוסף', price: 1, at: [0, 1, 2, 3, 4, 5], show: (v) => `${1 + v} טילים` }, // each one is a whole missile of its own
    make: { name: 'קצב ייצור', price: 0.6, at: [1, 1.2, 1.45, 1.75, 2.1, 2.6], show: (v) => `כל ${(6 / v).toFixed(1)} שניות` },
    store: { name: 'כמות', price: 0.4, at: [0, 1, 2, 3, 4, 5], show: (v) => `עד ${4 + v} בשביל` },
    fire: { name: 'אש', price: 0.6, at: [0, 6, 12, 20, 30, 45], show: (v) => `${v} לשנייה` },
    chain: { name: 'קפיצות', price: 0.6, at: [0, 1, 2, 3, 4, 6], show: (v) => `עד ${3 + v} אויבים` },
    giant: { name: 'נגד שריון', price: 0.5, at: [0, 0.2, 0.4, 0.65, 0.9, 1.2], show: (v) => `נזק +${Math.round(v * 100)}%` },
  };

  // The hero: always in the game, costs nothing, and walks only on the last third of the path, before the castle.
  // Two hands, two bolts. Upgrades are dear, but there is always another one: 8 tracks of 10 levels, each level `dearer` than the one before.
  TD.hero = {
    name: 'גיבור החשמל', color: '#1f8fff', reach: 1 / 3, maxLevel: 10, dearer: 1.4,
    damage: 16, rate: 1, range: 2.4, speed: 2.4, stormEvery: 8, jumpFade: 0.6, size: 0.4,
    tracks: ['power', 'rate', 'range', 'chain', 'shock', 'storm', 'pierce', 'run'],
    track: {
      power: { name: 'עוצמה', cost: 150, at: (l) => 1.28 ** l, show: (v) => `נזק ${Math.round(16 * v)}` },
      rate: { name: 'קצב', cost: 150, at: (l) => 1.12 ** l, show: (v) => `${v.toFixed(1)} בשנייה` },
      range: { name: 'טווח', cost: 100, at: (l) => 1 + 0.06 * l, show: (v) => (2.4 * v).toFixed(1) },
      chain: { name: 'קפיצות', cost: 180, at: (l) => l, show: (v) => `עוד ${v} אויבים` },
      shock: { name: 'הלם', cost: 140, at: (l) => 0.06 * l, show: (v) => `מאט ${Math.round(v * 100)}%` },
      storm: { name: 'סופה', cost: 220, at: (l) => (l ? 40 * 1.35 ** (l - 1) : 0), show: (v) => `נזק ${Math.round(v)} לכולם` },
      pierce: { name: 'נגד שריון', cost: 110, at: (l) => 0.1 * l, show: (v) => `חודר ${Math.round(v * 100)}%` },
      run: { name: 'ריצה', cost: 60, at: (l) => 1 + 0.15 * l, show: (v) => `מהירות ${(2.4 * v).toFixed(1)}` },
    },
  };
  TD.kind = (type) => (type === 'hero' ? TD.hero : TD.towers[type]);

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
    crusher: { name: 'ענק הברזל', hp: 460, speed: 0.56, armor: 11, reward: 150, harm: 10, size: 0.62, boss: true },
    mothership: { name: 'המפעל המעופף', hp: 670, speed: 0.5, armor: 12, reward: 300, harm: 20, size: 0.78, boss: true, air: true, calls: 'drone', callCount: 3, callEvery: 4 },
  };

  // The dark world has beings of its own (js/cosmic.js) in the same parts, so the strength of a stage stays as it was.
  const COSMIC = { grunt: 'לוחמי גביש', scout: 'כוכבי שביט', tank: 'גולמי מטאור', blob: 'שומרי הכוכבים', mini: 'כוכבונים', drone: 'עיני החלל', manta: 'רוחות ערפילית', crusher: 'טיטאן הגביש', mothership: 'החור השחור' };
  TD.nameOf = (type, stage) => (TD.stages[stage - 1].world === 1 ? COSMIC[type] : TD.enemies[type].name);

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
    title: 'ZINO TD',
    help: ['בונים רק על הבמות: גוררים מגדל אל במה פנויה, או בוחרים ונוגעים בה', 'נוגעים במגדל שבנית, והשדרוגים נפתחים סביבו', 'גיבור החשמל: נוגעים בשביל ליד הטירה והוא רץ לשם. נוגעים בו, והשדרוגים נפתחים. כשמנצחים שלב הם נשארים איתו', 'מגדל חביות נפץ מפזר לבד חביות על השביל שסביבו', 'מהעולם השני: טיל מונחה, שעף אל המקבץ הכי צפוף של אויבים', 'מזיזים את המפה באצבע, ומקרבים בשתי אצבעות', 'כל נשק פוגע גם בהולכים וגם במעופפים', 'עשרים גלים, ובאחרון שבהם הבוסים'],
    play: 'מתחילים', carryOn: (s, n) => `ממשיכים: שלב ${s}, גל ${n}`, goStage: (n) => `מתחילים את שלב ${n}`, stage: (n) => `שלב ${n}`, stages: 'בחירת שלב', world: (n) => `עולם ${n}`, progress: (n, of) => `${n} מתוך ${of} שלבים`, locked: (n) => `נפתח אחרי שלב ${n}`,
    lives: 'חיים', money: 'מטבעות', wave: 'גל',
    startWave: (n) => `שחרור גל ${n}`, waveRunning: (n) => `גל ${n} בעיצומו`, left: (n) => `נשארו ${n} אויבים`,
    sell: 'מכירה', full: 'מלא', upgrades: (n, of) => `${n} מתוך ${of} שדרוגים`,
    pause: 'עצירה', sound: (on) => (on ? 'צליל פועל' : 'צליל כבוי'), how: 'איך משחקים', tones: 'בחירת צלילים', tonesNote: 'נוגעים בצליל כדי לשמוע אותו. האחרון שנגעת בו הוא זה שיישמע במשחק.',
    toneNames: { kill: 'אויב מתפרק', leak: 'אויב פגע בטירה', build: 'בניית מגדל', upgrade: 'שדרוג', boss: 'הבוס מגיע', waveDone: 'סוף גל', won: 'ניצחון', lost: 'הפסד' }, back: 'חזרה למשחק',
    save: 'שמירה', saved: 'המשחק נשמר', leave: 'שמירה ויציאה', quit: 'יציאה בלי שמירה', quitSure: 'לצאת בלי לשמור?', quitYes: 'כן, יוצאים', quitLost: 'המשחק הזה יימחק, ובפעם הבאה מתחילים מהתחלה.', quitBack: (n) => `המשחק יחזור לשמירה האחרונה שלך, לפני גל ${n}. מה שעשית מאז יימחק.`, midWave: (n) => `ההמשך יהיה מתחילת גל ${n}`,
    exit: 'יציאה', bye: 'להתראות!', byeNote: 'הטאבלט לא מרשה למשחק לסגור את עצמו. לחיצה על כפתור הבית תוציא אותך, ואפשר לסגור.', byeBack: 'חזרה למשחק',
    sure: 'להתחיל מחדש?', sureNote: 'המשחק הנוכחי יימחק: המגדלים והמטבעות. הגיבור יחזור לשדרוגים שהיו לו בתחילת השלב.', sureYes: 'כן, מתחילים מחדש', sureNo: 'לא, ממשיכים לשחק',
    paused: 'המשחק בעצירה', resume: 'ממשיכים', restart: 'מתחילים מחדש',
    won: (n) => `שלב ${n} הושלם!`, wonNote: (boss, n) => `ניצחת את ${boss}, ונשארו ${n} חיים.`, next: (n) => `לשלב ${n}`, nextNote: 'מפה חדשה, ואויבים קצת יותר חזקים.', nextWorld: (name) => `הכוכב הראשון ניצל! הבא בתור: ${name}, ושם מחכים יצורים חדשים.`, fly: 'טסים לכוכב הבא', allDone: 'סיימת את כל השלבים. אלוף החלל!', starBonus: (passed, n, more) => `${passed ? 'רק אויב אחד עבר!' : 'אף אויב לא עבר!'} 3 כוכבים${more ? ` ובונוס של ${n} מטבעות לשלב הבא` : ''}`, slipped: (n, bonus) => `${n} אויבים עברו בשער. אם עובר לכל היותר אחד, מקבלים 3 כוכבים${bonus ? ` ובונוס של ${bonus} מטבעות` : ''}.`, bonusGiven: (n) => `בונוס 3 כוכבים: ${n} מטבעות נוספו`, sameStage: 'שוב השלב הזה',
    lost: 'המבצר נפל', lostNote: (n) => `האויבים פרצו בגל ${n}. כדאי לשלב רשת חשמל עם טילים, וטסלה נגד הכבדים.`,
    again: 'ניסיון נוסף', version: (d) => `גרסה מ־${d.toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
    heroStays: 'גיבור החשמל ממשיך איתך עם כל השדרוגים שלו.', level: (n) => `רמה ${n}`, heroHint: 'נוגעים בשביל ליד הטירה, והגיבור רץ לשם. נוגעים בו לשדרוגים', heroGate: 'הגיבור לא עובר את הגבול הזה',
    newTower: (name) => `מגדל חדש: ${name}!`,
    pickFirst: 'קודם בוחרים מגדל', noMoney: 'אין מספיק מטבעות', blocked: 'בונים רק על במה פנויה',
    waveDone: (n, bonus) => `גל ${n} נעצר! בונוס ${bonus}`, bossComing: (name) => `${name} בדרך!`,
  };
})();
