// The artwork: a floating stone fortress seen from above at an angle, in flat pastel shapes.
// Fortress, towers and scenery are drawn in cells: P(x, y, z) turns a place in the world into a place in the picture.
// The creatures live in creatures.js.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const TAU = Math.PI * 2;
  const K = 0.52; // how much the ground is squashed by the viewing angle
  const Z = 1.15; // how tall one cell of height looks
  const WALL = 0.34; // height of the walls that towers stand on, above the alley
  const P = (x, y, z = 0) => [x - y, (x + y) * K - z * Z];

  const INK = '#4a2347';
  const STONE = ['#f8e9e5', '#e2bccb', '#a77aa2']; // top, left side, right side
  const PALE = ['#fff7f0', '#efd0d6', '#bb90b3'];
  const DARK = ['#8a6285', '#6f4a72', '#4c2f57'];
  const RED = ['#c8506e', '#a83c5c', '#702a50'];
  const BROWN = ['#a8606a', '#8c4a5a', '#5e2f4b'];
  const GOLD = ['#ffd978', '#efb23c', '#bd7d25'];

  const poly = (c, pts, col, seam = 0.014) => {
    c.beginPath(); for (const p of pts) c.lineTo(p[0], p[1]); c.closePath(); c.fillStyle = col; c.fill();
    if (seam) { c.strokeStyle = col; c.lineWidth = seam; c.lineJoin = 'round'; c.stroke(); }
  };
  const oval = (c, x, y, rx, ry, col, turn = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU); c.fillStyle = col; c.fill(); };
  const line = (c, pts, w, col) => { c.beginPath(); for (const p of pts) c.lineTo(p[0], p[1]); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

  function box(c, x0, y0, x1, y1, z0, z1, [top, left, right]) {
    poly(c, [P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], left);
    poly(c, [P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z0)], right);
    if (top) poly(c, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top);
  }
  const block = (c, x, y, r, z0, z1, cols) => box(c, x - r, y - r, x + r, y + r, z0, z1, cols);
  function roof(c, x, y, r, z, h, cols) {
    const tip = P(x, y, z + h);
    poly(c, [P(x - r, y + r, z), P(x + r, y + r, z), tip], cols[1]);
    poly(c, [P(x + r, y - r, z), P(x + r, y + r, z), tip], cols[2]);
  }
  function drum(c, x, y, r, z0, z1, [top, left, right]) {
    const rx = r * Math.SQRT2, ry = rx * K, [cx, lo] = P(x, y, z0), hi = P(x, y, z1)[1];
    c.save(); c.beginPath(); c.ellipse(cx, lo, rx, ry, 0, 0, Math.PI); c.lineTo(cx - rx, hi); c.ellipse(cx, hi, rx, ry, 0, Math.PI, 0, true); c.closePath();
    c.fillStyle = left; c.fill(); c.clip(); c.fillStyle = right; c.fillRect(cx + rx * 0.12, hi - ry * 2, rx * 2, lo - hi + ry * 4); c.restore();
    if (top) oval(c, cx, hi, rx, ry, top);
  }
  function cone(c, x, y, r, z, h, cols) {
    const rx = r * Math.SQRT2, ry = rx * K, [cx, cy] = P(x, y, z), tip = P(x, y, z + h);
    c.beginPath(); c.moveTo(...tip); c.lineTo(cx + rx, cy); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); c.closePath(); c.fillStyle = cols[1]; c.fill();
    c.beginPath(); c.moveTo(...tip); c.lineTo(cx + rx, cy); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 0.45); c.closePath(); c.fillStyle = cols[2]; c.fill();
  }
  // Arched window on the left (side 'l') or right wall of a block of half-width r.
  function windowOn(c, side, x, y, r, z, w, h, col) {
    const at = (a, b) => (side === 'l' ? P(x + a, y + r, z + b) : P(x + r, y - a, z + b));
    poly(c, [at(-w, 0), at(w, 0), at(w, h * 0.65), at(w * 0.5, h * 0.93), at(0, h), at(-w * 0.5, h * 0.93), at(-w, h * 0.65)], col, 0);
  }
  // Long soft-coloured shadow of something square, falling away from the sun. For the ground at height z.
  function castShadow(c, x, y, r, z, tall) {
    const dx = tall * 0.8, dy = -tall * 0.34;
    poly(c, [P(x - r, y - r, z), P(x - r, y + r, z), P(x + r, y + r, z), P(x + r + dx, y + r + dy, z), P(x + r + dx, y - r + dy, z), P(x - r + dx, y - r + dy, z)], 'rgba(104,48,110,.24)', 0);
  }

  // ---------------------------------------------------------------- sky
  function sky(canvas) {
    const W = canvas.width, H = canvas.height, c = canvas.getContext('2d'), u = Math.min(W, H);
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = c.createLinearGradient(0, 0, W * 0.15, H); g.addColorStop(0, '#f4bfd3'); g.addColorStop(0.5, '#f0b2cb'); g.addColorStop(1, '#d79cc6'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const r = u * (0.0012 + rnd() * 0.0022), x = rnd() * W, y = rnd() * H * 0.8; c.fillStyle = `rgba(255,250,240,${0.4 + rnd() * 0.5})`; c.beginPath(); c.moveTo(x, y - r * 2.4); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r * 2.4); c.lineTo(x - r * 0.7, y); c.moveTo(x - r * 2.4, y); c.lineTo(x, y - r * 0.7); c.lineTo(x + r * 2.4, y); c.lineTo(x, y + r * 0.7); c.fill(); }
    // a big pale ringed planet and a small moon: this fortress hangs in space
    const planet = (x, y, r, col, dark, ring) => {
      c.save(); c.translate(x, y); c.rotate(-0.32);
      const half = (a, b) => { c.lineWidth = r * 0.13; c.strokeStyle = '#fbd9dc'; c.beginPath(); c.ellipse(0, 0, r * 1.75, r * 0.42, 0, a, b); c.stroke(); c.lineWidth = r * 0.05; c.strokeStyle = '#e7a5c4'; c.beginPath(); c.ellipse(0, 0, r * 1.52, r * 0.34, 0, a, b); c.stroke(); };
      if (ring) half(Math.PI, TAU);
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = dark; c.fill(); c.save(); c.clip();
      oval(c, -r * 0.24, -r * 0.16, r, r, col);
      for (const [y1, h] of [[-0.45, 0.1], [0.12, 0.16], [0.52, 0.07]]) { c.fillStyle = 'rgba(205,120,165,.28)'; c.fillRect(-r, y1 * r, r * 2, h * r); }
      c.restore(); if (ring) half(0, Math.PI); c.restore();
    };
    planet(W * 0.14, H * 0.2, u * 0.13, '#fbd3d8', '#e9a9c4', true);
    planet(W * 0.93, H * 0.13, u * 0.045, '#fce3df', '#e6aac6', false);
    // other floating keeps, far away in the haze
    const far = (x, y, s, col, col2) => {
      c.save(); c.translate(x, y); c.scale(s, s); const two = [col, col, col2];
      box(c, -1.4, -1, 1.2, 1, -0.3, 0, two); poly(c, [P(-1.4, 1, -0.3), P(1.2, 1, -0.3), P(0.2, 0.2, -2.4)], col); poly(c, [P(1.2, 1, -0.3), P(1.2, -1, -0.3), P(0.2, 0.2, -2.4)], col2);
      for (const [a, b, h] of [[-0.8, -0.3, 0.9], [0, 0.2, 1.4], [0.7, -0.4, 0.7]]) { block(c, a, b, 0.22, 0, h, two); roof(c, a, b, 0.32, h, 0.55, two); }
      c.restore();
    };
    far(W * 0.07, H * 0.72, u * 0.036, '#e3a2c4', '#d692bb'); far(W * 0.9, H * 0.62, u * 0.05, '#dd9ac0', '#cd8ab6'); far(W * 0.8, H * 0.09, u * 0.022, '#e9adc9', '#dfa0c2');
    for (let i = 0; i < 16; i++) oval(c, rnd() * W, H * (0.62 + rnd() * 0.42), u * (0.2 + rnd() * 0.4), u * (0.012 + rnd() * 0.03), `rgba(251,214,220,${0.16 + rnd() * 0.2})`);
  }

  // ---------------------------------------------------------------- fortress
  function fortress(c, map, pathCells) {
    const at = new Map(); // cell -> kind
    for (let x = 0; x < map.cols; x++) for (let y = 0; y < map.rows; y++) at.set(`${x},${y}`, pathCells.has(`${x},${y}`) ? 'path' : 'wall');
    for (const [x, y, kind] of map.decor) at.set(`${x},${y}`, kind);
    for (const [x, y] of map.holes) at.delete(`${x},${y}`);
    const kind = (x, y) => at.get(`${x},${y}`);
    const high = (x, y) => ({ path: 0, pool: WALL * 0.55, undefined: -9 })[kind(x, y)] ?? WALL;
    const order = [...pathCells];
    // Cliffs melt into the mist below.
    const deep = (x, y, z, side) => {
      const pts = (a, b, top, low) => (side === 'l' ? [P(x + a, y + 0.5, top), P(x + b, y + 0.5, top), P(x + b, y + 0.5, low), P(x + a, y + 0.5, low)] : [P(x + 0.5, y - a, top), P(x + 0.5, y - b, top), P(x + 0.5, y - b, low), P(x + 0.5, y - a, low)]);
      const [ , y0] = P(x, y, z), len = 5.2, [col, rgb, dark, lip] = side === 'l' ? [STONE[1], '226,188,203', '196,148,178', PALE[1]] : [STONE[2], '167,122,162', '131,86,136', PALE[2]];
      const fade = (tone) => { const g = c.createLinearGradient(0, y0 + 0.6, 0, y0 + len); g.addColorStop(0, `rgba(${tone},1)`); g.addColorStop(1, `rgba(${tone},0)`); return g; };
      poly(c, pts(-0.5, 0.5, z, z - len / Z), fade(rgb), 0);
      const n = (x * 3 + y * 5) % 4;
      if (n !== 1) { poly(c, pts(-0.26, 0.26, z - 1.15, z - 4.2), fade(dark), 0); const a = pts(-0.26, 0.26, z - 1.15, z - 1.15), m = pts(0, 0, z - 0.86, z - 0.86)[0]; poly(c, [a[0], m, a[1]], `rgb(${dark})`, 0); }
      poly(c, pts(-0.5, 0.5, z - 0.42, z - 0.55), lip, 0); poly(c, pts(-0.5, 0.5, z, z - 0.08), lip, 0);
      for (const k of [-0.32, 0, 0.32]) poly(c, pts(k - 0.05, k + 0.05, z - 0.55, z - 0.72), lip, 0);
      return col;
    };
    for (let s = 0; s <= map.cols + map.rows; s++) for (let x = 0; x < map.cols; x++) {
      const y = s - x, k = kind(x, y); if (!k) continue;
      const z = high(x, y), l = high(x, y + 1), r = high(x + 1, y), sq = (a, b, d, e) => [P(x + a, y + b, z), P(x + d, y + b, z), P(x + d, y + e, z), P(x + a, y + e, z)];
      if (l < -1) deep(x, y, z, 'l'); else if (l < z) { poly(c, [P(x - 0.5, y + 0.5, z), P(x + 0.5, y + 0.5, z), P(x + 0.5, y + 0.5, l), P(x - 0.5, y + 0.5, l)], STONE[1]); if ((x + y) % 2) windowOn(c, 'l', x, y, 0.5, l + 0.08, 0.05, 0.17, '#b98aad'); }
      if (r < -1) deep(x, y, z, 'r'); else if (r < z) { poly(c, [P(x + 0.5, y - 0.5, z), P(x + 0.5, y + 0.5, z), P(x + 0.5, y + 0.5, r), P(x + 0.5, y - 0.5, r)], STONE[2]); if ((x + y) % 2) windowOn(c, 'r', x, y, 0.5, r + 0.08, 0.05, 0.17, '#7b5180'); }
      if (k === 'path') {
        poly(c, sq(-0.5, -0.5, 0.5, 0.5), (x + y) % 2 ? '#cfb4ca' : '#c9acc5');
        const n = order.indexOf(`${x},${y}`);
        if (n % 3 === 1) { c.strokeStyle = '#eadbe6'; c.lineWidth = 0.055; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; c.moveTo(...P(x + Math.cos(a) * 0.07, y + Math.sin(a) * 0.07)); c.lineTo(...P(x + Math.cos(a) * 0.24, y + Math.sin(a) * 0.24)); } c.stroke(); }
        // the walls' shadows on the alley floor
        if (high(x - 1, y) > 0) poly(c, [P(x - 0.5, y - 0.5), P(x - 0.22, y - 0.5), P(x - 0.22, y + 0.5), P(x - 0.5, y + 0.5)], 'rgba(104,48,110,.26)', 0);
        if (high(x, y + 1) > 0) poly(c, [P(x - 0.5, y + 0.36), P(x + 0.5, y + 0.36), P(x + 0.5, y + 0.5), P(x - 0.5, y + 0.5)], 'rgba(104,48,110,.2)', 0);
      } else if (k === 'pool') {
        poly(c, sq(-0.5, -0.5, 0.5, 0.5), '#6cbab8');
        if (high(x - 1, y) > z) poly(c, sq(-0.5, -0.5, -0.34, 0.5), '#4c9aa2', 0);
        c.strokeStyle = '#a9dcd6'; c.lineWidth = 0.04; c.lineCap = 'round'; c.beginPath(); for (const [a, b] of [[-0.15, -0.15], [0.12, 0.2]]) { c.moveTo(...P(x + a, y + b, z)); c.lineTo(...P(x + a + 0.2, y + b - 0.12, z)); } c.stroke();
      } else {
        poly(c, sq(-0.5, -0.5, 0.5, 0.5), ['#e9cfd8', '#e5c9d4', '#edd5dc'][(x * 7 + y * 3) % 3]);
        poly(c, sq(-0.4, -0.4, 0.4, 0.4), ['#f0dbe0', '#ecd5dc', '#f3e0e3'][(x * 7 + y * 3) % 3], 0);
        // pale parapet along every edge that looks down
        if (l < z) poly(c, sq(-0.5, 0.36, 0.5, 0.5), PALE[0], 0); if (r < z) poly(c, sq(0.36, -0.5, 0.5, 0.5), PALE[0], 0);
        if (high(x, y - 1) < z) poly(c, sq(-0.5, -0.5, 0.5, -0.38), PALE[0], 0); if (high(x - 1, y) < z) poly(c, sq(-0.5, -0.5, -0.38, 0.5), PALE[0], 0);
        for (const m of [-0.33, 0, 0.33]) { if (r < -1) box(c, x + 0.38, y + m - 0.08, x + 0.5, y + m + 0.08, z, z + 0.13, PALE); if (l < -1) box(c, x + m - 0.08, y + 0.38, x + m + 0.08, y + 0.5, z, z + 0.13, PALE); }
      }
    }
    for (const [x, y, k] of map.decor) if (k !== 'pool') castShadow(c, x, y, k === 'tree' ? 0.13 : 0.26, WALL, k === 'tree' ? 0.7 : 0.85);
  }

  // ---------------------------------------------------------------- scenery, gate, keep. (0,0) is the middle of the cell, on its own floor.
  const scenery = {
    house(c, n) {
      const h = 0.42 + (n % 3) * 0.16, cols = n % 2 ? BROWN : RED;
      block(c, 0, 0, 0.27, 0, h, STONE); windowOn(c, 'l', 0, 0, 0.27, 0.02, 0.07, 0.24, DARK[2]); windowOn(c, 'r', 0, 0, 0.27, h * 0.55, 0.05, 0.15, DARK[2]);
      if (n % 3 === 1) { block(c, 0.05, 0.36, 0.13, 0, 0.24, STONE); roof(c, 0.05, 0.36, 0.18, 0.24, 0.2, cols); }
      block(c, 0, 0, 0.33, h, h + 0.05, PALE); roof(c, 0, 0, 0.33, h + 0.05, 0.42 + (n % 2) * 0.16, cols);
    },
    tree(c, n) {
      const s = 0.85 + (n % 3) * 0.12; block(c, 0, 0, 0.04, 0, 0.18, DARK);
      for (const [z, r, h] of [[0.14, 0.24, 0.42], [0.36, 0.18, 0.38], [0.56, 0.12, 0.34]]) cone(c, 0, 0, r * s, z * s, h * s, n % 2 ? ['', '#5fa8a2', '#3a7480'] : ['', '#d9688c', '#a3406f']);
    },
  };
  function gate(c, t) {
    block(c, -0.1, -0.42, 0.13, 0, 1.0, STONE);
    poly(c, [P(-0.1, -0.32, 0), P(-0.1, 0.32, 0), P(-0.1, 0.32, 0.8), P(-0.1, 0.16, 0.98), P(-0.1, -0.16, 0.98), P(-0.1, -0.32, 0.8)], '#5b1d4e', 0);
    c.save(); const [mx, my] = P(-0.1, 0, 0.5); c.translate(mx, my); c.transform(1, -K, 0, 1, 0, 0);
    ['#a82a6a', '#e0457f', '#ff8fa8', '#ffe3d6'].forEach((col, i) => { const r = 0.29 - i * 0.07 + Math.sin(t * 3 + i) * 0.012; c.save(); c.rotate(t * (1 + i * 0.4)); oval(c, 0.02 * i, 0, r, r * 1.25, col); c.restore(); });
    c.restore();
    block(c, -0.1, 0.42, 0.13, 0, 1.0, STONE); box(c, -0.26, -0.6, 0.06, 0.6, 1.0, 1.14, PALE);
    roof(c, -0.1, -0.42, 0.17, 1.14, 0.42, RED); roof(c, -0.1, 0.42, 0.17, 1.14, 0.42, RED);
  }
  function keep(c, danger) {
    const cap = danger ? ['#ff8a78', '#e2473f', '#a3262f'] : RED;
    block(c, 0, 0, 0.5, 0, 0.16, PALE);
    const corner = (x, y) => { drum(c, x, y, 0.13, 0.1, 0.95, STONE); drum(c, x, y, 0.16, 0.95, 1.03, PALE); cone(c, x, y, 0.17, 1.03, 0.45, cap); };
    corner(-0.36, -0.36); corner(0.36, -0.36);
    block(c, 0, 0, 0.32, 0.16, 1.25, STONE); windowOn(c, 'l', 0, 0, 0.32, 0.16, 0.12, 0.42, DARK[2]); windowOn(c, 'l', -0.1, 0, 0.32, 0.8, 0.05, 0.2, '#ffd978'); windowOn(c, 'l', 0.12, 0, 0.32, 0.8, 0.05, 0.2, '#ffd978'); windowOn(c, 'r', 0, 0, 0.32, 0.75, 0.06, 0.26, '#efb23c');
    block(c, 0, 0, 0.39, 1.25, 1.36, PALE); for (const [a, b] of [[-0.33, 0.33], [0, 0.33], [0.33, 0.33], [0.33, 0], [0.33, -0.33]]) block(c, a, b, 0.06, 1.36, 1.47, PALE);
    block(c, 0, 0, 0.2, 1.36, 1.72, STONE); windowOn(c, 'l', 0, 0, 0.2, 1.44, 0.05, 0.18, '#ffd978'); roof(c, 0, 0, 0.27, 1.72, 0.62, cap);
    corner(-0.36, 0.36); corner(0.36, 0.36);
    line(c, [P(0, 0, 2.3), P(0, 0, 2.66)], 0.03, INK);
  }

  // ---------------------------------------------------------------- towers. rank 0..3 grows with upgrades.
  // The missile tower is tall and slim, with a rack on top: three missiles lie on it when it is built, and every upgrade adds one.
  const DECK = 1.34, PILE = DECK + 0.07, LAYER = 0.115, ROW = 6, layersOf = (n) => Math.ceil((3 + n) / ROW);
  const HEAD = { laser: (r) => 1.42 + r * 0.12, particle: (r) => 1.02 + r * 0.05, missile: (n) => PILE + layersOf(n) * LAYER + 0.06, tesla: (r) => 1.36 + r * 0.1, barrel: () => 0.95 }; // where shots leave, in height
  function flag(c, z, rank, col) {
    if (rank < 2) return; line(c, [P(0.3, -0.3, 0.1), P(0.3, -0.3, z)], 0.028, INK);
    const [x, y] = P(0.3, -0.3, z); poly(c, [[x, y], [x + 0.34, y + 0.09], [x, y + 0.19]], rank === 3 ? GOLD[1] : col, 0);
  }
  const towers = {
    laser(c, rank, color) {
      const h = 0.78 + rank * 0.12; flag(c, h + 0.55, rank, color);
      block(c, 0, 0, 0.34, 0, 0.12, PALE); block(c, 0, 0, 0.23, 0.12, h, STONE); windowOn(c, 'l', 0, 0, 0.23, 0.14, 0.07, 0.24, DARK[2]); windowOn(c, 'r', 0, 0, 0.23, h - 0.34, 0.04, 0.2, DARK[2]);
      if (rank) block(c, 0, 0, 0.24, h - 0.42, h - 0.35, [null, GOLD[1], GOLD[2]]);
      block(c, 0, 0, 0.31, h, h + 0.09, PALE);
      const post = (a, b) => block(c, a, b, 0.05, h + 0.09, h + 0.22 + rank * 0.03, rank === 3 ? GOLD : DARK);
      post(-0.24, -0.24); post(0.24, -0.24); post(-0.24, 0.24); crystal(c, h + 0.12, rank); post(0.24, 0.24);
    },
    particle(c, rank, color) {
      flag(c, 1.25, rank, color); block(c, 0, 0, 0.36, 0, 0.12, PALE); drum(c, 0, 0, 0.27, 0.12, 0.46, STONE);
      if (rank) drum(c, 0, 0, 0.28, 0.3, 0.36, GOLD); drum(c, 0, 0, 0.31, 0.46, 0.54, PALE);
      const [x, y] = P(0, 0, 0.56), r = 0.31, z = 1.02 + rank * 0.05; c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI); c.fillStyle = '#4fbd8a'; c.fill(); c.save(); c.clip(); c.fillStyle = '#2a8a62'; c.fillRect(x + r * 0.12, y - r, r, r * 2); c.restore(); oval(c, x - 0.11, y - 0.17, 0.07, 0.05, '#a8ecc6', -0.5);
      // four prongs hold the ball of electricity that throws the net
      const prong = (a, b) => { line(c, [P(a * 0.13, b * 0.13, 0.74), P(a * 0.27, b * 0.27, z - 0.12), P(a * 0.19, b * 0.19, z + 0.12)], 0.055, DARK[1]); const [p, q] = P(a * 0.19, b * 0.19, z + 0.12); oval(c, p, q, 0.045, 0.045, rank === 3 ? GOLD[1] : PALE[1]); };
      const [u, v] = P(0, 0, z), b = 0.15 + rank * 0.012; prong(-1, 0); prong(0, -1); oval(c, u, v, b, b, '#1f9c68'); oval(c, u - 0.02, v - 0.02, b * 0.8, b * 0.8, '#4fe0a0'); oval(c, u - 0.05, v - 0.05, b * 0.38, b * 0.34, '#effff6'); prong(0, 1); prong(1, 0);
    },
    missile(c, n, color, out = 0) {
      const rank = n >= 25 ? 3 : n >= 13 ? 2 : n >= 5 ? 1 : 0, layers = layersOf(n), high = PILE + layers * LAYER + 0.05, count = Math.max(0, 3 + n - out), trim = rank === 3 ? GOLD : DARK;
      flag(c, high + 0.32, rank, RED[0]); block(c, 0, 0, 0.36, 0, 0.12, PALE); block(c, 0, 0, 0.25, 0.12, 0.3, STONE); block(c, 0, 0, 0.185, 0.3, DECK - 0.1, STONE);
      windowOn(c, 'l', 0, 0, 0.25, 0.13, 0.07, 0.15, DARK[2]); windowOn(c, 'l', 0, 0, 0.185, 0.86, 0.045, 0.2, '#ffd978'); windowOn(c, 'r', 0, 0, 0.185, 0.62, 0.045, 0.2, DARK[2]);
      for (const z of [0.52, 1.08]) block(c, 0, 0, 0.2, z, z + 0.055, [null, ...(rank ? GOLD.slice(1) : RED.slice(1))]);
      block(c, 0, 0, 0.27, DECK - 0.1, DECK - 0.04, PALE); block(c, 0, 0, 0.38, DECK - 0.04, DECK + 0.02, rank ? GOLD : DARK); const post = (x, y) => box(c, x - 0.03, y - 0.025, x + 0.03, y + 0.025, DECK + 0.02, high, trim);
      post(-0.24, -0.37); post(0.12, -0.37);
      for (let i = 0; i < count; i++) { const row = Math.floor(i / ROW), here = Math.min(ROW, 3 + n - row * ROW), y = row === 0 && n < 3 ? ((i % ROW) - (here - 1) / 2) * 0.14 : ((i % ROW) - 2.5) * 0.115; lying(c, y, PILE + row * LAYER + 0.03); }
      post(-0.24, 0.37); post(0.12, 0.37);
    },
    tesla(c, rank) {
      const h = 1.0 + rank * 0.1; flag(c, h + 0.4, rank, '#7a4fc9'); block(c, 0, 0, 0.36, 0, 0.12, PALE); block(c, 0, 0, 0.26, 0.12, 0.42, STONE); windowOn(c, 'l', 0, 0, 0.26, 0.14, 0.07, 0.2, DARK[2]); block(c, 0, 0, 0.31, 0.42, 0.49, rank ? GOLD : PALE);
      drum(c, 0, 0, 0.075, 0.49, h, DARK); const n = 6 + rank; for (let i = 0; i < n; i++) drum(c, 0, 0, 0.145 - i * 0.007, 0.52 + (i / n) * (h - 0.55), 0.52 + ((i + 0.55) / n) * (h - 0.55), ['#f0a86c', '#e08a52', '#a9553f']);
      drum(c, 0, 0, 0.21, h, h + 0.07, ['#efe2f2', '#cbb2d8', '#8d6aa6']);
      const [x, y] = P(0, 0, h + 0.2); oval(c, x, y, 0.18, 0.18, '#6a3fb8'); oval(c, x - 0.03, y - 0.03, 0.145, 0.145, '#9a72e6'); oval(c, x - 0.07, y - 0.07, 0.06, 0.05, '#eadcff');
    },
  };
  // One missile lying on its side, nose towards +x
  function lying(c, y, z) {
    const at = (x, up) => { const p = P(x, y, z); return [p[0] - up * 0.46, p[1] + up * 0.89]; }, r = 0.072, slab = (x0, x1, a, b, col) => poly(c, [at(x0, a), at(x1, a), at(x1, b), at(x0, b)], col, 0.006);
    poly(c, [at(-0.36, -r * 1.9), at(-0.2, -r), at(-0.2, r), at(-0.36, r * 1.9)], '#7f1240', 0.006); const [tx, ty] = at(-0.34, 0); oval(c, tx, ty, r, r, '#4c2f57');
    slab(-0.34, 0.2, -r, r, '#e6c9d2'); slab(-0.34, 0.2, -r, r * 0.25, '#fffaf4'); slab(-0.1, -0.02, -r, r, '#efb23c');
    poly(c, [at(0.2, -r), at(0.31, -r * 0.62), at(0.4, 0), at(0.31, r * 0.62), at(0.2, r)], '#b02c40', 0.006); poly(c, [at(0.2, -r), at(0.31, -r * 0.62), at(0.4, 0), at(0.2, r * 0.25)], '#f0564d', 0);
  }
  // The barrel works: a small factory, with the finished barrels standing in front of it
  const KEGS = [[0.29, 0.29], [0.05, 0.29], [0.29, 0.05], [-0.19, 0.29], [0.29, -0.19], [0.29, 0.29, 0.2], [0.05, 0.29, 0.2], [0.29, 0.05, 0.2]]; // the last three stand on top of others
  towers.barrel = (c, rank, color, stock = 2) => {
    flag(c, 1.45, rank, color); block(c, 0, 0, 0.43, 0, 0.12, PALE);
    drum(c, -0.2, -0.2, 0.07, 0.5, 1.12 + rank * 0.05, STONE); drum(c, -0.2, -0.2, 0.085, 1.04 + rank * 0.05, 1.12 + rank * 0.05, [DARK[2], DARK[1], DARK[2]]);
    block(c, -0.08, -0.08, 0.24, 0.12, 0.64, STONE); windowOn(c, 'r', -0.08, -0.08, 0.24, 0.34, 0.09, 0.2, '#ffb545'); block(c, -0.08, -0.08, 0.28, 0.64, 0.7, rank ? GOLD : PALE);
    const copper = ['#f7c08f', '#e08a52', '#a9553f']; drum(c, 0, 0, 0.17, 0.7, 0.92, copper); drum(c, 0, 0, 0.18, 0.76, 0.8, [null, '#ffd978', '#bd7d25']); drum(c, 0, 0, 0.09, 0.92, 0.99, DARK);
    for (const [x, y, z] of KEGS.slice(0, stock).sort((a, b) => a[0] + a[1] + (a[2] || 0) * 0.1 - b[0] - b[1] - (b[2] || 0) * 0.1)) keg(c, x, y, 0.12 + (z || 0) * 1.55, 1.55);
  };
  // An explosive barrel. size 1.55 stands at the factory, 2.7 lies in wait on the path.
  function keg(c, x, y, z, size) {
    const r = 0.075 * size, h = 0.2 * size, band = [null, '#ffd978', '#bd7d25'];
    drum(c, x, y, r * 0.92, z, z + h, ['#f0805f', '#dc4a38', '#96283a']); drum(c, x, y, r, z + h * 0.16, z + h * 0.3, band); drum(c, x, y, r, z + h * 0.68, z + h * 0.82, band);
    const [u, v] = P(x, y, z + h); oval(c, u, v, r * 0.5, r * 0.5 * K, '#4a2347');
  }
  // The turning wheel on the factory wall
  function gear(c, turn) {
    c.save(); c.translate(...P(-0.1, 0.162, 0.45)); c.transform(1, K, 0, -Z, 0, 0); c.rotate(turn); c.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 0.135 : 0.185; c.lineTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r); c.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r); }
    c.closePath(); c.fillStyle = '#5e3c66'; c.fill(); oval(c, 0, 0, 0.065, 0.065, '#ffd978'); for (let i = 0; i < 3; i++) oval(c, Math.cos(i * 2.09) * 0.1, Math.sin(i * 2.09) * 0.1, 0.018, 0.018, '#ffd978'); c.restore();
  }
  function crystal(c, z, rank) {
    const s = 0.15 + rank * 0.02, m = z + 0.26, [x] = P(0, 0), up = P(0, 0, m + s * 2.1)[1], mid = P(0, 0, m)[1], low = P(0, 0, m - s * 1.5)[1];
    poly(c, [[x, up], [x - s, mid], [x, mid + s * 0.4], [x, up]], '#8beaf2', 0); poly(c, [[x, up], [x + s, mid], [x, mid + s * 0.4]], '#35b6cc', 0); poly(c, [[x, low], [x - s, mid], [x, mid + s * 0.4]], '#43c4d6', 0); poly(c, [[x, low], [x + s, mid], [x, mid + s * 0.4]], '#1a86a0', 0);
  }
  TD.art = { TAU, K, Z, WALL, P, HEAD, INK, GOLD, poly, oval, line, sky, fortress, scenery, gate, keep, towers, keg, gear, castShadow };
})();
