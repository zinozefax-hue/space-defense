// The rules of the game. No screen, no sound: it only changes `game` and reports `game.events`.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { config } = TD;

  // The ground of the current stage. Only one stage is in play at a time.
  let map, segments, pathLength, pathCells, blocked, pads, gate, place = 0;
  function enter(stage) {
    if (stage === place) return;
    place = stage;
    map = TD.map = TD.stages[stage - 1].map;
    segments = [];
    pathLength = 0;
    pathCells = new Set();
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
    gate = Math.floor(pathLength * (1 - TD.hero.reach)) + 0.5; // the hero's border, always between two cells
    pads = new Set(map.pads.map(([x, y]) => `${x},${y}`)); // towers stand only on these
    blocked = new Set([...map.decor, ...map.holes].map(([x, y]) => `${x},${y}`));
  }
  enter(1);

  function pointAt(dist) {
    const d = Math.max(0, Math.min(pathLength, dist));
    const s = segments.find((g) => d <= g.start + g.length) || segments[segments.length - 1];
    const k = d - s.start;
    return { x: s.ax + s.dx * k, y: s.ay + s.dy * k, dx: s.dx, dy: s.dy };
  }

  // `skills` = the upgrades the hero brings along from the stages he has won
  function create(stage = 1, bonus = 0, skills = null) {
    enter(stage);
    return {
      hero: newHero(undefined, skills),
      stage, money: config.startMoney + config.stageMoney * (stage - 1) + bonus, lives: config.startLives, passed: 0, // passed = enemies that got into the castle
      wave: 0, status: 'ready', // ready | wave | won | lost
      time: 0, waveTime: 0, queue: [], towers: [], enemies: [], shots: [], barrels: [], events: [], nextId: 1,
    };
  }

  // ---- the hero: walks on the path between his border and the castle, wherever the player sends him, and strikes by himself
  function newHero(dist = pathLength - 2, skills = null) {
    return { type: 'hero', dist, goal: dist, ...pointAt(dist), up: Object.fromEntries(TD.hero.tracks.map((k) => [k, Math.max(0, Math.min(TD.hero.maxLevel, Math.floor(Number(skills && skills[k]) || 0)))])), spent: 0, wait: 0, storm: TD.hero.stormEvery };
  }
  function heroStats(up) {
    const h = TD.hero, at = (k) => h.track[k].at(up[k]);
    return { damage: h.damage * at('power'), rate: h.rate * at('rate'), range: h.range * at('range'), jumps: at('chain'), shock: at('shock'), storm: at('storm'), pierce: at('pierce'), speed: h.speed * at('run') };
  }
  // Sends him to a place on the path; false = it is beyond his border, so he goes only up to it.
  function sendHero(g, dist) {
    if (isOver(g)) return false;
    g.hero.goal = Math.max(gate + 0.3, Math.min(pathLength - 0.7, dist));
    return dist >= gate;
  }
  function walkHero(g, dt) {
    const h = g.hero, way = h.goal - h.dist;
    if (!way) return;
    const step = Math.min(Math.abs(way), heroStats(h.up).speed * dt), side = Math.sign(way);
    h.dist = step === Math.abs(way) ? h.goal : h.dist + side * step;
    const p = pointAt(h.dist);
    Object.assign(h, { x: p.x, y: p.y, dx: p.dx * side, dy: p.dy * side });
  }
  function heroStrike(g, dt) {
    const h = g.hero, s = heroStats(h.up), body = (e) => ({ x: e.x, y: e.y, air: !!TD.enemies[e.type].air });
    h.wait = Math.max(0, h.wait - dt);
    h.storm = Math.max(0, h.storm - dt);
    if (h.wait && !(s.storm && !h.storm)) return;
    const inRange = g.enemies.filter((e) => e.hp > 0 && !e.gone && near(e, h, s.range)).sort((a, b) => b.dist - a.dist);
    if (!inRange.length) return;
    if (s.storm && !h.storm) {
      h.storm = TD.hero.stormEvery;
      g.events.push({ type: 'storm', x: h.x, y: h.y, struck: inRange.map(body) });
      for (const e of inRange) hit(g, e, s.storm, false, s.pierce);
    }
    if (h.wait || !inRange.some((e) => e.hp > 0)) return; // the storm may have left nobody to strike
    // One bolt from each hand: to two different enemies, or both to the only one there is.
    const taken = [], hands = [0, 1].map((i) => {
      let at = inRange.filter((e) => e.hp > 0)[0] && (inRange.find((e) => e.hp > 0 && !taken.includes(e)) || inRange.find((e) => e.hp > 0)), power = s.damage;
      const path = [];
      for (let n = 0; at && n <= s.jumps; n++) {
        taken.push(at); path.push(body(at));
        if (s.shock) { at.slow = Math.max(at.slowLeft > 0 ? at.slow : 0, s.shock * (TD.enemies[at.type].boss ? 0.5 : 1)); at.slowLeft = 1.5; }
        hit(g, at, power, false, s.pierce);
        power *= TD.hero.jumpFade;
        const from = at, far = (e) => (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
        at = g.enemies.filter((e) => e.hp > 0 && !e.gone && !taken.includes(e) && near(e, from, 1.6)).sort((a, b) => far(a) - far(b))[0];
      }
      return path;
    });
    g.events.push({ type: 'hero', x: h.x, y: h.y, hands: hands.filter((p) => p.length) });
    h.wait += 1 / s.rate;
  }

  const NONE = {};
  // What a tower does with its upgrades. `up` holds the level of each track, 0 to 5.
  function stats(type, up = NONE) {
    const t = TD.towers[type];
    const at = (track) => (t.tracks.includes(track) ? TD.tracks[track].at[up[track] || 0] : 0);
    return {
      damage: t.damage * at('power'), rate: (t.rate || 0) * at('rate'), range: (t.range || 0) * (at('range') || 1),
      charge: at('beam'), splash: (t.splash || 0) + at('blast') + at('wide'),
      split: at('split'), burn: at('burn'), weaken: at('weaken'), twin: at('twin'), more: at('more'), jumps: (t.jumps || 0) + at('chain'), giant: at('giant'),
      every: t.every ? t.every / at('make') : 0, store: (t.store || 0) + at('store'), fire: at('fire'),
    };
  }
  const upgradesOf = (t) => Object.values(t.up).reduce((a, b) => a + b, 0);

  const isOver = (g) => g.status === 'won' || g.status === 'lost';
  const towerAt = (g, x, y) => g.towers.find((t) => t.x === x && t.y === y);

  function canBuild(g, x, y) {
    return pads.has(`${x},${y}`) && !towerAt(g, x, y);
  }

  // Some towers join only in a later world.
  const offered = (type, stage) => TD.stages[stage - 1].world >= (TD.towers[type].world || 0);

  function build(g, type, x, y) {
    const cost = TD.towers[type].cost;
    if (isOver(g) || !offered(type, g.stage) || !canBuild(g, x, y) || g.money < cost) return null;
    g.money -= cost;
    const tower = { id: g.nextId++, type, x, y, up: Object.fromEntries(TD.towers[type].tracks.map((k) => [k, 0])), wait: TD.towers[type].unfold || 0, spent: cost };
    g.towers.push(tower);
    g.events.push({ type: 'build', x, y });
    if (type === 'barrel') { layBarrel(g, tower); tower.wait = TD.towers.barrel.every; } // the first one comes with the tower
    return tower;
  }

  // null = this track is already at its top level.
  function upgradeCost(t, track) {
    const level = t.up[track];
    if (t.type === 'hero') return level >= TD.hero.maxLevel ? null : Math.round((TD.hero.track[track].cost * TD.hero.dearer ** level) / 5) * 5;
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
    for (const t of g.towers) t.left = 0;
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
    const hp = Math.round(e.hp * config.hpScale(g.wave) * config.stageHp[g.stage - 1]);
    const id = g.nextId++;
    const enemy = { id, type, hp, maxHp: hp, dist, weak: 0, weakLeft: 0, burn: 0, burnLeft: 0, slow: 0, slowLeft: 0, call: e.callEvery || 0, hurt: 0, ...pointAt(dist) };
    g.enemies.push(enemy);
    if (e.boss) g.events.push({ type: 'boss', enemy: type });
  }

  // Fire goes through armor; everything else loses the armor's worth.
  function hit(g, enemy, damage, isFire = false, pierce = 0) { // pierce = the share of the armor that does not count
    if (enemy.hp <= 0) return;
    const kind = TD.enemies[enemy.type];
    const full = damage * (1 + enemy.weak);
    enemy.hp -= isFire ? full : Math.max(1, full - kind.armor * (1 - pierce));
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
    if (t.type === 'guided') { launch(g, t, s, inRange, 0); t.left = s.more; t.next = gapOf(s); }
    else {
      // Tesla picks the toughest enemy, the others pick whoever is closest to the station.
      const better = t.type === 'tesla' ? (a, b) => b.hp - a.hp || b.dist - a.dist : (a, b) => b.dist - a.dist;
      const target = inRange.sort(better)[0];
      if (t.type === 'particle') {
        // Its electric net lies on the path all over its range. Every pulse strikes everyone on it (and the flyers above); a fuller net strikes harder.
        const power = s.damage * (1 + s.charge * Math.min(config.netCrowd, inRange.length - 1));
        g.events.push({ type: 'particle', from: t, x: t.x, y: t.y });
        for (const e of inRange) {
          if (s.weaken >= e.weak) { e.weak = s.weaken; e.weakLeft = 2; }
          g.events.push({ type: 'zap', x: e.x, y: e.y, air: !!TD.enemies[e.type].air });
          hit(g, e, power);
        }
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

  function shoot(g, t, s, from, target, damage) {
    const shot = { kind: t.type, x: from.x, y: from.y, target, tx: target.x, ty: target.y, damage };
    g.shots.push({ ...shot, speed: TD.towers[t.type].speed, splash: s.splash, air: !!TD.enemies[target.type].air });
  }

  // ---- the guided missile: up in a high arc, and down on the thickest crowd it can reach
  // The enemy with the most others around it; `taken` = places that already have a missile on its way.
  function crowd(g, list, r, taken = []) {
    const free = list.filter((e) => !taken.some((p) => near(e, p, r)));
    const worth = new Map(free.map((e) => [e, g.enemies.reduce((sum, o) => sum + (o.hp > 0 && near(o, e, r) ? 1 + Math.min(1, o.hp / 400) : 0), 0)]));
    return free.sort((a, b) => worth.get(b) - worth.get(a) || b.dist - a.dist)[0];
  }
  function launch(g, t, s, inRange, slot) {
    const target = crowd(g, inRange, s.splash, g.shots.filter((m) => m.kind === 'guided').map((m) => ({ x: m.tx, y: m.ty }))) || crowd(g, inRange, s.splash);
    g.shots.push({ kind: 'guided', from: [t.x, t.y], slot, of: 1 + s.more, x: t.x, y: t.y, target, tx: target.x, ty: target.y, damage: s.damage, splash: s.splash, age: 0, flight: TD.towers.guided.flight });
    g.events.push({ type: 'guided', x: t.x, y: t.y });
  }
  function steer(g, m, dt) {
    if (m.target.hp <= 0 || m.target.gone) m.target = crowd(g, g.enemies.filter((e) => e.hp > 0 && !e.gone && near(e, { x: m.tx, y: m.ty }, 3)), m.splash) || m.target; // the one it followed is gone: on to the next
    const alive = m.target.hp > 0 && !m.target.gone, dx = m.target.x - m.tx, dy = m.target.y - m.ty, k = Math.min(1, (6 * dt) / (Math.hypot(dx, dy) || 1));
    if (alive) { m.tx += dx * k; m.ty += dy * k; }
    m.age += dt;
    if (m.age < m.flight) return;
    m.done = true;
    for (const e of g.enemies.filter((o) => near(o, { x: m.tx, y: m.ty }, m.splash))) hit(g, e, m.damage);
    g.events.push({ type: 'boom', kind: 'guided', x: m.tx, y: m.ty, size: m.splash, air: false });
  }

  // ---- explosive barrels: their tower throws them on the path around it, and whoever comes near sets them off
  const ROOM = 0.45; // least distance between two barrels
  const TOSS = 0.7; // seconds a barrel is in the air
  function canLay(g, dist) { return dist >= 0.5 && dist <= pathLength - 0.5 && !g.barrels.some((b) => Math.abs(b.dist - dist) < ROOM); }
  const barrelsOf = (g, t) => g.barrels.filter((b) => b.from === `${t.x},${t.y}`).length;
  // The first lands close to the tower. Each one after it goes where there is the most room, so they spread over the whole reach.
  function spotFor(g, t, range) {
    let best = null;
    for (let dist = 0.5; dist <= pathLength - 0.5; dist += 0.25) {
      const p = pointAt(dist);
      if (!near(p, t, range) || !canLay(g, dist)) continue;
      const room = Math.min(9, ...g.barrels.map((b) => Math.abs(b.dist - dist))), score = room - Math.hypot(p.x - t.x, p.y - t.y) * 0.1;
      if (!best || score > best.score) best = { dist, score, x: p.x, y: p.y };
    }
    return best;
  }
  function layBarrel(g, t) {
    const s = stats(t.type, t.up), spot = barrelsOf(g, t) < s.store && spotFor(g, t, s.range);
    if (!spot) return false;
    g.barrels.push({ dist: spot.dist, x: spot.x, y: spot.y, from: `${t.x},${t.y}`, age: 0, damage: s.damage, splash: s.splash, fire: s.fire });
    g.events.push({ type: 'lay', x: t.x, y: t.y });
    return true;
  }
  // With enough of them on the path the next one waits, and flies as soon as one goes off.
  function makeBarrels(g, t) {
    const { every } = stats(t.type, t.up);
    t.wait = Math.min(t.wait, every);
    if (t.wait === 0 && layBarrel(g, t)) t.wait = every;
  }
  function watchBarrels(g, dt) {
    for (const b of g.barrels) {
      b.age += dt;
      if (b.age < TOSS || !g.enemies.some((e) => e.hp > 0 && Math.abs(e.dist - b.dist) < 0.3)) continue;
      b.done = true;
      for (const e of g.enemies.filter((o) => o.hp > 0 && near(o, b, b.splash))) {
        if (b.fire > 0 && b.fire >= e.burn) { e.burn = b.fire; e.burnLeft = 3; }
        hit(g, e, b.damage);
      }
      g.events.push({ type: 'boom', kind: 'barrel', x: b.x, y: b.y, size: b.splash * 1.3, air: false });
    }
    g.barrels = g.barrels.filter((b) => !b.done);
  }

  // With more missiles in the silo they leave one after the other, each to a crowd of its own.
  const gapOf = (s) => Math.min(0.6, 0.5 / s.rate / (s.more || 1));
  function launchNext(g, t, dt) {
    t.next -= dt;
    if (t.next > 0) return;
    const s = stats(t.type, t.up), inRange = g.enemies.filter((e) => e.hp > 0 && near(e, t, s.range));
    if (!inRange.length) return; // waits for somebody to come
    launch(g, t, s, inRange, s.more - t.left + 1);
    t.left--;
    t.next = gapOf(s);
  }

  function moveShots(g, dt) {
    for (const s of [...g.shots]) {
      if (s.kind === 'guided') { steer(g, s, dt); continue; }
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
      e.slowLeft -= dt;
      e.dist += kind.speed * (e.slowLeft > 0 ? 1 - e.slow : 1) * dt;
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
        g.passed++;
        g.events.push({ type: 'leak', x: e.x, y: e.y });
      }
    }
  }

  function step(g, dt) {
    if (!isOver(g)) walkHero(g, dt); // also between waves
    if (g.status !== 'wave') return;
    g.time += dt;
    g.waveTime += dt;
    while (g.queue.length && g.queue[0].at <= g.waveTime) spawn(g, g.queue.shift().type, 0);
    moveEnemies(g, dt);
    g.enemies = g.enemies.filter((e) => !e.gone);
    for (const t of g.towers) {
      t.wait = Math.max(0, t.wait - dt);
      if (t.type === 'barrel') makeBarrels(g, t);
      else if (t.left > 0) launchNext(g, t, dt);
      else if (t.wait === 0) fire(g, t);
    }
    heroStrike(g, dt);
    moveShots(g, dt);
    watchBarrels(g, dt);
    g.enemies = g.enemies.filter((e) => e.hp > 0);

    if (g.lives <= 0) {
      g.status = 'lost';
      g.events.push({ type: 'lost' });
    } else if (!g.queue.length && !g.enemies.length) {
      g.shots = [];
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
    return { v: 3, stage: g.stage, money: g.money, lives: g.lives, passed: g.passed, wave: g.wave, hero: { dist: g.hero.goal, up: { ...g.hero.up }, spent: g.hero.spent }, towers: g.towers.map(({ type, x, y, up, spent }) => ({ type, x, y, up: { ...up }, spent })), barrels: g.barrels.map(({ dist, from, damage, splash, fire }) => ({ dist, from, damage, splash, fire })) };
  }
  function load(note) {
    const stage = (note && note.stage) || 1; // notes from before there were stages belong to the first
    if (!note || note.v !== 3 || !(note.wave < TD.waves.length) || !TD.stages[stage - 1]) return null;
    const g = create(stage);
    let back = 0;
    for (const t of note.towers) {
      if (!TD.towers[t.type] || pathCells.has(`${t.x},${t.y}`) || blocked.has(`${t.x},${t.y}`) || towerAt(g, t.x, t.y)) return null;
      if (!canBuild(g, t.x, t.y)) { back += t.spent; continue; } // built before there were platforms: its whole price comes back
      g.towers.push({ type: t.type, x: t.x, y: t.y, spent: t.spent, up: Object.fromEntries(TD.towers[t.type].tracks.map((k) => [k, t.up[k] || (k === 'more' && t.up.twin) || 0])), id: g.nextId++, wait: 0 });
    }
    if (note.hero) { // notes from before there was a hero get a new one
      const h = (g.hero = newHero(Math.max(gate + 0.3, Math.min(pathLength - 0.7, note.hero.dist)), note.hero.up));
      h.spent = note.hero.spent;
    }
    g.barrels = (note.barrels || []).map((b) => { const { x, y } = pointAt(b.dist); return { ...b, x, y, age: 1 }; });
    return Object.assign(g, { money: note.money + back, lives: note.lives, passed: note.passed ?? config.startLives - note.lives, wave: note.wave }); // older notes did not count
  }

  const stars = (g) => (g.status !== 'won' ? 0 : g.passed <= config.threeStars ? 3 : g.passed <= config.twoStars ? 2 : 1);

  TD.engine = { get gate() { return gate; }, sendHero, heroStats, get blocked() { return blocked; }, get pathLength() { return pathLength; }, get pathCells() { return pathCells; }, enter, create, save, load, step, build, upgrade, sell, startWave, canBuild, towerAt, stats, upgradesOf, upgradeCost, sellValue, offered, barrelsOf, TOSS, stars, pointAt };
})();
