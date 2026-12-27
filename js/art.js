// The artwork: a floating stone fortress seen from above at an angle, in flat pastel shapes.
// Fortress, towers and scenery are drawn in cells: P(x, y, z) turns a place in the world into a place in the picture.
// The creatures live in creatures.js.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const TAU = Math.PI * 2;
  const K = 0.52; // how much the ground is squashed by the viewing angle
  const Z = 1.15; // how tall one cell of height looks
  const STAND = 0.52; // height of the platforms on the walls, where the towers stand
  const WALL = 0.34; // height of the walls that towers stand on, above the alley
  const P = (x, y, z = 0) => [x - y, (x + y) * K - z * Z];

  const INK = '#4a2347';
  const STONE = ['#f8e9e5', '#e2bccb', '#a77aa2']; // top, left side, right side
  const PALE = ['#fff7f0', '#efd0d6', '#bb90b3'];
  const DARK = ['#8a6285', '#6f4a72', '#4c2f57'];
  const RED = ['#c8506e', '#a83c5c', '#702a50'];
  const BROWN = ['#a8606a', '#8c4a5a', '#5e2f4b'];
  const GOLD = ['#ffd978', '#efb23c', '#bd7d25'];

  // How each world looks. The towers and the robots look the same everywhere.
  const WORLDS = [
    { // a rosy evening
      stone: STONE, pale: PALE, dark: DARK, roof: RED, roof2: BROWN, cliff: [['226,188,203', '196,148,178'], ['167,122,162', '131,86,136']], slits: ['#b98aad', '#7b5180'], path: ['#cfb4ca', '#c9acc5'], mark: '#eadbe6', shade: '104,48,110',
      pool: ['#6cbab8', '#4c9aa2', '#a9dcd6'], floor: ['#e9cfd8', '#e5c9d4', '#edd5dc'], tiles: ['#f0dbe0', '#ecd5dc', '#f3e0e3'],
      sky: ['#f4bfd3', '#f0b2cb', '#d79cc6'], stars: 70, planet: ['#fbd3d8', '#e9a9c4', '#fbd9dc', '#e7a5c4', '205,120,165'], moon: ['#fce3df', '#e6aac6'], far: [['#e3a2c4', '#d692bb'], ['#dd9ac0', '#cd8ab6'], ['#e9adc9', '#dfa0c2']], mist: '251,214,220', bird: '#7a2456',
    },
    { // deep dark space, with light in the seams of the stone
      night: true, stone: ['#5b5590', '#3b3569', '#262148'], pale: ['#7be3f0', '#3f8fb4', '#28587f'], dark: ['#2f2958', '#231e45', '#151130'], roof: ['#7ef0e0', '#2fb7c4', '#1b6f8e'], roof2: ['#ff9ae0', '#d9489f', '#87276e'], cliff: [['59,53,105', '34,29,66'], ['38,33,72', '20,17,44']], slits: ['#7be3f0', '#3f8fb4'], path: ['#837fb4', '#7a76ac'], mark: '#c9f6ff', shade: '12,8,36',
      pool: ['#e0479f', '#a92c82', '#ffb3e2'], floor: ['#3f3a70', '#3a3569', '#443f78'], tiles: ['#4c4782', '#46417a', '#514c89'],
      sky: ['#0b0920', '#1a1240', '#3b1a5a'], stars: 260, planet: ['#4fc3c9', '#1d5f80', '#b8a5ff', '#6a55c4', '20,60,110'], moon: ['#ffb27a', '#b0523f'], far: [['#2c2456', '#231c48'], ['#2f265c', '#251d4d'], ['#241d49', '#1d173d']], mist: '140,90,210', bird: '#6f6a9c',
    },
  ];
  let W = WORLDS[0];
  const setWorld = (n) => { W = WORLDS[n]; };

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
    const w = canvas.width, h = canvas.height, c = canvas.getContext('2d'), u = Math.min(w, h);
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = c.createLinearGradient(0, 0, w * 0.15, h); W.sky.forEach((col, i) => g.addColorStop(i / 2, col)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (W.night) for (const [x, y, r, col] of [[0.75, 0.3, 0.7, '120,50,190'], [0.2, 0.75, 0.8, '30,110,170'], [0.5, 0.1, 0.45, '190,50,140']]) { const n = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * u); n.addColorStop(0, `rgba(${col},.34)`); n.addColorStop(1, `rgba(${col},0)`); c.fillStyle = n; c.fillRect(0, 0, w, h); }
    for (let i = 0; i < W.stars; i++) { const r = u * (0.0012 + rnd() * 0.0022), x = rnd() * w, y = rnd() * h * 0.8; c.fillStyle = `rgba(255,250,240,${0.4 + rnd() * 0.5})`; c.beginPath(); c.moveTo(x, y - r * 2.4); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r * 2.4); c.lineTo(x - r * 0.7, y); c.moveTo(x - r * 2.4, y); c.lineTo(x, y - r * 0.7); c.lineTo(x + r * 2.4, y); c.lineTo(x, y + r * 0.7); c.fill(); }
    // a big pale ringed planet and a small moon: this fortress hangs in space
    const planet = (x, y, r, col, dark, ring) => {
      c.save(); c.translate(x, y); c.rotate(-0.32);
      const half = (a, b) => { c.lineWidth = r * 0.13; c.strokeStyle = W.planet[2]; c.beginPath(); c.ellipse(0, 0, r * 1.75, r * 0.42, 0, a, b); c.stroke(); c.lineWidth = r * 0.05; c.strokeStyle = W.planet[3]; c.beginPath(); c.ellipse(0, 0, r * 1.52, r * 0.34, 0, a, b); c.stroke(); };
      if (ring) half(Math.PI, TAU);
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = dark; c.fill(); c.save(); c.clip();
      oval(c, -r * 0.24, -r * 0.16, r, r, col);
      for (const [y1, h] of [[-0.45, 0.1], [0.12, 0.16], [0.52, 0.07]]) { c.fillStyle = `rgba(${W.planet[4]},.28)`; c.fillRect(-r, y1 * r, r * 2, h * r); }
      c.restore(); if (ring) half(0, Math.PI); c.restore();
    };
    planet(w * 0.14, h * 0.2, u * 0.13, W.planet[0], W.planet[1], true);
    planet(w * 0.93, h * 0.13, u * 0.045, W.moon[0], W.moon[1], false);
    // other floating keeps, far away in the haze
    const far = (x, y, s, col, col2) => {
      c.save(); c.translate(x, y); c.scale(s, s); const two = [col, col, col2];
      box(c, -1.4, -1, 1.2, 1, -0.3, 0, two); poly(c, [P(-1.4, 1, -0.3), P(1.2, 1, -0.3), P(0.2, 0.2, -2.4)], col); poly(c, [P(1.2, 1, -0.3), P(1.2, -1, -0.3), P(0.2, 0.2, -2.4)], col2);
      for (const [a, b, h] of [[-0.8, -0.3, 0.9], [0, 0.2, 1.4], [0.7, -0.4, 0.7]]) { block(c, a, b, 0.22, 0, h, two); roof(c, a, b, 0.32, h, 0.55, two); }
      c.restore();
    };
    far(w * 0.07, h * 0.72, u * 0.036, ...W.far[0]); far(w * 0.9, h * 0.62, u * 0.05, ...W.far[1]); far(w * 0.8, h * 0.09, u * 0.022, ...W.far[2]);
    for (let i = 0; i < 16; i++) oval(c, rnd() * w, h * (0.62 + rnd() * 0.42), u * (0.2 + rnd() * 0.4), u * (0.012 + rnd() * 0.03), `rgba(${W.mist},${(0.16 + rnd() * 0.2) * (W.night ? 0.45 : 1)})`);
  }

  // A platform standing out of the ground, for one tower: a dark foot, a bright rim, a socket and four lamps.
  function platform(c, x, y) {
    const [rim, foot, glow] = W.night ? [['#ffd978', '#e0a03a', '#9a6424'], ['#7a6fc0', '#4a3f8c', '#2e2566'], '#7ef0e0'] : [['#ffd978', '#efb23c', '#bd7d25'], ['#a8779f', '#7d4f80', '#552f60'], '#c8506e'];
    castShadow(c, x, y, 0.42, WALL, 0.24); block(c, x, y, 0.45, WALL, WALL + 0.05, foot); block(c, x, y, 0.39, WALL + 0.05, STAND - 0.05, foot); block(c, x, y, 0.45, STAND - 0.05, STAND, rim);
    const flat = (r, col) => poly(c, [P(x - r, y - r, STAND), P(x + r, y - r, STAND), P(x + r, y + r, STAND), P(x - r, y + r, STAND)], col, 0);
    flat(0.38, foot[1]); flat(0.35, W.night ? '#5fc3dc' : W.pale[0]); const [u, v] = P(x, y, STAND); oval(c, u, v, 0.33, 0.33 * K, foot[1]); oval(c, u, v + 0.012, 0.28, 0.28 * K, foot[0]);
    for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) { const [p, q] = P(x + a, y + b, STAND + 0.02); oval(c, p, q, 0.05, 0.04, glow); }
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
      const [ , y0] = P(x, y, z), len = 5.2, [col, rgb, dark, lip] = side === 'l' ? [W.stone[1], ...W.cliff[0], W.pale[1]] : [W.stone[2], ...W.cliff[1], W.pale[2]];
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
      if (l < -1) deep(x, y, z, 'l'); else if (l < z) { poly(c, [P(x - 0.5, y + 0.5, z), P(x + 0.5, y + 0.5, z), P(x + 0.5, y + 0.5, l), P(x - 0.5, y + 0.5, l)], W.stone[1]); if ((x + y) % 2) windowOn(c, 'l', x, y, 0.5, l + 0.08, 0.05, 0.17, W.slits[0]); }
      if (r < -1) deep(x, y, z, 'r'); else if (r < z) { poly(c, [P(x + 0.5, y - 0.5, z), P(x + 0.5, y + 0.5, z), P(x + 0.5, y + 0.5, r), P(x + 0.5, y - 0.5, r)], W.stone[2]); if ((x + y) % 2) windowOn(c, 'r', x, y, 0.5, r + 0.08, 0.05, 0.17, W.slits[1]); }
      if (k === 'path') {
        poly(c, sq(-0.5, -0.5, 0.5, 0.5), (x + y) % 2 ? W.path[0] : W.path[1]);
        const n = order.indexOf(`${x},${y}`);
        if (n % 3 === 1) { c.strokeStyle = W.mark; c.lineWidth = 0.055; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; c.moveTo(...P(x + Math.cos(a) * 0.07, y + Math.sin(a) * 0.07)); c.lineTo(...P(x + Math.cos(a) * 0.24, y + Math.sin(a) * 0.24)); } c.stroke(); }
        // the walls' shadows on the alley floor
        if (high(x - 1, y) > 0) poly(c, [P(x - 0.5, y - 0.5), P(x - 0.22, y - 0.5), P(x - 0.22, y + 0.5), P(x - 0.5, y + 0.5)], `rgba(${W.shade},.26)`, 0);
        if (high(x, y + 1) > 0) poly(c, [P(x - 0.5, y + 0.36), P(x + 0.5, y + 0.36), P(x + 0.5, y + 0.5), P(x - 0.5, y + 0.5)], `rgba(${W.shade},.2)`, 0);
      } else if (k === 'pool') {
        poly(c, sq(-0.5, -0.5, 0.5, 0.5), W.pool[0]);
        if (high(x - 1, y) > z) poly(c, sq(-0.5, -0.5, -0.34, 0.5), W.pool[1], 0);
        c.strokeStyle = W.pool[2]; c.lineWidth = 0.04; c.lineCap = 'round'; c.beginPath(); for (const [a, b] of [[-0.15, -0.15], [0.12, 0.2]]) { c.moveTo(...P(x + a, y + b, z)); c.lineTo(...P(x + a + 0.2, y + b - 0.12, z)); } c.stroke();
      } else {
        poly(c, sq(-0.5, -0.5, 0.5, 0.5), W.floor[(x * 7 + y * 3) % 3]);
        poly(c, sq(-0.4, -0.4, 0.4, 0.4), W.tiles[(x * 7 + y * 3) % 3], 0);
        // pale parapet along every edge that looks down
        if (l < z) poly(c, sq(-0.5, 0.36, 0.5, 0.5), W.pale[0], 0); if (r < z) poly(c, sq(0.36, -0.5, 0.5, 0.5), W.pale[0], 0);
        if (high(x, y - 1) < z) poly(c, sq(-0.5, -0.5, 0.5, -0.38), W.pale[0], 0); if (high(x - 1, y) < z) poly(c, sq(-0.5, -0.5, -0.38, 0.5), W.pale[0], 0);
        for (const m of [-0.33, 0, 0.33]) { if (r < -1) box(c, x + 0.38, y + m - 0.08, x + 0.5, y + m + 0.08, z, z + 0.13, W.pale); if (l < -1) box(c, x + m - 0.08, y + 0.38, x + m + 0.08, y + 0.5, z, z + 0.13, W.pale); }
      }
    }
    for (const [x, y] of [...map.pads].sort((a, b) => a[0] + a[1] - b[0] - b[1])) platform(c, x, y);
    for (const [x, y, k] of map.decor) if (k !== 'pool') castShadow(c, x, y, k === 'tree' ? 0.13 : 0.26, WALL, k === 'tree' ? 0.7 : 0.85);
  }

  // ---------------------------------------------------------------- scenery, gate, keep. (0,0) is the middle of the cell, on its own floor.
  // The dark world has lit domes and glowing crystals where the first one has houses and trees.
  function dome(c, n) {
    const h = 0.26 + (n % 3) * 0.16, glow = n % 2 ? W.roof2 : W.roof, [x, y] = P(0, 0, h + 0.06), r = 0.4;
    drum(c, 0, 0, 0.29, 0, h, W.stone); for (const a of [-0.24, 0, 0.24]) { const [p, q] = P(a, 0.29 - Math.abs(a) * 0.25, h * 0.45); poly(c, [[p - 0.045, q - 0.08], [p + 0.045, q - 0.08], [p + 0.045, q + 0.08], [p - 0.045, q + 0.08]], glow[0], 0); }
    drum(c, 0, 0, 0.31, h, h + 0.06, [W.stone[0], glow[1], glow[2]]);
    c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.ellipse(x, y, r, r * K, 0, 0, Math.PI); c.fillStyle = glow[1]; c.fill(); c.save(); c.clip(); c.fillStyle = glow[2]; c.fillRect(x + r * 0.2, y - r, r, r * 2); oval(c, x - 0.14, y - 0.2, 0.09, 0.06, '#ffffff', -0.5); c.restore();
    line(c, [[x, y - r], [x, y - r - 0.3]], 0.03, W.stone[0]); oval(c, x, y - r - 0.32, 0.05, 0.05, glow[0]);
  }
  function shards(c, n) {
    const [a, b, d] = n % 2 ? W.roof : W.roof2; oval(c, 0, 0, 0.42, 0.2, n % 2 ? 'rgba(126,240,224,.22)' : 'rgba(255,154,224,.22)');
    for (const [x, w, h, lean] of [[-0.17, 0.09, 0.45, -0.1], [0.17, 0.1, 0.55, 0.12], [0, 0.13, 0.95 + (n % 3) * 0.12, 0.02]]) { poly(c, [[x - w, -0.06], [x - w + lean, -h * 0.75], [x + lean, -h], [x, 0.04]], a, 0); poly(c, [[x, 0.04], [x + lean, -h], [x + w + lean, -h * 0.72], [x + w, -0.06]], b, 0); poly(c, [[x + w * 0.5, 0], [x + lean, -h], [x + w + lean, -h * 0.72], [x + w, -0.06]], d, 0); }
  }
  const scenery = {
    house(c, n) {
      if (W.night) return dome(c, n);
      const h = 0.42 + (n % 3) * 0.16, cols = n % 2 ? W.roof2 : W.roof;
      block(c, 0, 0, 0.27, 0, h, W.stone); windowOn(c, 'l', 0, 0, 0.27, 0.02, 0.07, 0.24, W.dark[2]); windowOn(c, 'r', 0, 0, 0.27, h * 0.55, 0.05, 0.15, W.dark[2]);
      if (n % 3 === 1) { block(c, 0.05, 0.36, 0.13, 0, 0.24, W.stone); roof(c, 0.05, 0.36, 0.18, 0.24, 0.2, cols); }
      block(c, 0, 0, 0.33, h, h + 0.05, W.pale); roof(c, 0, 0, 0.33, h + 0.05, 0.42 + (n % 2) * 0.16, cols);
    },
    tree(c, n) {
      if (W.night) return shards(c, n);
      const s = 0.85 + (n % 3) * 0.12; block(c, 0, 0, 0.04, 0, 0.18, W.dark);
      for (const [z, r, h] of [[0.14, 0.24, 0.42], [0.36, 0.18, 0.38], [0.56, 0.12, 0.34]]) cone(c, 0, 0, r * s, z * s, h * s, n % 2 ? ['', '#5fa8a2', '#3a7480'] : ['', '#d9688c', '#a3406f']);
    },
  };
  function gate(c, t) {
    block(c, -0.1, -0.42, 0.13, 0, 1.0, W.stone);
    poly(c, [P(-0.1, -0.32, 0), P(-0.1, 0.32, 0), P(-0.1, 0.32, 0.8), P(-0.1, 0.16, 0.98), P(-0.1, -0.16, 0.98), P(-0.1, -0.32, 0.8)], '#5b1d4e', 0);
    c.save(); const [mx, my] = P(-0.1, 0, 0.5); c.translate(mx, my); c.transform(1, -K, 0, 1, 0, 0);
    ['#a82a6a', '#e0457f', '#ff8fa8', '#ffe3d6'].forEach((col, i) => { const r = 0.29 - i * 0.07 + Math.sin(t * 3 + i) * 0.012; c.save(); c.rotate(t * (1 + i * 0.4)); oval(c, 0.02 * i, 0, r, r * 1.25, col); c.restore(); });
    c.restore();
    block(c, -0.1, 0.42, 0.13, 0, 1.0, W.stone); box(c, -0.26, -0.6, 0.06, 0.6, 1.0, 1.14, W.pale);
    roof(c, -0.1, -0.42, 0.17, 1.14, 0.42, W.roof); roof(c, -0.1, 0.42, 0.17, 1.14, 0.42, W.roof);
  }
  function keep(c, danger) {
    const cap = danger ? ['#ff8a78', '#e2473f', '#a3262f'] : W.roof;
    block(c, 0, 0, 0.5, 0, 0.16, W.pale);
    const corner = (x, y) => { drum(c, x, y, 0.13, 0.1, 0.95, W.stone); drum(c, x, y, 0.16, 0.95, 1.03, W.pale); cone(c, x, y, 0.17, 1.03, 0.45, cap); };
    corner(-0.36, -0.36); corner(0.36, -0.36);
    block(c, 0, 0, 0.32, 0.16, 1.25, W.stone); windowOn(c, 'l', 0, 0, 0.32, 0.16, 0.12, 0.42, W.dark[2]); windowOn(c, 'l', -0.1, 0, 0.32, 0.8, 0.05, 0.2, '#ffd978'); windowOn(c, 'l', 0.12, 0, 0.32, 0.8, 0.05, 0.2, '#ffd978'); windowOn(c, 'r', 0, 0, 0.32, 0.75, 0.06, 0.26, '#efb23c');
    block(c, 0, 0, 0.39, 1.25, 1.36, W.pale); for (const [a, b] of [[-0.33, 0.33], [0, 0.33], [0.33, 0.33], [0.33, 0], [0.33, -0.33]]) block(c, a, b, 0.06, 1.36, 1.47, W.pale);
    block(c, 0, 0, 0.2, 1.36, 1.72, W.stone); windowOn(c, 'l', 0, 0, 0.2, 1.44, 0.05, 0.18, '#ffd978'); roof(c, 0, 0, 0.27, 1.72, 0.62, cap);
    corner(-0.36, 0.36); corner(0.36, 0.36);
    line(c, [P(0, 0, 2.3), P(0, 0, 2.66)], 0.03, INK);
  }

  // ---------------------------------------------------------------- towers. rank 0..3 grows with upgrades.
  // The missile tower is tall and slim. On its top the missiles stand ready to launch: three when it is built, and every
  // upgrade adds one. They stand in rows of 2 to 6, a little smaller when it gets crowded.
  const DECK = 1.34, rowOf = (n) => Math.ceil(Math.sqrt(3 + n)), tallOf = (n) => 0.62 - rowOf(n) * 0.04;
  const HEAD = { laser: (r) => 1.42 + r * 0.12, particle: (r) => 1.02 + r * 0.05, missile: (n) => DECK + tallOf(n), tesla: (r) => 1.36 + r * 0.1, barrel: () => 0.95, guided: () => 1.35 }; // where shots leave, in height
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
      const rank = n >= 25 ? 3 : n >= 13 ? 2 : n >= 5 ? 1 : 0, row = rowOf(n), tall = tallOf(n), gap = 0.66 / row, count = Math.max(0, 3 + n - out);
      flag(c, DECK + tall + 0.32, rank, RED[0]); block(c, 0, 0, 0.36, 0, 0.12, PALE); block(c, 0, 0, 0.25, 0.12, 0.3, STONE); block(c, 0, 0, 0.185, 0.3, DECK - 0.1, STONE);
      windowOn(c, 'l', 0, 0, 0.25, 0.13, 0.07, 0.15, DARK[2]); windowOn(c, 'l', 0, 0, 0.185, 0.86, 0.045, 0.2, '#ffd978'); windowOn(c, 'r', 0, 0, 0.185, 0.62, 0.045, 0.2, DARK[2]);
      for (const z of [0.52, 1.08]) block(c, 0, 0, 0.2, z, z + 0.055, [null, ...(rank ? GOLD.slice(1) : RED.slice(1))]);
      block(c, 0, 0, 0.27, DECK - 0.1, DECK - 0.04, PALE); block(c, 0, 0, 0.38, DECK - 0.04, DECK + 0.02, rank ? GOLD : DARK);
      const spots = Array.from({ length: 3 + n }, (_, i) => [(i % row) - (row - 1) / 2, Math.floor(i / row) - (Math.ceil((3 + n) / row) - 1) / 2]);
      spots.slice(0, count).sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y]) => standing(c, x * gap, y * gap, DECK + 0.02, Math.min(0.085, gap * 0.36), tall));
    },
    tesla(c, rank) {
      const h = 1.0 + rank * 0.1; flag(c, h + 0.4, rank, '#7a4fc9'); block(c, 0, 0, 0.36, 0, 0.12, PALE); block(c, 0, 0, 0.26, 0.12, 0.42, STONE); windowOn(c, 'l', 0, 0, 0.26, 0.14, 0.07, 0.2, DARK[2]); block(c, 0, 0, 0.31, 0.42, 0.49, rank ? GOLD : PALE);
      drum(c, 0, 0, 0.075, 0.49, h, DARK); const n = 6 + rank; for (let i = 0; i < n; i++) drum(c, 0, 0, 0.145 - i * 0.007, 0.52 + (i / n) * (h - 0.55), 0.52 + ((i + 0.55) / n) * (h - 0.55), ['#f0a86c', '#e08a52', '#a9553f']);
      drum(c, 0, 0, 0.21, h, h + 0.07, ['#efe2f2', '#cbb2d8', '#8d6aa6']);
      const [x, y] = P(0, 0, h + 0.2); oval(c, x, y, 0.18, 0.18, '#6a3fb8'); oval(c, x - 0.03, y - 0.03, 0.145, 0.145, '#9a72e6'); oval(c, x - 0.07, y - 0.07, 0.06, 0.05, '#eadcff');
    },
  };
  // One missile standing on its tail, nose to the sky
  function standing(c, x, y, z, r, h, nose = ['#f0564d', '#b02c40'], belt = ['#efb23c', '#bd7d25'], fins = ['#a83c5c', '#7f1240']) {
    const [u, v] = P(x, y, z), w = r * Math.SQRT2; for (const k of [-1, 1]) poly(c, [[u + k * w * 0.7, v - h * 0.36], [u + k * w * 1.75, v + w * 0.12], [u + k * w * 0.7, v]], k < 0 ? fins[0] : fins[1], 0.006);
    drum(c, x, y, r * 0.7, z, z + h * 0.1, DARK); drum(c, x, y, r, z + h * 0.08, z + h * 0.66, ['#fffaf4', '#fffaf4', '#d9b9c6']); drum(c, x, y, r * 1.04, z + h * 0.4, z + h * 0.49, [null, ...belt]);
    cone(c, x, y, r, z + h * 0.66, h * 0.34, [null, ...nose]);
  }
  // The guided missiles: a wide silo, and in it one missile for each it can launch.
  // `out` = "how many - how many already left - how deep the new ones still are, 0 (ready) to 10 (not there)".
  const siloSpot = (n, i) => { const a = (i / n) * TAU + 0.75 * Math.PI, d = n < 2 ? 0 : n < 3 ? 0.13 : 0.18; return [Math.cos(a) * d, Math.sin(a) * d]; };
  const BLUE = [null, '#4f7fe6', '#2c4ba6'];
  towers.guided = (c, rank, color, out = '1-0-0') => {
    const [n, gone, deep] = out.split('-').map(Number); flag(c, 1.45, rank, color); block(c, 0, 0, 0.44, 0, 0.12, PALE); drum(c, 0, 0, 0.4, 0.12, 0.44, STONE); drum(c, 0, 0, 0.41, 0.24, 0.31, rank ? GOLD : BLUE);
    // the radar that watches the enemies
    line(c, [P(-0.36, 0.2, 0.4), P(-0.36, 0.2, 0.98)], 0.05, DARK[1]); const [a, b] = P(-0.36, 0.2, 1.06); oval(c, a, b, 0.17, 0.12, '#8d6aa6', -0.6); oval(c, a - 0.02, b - 0.025, 0.14, 0.09, '#f4ecf7', -0.6); line(c, [[a, b], [a - 0.08, b - 0.13]], 0.025, DARK[1]); oval(c, a - 0.08, b - 0.13, 0.03, 0.03, '#ff5f3c');
    drum(c, 0, 0, 0.43, 0.44, 0.52, rank === 3 ? GOLD : PALE); const [x, y] = P(0, 0, 0.52), r = 0.3 * Math.SQRT2; oval(c, x, y, r, r * K, '#3a1f4d'); oval(c, x, y + 0.03, r * 0.8, r * 0.8 * K, '#5b3470');
    // tower of beams behind the missile
    for (const [p, q] of [[-0.26, -0.1], [-0.1, -0.26]]) line(c, [P(p, q, 0.5), P(p, q, 1.22)], 0.045, DARK[1]); for (let i = 0; i < 4; i++) line(c, [P(-0.26, -0.1, 0.6 + i * 0.18), P(-0.1, -0.26, 0.69 + i * 0.18)], 0.028, DARK[2]);
    if (deep < 10) { c.save(); c.beginPath(); c.rect(x - 2, y - 4, 4, 4); c.ellipse(x, y, r, r * K, 0, 0, Math.PI); c.clip(); for (const [p, q] of Array.from({ length: n }, (_, i) => siloSpot(n, i)).slice(gone).sort((e, f) => e[0] + e[1] - f[0] - f[1])) standing(c, p, q, 0.46 - deep * 0.09, n < 2 ? 0.09 : n < 4 ? 0.078 : 0.066, n < 4 ? 0.8 : 0.7, BLUE.slice(1), ['#ffcf5c', '#d9902a'], ['#4f7fe6', '#2c4ba6']); c.restore(); }
    for (let i = 0; i < 6; i++) { const k = (i / 6) * TAU + 0.3, [p, q] = P(Math.cos(k) * 0.37, Math.sin(k) * 0.37, 0.53); oval(c, p, q, 0.028, 0.022, i % 2 ? '#ffd978' : '#ff7a5c'); }
  };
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
  // ---------------------------------------------------------------- the worlds as planets, for the opening screen
  // Places on a planet are in its radius, from its middle. The stops of the seven stages, and the road through them up to the castle.
  // Everything is written from left to right and shown mirrored: the family reads Hebrew, so every road starts on the right.
  const LANDS = [
    { stops: [[-0.42, 0.7], [0.2, 0.68], [0.64, 0.3], [0.05, 0.16], [-0.58, 0.02], [-0.34, -0.42], [0.2, -0.36]],
      pools: [[-0.8, 0.33, 0.13], [0.42, -0.02, 0.12], [-0.06, -0.12, 0.1], [0.66, -0.36, 0.13], [-0.14, 0.43, 0.09]],
      things: [['house', 2, 0.4, -0.6], ['tree', 1, -0.5, -0.66], ['house', 1, -0.08, -0.52], ['tree', 3, 0.56, -0.62], ['tree', 2, -0.72, -0.28], ['tree', 4, -0.2, -0.13], ['house', 4, 0.8, 0.02], ['tree', 5, 0.24, -0.08], ['house', 3, -0.22, 0.02], ['tree', 0, 0.3, 0.42], ['house', 5, -0.42, 0.42], ['tree', 1, -0.62, 0.36], ['tree', 3, 0.56, 0.68], ['house', 0, -0.06, 0.92], ['tree', 2, 0.24, 0.93]] },
    { stops: [[-0.5, 0.62], [0.03, 0.74], [0.56, 0.5], [0.64, -0.04], [0.1, 0.1], [-0.46, 0], [-0.3, -0.5]],
      pools: [[0.02, 0.42, 0.12], [0.24, -0.34, 0.14], [-0.74, 0.3, 0.1], [-0.72, -0.32, 0.12], [-0.12, -0.2, 0.07]],
      things: [['house', 1, 0.5, -0.56], ['tree', 3, 0.26, -0.6], ['tree', 1, -0.56, -0.68], ['house', 2, 0.68, -0.32], ['tree', 4, 0.42, -0.14], ['tree', 2, -0.72, -0.12], ['house', 3, 0, -0.42], ['tree', 5, 0.86, 0.14], ['house', 4, 0.34, 0.36], ['tree', 0, -0.3, 0.38], ['tree', 3, 0.3, -0.02], ['house', 0, -0.24, 0.94], ['tree', 1, 0.5, 0.82], ['tree', 2, -0.16, 0.32]] },
  ];
  const GLOBE = { x: 0.5, y: 0.555, r: 0.375 }; // the planet inside its square picture
  const stops = (n) => LANDS[n].stops.map(([x, y]) => [GLOBE.x - x * GLOBE.r, GLOBE.y + y * GLOBE.r]);
  function planet(canvas, n) {
    const c = canvas.getContext('2d'), w = canvas.width, before = W, m = -1;
    W = WORLDS[n];
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, w);
    const halo = c.createRadialGradient(w * GLOBE.x, w * GLOBE.y, w * GLOBE.r * 0.9, w * GLOBE.x, w * GLOBE.y, w * GLOBE.r * 1.17), glow = W.night ? '90,200,230' : '255,170,205';
    halo.addColorStop(0, `rgba(${glow},.5)`); halo.addColorStop(1, `rgba(${glow},0)`); c.fillStyle = halo; c.fillRect(0, 0, w, w);
    c.translate(w * GLOBE.x, w * GLOBE.y); c.scale(w * GLOBE.r, w * GLOBE.r);
    const stand = (kind, k, x, y, s, turn) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); if (kind === 'keep') keep(c); else if (kind === 'gate') gate(c, 1); else scenery[kind](c, k); c.restore(); };
    // Houses and trees all around the edge, each standing straight up from the ground under it.
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + 0.1; if (Math.abs(Math.atan2(Math.sin(a - m * 0.1), Math.cos(a - m * 0.1))) < 0.3) continue; stand(i % 5 === 1 || i % 5 === 3 ? 'house' : 'tree', i * 7 % 6, Math.sin(a) * 0.965, -Math.cos(a) * 0.965, 0.15 + (i * 5 % 4) * 0.012, a); }
    c.save(); c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fillStyle = W.floor[0]; c.fill(); c.clip();
    // the paving of the fortress, bent around the ball
    const on = (u, v) => { const x = Math.sin(u) * Math.cos(v), y = Math.sin(v), z = Math.cos(u) * Math.cos(v), t = 0.42, q = y * Math.cos(t) - z * Math.sin(t), b = 0.5 * m; return [x * Math.cos(b) - q * Math.sin(b), x * Math.sin(b) + q * Math.cos(b), y * Math.sin(t) + z * Math.cos(t)]; };
    const d = Math.PI / 15;
    for (let i = -15; i < 15; i++) for (let j = -7; j < 7; j++) { const q = [on(i * d, j * d), on((i + 1) * d, j * d), on((i + 1) * d, (j + 1) * d), on(i * d, (j + 1) * d)]; if (q.some((p) => p[2] < -0.05)) continue; const mid = [0, 1].map((k) => q.reduce((a, p) => a + p[k], 0) / 4); poly(c, q.map((p) => [0, 1].map((k) => mid[k] + (p[k] - mid[k]) * 0.88)), W.tiles[(i * 7 + j * 3 + 300) % 3], 0); }
    for (const [x, y, r] of LANDS[n].pools) { oval(c, x * m, y, r * 1.35 + 0.025, r * 0.8 + 0.025, W.pale[0], m * 0.3); oval(c, x * m, y, r * 1.35, r * 0.8, W.pool[1], m * 0.3); oval(c, x * m + 0.012, y + 0.018, r * 1.25, r * 0.68, W.pool[0], m * 0.3); line(c, [[x * m - r * 0.5, y], [x * m + r * 0.2, y - 0.02]], 0.012, W.pool[2]); }
    // the road
    const all = [[-0.8, 0.6], ...LANDS[n].stops, [0.12, -0.8]].map(([x, y]) => [x * m, y]), road = [];
    for (let i = 0; i < all.length - 1; i++) { const [a, b, e, f] = [all[i - 1] || all[i], all[i], all[i + 1], all[i + 2] || all[i + 1]]; for (let k = 0; k <= 12; k++) { const t = k / 12; road.push([0, 1].map((o) => 0.5 * (2 * b[o] + (e[o] - a[o]) * t + (2 * a[o] - 5 * b[o] + 4 * e[o] - f[o]) * t * t + (3 * b[o] - a[o] - 3 * e[o] + f[o]) * t * t * t))); } }
    line(c, road.map(([x, y]) => [x + 0.015, y + 0.03]), 0.17, `rgba(${W.shade},.4)`); line(c, road, 0.165, W.pale[0]); line(c, road, 0.125, W.path[1]);
    const dark = c.createRadialGradient(-0.35, -0.42, 0.5, -0.2, -0.25, 1.38); dark.addColorStop(0, `rgba(${W.shade},0)`); dark.addColorStop(1, `rgba(${W.night ? '6,3,24' : W.shade},.72)`); c.fillStyle = dark; c.fillRect(-1, -1, 2, 2);
    c.restore();
    for (const [kind, k, x, y] of LANDS[n].things)
      stand(kind, k, x * m, y, 0.135 * (0.7 + 0.45 * Math.sqrt(Math.max(0, 1 - x * x - y * y))), x * m * 0.45);
    stand('gate', 0, -0.8 * m, 0.6, 0.17, -0.3 * m); stand('keep', 0, 0.12 * m, -0.84, 0.21, 0.1 * m);
    W = before;
  }
  // The name of the game in letters of its own: blades and crystals, and the O is a planet with a ring.
  const LETTERS = [
    'M-8 0H82L34 78H88L70 100H-12L38 22H10Z', 'M112-20L125 6V94L112 122L99 94V6Z', 'M146 112V-10L168 0L204 60V6L226-12V112L204 98L168 40V92Z',
    'M292-3A53 53 0 1 0 292 103A53 53 0 1 0 292-3ZM292 21A29 29 0 1 1 292 79A29 29 0 1 1 292 21Z',
    'M388 0H486L472 22H449V92L437 120L425 92V22H402Z', 'M500-12L522 0H540C578 0 594 24 594 50C594 76 578 100 540 100H522L500 114ZM522 22V78H540C562 78 571 66 571 50C571 34 562 22 540 22Z',
  ];
  const ringOf = (half) => `<path d="M${half < 0 ? '222 74A76 20 -19 0 1 362 26' : '222 74A76 20 -19 0 0 362 26'}" fill="none" stroke="#ffe9a8" stroke-width="7" stroke-linecap="round"/>`;
  const all = LETTERS.join('');
  const logo = `<svg viewBox="-20 -28 624 162" aria-hidden="true"><defs>
    <linearGradient id="zt" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="590" y2="60"><stop offset="0" stop-color="#4ff7e3"/><stop offset=".3" stop-color="#5fb4ff"/><stop offset=".52" stop-color="#b48cff"/><stop offset=".76" stop-color="#ff6fcb"/><stop offset="1" stop-color="#ffc35c"/></linearGradient>
    <linearGradient id="zs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>
    <linearGradient id="zg" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="zc"><path clip-rule="evenodd" d="${all}"/></clipPath></defs>
    ${ringOf(-1)}
    <g fill-rule="evenodd" stroke-linejoin="round"><path d="${all}" transform="translate(0 9)" fill="#2b0f63" stroke="#2b0f63" stroke-width="9"/><path d="${all}" fill="url(#zt)" stroke="#fff6ff" stroke-width="3"/></g>
    <g clip-path="url(#zc)"><path d="M-20-28H604V34Q300 62-20 40Z" fill="url(#zs)" opacity=".6"/><rect class="shine" x="-150" y="-30" width="90" height="170" fill="url(#zg)" transform="skewX(-18)"/></g>
    ${ringOf(1)}<circle cx="292" cy="50" r="11" fill="#ffc35c"/><path d="M289 42a11 11 0 0 0-6 13" stroke="#fff6dc" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path class="twinkle" fill="#fff" d="M88-22l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM598 92l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM374 104l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>`;
  // The dark around the planets
  function space(canvas) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height, u = Math.max(w, h); let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = c.createLinearGradient(0, 0, w * 0.3, h); ['#0d0a26', '#1f1447', '#3a1a55'].forEach((col, i) => g.addColorStop(i / 2, col)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (const [x, y, r, col] of [[0.85, 0.25, 0.5, '220,80,150'], [0.12, 0.8, 0.5, '40,130,190'], [0.45, 0.5, 0.4, '120,60,200']]) { const n = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * u); n.addColorStop(0, `rgba(${col},.3)`); n.addColorStop(1, `rgba(${col},0)`); c.fillStyle = n; c.fillRect(0, 0, w, h); }
    for (let i = 0; i < 260; i++) { const r = u * (0.0007 + rnd() ** 3 * 0.0022); oval(c, rnd() * w, rnd() * h, r, r, `rgba(255,250,240,${0.35 + rnd() * 0.6})`); }
  }
  TD.art = { logo, planet, stops, space, setWorld, get world() { return W; }, TAU, K, Z, WALL, STAND, P, HEAD, INK, GOLD, poly, oval, line, sky, fortress, scenery, gate, keep, towers, keg, gear, castShadow, siloSpot };
})();
