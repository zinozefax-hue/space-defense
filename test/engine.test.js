const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/config.js');
require('../js/engine.js');
const TD = globalThis.TD;
const E = TD.engine;

function runWave(g) {
  E.startWave(g);
  for (let i = 0; i < 60 * 400 && g.status === 'wave'; i++) { E.step(g, 1 / 60); g.events = []; }
  assert.notEqual(g.status, 'wave', 'a wave must end');
}

// Plays the whole game: before each wave spends its money following a shopping list.
// Cells next to the most path come first.
function play(list) {
  const g = E.create();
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
      if (want === 'up') {
        const all = g.towers.flatMap((t) => TD.towers[t.type].tracks.map((k) => ({ t, k, cost: E.upgradeCost(t, k) })));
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

test('building costs money, and only on free ground', () => {
  const g = E.create();
  assert.ok(E.build(g, 'laser', 3, 2));
  assert.equal(g.money, TD.config.startMoney - 50);
  assert.equal(E.build(g, 'laser', 3, 2), null, 'taken');
  assert.equal(E.build(g, 'laser', 5, 2), null, 'path');
  assert.equal(E.build(g, 'laser', 6, 0), null, 'rock');
  assert.equal(E.build(g, 'laser', 16, 0), null, 'outside');
  g.money = 10;
  assert.equal(E.build(g, 'laser', 7, 3), null, 'too expensive');
});

test('25 upgrades for every tower, each one changes something, sell gives back 70%', () => {
  for (const type of Object.keys(TD.towers)) {
    const g = E.create();
    g.money = 1e6;
    const t = E.build(g, type, 3, 2);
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

test('one path only: it never touches itself, never forks, one way in and one way out', () => {
  const neighbours = (c) => { const [x, y] = c.split(',').map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => E.pathCells.has(`${x + a},${y + b}`)).length; };
  const counts = [...E.pathCells].map(neighbours);
  assert.equal(counts.filter((n) => n === 1).length, 2, 'one start and one end');
  assert.ok(counts.every((n) => n === 1 || n === 2), 'no forks');
  assert.equal(E.pathCells.size, E.pathLength + 1, 'no cell is crossed twice');
});

test('every weapon hurts every enemy, on the ground and in the air', () => {
  const kinds = Object.values(TD.enemies);
  assert.ok(kinds.some((k) => k.air) && kinds.some((k) => !k.air));
  for (const type of Object.keys(TD.towers)) for (const enemy of Object.keys(TD.enemies)) {
    const g = E.create();
    g.money = 1000;
    E.build(g, type, 2, 0);
    E.startWave(g);
    g.queue = [{ type: enemy, at: 0 }, { type: 'grunt', at: 999 }];
    let hurt = false;
    for (let i = 0; i < 240 && !hurt; i++) { E.step(g, 1 / 60); hurt = g.money > 1000 - TD.towers[type].cost || g.enemies.some((e) => e.hp < e.maxHp); }
    assert.ok(hurt, type + ' vs ' + enemy);
  }
});

test('the particle stream goes through everyone on its line and weakens them', () => {
  const g = E.create();
  g.money = 5000;
  const t = E.build(g, 'particle', 6, 1);
  E.upgrade(g, t, 'weaken');
  E.startWave(g);
  g.queue = [0, 0.4, 0.8].map((at) => ({ type: 'tank', at })).concat({ type: 'grunt', at: 999 });
  for (let i = 0; i < 60 * 6 && !g.enemies.some((e) => e.hp < e.maxHp); i++) E.step(g, 1 / 60);
  for (let i = 0; i < 60; i++) E.step(g, 1 / 60);
  assert.equal(g.enemies.filter((e) => e.hp < e.maxHp && e.weak === 0.1).length, 3);
});

test('a game saved with a freeze tower opens with a particle cannon in its place', () => {
  const up = { power: 1, rate: 0, range: 0, cold: 2, brittle: 3 };
  const g = E.load({ v: 2, money: 5, lives: 9, wave: 4, towers: [{ type: 'freeze', x: 4, y: 4, up, spent: 300 }] });
  assert.deepEqual([g.towers[0].type, g.towers[0].up], ['particle', { power: 1, rate: 0, range: 0, beam: 2, weaken: 3 }]);
});

test('lightning jumps from one enemy to the next, and more with upgrades', () => {
  const count = (upgrades) => {
    const g = E.create();
    g.money = 5000;
    const t = E.build(g, 'tesla', 6, 2);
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

test('path cells and rocks never overlap', () => {
  for (const r of TD.map.rocks) assert.ok(!E.pathCells.has(r.join(',')));
});

test('armor weakens the laser, a blob splits into three', () => {
  const run = (type, enemy, seconds) => {
    const g = E.create();
    g.money = 1000;
    E.build(g, type, 2, 0);
    E.startWave(g);
    g.queue = [{ type: enemy, at: 0 }, { type: 'grunt', at: 999 }];
    for (let i = 0; i < seconds * 60; i++) E.step(g, 1 / 60);
    return g;
  };
  assert.equal(run('laser', 'tank', 0.05).enemies[0].hp, 150 - 3);
  const g = run('laser', 'blob', 0.05);
  g.enemies[0].hp = 1;
  for (let i = 0; i < 40 && g.enemies[0].type === 'blob'; i++) E.step(g, 1 / 60);
  assert.equal(g.enemies.filter((e) => e.type === 'mini').length, 3);
});

test('a saved game comes back exactly, and a broken note is ignored', () => {
  const g = E.create();
  const t = E.build(g, 'laser', 3, 2);
  E.upgrade(g, t, 'power');
  const back = E.load(JSON.parse(JSON.stringify(E.save(g))));
  assert.deepEqual(E.save(back), E.save(g));
  assert.equal(E.load(null), null);
  assert.equal(E.load({ ...E.save(g), towers: [{ type: 'laser', x: 0, y: 1, up: {}, spent: 50 }] }), null);
  E.startWave(g);
  assert.equal(E.save(g), null, 'not in mid-wave');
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
  };
  const out = Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, play(l)]));
  for (const [k, g] of Object.entries(out)) console.log(k, g.status, 'wave', g.wave, 'lives', g.lives, 'money', g.money, 'towers', g.towers.length);
  assert.equal(out.mixed.status, 'won');
  assert.equal(out.laserOnly.status, 'lost');
  assert.equal(out.teslaOnly.status, 'lost');
  assert.equal(out.particleOnly.status, 'lost');
});
