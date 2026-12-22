// Puts the artwork on the screen. Reads the game, never changes it.
// Creatures and towers are painted once into small pictures and reused, so a crowded wave stays smooth on a tablet.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { map, art: A } = TD;
  const { TAU } = A;
  const INK = '#1c0a24';
  const LIFT = 0.34; // how high flyers hover, in cells
  const FRAMES = 16;
  const SMOKE = '#6a5058';

  // On an upright phone or tablet the map is turned on its side, so cells stay big enough to tap.
  const view = { cell: 40, ox: 0, oy: 0, flip: false, w: 0, h: 0, ratio: 1 };
  let backdrop = null;
  let twinkles = [];
  let pictures = new Map();

  function resize(canvas) {
    const box = canvas.parentElement.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;
    const fit = (c, r) => Math.min(box.width / (c + 0.3), box.height / (r + 0.3));
    const flat = fit(map.cols, map.rows), tall = fit(map.rows, map.cols);
    view.flip = tall > flat;
    view.cell = Math.max(flat, tall);
    view.w = box.width; view.h = box.height;
    view.ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(view.w * view.ratio);
    canvas.height = Math.round(view.h * view.ratio);
    const [c, r] = view.flip ? [map.rows, map.cols] : [map.cols, map.rows];
    view.ox = (view.w - c * view.cell) / 2;
    view.oy = (view.h - r * view.cell) / 2;
    pictures = new Map();
    clearEffects();
    backdrop = paintBackdrop(canvas);
  }

  function px(x, y) {
    const [a, b] = view.flip ? [y, x] : [x, y];
    return [view.ox + (a + 0.5) * view.cell, view.oy + (b + 0.5) * view.cell];
  }
  function cellAt(sx, sy) {
    const a = Math.floor((sx - view.ox) / view.cell), b = Math.floor((sy - view.oy) / view.cell);
    return view.flip ? { x: b, y: a } : { x: a, y: b };
  }

  function paintBackdrop(canvas) {
    const layer = document.createElement('canvas');
    layer.width = canvas.width; layer.height = canvas.height;
    const planets = A.space(layer).map((p) => p.map((v) => v / view.ratio));
    const c = layer.getContext('2d');
    c.scale(view.ratio, view.ratio);
    A.bridge(c, map.path.map(([x, y]) => px(x, y)), view.cell);
    let seed = 41; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    twinkles = [];
    while (twinkles.length < 46) {
      const x = rnd() * view.w, y = rnd() * view.h, at = cellAt(x, y);
      const hidden = TD.engine.pathCells.has(`${at.x},${at.y}`) || map.rocks.some(([a, b]) => a === at.x && b === at.y) || planets.some(([a, b, r]) => Math.hypot(x - a, y - b) < r);
      if (!hidden) twinkles.push([x, y, 2 + rnd() * 4, rnd() * TAU, ['#ffffff', '#a9ccff', '#ffd0ee'][twinkles.length % 3]]);
      else twinkles.push([-99, -99, 1, 0, '#ffffff']);
    }
    map.rocks.forEach(([x, y], i) => {
      const [sx, sy] = px(x, y);
      c.save(); c.translate(sx, sy); c.scale(view.cell * 1.08, view.cell * 1.08); A.rock(c, i + 2); c.restore();
    });
    return layer;
  }

  // ---- ready-made pictures
  function picture(key, half, paint) {
    let p = pictures.get(key);
    if (!p) {
      p = document.createElement('canvas');
      p.width = p.height = Math.max(2, Math.ceil(half * 2 * view.ratio));
      const c = p.getContext('2d');
      c.translate(p.width / 2, p.height / 2); c.scale(view.ratio, view.ratio);
      paint(c);
      pictures.set(key, p);
    }
    return p;
  }
  const stamp = (c, p, half) => c.drawImage(p, -half, -half, half * 2, half * 2);

  const glows = {};
  function glowAt(c, x, y, r, color, alpha = 1) {
    let g = glows[color];
    if (!g) { g = glows[color] = document.createElement('canvas'); g.width = g.height = 128; A.glow(g.getContext('2d'), 64, 64, 64, color, 1); }
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.drawImage(g, x - r, y - r, r * 2, r * 2);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  let shade = null;
  function shadow(c, x, y, rx, ry, alpha = 0.6) {
    if (!shade) {
      shade = document.createElement('canvas'); shade.width = shade.height = 64;
      const s = shade.getContext('2d'), g = s.createRadialGradient(32, 32, 4, 32, 32, 32);
      g.addColorStop(0, 'rgba(30,6,24,.95)'); g.addColorStop(0.55, 'rgba(30,6,24,.65)'); g.addColorStop(1, 'rgba(30,6,24,0)');
      s.fillStyle = g; s.fillRect(0, 0, 64, 64);
    }
    c.globalAlpha = alpha; c.drawImage(shade, x - rx, y - ry, rx * 2, ry * 2); c.globalAlpha = 1;
  }
  const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); };

  // ---- portal and station
  function drawPortal(c, t) {
    const [x, y] = px(...map.path[0]);
    const s = view.cell;
    shadow(c, x + s * 0.1, y + s * 0.12, s * 0.8, s * 0.72, 0.8);
    c.save(); c.translate(x, y);
    stamp(c, picture('portal', s, (k) => {
      k.scale(s, s);
      A.ball(k, 0, 0, 0.62, 0.62, '#5d4668', A.SUN, 0.03);
      for (let i = 0; i < 10; i++) { k.save(); k.rotate((i / 10) * TAU); k.beginPath(); k.roundRect(0.46, -0.13, 0.19, 0.26, 0.04); A.body(k, 0.55, 0, 0.2, i % 2 ? '#7a6188' : '#66507a', A.sunFor((i / 10) * TAU), 0.02); k.beginPath(); k.moveTo(0.52, -0.05); k.lineTo(0.59, 0); k.lineTo(0.52, 0.05); k.strokeStyle = '#b6ff6a'; k.lineWidth = 0.025; k.stroke(); k.restore(); }
      k.beginPath(); k.arc(0, 0, 0.45, 0, TAU); k.fillStyle = '#0c1a10'; k.fill();
    }), s);
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const r = s * (0.42 - i * 0.055), a = t * (1.2 + i * 0.5) + i * 1.3;
      c.beginPath(); c.arc(0, 0, r, a, a + 2.4 + Math.sin(t + i)); c.strokeStyle = `rgba(${120 + i * 18},255,${70 + i * 22},${0.3 + i * 0.08})`; c.lineWidth = s * 0.055; c.stroke();
    }
    c.restore();
    glowAt(c, x, y, s * (1.05 + Math.sin(t * 3) * 0.08), '#7dff4a', 0.6);
  }

  function drawStation(c, t, lives) {
    const [x, y] = px(...map.path[map.path.length - 1]);
    const s = view.cell, danger = lives <= 6;
    shadow(c, x + s * 0.18, y + s * 0.2, s * 1.0, s * 0.92, 0.8);
    c.save(); c.translate(x, y);
    stamp(c, picture('station' + danger, s * 1.1, (k) => { k.scale(s, s); A.station(k, danger); }), s * 1.1);
    c.rotate(t * 0.7); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, s * 0.42, -0.35, 0.35); c.closePath(); c.globalCompositeOperation = 'lighter'; c.fillStyle = danger ? 'rgba(255,90,70,.28)' : 'rgba(120,235,255,.26)'; c.fill();
    c.restore();
    for (const [i, a] of [[0, -0.8], [1, 2.35]]) { const on = Math.sin(t * 4 + i * Math.PI) > 0; if (on) glowAt(c, x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.28, '#ff5a48', 0.9); }
  }

  const COIL = 0.38; // how high above its middle the tesla tower throws its lightning, in cells
  function bolt(c, ax, ay, bx, by, width, alpha) {
    const d = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(3, Math.round(d / (view.cell * 0.16))), pts = [[ax, ay]];
    for (let i = 1; i < n; i++) { const k = i / n, off = (Math.random() - 0.5) * Math.min(view.cell * 0.34, d * 0.35); pts.push([ax + (bx - ax) * k - ((by - ay) / d) * off, ay + (by - ay) * k + ((bx - ax) / d) * off]); }
    pts.push([bx, by]);
    c.globalCompositeOperation = 'lighter'; c.lineJoin = c.lineCap = 'round';
    for (const [w, col] of [[5, 'rgba(120,80,255,.3)'], [2.2, 'rgba(190,165,255,.75)'], [0.9, '#ffffff']]) { c.globalAlpha = alpha; c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.strokeStyle = col; c.lineWidth = Math.max(1, width * w); c.stroke(); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }

  // ---- towers. rank 0..3 grows with the number of upgrades, so a strong tower looks strong.
  const rankOf = (upgrades) => (upgrades >= 25 ? 3 : upgrades >= 13 ? 2 : upgrades >= 5 ? 1 : 0);
  const aims = new WeakMap();
  const kicks = new Map(); // "x,y" -> seconds since the tower last fired
  function drawTower(c, type, x, y, angle, upgrades, kick = 9, alpha = 1) {
    const s = view.cell, rank = rankOf(upgrades), color = TD.towers[type].color, half = s * 0.72;
    glowAt(c, x, y + s * 0.08, s * 0.85, color, 0.32 * alpha); // floating in space, so a glow instead of a shadow
    c.save(); c.translate(x, y); c.globalAlpha = alpha;
    stamp(c, picture(`base${type}${rank}`, half, (k) => { k.scale(s, s); A.towerBase(k, color, rank); }), half);
    c.rotate(angle);
    const back = Math.max(0, 1 - kick / 0.16) * s * 0.06;
    c.translate(-back, 0);
    // The light is baked for eight directions, so the shine stays on the sunny side while the head turns.
    const side = ((Math.round((angle / TAU) * 8) % 8) + 8) % 8;
    stamp(c, picture(`head${type}${rank}/${side}`, half, (k) => { k.scale(s * 1.04, s * 1.04); A.heads[type](k, rank, A.sunFor((side / 8) * TAU), color); }), half);
    c.restore();
    if (type === 'tesla') {
      const tx = x, ty = y - s * COIL, t = performance.now() / 1000;
      if (kick < 0.2) glowAt(c, tx, ty, s * 0.8, color, 1 - kick / 0.2);
      else if (alpha === 1) for (let i = 0; i < 2; i++) if (Math.sin(t * (9 + i * 4) + x + i * 2) > 0.35) { const a = Math.floor(t * 12 + i * 5) * 2.4; bolt(c, tx, ty, tx + Math.cos(a) * s * 0.36, ty + Math.sin(a) * s * 0.26, s * 0.025, 0.8); }
    } else if (kick < 0.12) glowAt(c, x + Math.cos(angle) * s * 0.5, y + Math.sin(angle) * s * 0.5, s * 0.5, color, 1 - kick / 0.12);
  }

  // ---- creatures
  const headings = new WeakMap();
  const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  function creaturePicture(type, side, frame) {
    const r = TD.enemies[type].size * view.cell, half = r * 2.05;
    return [picture(`${type}/${side}/${frame}`, half, (k) => {
      const a = (side * Math.PI) / 2, who = A.creatures[type];
      k.scale(r, r); k.lineJoin = 'round';
      if (!who.faces) k.rotate(a);
      who.draw(k, (frame / FRAMES) * TAU, who.faces ? A.SUN : A.sunFor(a), Math.round(Math.cos(a)), Math.round(Math.sin(a)));
    }), half];
  }

  function drawEnemy(c, e, t, dt) {
    const kind = TD.enemies[e.type], s = view.cell, r = kind.size * s;
    let [x, y] = px(e.x, e.y);
    const goal = view.flip ? Math.atan2(e.dx, e.dy) : Math.atan2(e.dy, e.dx);
    const heading = turnTo(headings.get(e) ?? goal, goal, Math.min(1, dt * 9));
    headings.set(e, heading);
    const side = ((Math.round(heading / (Math.PI / 2)) % 4) + 4) % 4;
    const phase = t * (kind.air ? 1.1 : 0.9 + kind.speed * 0.9) + e.id * 0.37;
    const [p, half] = creaturePicture(e.type, side, Math.floor((phase % 1) * FRAMES));
    if (kind.air) { shadow(c, x + s * 0.16, y + s * 0.26, r * 1.05, r * 0.62, 0.55); y -= s * LIFT - Math.sin(t * 2.6 + e.id) * s * 0.045; }
    else shadow(c, x + r * 0.2, y + r * (A.creatures[e.type].faces ? 0.72 : 0.25), r * 1.3, r * (A.creatures[e.type].faces ? 0.6 : 1.1), 0.7);
    c.save(); c.translate(x, y);
    if (!A.creatures[e.type].faces) c.rotate(turnTo(0, heading - (side * Math.PI) / 2, 1));
    stamp(c, p, half);
    if (e.hurt > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; stamp(c, p, half); }
    c.restore();
    // weakened by the particle cannon: green sparks circle the body
    if (e.weak > 0) for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.57; glowAt(c, x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 0.55, s * 0.13, '#5dffa0', 0.9); }
    if (e.burn > 0 && e.burnLeft > 0) for (let i = 0; i < 4; i++) { const k = (t * 2.2 + i / 4) % 1; glowAt(c, x + Math.sin(i * 2.4 + t * 5) * r * 0.55, y + r * 0.3 - k * r * 1.7, r * 0.6 * (1 - k * 0.7), i % 2 ? '#ffb53a' : '#ff6a22', 1 - k); }
    if (e.hp < e.maxHp) {
      const k = Math.max(0, e.hp / e.maxHp), w = Math.max(s * 0.56, r * 1.7), h = Math.max(4, s * 0.09), top = y - r * (e.type === 'grunt' ? 1.55 : 1.2) - h * 1.5;
      c.beginPath(); c.roundRect(x - w / 2 - 1, top - 1, w + 2, h + 2, h); c.fillStyle = INK; c.fill();
      if (k > 0) { c.beginPath(); c.roundRect(x - w / 2, top, Math.max(h, w * k), h, h / 2); c.fillStyle = k > 0.5 ? '#8be04e' : k > 0.25 ? '#ffd23f' : '#ff6b57'; c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - w / 2 + h / 2, top + 1, Math.max(0, w * k - h), h * 0.3); }
    }
  }

  // ---- short-lived things: beams, blasts, sparks, coins, stains
  let effects = [], bits = [], stains = [];
  const LIFE = { laser: 0.1, boom: 0.42, particle: 0.34, tesla: 0.24, kill: 0.8, build: 0.4, upgrade: 0.6, sell: 0.4, leak: 0.7 };
  function clearEffects() { effects = []; bits = []; stains = []; }
  function burst(x, y, n, color, speed, size, glowing) {
    const s = view.cell;
    for (let i = 0; i < n && bits.length < 260; i++) { const a = Math.random() * TAU, v = s * speed * (0.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - s * 0.4, age: 0, life: 0.3 + Math.random() * 0.45, size: s * size * (0.5 + Math.random()), color, glowing }); }
  }
  function addEffect(e) {
    if (['laser', 'particle', 'missile', 'tesla'].includes(e.type)) kicks.set(e.from ? `${e.from.x},${e.from.y}` : `${e.x},${e.y}`, 0);
    if (!LIFE[e.type] || effects.length > 160) return;
    let [x, y] = px(e.x, e.y);
    if (e.air || (e.enemy && TD.enemies[e.enemy].air)) y -= view.cell * LIFT;
    if (e.type === 'upgrade') effects = effects.filter((o) => o.type !== 'upgrade' || o.sx !== x || o.sy !== y);
    effects.push({ ...e, sx: x, sy: y, age: 0, life: LIFE[e.type] });
    if (e.type === 'laser' && Math.random() < 0.5) burst(x, y, 2, '#4fe6ff', 1.4, 0.1, true);
    if (e.type === 'boom') { burst(x, y, 12, '#ff9a2e', 2.6, 0.17, true); { burst(x, y, 5, SMOKE, 0.9, 0.16, false); if (!e.air) stains.push({ x, y, r: e.size * view.cell * 0.7, age: 0, life: 6, color: '#1c0a24' }); } }
    if (e.type === 'kill') { const goo = A.creatures[e.enemy].goo, size = TD.enemies[e.enemy].size; burst(x, y, Math.round(8 + size * 26), goo, 1.6 + size * 2, 0.07 + size * 0.09, false); stains.push({ x, y: px(e.x, e.y)[1], r: view.cell * size * 1.2, age: 0, life: 5, color: goo }); if (size > 0.6) effects.push({ type: 'boom', size: 2, sx: x, sy: y, age: 0, life: 0.9 }); }
    if (e.type === 'upgrade' || e.type === 'build') burst(x, y, 12, '#ffd23f', 1.5, 0.1, true);
    if (stains.length > 40) stains.shift();
  }

  function drawStains(c, dt) {
    for (const d of stains) {
      d.age += dt; c.globalAlpha = Math.max(0, 0.38 * (1 - d.age / d.life)); c.fillStyle = d.color;
      c.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU, r = d.r * (0.6 + 0.3 * Math.sin(i * 2.7 + d.x)); c.lineTo(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r * 0.8); } c.fill();
    }
    c.globalAlpha = 1; stains = stains.filter((d) => d.age < d.life);
  }

  function drawEffects(c, dt) {
    const s = view.cell;
    for (const e of effects) {
      const k = e.age / e.life, x = e.sx, y = e.sy;
      if (e.type === 'laser') {
        const [ax, ay] = px(e.from.x, e.from.y), d = Math.hypot(x - ax, y - ay) || 1, bx = ax + ((x - ax) / d) * s * 0.48, by = ay + ((y - ay) / d) * s * 0.48;
        c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
        for (const [w, col] of [[0.3, 'rgba(40,170,255,.25)'], [0.15, 'rgba(79,230,255,.6)'], [0.05, '#fff']]) { c.beginPath(); c.moveTo(bx, by); c.lineTo(x, y); c.lineWidth = s * w * (1 - k * 0.6); c.strokeStyle = col; c.stroke(); }
        c.globalCompositeOperation = 'source-over'; glowAt(c, x, y, s * 0.45, '#4fe6ff', 1 - k);
      } else if (e.type === 'boom') {
        const col = '#ff9a2e', r = e.size * s;
        glowAt(c, x, y, r * (1.1 + k * 0.5), col, 0.75 * (1 - k)); glowAt(c, x, y, r * 0.55 * (1 - k), '#fff1c4', 0.7);
        circle(c, x, y, r * (0.3 + 0.75 * Math.sqrt(k))); c.globalAlpha = (1 - k) * 0.8; c.strokeStyle = '#fff1d0'; c.lineWidth = s * 0.07 * (1 - k); c.stroke();
      } else if (e.type === 'tesla') {
        let [ax, ay] = px(e.from.x, e.from.y); ay -= s * COIL;
        e.path.forEach((p, i) => {
          let [bx, by] = px(p.x, p.y); if (p.air) by -= s * LIFT;
          bolt(c, ax, ay, bx, by, s * (0.05 - Math.min(i, 5) * 0.005), 1 - k * 0.8);
          if (Math.random() < 0.5) bolt(c, bx, by, bx + (Math.random() - 0.5) * s * 0.9, by + (Math.random() - 0.5) * s * 0.9, s * 0.02, 0.8 - k * 0.6);
          glowAt(c, bx, by, s * 0.5, '#b9a2ff', 0.8 * (1 - k)); ax = bx; ay = by;
        });
      } else if (e.type === 'particle') {
        // a jet of loose particles racing along the line, wider with upgrades
        const [ax, ay] = px(e.from.x, e.from.y), dx = x - ax, dy = y - ay, d = Math.hypot(dx, dy) || 1, wide = (e.width + 0.05) * s;
        c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.beginPath(); c.moveTo(ax + (dx / d) * s * 0.5, ay + (dy / d) * s * 0.5); c.lineTo(x, y); c.lineWidth = wide * 1.7; c.strokeStyle = `rgba(60,255,150,${0.16 * (1 - k)})`; c.stroke(); c.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 26; i++) {
          const at = (0.5 * s) / d + k * 1.15 - (i / 26) * 0.55 + ((i * 7) % 5) * 0.02; if (at < (0.5 * s) / d || at > 1) continue;
          const off = Math.sin(i * 2.4 + k * 9) * wide * (0.35 + at * 0.65);
          glowAt(c, ax + dx * at - (dy / d) * off, ay + dy * at + (dx / d) * off, s * (0.1 + (i % 3) * 0.035), i % 4 ? '#5dffa0' : '#eafff2', 1 - k * 0.5);
        }
      } else if (e.type === 'kill') {
        c.globalAlpha = Math.min(1, 2 * (1 - k)); c.font = `800 ${Math.max(13, s * 0.32)}px Heebo, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round';
        const ty = y - s * (0.25 + k * 0.6); c.lineWidth = 4; c.strokeStyle = INK; c.strokeText(`+${e.reward}`, x, ty); c.fillStyle = '#ffd23f'; c.fillText(`+${e.reward}`, x, ty);
      } else {
        const col = e.type === 'leak' ? '#ff5a48' : '#ffd23f';
        glowAt(c, x, y, s * (0.6 + k * 0.7), col, 0.4 * (1 - k)); circle(c, x, y, s * (0.45 + k * 0.5)); c.globalAlpha = 1 - k; c.strokeStyle = col; c.lineWidth = s * 0.08 * (1 - k) + 1; c.stroke();
      }
      c.globalAlpha = 1; e.age += dt;
    }
    effects = effects.filter((e) => e.age < e.life);
    for (const b of bits) {
      b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += s * 3.2 * dt;
      const k = Math.max(0, 1 - b.age / b.life);
      if (b.glowing) glowAt(c, b.x, b.y, b.size * 1.5 * k, b.color, k); else if (b.color === SMOKE) { c.globalAlpha = k * 0.3; circle(c, b.x, b.y, b.size * (2.6 - k * 1.6)); c.fillStyle = b.color; c.fill(); c.globalAlpha = 1; }
      else { c.globalAlpha = k; circle(c, b.x, b.y, b.size * k); c.fillStyle = b.color; c.fill(); c.globalAlpha = 1; }
    }
    bits = bits.filter((b) => b.age < b.life);
  }

  function drawShot(c, b, t) {
    const s = view.cell, [x, y0] = px(b.x, b.y), [tx, ty] = px(b.tx, b.ty), y = y0 - (b.air ? s * LIFT : 0), a = Math.atan2(ty - y0, tx - x);
      for (let i = 1; i < 5; i++) glowAt(c, x - Math.cos(a) * s * (0.1 + i * 0.11), y - Math.sin(a) * s * (0.1 + i * 0.11), s * (0.24 - i * 0.03) * (0.9 + Math.sin(t * 50 + i) * 0.2), i < 2 ? '#ffe08a' : '#ff7a22', 1 - i * 0.18);
      c.save(); c.translate(x, y); c.rotate(a);
      stamp(c, picture('rocket', s * 0.4, (k) => { k.scale(s, s); for (const q of [-1, 1]) { k.beginPath(); k.moveTo(-0.16, q * 0.04); k.lineTo(-0.24, q * 0.14); k.lineTo(-0.06, q * 0.05); k.closePath(); A.body(k, -0.15, 0, 0.12, '#ffd23f', A.SUN, 0.014); } k.beginPath(); k.moveTo(-0.18, -0.06); k.lineTo(0.08, -0.06); k.quadraticCurveTo(0.19, -0.04, 0.24, 0); k.quadraticCurveTo(0.19, 0.04, 0.08, 0.06); k.lineTo(-0.18, 0.06); k.closePath(); A.body(k, 0, 0, 0.2, '#e8553a', A.SUN, 0.016); }), s * 0.4);
      c.restore();
  }

  function drawRange(c, x, y, range, color) {
    const [cx, cy] = px(x, y), r = range * view.cell, g = c.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
    g.addColorStop(0, 'rgba(255,244,214,.05)'); g.addColorStop(1, 'rgba(255,244,214,.24)');
    circle(c, cx, cy, r); c.fillStyle = g; c.fill(); c.strokeStyle = color; c.lineWidth = 2; c.stroke();
  }

  function draw(canvas, g, ui, t, dt) {
    if (!backdrop) return;
    const c = canvas.getContext('2d'), s = view.cell, E = TD.engine;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(backdrop, 0, 0);
    c.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
    for (const [x, y, r, start, color] of twinkles) glowAt(c, x, y, r * 2, color, 0.35 + Math.sin(t * 1.7 + start) * 0.35);
    const fly = (t % 11) / 0.9; // now and then a shooting star, far behind everything
    if (fly < 1) { const n = Math.floor(t / 11), x = view.w * (((n * 0.37) % 0.7) + 0.05 + fly * 0.22), y = view.h * 0.03 + view.h * fly * 0.03; for (let i = 0; i < 9; i++) glowAt(c, x - i * 7, y - i * 1.1, 6 - i * 0.5, '#cfe4ff', (1 - i / 9) * Math.sin(fly * Math.PI)); }
    drawStains(c, dt);
    if (ui.picked) {
      c.strokeStyle = 'rgba(130,205,255,.6)'; c.fillStyle = 'rgba(110,180,255,.14)'; c.lineWidth = 1.5;
      for (let x = 0; x < map.cols; x++) for (let y = 0; y < map.rows; y++) {
        if (!E.canBuild(g, x, y)) continue;
        const [cx, cy] = px(x, y); c.beginPath(); c.roundRect(cx - s * 0.42, cy - s * 0.42, s * 0.84, s * 0.84, s * 0.14); c.fill(); c.stroke();
      }
    }
    drawPortal(c, t);
    drawStation(c, t, g.lives);
    if (ui.selected) drawRange(c, ui.selected.x, ui.selected.y, E.stats(ui.selected.type, ui.selected.up).range, '#fff4d6');
    for (const w of g.towers) {
      const [x, y] = px(w.x, w.y), [tx, ty] = px(w.aim.x, w.aim.y), key = `${w.x},${w.y}`, kick = (kicks.get(key) ?? 9) + dt;
      kicks.set(key, kick);
      const goal = Math.atan2(ty - y, tx - x);
      const angle = w.type === 'tesla' ? 0 : turnTo(aims.get(w) ?? goal, goal, Math.min(1, dt * 16));
      aims.set(w, angle);
      drawTower(c, w.type, x, y, angle, E.upgradesOf(w), kick);
    }
    for (const air of [false, true]) for (let i = g.enemies.length - 1; i >= 0; i--) if (!!TD.enemies[g.enemies[i].type].air === air) drawEnemy(c, g.enemies[i], t, dt);
    for (const b of g.shots) drawShot(c, b, t);
    drawEffects(c, dt);
    if (ui.picked && ui.hover) {
      const ok = E.canBuild(g, ui.hover.x, ui.hover.y), [x, y] = px(ui.hover.x, ui.hover.y);
      if (ok) { drawRange(c, ui.hover.x, ui.hover.y, TD.towers[ui.picked].range, TD.towers[ui.picked].color); drawTower(c, ui.picked, x, y, 0, 0, 9, 0.8); }
      else if (ui.hover.x >= 0 && ui.hover.y >= 0 && ui.hover.x < map.cols && ui.hover.y < map.rows) { c.beginPath(); c.roundRect(x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88, s * 0.14); c.fillStyle = 'rgba(255,70,60,.35)'; c.fill(); }
    }
  }

  // A still picture for a card or a panel.
  function icon(canvas, kind, type) {
    const size = canvas.clientWidth || 44;
    canvas.width = canvas.height = size * 2;
    const c = canvas.getContext('2d');
    c.scale(2, 2); c.translate(size / 2, size / 2);
    if (kind === 'tower') {
      if (type === 'tesla') c.translate(0, size * 0.07); c.scale(size * (type === 'tesla' ? 0.88 : 0.98), size * (type === 'tesla' ? 0.88 : 0.98)); A.towerBase(c, TD.towers[type].color, 0); if (type !== 'tesla') c.rotate(-Math.PI / 4); A.heads[type](c, 0, A.sunFor(-Math.PI / 4), TD.towers[type].color);
    } else {
      const who = A.creatures[type], r = size * (who.faces ? 0.33 : 0.29);
      shadow(c, 0, r * 1.05, r * 1.2, r * 0.35, 0.6);
      c.translate(0, type === 'grunt' ? r * 0.18 : 0); c.scale(r, r); who.draw(c, 0.8, A.SUN, 1, 0);
    }
  }

  TD.render = { view, resize, cellAt, px, draw, addEffect, clearEffects, icon };
})();
