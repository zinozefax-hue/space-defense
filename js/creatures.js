// The robots, as real three-dimensional models built from simple solids and lit by the same sun as the fortress.
// A model faces +x, stands on z = 0, and is about 2.5 tall. Every face gets one flat colour by the way it turns to the light.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const TAU = Math.PI * 2, { K } = TD.art;
  const S = 0.72, UP = 1.2; // model size on screen, and how tall one unit of height looks
  const SUN = [-0.36, 0.42, 0.83]; // matches the walls: tops brightest, left sides lit, right sides in shade

  const PINK = ['#e8336d', '#8f1650', '#ff8fab'], CORAL = ['#f2643d', '#9c2f35', '#ffb085'], PLUM = ['#86408f', '#432055', '#c184c4'], ROSE = ['#f26aa5', '#a8357c', '#ffc3da'], CRIM = ['#cc2149', '#6d0f3c', '#f7708a'];
  const BONE = ['#f3dcdc', '#a77f9f', '#fffaf4'], GOLD = ['#efb23c', '#a3652a', '#ffe39a'], NIGHT = ['#4a2350', '#260d2e', '#76477c'], WHITE = ['#fff6f0', '#d9bccb', '#ffffff'], BLACK = ['#1f0a24', '#1f0a24', '#1f0a24'], STEEL = ['#cfc2da', '#7f6a94', '#fbf6ff'], GLOW = ['#62e6ee', '#4fd3e2', '#a8f8f6'], EMBER = ['#ffc247', '#ff9d3a', '#ffe58c'], FIRE = ['#ff9a4d', '#ff7a45', '#ffc46a'];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tones = new Map();
  function tone(cols, light) {
    const step = Math.max(0, Math.min(12, Math.round(light * 12))), key = cols[0] + step;
    if (!tones.has(key)) { const t = step / 12, [a, b, k] = t < 0.55 ? [cols[1], cols[0], t / 0.55] : [cols[0], cols[2], (t - 0.55) / 0.45], A = rgb(a), B = rgb(b); tones.set(key, `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`); }
    return tones.get(key);
  }

  // ---- solids: each adds faces to the list m
  const part = (m) => { m.part = (m.part || 0) + 1; }; // every solid is a part of its own; flat faces belong to the solid before them
  const face = (m, p, cols, two) => m.push({ p, cols, two, part: m.part || 0 });
  // The solid between two rings of points; every face is turned outwards by itself.
  function prism(m, A, B, cols, caps = cols) {
    part(m);
    const all = [...A, ...B], mid = [0, 1, 2].map((q) => all.reduce((s, v) => s + v[q], 0) / all.length);
    const add = (p, col) => {
      const [a, b] = p, d = p[p.length - 1], n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
      face(m, n.reduce((s, v, q) => s + v * (a[q] - mid[q]), 0) < 0 ? [...p].reverse() : p, col);
    };
    for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; add([A[i], A[j], B[j], B[i]], cols); }
    add(A, caps); add(B, caps);
  }
  // A box around its middle. top = how much wider the roof is than the floor, lean = how far the roof is pushed forward.
  function box(m, [x, y, z], [hx, hy, hz], cols, { top = 1, lean = 0, caps } = {}) {
    const ring = (s, dz, dx) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + dx + a * hx * s, y + b * hy * s, z + dz]);
    prism(m, ring(1, -hz, 0), ring(top, hz, lean), cols, caps);
  }
  const outline = (pts, y) => pts.map(([x, z]) => [x, y, z]); // a side view, cut at depth y
  function egg(m, [x, y, z], [rx, ry, rz], cols, { n = 8, k = 5, from = -1, to = 1 } = {}) {
    part(m);
    const a0 = Math.asin(from), a1 = Math.asin(to), at = (i, j) => { const a = a0 + ((a1 - a0) * j) / k, b = (i / n) * TAU; return [x + Math.cos(b) * Math.cos(a) * rx, y + Math.sin(b) * Math.cos(a) * ry, z + Math.sin(a) * rz]; };
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; face(m, to === 1 && j === k - 1 ? q.slice(0, 3) : from === -1 && j === 0 ? [q[0], q[2], q[3]] : q, cols); }
  }
  // A tube from a to b, thick ra at one end and rb at the other. rb = 0 makes a spike.
  function limb(m, a, b, ra, rb, cols, n = 6) {
    part(m);
    const d = [0, 1, 2].map((i) => b[i] - a[i]), l = Math.hypot(...d) || 1, w = d.map((v) => v / l), h = Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    let u = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], ring = (c, r) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return [0, 1, 2].map((q) => c[q] + (u[q] * Math.cos(t) + v[q] * Math.sin(t)) * r); }), A = ring(a, ra), B = ring(b, rb);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(m, rb ? [A[i], A[j], B[j], B[i]] : [A[i], A[j], b], cols); }
    if (ra) face(m, [...A].reverse(), cols); if (rb) face(m, B, cols);
  }
  const chain = (m, pts, r, cols, n = 6) => { for (let i = 1; i < pts.length; i++) limb(m, pts[i - 1], pts[i], r, r * 0.9, cols, n); };
  // Flat things stuck on a surface (lights, screens, wheels) are lifted a little so they are painted after it.
  function lift(m, by, add) { const first = m.length; add(); for (let i = first; i < m.length; i++) m[i].up = (m[i].up || 0) + by; }
  function disc(m, c, look, r, cols, n = 10, up = 0.05) {
    const l = Math.hypot(...look), d = look.map((v) => v / l), h = Math.hypot(d[0], d[1]), u = h < 0.01 ? [1, 0, 0] : [-d[1] / h, d[0] / h, 0], v = h < 0.01 ? [0, Math.sign(d[2]), 0] : [-d[2] * u[1], d[2] * u[0], h];
    lift(m, up, () => face(m, Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [0, 1, 2].map((q) => c[q] + (u[q] * Math.cos(a) + v[q] * Math.sin(a)) * r); }), cols));
  }
  // A camera eye: dark barrel, glowing glass, a glint.
  function lens(m, c, r, glow, look = [1, 0, 0.12], deep = 0.3) {
    const l = Math.hypot(...look), at = (k) => c.map((v, q) => v + (look[q] / l) * r * k);
    limb(m, at(-0.3), at(deep), r * 1.12, r, NIGHT, 10); disc(m, at(deep + 0.02), look, r * 0.78, glow, 10, 0.1); disc(m, at(deep + 0.04), look, r * 0.42, WHITE, 8, 0.12); disc(m, at(deep + 0.06), look, r * 0.24, BLACK, 8, 0.14);
  }
  // A screen face: a dark plate on the front with glowing shapes [middle y, middle z, half width, half height].
  function screen(m, [x, y, z], w, h, glow, marks = [[0, 0, 0.78, 0.36]], up = 0.06) {
    const plate = (a, b, hw, hh, dx, cols, by) => lift(m, by, () => face(m, [[x + dx, y + a - hw, z + b - hh], [x + dx, y + a + hw, z + b - hh], [x + dx, y + a + hw, z + b + hh], [x + dx, y + a - hw, z + b + hh]], cols));
    plate(0, 0, w, h, 0.01, NIGHT, up); for (const [a, b, hw, hh] of marks) plate(a * w, b * h, hw * w, hh * h, 0.02, glow, up + 0.03);
  }
  // Another model inside this one: smaller, turned and moved up
  function place(m, build, p, s, dx, dy, dz, yaw) {
    const inner = [], co = Math.cos(yaw) * s, si = Math.sin(yaw) * s, first = (m.part || 0) + 1; build(inner, p);
    for (const f of inner) m.push({ ...f, part: f.part + first, up: (f.up || 0) * s, p: f.p.map(([x, y, z]) => [x * co - y * si + dx, x * si + y * co + dy, z * s + dz]) });
    m.part = first + (inner.part || 0);
  }
  const crown = (m, [x, y, z], r, n = 6) => { limb(m, [x, y, z], [x, y, z + r * 0.45], r, r * 1.08, GOLD, 8); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, u = x + Math.cos(a) * r * 0.9, v = y + Math.sin(a) * r * 0.9; limb(m, [u, v, z + r * 0.4], [u + Math.cos(a) * r * 0.2, v + Math.sin(a) * r * 0.2, z + r * 1.4], r * 0.3, 0, GOLD, 4); } };
  const flame = (m, [x, y, z], [dx, dy, dz], r, p) => { const l = 1 + Math.sin(p * 3) * 0.3; limb(m, [x, y, z], [x + dx * l, y + dy * l, z + dz * l], r, 0, FIRE, 6); limb(m, [x, y, z], [x + dx * l * 0.5, y + dy * l * 0.5, z + dz * l * 0.5], r * 0.6, 0, WHITE, 5); };

  // Battle robot: walks on two legs, a cannon for an arm and a shield
  function soldier(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.06;
    for (const k of [-1, 1]) { const x = s * k * 0.4, up = Math.max(0, c * k) * 0.22, knee = [x * 0.55 + 0.12, k * 0.24, 0.5 + up * 0.6]; limb(m, [0, k * 0.22, 0.88 + b], knee, 0.12, 0.12, STEEL); egg(m, knee, [0.15, 0.13, 0.15], PINK, { n: 6, k: 4 }); limb(m, knee, [x, k * 0.24, 0.18 + up], 0.12, 0.16, STEEL); box(m, [x + 0.08, k * 0.24, 0.1 + up], [0.27, 0.16, 0.1], PLUM, { top: 0.75 }); }
    box(m, [0, 0, 0.9 + b], [0.2, 0.3, 0.09], NIGHT); box(m, [0, 0, 1.22 + b], [0.25, 0.33, 0.25], PINK, { top: 1.28 });
    box(m, [-0.42, 0, 1.3 + b], [0.13, 0.26, 0.24], PLUM); for (const k of [-1, 1]) limb(m, [-0.44, k * 0.14, 1.1 + b], [-0.48, k * 0.14, 0.94 + b], 0.08, 0.11, NIGHT);
    limb(m, [0.24, 0, 1.24 + b], [0.35, 0, 1.25 + b], 0.17, 0.15, GOLD, 8); disc(m, [0.36, 0, 1.25 + b], [1, 0, 0.1], 0.11, GLOW, 8, 0.08);
    for (const k of [-1, 1]) box(m, [0, k * 0.52, 1.46 + b], [0.22, 0.17, 0.15], PINK, { top: 0.7 });
    limb(m, [0, -0.54, 1.38 + b], [0.02, -0.58, 1.08 + b], 0.09, 0.09, STEEL); limb(m, [-0.12, -0.58, 1.05 + b], [0.42, -0.58, 1.08 + b], 0.17, 0.15, PLUM, 8); limb(m, [0.4, -0.58, 1.08 + b], [0.72, -0.58, 1.1 + b], 0.1, 0.09, NIGHT, 7); limb(m, [0.7, -0.58, 1.1 + b], [0.8, -0.58, 1.1 + b], 0.13, 0.13, GOLD, 7); disc(m, [0.81, -0.58, 1.1 + b], [1, 0, 0], 0.08, GLOW, 7, 0.06);
    limb(m, [0, 0.54, 1.38 + b], [0.08, 0.6, 1.08 + b], 0.09, 0.09, STEEL); limb(m, [0.08, 0.6, 1.08 + b], [0.32, 0.62, 1.05 + b], 0.09, 0.09, STEEL); limb(m, [0.3, 0.64, 1.04 + b], [0.36, 0.74, 1.05 + b], 0.4, 0.36, GOLD, 6); limb(m, [0.36, 0.74, 1.05 + b], [0.39, 0.79, 1.06 + b], 0.27, 0.22, PLUM, 6);
    limb(m, [0, 0, 1.46 + b], [0, 0, 1.62 + b], 0.13, 0.13, NIGHT); box(m, [0.02, 0, 1.88 + b], [0.32, 0.38, 0.27], PINK, { top: 0.86 }); screen(m, [0.33, 0, 1.87 + b], 0.31, 0.14, GLOW);
    for (const k of [-1, 1]) limb(m, [0, k * 0.34, 1.86 + b], [0, k * 0.47, 1.86 + b], 0.13, 0.11, STEEL, 8); limb(m, [-0.1, 0.18, 2.12 + b], [-0.14, 0.2, 2.5 + b], 0.035, 0.025, NIGHT, 4); egg(m, [-0.14, 0.2, 2.55 + b], [0.085, 0.085, 0.085], GOLD, { n: 6, k: 4 });
  }
  // Racer: one big wheel, leaning into the speed
  function racer(m, p) {
    const z = 0.66, b = Math.abs(Math.sin(p)) * 0.04;
    limb(m, [0, -0.17, z], [0, 0.17, z], 0.64, 0.64, NIGHT, 16);
    for (let i = 0; i < 10; i++) { const a = -p + (i / 10) * TAU, x = Math.cos(a), h = Math.sin(a); limb(m, [x * 0.6, 0, z + h * 0.6], [x * 0.71, 0, z + h * 0.71], 0.13, 0.1, PLUM, 4); }
    for (const k of [-1, 1]) { disc(m, [0, k * 0.18, z], [0, k, 0], 0.46, CORAL, 12, 0.02); for (let i = 0; i < 4; i++) { const a = -p + (i / 4) * TAU, at = (r, t) => [Math.cos(a + t) * r, k * 0.19, z + Math.sin(a + t) * r]; lift(m, 0.05, () => face(m, [at(0.16, -0.4), at(0.4, -0.2), at(0.4, 0.2), at(0.16, 0.4)], NIGHT, true)); } disc(m, [0, k * 0.2, z], [0, k, 0], 0.13, GOLD, 8, 0.08); chain(m, [[0, k * 0.27, z], [-0.1, k * 0.3, 1.0], [-0.05, k * 0.26, 1.42 + b]], 0.08, STEEL); }
    box(m, [0, 0, 1.55 + b], [0.5, 0.33, 0.2], CORAL, { top: 0.8, lean: 0.06 }); box(m, [0.6, 0, 1.47 + b], [0.12, 0.38, 0.1], NIGHT); for (const k of [-1, 1]) disc(m, [0.73, k * 0.24, 1.48 + b], [1, 0, 0], 0.075, EMBER, 7);
    box(m, [0.18, 0, 1.9 + b], [0.27, 0.27, 0.17], CORAL, { top: 0.85, lean: 0.05 }); screen(m, [0.47, 0, 1.9 + b], 0.23, 0.11, GLOW, [[-0.45, 0, 0.3, 0.55], [0.45, 0, 0.3, 0.55]]);
    for (const k of [-1, 1]) limb(m, [-0.42, k * 0.22, 1.7 + b], [-0.56, k * 0.22, 1.98 + b], 0.05, 0.05, NIGHT, 5); box(m, [-0.6, 0, 2.02 + b], [0.17, 0.46, 0.045], GOLD, { lean: -0.04 }); limb(m, [0.1, -0.16, 2.06 + b], [0.02, -0.16, 2.4 + b], 0.03, 0.02, NIGHT, 4);
    limb(m, [-0.45, 0, 1.52 + b], [-0.66, 0, 1.52 + b], 0.15, 0.19, NIGHT, 8); flame(m, [-0.66, 0, 1.52 + b], [-0.42, 0, 0], 0.14, p);
  }
  // Heavy robot: a stomping boiler on thick legs, one glowing eye, a spinning drill and a crushing claw
  function heavy(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.05;
    for (const k of [-1, 1]) { const x = s * k * 0.24, up = Math.max(0, c * k) * 0.14; limb(m, [0, k * 0.36, 0.72 + b], [x * 0.6 + 0.06, k * 0.4, 0.44 + up * 0.7], 0.17, 0.17, STEEL, 7); limb(m, [x * 0.6 + 0.06, k * 0.4, 0.48 + up * 0.7], [x, k * 0.42, 0.16 + up], 0.2, 0.29, PLUM, 7); box(m, [x + 0.08, k * 0.42, 0.1 + up], [0.38, 0.27, 0.1], NIGHT, { top: 0.8 }); }
    limb(m, [0, 0, 0.6 + b], [0, 0, 0.84 + b], 0.42, 0.68, NIGHT, 10); limb(m, [0, 0, 0.84 + b], [0, 0, 1.3 + b], 0.72, 0.84, PLUM, 10); limb(m, [0, 0, 1.3 + b], [0, 0, 1.4 + b], 0.88, 0.88, GOLD, 10); limb(m, [0, 0, 1.4 + b], [0, 0, 1.76 + b], 0.82, 0.5, PLUM, 10); limb(m, [0, 0, 1.76 + b], [0, 0, 1.86 + b], 0.34, 0.3, GOLD, 8);
    lens(m, [0.74, 0, 1.14 + b], 0.36, EMBER, [1, 0, 0.08]); for (const k of [-1, 1]) disc(m, [0.72, k * 0.36, 1.58 + b], [0.8, k * 0.4, 0.5], 0.07, GLOW, 7, 0.12);
    for (const k of [-1, 1]) { limb(m, [-0.72, k * 0.3, 0.9 + b], [-0.72, k * 0.3, 1.7 + b], 0.2, 0.2, STEEL, 8); limb(m, [-0.72, k * 0.3, 1.7 + b], [-0.72, k * 0.3, 1.84 + b], 0.13, 0.13, NIGHT, 7); limb(m, [-0.72, k * 0.3, 1.2 + b], [-0.72, k * 0.3, 1.32 + b], 0.22, 0.22, GOLD, 8); egg(m, [0, k * 0.96, 1.46 + b], [0.36, 0.3, 0.32], PLUM, { n: 8, k: 5 }); limb(m, [0, k * 1.0, 1.7 + b], [0, k * 1.08, 1.96 + b], 0.1, 0, BONE, 5); }
    // the drill
    limb(m, [0, -1.02, 1.3 + b], [0.12, -1.06, 0.98 + b], 0.15, 0.15, STEEL, 7); limb(m, [-0.08, -1.06, 0.92 + b], [0.42, -1.06, 0.92 + b], 0.26, 0.32, PLUM, 9); limb(m, [0.4, -1.06, 0.92 + b], [0.5, -1.06, 0.92 + b], 0.37, 0.37, GOLD, 9); part(m);
    const at = (j, i) => { const a = p + (i / 6) * TAU + j * 0.5, r = 0.33 * (1 - j / 5); return [0.5 + j * 0.2, -1.06 + Math.cos(a) * r, 0.92 + b + Math.sin(a) * r]; };
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) face(m, j === 4 ? [at(j, i), at(j, i + 1), at(5, 0)] : [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)], i % 2 ? STEEL : NIGHT);
    // the claw
    const open = 0.1 + Math.abs(s) * 0.14; limb(m, [0, 1.02, 1.3 + b], [0.14, 1.08, 0.98 + b], 0.15, 0.15, STEEL, 7); limb(m, [0, 1.08, 0.92 + b], [0.5, 1.08, 0.9 + b], 0.24, 0.3, PLUM, 9); limb(m, [0.48, 1.08, 0.9 + b], [0.58, 1.08, 0.9 + b], 0.33, 0.33, GOLD, 9);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5, y = Math.cos(a), z = Math.sin(a), q = 0.2 + open; limb(m, [0.56, 1.08 + y * 0.2, 0.9 + b + z * 0.2], [0.82, 1.08 + y * q, 0.9 + b + z * q], 0.1, 0.09, NIGHT, 5); limb(m, [0.8, 1.08 + y * q, 0.9 + b + z * q], [1.14, 1.08 + y * open * 0.4, 0.9 + b + z * open * 0.4], 0.1, 0, STEEL, 5); }
  }
  // Little ball robot: one eye, two quick feet. Without feet it sits in the basket of the carrier.
  function ball(m, p, feet = true) {
    const z = feet ? 0.92 + Math.abs(Math.cos(p)) * 0.05 : 0.6;
    if (feet) for (const k of [-1, 1]) { const x = Math.sin(p) * k * 0.3, up = Math.max(0, Math.cos(p) * k) * 0.16; limb(m, [0, k * 0.28, 0.5], [x, k * 0.32, 0.14 + up], 0.1, 0.1, STEEL); box(m, [x + 0.07, k * 0.32, 0.08 + up], [0.25, 0.17, 0.08], NIGHT, { top: 0.75 }); }
    egg(m, [0, 0, z], [0.6, 0.6, 0.56], ROSE, { n: 10, k: 6 }); limb(m, [0, 0, z - 0.06], [0, 0, z + 0.06], 0.635, 0.635, BONE, 12);
    lens(m, [0.52, 0, z + 0.08], 0.29, GLOW, [1, 0, 0.16]);
    for (const k of [-1, 1]) limb(m, [0, k * 0.54, z], [0, k * 0.72, z], 0.19, 0.14, GOLD, 8);
    limb(m, [-0.05, 0, z + 0.5], [-0.1, 0, z + 0.8], 0.04, 0.03, NIGHT, 4); egg(m, [-0.1, 0, z + 0.86], [0.1, 0.1, 0.1], GOLD, { n: 6, k: 4 });
  }
  // Carrier: a strong walker with a basket, and three ball robots riding in it. They jump out when it breaks.
  function carrier(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.06;
    for (const k of [-1, 1]) { const x = s * k * 0.34, up = Math.max(0, c * k) * 0.18, knee = [x * 0.5 + 0.12, k * 0.36, 0.46 + up * 0.6]; limb(m, [0, k * 0.32, 0.78 + b], knee, 0.14, 0.14, STEEL); limb(m, knee, [x, k * 0.38, 0.16 + up], 0.15, 0.21, CORAL, 7); box(m, [x + 0.09, k * 0.38, 0.1 + up], [0.32, 0.21, 0.1], NIGHT, { top: 0.75 }); }
    box(m, [0, 0, 0.8 + b], [0.4, 0.46, 0.08], NIGHT); box(m, [0, 0, 1.14 + b], [0.56, 0.6, 0.27], CORAL, { top: 1.25 }); box(m, [0, 0, 1.45 + b], [0.76, 0.81, 0.06], GOLD, { caps: NIGHT });
    screen(m, [0.72, 0, 1.15 + b], 0.42, 0.15, GLOW, [[0, 0, 0.8, 0.42]], 0.14);
    for (const k of [-1, 1]) { const w = -s * k * 0.16; egg(m, [0, k * 0.8, 1.22 + b], [0.2, 0.17, 0.2], GOLD, { n: 8, k: 4 }); limb(m, [0, k * 0.86, 1.16 + b], [w + 0.06, k * 0.94, 0.84 + b], 0.09, 0.09, STEEL); limb(m, [w + 0.06, k * 0.94, 0.86 + b], [w + 0.4, k * 0.9, 0.74 + b], 0.13, 0.17, CORAL, 7); limb(m, [w + 0.4, k * 0.9, 0.74 + b], [w + 0.52, k * 0.9, 0.72 + b], 0.13, 0.1, NIGHT, 6); }
    [[-0.36, 0], [0.24, -0.38], [0.24, 0.38]].forEach(([x, y], i) => place(m, (q, t) => ball(q, t, false), p, 0.6, x, y, 1.4 + b + Math.abs(Math.sin(p + i * 2.1)) * 0.07, Math.sin(p + i * 1.7) * 0.25));
  }
  // Quadcopter with a camera eye
  function copter(m, p) {
    for (const [x, y] of [[0.8, 0.8], [0.8, -0.8], [-0.8, 0.8], [-0.8, -0.8]]) {
      limb(m, [x * 0.4, y * 0.4, 0.92], [x, y, 1.08], 0.09, 0.07, STEEL, 5); limb(m, [x, y, 0.94], [x, y, 1.2], 0.13, 0.1, NIGHT, 7); disc(m, [x, y, 1.27], [0, 0, 1], 0.07, GOLD, 6, 0.08);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, d = TAU / 10, at = (t, z) => [x + Math.cos(t) * 0.52, y + Math.sin(t) * 0.52, z]; face(m, [at(a, 1.12), at(a + d, 1.12), at(a + d, 1.24), at(a, 1.24)], CRIM, true); }
      for (let i = 0; i < 3; i++) { const a = p * (x * y > 0 ? 1 : -1) + (i / 3) * TAU, e = (t, r) => [x + Math.cos(t) * r, y + Math.sin(t) * r, 1.21]; face(m, [[x, y, 1.21], e(a - 0.16, 0.48), e(a + 0.16, 0.48)], BONE, true); }
    }
    limb(m, [0, 0, 0.58], [0, 0, 0.86], 0.38, 0.6, CRIM, 8); limb(m, [0, 0, 0.86], [0, 0, 0.94], 0.64, 0.64, NIGHT, 8); limb(m, [0, 0, 0.94], [0, 0, 1.18], 0.58, 0.32, CRIM, 8); limb(m, [0, 0, 1.18], [0, 0, 1.26], 0.2, 0.16, GOLD, 8);
    lens(m, [0.46, 0, 0.78], 0.26, EMBER, [1, 0, 0]); for (const k of [-1, 1]) { chain(m, [[0, k * 0.3, 0.62], [0.02, k * 0.46, 0.3]], 0.05, STEEL, 5); limb(m, [-0.3, k * 0.47, 0.26], [0.36, k * 0.47, 0.26], 0.05, 0.05, NIGHT, 5); } limb(m, [0.1, 0, 0.56], [0.5, 0, 0.44], 0.08, 0.06, NIGHT, 6);
  }
  // Rocket robot: flies standing up, on two big shoulder engines and a small one below
  function rocketeer(m, p) {
    const z = Math.sin(p) * 0.05, w = Math.cos(p) * 0.04;
    flame(m, [-0.04, 0, 0.42 + z], [-0.16, 0, -0.4], 0.14, p + 1); limb(m, [-0.04, 0, 0.42 + z], [0, 0, 0.6 + z], 0.21, 0.14, NIGHT, 8); limb(m, [0, 0, 0.58 + z], [0, 0, 0.84 + z], 0.2, 0.28, STEEL, 8);
    limb(m, [0, 0, 0.84 + z], [0.03, 0, 1.3 + z], 0.3, 0.46, WHITE, 8); limb(m, [0.03, 0, 1.3 + z], [0.03, 0, 1.4 + z], 0.48, 0.3, GOLD, 8); limb(m, [0.32, 0, 1.12 + z], [0.46, 0, 1.13 + z], 0.17, 0.14, ROSE, 8); disc(m, [0.47, 0, 1.13 + z], [1, 0, 0.05], 0.1, EMBER, 8, 0.08);
    for (const k of [-1, 1]) {
      const y = k * 0.86, e = z + w * k;
      limb(m, [-0.02, k * 0.36, 1.2 + z], [-0.1, k * 0.66, 1.2 + e], 0.11, 0.11, STEEL, 6);
      flame(m, [-0.16, y, 0.7 + e], [-0.24, 0, -0.62], 0.21, p + k); limb(m, [-0.16, y, 0.68 + e], [-0.14, y, 0.84 + e], 0.28, 0.2, NIGHT, 9); limb(m, [-0.14, y, 0.84 + e], [-0.08, y, 1.4 + e], 0.28, 0.32, ROSE, 9); limb(m, [-0.08, y, 1.38 + e], [-0.07, y, 1.48 + e], 0.35, 0.35, GOLD, 9); limb(m, [-0.07, y, 1.48 + e], [-0.03, y, 1.82 + e], 0.3, 0.06, ROSE, 9);
      const fin = [[-0.36, 1.3 + e], [-0.4, 0.84 + e], [-0.78, 0.66 + e], [-0.66, 1.0 + e]]; prism(m, outline(fin, y - 0.035), outline(fin, y + 0.035), PLUM);
      limb(m, [0.1, k * 0.44, 1.14 + z], [0.36, k * 0.54, 0.92 + z], 0.08, 0.08, STEEL, 6); limb(m, [0.34, k * 0.54, 0.92 + z], [0.72, k * 0.46, 0.94 + z], 0.13, 0.11, WHITE, 7); limb(m, [0.7, k * 0.46, 0.94 + z], [0.84, k * 0.44, 0.94 + z], 0.08, 0.08, NIGHT, 6);
    }
    limb(m, [0.04, 0, 1.38 + z], [0.04, 0, 1.5 + z], 0.13, 0.13, NIGHT, 6); box(m, [0.08, 0, 1.72 + z], [0.29, 0.34, 0.22], WHITE, { top: 0.84 }); screen(m, [0.37, 0, 1.71 + z], 0.28, 0.12, GLOW, [[0, 0, 0.8, 0.42]], 0.1);
    const crest = [[0.26, 1.92 + z], [-0.24, 1.92 + z], [-0.36, 2.16 + z], [-0.06, 2.12 + z]]; prism(m, outline(crest, -0.05), outline(crest, 0.05), ROSE);
  }
  // First boss: a walking iron giant
  function giant(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.05;
    for (const k of [-1, 1]) { const x = s * k * 0.28, up = Math.max(0, c * k) * 0.16, knee = [x * 0.5 + 0.14, k * 0.42, 0.52 + up * 0.6]; limb(m, [0, k * 0.36, 0.86 + b], knee, 0.2, 0.19, STEEL, 7); limb(m, knee, [x, k * 0.44, 0.16 + up], 0.2, 0.27, CRIM, 7); box(m, [x + 0.1, k * 0.44, 0.12 + up], [0.42, 0.28, 0.12], NIGHT, { top: 0.75 }); }
    box(m, [0, 0, 0.88 + b], [0.3, 0.46, 0.12], NIGHT); box(m, [0, 0, 1.06 + b], [0.36, 0.5, 0.08], GOLD); box(m, [0, 0, 1.48 + b], [0.42, 0.56, 0.36], CRIM, { top: 1.36, lean: 0.04 });
    limb(m, [0.4, 0, 1.44 + b], [0.62, 0, 1.46 + b], 0.29, 0.25, GOLD, 10); disc(m, [0.63, 0, 1.46 + b], [1, 0, 0.08], 0.19, EMBER, 10, 0.1); disc(m, [0.64, 0, 1.46 + b], [1, 0, 0.08], 0.09, WHITE, 8, 0.13);
    for (const k of [-1, 1]) {
      const w = -s * k * 0.24; egg(m, [0, k * 0.98, 1.78 + b], [0.42, 0.36, 0.36], CRIM, { n: 9, k: 5 }); for (const [x, h] of [[0.2, 0.3], [-0.2, 0.3], [0, 0.4]]) limb(m, [x, k * 1.05, 2.0 + b], [x * 1.6, k * 1.2, 2.06 + h + b], 0.11, 0, BONE, 5);
      limb(m, [0, k * 1.06, 1.56 + b], [w * 0.5, k * 1.14, 1.2 + b], 0.14, 0.14, STEEL, 7); limb(m, [w * 0.5, k * 1.14, 1.22 + b], [w + 0.14, k * 1.12, 0.74 + b], 0.2, 0.32, CRIM, 8); limb(m, [w + 0.14, k * 1.12, 0.76 + b], [w + 0.16, k * 1.12, 0.68 + b], 0.35, 0.35, GOLD, 8); box(m, [w + 0.2, k * 1.12, 0.5 + b], [0.28, 0.25, 0.18], NIGHT, { top: 1.1 });
      limb(m, [-0.5, k * 0.36, 1.5 + b], [-0.58, k * 0.36, 2.3 + b], 0.13, 0.13, STEEL, 7); limb(m, [-0.58, k * 0.36, 2.26 + b], [-0.59, k * 0.36, 2.38 + b], 0.17, 0.17, NIGHT, 7); const t = ((p / TAU + (k + 1) * 0.25) % 1), q = 0.08 + Math.sin(t * Math.PI) * 0.1; egg(m, [-0.6 - t * 0.2, k * 0.36, 2.46 + t * 0.4 + b], [q, q, q], BONE, { n: 6, k: 4 });
    }
    limb(m, [0.1, 0, 1.8 + b], [0.12, 0, 1.96 + b], 0.22, 0.2, NIGHT, 7); box(m, [0.16, 0, 2.12 + b], [0.31, 0.34, 0.2], CRIM, { top: 0.9 }); screen(m, [0.46, 0, 2.13 + b], 0.29, 0.12, EMBER, [[-0.5, 0.05, 0.32, 0.5], [0.5, 0.05, 0.32, 0.5]], 0.1); crown(m, [0.16, 0, 2.31 + b], 0.27);
  }
  // Last boss: a flying robot factory
  function factory(m, p) {
    limb(m, [0, 0, 0.1], [0, 0, 0.55], 0.5, 1.0, PLUM, 12); limb(m, [0, 0, 0.55], [0, 0, 0.74], 1.38, 1.45, CRIM, 16); limb(m, [0, 0, 0.74], [0, 0, 0.9], 1.45, 1.05, CRIM, 16); limb(m, [0, 0, 0.88], [0, 0, 1.02], 0.92, 0.88, STEEL, 12);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, d = [Math.cos(a), Math.sin(a), 0]; disc(m, [d[0] * 1.43, d[1] * 1.43, 0.65], d, 0.085, (i + Math.floor((p / TAU) * 6)) % 3 ? GOLD : GLOW, 7, 0.06); }
    for (const [a, h] of [[2.3, 0.55], [-2.3, 0.55], [Math.PI, 0.85]]) { const x = Math.cos(a) * 0.68, y = Math.sin(a) * 0.68; limb(m, [x, y, 0.95], [x, y, 1.2 + h], 0.19, 0.15, STEEL, 8); limb(m, [x, y, 1.16 + h], [x, y, 1.32 + h], 0.2, 0.2, CRIM, 8); disc(m, [x, y, 1.33 + h], [0, 0, 1], 0.13, NIGHT, 8); }
    limb(m, [0.1, 0, 1.0], [0.1, 0, 1.1], 0.5, 0.46, NIGHT, 10); box(m, [0.1, 0, 1.45], [0.5, 0.52, 0.36], ROSE, { top: 0.86 }); lens(m, [0.56, 0, 1.45], 0.31, EMBER, [1, 0, 0.18]); for (const k of [-1, 1]) limb(m, [0.1, k * 0.46, 1.45], [0.1, k * 0.64, 1.45], 0.2, 0.17, GOLD, 8); crown(m, [0.1, 0, 1.8], 0.36, 7);
    for (const k of [-1, 1]) { limb(m, [0.72, k * 0.72, 0.86], [0.76, k * 0.76, 1.04], 0.2, 0.17, PLUM, 8); limb(m, [0.72, k * 0.74, 1.02], [1.36, k * 0.86, 1.1], 0.08, 0.07, NIGHT, 6); limb(m, [1.32, k * 0.85, 1.09], [1.45, k * 0.875, 1.11], 0.11, 0.11, GOLD, 6); }
    for (const a of [0.6, -0.6, 2.5, -2.5]) { const x = Math.cos(a) * 1.02, y = Math.sin(a) * 1.02; limb(m, [x, y, 0.56], [x, y, 0.34], 0.2, 0.25, NIGHT, 8); flame(m, [x, y, 0.34], [0, 0, -0.42], 0.19, p + a); }
  }

  // Paints faces after `turn` has moved each point. Far faces first, faces turned away are skipped.
  function paint(c, faces, turn) {
    const out = [];
    for (const f of faces) {
      const q = f.p.map(turn), [a, b] = q, d = q[q.length - 1];
      let n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
      const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
      if ((n[0] + n[1]) * 0.604 + n[2] * K < 0) { if (!f.two) continue; n = n.map((v) => -v); }
      let far = 0; for (const v of q) far += (v[0] + v[1]) * 0.604 + v[2] * K;
      far = far / q.length + (f.up || 0);
      out.push([far, q.map(([x, y, z]) => [(x - y) * S, ((x + y) * K - z * UP) * S]), tone(f.cols, 0.42 + 0.58 * (n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]))]);
    }
    out.sort((a, b) => a[0] - b[0]); c.lineWidth = 0.012; c.lineJoin = 'round';
    for (const [, q, col] of out) { c.beginPath(); for (const [x, y] of q) c.lineTo(x, y); c.closePath(); c.fillStyle = c.strokeStyle = col; c.fill(); c.stroke(); }
  }
  const facing = (angle) => { const co = Math.cos(angle), si = Math.sin(angle); return ([x, y, z]) => [x * co - y * si, x * si + y * co, z]; };
  // Tumbling: first facing `yaw`, then turned by `a` around the axis [ax, ay, az]
  function tumbling(yaw, [ax, ay, az], a) {
    const first = facing(yaw), co = Math.cos(a), si = Math.sin(a), k = 1 - co;
    return (v) => { const [x, y, z] = first(v), d = (ax * x + ay * y + az * z) * k; return [x * co + (ay * z - az * y) * si + ax * d, y * co + (az * x - ax * z) * si + ay * d, z * co + (ax * y - ay * x) * si + az * d]; };
  }
  // Takes a model apart into at most `most` pieces, biggest first. Small parts stay on the big piece nearest to them.
  function takeApart(build, most) {
    const m = [], parts = new Map(); build(m, 0.9);
    for (const f of m) { if (!parts.has(f.part)) parts.set(f.part, []); parts.get(f.part).push(f); }
    const measure = (faces) => { const pts = faces.flatMap((q) => q.p), lo = [0, 1, 2].map((q) => Math.min(...pts.map((v) => v[q]))), hi = [0, 1, 2].map((q) => Math.max(...pts.map((v) => v[q]))); return { faces, at: lo.map((v, q) => (v + hi[q]) / 2), size: Math.hypot(...lo.map((v, q) => hi[q] - v)) / 2 }; };
    const all = [...parts.values()].map(measure).sort((a, b) => b.size - a.size), big = all.slice(0, most), far = (a, b) => Math.hypot(...a.at.map((v, q) => v - b.at[q]));
    for (const small of all.slice(most)) { const home = big.reduce((a, b) => (far(small, b) < far(small, a) ? b : a)); (home.extra ??= []).push(...small.faces); }
    return big.map((b, id) => { const { faces, at, size } = measure([...b.faces, ...(b.extra || [])]); const t = id * 2.4, h = Math.sin(id * 1.7) * 0.4; return { id, at, size, axis: [Math.cos(t) * Math.sqrt(1 - h * h), Math.sin(t) * Math.sqrt(1 - h * h), h], faces: faces.map((q) => ({ ...q, p: q.p.map((v) => v.map((n, i) => n - at[i])) })) }; });
  }
  function shine(c, light, tall) { const y = -tall * 0.5 * UP * S, r = 1.55, g = c.createRadialGradient(0, y, 0.2, 0, y, r); g.addColorStop(0, `rgba(${light},.5)`); g.addColorStop(1, `rgba(${light},0)`); c.fillStyle = g; c.fillRect(-r, y - r, r * 2, r * 2); }
  const robot = (build, scrap, tall, most = 9, light = '') => { let pieces; return { goo: scrap, top: tall * UP * S, draw: (c, p, angle) => { if (light) shine(c, light, tall); const m = []; build(m, p); paint(c, m, facing(angle)); }, get pieces() { return (pieces ??= takeApart(build, most)); } }; }; // scrap = the colour of the small splinters, light = the glow around it
  TD.art.creatures = {
    grunt: robot(soldier, PINK[0], 2.6), scout: robot(racer, CORAL[0], 2.25), tank: robot(heavy, PLUM[2], 2.1, 11), crusher: robot(giant, CRIM[0], 2.8, 20),
    blob: robot(carrier, CORAL[0], 2.4, 14), mini: robot(ball, ROSE[0], 1.8, 6), drone: robot(copter, CRIM[2], 1.45), manta: robot(rocketeer, ROSE[0], 2.2, 11), mothership: robot(factory, CRIM[2], 2.4, 20),
  };
  TD.art.solids = { face, part, egg, limb, chain, disc, lift, place, creature: robot };
  TD.art.robotParts = { paint, tumbling, S, UP };
})();
