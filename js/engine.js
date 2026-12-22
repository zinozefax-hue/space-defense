// The rules of the game. No screen, no sound: it only changes `game` and reports `game.events`.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { map, config } = TD;

  const segments = [];
  let pathLength = 0;
  const pathCells = new Set();
  for (let i = 1; i < map.path.length; i++) {
    const [ax, ay] = map.path[i - 1];
    const [bx, by] = map.path[i];
    const length = Math.abs(bx - ax) + Math.abs(by - ay);
    const dx = Math.sign(bx - ax);
    const dy = Math.sign(by - ay);
    segments.push({ ax, ay, dx, dy, length, start: pathLength });
    for (let k = 0; k <= length; k++) pathCells.add(`${ax + dx * k},${ay + dy * k}`);
    pathLength += length;
  }
  const blocked = new Set([...map.decor, ...map.holes].map(([x, y]) => `${x},${y}`));

  function pointAt(dist) {
    const d = Math.max(0, Math.min(pathLength, dist));
    const s = segments.find((g) => d <= g.start + g.length) || segments[segments.length - 1];
    const k = d - s.start;
    return { x: s.ax + s.dx * k, y: s.ay + s.dy * k, dx: s.dx, dy: s.dy };
  }

  function create() {
    return {
      money: config.startMoney, lives: config.startLives, wave: 0, status: 'ready', // ready | wave | won | lost
      time: 0, waveTime: 0, queue: [], towers: [], enemies: [], shots: [], nets: [], barrels: [], events: [], nextId: 1,
    };
  }

  const NONE = {};
  // What a tower does with its upgrades. `up` holds the level of each track, 0 to 5.
  function stats(type, up = NONE) {
    const t = TD.towers[type];
    const at = (track) => (t.tracks.includes(track) ? TD.tracks[track].at[up[track] || 0] : 0);
    return {
      damage: t.damage * at('power'), rate: (t.rate || 0) * at('rate'), range: (t.range || 0) * at('range'),
      charge: at('beam'), splash: (t.splash || 0) + at('blast'),
      split: at('split'), burn: at('burn'), weaken: at('weaken'), twin: at('twin'), jumps: (t.jumps || 0) + at('chain'), giant: at('giant'),
      every: t.every ? t.every / at('make') : 0, store: (t.store || 0) + at('store'), fire: at('fire'),
    };
  }
  const upgradesOf = (t) => Object.values(t.up).reduce((a, b) => a + b, 0);

  const isOver = (g) => g.status === 'won' || g.status === 'lost';
  const towerAt = (g, x, y) => g.towers.find((t) => t.x === x && t.y === y);

  function canBuild(g, x, y) {
    const key = `${x},${y}`;
    return x >= 0 && y >= 0 && x < map.cols && y < map.rows && !pathCells.has(key) && !blocked.has(key) && !towerAt(g, x, y);
  }

  function build(g, type, x, y) {
    const cost = TD.towers[type].cost;
    if (isOver(g) || !canBuild(g, x, y) || g.money < cost) return null;
    g.money -= cost;
    const tower = { id: g.nextId++, type, x, y, up: Object.fromEntries(TD.towers[type].tracks.map((k) => [k, 0])), wait: 0, spent: cost };
    if (type === 'barrel') Object.assign(tower, { stock: 1, wait: TD.towers.barrel.every }); // the first one comes with the tower
    g.towers.push(tower);
    g.events.push({ type: 'build', x, y });
    return tower;
  }

  // null = this track is already at its top level.
  function upgradeCost(t, track) {
    const level = t.up[track];
    if (level === undefined || level >= config.maxLevel) return null;
    return Math.round((TD.towers[t.type].cost * TD.tracks[track].price * TD.trackCost[level]) / 5) * 5;
  }
  const sellValue = (t) => Math.floor(t.spent * config.sellShare);

  function upgrade(g, t, track) {
    const cost = upgradeCost(t, track);
    if (isOver(g) || cost === null || g.money < cost) return false;
    g.money -= cost;
    t.spent += cost;
    t.up[track]++;
    g.events.push({ type: 'upgrade', x: t.x, y: t.y });
    return true;
  }

  function sell(g, t) {
    if (isOver(g) || !g.towers.includes(t)) return false;
    g.money += sellValue(t);
    g.towers = g.towers.filter((o) => o !== t);
    g.events.push({ type: 'sell', x: t.x, y: t.y });
    return true;
  }

  function startWave(g) {
    if (g.status !== 'ready') return false;
    g.wave++;
    g.status = 'wave';
    g.waveTime = 0;
    g.queue = [];
    for (const [type, count, gap, from] of TD.waves[g.wave - 1]) {
      for (let i = 0; i < count; i++) g.queue.push({ type, at: from + i * gap });
    }
    g.queue.sort((a, b) => a.at - b.at);
    g.events.push({ type: 'wave' });
    return true;
  }

  function spawn(g, type, dist) {
    const e = TD.enemies[type];
    const hp = Math.round(e.hp * config.hpScale(g.wave));
    const id = g.nextId++;
    const enemy = { id, type, hp, maxHp: hp, dist, weak: 0, weakLeft: 0, burn: 0, burnLeft: 0, call: e.callEvery || 0, hurt: 0, ...pointAt(dist) };
    g.enemies.push(enemy);
    if (e.boss) g.events.push({ type: 'boss', enemy: type });
  }

  // Fire goes through armor; everything else loses the armor's worth.
  function hit(g, enemy, damage, isFire = false) {
    if (enemy.hp <= 0) return;
    const kind = TD.enemies[enemy.type];
    const full = damage * (1 + enemy.weak);
    enemy.hp -= isFire ? full : Math.max(1, full - kind.armor);
    if (!isFire) enemy.hurt = 0.12;
    if (enemy.hp > 0) return;
    g.money += kind.reward;
    g.events.push({ type: 'kill', enemy: enemy.type, x: enemy.x, y: enemy.y, dx: enemy.dx, dy: enemy.dy, reward: kind.reward });
    for (let i = 0; i < (kind.splitCount || 0); i++) spawn(g, kind.splitInto, Math.max(0, enemy.dist - i * 0.35));
  }

  const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;

  function fire(g, t) {
    const s = stats(t.type, t.up);
    const inRange = g.enemies.filter((e) => e.hp > 0 && near(e, t, s.range));
    if (!inRange.length) return false;
    {
      // Tesla picks the toughest enemy, the others pick whoever is closest to the station.
      const better = t.type === 'tesla' ? (a, b) => b.hp - a.hp || b.dist - a.dist : (a, b) => b.dist - a.dist;
      const target = inRange.sort(better)[0];
      if (t.type === 'particle') {
        // Balls of electric net hop down to the path and roll along it towards the robots, one for every stretch of path
        // in range that has someone on it. So everyone in range is rolled over.
        for (const [from, to] of stretches(t, s.range)) {
          const there = inRange.filter((e) => e.dist >= from && e.dist <= to);
          if (!there.length) continue;
          const lead = Math.max(...there.map((e) => e.dist + TD.enemies[e.type].speed * config.netHop));
          g.nets.push({ from: { x: t.x, y: t.y }, hop: config.netHop, dist: Math.min(pathLength, lead + 0.4), end: from, damage: s.damage, charge: s.charge, weaken: s.weaken, met: [] });
        }
        g.events.push({ type: 'particle', from: t, x: t.x, y: t.y });
      } else if (t.type === 'tesla') {
        // Lightning: hits one, then keeps jumping to the nearest enemy it has not touched yet, a little weaker each time.
        const struck = [target], path = [{ x: target.x, y: target.y, air: !!TD.enemies[target.type].air }];
        let power = s.damage;
        for (let at = target; at; ) {
          hit(g, at, power * (TD.enemies[at.type].armor > 0 ? 1 + s.giant : 1));
          power *= config.jumpFade;
          const from = at;
          const far = (e) => (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
          at = struck.length > s.jumps ? null : g.enemies.filter((e) => e.hp > 0 && !struck.includes(e) && near(e, from, 1.6)).sort((a, b) => far(a) - far(b))[0];
          if (at) { struck.push(at); path.push({ x: at.x, y: at.y, air: !!TD.enemies[at.type].air }); }
        }
        g.events.push({ type: 'tesla', from: t, x: target.x, y: target.y, path });
      } else if (t.type === 'laser') {
        for (const e of inRange.slice(0, 1 + s.split)) {
          g.events.push({ type: 'laser', from: t, x: e.x, y: e.y, air: !!TD.enemies[e.type].air });
          if (s.burn >= e.burn) { e.burn = s.burn; e.burnLeft = 2; }
          hit(g, e, s.damage);
        }
      } else {
        shoot(g, t, s, t, target, s.damage);
        if (s.twin) shoot(g, t, s, { x: t.x + 0.25, y: t.y + 0.25 }, inRange[1] || target, s.damage * s.twin);
        g.events.push({ type: t.type, x: t.x, y: t.y });
      }
    }
    t.wait += 1 / s.rate;
    return true;
  }

  // The parts of the path inside a circle, as [from, to] distances.
  const STEP = 0.05, steps = Array.from({ length: Math.floor(pathLength / STEP) + 1 }, (_, i) => pointAt(i * STEP));
  function stretches(t, range) {
    const out = [];
    let open = null;
    steps.forEach((p, i) => {
      if (near(p, t, range + STEP)) { if (!open) out.push((open = [i * STEP - STEP, 0])); open[1] = i * STEP + STEP; } else open = null;
    });
    return out;
  }
  function rollNets(g, dt) {
    for (const n of g.nets) {
      if (n.hop > 0) { n.hop -= dt; continue; }
      const before = n.dist;
      n.dist -= config.netSpeed * dt;
      for (const e of g.enemies.filter((o) => o.hp > 0 && !n.met.includes(o.id) && o.dist <= before + 0.3 && o.dist >= n.dist - 0.3).sort((a, b) => b.dist - a.dist)) {
        if (n.weaken >= e.weak) { e.weak = n.weaken; e.weakLeft = 2; }
        g.events.push({ type: 'zap', x: e.x, y: e.y, air: !!TD.enemies[e.type].air });
        hit(g, e, n.damage * (1 + n.charge * Math.min(config.netCrowd, n.met.length)));
        n.met.push(e.id);
      }
    }
    g.nets = g.nets.filter((n) => n.dist > Math.max(0, n.end));
  }

  function shoot(g, t, s, from, target, damage) {
    const shot = { kind: t.type, x: from.x, y: from.y, target, tx: target.x, ty: target.y, damage };
    g.shots.push({ ...shot, speed: 6, splash: s.splash, air: !!TD.enemies[target.type].air });
  }

  // ---- explosive barrels: made by their tower, laid on the path by hand, set off by whoever comes near
  const ROOM = 0.45; // least distance between two barrels
  function canLay(g, dist) { return dist >= 0.5 && dist <= pathLength - 0.5 && !g.barrels.some((b) => Math.abs(b.dist - dist) < ROOM); }
  function layBarrel(g, t, dist) {
    if (isOver(g) || t.type !== 'barrel' || !g.towers.includes(t) || !(t.stock > 0) || !canLay(g, dist)) return false;
    const s = stats(t.type, t.up), { x, y } = pointAt(dist);
    t.stock--;
    g.barrels.push({ dist, x, y, age: 0, damage: s.damage, splash: s.splash, fire: s.fire });
    g.events.push({ type: 'lay', x, y });
    return true;
  }
  function makeBarrels(g, t) {
    const s = stats(t.type, t.up);
    t.wait = Math.min(t.wait, s.every);
    if (t.stock >= s.store) t.wait = s.every;
    else if (t.wait === 0) { t.stock++; t.wait = s.every; g.events.push({ type: 'made', x: t.x, y: t.y }); }
  }
  function watchBarrels(g, dt) {
    for (const b of g.barrels) {
      b.age += dt;
      if (b.age < 0.25 || !g.enemies.some((e) => e.hp > 0 && Math.abs(e.dist - b.dist) < 0.3)) continue;
      b.done = true;
      for (const e of g.enemies.filter((o) => o.hp > 0 && near(o, b, b.splash))) {
        if (b.fire > 0 && b.fire >= e.burn) { e.burn = b.fire; e.burnLeft = 3; }
        hit(g, e, b.damage);
      }
      g.events.push({ type: 'boom', kind: 'barrel', x: b.x, y: b.y, size: b.splash * 1.3, air: false });
    }
    g.barrels = g.barrels.filter((b) => !b.done);
  }

  function moveShots(g, dt) {
    for (const s of [...g.shots]) {
      if (s.target.hp > 0 && !s.target.gone) { s.tx = s.target.x; s.ty = s.target.y; }
      const dx = s.tx - s.x;
      const dy = s.ty - s.y;
      const d = Math.hypot(dx, dy);
      const move = s.speed * dt;
      if (d > move) { s.x += (dx / d) * move; s.y += (dy / d) * move; continue; }
      s.done = true;
      for (const e of g.enemies.filter((o) => near(o, { x: s.tx, y: s.ty }, s.splash))) hit(g, e, s.damage);
      g.events.push({ type: 'boom', kind: s.kind, x: s.tx, y: s.ty, size: s.splash, air: s.air });
    }
    g.shots = g.shots.filter((s) => !s.done);
  }

  function moveEnemies(g, dt) {
    for (const e of [...g.enemies]) {
      if (e.hp <= 0) continue;
      const kind = TD.enemies[e.type];
      e.hurt = Math.max(0, e.hurt - dt);
      e.weakLeft -= dt;
      if (e.weakLeft <= 0) e.weak = 0;
      if (e.burnLeft > 0) {
        e.burnLeft -= dt;
        hit(g, e, e.burn * dt, true);
        if (e.hp <= 0) continue;
      } else e.burn = 0;
      e.dist += kind.speed * dt;
      Object.assign(e, pointAt(e.dist));
      if (kind.calls) {
        e.call -= dt;
        if (e.call <= 0) {
          e.call += kind.callEvery;
          for (let i = 0; i < kind.callCount; i++) spawn(g, kind.calls, e.dist + 0.3 + i * 0.4);
        }
      }
      if (e.dist >= pathLength) {
        e.gone = true;
        g.lives = Math.max(0, g.lives - kind.harm);
        g.events.push({ type: 'leak', x: e.x, y: e.y });
      }
    }
  }

  function step(g, dt) {
    if (g.status !== 'wave') return;
    g.time += dt;
    g.waveTime += dt;
    while (g.queue.length && g.queue[0].at <= g.waveTime) spawn(g, g.queue.shift().type, 0);
    moveEnemies(g, dt);
    g.enemies = g.enemies.filter((e) => !e.gone);
    for (const t of g.towers) {
      t.wait = Math.max(0, t.wait - dt);
      if (t.type === 'barrel') makeBarrels(g, t);
      else if (t.wait === 0) fire(g, t);
    }
    moveShots(g, dt);
    rollNets(g, dt);
    watchBarrels(g, dt);
    g.enemies = g.enemies.filter((e) => e.hp > 0);

    if (g.lives <= 0) {
      g.status = 'lost';
      g.events.push({ type: 'lost' });
    } else if (!g.queue.length && !g.enemies.length) {
      g.shots = [];
      g.nets = [];
      if (g.wave >= TD.waves.length) {
        g.status = 'won';
        g.events.push({ type: 'won' });
      } else {
        const bonus = config.waveBonus(g.wave);
        g.money += bonus;
        g.status = 'ready';
        g.events.push({ type: 'waveDone', wave: g.wave, bonus });
      }
    }
  }

  // Between waves the whole game fits in a small note, so closing the app loses nothing.
  function save(g) {
    if (g.status !== 'ready') return null;
    return { v: 3, money: g.money, lives: g.lives, wave: g.wave, towers: g.towers.map(({ type, x, y, up, spent, stock }) => ({ type, x, y, up: { ...up }, spent, ...(type === 'barrel' && { stock }) })), barrels: g.barrels.map(({ dist, damage, splash, fire }) => ({ dist, damage, splash, fire })) };
  }
  function load(note) {
    if (!note || note.v !== 3 || !(note.wave < TD.waves.length)) return null;
    const g = create();
    for (const t of note.towers) {
      if (!TD.towers[t.type] || !canBuild(g, t.x, t.y)) return null;
      g.towers.push({ ...t, up: { ...t.up }, id: g.nextId++, wait: 0 });
    }
    g.barrels = (note.barrels || []).map((b) => { const { x, y } = pointAt(b.dist); return { ...b, x, y, age: 1 }; });
    return Object.assign(g, { money: note.money, lives: note.lives, wave: note.wave });
  }

  const stars = (g) => (g.status !== 'won' ? 0 : g.lives >= 18 ? 3 : g.lives >= 10 ? 2 : 1);

  TD.engine = { blocked, create, save, load, step, build, upgrade, sell, startWave, canBuild, towerAt, stats, upgradesOf, upgradeCost, sellValue, canLay, layBarrel, stars, pointAt, pathLength, pathCells };
})();
