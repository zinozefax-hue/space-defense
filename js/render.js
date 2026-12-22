// Puts the artwork on the screen and holds the camera. Reads the game, never changes it.
// The world is drawn in cells; the camera says how many pixels one cell is and where the world sits on the screen.
// The fortress, towers and creatures are painted once into pictures and reused, so a crowded wave stays smooth on a tablet.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { map, art: A } = TD;
  const { TAU, K, Z, WALL, P, INK, GOLD, poly, oval, line } = A;
  const LIFT = 0.95; // how high flyers hover
  const FRAMES = 14, TURNS = 16; // pictures per walking cycle, and directions a creature can face
  const SIZE = 1.5; // creature size on screen against its size in the rules

  const view = { hw: 32, x: 0, y: 0, w: 0, h: 0, ratio: 1, fit: 32 };
  let sky = null, fort = null, bakedAt = 0, movedAt = -9, pictures = new Map();
  // The part of the world the fortress picture covers, cliffs included.
  const U = { x0: -map.rows - 0.3, x1: map.cols + 0.3, y0: -1.6, y1: (map.cols + map.rows) * K + 4.2 };

  const middle = [(map.cols - map.rows) / 2, ((map.cols + map.rows - 2) / 2) * K + 0.25];
  function clampCamera() {
    const keep = (at, size, lo, hi) => { const a = size - hi * view.hw, b = -lo * view.hw; return a > b ? (a + b) / 2 : Math.max(a, Math.min(b, at)); };
    view.x = keep(view.x, view.w, U.x0 - 0.6, U.x1 + 0.6);
    view.y = keep(view.y, view.h, U.y0 - 0.9, (map.cols + map.rows) * K + 1);
  }
  function resize(canvas) {
    const b = canvas.parentElement.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return;
    view.w = b.width; view.h = b.height; view.ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(view.w * view.ratio); canvas.height = Math.round(view.h * view.ratio);
    view.fit = Math.min(view.w / (map.cols + map.rows + 0.6), view.h / ((map.cols + map.rows) * K + 2.1));
    view.hw = Math.max(view.fit, 21); // on a phone start closer than the whole map, so cells stay big enough to tap
    view.x = view.w / 2 - middle[0] * view.hw; view.y = view.h / 2 - middle[1] * view.hw + view.hw * 0.4;
    clampCamera();
    sky = document.createElement('canvas'); sky.width = canvas.width; sky.height = canvas.height; A.sky(sky);
    bake();
  }
  function bake() {
    pictures = new Map(); bakedAt = view.hw;
    const s = Math.min(view.hw * view.ratio, 3400 / (U.x1 - U.x0));
    fort = document.createElement('canvas'); fort.width = Math.ceil((U.x1 - U.x0) * s); fort.height = Math.ceil((U.y1 - U.y0) * s);
    const c = fort.getContext('2d'); c.scale(s, s); c.translate(-U.x0, -U.y0); A.fortress(c, map, TD.engine.pathCells);
  }
  function pan(dx, dy) { view.x += dx; view.y += dy; clampCamera(); }
  function zoom(times, sx, sy) {
    const hw = Math.max(view.fit, Math.min(Math.max(70, view.fit * 1.5), view.hw * times)), k = hw / view.hw;
    view.x = sx - (sx - view.x) * k; view.y = sy - (sy - view.y) * k; view.hw = hw; movedAt = performance.now(); clampCamera();
  }

  const height = (x, y) => (TD.engine.pathCells.has(`${x},${y}`) ? 0 : WALL);
  function px(x, y) { const [a, b] = P(x, y, height(x, y)); return [view.x + a * view.hw, view.y + b * view.hw]; }
  function cellAt(sx, sy) {
    const a = (sx - view.x) / view.hw, b = (sy - view.y) / view.hw;
    const on = (z) => { const sum = (b + z * Z) / K; return { x: Math.round((sum + a) / 2), y: Math.round((sum - a) / 2) }; };
    const up = on(WALL), low = on(0); // walls stand in front of the alley, so they win
    return height(up.x, up.y) > 0 ? up : low;
  }
  // Towers are tall: a tap on the roof counts too.
  function towerAt(g, sx, sy) {
    const a = (sx - view.x) / view.hw, b = (sy - view.y) / view.hw;
    return g.towers.filter((t) => { const [x, y] = P(t.x, t.y, WALL); return Math.abs(a - x) < 0.48 && b < y + 0.3 && b > y - A.HEAD[t.type](0) * Z; }).sort((p, q) => q.x + q.y - p.x - p.y)[0];
  }

  // ---- ready-made pictures; box = [left, top, right, bottom] in cells
  // Tablets have little picture memory, so past ROOM pixels the ones unused for longest are let go.
  const ROOM = 24e6;
  function picture(key, box, paint) {
    let p = pictures.get(key);
    if (p) { pictures.delete(key); pictures.set(key, p); } // most recently used goes last
    else {
      const s = bakedAt * view.ratio; p = document.createElement('canvas'); p.width = Math.ceil((box[2] - box[0]) * s) + 1; p.height = Math.ceil((box[3] - box[1]) * s) + 1;
      const c = p.getContext('2d'); c.scale(s, s); c.translate(-box[0], -box[1]); paint(c); p.span = [p.width / s, p.height / s]; pictures.set(key, p);
      let used = 0; for (const q of pictures.values()) used += q.width * q.height;
      for (const [k, q] of pictures) { if (used <= ROOM || q === p) break; used -= q.width * q.height; q.width = q.height = 0; pictures.delete(k); }
    }
    return p;
  }
  const stamp = (c, key, box, paint) => { const p = picture(key, box, paint); c.drawImage(p, box[0], box[1], p.span[0], p.span[1]); };
  const ring = (c, x, y, r, col, w) => { c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, r * K), 0, 0, TAU); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

  const rankOf = (upgrades) => (upgrades >= 25 ? 3 : upgrades >= 13 ? 2 : upgrades >= 5 ? 1 : 0);
  const aims = new WeakMap(), headings = new WeakMap(), kicks = new Map();
  const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  const TOWER = [-0.85, -2.6, 0.95, 0.7];

  function drawTower(c, type, x, y, rank, angle, kick, t) {
    const [u, v] = P(x, y, WALL), color = TD.towers[type].color;
    c.save(); c.translate(u, v);
    const paint = () => stamp(c, `${type}${rank}`, TOWER, (k) => A.towers[type](k, rank, color));
    if (type === 'particle') {
      const away = Math.cos(angle) + Math.sin(angle) < 0, back = Math.max(0, 1 - kick / 0.16) * 0.08; // pointing away: the barrel goes behind the dome
      if (!away) paint(); c.save(); const [bx, by] = P(-Math.cos(angle) * back, -Math.sin(angle) * back); c.translate(bx, by); A.barrel(c, angle, rank); c.restore(); if (away) paint();
    } else paint();
    const top = -A.HEAD[type](rank) * Z;
    if (type === 'tesla' && kick > 0.25) { if (Math.sin(t * 9 + x * 3 + y) > 0.2) { const a = Math.floor(t * 11 + x) * 2.4; bolt(c, 0, top, Math.cos(a) * 0.42, top + Math.sin(a) * 0.3, 0.025, 0.9); } }
    else if (type !== 'particle' && kick < 0.12) { const r = 0.34 * (1 - kick / 0.12); poly(c, [[-r, top], [-r * 0.25, top - r * 0.25], [0, top - r], [r * 0.25, top - r * 0.25], [r, top], [r * 0.25, top + r * 0.25], [0, top + r], [-r * 0.25, top + r * 0.25]], '#fffaf0', 0); }
    c.restore();
  }

  function drawEnemy(c, e, t, dt) {
    const kind = TD.enemies[e.type], art = A.creatures[e.type], r = kind.size * SIZE, [u, v0] = P(e.x, e.y);
    const goal = Math.atan2(e.dy, e.dx), heading = turnTo(headings.get(e) ?? goal, goal, Math.min(1, dt * 9)); headings.set(e, heading); // turns smoothly at corners
    const side = ((Math.round((heading / TAU) * TURNS) % TURNS) + TURNS) % TURNS, phase = t * (kind.air ? 1.2 : 0.75 + kind.speed * 0.6) + e.id * 0.37, frame = Math.floor((phase % 1) * FRAMES);
    const v = v0 - (kind.air ? LIFT + Math.sin(t * 2.6 + e.id) * 0.06 : 0) + (kind.air ? 0 : 0.12);
    c.save(); c.translate(u, v);
    const box = [-2.7 * r, -3.1 * r, 2.7 * r, 1.4 * r], paint = () => stamp(c, `${e.type}/${side}/${frame}`, box, (k) => { k.scale(r, r); art.draw(k, (frame / FRAMES) * TAU, (side / TURNS) * TAU); });
    paint(); if (e.hurt > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.45; paint(); }
    c.restore();
    if (e.weak > 0) for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.57, x = u + Math.cos(a) * r * 1.05, y = v - r * 0.8 + Math.sin(a) * r * 0.45; poly(c, [[x, y - 0.08], [x + 0.06, y], [x, y + 0.08], [x - 0.06, y]], '#1f9c68', 0); }
    if (e.burn > 0 && e.burnLeft > 0) for (let i = 0; i < 4; i++) { const k = (t * 2 + i / 4) % 1, q = r * 0.34 * (1 - k), x = u + Math.sin(i * 2.4 + t * 4) * r * 0.6, y = v - r * 0.5 - k * r * 1.5; poly(c, [[x, y - q * 1.7], [x + q, y], [x, y + q * 0.8], [x - q, y]], i % 2 ? '#ffc845' : '#f2643d', 0); }
    if (e.hp < e.maxHp) {
      const k = Math.max(0, e.hp / e.maxHp), w = Math.max(0.6, r * 1.25), h = Math.max(0.085, 3  / view.hw), y = v - art.top * r - 0.22;
      c.fillStyle = INK; c.fillRect(u - w / 2 - 0.03, y - 0.03, w + 0.06, h + 0.06); c.fillStyle = k > 0.5 ? '#ff5f86' : k > 0.25 ? '#ffb545' : '#fff1e6'; c.fillRect(u - w / 2, y, w * k, h);
    }
  }

  function bolt(c, ax, ay, bx, by, width, alpha) {
    const d = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(3, Math.round(d / 0.28)), pts = [[ax, ay]];
    for (let i = 1; i < n; i++) { const k = i / n, off = (Math.random() - 0.5) * Math.min(0.42, d * 0.4); pts.push([ax + (bx - ax) * k - ((by - ay) / d) * off, ay + (by - ay) * k + ((bx - ax) / d) * off]); }
    pts.push([bx, by]); c.globalAlpha = alpha; line(c, pts, width * 4, '#7a4fc9'); line(c, pts, width * 1.7, '#fdf6ff'); c.globalAlpha = 1;
  }

  // ---- short-lived things, all in flat shapes
  let effects = [], bits = [], stains = [];
  const LIFE = { laser: 0.11, particle: 0.34, tesla: 0.24, boom: 0.42, kill: 0.85, build: 0.45, upgrade: 0.55, sell: 0.4, leak: 0.7 };
  function clearEffects() { effects = []; bits = []; stains = []; }
  function burst(x, y, n, colors, speed, size) { for (let i = 0; i < n && bits.length < 240; i++) { const a = Math.random() * TAU, v = speed * (0.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 1.1, age: 0, life: 0.35 + Math.random() * 0.45, size: size * (0.5 + Math.random()), color: colors[i % colors.length], spin: Math.random() * 6 }); } }
  const bodyAt = (p) => { const [u, v] = P(p.x, p.y); return [u, v - (p.air ? LIFT + 0.35 : 0.45)]; };
  function addEffect(e) {
    if (['laser', 'particle', 'missile', 'tesla'].includes(e.type)) kicks.set(e.from ? `${e.from.x},${e.from.y}` : `${e.x},${e.y}`, 0);
    if (!LIFE[e.type] || effects.length > 160) return;
    const kind = e.enemy && TD.enemies[e.enemy], onWall = ['build', 'upgrade', 'sell'].includes(e.type);
    let [u, v] = onWall ? P(e.x, e.y, WALL) : bodyAt({ ...e, air: e.air || (kind && kind.air) });
    if (e.type === 'upgrade') effects = effects.filter((o) => o.type !== 'upgrade' || o.u !== u || o.v !== v);
    effects.push({ ...e, u, v, age: 0, life: LIFE[e.type] });
    if (e.type === 'boom') { burst(u, v, 9, ['#ffc845', '#f2643d', '#fff1e6'], 2.4, 0.12); if (!e.air) stains.push({ u, v: v + 0.45, r: e.size * 0.75, age: 0, life: 5, color: '#6b3a70' }); }
    if (e.type === 'kill') { const goo = A.creatures[e.enemy].goo; burst(u, v, Math.round(6 + kind.size * 22), [goo, '#ffd1dc', goo], 1.7 + kind.size * 2, 0.08 + kind.size * 0.14); if (kind.boss) effects.push({ type: 'boom', size: 2, u, v, age: 0, life: 0.9 }); }
    if (e.type === 'build' || e.type === 'upgrade') burst(u, v - 0.3, 10, [GOLD[0], '#fff7f0', GOLD[1]], 1.6, 0.1);
    if (stains.length > 30) stains.shift();
  }
  function drawEffects(c, dt) {
    const texts = [];
    for (const e of effects) {
      const k = e.age / e.life, { u, v } = e;
      if (e.type === 'laser') { const [ax, ay] = P(e.from.x, e.from.y, WALL + A.HEAD.laser(0)); c.globalAlpha = 1 - k * 0.6; line(c, [[ax, ay], [u, v]], 0.15 * (1 - k * 0.5), '#1fb2cc'); line(c, [[ax, ay], [u, v]], 0.06, '#f2feff'); oval(c, u, v, 0.17 * (1 - k), 0.17 * (1 - k), '#f2feff'); }
      else if (e.type === 'tesla') { let [ax, ay] = P(e.from.x, e.from.y, WALL + A.HEAD.tesla(0)); e.path.forEach((p, i) => { const [bx, by] = bodyAt(p); bolt(c, ax, ay, bx, by, 0.05 - Math.min(i, 5) * 0.004, 1 - k * 0.7); oval(c, bx, by, 0.2 * (1 - k), 0.2 * (1 - k), '#fdf6ff'); ax = bx; ay = by; }); }
      else if (e.type === 'particle') {
        const [ax, ay] = P(e.from.x, e.from.y, WALL + 0.66), dx = u - ax, dy = v - ay, d = Math.hypot(dx, dy) || 1, wide = e.width + 0.06;
        for (let i = 0; i < 24; i++) { const at = 0.5 / d + k * 1.15 - (i / 24) * 0.55 + ((i * 7) % 5) * 0.02; if (at < 0.5 / d || at > 1) continue; const off = Math.sin(i * 2.4 + k * 9) * wide * (0.35 + at * 0.65), x = ax + dx * at - (dy / d) * off, y = ay + dy * at + (dx / d) * off, q = 0.05 + (i % 3) * 0.022; poly(c, [[x, y - q], [x + q, y], [x, y + q], [x - q, y]], ['#1f9c68', '#5fdca2', '#effff6'][i % 3], 0); }
      } else if (e.type === 'boom') {
        const r = e.size * 1.15 * (0.35 + 0.65 * Math.sqrt(k)); c.globalAlpha = Math.min(1, 1.6 * (1 - k)); oval(c, u, v, r, r * 0.66, '#f2643d'); oval(c, u, v, r * 0.72 * (1 - k * 0.4), r * 0.48 * (1 - k * 0.4), '#ffb545'); oval(c, u, v, r * 0.42 * (1 - k), r * 0.3 * (1 - k), '#fff7ea'); ring(c, u, v + 0.3, r * 1.25, '#fff1e6', 0.07 * (1 - k));
      } else if (e.type === 'kill') texts.push([`+${e.reward}`, u, v - 0.3 - k * 0.7, Math.min(1, 2 * (1 - k))]);
      else { c.globalAlpha = 1 - k; ring(c, u, v, 0.5 + k * 0.6, e.type === 'leak' ? '#c9163f' : GOLD[1], 0.1 * (1 - k) + 0.02); }
      c.globalAlpha = 1; e.age += dt;
    }
    effects = effects.filter((e) => e.age < e.life);
    for (const b of bits) { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 4 * dt; const q = b.size * Math.max(0, 1 - b.age / b.life), a = b.spin + b.age * 6; poly(c, [0, 1, 2].map((i) => [b.x + Math.cos(a + i * 2.09) * q, b.y + Math.sin(a + i * 2.09) * q]), b.color, 0); }
    bits = bits.filter((b) => b.age < b.life);
    return texts;
  }

  function drawShot(c, b, t) {
    // the rocket leaves the top of its pagoda, climbs a little and comes down on its target
    if (b.from === undefined) { b.from = [b.x, b.y]; b.far = Math.hypot(b.tx - b.x, b.ty - b.y) || 1; }
    const left = Math.hypot(b.tx - b.x, b.ty - b.y), k = Math.min(1, left / b.far), z0 = b.air ? 0.8 : 0.35, at = (x, y, q) => P(x, y, z0 + (WALL + 1.1 - z0) * q + Math.sin(q * Math.PI) * 0.5);
    const [u, v] = at(b.x, b.y, k), q = Math.max(0, k - 0.06), s = 0.06 * b.far / (left || 1), [u2, v2] = at(b.x + (b.tx - b.x) * s, b.y + (b.ty - b.y) * s, q), a = Math.atan2(v2 - v, u2 - u);
    c.save(); c.translate(u, v); c.rotate(a);
    for (let i = 1; i < 5; i++) oval(c, -0.16 - i * 0.14, Math.sin(t * 30 + i) * 0.02, 0.1 - i * 0.014, 0.1 - i * 0.014, i < 2 ? '#ffc845' : `rgba(255,247,240,${0.85 - i * 0.15})`);
    poly(c, [[-0.2, -0.13], [-0.08, 0], [-0.2, 0.13]], '#7f1240', 0); c.fillStyle = '#fff1e6'; c.fillRect(-0.17, -0.06, 0.26, 0.12); c.fillStyle = '#d8b7c4'; c.fillRect(-0.17, 0.01, 0.26, 0.05); poly(c, [[0.09, -0.06], [0.26, 0], [0.09, 0.06]], '#e8483f', 0);
    c.restore();
  }

  function drawRange(c, x, y, range, color) {
    const [u, v] = P(x, y, WALL * 0.5), r = range * Math.SQRT2;
    oval(c, u, v, r, r * K, 'rgba(255,250,240,.26)'); ring(c, u, v, r, '#fff8f0', 3.5 / view.hw); ring(c, u, v, r, color, 1.6 / view.hw);
  }
  const tile = (x, y, r) => [P(x - r, y - r, WALL), P(x + r, y - r, WALL), P(x + r, y + r, WALL), P(x - r, y + r, WALL)];

  function birds(c, t) {
    for (let i = 0; i < 7; i++) {
      const s = view.h * (0.011 + (i % 3) * 0.004), x = ((i * 0.23 + t * (0.008 + (i % 3) * 0.003)) % 1.2 - 0.1) * view.w, y = view.h * (0.1 + ((i * 0.37) % 0.75)) + Math.sin(t * 0.6 + i) * 9, w = Math.sin(t * (6 + (i % 3)) + i * 2) * s * 0.9;
      poly(c, [[x - s * 1.7, y - w], [x - s * 0.5, y - s * 0.3], [x, y], [x + s * 0.5, y - s * 0.3], [x + s * 1.7, y - w], [x + s * 0.4, y + s * 0.35], [x, y + s * 0.65], [x - s * 0.4, y + s * 0.35]], '#7a2456', 0);
    }
  }

  function draw(canvas, g, ui, t, dt) {
    if (!sky) return;
    if (view.hw !== bakedAt && performance.now() - movedAt > 160) bake();
    const c = canvas.getContext('2d'), E = TD.engine, q = view.ratio, s = q * view.hw;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(sky, 0, 0);
    c.setTransform(s, 0, 0, s, view.x * q, view.y * q);
    c.drawImage(fort, U.x0, U.y0, U.x1 - U.x0, U.y1 - U.y0);
    for (const d of stains) { d.age += dt; c.globalAlpha = Math.max(0, 0.3 * (1 - d.age / d.life)); oval(c, d.u, d.v, d.r, d.r * K, d.color); } c.globalAlpha = 1; stains = stains.filter((d) => d.age < d.life);
    if (ui.picked) for (let x = 0; x < map.cols; x++) for (let y = 0; y < map.rows; y++) if (E.canBuild(g, x, y)) { poly(c, tile(x, y, 0.4), 'rgba(255,255,255,.62)', 0); poly(c, tile(x, y, 0.33), 'rgba(120,205,200,.6)', 0); }
    if (ui.selected) drawRange(c, ui.selected.x, ui.selected.y, E.stats(ui.selected.type, ui.selected.up).range, TD.towers[ui.selected.type].color);
    const ghost = ui.picked && ui.hover && ui.hover.x >= 0 && ui.hover.y >= 0 && ui.hover.x < map.cols && ui.hover.y < map.rows ? ui.hover : null, ok = ghost && E.canBuild(g, ghost.x, ghost.y);
    if (ghost && ok) drawRange(c, ghost.x, ghost.y, TD.towers[ui.picked].range, TD.towers[ui.picked].color);
    if (ghost && !ok) { const z = WALL - height(ghost.x, ghost.y); c.save(); c.translate(0, z * Z); poly(c, tile(ghost.x, ghost.y, 0.46), 'rgba(214,30,70,.55)', 0); c.restore(); }
    for (const w of g.towers) A.castShadow(c, w.x, w.y, 0.24, WALL, A.HEAD[w.type](0) * 0.85);
    for (const e of g.enemies) { const k = TD.enemies[e.type], r = k.size * SIZE, [u, v] = P(e.x, e.y); oval(c, u + r * (k.air ? 0.1 : 0.45), v + (k.air ? 0.05 : 0.02), r * 1.1, r * 0.42, 'rgba(84,34,96,.3)', k.air ? 0 : -0.12); }

    // everything that stands up, from the back to the front
    const list = [[map.path[0][0] + map.path[0][1] - 0.3, () => { c.save(); c.translate(...P(...map.path[0])); A.gate(c, t); c.restore(); }]];
    const end = map.path[map.path.length - 1], danger = g.lives <= 6;
    list.push([end[0] + end[1] + 0.05, () => {
      c.save(); c.translate(...P(...end)); stamp(c, `keep${danger}`, [-1.2, -3.4, 1.2, 0.9], (k) => A.keep(k, danger));
      const y = -2.66 * Z, w = Math.sin(t * 4) * 0.05; poly(c, [[0, y], [0.22, y + 0.05 + w], [0.46, y + 0.02 - w], [0.46, y + 0.24 - w], [0.22, y + 0.27 + w], [0, y + 0.22]], danger ? '#e2473f' : GOLD[1], 0); c.restore();
    }]);
    map.decor.forEach(([x, y, kind], i) => { if (A.scenery[kind]) list.push([x + y, () => { c.save(); c.translate(...P(x, y, WALL)); stamp(c, `${kind}${i}`, [-0.7, -1.8, 0.8, 0.6], (k) => A.scenery[kind](k, i)); c.restore(); }]); });
    for (const w of g.towers) list.push([w.x + w.y, () => {
      const key = `${w.x},${w.y}`, kick = (kicks.get(key) ?? 9) + dt; kicks.set(key, kick);
      const goal = Math.atan2(w.aim.y - w.y, w.aim.x - w.x), angle = turnTo(aims.get(w) ?? goal, goal, Math.min(1, dt * 16)); aims.set(w, angle);
      drawTower(c, w.type, w.x, w.y, rankOf(E.upgradesOf(w)), angle, kick, t);
    }]);
    for (const e of g.enemies) list.push([e.x + e.y + (TD.enemies[e.type].air ? 1.2 : 0), () => drawEnemy(c, e, t, dt)]);
    list.sort((a, b) => a[0] - b[0]).forEach((item) => item[1]());
    for (const b of g.shots) drawShot(c, b, t);
    const texts = drawEffects(c, dt);
    if (ghost && ok) { c.globalAlpha = 0.8; drawTower(c, ui.picked, ghost.x, ghost.y, 0, 0.6, 9, 0); c.globalAlpha = 1; }

    c.setTransform(q, 0, 0, q, 0, 0);
    birds(c, t);
    c.font = `800 ${Math.max(13, view.hw * 0.46)}px Heebo, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const [text, u, v, alpha] of texts) { const x = view.x + u * view.hw, y = view.y + v * view.hw; c.globalAlpha = alpha; c.lineWidth = 4; c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = GOLD[0]; c.fillText(text, x, y); }
    c.globalAlpha = 1;
  }

  // A still picture for a card or a panel.
  function icon(canvas, kind, type) {
    const size = canvas.clientWidth || 44; canvas.width = canvas.height = size * 2;
    const c = canvas.getContext('2d'); c.scale(2, 2);
    if (kind === 'tower') { const s = size / 2.35; c.translate(size / 2, size * 0.8); c.scale(s, s); A.towers[type](c, 0, TD.towers[type].color); if (type === 'particle') A.barrel(c, 0.2, 0); }
    else { const r = size / 2.95; c.translate(size * (type === 'manta' ? 0.56 : 0.5), size * 0.92); c.scale(r, r); oval(c, 0.1, 0, 0.9, 0.16, 'rgba(84,34,96,.25)'); A.creatures[type].draw(c, 0.9, 0.3); }
  }

  TD.render = { view, resize, pan, zoom, cellAt, towerAt, px, draw, addEffect, clearEffects, icon };
})();
