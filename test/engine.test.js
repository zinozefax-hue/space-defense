const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/config.js');
require('../js/maps.js');
require('../js/engine.js');
const TD = globalThis.TD;
const E = TD.engine;

// The guided missile joins in the second world, so it is tried on stage 8.
const homeOf = (type) => (TD.towers[type].world ? 8 : 1);
function runWave(g) {
  E.startWave(g);
  for (let i = 0; i < 60 * 400 && g.status === 'wave'; i++) { E.step(g, 1 / 60); g.events = []; }
  assert.notEqual(g.status, 'wave', 'a wave must end');
}

// Plays the whole game: before each wave spends its money following a shopping list.
// Cells next to the most path come first.
function play(list, stage = 1, skills = null) {
  const g = E.create(stage, 0, skills);
  E.sendHero(g, E.pathLength - 8); // in front of the castle, with room to strike on both sides
  const spots = [];
  for (let x = 0; x < TD.map.cols; x++) for (let y = 0; y < TD.map.rows; y++) {
    if (!E.canBuild(g, x, y)) continue;
    const score = [...E.pathCells].filter((c) => { const [a, b] = c.split(',').map(Number); return Math.hypot(a - x, b - y) <= 2.3; }).length;
    spots.push({ x, y, score });
  }
  spots.sort((a, b) => b.score - a.score);
  let i = 0;
  while (g.status === 'ready') {
    for (;;) {
      const want = list[i % list.length];
      let ok = false;
      if (want === 'up' || !spots.some((o) => E.canBuild(g, o.x, o.y))) { // no platform left: only upgrades
        const all = g.towers.flatMap((t) => TD.towers[t.type].tracks.map((k) => ({ t, k, cost: E.upgradeCost(t, k) })));
        for (const k of ['power', 'rate', 'chain', 'shock', 'storm', 'pierce']) all.push({ t: g.hero, k, cost: E.upgradeCost(g.hero, k) });
        const best = all.filter((o) => o.cost !== null).sort((a, b) => a.cost - b.cost)[0];
        ok = !!best && E.upgrade(g, best.t, best.k);
      } else {
        const s = spots.find((o) => E.canBuild(g, o.x, o.y));
        ok = !!s && !!E.build(g, want, s.x, s.y);
      }
      if (!ok) break;
      i++;
      if (i > 3000) break;
    }
    runWave(g);
  }
  return g;
}

// Somebody who builds and upgrades without much of a plan, a little differently for every seed.
function wing(stage, skills, seed) {
  const g = E.create(stage, 0, skills), rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = (a) => a[Math.floor(rnd() * a.length)];
  const kinds = Object.keys(TD.towers).filter((t) => E.offered(t, stage)), spots = TD.map.pads.map((p) => [...p, rnd()]).sort((a, b) => a[2] - b[2]);
  while (g.status === 'ready') {
    for (let k = 0; k < 40; k++) {
      const free = spots.find(([x, y]) => E.canBuild(g, x, y)), t = rnd() < 0.2 ? g.hero : any(g.towers);
      if (rnd() < 0.3) { if (free) E.build(g, any(kinds), free[0], free[1]); } else if (t) E.upgrade(g, t, any(TD.kind(t.type).tracks));
    }
    E.sendHero(g, E.gate + 3 + rnd() * (E.pathLength - E.gate - 5));
    runWave(g);
  }
  return g;
}

test('building costs money, and only on a free platform', () => {
  const g = E.create();
  assert.ok(E.build(g, 'laser', 2, 1));
  assert.equal(g.money, TD.config.startMoney - 50);
  assert.equal(E.build(g, 'laser', 2, 1), null, 'taken');
  assert.equal(E.build(g, 'laser', 3, 1), null, 'path');
  assert.equal(E.build(g, 'laser', 5, 2), null, 'scenery');
  assert.equal(E.build(g, 'laser', 19, 0), null, 'outside');
  assert.equal(E.build(g, 'laser', 0, 0), null, 'open sky');
  assert.equal(E.build(g, 'laser', 1, 1), null, 'plain ground');
  g.money = 10;
  assert.equal(E.build(g, 'laser', 4, 1), null, 'too expensive');
});

test('25 upgrades for every tower, each one changes something, sell gives back 70%', () => {
  for (const type of Object.keys(TD.towers)) {
    const g = E.create(homeOf(type));
    g.money = 1e6;
    const t = E.build(g, type, ...TD.map.pads[0]);
    let count = 0;
    for (const track of TD.towers[type].tracks) {
      while (E.upgradeCost(t, track) !== null) {
        const before = JSON.stringify(E.stats(type, t.up));
        assert.ok(E.upgrade(g, t, track));
        assert.notEqual(JSON.stringify(E.stats(type, t.up)), before);
        count++;
      }
      assert.equal(E.upgrade(g, t, track), false);
    }
    assert.equal(count, 25);
    assert.equal(1e6 - g.money, t.spent);
    const money = g.money;
    E.sell(g, t);
    assert.equal(g.money, money + Math.floor(t.spent * 0.7));
    assert.equal(g.towers.length, 0);
  }
});

test('one path only: it never touches itself, never forks, one way in and one way out, on every map', () => {
  for (let stage = 1; stage <= TD.stages.length; stage++) {
    E.create(stage);
    const neighbours = (c) => { const [x, y] = c.split(',').map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => E.pathCells.has(`${x + a},${y + b}`)).length; };
    const counts = [...E.pathCells].map(neighbours);
    assert.equal(counts.filter((n) => n === 1).length, 2, 'one start and one end');
    assert.ok(counts.every((n) => n === 1 || n === 2), 'no forks');
    assert.equal(E.pathCells.size, E.pathLength + 1, 'no cell is crossed twice');
  }
});

test('every weapon hurts every enemy, on the ground and in the air', () => {
  const kinds = Object.values(TD.enemies);
  assert.ok(kinds.some((k) => k.air) && kinds.some((k) => !k.air));
  for (const type of Object.keys(TD.towers)) for (const enemy of Object.keys(TD.enemies)) {
    const g = E.create(homeOf(type)), near = (p) => Math.hypot(p[0] - TD.map.path[0][0], p[1] - TD.map.path[0][1]);
    g.money = 1000;
    assert.ok(E.build(g, type, ...[...TD.map.pads].sort((a, b) => near(a) - near(b))[0]));
    E.startWave(g);
    g.queue = [{ type: enemy, at: 0 }, { type: 'grunt', at: 999 }];
    let hurt = false;
    for (let i = 0; i < 600 && !hurt; i++) { E.step(g, 1 / 60); hurt = g.money > 1000 - TD.towers[type].cost || g.enemies.some((e) => e.hp < e.maxHp); }
    assert.ok(hurt, type + ' vs ' + enemy);
  }
});

test('the electric net on the path strikes everyone on it at once, on every side of the tower, and nobody off it', () => {
  const run = (charge) => {
    const g = E.create();
    g.money = 5000;
    const t = E.build(g, 'particle', 4, 1); // the path passes on three sides of it
    E.upgrade(g, t, 'weaken');
    for (let i = 0; i < charge; i++) E.upgrade(g, t, 'beam');
    E.startWave(g);
    g.queue = Array.from({ length: 14 }, (_, i) => ({ type: i % 2 ? 'grunt' : 'drone', at: i * 0.5 })).concat({ type: 'grunt', at: 999 });
    for (let i = 0; i < 60 * 8; i++) { t.wait = 9; E.step(g, 1 / 60); }
    t.wait = 0;
    E.step(g, 1 / 60);
    const range = E.stats('particle', t.up).range, inside = g.enemies.filter((e) => Math.hypot(e.x - t.x, e.y - t.y) <= range);
    assert.ok(inside.length >= 4 && inside.length < g.enemies.length);
    assert.ok(inside.some((e) => e.x > t.x) && inside.some((e) => e.x < t.x), 'on both sides');
    for (const e of g.enemies) assert.equal(e.hp < e.maxHp && e.weak === 0.1, inside.includes(e));
    return inside[0].maxHp - inside[0].hp;
  };
  assert.ok(run(3) > run(0), 'a charged net is stronger when it is full');
});

test('lightning jumps from one enemy to the next, and more with upgrades', () => {
  const count = (upgrades) => {
    const g = E.create();
    g.money = 5000;
    const t = E.build(g, 'tesla', 4, 1);
    for (let i = 0; i < upgrades; i++) E.upgrade(g, t, 'chain');
    E.startWave(g);
    g.queue = [0, 0.4, 0.8, 1.2, 1.6].map((at) => ({ type: 'tank', at })).concat({ type: 'grunt', at: 999 });
    for (let i = 0; i < 60 * 6.8; i++) { t.wait = 9; E.step(g, 1 / 60); }
    t.wait = 0;
    E.step(g, 1 / 60);
    return g.enemies.filter((e) => e.hp < e.maxHp).length;
  };
  assert.equal(count(0), 3);
  assert.equal(count(2), 5);
});

test('barrels: the tower throws them by itself, only on the path within its reach, spread out, up to what fits, and each blows up once', () => {
  const g = E.create();
  g.money = 5000;
  const t = E.build(g, 'barrel', 2, 1);
  assert.equal(g.barrels.length, 1, 'one comes with the tower');
  for (let i = 0; i < 600; i++) E.step(g, 1 / 60);
  assert.equal(g.barrels.length, 1, 'nothing is made between waves');
  E.startWave(g);
  g.queue = [{ type: 'grunt', at: 40 }, { type: 'grunt', at: 999 }];
  for (let i = 0; i < 60 * 39; i++) E.step(g, 1 / 60);
  assert.equal(g.barrels.length, E.stats('barrel', t.up).store, 'as many as fit');
  for (const b of g.barrels) {
    assert.ok(Math.hypot(b.x - t.x, b.y - t.y) <= E.stats('barrel', t.up).range);
    assert.ok(E.pathCells.has(`${Math.round(b.x)},${Math.round(b.y)}`));
    for (const o of g.barrels) assert.ok(o === b || Math.abs(o.dist - b.dist) > 1, 'spread out');
  }
  const full = g.barrels.length;
  for (let i = 0; i < 60 * 20 && g.barrels.length === full && g.enemies.length < 2; i++) E.step(g, 1 / 60);
  assert.equal(g.enemies.length, 0, 'the robot stepped on one');
  for (let i = 0; i < 60 * 2; i++) E.step(g, 1 / 60);
  assert.equal(g.barrels.length, full, 'and a new one took its place');
  g.status = 'ready';
  const back = E.load(JSON.parse(JSON.stringify(E.save(g))));
  assert.deepEqual(E.save(back), E.save(g), 'saved with the game');
  assert.equal(E.barrelsOf(back, back.towers[0]), full);
});

test('the guided missile: only from the second world, costs 300 or more, and lands on the thickest crowd', () => {
  assert.ok(TD.towers.guided.cost >= 300);
  const first = E.create(7);
  first.money = 5000;
  assert.equal(E.build(first, 'guided', ...TD.map.pads[0]), null, 'not in the first world');
  const g = E.create(8);
  g.money = 5000;
  const mid = E.pointAt(4), [x, y] = [...TD.map.pads].sort((a, b) => Math.hypot(a[0] - mid.x, a[1] - mid.y) - Math.hypot(b[0] - mid.x, b[1] - mid.y))[0], t = E.build(g, 'guided', x, y);
  E.startWave(g);
  // one enemy ahead, and a crowd of five behind it
  g.queue = [{ type: 'grunt', at: 0 }, ...Array.from({ length: 5 }, (_, i) => ({ type: 'grunt', at: 3.5 + i * 0.15 })), { type: 'grunt', at: 999 }];
  t.wait = 9;
  for (let i = 0; i < 60 * 5; i++) { t.wait = 9; E.step(g, 1 / 60); }
  assert.ok(g.enemies.every((e) => Math.hypot(e.x - x, e.y - y) <= 5), 'all within reach');
  const lead = g.enemies[0];
  t.wait = 0;
  let boom = 0;
  g.events = [];
  for (let i = 0; i < 60 * (TD.towers.guided.flight + 0.5); i++) { E.step(g, 1 / 60); boom += g.events.filter((e) => e.type === 'boom').length; g.events = []; if (t.wait < 3) t.wait = 9; }
  assert.equal(boom, 1);
  assert.equal(g.enemies.length, 1, 'the whole crowd is gone');
  assert.equal(g.enemies[0], lead);
});

test('every extra guided missile is a whole one, and leaves by itself after the one before', () => {
  const g = E.create(8);
  g.money = 1e5;
  const t = E.build(g, 'guided', ...TD.map.pads[0]);
  E.upgrade(g, t, 'more');
  E.upgrade(g, t, 'more');
  const back = E.load({ ...E.save(g), towers: [{ type: 'guided', x: t.x, y: t.y, spent: 300, up: { power: 1, twin: 2 } }] });
  assert.deepEqual([back.towers[0].up.power, back.towers[0].up.more], [1, 2], 'an older note called it a twin');
  E.enter(8);
  E.startWave(g);
  g.queue = [...Array.from({ length: 40 }, (_, i) => ({ type: 'tank', at: i * 0.8 })), { type: 'grunt', at: 999 }];
  const times = [], shots = new Set();
  for (let i = 0; i < 60 * 60 && times.length < 6; i++) {
    E.step(g, 1 / 60);
    for (const s of g.shots) if (!shots.has(s)) { shots.add(s); times.push(i / 60); assert.equal(s.damage, TD.towers.guided.damage); }
  }
  const gaps = times.slice(1).map((x, i) => x - times[i]);
  assert.equal(times.length, 6);
  for (const i of [0, 1, 3, 4]) assert.ok(gaps[i] > 0.5 && gaps[i] < 0.8, 'one after the other: ' + gaps);
  assert.ok(gaps[2] > 3, 'then the silo fills again: ' + gaps);
});

test('the hero walks only on the last third of the path, and strikes with both hands whoever comes near', () => {
  for (let stage = 1; stage <= TD.stages.length; stage++) {
    const g = E.create(stage);
    assert.ok(E.gate >= E.pathLength * 0.6 && E.gate <= E.pathLength * 0.7);
    assert.equal(E.sendHero(g, 1), false, 'too far');
    for (let i = 0; i < 60 * 60; i++) E.step(g, 1 / 60); // walks between waves too
    assert.ok(g.hero.dist > E.gate && g.hero.dist < E.gate + 1, 'stops at the border');
    assert.equal(E.sendHero(g, E.pathLength - 3), true);
    for (let i = 0; i < 60 * 60; i++) E.step(g, 1 / 60);
    assert.equal(g.hero.dist, E.pathLength - 3);
  }
  const g = E.create();
  E.startWave(g);
  g.queue = [{ type: 'tank', at: 0 }, { type: 'tank', at: 0 }, { type: 'grunt', at: 999 }];
  E.step(g, 1 / 60);
  g.enemies.forEach((e, i) => { e.dist = g.hero.dist - 1 - i * 0.5; });
  g.events = [];
  E.step(g, 1 / 60);
  assert.ok(g.enemies.every((e) => e.hp < e.maxHp), 'one hand for each');
  assert.equal(g.events.find((e) => e.type === 'hero').hands.length, 2);
});

test('the hero has 80 dear upgrades, every one of them changes something, and they are saved', () => {
  const g = E.create();
  g.money = 1e9;
  let count = 0;
  for (const k of TD.hero.tracks) {
    for (let last = 0; E.upgradeCost(g.hero, k) !== null; count++) {
      const cost = E.upgradeCost(g.hero, k), before = JSON.stringify(E.heroStats(g.hero.up));
      assert.ok(cost > last, 'each one is dearer');
      last = cost;
      assert.ok(E.upgrade(g, g.hero, k));
      assert.notEqual(JSON.stringify(E.heroStats(g.hero.up)), before);
    }
  }
  assert.equal(count, 80);
  const back = E.load(JSON.parse(JSON.stringify(E.save(g))));
  assert.deepEqual(back.hero.up, g.hero.up);
  assert.deepEqual(E.save(back), E.save(g));
  assert.equal(E.load({ ...E.save(g), hero: undefined }).hero.up.power, 0, 'a game from before the hero gets a new one');
});

test('the hero brings his upgrades along to the next stage and the next world', () => {
  const g = E.create(7);
  g.money = 1e6;
  E.upgrade(g, g.hero, 'power');
  E.upgrade(g, g.hero, 'storm');
  const next = E.create(8, 0, JSON.parse(JSON.stringify(g.hero.up)));
  assert.deepEqual(next.hero.up, g.hero.up);
  assert.notEqual(next.hero.up, g.hero.up);
  assert.equal(E.upgradeCost(next.hero, 'power'), E.upgradeCost(g.hero, 'power'), 'and the next one costs as it would have');
  assert.deepEqual(E.create(8).hero.up, E.create(8, 0, { power: 'x', storm: -3 }).hero.up, 'a broken note is harmless');
});

test('a storm that kills everyone near the hero leaves nothing for his hands, and that is fine', () => {
  const g = E.create();
  g.money = 1e6;
  E.upgrade(g, g.hero, 'storm');
  E.startWave(g);
  g.queue = [{ type: 'grunt', at: 0 }, { type: 'grunt', at: 0 }, { type: 'grunt', at: 999 }];
  E.step(g, 1 / 60);
  for (const e of g.enemies) Object.assign(e, { dist: g.hero.dist - 0.5, hp: 1 });
  g.hero.storm = g.hero.wait = 0;
  g.events = [];
  E.step(g, 1 / 60);
  assert.equal(g.enemies.length, 0);
  assert.ok(g.events.some((e) => e.type === 'storm'));
  assert.ok(!g.events.some((e) => e.type === 'hero'), 'no strike at nobody');
});

test('scenery never sits on the path', () => {
  for (let stage = 1; stage <= TD.stages.length; stage++) {
    E.create(stage);
    for (const c of E.blocked) assert.ok(!E.pathCells.has(c), `stage ${stage}: ${c}`);
  }
});

test('stages: seven different maps in every world, and the robots are stronger in each', () => {
  TD.worlds.forEach((_, w) => assert.equal(TD.stages.filter((s) => s.world === w).length, 7));
  assert.equal(new Set(TD.stages.map((s) => JSON.stringify(s.map.path))).size, TD.stages.length);
  assert.equal(TD.config.stageHp.length, TD.stages.length);
  let before = 0;
  for (let stage = 1; stage <= TD.stages.length; stage++) {
    const g = E.create(stage);
    E.startWave(g);
    g.queue = [{ type: 'mothership', at: 0 }, { type: 'grunt', at: 999 }];
    E.step(g, 1 / 60);
    assert.ok(g.enemies[0].hp > before, `stage ${stage}`);
    before = g.enemies[0].hp;
  }
});

test('every stage can be won, by somebody who tries again when he loses', () => {
  const list = ['laser', 'laser', 'particle', 'missile', 'up', 'up', 'up', 'tesla', 'up', 'up', 'up', 'up', 'missile', 'up', 'up', 'up', 'up', 'up', 'up', 'up', 'up'];
  const story = [];
  let skills = null; // the hero comes along with what he has learned
  for (let stage = 1; stage <= TD.stages.length; stage++) {
    let tries = 1, g = play(list, stage, skills);
    while (g.status !== 'won' && tries < 15) g = wing(stage, skills, stage * 100 + tries++);
    assert.equal(g.status, 'won', `stage ${stage}`);
    skills = g.hero.up;
    story.push(tries);
  }
  console.log('tries needed in each stage:', story.join(' '), '| the hero ends with', E.upgradesOf({ up: skills }), 'upgrades');
});

test('a saved game remembers its stage, and a note from before stages belongs to the first', () => {
  const note = E.save(E.create(9));
  E.create(1);
  assert.equal(E.load(note).stage, 9);
  assert.equal(TD.map, TD.stages[8].map);
  delete note.stage;
  assert.equal(E.load(note).stage, 1);
  assert.equal(E.load({ ...note, stage: 99 }), null);
});

test('armor weakens the laser, a blob splits into three', () => {
  const run = (type, enemy, seconds) => {
    const g = E.create();
    g.money = 1000;
    E.build(g, type, 2, 1);
    E.startWave(g);
    g.queue = [{ type: enemy, at: 0 }, { type: 'grunt', at: 999 }];
    for (let i = 0; i < seconds * 60; i++) E.step(g, 1 / 60);
    return g;
  };
  const [hurt] = run('laser', 'tank', 0.05).enemies;
  assert.equal(hurt.hp, hurt.maxHp - 3);
  const g = run('laser', 'blob', 0.05);
  g.enemies[0].hp = 1;
  for (let i = 0; i < 40 && g.enemies[0].type === 'blob'; i++) E.step(g, 1 / 60);
  assert.equal(g.enemies.filter((e) => e.type === 'mini').length, 3);
});

test('a saved game comes back exactly, and a broken note is ignored', () => {
  const g = E.create();
  const t = E.build(g, 'laser', 2, 1);
  E.upgrade(g, t, 'power');
  const back = E.load(JSON.parse(JSON.stringify(E.save(g))));
  assert.deepEqual(E.save(back), E.save(g));
  assert.equal(E.load(null), null);
  assert.equal(E.load({ ...E.save(g), towers: [{ type: 'laser', x: 0, y: 2, up: {}, spent: 50 }] }), null);
  E.startWave(g);
  assert.equal(E.save(g), null, 'not in mid-wave');
});

test('platforms: on every map there are enough of them, next to the path and never on it', () => {
  for (let stage = 1; stage <= TD.stages.length; stage++) {
    const g = E.create(stage);
    assert.ok(TD.map.pads.length >= 10 && TD.map.pads.length <= 16, `stage ${stage}`);
    for (const [x, y] of TD.map.pads) {
      assert.ok(E.canBuild(g, x, y) && !E.pathCells.has(`${x},${y}`) && !E.blocked.has(`${x},${y}`));
      assert.ok([...E.pathCells].some((c) => { const [a, b] = c.split(',').map(Number); return Math.hypot(a - x, b - y) < 1.5; }), `stage ${stage}: ${x},${y} is too far`);
    }
  }
});

test('a game saved before there were platforms goes on, and towers standing elsewhere give their money back', () => {
  const g = E.create();
  E.build(g, 'laser', 2, 1);
  const note = E.save(g), back = E.load({ ...note, towers: [...note.towers, { ...note.towers[0], x: 1, y: 1, spent: 90 }] });
  assert.equal(back.towers.length, 1);
  assert.equal(back.money, g.money + 90);
});

test('stars: three when at most one gets in, two for two, one for more; the bonus is added to the starting money', () => {
  const g = E.create(2, TD.config.starBonus);
  assert.equal(g.money, E.create(2).money + 150);
  assert.equal(E.stars(g), 0, 'not won yet');
  g.status = 'won';
  for (const [passed, stars] of [[0, 3], [1, 3], [2, 2], [3, 1], [9, 1]]) assert.equal(E.stars({ ...g, passed }), stars);
  const h = E.create();
  h.hero.wait = Infinity; // the hero would stop them
  E.startWave(h);
  h.queue = [{ type: 'grunt', at: 0 }, { type: 'tank', at: 0 }, { type: 'grunt', at: 9999 }];
  for (let i = 0; i < 60 * 130; i++) E.step(h, 1 / 60);
  assert.equal(h.passed, 2, 'counted by heads, not by lives');
  const note = E.save(Object.assign(E.create(), { passed: 2, lives: 17 }));
  assert.equal(E.load(note).passed, 2);
});

test('with no towers the station falls', () => {
  const g = E.create();
  while (g.status === 'ready') runWave(g);
  assert.equal(g.status, 'lost');
});

test('balance: a mixed defence wins, a one-trick defence does not', () => {
  const lists = {
    mixed: ['laser', 'laser', 'particle', 'missile', 'up', 'up', 'up', 'tesla', 'up', 'up', 'up', 'up', 'missile', 'up', 'up', 'up', 'up', 'up', 'up', 'up', 'up'],
    laserOnly: ['laser', 'laser', 'up', 'up', 'up'],
    missileOnly: ['missile', 'up', 'up', 'up'],
    teslaOnly: ['tesla', 'up', 'up', 'up'],
    particleOnly: ['particle', 'up', 'up', 'up'],
    barrelOnly: ['barrel', 'up', 'up', 'up'],
    withBarrels: ['laser', 'laser', 'barrel', 'missile', 'up', 'up', 'up', 'tesla', 'up', 'up', 'up', 'up', 'barrel', 'up', 'up', 'up', 'up', 'up', 'up', 'up', 'up'],
  };
  const out = Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, play(l)]));
  for (const [k, g] of Object.entries(out)) console.log(k, g.status, 'wave', g.wave, 'lives', g.lives, 'money', g.money, 'towers', g.towers.length);
  assert.equal(out.mixed.status, 'won');
  assert.equal(out.laserOnly.status, 'lost');
  assert.equal(out.teslaOnly.status, 'lost');
  assert.equal(out.particleOnly.status, 'lost');
  assert.equal(out.barrelOnly.status, 'lost');
  assert.equal(out.withBarrels.status, 'won');
});

test('bosses come only in the last wave', () => {
  const has = TD.waves.map((w) => w.some(([type]) => TD.enemies[type].boss));
  assert.equal(has.pop(), true);
  assert.ok(!has.includes(true));
});
