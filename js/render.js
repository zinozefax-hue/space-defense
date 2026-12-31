// Puts the artwork on the screen and holds the camera. Reads the game, never changes it.
// The world is drawn in cells; the camera says how many pixels one cell is and where the world sits on the screen.
// The fortress, towers and creatures are painted once into pictures and reused, so a crowded wave stays smooth on a tablet.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { art: A } = TD;
  let map = TD.map;
  const { TAU, K, Z, WALL, STAND, P, INK, GOLD, poly, oval, line } = A;
  const LIFT = 0.95; // how high flyers hover
  const FRAMES = 14, TURNS = 16; // pictures per walking cycle, and directions a creature can face
  const SIZE = 1.5; // creature size on screen against its size in the rules

  const view = { hw: 32, x: 0, y: 0, w: 0, h: 0, ratio: 1, fit: 32 };
  let sky = null, fort = null, bakedAt = 0, movedAt = -9, pictures = new Map(), used = 0;
  // The part of the world the fortress picture covers, cliffs included; and the castle at the end of the path.
  let U, heart;
  function measure() {
    U = { x0: -map.rows - 0.3, x1: map.cols + 0.3, y0: -1.6, y1: (map.cols + map.rows) * K + 4.2 };
    heart = P(...map.path[map.path.length - 1], 0);
  }
  measure();
  // Another stage: its own map, and the look of its world.
  function enter(canvas, stage) {
    A.setWorld(TD.stages[stage - 1].world);
    map = TD.map; measure(); layFloor(); NET.key = ''; glide = null; slack = 0; clearEffects();
    resize(canvas);
  }
  let slack = 0, glide = null; // while a tower is open the map may slide a little past its edge, to make room around it
  // Slides the map gently until the tower has `w` pixels free on both sides and `h` above and below. No tower: back to normal.
  function focus(tower, w, h) {
    const x = view.x, y = view.y; slack = tower ? 420 : 0;
    if (tower) { const [px0, py0] = px(tower.x, tower.y), py1 = py0 - view.hw * 0.4, into = (at, half, size) => (half * 2 > size ? size / 2 : Math.max(half, Math.min(size - half, at))); view.x += into(px0, w, view.w) - px0; view.y += into(py1, h, view.h) - py1; }
    clampCamera(); glide = { x: view.x, y: view.y }; view.x = x; view.y = y;
  }
  function follow(dt) { if (!glide) return; const k = Math.min(1, dt * 12); view.x += (glide.x - view.x) * k; view.y += (glide.y - view.y) * k; if (Math.hypot(glide.x - view.x, glide.y - view.y) < 0.4) { view.x = glide.x; view.y = glide.y; glide = null; } }
  function clampCamera() {
    glide = null;
    const keep = (at, size, lo, hi) => { const a = size - hi * view.hw, b = -lo * view.hw; const mid = (a + b) / 2, [low, high] = a > b ? [mid, mid] : [a, b]; return Math.max(low - slack, Math.min(high + slack, at)); };
    view.x = keep(view.x, view.w, U.x0 - 0.6, U.x1 + 0.6);
    view.y = keep(view.y, view.h, U.y0 - 0.9, (map.cols + map.rows) * K + 1);
  }
  function resize(canvas) {
    const b = canvas.parentElement.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return;
    view.w = b.width; view.h = b.height; view.ratio = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(2.8e6 / (b.width * b.height)))); // sharp, but not more than a tablet can carry
    canvas.width = Math.round(view.w * view.ratio); canvas.height = Math.round(view.h * view.ratio);
    view.fit = Math.min(view.w / (map.cols + map.rows + 0.6), view.h / ((map.cols + map.rows) * K + 2.1));
    // Start close, with the castle in the middle and the map as wide as the screen.
    const cover = Math.max(view.w / (map.cols + map.rows), view.h / ((map.cols + map.rows) * K));
    view.hw = Math.max(view.fit, 24, Math.min(view.fit * 1.75, cover));
    view.x = view.w / 2 - heart[0] * view.hw; view.y = view.h / 2 - (heart[1] - 0.4) * view.hw;
    clampCamera();
    paintSky(canvas);
    bake();
  }
  function paintSky(canvas) { release(sky); sky = blank(canvas.width, canvas.height); A.sky(sky); }
  function bake() {
    forgetPictures(); release(fort); bakedAt = view.hw;
    const s = Math.min(view.hw * view.ratio, Math.sqrt(7e6 / ((U.x1 - U.x0) * (U.y1 - U.y0))));
    fort = blank(Math.ceil((U.x1 - U.x0) * s), Math.ceil((U.y1 - U.y0) * s));
    const c = fort.getContext('2d'); c.scale(s, s); c.translate(-U.x0, -U.y0); A.fortress(c, map, TD.engine.pathCells);
  }
  function pan(dx, dy) { view.x += dx; view.y += dy; clampCamera(); }
  function zoom(times, sx, sy) {
    const hw = Math.max(view.fit, Math.min(Math.max(70, view.fit * 1.5), view.hw * times)), k = hw / view.hw;
    view.x = sx - (sx - view.x) * k; view.y = sy - (sy - view.y) * k; view.hw = hw; movedAt = performance.now(); clampCamera();
  }

  const height = (x, y) => (TD.engine.pathCells.has(`${Math.round(x)},${Math.round(y)}`) ? 0 : WALL);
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
    return g.towers.filter((t) => { const [x, y] = P(t.x, t.y, STAND); return Math.abs(a - x) < 0.48 && b < y + 0.3 && b > y - A.HEAD[t.type](grown(t)) * Z; }).sort((p, q) => q.x + q.y - p.x - p.y)[0];
  }

  // The point of the path nearest to a point on the screen
  function pathAt(sx, sy) {
    const a = (sx - view.x) / view.hw, sum = (sy - view.y) / view.hw / K, x = (sum + a) / 2, y = (sum - a) / 2, E = TD.engine;
    let best = null;
    for (let d = 0; d <= E.pathLength; d += 0.1) { const p = E.pointAt(d), far = Math.hypot(p.x - x, p.y - y); if (!best || far < best.far) best = { dist: d, x: p.x, y: p.y, far }; }
    return best;
  }
  function heroAt(g, sx, sy) { const [u, v] = P(g.hero.x, g.hero.y), a = (sx - view.x) / view.hw - u, b = (sy - view.y) / view.hw - v, most = Math.max(0.42, 22 / view.hw); return Math.abs(a) < most && b < 0.3 && b > -1.5; }

  // ---- ready-made pictures; box = [left, top, right, bottom] in cells
  // A tablet's graphics chip gives up when it has to hold thousands of small pictures, and then every picture on the
  // page is wiped at once. So the small ones share a few big sheets, and only the big ones (the nets) have their own.
  // When all the sheets are full, the one unused for longest is wiped and filled again.
  const SHEET = 1024, SHEETS = 16, ROOM = 8e6, GAP = 2, made = { count: 0, sheets: 0, wipes: 0, repairs: 0 };
  let sheets = [], open = null, clock = 0, lost = false, repairedAt = -9e9;
  function blank(w, h) { const p = document.createElement('canvas'); p.width = w; p.height = h; p.addEventListener('contextlost', () => { if (p.width) lost = true; }); return p; }
  function release(p) { if (p) p.width = p.height = 0; } // gives the memory back at once
  function forgetPictures() { for (const p of pictures.values()) if (!p.sheet) release(p.img); for (const q of sheets) release(q.img); pictures = new Map(); sheets = []; open = null; used = 0; }
  function drop(key) { const p = pictures.get(key); if (!p) return; pictures.delete(key); if (!p.sheet) { used -= p.w * p.h; release(p.img); } }
  function place(w, h) { // a free spot on the open sheet, in a row of about the same height
    const spot = () => {
      let row = open.rows.find((r) => r.h >= h && r.h <= h * 1.35 && r.x + w <= SHEET);
      if (!row) { if (open.y + h > SHEET) return null; row = { x: 0, y: open.y, h: Math.min(Math.ceil(h * 1.1), SHEET - open.y) }; open.y += row.h; open.rows.push(row); }
      const at = { x: row.x, y: row.y }; row.x += w; return at;
    };
    let at = open && spot();
    if (!at) {
      if (sheets.length < SHEETS) { const img = blank(SHEET, SHEET); open = { img, c: img.getContext('2d') }; sheets.push(open); made.sheets++; }
      else { open = sheets.reduce((p, q) => (q.last < p.last ? q : p)); for (const k of open.keys) pictures.delete(k); open.c.setTransform(1, 0, 0, 1, 0, 0); open.c.clearRect(0, 0, SHEET, SHEET); made.wipes++; }
      open.rows = []; open.keys = []; open.y = 0; open.last = clock; at = spot();
    }
    return at;
  }
  function picture(key, box, paint) {
    let p = pictures.get(key);
    if (!p) {
      const s = bakedAt * view.ratio, w = Math.ceil((box[2] - box[0]) * s) + 1, h = Math.ceil((box[3] - box[1]) * s) + 1, own = Math.max(w, h) > SHEET / 2;
      p = { w, h, x: 0, y: 0, span: [w / s, h / s], sheet: null }; made.count++;
      if (own) { p.img = blank(w, h); used += w * h; } else { Object.assign(p, place(w + GAP, h + GAP)); p.sheet = open; p.img = open.img; open.keys.push(key); }
      const c = own ? p.img.getContext('2d') : open.c;
      c.save(); c.setTransform(1, 0, 0, 1, p.x, p.y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.scale(s, s); c.translate(-box[0], -box[1]); paint(c); c.restore();
      pictures.set(key, p);
      if (own) for (const [k, q] of pictures) { if (used <= ROOM) break; if (!q.sheet && q !== p) drop(k); }
    } else if (!p.sheet) { pictures.delete(key); pictures.set(key, p); } // most recently used goes last
    if (p.sheet) p.sheet.last = ++clock;
    return p;
  }
  // Were the pictures wiped? The browser says so, and one point of the sky tells too: it is never see-through.
  const probe = blank(1, 1).getContext('2d', { willReadFrequently: true });
  function wiped() { if (!sky) return false; if (lost) return true; probe.clearRect(0, 0, 1, 1); probe.drawImage(sky, 0, 0, 1, 1, 0, 0, 1, 1); return probe.getImageData(0, 0, 1, 1).data[3] === 0; }
  // Paints everything again; the camera stays where it is. After each fall the pictures are a little lighter, so it does not happen again.
  function repair(canvas) {
    const now = performance.now(); lost = false; made.repairs++;
    if (now - repairedAt > 6000) view.ratio = Math.max(1, view.ratio * 0.85); // sooner than that it is still the same fall
    repairedAt = now;
    canvas.width = Math.round(view.w * view.ratio); canvas.height = Math.round(view.h * view.ratio); paintSky(canvas); bake();
  }

  // How far each model really reaches [left, top, right, bottom]: no picture memory is wasted on empty margins.
  const REACH = {
    hero: [1.7, 2.9, 1.7, 0.55], grunt: [1.3, 2.7, 1.3, 0.6], scout: [1.4, 2.5, 1.4, 0.35], tank: [2.05, 2.5, 2.05, 0.7], crusher: [1.75, 3.25, 1.75, 0.75],
    blob: [1.4, 2.6, 1.4, 0.7], mini: [1, 1.95, 1, 0.6], drone: [1.9, 2.2, 1.9, 0.35], manta: [1.45, 2.35, 1.45, 0.8], mothership: [1.95, 2.6, 1.95, 0.9],
  };
  const boxOf = (type, r) => { const [a, b, d, e] = REACH[type] ?? [2.7, 3.1, 2.7, 1.4]; return [-a * r, -b * r, d * r, e * r]; };
  const stamp = (c, key, box, paint) => { const p = picture(key, box, paint); c.drawImage(p.img, p.x, p.y, p.w, p.h, box[0], box[1], p.span[0], p.span[1]); };
  const ring = (c, x, y, r, col, w) => { c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, r * K), 0, 0, TAU); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

  const rankOf = (upgrades) => (upgrades >= 25 ? 3 : upgrades >= 13 ? 2 : upgrades >= 5 ? 1 : 0);
  // How grown a tower looks: missiles count every upgrade, the others go up in four steps.
  const grown = (w) => { const n = TD.engine.upgradesOf(w); return w.type === 'missile' ? n : rankOf(n); };
  const volley = (n) => 1 + Math.floor(n / 6); // rockets in the air for one shot
  const seen = new WeakMap(), wheels = new WeakMap();
  const headings = new WeakMap(), kicks = new Map();
  const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  const TOWER = [-0.85, -2.6, 0.95, 0.7], TALL = [-0.85, -3.2, 0.95, 0.7];

  // The missiles leave the silo one by one. When all are gone the next ones rise in it, just in time.
  function silo(w, kick) {
    if (!w) return '1-0-0';
    const { rate, more } = TD.engine.stats('guided', w.up), n = 1 + more;
    if (w.left > 0) return `${n}-${Math.min(n, n - w.left)}-0`;
    if (kick > 60 || w.wait <= 0) return `${n}-0-0`;
    const begin = Math.max(0.35, Math.min(0.6 * more * rate, 0.5) + 0.05), k = (1 - w.wait * rate - begin) / (0.95 - begin);
    return `${n}-0-${Math.round(10 * (1 - Math.max(0, Math.min(1, k))))}`;
  }
  function drawTower(c, type, x, y, rank, kick, t, w) {
    const [u, v] = P(x, y, STAND), color = TD.towers[type].color;
    c.save(); c.translate(u, v);
    const out = type === 'barrel' ? 2 + rank - (kick < 0.8 ? 1 : 0) : type === 'guided' ? silo(w, kick) : type === 'missile' && kick < 0.3 ? volley(rank) : 0, paint = () => stamp(c, `${type}${rank}/${out}`, type === 'missile' || type === 'guided' ? TALL : TOWER, (k) => A.towers[type](k, rank, color, out)); // the missiles just fired are missing for a moment
    paint();
    if (type === 'barrel') {
      const busy = w && w.wait !== seen.get(w); if (w) seen.set(w, w.wait); // the wheel turns and the chimney smokes only while it works
      if (busy) wheels.set(w, (wheels.get(w) || 0) + 0.045); A.gear(c, (w && wheels.get(w)) || 0);
      if (busy) for (let i = 0; i < 3; i++) { const k = (t * 0.55 + i / 3) % 1, [a, b] = P(-0.2, -0.2, 1.2 + rank * 0.05); c.globalAlpha = 0.75 * (1 - k); oval(c, a + k * 0.16, b - k * 0.55, 0.06 + k * 0.1, 0.06 + k * 0.1, '#fff4f0'); c.globalAlpha = 1; }
    }
    const top = -A.HEAD[type](rank) * Z;
    if ((type === 'tesla' || type === 'particle') && kick > 0.25) { if (Math.sin(t * 9 + x * 3 + y) > 0.2) { const a = Math.floor(t * 11 + x) * 2.4; bolt(c, 0, top, Math.cos(a) * 0.42, top + Math.sin(a) * 0.3, 0.025, 0.9, type === 'particle' ? GREEN : VIOLET); } }
    else if (type !== 'barrel' && type !== 'guided' && kick < 0.12) { const r = 0.34 * (1 - kick / 0.12); poly(c, [[-r, top], [-r * 0.25, top - r * 0.25], [0, top - r], [r * 0.25, top - r * 0.25], [r, top], [r * 0.25, top + r * 0.25], [0, top + r], [-r * 0.25, top + r * 0.25]], '#fffaf0', 0); }
    c.restore();
  }

  // ---- the hero, his border and his lightning
  const BLUE = [[0.3, '#1f8fff', 0.3], [0.14, '#1673f0', 0.9], [0.085, '#8fe9ff', 1], [0.04, '#ffffff', 1]];
  const knight = { yaw: null, kick: 9, aim: 0 };
  const heroRank = (h) => { const n = TD.engine.upgradesOf(h); return n >= 30 ? 3 : n >= 15 ? 2 : n >= 5 ? 1 : 0; };
  // Where on the screen a point of his model is
  function onHero(h, [x, y, z]) { const r = TD.hero.size * SIZE, co = Math.cos(knight.yaw || 0), si = Math.sin(knight.yaw || 0), S = A.robotParts.S, a = x * co - y * si, b = x * si + y * co, [u, v] = P(h.x, h.y); return [u + (a - b) * S * r, v + 0.12 + ((a + b) * K - z * A.robotParts.UP) * S * r]; }
  function drawHero(c, h, t, dt) {
    knight.kick += dt; knight.aim -= dt;
    const walks = h.dist !== h.goal, aim = knight.aim > 0, rank = heroRank(h), goal = aim ? knight.to : Math.atan2(h.dy, h.dx);
    knight.yaw = turnTo(knight.yaw ?? goal, goal, Math.min(1, dt * 12));
    const side = ((Math.round((knight.yaw / TAU) * TURNS) % TURNS) + TURNS) % TURNS, frame = Math.floor(((t * (walks ? 1.7 : 0.7)) % 1) * FRAMES), r = TD.hero.size * SIZE, art = A.hero(rank, aim, !walks), [u, v] = P(h.x, h.y);
    const glow = 0.5 + Math.sin(t * 4) * 0.12; oval(c, u, v + 0.1, 0.62, 0.62 * K, `rgba(80,200,255,${0.32 * glow})`); ring(c, u, v + 0.1, 0.55, `rgba(140,235,255,${glow})`, 0.05);
    c.save(); c.translate(u, v + 0.12); stamp(c, `hero${rank}${+aim}${+walks}/${side}/${frame}`, boxOf('hero', r), (k) => { k.scale(r, r); art.draw(k, (frame / FRAMES) * TAU, (side / TURNS) * TAU); }); c.restore();
    if (Math.sin(t * 7) > 0.35) { const a = Math.floor(t * 9) * 2.4, m = v - 0.6; sparkle(c, u + Math.cos(a) * 0.2, m, u + Math.cos(a) * 0.55, m + Math.sin(a) * 0.5, Math.floor(t * 20), 0.8, 0.3); } // little sparks run over his armor
  }
  // Thin streams from a to b that wriggle like snakes: they fan out on the way and end all over the enemy.
  function snakes(c, ax, ay, bx, by, count, reach, t, alpha, seed) {
    const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d, n = Math.max(8, Math.round(d / 0.06)), wide = Math.min(0.55, 0.2 + d * 0.16);
    c.beginPath();
    for (let i = 0; i < count; i++) {
      const place = count > 1 ? (i / (count - 1)) * 2 - 1 : 0, own = seed + i * 2.399, bends = 0.9 + (i % 3) * 0.22 + d * 0.2, swing = (0.1 + (i % 4) * 0.03) * Math.min(1, d), speed = 10 + (i % 3) * 3, ex = Math.cos(own * 1.7) * 0.17, ey = Math.sin(own * 2.3) * 0.26;
      for (let j = 0; j <= n && j / n <= reach + 1e-6; j++) {
        const k = j / n, body = Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 0.8 || 0, off = place * wide * body + Math.sin(k * bends * TAU - t * speed + own) * swing * Math.min(1, k * 5) * (1 - k * 0.45);
        const x = ax + (bx + ex - ax) * k + nx * off, y = ay + (by + ey - ay) * k + ny * off;
        if (j) c.lineTo(x, y); else c.moveTo(x, y);
      }
    }
    c.lineCap = c.lineJoin = 'round';
    for (const [w, col, a] of [[0.11, '#1f8fff', 0.28], [0.05, '#1c86f5', 0.95], [0.02, '#e6fbff', 1]]) { c.globalAlpha = alpha * a; c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
    c.globalAlpha = 1;
  }
  const sparkle = (c, ax, ay, bx, by, seed, alpha, size) => strike(c, ax, ay, bx, by, 1, seed, alpha, size, BLUE);
  // His border: two posts at the sides of the path, and a live wire between them. Enemies pass, he does not.
  function drawGate(c, t) {
    const p = TD.engine.pointAt(TD.engine.gate), nx = -p.dy * 0.44, ny = p.dx * 0.44, post = (k) => {
      const [u, v] = P(p.x + nx * k, p.y + ny * k), top = v - 0.62; oval(c, u + 0.08, v + 0.03, 0.15, 0.07, 'rgba(84,34,96,.3)');
      poly(c, [[u - 0.09, v], [u - 0.055, top], [u, top], [u, v + 0.05]], '#4b64c8', 0); poly(c, [[u, v + 0.05], [u, top], [u + 0.055, top], [u + 0.09, v]], '#25327e', 0); for (const q of [0.25, 0.5]) line(c, [[u - 0.09, v - q], [u + 0.09, v - q]], 0.05, '#ffc93c');
      oval(c, u, top - 0.05, 0.11, 0.11, '#2bb8f0'); oval(c, u - 0.02, top - 0.07, 0.06, 0.06, '#eaffff'); return [u, top - 0.05];
    };
    const [a, b] = [-1, 1].map(post), beat = Math.floor(t * 9);
    line(c, [P(p.x - nx, p.y - ny), P(p.x + nx, p.y + ny)], 0.05, 'rgba(89,230,255,.55)'); sparkle(c, ...a, ...b, beat, 0.85, 0.42); sparkle(c, a[0], a[1] + 0.3, b[0], b[1] + 0.3, beat + 7, 0.55, 0.3);
  }
  // Where he can go, lit up while he is chosen or on his way
  function drawZone(c, h, t, strong) {
    const E = TD.engine; c.globalAlpha = strong ? 1 : 0.6;
    if (strong) for (let d = E.gate + 0.3; d < E.pathLength - 0.6; d += 0.5) { const q = E.pointAt(d), [u, v] = P(q.x, q.y), s = 0.09 + 0.03 * Math.sin(t * 5 - d); oval(c, u, v, s, s * K, 'rgba(120,225,255,.9)'); }
    if (h.goal !== h.dist) { const q = E.pointAt(h.goal), [u, v] = P(q.x, q.y), s = 0.34 + 0.05 * Math.sin(t * 9); oval(c, u, v, s, s * K, 'rgba(80,200,255,.35)'); ring(c, u, v, s, '#dffaff', 0.06); ring(c, u, v, s * 0.5, '#59e6ff', 0.05); }
    c.globalAlpha = 1;
  }

  function drawEnemy(c, e, t, dt) {
    const kind = TD.enemies[e.type], art = A.creatures[e.type], r = kind.size * SIZE, [u, v0] = P(e.x, e.y);
    const goal = Math.atan2(e.dy, e.dx), heading = turnTo(headings.get(e) ?? goal, goal, Math.min(1, dt * 9)); headings.set(e, heading); // turns smoothly at corners
    const side = ((Math.round((heading / TAU) * TURNS) % TURNS) + TURNS) % TURNS, phase = t * (kind.air ? 1.2 : 0.75 + kind.speed * 0.6) + e.id * 0.37, frame = Math.floor((phase % 1) * FRAMES);
    const v = v0 - (kind.air ? LIFT + Math.sin(t * 2.6 + e.id) * 0.06 : 0) + (kind.air ? 0 : 0.12);
    c.save(); c.translate(u, v);
    const box = boxOf(e.type, r), paint = () => stamp(c, `${e.type}/${side}/${frame}`, box, (k) => { k.scale(r, r); art.draw(k, (frame / FRAMES) * TAU, (side / TURNS) * TAU); });
    paint(); if (e.hurt > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.45; paint(); }
    c.restore();
    if (e.weak > 0) for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.57, x = u + Math.cos(a) * r * 1.05, y = v - r * 0.8 + Math.sin(a) * r * 0.45; poly(c, [[x, y - 0.08], [x + 0.06, y], [x, y + 0.08], [x - 0.06, y]], '#1f9c68', 0); }
    if (e.burn > 0 && e.burnLeft > 0) for (let i = 0; i < 4; i++) { const k = (t * 2 + i / 4) % 1, q = r * 0.34 * (1 - k), x = u + Math.sin(i * 2.4 + t * 4) * r * 0.6, y = v - r * 0.5 - k * r * 1.5; poly(c, [[x, y - q * 1.7], [x + q, y], [x, y + q * 0.8], [x - q, y]], i % 2 ? '#ffc845' : '#f2643d', 0); }
    if (e.slowLeft > 0 && e.slow > 0) { const n = Math.floor(t * 12) + e.id; sparkle(c, u - r * 0.8, v - r * 0.5, u + r * 0.8, v - r * 1.2, n, 0.85, 0.4); sparkle(c, u + r * 0.6, v - r * 0.2, u - r * 0.5, v - r * 1.5, n + 5, 0.7, 0.3); } // shocked
    chip(e, kind, r, heading);
    if (e.hp < e.maxHp) {
      const k = Math.max(0, e.hp / e.maxHp), w = Math.max(0.6, r * 1.25), h = Math.max(0.085, 3  / view.hw), y = v - art.top * r - 0.22;
      c.fillStyle = INK; c.fillRect(u - w / 2 - 0.03, y - 0.03, w + 0.06, h + 0.06); c.fillStyle = k > 0.5 ? '#ff5f86' : k > 0.25 ? '#ffb545' : '#fff1e6'; c.fillRect(u - w / 2, y, w * k, h);
    }
  }

  const VIOLET = '#7a4fc9', GREEN = '#1fb27a';
  // The electric net: woven wires lying on the floor of the path, in the shape of the path, wherever a particle tower reaches.
  // All the nets together are one picture; a tower that fires lights up its own part of it.
  const NET = { key: '', ages: new WeakMap() }, MESH = 0.25;
  let floor, FLOOR;
  function layFloor() {
    floor = [-map.rows, -1.2, map.cols, (map.cols + map.rows) * K + 0.2];
    FLOOR = Array.from({ length: Math.floor(TD.engine.pathLength / MESH) + 1 }, (_, i) => TD.engine.pointAt(i * MESH));
  }
  layFloor();
  const spots = new WeakMap(); // the places on the path under one tower's net, nearest first
  function under(w) {
    const range = TD.engine.stats(w.type, w.up).range, old = spots.get(w); if (old && old.range === range) return old;
    const far = (p) => (p.x - w.x) ** 2 + (p.y - w.y) ** 2, list = FLOOR.filter((p) => far(p) <= range * range).sort((a, b) => far(a) - far(b)), now = { range, list }; spots.set(w, now); return now;
  }
  function weave(c, towers, lying = true) {
    const knots = new Map(), id = (i, j) => `${i},${j}`, sag = (i, j, k) => (((Math.sin(i * 12.9 + j * 78.2 + k * 37.7) * 43758.5) % 1) * 0.045);
    for (const w of towers) for (const p of under(w).list) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const i = Math.round(p.x / MESH) + a, j = Math.round(p.y / MESH) + b, r = under(w).range + 0.25;
      if ((i * MESH - w.x) ** 2 + (j * MESH - w.y) ** 2 <= r * r) knots.set(id(i, j), [i, j]);
    }
    const at = (i, j) => P(i * MESH + sag(i, j, 0), j * MESH + sag(i, j, 1), 0.02);
    c.beginPath(); for (const [i, j] of knots.values()) for (const [a, b] of [[1, 0], [0, 1]]) if (knots.has(id(i + a, j + b))) { c.moveTo(...at(i, j)); c.lineTo(...at(i + a, j + b)); }
    c.lineCap = 'round'; for (const [w, col] of [[0.13, 'rgba(31,178,122,.28)'], [0.065, '#17966a'], [0.028, '#d8ffec']]) { c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
    for (const [i, j] of knots.values()) if ((i + j) % 2 === 0) oval(c, ...at(i, j), 0.038, 0.03, '#effff6');
    if (!lying) return;
    // the walls in front hide what lies behind them
    c.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < map.cols; x++) for (let y = 0; y < map.rows; y++) if (height(x, y) && !map.holes.some(([a, b]) => a === x && b === y)) {
      const l = x - 0.5, r = x + 0.5, t = y - 0.5, b = y + 0.5; poly(c, [P(l, t, WALL), P(r, t, WALL), P(r, t), P(r, b), P(l, b), P(l, b, WALL)], '#000', 0);
    }
  }
  function drawNets(c, g, dt) {
    const towers = g.towers.filter((w) => w.type === 'particle'); if (!towers.length) return;
    const key = 'nets' + towers.map((w) => `${w.x},${w.y},${w.up.range}`).sort().join('|');
    if (NET.key !== key) { drop(NET.key); NET.key = key; }
    const lay = () => stamp(c, key, floor, (k) => weave(k, towers)), round = (w, r) => { const [u, v] = P(w.x, w.y); c.moveTo(u + r * Math.SQRT2, v); c.ellipse(u, v, r * Math.SQRT2, r * Math.SQRT2 * K, 0, 0, TAU); };
    let opening = false; const size = new Map();
    for (const w of towers) { const age = (NET.ages.get(w) ?? 0) + dt; NET.ages.set(w, age); const down = age >= DROP; if (!down) opening = true; size.set(w, down ? under(w).range + 0.6 : 0); }
    c.save(); if (opening) { c.beginPath(); for (const w of towers) round(w, size.get(w)); c.clip(); } lay(); c.restore(); // a net that is still in the air does not lie here yet
    for (const w of towers) {
      const kick = (kicks.get(`${w.x},${w.y}`) ?? 9) - PULSE, { list } = under(w); if (!list.length || kick < 0 || NET.ages.get(w) < DROP) continue;
      if (kick < 0.4) { c.save(); c.beginPath(); round(w, size.get(w)); c.clip(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - kick / 0.4; lay(); c.restore(); }
      for (let i = 0; i < (kick < 0.4 ? 3 : 1); i++) if (kick < 0.4 || Math.random() < 0.25) { // sparks run along the wires
        const p = list[Math.floor(Math.random() * list.length)], [u, v] = P(p.x - 0.15, p.y - 0.15); bolt(c, u, v, u + (Math.random() - 0.5) * 0.9, v + (Math.random() - 0.5) * 0.45, 0.02, 0.9, GREEN);
      }
    }
  }
  // Nets in the air. A new one shoots up from its tower as a ball of light, opens, and falls on the path.
  // With every strike a thin sheet of light drops on the net in the same way.
  const DROP = TD.towers.particle.unfold, PULSE = 0.17;
  function drawFalling(c, g) {
    for (const w of g.towers) {
      if (w.type !== 'particle') continue;
      const age = NET.ages.get(w) ?? 0, kick = kicks.get(`${w.x},${w.y}`) ?? 9, { range } = under(w), [u, v] = P(w.x, w.y), a = (range + 0.5) * Math.SQRT2 + 0.2, box = [u - a, v - a * K - 0.1, u + a, v + a * K + 0.1];
      const sheet = (high, wide, alpha, sway = 0) => { c.save(); c.globalAlpha = alpha; c.translate(u, v - high); c.rotate(sway); c.scale(wide, wide); c.translate(-u, -v); stamp(c, `air${w.x},${w.y},${range}`, box, (k) => weave(k, [w], false)); c.restore(); };
      if (age < DROP) {
        const up = Math.min(1, age / 0.28), top = A.HEAD.particle(0) * Z + STAND * Z, peak = 3.1;
        if (up < 1) { const h = top + (peak - top) * (1 - (1 - up) ** 2); line(c, [[u, v - top], [u, v - h]], 0.07, 'rgba(79,224,160,.7)'); oval(c, u, v - h, 0.26, 0.26, 'rgba(79,224,160,.5)'); oval(c, u, v - h, 0.15, 0.15, '#effff6'); continue; }
        const k = Math.min(1, (age - 0.28) / (DROP - 0.28)), high = peak * (1 - k * k), wide = 0.12 + 0.88 * (1 - (1 - Math.min(1, k * 1.35)) ** 3);
        oval(c, u, v, a * wide * 0.8, a * wide * 0.8 * K, `rgba(60,20,80,${0.03 + 0.05 * k})`);
        sheet(high + 0.1, wide, 0.4, Math.sin(k * 9) * 0.05 * (1 - k)); sheet(high, wide, 1, Math.sin(k * 9) * 0.05 * (1 - k));
        for (let i = 0; i < 3; i++) { const t = Math.random() * TAU, r = a * wide * 0.8; bolt(c, u, v - high, u + Math.cos(t) * r, v - high + Math.sin(t) * r * K, 0.02, 0.9, GREEN); }
      } else {
        if (age < DROP + 0.4) { const k = (age - DROP) / 0.4; ring(c, u, v, a * (0.75 + k * 0.35), `rgba(216,255,236,${1 - k})`, 0.12 * (1 - k)); }
        if (kick < PULSE) { const k = kick / PULSE; c.save(); c.globalCompositeOperation = 'lighter'; sheet(1.3 * (1 - k * k), 0.86 + 0.14 * k, 0.35 + 0.4 * k); c.restore(); }
      }
    }
  }
  // The live wire from the ball on the tower down to its net
  function feed(c, w, kick) { const p = under(w).list[0]; if (p && kick < 0.3) bolt(c, ...P(w.x, w.y, STAND + A.HEAD.particle(grown(w))), ...P(p.x, p.y), 0.035, 1 - kick / 0.3, GREEN); }

  function bolt(c, ax, ay, bx, by, width, alpha, col = VIOLET) {
    const d = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(3, Math.round(d / 0.28)), pts = [[ax, ay]];
    for (let i = 1; i < n; i++) { const k = i / n, off = (Math.random() - 0.5) * Math.min(0.42, d * 0.4); pts.push([ax + (bx - ax) * k - ((by - ay) / d) * off, ay + (by - ay) * k + ((bx - ax) / d) * off]); }
    pts.push([bx, by]); c.globalAlpha = alpha; line(c, pts, width * 4, col); line(c, pts, width * 1.7, '#fdf6ff'); c.globalAlpha = 1;
  }

  // One bright bolt of the tesla tower from a to b, drawn as far as `reach` (0..1). It keeps its shape for a moment, so the eye can follow it.
  const HOP = 0.075, PURPLE = [[0.34, '#7a3ff0', 0.3], [0.17, '#5a22d0', 0.9], [0.105, '#c9a8ff', 1], [0.05, '#ffffff', 1]];
  function strike(c, ax, ay, bx, by, reach, seed, alpha, size, paints = PURPLE) {
    const d = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(3, Math.round(d / 0.26)), rnd = (i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; }, pts = [[ax, ay]];
    for (let i = 1; i <= n && i / n <= reach + 1e-6; i++) { const k = i / n, off = i === n ? 0 : rnd(i) * Math.min(0.5, d * 0.45); pts.push([ax + (bx - ax) * k - ((by - ay) / d) * off, ay + (by - ay) * k + ((bx - ax) / d) * off]); }
    if (pts.length < 2) pts.push([ax + (bx - ax) * reach, ay + (by - ay) * reach]);
    for (const [w, col, a] of paints) { c.globalAlpha = alpha * a; line(c, pts, w * size, col); }
    c.globalAlpha = 1;
  }

  // ---- short-lived things, all in flat shapes
  let effects = [], bits = [], stains = [];
  const LIFE = { laser: 0.11, zap: 0.26, tesla: 0.24, boom: 0.42, kill: 0.85, build: 0.45, upgrade: 0.55, sell: 0.4, leak: 0.7 };
  function clearEffects() { effects = []; bits = []; stains = []; wreck = []; trails = []; smoke = []; knight.yaw = null; knight.aim = 0; }

  // ---- robots falling apart: their own parts fly off, tumble, bounce on the stone and are gone after a moment
  const PARTS = A.robotParts, health = new WeakMap(), MOST = 120;
  let wreck = [];
  function throwPiece(p, type, e, kind, r, yaw, force) {
    const s = r * PARTS.S, co = Math.cos(yaw), si = Math.sin(yaw), ox = p.at[0] * co - p.at[1] * si, oy = p.at[0] * si + p.at[1] * co, a = Math.atan2(oy, ox) + (Math.random() - 0.5) * 1.6, v = (0.5 + Math.random() * 0.9) * force * (kind.boss ? 1.5 : 1);
    wreck.push({ p, type, r, yaw, x: e.x + ox * s, y: e.y + oy * s, z: (kind.air ? LIFT / Z : 0) + (p.at[2] * PARTS.UP * s) / Z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (1.3 + Math.random() * 1.6) * force * (kind.boss ? 1.3 : 1), turn: 0, spin: (5 + Math.random() * 7) * (Math.random() < 0.5 ? -1 : 1), rest: 0, stay: 0.7 + Math.random() * 0.8, still: false });
    if (wreck.length > MOST) wreck.shift();
  }
  // A robot that is hurt but standing drops a part every time it loses another chunk of its strength.
  function chip(e, kind, r, yaw) {
    const step = e.maxHp / (kind.boss ? 16 : 3), parts = (hp) => Math.ceil(hp / step - 1e-6), now = parts(e.hp), before = health.get(e) ?? parts(e.maxHp); health.set(e, now);
    if (now < before && e.hp > 0) { const small = A.creatures[e.type].pieces.slice(-5); throwPiece(small[Math.floor(Math.random() * small.length)], e.type, e, kind, r, yaw, 0.9); }
  }
  const FALLS = -9; // off the front edge there is only mist
  function floorAt(x, y) { const a = Math.round(x), b = Math.round(y); return a < 0 || b < 0 ? 9 : a >= map.cols || b >= map.rows ? FALLS : height(a, b); }
  function movePieces(dt) {
    for (const w of wreck) {
      if (w.still) { w.rest += dt; continue; }
      const nx = w.x + w.vx * dt, ny = w.y + w.vy * dt, low = w.p.size * w.r * PARTS.S * 0.45;
      if (floorAt(nx, ny) > w.z + 0.04) { w.vx *= -0.4; w.vy *= -0.4; } else { w.x = nx; w.y = ny; } // knocks against a wall
      w.vz -= 7 * dt; w.z += w.vz * dt; w.turn += w.spin * dt;
      const floor = floorAt(w.x, w.y) + low;
      if (w.z < floor && floor > FALLS / 2) { w.z = floor; if (w.vz > -0.9) w.still = true; w.vz *= -0.38; w.vx *= 0.55; w.vy *= 0.55; w.spin *= 0.5; }
    }
    wreck = wreck.filter((w) => w.rest < w.stay + 0.35 && w.z > -4);
  }
  // Pieces are pictures too: four ways to face, and STEPS moments of one tumble around the piece's own axis.
  const STEPS = 14;
  function drawPiece(c, w) {
    const { p, r } = w, k = Math.min(1, (w.stay + 0.35 - w.rest) / 0.35), yaw = ((Math.round(w.yaw / (TAU / 4)) % 4) + 4) % 4, step = ((Math.round((w.turn / TAU) * STEPS) % STEPS) + STEPS) % STEPS, half = p.size * r * PARTS.UP + 0.02;
    c.save(); c.translate(...P(w.x, w.y, w.z)); c.scale(k, k);
    stamp(c, `${w.type}-${p.id}/${yaw}/${step}`, [-half, -half, half, half], (q) => { q.scale(r, r); PARTS.paint(q, p.faces, PARTS.tumbling((yaw * TAU) / 4, p.axis, (step / STEPS) * TAU)); });
    c.restore();
  }
  function burst(x, y, n, colors, speed, size) { for (let i = 0; i < n && bits.length < 160; i++) { const a = Math.random() * TAU, v = speed * (0.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 1.1, age: 0, life: 0.35 + Math.random() * 0.45, size: size * (0.5 + Math.random()), color: colors[i % colors.length], spin: Math.random() * 6 }); } }
  const bodyAt = (p) => { const [u, v] = P(p.x, p.y); return [u, v - (p.air ? LIFT + 0.35 : 0.45)]; };
  function addEffect(e) {
    if (e.type === 'hero') { const { x, y } = e.hands[0][0]; knight.kick = 0; knight.aim = 0.8; if (Math.hypot(x - e.x, y - e.y) > 0.1) knight.to = Math.atan2(y - e.y, x - e.x); knight.to ??= 0; effects.push({ ...e, age: 0, life: 0.62 + Math.max(...e.hands.map((h) => h.length)) * 0.07 }); return; }
    if (e.type === 'storm') { knight.aim = 0.8; knight.to ??= knight.yaw ?? 0; effects.push({ ...e, age: 0, life: 0.8 }); return; }
    if (['laser', 'particle', 'missile', 'tesla', 'guided', 'lay'].includes(e.type)) kicks.set(e.from ? `${e.from.x},${e.from.y}` : `${e.x},${e.y}`, 0);
    if (e.type === 'guided') { const [u, v] = P(e.x, e.y, STAND + 0.5); burst(u, v, 14, ['#fff4f0', '#ffd978', '#e9d3e2'], 1.8, 0.2); }
    if (!LIFE[e.type] || effects.length > 160) return;
    const kind = e.enemy && TD.enemies[e.enemy], onWall = ['build', 'upgrade', 'sell'].includes(e.type);
    let [u, v] = onWall ? P(e.x, e.y, STAND) : bodyAt({ ...e, air: e.air || (kind && kind.air) });
    if (e.type === 'upgrade') effects = effects.filter((o) => o.type !== 'upgrade' || o.u !== u || o.v !== v);
    effects.push({ ...e, u, v, age: 0, life: e.kind === 'guided' ? 0.85 : e.type === 'tesla' ? 0.42 + e.path.length * HOP : LIFE[e.type] });
    if (e.kind === 'guided') { burst(u, v, 26, ['#ffc845', '#f2643d', '#fff1e6', '#4f7fe6'], 4.6, 0.17); burst(u, v, 14, ['#6b3a70', '#4a2347'], 3, 0.15); }
    if (e.type === 'boom') { if (e.kind === 'barrel') burst(u, v, 16, ['#dc4a38', '#ffd978', '#4a2347'], 3.4, 0.13); burst(u, v, 9, ['#ffc845', '#f2643d', '#fff1e6'], 2.4, 0.12); if (!e.air) stains.push({ u, v: v + 0.45, r: e.size * 0.75, age: 0, life: 5, color: '#6b3a70' }); }
    if (e.type === 'kill') {
      const r = kind.size * SIZE, scrap = A.creatures[e.enemy], all = scrap.pieces;
      effects.push({ type: 'boom', size: kind.boss ? 2 : kind.size * 1.1, u, v, age: 0, life: kind.boss ? 0.9 : 0.26 });
      burst(u, v, Math.round(4 + kind.size * 10), ['#ffc845', '#fff1e6', scrap.goo], 1.7 + kind.size * 2, 0.06 + kind.size * 0.06);
      for (const p of kind.splitInto ? all.slice(-6) : all) throwPiece(p, e.enemy, e, kind, r, Math.atan2(e.dy || 0, e.dx || 1), 1); // the stack loses only bits: its three robots walk on
    }
    if (e.type === 'build' || e.type === 'upgrade') burst(u, v - 0.3, 10, [GOLD[0], '#fff7f0', GOLD[1]], 1.6, 0.1);
    if (stains.length > 30) stains.shift();
  }
  function drawEffects(c, dt) {
    const texts = [];
    for (const e of effects) {
      const k = e.age / e.life, { u, v } = e;
      if (e.type === 'laser') { const [ax, ay] = P(e.from.x, e.from.y, STAND + A.HEAD.laser(0)); c.globalAlpha = 1 - k * 0.6; line(c, [[ax, ay], [u, v]], 0.15 * (1 - k * 0.5), '#1fb2cc'); line(c, [[ax, ay], [u, v]], 0.06, '#f2feff'); oval(c, u, v, 0.17 * (1 - k), 0.17 * (1 - k), '#f2feff'); }
      else if (e.type === 'tesla') { // the lightning runs from one enemy to the next, one jump after the other
        let [ax, ay] = P(e.from.x, e.from.y, STAND + A.HEAD.tesla(0));
        e.path.forEach((p, i) => {
          const [bx, by] = bodyAt(p), age = e.age - i * HOP, fade = Math.min(1, Math.max(0, (e.life - e.age) / 0.22));
          if (age > 0) {
            strike(c, ax, ay, bx, by, Math.min(1, age / HOP), Math.floor(e.age * 16) + i * 31 + e.from.x * 7, fade, i ? 1 : 1.25);
            const hit = age - HOP;
            if (hit > 0) {
              const r = 0.34 * Math.max(0, 1 - hit / 0.3); c.globalAlpha = fade;
              oval(c, bx, by, 0.2 + r, 0.2 + r, 'rgba(157,112,255,.45)'); oval(c, bx, by, 0.1 + r * 0.6, 0.1 + r * 0.6, '#ffffff');
              if (hit < 0.3) { ring(c, bx, by + 0.12, 0.3 + hit * 1.6, '#e9dcff', 0.09 * (1 - hit / 0.3)); for (let q = 0; q < 4; q++) { const a = q * 1.57 + i + Math.floor(e.age * 16); strike(c, bx, by, bx + Math.cos(a) * 0.5, by + Math.sin(a) * 0.38, 1, q + Math.floor(e.age * 16), 1 - hit / 0.3, 0.45); } }
            }
          }
          ax = bx; ay = by;
        });
      }
      else if (e.type === 'hero') { // eight streams from each hand, and three go on to every further enemy
        e.hands.forEach((path, i) => {
          let [ax, ay] = onHero(e.by, A.heroHand(i ? 1 : -1)); oval(c, ax, ay, 0.24 * (1 - k), 0.24 * (1 - k), 'rgba(160,240,255,.8)');
          path.forEach((p, n) => { const [bx, by] = bodyAt(p), age = e.age - n * 0.07; if (age > 0) { snakes(c, ax, ay, bx, by, n ? 3 : 8, Math.min(1, age / 0.09), e.age + i, Math.min(1, (e.life - e.age) / 0.2), i * 5 + n * 3 + 1); if (age > 0.09) { const r = 0.26 * (1 - k); oval(c, bx, by, r, r, 'rgba(120,225,255,.5)'); oval(c, bx, by, r * 0.45, r * 0.45, '#ffffff'); } } ax = bx; ay = by; });
        });
      }
      else if (e.type === 'storm') { // streams burst out of both his hands to everyone around him
        const [gx, gy] = P(e.x, e.y); ring(c, gx, gy, 0.4 + k * 3, `rgba(140,235,255,${1 - k})`, 0.16 * (1 - k));
        e.struck.forEach((p, i) => { const [bx, by] = bodyAt(p), age = e.age - (i % 6) * 0.04; if (age < 0) return; const a = Math.min(1, (e.life - e.age) / 0.35), [hx, hy] = onHero(e.by, A.heroHand(i % 2 ? 1 : -1)); snakes(c, hx, hy, bx, by, e.struck.length > 10 ? 4 : 7, Math.min(1, age / 0.12), e.age + i, a, i * 7 + 2); if (age > 0.12) oval(c, bx, by, 0.4 * a, 0.3 * a, 'rgba(190,245,255,.75)'); });
      }
      else if (e.type === 'zap') {
        const [gx, gy] = [u, v + (e.air ? LIFT : 0)]; if (e.air) bolt(c, gx, gy, u, v, 0.03, 1 - k, GREEN);
        for (let i = 0; i < 4; i++) { const a = i * 1.57 + Math.random(), r = 0.3 + k * 0.35; bolt(c, u, v, u + Math.cos(a) * r, v + Math.sin(a) * r, 0.026 * (1 - k * 0.5), 1 - k * 0.7, GREEN); }
      } else if (e.kind === 'guided') drawBlast(c, u, v, e.size * Math.SQRT2, k);
      else if (e.type === 'boom') {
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

  // Rockets leave the rack, fan out and come down together on their target. The more upgrades, the more of them.
  // The smoke a missile leaves shows the whole way it came, and fades after it lands.
  let trails = [];
  function drawTrails(c, g, dt) {
    for (const r of trails) { if (!g.shots.includes(r.shot)) r.age += dt; const a = 1 - r.age / 0.6; if (a <= 0) continue; for (const [w, col] of [[0.15, `rgba(255,247,240,${0.42 * a})`], [0.05, `rgba(255,200,69,${0.8 * a})`]]) line(c, r.points, w, col); }
    trails = trails.filter((r) => r.age < 0.6);
  }
  function drawShot(c, b, t, g) {
    if (b.kind === 'guided') return drawGuided(c, b, t);
    if (b.from === undefined) { b.from = [b.x, b.y]; b.far = Math.hypot(b.tx - b.x, b.ty - b.y) || 1; const w = g.towers.find((o) => Math.abs(o.x - b.x) < 0.4 && Math.abs(o.y - b.y) < 0.4); b.grown = w ? grown(w) : 0; }
    // Straight up from the tower first, then over the top and down onto the path.
    const left = Math.hypot(b.tx - b.x, b.ty - b.y), p = Math.max(b.flown || 0, Math.min(1, 1 - left / b.far)), z0 = b.air ? 0.8 : 0.3, z1 = STAND + A.HEAD.missile(b.grown) - 0.2, n = volley(b.grown), wx = b.tx - b.from[0], wy = b.ty - b.from[1], l = Math.hypot(wx, wy) || 1; b.flown = p;
    const curve = (q, a, m, o, e) => { const r = 1 - q; return r * r * r * a + 3 * r * r * q * m + 3 * r * q * q * o + q * q * q * e; };
    for (let i = 0; i < n; i++) {
      const side = i - (n - 1) / 2, high = 1.5 + (i % 2) * 0.25, at = (q) => { const go = curve(q, 0, 0, 0.45, 1), off = side * (0.12 + 0.24 * Math.sin(q * Math.PI)) * (1 - q * 0.8); return P(b.from[0] + wx * go - (wy / l) * off, b.from[1] + wy * go + (wx / l) * off, curve(q, z1, z1 + high, z1 + high * 0.9, z0)); };
      const [u, v] = at(p), q = Math.min(p, 0.96), [u1, v1] = at(q), [u2, v2] = at(q + 0.04);
      b.trails = b.trails || []; if (!b.trails[i]) { b.trails[i] = { shot: b, age: 0, points: [[u, v]] }; if (trails.length < 90) trails.push(b.trails[i]); }
      const way = b.trails[i].points, last = way[way.length - 1]; if (Math.hypot(u - last[0], v - last[1]) > 0.1) way.push([u, v]);
      c.save(); c.translate(u, v); c.rotate(Math.atan2(v2 - v1, u2 - u1)); if (n > 1) c.scale(0.82, 0.82);
      for (let j = 1; j < 5; j++) oval(c, -0.16 - j * 0.14, Math.sin(t * 30 + j + i) * 0.02, 0.1 - j * 0.014, 0.1 - j * 0.014, j < 2 ? '#ffc845' : `rgba(255,247,240,${0.85 - j * 0.15})`);
      poly(c, [[-0.2, -0.13], [-0.08, 0], [-0.2, 0.13]], '#7f1240', 0); c.fillStyle = '#fff1e6'; c.fillRect(-0.17, -0.06, 0.26, 0.12); c.fillStyle = '#d8b7c4'; c.fillRect(-0.17, 0.01, 0.26, 0.05); poly(c, [[0.09, -0.06], [0.26, 0], [0.09, 0.06]], '#e8483f', 0);
      c.restore();
    }
  }

  // ---- the guided missile: its mark on the ground, its high arc, and the wide blast
  function drawAims(c, g, t) {
    for (const b of g.shots) {
      if (b.kind !== 'guided') continue;
      const k = b.age / b.flight, [u, v] = P(b.tx, b.ty), r = b.splash * Math.SQRT2 * (1.25 - 0.25 * Math.min(1, k * 2.5)), a = Math.min(1, k * 4);
      c.globalAlpha = a; oval(c, u, v, r, r * K, `rgba(255,80,70,${0.18 + 0.16 * k})`); ring(c, u, v, r, '#fff8f0', 0.09); ring(c, u, v, r, '#e8483f', 0.045); ring(c, u, v, r * 0.4, '#e8483f', 0.04);
      for (let i = 0; i < 4; i++) { const w = i * 1.571 + t * 1.6, x = Math.cos(w), y = Math.sin(w) * K; line(c, [[u + x * r * 0.72, v + y * r * 0.72], [u + x * r * 1.12, v + y * r * 1.12]], 0.075, '#e8483f'); }
      c.globalAlpha = 1;
    }
  }
  // Its way, on the screen, like a real missile: straight up, slowly and then faster, over in one wide arc, and nose down onto the crowd.
  function plan(b) {
    const [ox, oy] = A.siloSpot(b.of, b.slot), [sx, sy] = P(b.from[0] + ox, b.from[1] + oy, STAND + 0.55), [ex, ey] = P(b.tx, b.ty), left = -view.x / view.hw + 0.5, right = (view.w - view.x) / view.hw - 0.5, dx = ex - sx;
    const s = dx < 0 ? -1 : 1, bow = s * Math.max(0, 3.4 - Math.abs(dx) * 0.7); // a crowd right below or above the tower: it swings out a little, so the arc is seen
    const roof = -view.y / view.hw + 0.4, high = Math.max(3.4, Math.min(5.8, (Math.min(sy, ey) - roof) / 0.75)); // stays in sight when there is room for it
    const at = b.plan = { sx, sy, up: Math.min(sy, ey) - high, x1: sx + dx * 0.04 + bow * 0.08, lean: Math.max(left - ex, Math.min(right - ex, bow * 1.25 - dx * 0.16)), steps: [0] };
    for (let i = 1, p = [sx, sy]; i <= 60; i++) { const q = curveAt(b, i / 60); at.steps.push(at.steps[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; }
  }
  function curveAt(b, k) {
    const { sx, sy, up, x1, lean } = b.plan, [ex, ey] = P(b.tx, b.ty, 0.2), r = 1 - k, mix = (a, m, o, e) => r * r * r * a + 3 * r * r * k * m + 3 * r * k * k * o + k * k * k * e;
    return [mix(sx, x1, ex + lean, ex), mix(sy, up, up, ey)];
  }
  function wayOf(b, q) {
    const { steps } = b.plan, far = q ** 1.5 * steps[60], i = Math.max(1, steps.findIndex((d) => d >= far - 1e-9));
    return curveAt(b, (i - 1 + (far - steps[i - 1]) / (steps[i] - steps[i - 1])) / 60);
  }
  let smoke = []; // clouds that swell and thin out
  const cloud = (u, v, size, life) => { if (smoke.length < 280) smoke.push({ u, v, size, life, age: 0, du: (Math.random() - 0.5) * 0.25, dv: (Math.random() - 0.5) * 0.2 }); };
  function drawSmoke(c, dt) {
    for (const p of smoke) {
      p.age += dt; p.u += p.du * dt; p.v += p.dv * dt; const k = p.age / p.life; if (k >= 1) continue;
      const r = p.size * (0.55 + 1.1 * Math.sqrt(k)); c.globalAlpha = 0.62 * (1 - k); oval(c, p.u + r * 0.12, p.v + r * 0.14, r, r * 0.92, '#b9a9c6'); oval(c, p.u - r * 0.08, p.v - r * 0.1, r * 0.86, r * 0.78, k < 0.12 ? '#ffd9a0' : '#fbf4f8');
    }
    c.globalAlpha = 1; smoke = smoke.filter((p) => p.age < p.life);
  }
  function drawGuided(c, b, t) {
    if (!b.plan) { plan(b); b.trail = [b.plan.sx, b.plan.sy]; for (let i = 0; i < 9; i++) cloud(b.plan.sx + (Math.random() - 0.5) * 0.6, b.plan.sy + 0.05 + Math.random() * 0.2, 0.12 + Math.random() * 0.1, 1 + Math.random() * 0.5); }
    const q = Math.min(1, b.age / b.flight), [u, v] = wayOf(b, q), [u1, v1] = wayOf(b, Math.max(0, q - 0.012)), [u2, v2] = wayOf(b, Math.min(1, q + 0.012)), turn = q < 0.03 ? -Math.PI / 2 : Math.atan2(v2 - v1, u2 - u1);
    const [fx, fy] = b.from, go = q * q, [su, sv] = P(fx + (b.tx - fx) * go, fy + (b.ty - fy) * go); oval(c, su, sv, 0.2, 0.08, 'rgba(84,34,96,.3)');
    // smoke all along the way since the last picture, let out at the tail
    const tail = 0.34, tu = u - Math.cos(turn) * tail, tv = v - Math.sin(turn) * tail, [lu, lv] = b.trail, d = Math.hypot(tu - lu, tv - lv), n = Math.floor(d / 0.085);
    for (let i = 1; i <= Math.min(n, 30); i++) cloud(lu + ((tu - lu) * i) / n, lv + ((tv - lv) * i) / n, 0.07 + Math.random() * 0.03, 1 + Math.random() * 0.3);
    if (n) b.trail = [tu, tv];
    c.save(); c.translate(u, v); c.rotate(turn); c.scale(0.92, 0.92);
    // the engine
    const fire = 0.34 + Math.random() * 0.16; c.save(); c.globalCompositeOperation = 'lighter'; oval(c, -0.42, 0, 0.26, 0.15, 'rgba(255,140,60,.35)'); c.restore();
    for (const [w, l, col] of [[0.075, 1, '#f2643d'], [0.055, 0.72, '#ffb545'], [0.03, 0.42, '#fffbe8']]) { c.beginPath(); c.moveTo(-0.34, -w); c.quadraticCurveTo(-0.34 - fire * l * 0.5, -w * 1.15, -0.34 - fire * l, 0); c.quadraticCurveTo(-0.34 - fire * l * 0.5, w * 1.15, -0.34, w); c.closePath(); c.fillStyle = col; c.fill(); }
    // it rolls around itself: the four fins and the little wings come and go
    const roll = t * 1.6 + b.slot, fin = (x, long, wide, back) => { for (let i = 0; i < 4; i++) { const a = roll + i * 1.571, y = Math.sin(a), near = Math.cos(a); if (back !== near < 0) continue; poly(c, [[x, y * 0.06], [x + long, y * 0.06], [x + long * 0.35, y * wide], [x - long * 0.12, y * wide]], y < 0 ? '#5f8df0' : '#2c4ba6', 0.008); } };
    fin(-0.33, 0.2, 0.2, true); fin(0.1, 0.1, 0.13, true);
    poly(c, [[-0.32, -0.05], [-0.37, -0.068], [-0.37, 0.068], [-0.32, 0.05]], '#3b2a4d', 0);
    const skin = (x0, x1, cols) => cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(x0, -0.075 + i * 0.0375, x1 - x0, 0.0385); });
    skin(-0.33, 0.24, ['#f3eaf2', '#ffffff', '#e2d3e0', '#b39db8']); skin(-0.2, -0.15, ['#5f8df0', '#7ba3f7', '#4070dc', '#2c4ba6']); skin(0.02, 0.045, ['#ffd978', '#ffe9a8', '#efb23c', '#bd7d25']); skin(0.2, 0.24, ['#7d6a8c', '#9a88a8', '#5e4a70', '#3b2a4d']);
    c.fillStyle = 'rgba(74,35,71,.35)'; for (const x of [-0.08, 0.13]) c.fillRect(x, -0.075, 0.009, 0.15);
    const nose = (top, low, col) => { c.beginPath(); c.moveTo(0.24, top); c.quadraticCurveTo(0.4, top, 0.5, 0); c.quadraticCurveTo(0.4, low, 0.24, low); c.closePath(); c.fillStyle = col; c.fill(); };
    nose(-0.075, 0.075, '#4f7fe6'); nose(0.012, 0.075, '#2c4ba6'); oval(c, 0.31, -0.036, 0.05, 0.012, '#b9d0ff', 0.12); oval(c, 0.49, 0, 0.018, 0.018, '#ff7a5c');
    fin(-0.33, 0.2, 0.2, false); fin(0.1, 0.1, 0.13, false);
    c.restore();
  }
  // A flash, a ball of fire that rises and turns to smoke, and a wave that runs over the ground
  function drawBlast(c, u, v, r, k) {
    const grow = 1 - (1 - Math.min(1, k * 2.2)) ** 3, fade = Math.min(1, 2.2 * (1 - k)), up = k * 0.7;
    ring(c, u, v + 0.45, r * (0.3 + 0.95 * (1 - (1 - k) ** 3)), `rgba(255,241,230,${1 - k})`, 0.22 * (1 - k)); c.globalAlpha = 0.5 * fade; oval(c, u, v + 0.45, r * grow, r * grow * K, '#ff8a4c');
    c.globalAlpha = fade; const puff = (dx, dy, size, col) => oval(c, u + dx * r, v + dy * r - up, size * r * grow, size * r * grow * 0.86, col);
    const dark = k > 0.4 ? '#8a4a78' : '#d9432f'; puff(-0.36, 0.02, 0.36, dark); puff(0.36, 0.04, 0.36, dark); puff(0, -0.16, 0.5, dark); puff(-0.22, -0.04, 0.34, '#f2643d'); puff(0.24, -0.02, 0.33, '#f2643d'); puff(0, -0.18, 0.38 * (1 - k * 0.4), '#ffb545'); puff(0, -0.14, 0.26 * (1 - k), '#fff7ea');
    if (k < 0.14) { c.globalAlpha = 0.5 * (1 - k / 0.14); oval(c, u, v, r * 1.1, r * 0.8, '#ffffff'); }
  }

  // How long a barrel has been in the air. Between waves the rules stand still, but the throw is still seen to its end.
  const tosses = new WeakMap(), landing = new WeakSet();
  function airborne(b, dt) {
    const all = TD.engine.TOSS, before = tosses.get(b) ?? b.age, now = Math.max(b.age, before + dt);
    if (before < all && now >= all) landing.add(b);
    tosses.set(b, now); return now / all;
  }

  function drawRange(c, x, y, range, color) {
    const [u, v] = P(x, y, WALL * 0.5), r = range * Math.SQRT2;
    oval(c, u, v, r, r * K, 'rgba(255,250,240,.26)'); ring(c, u, v, r, '#fff8f0', 3.5 / view.hw); ring(c, u, v, r, color, 1.6 / view.hw);
  }
  const tile = (x, y, r) => [P(x - r, y - r, STAND), P(x + r, y - r, STAND), P(x + r, y + r, STAND), P(x - r, y + r, STAND)];

  function birds(c, t) {
    if (A.world.night) return rocks(c, t);
    for (let i = 0; i < 7; i++) {
      const s = view.h * (0.011 + (i % 3) * 0.004), x = ((i * 0.23 + t * (0.008 + (i % 3) * 0.003)) % 1.2 - 0.1) * view.w, y = view.h * (0.1 + ((i * 0.37) % 0.75)) + Math.sin(t * 0.6 + i) * 9, w = Math.sin(t * (6 + (i % 3)) + i * 2) * s * 0.9;
      poly(c, [[x - s * 1.7, y - w], [x - s * 0.5, y - s * 0.3], [x, y], [x + s * 0.5, y - s * 0.3], [x + s * 1.7, y - w], [x + s * 0.4, y + s * 0.35], [x, y + s * 0.65], [x - s * 0.4, y + s * 0.35]], A.world.bird, 0);
    }
  }

  // In dark space stones drift by where the first world has birds.
  function rocks(c, t) {
    for (let i = 0; i < 9; i++) {
      const s = view.h * (0.006 + (i % 4) * 0.004), x = ((i * 0.19 + t * (0.003 + (i % 3) * 0.002)) % 1.2 - 0.1) * view.w, y = view.h * (0.08 + ((i * 0.41) % 0.85)), a = t * (0.2 + (i % 3) * 0.1) + i, at = (k, r) => [x + Math.cos(a + k) * s * r, y + Math.sin(a + k) * s * r];
      poly(c, [at(0, 1.1), at(1, 0.9), at(2, 1.2), at(3, 0.8), at(4.1, 1.1), at(5.2, 0.95)], '#6f6a9c', 0); poly(c, [at(0, 1.1), at(1, 0.9), at(2, 1.2), at(1, 0.1)], '#918cc0', 0);
    }
  }

  function draw(canvas, g, ui, t, dt) {
    if (!sky) return;
    if (view.hw !== bakedAt && performance.now() - movedAt > 160) bake();
    const c = canvas.getContext('2d'), E = TD.engine, q = view.ratio, s = q * view.hw;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(sky, 0, 0);
    c.setTransform(q, 0, 0, q, 0, 0); birds(c, t); // far away in the sky: always behind the fortress, never over the play
    c.setTransform(s, 0, 0, s, view.x * q, view.y * q);
    c.drawImage(fort, U.x0, U.y0, U.x1 - U.x0, U.y1 - U.y0);
    for (const d of stains) { d.age += dt; c.globalAlpha = Math.max(0, 0.3 * (1 - d.age / d.life)); oval(c, d.u, d.v, d.r, d.r * K, d.color); } c.globalAlpha = 1; stains = stains.filter((d) => d.age < d.life);
    if (ui.picked) for (let x = 0; x < map.cols; x++) for (let y = 0; y < map.rows; y++) if (E.canBuild(g, x, y)) { poly(c, tile(x, y, 0.4), 'rgba(255,255,255,.62)', 0); poly(c, tile(x, y, 0.33), 'rgba(120,205,200,.6)', 0); }
    drawNets(c, g, dt); drawAims(c, g, t);
    drawZone(c, g.hero, t, ui.selected === g.hero || !!ui.lead);
    if (ui.selected && TD.kind(ui.selected.type).range) drawRange(c, ui.selected.x, ui.selected.y, (ui.selected === g.hero ? E.heroStats(g.hero.up) : E.stats(ui.selected.type, ui.selected.up)).range, TD.kind(ui.selected.type).color);
    const ghost = ui.picked && ui.hover && ui.hover.x >= 0 && ui.hover.y >= 0 && ui.hover.x < map.cols && ui.hover.y < map.rows ? ui.hover : null, ok = ghost && E.canBuild(g, ghost.x, ghost.y);
    if (ghost && ok && TD.towers[ui.picked].range) drawRange(c, ghost.x, ghost.y, TD.towers[ui.picked].range, TD.towers[ui.picked].color);
    if (ghost && !ok) { const z = STAND - height(ghost.x, ghost.y); c.save(); c.translate(0, z * Z); poly(c, tile(ghost.x, ghost.y, 0.46), 'rgba(214,30,70,.55)', 0); c.restore(); }
    for (const w of g.towers) A.castShadow(c, w.x, w.y, 0.24, STAND, A.HEAD[w.type](0) * 0.85);
    for (const e of g.enemies) { const k = TD.enemies[e.type], r = k.size * SIZE, [u, v] = P(e.x, e.y); oval(c, u + r * (k.air ? 0.1 : 0.45), v + (k.air ? 0.05 : 0.02), r * 1.1, r * 0.42, 'rgba(84,34,96,.3)', k.air ? 0 : -0.12); }

    for (const b of g.barrels) if (landing.has(b)) { landing.delete(b); const [u, v] = P(b.x, b.y); effects.push({ type: 'lay', u, v, age: 0, life: 0.35 }); burst(u, v, 5, ['#fff4f0', '#d9b9c6'], 1.2, 0.09); }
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
      drawTower(c, w.type, w.x, w.y, grown(w), kick, t, w);
      if (w.type === 'particle') feed(c, w, kick);
    }]);
    for (const b of g.barrels) list.push([b.x + b.y - 0.1 + (airborne(b, dt) < 1 ? 3 : 0), () => {
      const [u, v] = P(b.x, b.y), fly = tosses.get(b) / E.TOSS;
      if (fly < 1) { // thrown from its tower: it tumbles through the air and drops on the path
        const [tx, ty] = b.from.split(',').map(Number), [a, d] = P(tx + (b.x - tx) * fly, ty + (b.y - ty) * fly, (STAND + 0.7) * (1 - fly) + 5 * fly * (1 - fly));
        oval(c, u, v, 0.3 * fly, 0.13 * fly, 'rgba(84,34,96,.3)'); c.save(); c.translate(a, d - 0.25); c.rotate(fly * TAU * (b.x < tx ? -1 : 1)); c.translate(0, 0.25); A.keg(c, 0, 0, 0, 1.5 + 1.2 * fly); c.restore(); return;
      }
      oval(c, u + 0.16, v + 0.15, 0.36, 0.13, 'rgba(84,34,96,.3)'); A.keg(c, b.x + 0.1, b.y + 0.1, 0, 2.7);
      if ((t * 1.6 + b.dist) % 1 < 0.5) { const [a, d] = P(b.x + 0.1, b.y + 0.1, 0.56); oval(c, a, d, 0.08, 0.08, '#fff1b8'); oval(c, a, d, 0.047, 0.047, '#ff5f3c'); }
    }]);
    const post = E.pointAt(E.gate); list.push([post.x + post.y - 0.05, () => drawGate(c, t)], [g.hero.x + g.hero.y + 0.02, () => drawHero(c, g.hero, t, dt)]);
    for (const e of g.enemies) list.push([e.x + e.y + (TD.enemies[e.type].air ? 1.2 : 0), () => drawEnemy(c, e, t, dt)]);
    movePieces(dt); for (const w of wreck) list.push([w.x + w.y + Math.max(0, w.z) * 0.8, () => drawPiece(c, w)]);
    list.sort((a, b) => a[0] - b[0]).forEach((item) => item[1]());
    drawFalling(c, g);
    drawTrails(c, g, dt); drawSmoke(c, dt); for (const b of g.shots) drawShot(c, b, t, g);
    for (const e of effects) if (e.type === 'hero' || e.type === 'storm') e.by = g.hero;
    const texts = drawEffects(c, dt);
    if (ghost && ok) { c.globalAlpha = 0.8; drawTower(c, ui.picked, ghost.x, ghost.y, 0, 9, 0); c.globalAlpha = 1; }

    c.setTransform(q, 0, 0, q, 0, 0);
    c.font = `800 ${Math.max(13, view.hw * 0.46)}px Heebo, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const [text, u, v, alpha] of texts) { const x = view.x + u * view.hw, y = view.y + v * view.hw; c.globalAlpha = alpha; c.lineWidth = 4; c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = GOLD[0]; c.fillText(text, x, y); }
    c.globalAlpha = 1;
  }

  // A still picture for a card or a panel.
  function icon(canvas, kind, type) {
    const size = canvas.clientWidth || 44; canvas.width = canvas.height = size * 2;
    const c = canvas.getContext('2d'); c.scale(2, 2);
    if (kind === 'tower') { const tall = type === 'missile' || type === 'guided', s = size / (tall ? 2.78 : 2.08); c.translate(size / 2, size * (tall ? 0.84 : 0.79)); c.scale(s, s); A.towers[type](c, 0, TD.towers[type].color); if (type === 'barrel') A.gear(c, 0.1); }
    else { const r = size / (type === 'tank' ? 3.5 : 2.95); c.translate(size * 0.5, size * (type === 'tank' ? 0.84 : 0.92)); c.scale(r, r); oval(c, 0.1, 0, 0.9, 0.16, 'rgba(84,34,96,.25)'); A.creatures[type].draw(c, 0.9, 0.3); }
  }

  TD.render = { view, enter, focus, follow, resize, pan, zoom, cellAt, towerAt, heroAt, pathAt, px, draw, addEffect, clearEffects, icon, made, wiped, repair };
})();
