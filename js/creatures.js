// The creatures, as real three-dimensional models built from simple solids and lit by the same sun as the fortress.
// A model faces +x, stands on z = 0, and is about 2.5 tall. Every face gets one flat colour by the way it turns to the light.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const TAU = Math.PI * 2, { K } = TD.art;
  const S = 0.72, UP = 1.2; // model size on screen, and how tall one unit of height looks
  const SUN = [-0.36, 0.42, 0.83]; // matches the walls: tops brightest, left sides lit, right sides in shade

  const PINK = ['#e8336d', '#8f1650', '#ff8fab'], CORAL = ['#f2643d', '#9c2f35', '#ffb085'], PLUM = ['#86408f', '#432055', '#c184c4'], ROSE = ['#f26aa5', '#a8357c', '#ffc3da'], CRIM = ['#cc2149', '#6d0f3c', '#f7708a'];
  const BONE = ['#f3dcdc', '#a77f9f', '#fffaf4'], GOLD = ['#efb23c', '#a3652a', '#ffe39a'], NIGHT = ['#4a2350', '#260d2e', '#76477c'], WHITE = ['#fff6f0', '#d9bccb', '#ffffff'], BLACK = ['#1f0a24', '#1f0a24', '#1f0a24'], VIOLET = ['#7a2a9a', '#5a1a78', '#a45cc4'];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tones = new Map();
  function tone(cols, light) {
    const step = Math.max(0, Math.min(12, Math.round(light * 12))), key = cols[0] + step;
    if (!tones.has(key)) { const t = step / 12, [a, b, k] = t < 0.55 ? [cols[1], cols[0], t / 0.55] : [cols[0], cols[2], (t - 0.55) / 0.45], A = rgb(a), B = rgb(b); tones.set(key, `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`); }
    return tones.get(key);
  }

  // ---- solids: each adds faces to the list m
  const face = (m, p, cols, two) => m.push({ p, cols, two });
  // A faceted egg. from/to cut it by height (-1 bottom .. 1 top), for shells and domes.
  function egg(m, [x, y, z], [rx, ry, rz], cols, { n = 10, k = 6, from = -1, to = 1, alt } = {}) {
    const a0 = Math.asin(from), a1 = Math.asin(to), at = (i, j) => { const a = a0 + ((a1 - a0) * j) / k, b = (i / n) * TAU; return [x + Math.cos(b) * Math.cos(a) * rx, y + Math.sin(b) * Math.cos(a) * ry, z + Math.sin(a) * rz]; };
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const c = alt && (i + j) % 2 ? alt : cols; const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; face(m, to === 1 && j === k - 1 ? q.slice(0, 3) : from === -1 && j === 0 ? [q[0], q[2], q[3]] : q, c); }
  }
  // A limb from a to b, thick ra at one end and rb at the other. rb = 0 makes a spike.
  function limb(m, a, b, ra, rb, cols, n = 6) {
    const d = [0, 1, 2].map((i) => b[i] - a[i]), l = Math.hypot(...d) || 1, w = d.map((v) => v / l), h = Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    let u = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], ring = (c, r) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return [0, 1, 2].map((q) => c[q] + (u[q] * Math.cos(t) + v[q] * Math.sin(t)) * r); }), A = ring(a, ra), B = ring(b, rb);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(m, rb ? [A[i], A[j], B[j], B[i]] : [A[i], A[j], b], cols); }
    if (ra) face(m, [...A].reverse(), cols); if (rb) face(m, B, cols);
  }
  const chain = (m, pts, r, cols, n = 6) => { for (let i = 1; i < pts.length; i++) limb(m, pts[i - 1], pts[i], r, r * 0.86, cols, n); };
  // An eye looking along (dx, dy, dz): a white ball with flat iris, pupil and glint on it, always painted in that order.
  function eye(m, ball, r, iris = VIOLET, look = [0.93, 0, 0.3]) {
    const l = Math.hypot(...look), d = look.map((v) => v / l), h = Math.hypot(d[0], d[1]), u = [-d[1] / h, d[0] / h, 0], v = [-d[2] * u[1], d[2] * u[0], h], first = m.length;
    const disc = (out, size, cols, n, side = 0, up = 0) => face(m, Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, a = (Math.cos(t) * size + side) * r, b = (Math.sin(t) * size + up) * r; return [0, 1, 2].map((q) => ball[q] + d[q] * r * out + u[q] * a + v[q] * b); }), cols);
    egg(m, ball, [r, r, r], WHITE, { n: 10, k: 6 }); const white = m.length;
    disc(0.8, 0.6, iris, 12); disc(0.88, 0.36, BLACK, 10); disc(0.93, 0.14, WHITE, 6, 0.16, 0.2);
    for (let i = first; i < m.length; i++) { m[i].ball = ball; m[i].lift = r * (0.9 + Math.max(0, i - white + 1) * 0.02); }
  }

  function warrior(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.06;
    for (const k of [-1, 1]) { const x = s * k * 0.42, up = Math.max(0, c * k) * 0.22; limb(m, [0, k * 0.2, 0.85], [x * 0.6 + 0.1, k * 0.23, 0.48 + up * 0.5], 0.17, 0.14, PINK); limb(m, [x * 0.6 + 0.1, k * 0.23, 0.48 + up * 0.5], [x, k * 0.23, 0.12 + up], 0.14, 0.11, PINK); egg(m, [x + 0.09, k * 0.23, 0.1 + up], [0.25, 0.14, 0.11], NIGHT, { n: 7, k: 4 }); }
    limb(m, [0, 0, 0.66 + b], [0, 0, 1.02 + b], 0.52, 0.36, PINK, 9); limb(m, [0, 0, 0.98 + b], [0, 0, 1.1 + b], 0.41, 0.41, GOLD, 9); limb(m, [0, 0, 1.08 + b], [0, 0, 1.52 + b], 0.36, 0.27, PINK, 9);
    for (const k of [-1, 1]) egg(m, [0, k * 0.4, 1.43 + b], [0.22, 0.21, 0.18], PLUM, { n: 7, k: 4 });
    const hand = [0.42, -0.5, 1.12 + b]; chain(m, [[0, -0.42, 1.36 + b], [0.16, -0.6, 1.06 + b], hand], 0.1, PINK);
    limb(m, [0.4, -0.52, 0.12 + b], [0.46, -0.52, 2.35 + b], 0.045, 0.045, NIGHT, 5); limb(m, [0.46, -0.52, 2.3 + b], [0.46, -0.52, 2.42 + b], 0.05, 0.14, BONE, 4); limb(m, [0.46, -0.52, 2.42 + b], [0.475, -0.52, 2.86 + b], 0.14, 0, BONE, 4);
    chain(m, [[0, 0.42, 1.36 + b], [0.12, 0.6, 1.1 + b], [0.32, 0.6, 1.04 + b]], 0.1, PINK); limb(m, [0.3, 0.6, 1.02 + b], [0.36, 0.7, 1.04 + b], 0.36, 0.36, GOLD, 8); limb(m, [0.36, 0.7, 1.04 + b], [0.4, 0.78, 1.05 + b], 0.27, 0.1, PLUM, 8);
    egg(m, [0.02, 0, 1.92 + b], [0.47, 0.47, 0.43], PINK, { n: 12, k: 7 }); eye(m, [0.3, 0, 1.96 + b], 0.27);
    for (const k of [-1, 1]) { limb(m, [-0.05, k * 0.2, 2.26 + b], [-0.12 + s * 0.04, k * 0.36, 2.6 + b], 0.05, 0.035, PINK, 5); egg(m, [-0.12 + s * 0.04, k * 0.37, 2.66 + b], [0.1, 0.1, 0.1], GOLD, { n: 6, k: 4 }); }
  }
  function runner(m, p) {
    [[0.62, 1, 0], [0.62, -1, 2.6], [-0.6, 1, 3.3], [-0.6, -1, 0.7]].forEach(([x, k, o]) => { const a = Math.sin(p + o) * 0.42, up = Math.max(0, Math.cos(p + o)) * 0.26; chain(m, [[x, k * 0.24, 0.86], [x + a * 0.4 - 0.15, k * 0.46, 0.5 + up * 0.6], [x + a, k * 0.42, 0.06 + up]], 0.11, CORAL); });
    egg(m, [0, 0, 0.98], [0.98, 0.38, 0.36], CORAL, { n: 12, k: 6 });
    for (const x of [-0.62, -0.25, 0.12, 0.48]) limb(m, [x, 0, 1.24 - Math.abs(x) * 0.12], [x - 0.14, 0, 1.68 - Math.abs(x) * 0.12], 0.14, 0, NIGHT, 4);
    const t = Math.sin(p) * 0.16; chain(m, [[-0.85, 0, 1.0], [-1.25, t * 0.5, 1.12], [-1.5, t, 1.5]], 0.13, CORAL); egg(m, [-1.52, t, 1.6], [0.14, 0.14, 0.14], GOLD, { n: 6, k: 4 });
    limb(m, [0.72, 0, 1.08], [1.08, 0, 1.4], 0.24, 0.2, CORAL); egg(m, [1.16, 0, 1.5], [0.38, 0.3, 0.28], CORAL, { n: 9, k: 6 }); limb(m, [1.42, 0, 1.44], [1.82, 0, 1.28], 0.14, 0, BONE, 5);
    for (const k of [-1, 1]) { eye(m, [1.26, k * 0.2, 1.62], 0.15, VIOLET, [0.75, k * 0.45, 0.4]); limb(m, [1.02, k * 0.12, 1.74], [0.8, k * 0.26, 2.06], 0.05, 0.02, NIGHT, 4); }
  }
  function shell(m, p, king) {
    const cols = king ? CRIM : PLUM, alt = king ? ['#e0385c', '#7d1444', '#ff8c9c'] : ['#9c55a4', '#532a66', '#d29bd2'];
    [[0.62, 1, 0], [0.62, -1, 3.1], [-0.62, 1, 3.3], [-0.62, -1, 0.2]].forEach(([x, k, o]) => { const a = Math.sin(p + o) * 0.2, up = Math.max(0, Math.cos(p + o)) * 0.15; limb(m, [x, k * 0.6, 0.55], [x + a, k * 0.72, 0.1 + up], 0.24, 0.26, NIGHT, 7); for (const q of [-0.13, 0.05]) egg(m, [x + a + 0.2, k * 0.72 + q + 0.04, 0.17 + up], [0.08, 0.07, 0.07], BONE, { n: 5, k: 3 }); });
    egg(m, [0, 0, 0.5], [1.2, 1.02, 0.15], king ? GOLD : BONE, { n: 14, k: 4 }); egg(m, [0, 0, 0.52], [1.1, 0.93, 1.12], cols, { n: 12, k: 5, from: 0, alt });
    limb(m, [-1.1, 0, 0.5], [-1.55, 0, 0.36], 0.14, 0, cols, 5);
    limb(m, [0.95, 0, 0.62], [1.3, 0, 0.78], 0.24, 0.24, king ? PLUM : ROSE); egg(m, [1.38, 0, 0.84], [0.4, 0.36, 0.34], king ? PLUM : ROSE, { n: 10, k: 6 }); limb(m, [1.64, 0, 0.94], [2.0, 0, 1.3], 0.14, 0, BONE, 5);
    for (const k of [-1, 1]) eye(m, [1.5, k * 0.24, 1.0], 0.16, king ? CRIM : VIOLET, [0.8, k * 0.42, 0.35]);
    if (!king) return;
    for (const [a, e] of [[0, 1.35], [0.4, 0.95], [1.4, 0.95], [2.4, 0.95], [3.5, 0.95], [4.5, 0.95], [5.5, 0.95], [0.9, 0.5], [2, 0.5], [3.1, 0.5], [4.2, 0.5], [5.3, 0.5]]) { const n = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], at = (r) => [n[0] * 1.1 * r, n[1] * 0.93 * r, 0.52 + n[2] * 1.12 * r]; limb(m, at(0.95), at(1.36), 0.12, 0, BONE, 5); }
    limb(m, [1.3, 0, 1.12], [1.28, 0, 1.26], 0.23, 0.25, GOLD, 8); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, x = 1.28 + Math.cos(a) * 0.21, y = Math.sin(a) * 0.21; limb(m, [x, y, 1.24], [x + Math.cos(a) * 0.04, y, 1.48], 0.07, 0, GOLD, 4); }
    const open = 0.12 + Math.abs(Math.sin(p)) * 0.14; for (const k of [-1, 1]) { chain(m, [[0.85, k * 0.72, 0.52], [1.25, k * 1.12, 0.62], [1.6, k * 1.02, 0.72]], 0.15, CRIM); egg(m, [1.72, k * 0.98, 0.76], [0.26, 0.2, 0.2], CORAL, { n: 7, k: 5 }); for (const q of [-1, 1]) limb(m, [1.86, k * 0.98 + q * 0.09, 0.78], [2.34, k * 0.94 + q * open, 0.8], 0.13, 0, CORAL, 5); }
  }
  function jelly(m, p, big) {
    const w = Math.sin(p) * 0.07, rx = 0.98 + w, h = 1.42 - w * 2; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; egg(m, [Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.14 + Math.max(0, Math.sin(p + i * 2)) * 0.08], [0.27, 0.27, 0.17], ROSE, { n: 6, k: 4 }); }
    egg(m, [0, 0, 0.16], [rx, rx, h], ROSE, { n: 13, k: 6, from: 0 });
    if (big) for (const [a, e, r] of [[2.2, 0.5, 0.2], [-1.9, 0.75, 0.17], [1.35, 0.95, 0.15], [-2.9, 0.4, 0.2], [-1.2, 0.3, 0.14]]) egg(m, [Math.cos(a) * Math.cos(e) * rx, Math.sin(a) * Math.cos(e) * rx, 0.16 + Math.sin(e) * h], [r, r, r], GOLD, { n: 7, k: 5 });
    const r = big ? 0.25 : 0.31; for (const k of [-1, 1]) eye(m, [0.72, k * 0.33, 0.98 + k * 0.04], r, VIOLET, [0.88, k * 0.12, 0.38]); egg(m, [0.96 + w, 0, 0.5], [0.08, 0.17, 0.1 + Math.abs(w)], BLACK, { n: 7, k: 4 });
  }
  function drone(m, p) {
    for (const [x, y] of [[0.75, 0.75], [0.75, -0.75], [-0.75, 0.75], [-0.75, -0.75]]) { limb(m, [x * 0.45, y * 0.45, 0.85], [x, y, 1.08], 0.08, 0.07, NIGHT, 5); limb(m, [x, y, 1.0], [x, y, 1.18], 0.1, 0.08, GOLD, 6); const a = p * 2 * (x * y > 0 ? 1 : -1); for (const b of [a, a + TAU / 2]) { const e = [x + Math.cos(b) * 0.52, y + Math.sin(b) * 0.52, 1.2], n = [-Math.sin(b) * 0.09, Math.cos(b) * 0.09]; face(m, [[x, y, 1.2], [e[0] - n[0], e[1] - n[1], 1.22], [e[0] + n[0], e[1] + n[1], 1.18]], BONE, true); } }
    egg(m, [0, 0, 0.82], [0.68, 0.62, 0.48], CRIM, { n: 12, k: 6 }); egg(m, [0, 0, 0.72], [0.73, 0.67, 0.13], NIGHT, { n: 12, k: 4 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.4; egg(m, [Math.cos(a) * 0.72, Math.sin(a) * 0.66, 0.73], [0.065, 0.065, 0.065], (i + Math.floor((p / TAU) * 4)) % 2 ? GOLD : ROSE, { n: 5, k: 3 }); }
    eye(m, [0.46, 0, 0.98], 0.27, CORAL); limb(m, [-0.2, 0, 1.22], [-0.32, 0, 1.62], 0.04, 0.03, NIGHT, 4); egg(m, [-0.32, 0, 1.68], [0.09, 0.09, 0.09], GOLD, { n: 6, k: 4 }); for (const k of [-1, 1]) chain(m, [[0, k * 0.3, 0.45], [0.05, k * 0.42, 0.16], [0.28, k * 0.42, 0.08]], 0.05, NIGHT, 4);
  }
  function manta(m, p) {
    const f = Math.sin(p), z = 0.8, g = Math.sin(p - 0.7);
    for (const k of [-1, 1]) {
      const A = [0.78, k * 0.14, z], B = [0.32, k * 0.72, z + f * 0.2], C = [-0.42, k * 0.62, z + f * 0.17], D = [-0.7, k * 0.1, z], E = [-0.05, k * 1.3, z + f * 0.5], F = [-0.6, k * 1.08, z + f * 0.36], G = [-0.55, k * 1.85, z + f * 0.62 + g * 0.35];
      face(m, [A, B, [0, k * 0.36, z + f * 0.1 + 0.1]], PLUM, true); face(m, [B, C, [0, k * 0.36, z + f * 0.1 + 0.1]], PLUM, true); face(m, [C, D, [0, k * 0.36, z + f * 0.1 + 0.1]], ROSE, true); face(m, [B, E, F, C], ROSE, true); face(m, [E, G, F], PINK, true);
      limb(m, [0.85, k * 0.16, z], [1.22, k * 0.24, z + 0.06], 0.08, 0.02, PLUM, 5); eye(m, [0.72, k * 0.24, z + 0.16], 0.14, GOLD, [0.72, k * 0.5, 0.42]);
    }
    egg(m, [0.1, 0, z + 0.03], [0.95, 0.32, 0.22], PLUM, { n: 10, k: 6 }); for (const x of [-0.45, -0.15, 0.15]) limb(m, [x, 0, z + 0.18], [x - 0.12, 0, z + 0.42], 0.08, 0, GOLD, 4);
    const tail = [0, 1, 2, 3, 4].map((i) => [-0.78 - i * 0.3, Math.sin(p - i * 0.9) * 0.05 * i, z + Math.cos(p - i) * 0.03 * i]); chain(m, tail, 0.08, PLUM, 5); limb(m, tail[4], [tail[4][0] - 0.36, tail[4][1], tail[4][2] + 0.04], 0.14, 0, GOLD, 4);
  }
  function citadel(m, p) {
    limb(m, [0, 0, -0.35], [0, 0, 0.55], 0.12, 0.95, PLUM, 8); egg(m, [0, 0, 0.66], [1.3, 1.3, 0.26], CRIM, { n: 16, k: 5 }); limb(m, [0, 0, 0.78], [0, 0, 0.94], 0.95, 0.88, BONE, 14);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; egg(m, [Math.cos(a) * 1.26, Math.sin(a) * 1.26, 0.7], [0.085, 0.085, 0.085], (i + Math.floor((p / TAU) * 6)) % 3 ? GOLD : WHITE, { n: 6, k: 4 }); }
    for (const [a, h] of [[0.95, 0.42], [-0.95, 0.42], [1.9, 0.72], [-1.9, 0.72], [Math.PI, 0.95]]) { const x = Math.cos(a) * 0.72, y = Math.sin(a) * 0.72; limb(m, [x, y, 0.9], [x, y, 0.9 + h], 0.17, 0.15, BONE, 7); limb(m, [x, y, 0.9 + h], [x, y, 1.4 + h], 0.25, 0, CRIM, 7); }
    egg(m, [0.02, 0, 1.36], [0.52, 0.52, 0.52], ROSE, { n: 12, k: 7 }); eye(m, [0.3, 0, 1.42], 0.34, CRIM); limb(m, [-0.03, 0, 1.76], [-0.05, 0, 1.92], 0.3, 0.33, GOLD, 8); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, x = -0.05 + Math.cos(a) * 0.29, y = Math.sin(a) * 0.29; limb(m, [x, y, 1.88], [x * 1.12, y * 1.12, 2.24], 0.1, 0, GOLD, 4); }
    for (const a of [0.5, 2.6, 4.7]) { const x = Math.cos(a) * 0.86, y = Math.sin(a) * 0.86, d = Math.sin(p + a) * 0.04; limb(m, [x, y, 0.5], [x, y, 0.12 + d], 0.04, 0.04, NIGHT, 4); limb(m, [x, y, 0.14 + d], [x, y, -0.16 + d], 0.12, 0, GOLD, 5); }
  }

  // Draws a model walking towards `angle` on the ground. Far faces first, faces turned away are skipped.
  function paint(c, build, p, angle) {
    const m = []; build(m, p);
    const co = Math.cos(angle), si = Math.sin(angle), out = [];
    for (const f of m) {
      const q = f.p.map(([x, y, z]) => [x * co - y * si, x * si + y * co, z]), [a, b] = [q[0], q[1]], d = q[q.length - 1];
      let n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
      const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
      if ((n[0] + n[1]) * 0.604 + n[2] * K < 0) { if (!f.two) continue; n = n.map((v) => -v); }
      let far = 0; if (f.ball) { const [x, y, z] = f.ball; far = (x * co - y * si + x * si + y * co) * 0.604 + z * K + f.lift; } else { for (const v of q) far += (v[0] + v[1]) * 0.604 + v[2] * K; far /= q.length; }
      out.push([far, q, tone(f.cols, 0.42 + 0.58 * (n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]))]);
    }
    out.sort((a, b) => a[0] - b[0]); c.lineWidth = 0.012; c.lineJoin = 'round';
    for (const [, q, col] of out) { c.beginPath(); for (const [x, y, z] of q) c.lineTo((x - y) * S, ((x + y) * K - z * UP) * S); c.closePath(); c.fillStyle = c.strokeStyle = col; c.fill(); c.stroke(); }
  }
  const creature = (build, goo, tall) => ({ goo, top: tall * UP * S, draw: (c, p, angle) => paint(c, build, p, angle) });
  TD.art.creatures = {
    grunt: creature(warrior, PINK[0], 2.75), scout: creature(runner, CORAL[0], 2.05), tank: creature((m, p) => shell(m, p, false), PLUM[2], 1.75), crusher: creature((m, p) => shell(m, p, true), CRIM[0], 2.1),
    blob: creature((m, p) => jelly(m, p, true), ROSE[0], 1.7), mini: creature((m, p) => jelly(m, p, false), ROSE[0], 1.7), drone: creature(drone, CRIM[2], 1.8), manta: creature(manta, ROSE[0], 1.5), mothership: creature(citadel, CRIM[2], 2.35),
  };
})();
