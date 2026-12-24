// The beings of deep space, for the dark world: crystal, stone, fire and light. No robots and no animals.
// They are built from the same solids as the robots in creatures.js, and every one has the part (and the strength) of one of them.
(function () {
  const { TAU, solids } = TD.art, { face, part, egg, limb, disc, lift, place, creature } = solids;
  // middle, shade, light
  const ICE = ['#4fd8f5', '#1c78b8', '#dcfdff'], STONE = ['#a59cd6', '#544a8c', '#dcd5fb'], VOID = ['#2c1e66', '#140b38', '#6450b4'], ROSE = ['#ff62c0', '#a8247f', '#ffc6ea'], MINT = ['#5af2b6', '#188a70', '#dcffee'];
  const SUN = ['#ffcf45', '#e2861c', '#fff4ba'], LAVA = ['#ff8b2e', '#f2541b', '#ffd866'], VIOLET = ['#9d70ff', '#4b2ba8', '#dccbff'], WHITE = ['#ffffff', '#e6dcff', '#ffffff'], BLACK = ['#0d0620', '#0d0620', '#1c1038'], RIM = ['#fff0b8', '#ffd978', '#ffffff'];

  // A crystal growing from a to b: widest near its end, then a sharp point
  function gem(m, a, b, r, cols, n = 5) { const mid = a.map((v, i) => v + (b[i] - v) * 0.62); limb(m, a, mid, r * 0.6, r, cols, n); m.part -= 1; limb(m, mid, b, r, 0, cols, n); }
  // Slanted glowing eyes on the front (+x)
  function eyes(m, [x, y, z], w, h, cols, up = 0.14) { for (const k of [-1, 1]) lift(m, up, () => face(m, [[x, k * (y - w), z - h * 0.7], [x - 0.03, k * (y + w), z - h * 0.3], [x - 0.03, k * (y + w), z + h], [x, k * (y - w), z + h * 0.1]], cols, true)); }
  // A flat ring around the middle, tilted, made of pieces in changing colours
  function halo(m, [x, y, z], r0, r1, turn, cols, { n = 20, tilt = 0.25, by = 4 } = {}) {
    const at = (i, r) => { const a = turn + (i / n) * TAU, u = Math.cos(a) * r, v = Math.sin(a) * r; return [x + u, y + v, z + u * tilt - v * tilt * 0.6]; };
    for (let i = 0; i < n; i++) { if (i % by === 0) part(m); face(m, [at(i, r0), at(i + 1, r0), at(i + 1, r1), at(i, r1)], cols[i % cols.length], true); }
  }

  // Crystal warrior: a blade for an arm and crystals growing from the shoulders
  function warrior(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.06;
    for (const k of [-1, 1]) { const x = s * k * 0.4, up = Math.max(0, c * k) * 0.22, knee = [x * 0.5 + 0.12, k * 0.24, 0.52 + up * 0.6]; limb(m, [0, k * 0.2, 0.92 + b], knee, 0.13, 0.16, STONE, 5); limb(m, knee, [x, k * 0.25, 0.06 + up], 0.13, 0.2, STONE, 5); gem(m, [knee[0] + 0.05, knee[1], knee[2] - 0.05], [knee[0] + 0.26, knee[1], knee[2] + 0.3], 0.11, ICE, 4); }
    limb(m, [0, 0, 0.84 + b], [0, 0, 1.1 + b], 0.24, 0.24, VOID, 6); limb(m, [0, 0, 1.06 + b], [0.03, 0, 1.52 + b], 0.26, 0.5, STONE, 6); limb(m, [0.03, 0, 1.52 + b], [0.03, 0, 1.66 + b], 0.5, 0.2, STONE, 6);
    disc(m, [0.42, 0, 1.38 + b], [1, 0, 0.05], 0.19, ICE, 6, 0.14); disc(m, [0.43, 0, 1.38 + b], [1, 0, 0.05], 0.1, WHITE, 6, 0.17);
    for (const k of [-1, 1]) { egg(m, [0, k * 0.56, 1.5 + b], [0.24, 0.2, 0.2], STONE, { n: 6, k: 3 }); gem(m, [0, k * 0.56, 1.58 + b], [-0.12, k * 0.86, 2.2 + b], 0.15, ICE); gem(m, [0.1, k * 0.52, 1.58 + b], [0.14, k * 0.66, 2.0 + b], 0.1, ICE); gem(m, [-0.16, k * 0.44, 1.56 + b], [-0.42, k * 0.52, 2.06 + b], 0.11, ICE); }
    limb(m, [0, -0.6, 1.42 + b], [0.16, -0.68, 1.06 + b], 0.12, 0.13, STONE, 5); limb(m, [0.12, -0.68, 1.04 + b], [0.4, -0.68, 1.08 + b], 0.17, 0.17, SUN, 6); gem(m, [0.38, -0.68, 1.08 + b], [1.35, -0.66, 1.42 + b], 0.18, ICE, 4);
    limb(m, [0, 0.6, 1.42 + b], [0.1 - s * 0.14, 0.68, 1.04 + b], 0.12, 0.13, STONE, 5); egg(m, [0.16 - s * 0.16, 0.68, 0.92 + b], [0.2, 0.18, 0.18], STONE, { n: 6, k: 3 });
    limb(m, [0.05, 0, 1.64 + b], [0.08, 0, 1.96 + b], 0.2, 0.33, ICE, 6); limb(m, [0.08, 0, 1.96 + b], [0, 0, 2.5 + b], 0.33, 0, ICE, 6); eyes(m, [0.42, 0.15, 1.92 + b], 0.09, 0.1, BLACK, 0.16);
  }
  // Comet: a burning rock with an angry face, racing low over the path with its tail behind it
  function comet(m, p) {
    const z = 0.86 + Math.sin(p) * 0.05, wave = (i) => Math.sin(p * 2 + i * 1.9) * 0.12;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, y = Math.cos(a) * 0.36, h = Math.sin(a) * 0.36; limb(m, [-0.12, y, z + h], [-1.35 + wave(i) * 2, y * 0.7, z + h * 0.8 + 0.18 + wave(i + 2)], 0.3, 0, i % 2 ? LAVA : SUN, 5); }
    limb(m, [-0.2, 0, z], [-1.9 + wave(1) * 2, 0, z + 0.3], 0.42, 0, WHITE, 6);
    egg(m, [0, 0, z], [0.62, 0.6, 0.6], STONE, { n: 7, k: 5 });
    for (let i = 0; i < 9; i++) { const a = p + i * 2.4, y = -0.8 + (i / 8) * 1.6, r = Math.sqrt(1 - y * y * 0.9), d = [Math.cos(a) * r, y, -Math.sin(a) * r]; if (d[0] > 0.6 && Math.abs(y) < 0.7) continue; disc(m, [d[0] * 0.6, d[1] * 0.58, z + d[2] * 0.58], d, 0.13 + (i % 3) * 0.03, LAVA, 6, 0.06); }
    eyes(m, [0.62, 0.24, z + 0.1], 0.15, 0.17, SUN, 0.2); eyes(m, [0.65, 0.22, z + 0.1], 0.07, 0.09, BLACK, 0.26);
    lift(m, 0.2, () => face(m, [[0.6, -0.22, z - 0.2], [0.6, 0.22, z - 0.2], [0.56, 0.1, z - 0.32], [0.56, -0.1, z - 0.32]], LAVA, true));
    for (const k of [-1, 0, 1]) limb(m, [0, k * 0.26, z + 0.46], [-0.42 + wave(k), k * 0.34, z + 1.0 + wave(k + 1)], 0.17, 0, k ? LAVA : SUN, 5);
  }
  // Meteor golem: boulders held together by the fire between them
  function golem(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.05, rock = (at, r, n = 6) => egg(m, at, r, STONE, { n, k: 4 });
    for (const k of [-1, 1]) { const x = s * k * 0.24, up = Math.max(0, c * k) * 0.14; limb(m, [0, k * 0.34, 0.7 + b], [x * 0.7, k * 0.4, 0.4 + up], 0.2, 0.18, LAVA, 6); limb(m, [x, k * 0.42, 0.44 + up], [x + 0.04, k * 0.44, 0 + up], 0.28, 0.36, STONE, 6); }
    egg(m, [0, 0, 1.0 + b], [0.6, 0.66, 0.42], LAVA, { n: 8, k: 4 }); rock([-0.05, 0, 1.42 + b], [0.72, 0.9, 0.46], 7); rock([0.1, 0, 0.82 + b], [0.46, 0.56, 0.26], 7);
    for (const [y, z, w, h] of [[-0.34, 1.36, 0.05, 0.2], [0.1, 1.28, 0.05, 0.16], [0.42, 1.42, 0.05, 0.18]]) lift(m, 0.34, () => face(m, [[0.58, y - w, z - h + b], [0.6, y + w, z - h * 0.4 + b], [0.52, y + w * 2.4, z + h + b], [0.56, y - w * 0.6, z + h * 0.3 + b]], LAVA, true));
    for (const k of [-1, 1]) {
      const w = -s * k * 0.26; rock([0, k * 1.0, 1.58 + b], [0.42, 0.36, 0.36]); gem(m, [-0.05, k * 1.0, 1.8 + b], [-0.18, k * 1.2, 2.3 + b], 0.14, LAVA); gem(m, [-0.22, k * 0.7, 1.72 + b], [-0.46, k * 0.78, 2.14 + b], 0.12, LAVA);
      limb(m, [0, k * 1.06, 1.42 + b], [w + 0.1, k * 1.14, 0.98 + b], 0.16, 0.16, LAVA, 6); rock([w + 0.18, k * 1.16, 0.72 + b], [0.42, 0.36, 0.4]); for (const y of [-0.16, 0.08]) disc(m, [w + 0.56, k * 1.16 + y, 0.74 + b], [1, 0, 0.1], 0.07, LAVA, 5, 0.1);
    }
    rock([0.42, 0, 1.76 + b], [0.36, 0.38, 0.3]); eyes(m, [0.78, 0.16, 1.76 + b], 0.1, 0.11, SUN, 0.24); lift(m, 0.22, () => face(m, [[0.74, -0.18, 1.6 + b], [0.74, 0.18, 1.6 + b], [0.7, 0.12, 1.54 + b], [0.7, -0.12, 1.54 + b]], LAVA, true));
  }
  // Little star, hopping along on two of its points. Three of them circle around the star keeper.
  function star(m, p, hop = true) {
    const z = 0.86 + (hop ? Math.abs(Math.sin(p)) * 0.2 : 0), lean = Math.sin(p) * 0.16;
    for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + lean + (i / 5) * TAU, d = [0, Math.cos(a), Math.sin(a)]; limb(m, [0, d[1] * 0.22, z + d[2] * 0.22], [0, d[1] * 0.84, z + d[2] * 0.84], 0.33, 0.05, SUN, 4); }
    egg(m, [0, 0, z], [0.4, 0.44, 0.44], SUN, { n: 8, k: 5 });
    for (const k of [-1, 1]) { disc(m, [0.4, k * 0.17, z + 0.08], [1, k * 0.25, 0.1], 0.12, BLACK, 8, 0.2); disc(m, [0.42, k * 0.15, z + 0.12], [1, k * 0.25, 0.1], 0.045, WHITE, 6, 0.24); }
    lift(m, 0.2, () => face(m, [[0.42, -0.1, z - 0.12], [0.42, 0.1, z - 0.12], [0.41, 0, z - 0.2]], LAVA, true));
  }
  // Star keeper: a hooded figure in a long robe. When it falls, its three stars go on alone.
  function keeper(m, p) {
    const b = Math.abs(Math.cos(p)) * 0.05, w = (i) => Math.sin(p + i * 1.3) * 0.05;
    limb(m, [w(0) - 0.06, 0, 0.04], [0, 0, 0.5 + b], 0.66, 0.52, VIOLET, 9); limb(m, [0, 0, 0.5 + b], [0.02, 0, 1.3 + b], 0.52, 0.32, VIOLET, 9); limb(m, [w(0) - 0.06, 0, 0.04], [w(0) - 0.05, 0, 0.14], 0.69, 0.67, SUN, 9);
    limb(m, [0.02, 0, 0.86 + b], [0.02, 0, 0.95 + b], 0.45, 0.43, SUN, 9); disc(m, [0.46, 0, 0.92 + b], [1, 0, 0.1], 0.13, ICE, 6, 0.16);
    limb(m, [0, 0, 1.24 + b], [0, 0, 1.44 + b], 0.58, 0.28, VOID, 8); for (const k of [-1, 1]) { limb(m, [0, k * 0.44, 1.26 + b], [0.36, k * 0.56, 1.02 + b + w(k)], 0.17, 0.25, VIOLET, 7); egg(m, [0.44, k * 0.58, 1.0 + b + w(k)], [0.12, 0.11, 0.11], ICE, { n: 6, k: 4 }); }
    egg(m, [0, 0, 1.78 + b], [0.42, 0.42, 0.44], VIOLET, { n: 9, k: 5 }); limb(m, [-0.12, 0, 2.08 + b], [-0.5, 0, 2.42 + b], 0.27, 0, VIOLET, 7); disc(m, [0.36, 0, 1.76 + b], [1, 0, 0.12], 0.33, BLACK, 10, 0.18); eyes(m, [0.42, 0.14, 1.78 + b], 0.075, 0.08, ICE, 0.26);
    for (let i = 0; i < 3; i++) { const a = p + (i / 3) * TAU; place(m, (q, t) => star(q, t, false), p + i, 0.5, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 1.0 + b + Math.sin(p * 2 + i * 2) * 0.08, -0.2); }
  }
  // Watcher: a floating eye inside a turning ring
  function watcher(m, p) {
    const z = 0.95, look = [1, 0, 0.08];
    halo(m, [0, 0, z], 0.86, 1.12, p / 3, [ROSE, ROSE, SUN, ROSE, VIOLET], { n: 20, tilt: 0.28 });
    egg(m, [0, 0, z], [0.58, 0.58, 0.58], WHITE, { n: 10, k: 7 }); egg(m, [-0.03, 0, z + 0.03], [0.64, 0.65, 0.63], VIOLET, { n: 10, k: 4, from: 0.3 }); egg(m, [-0.03, 0, z - 0.02], [0.63, 0.64, 0.63], VIOLET, { n: 10, k: 3, to: -0.62 });
    disc(m, [0.56, 0, z + 0.02], look, 0.35, ICE, 12, 0.14); disc(m, [0.58, 0, z + 0.02], look, 0.25, ['#1c78b8', '#1c78b8', '#4fd8f5'], 12, 0.17); disc(m, [0.6, 0, z + 0.02], look, 0.15, BLACK, 10, 0.2); disc(m, [0.62, 0.08, z + 0.13], look, 0.06, WHITE, 7, 0.24);
    for (const [x, y, l] of [[0.12, 0, 0.62], [-0.2, 0.24, 0.48], [-0.2, -0.24, 0.48]]) gem(m, [x, y, z - 0.52], [x + Math.sin(p + y * 5) * 0.08, y, z - 0.52 - l], 0.11, ROSE, 4);
    for (const k of [-1, 0, 1]) gem(m, [-0.14, k * 0.2, z + 0.54], [-0.3, k * 0.42, z + 0.98 - Math.abs(k) * 0.14], 0.09, ROSE, 4);
  }
  // Nebula wraith: a hood, two reaching hands and a cloak that trails away into nothing
  function wraith(m, p) {
    const z = Math.sin(p) * 0.05, w = (i) => Math.sin(p - i * 0.9) * 0.09 * i;
    for (const k of [-1, 0, 1]) { const pts = Array.from({ length: 5 }, (_, i) => [-0.1 - i * 0.33, k * (0.3 + i * 0.1) + w(i) * (k || 0.6), 1.2 - i * 0.2 + z + Math.abs(k) * i * 0.05]); for (let i = 1; i < 5; i++) limb(m, pts[i - 1], pts[i], 0.4 - (i - 1) * 0.09, i === 4 ? 0 : 0.4 - i * 0.09, i > 2 ? ICE : MINT, 6); }
    limb(m, [0, 0, 0.62 + z], [0.06, 0, 1.5 + z], 0.16, 0.5, MINT, 8); limb(m, [0.06, 0, 1.5 + z], [0.08, 0, 1.64 + z], 0.52, 0.26, VOID, 8); limb(m, [-0.03, 0, 0.7 + z], [-0.24, 0, 0.12 + z], 0.22, 0, MINT, 6);
    for (const k of [-1, 1]) {
      const r = Math.sin(p + k) * 0.07; gem(m, [-0.04, k * 0.46, 1.48 + z], [-0.3, k * 0.98, 1.92 + z], 0.17, MINT); limb(m, [0.06, k * 0.46, 1.42 + z], [0.4, k * 0.76, 1.16 + z + r], 0.15, 0.13, MINT, 6); limb(m, [0.38, k * 0.75, 1.17 + z + r], [0.68, k * 0.64, 1.18 + z + r], 0.13, 0.21, MINT, 6);
      for (const f of [-1, 0, 1]) limb(m, [0.68, k * 0.64 + f * 0.11, 1.18 + z + r], [1.04, k * 0.56 + f * 0.17, 1.12 + z + r - Math.abs(f) * 0.04], 0.065, 0, WHITE, 4);
    }
    egg(m, [0.1, 0, 1.86 + z], [0.4, 0.38, 0.4], MINT, { n: 9, k: 5 }); limb(m, [-0.04, 0, 2.1 + z], [-0.52, 0, 2.44 + z], 0.25, 0, MINT, 6); disc(m, [0.44, 0, 1.84 + z], [1, 0, 0.08], 0.3, BLACK, 10, 0.18); eyes(m, [0.5, 0.13, 1.86 + z], 0.09, 0.1, ROSE, 0.27);
  }
  // First boss: a titan with a star burning in its chest
  function titan(m, p) {
    const s = Math.sin(p), c = Math.cos(p), b = Math.abs(c) * 0.05;
    for (const k of [-1, 1]) { const x = s * k * 0.28, up = Math.max(0, c * k) * 0.16, knee = [x * 0.5 + 0.14, k * 0.42, 0.54 + up * 0.6]; limb(m, [0, k * 0.34, 0.92 + b], knee, 0.21, 0.2, VOID, 7); limb(m, knee, [x, k * 0.46, 0.04 + up], 0.22, 0.36, VIOLET, 6); gem(m, [knee[0] + 0.1, knee[1], knee[2]], [knee[0] + 0.36, knee[1] * 1.05, knee[2] + 0.42], 0.15, ROSE); }
    limb(m, [0, 0, 0.82 + b], [0, 0, 1.12 + b], 0.36, 0.4, VOID, 8); limb(m, [0, 0, 1.0 + b], [0, 0, 1.12 + b], 0.46, 0.46, SUN, 8); limb(m, [0, 0, 1.12 + b], [0.06, 0, 1.72 + b], 0.44, 0.84, VIOLET, 8); limb(m, [0.06, 0, 1.72 + b], [0.04, 0, 1.96 + b], 0.84, 0.3, VIOLET, 8);
    const glow = 0.3 + Math.sin(p * 2) * 0.025; disc(m, [0.7, 0, 1.5 + b], [1, 0, 0.0], glow + 0.09, VOID, 12, 0.24); disc(m, [0.71, 0, 1.5 + b], [1, 0, 0], glow, SUN, 10, 0.27); disc(m, [0.72, 0, 1.5 + b], [1, 0, 0], glow * 0.6, WHITE, 8, 0.3);
    for (let i = 0; i < 8; i++) { const a = p / 4 + (i / 8) * TAU, y = Math.cos(a), z = Math.sin(a), q = 0.09; lift(m, 0.29, () => face(m, [[0.72, y * glow - z * q, 1.5 + b + z * glow + y * q], [0.72, y * glow * 1.55, 1.5 + b + z * glow * 1.55], [0.72, y * glow + z * q, 1.5 + b + z * glow - y * q]], RIM, true)); }
    for (const k of [-1, 1]) {
      const w = -s * k * 0.24; egg(m, [0, k * 1.06, 1.84 + b], [0.46, 0.4, 0.38], VIOLET, { n: 7, k: 4 }); gem(m, [0, k * 1.1, 2.02 + b], [-0.1, k * 1.5, 2.82 + b], 0.2, ROSE); gem(m, [0.2, k * 1.0, 2.04 + b], [0.34, k * 1.2, 2.5 + b], 0.13, ICE); gem(m, [-0.26, k * 0.94, 2.0 + b], [-0.56, k * 1.1, 2.6 + b], 0.15, ICE);
      limb(m, [0, k * 1.12, 1.62 + b], [w * 0.5, k * 1.22, 1.22 + b], 0.17, 0.17, VOID, 7); limb(m, [w * 0.5, k * 1.22, 1.26 + b], [w + 0.14, k * 1.2, 0.72 + b], 0.24, 0.38, VIOLET, 6); limb(m, [w + 0.13, k * 1.2, 0.78 + b], [w + 0.15, k * 1.2, 0.68 + b], 0.41, 0.41, SUN, 6); egg(m, [w + 0.2, k * 1.2, 0.5 + b], [0.34, 0.3, 0.26], VOID, { n: 7, k: 4 }); for (const f of [-1, 0, 1]) gem(m, [w + 0.42, k * 1.2 + f * 0.15, 0.48 + b], [w + 0.8, k * 1.2 + f * 0.2, 0.42 + b], 0.08, ICE, 4);
    }
    limb(m, [0.1, 0, 1.9 + b], [0.14, 0, 2.12 + b], 0.27, 0.36, VOID, 7); limb(m, [0.14, 0, 2.12 + b], [0.12, 0, 2.44 + b], 0.36, 0.3, VIOLET, 7); eyes(m, [0.5, 0.17, 2.2 + b], 0.11, 0.12, SUN, 0.24);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, x = 0.12 + Math.cos(a) * 0.26, y = Math.sin(a) * 0.26; gem(m, [x, y, 2.4 + b], [x + Math.cos(a) * 0.16, y * 1.6, 2.78 + (i % 2) * 0.14 + b], 0.08, i % 2 ? ICE : SUN, 4); }
  }
  // Last boss: a living black hole. Light runs around it, rocks fall into it, and watchers come out of it.
  function hole(m, p) {
    const z = 1.12, tilt = 0.2;
    limb(m, [0, 0, z + 0.7], [0, 0, z + 1.75 + Math.sin(p * 2) * 0.1], 0.2, 0, VIOLET, 6); limb(m, [0, 0, z + 0.7], [0, 0, z + 1.3], 0.1, 0, WHITE, 5); limb(m, [0, 0, z - 0.7], [0, 0, z - 1.15], 0.2, 0, VIOLET, 6);
    halo(m, [0, 0, z], 1.5, 1.78, -p / 6, [VIOLET, ROSE, VIOLET, VIOLET, ROSE], { n: 30, tilt }); halo(m, [0, 0, z], 1.2, 1.48, p / 3, [ROSE, LAVA, LAVA, ROSE, LAVA], { n: 30, tilt }); halo(m, [0, 0, z], 0.9, 1.19, p / 2, [SUN, RIM, SUN, LAVA, RIM], { n: 25, tilt, by: 5 });
    egg(m, [0, 0, z], [0.84, 0.84, 0.84], BLACK, { n: 14, k: 9 });
    lift(m, 0.3, () => { for (let i = 0; i < 14; i++) { const e = (t) => { const a = (t / 14) * TAU; return [Math.cos(a) * 0.46, Math.sin(a) * 0.25]; }, [a, h] = e(i), [d, k] = e(i + 1), on = (y, q) => [0.86 - (y * y + q * q) * 0.55, y, z + 0.12 + q]; face(m, [on(0, 0), on(a, h), on(d, k)], i % 2 ? SUN : LAVA, true); } });
    lift(m, 0.42, () => { face(m, [[0.88, 0, z - 0.12], [0.88, 0.1, z + 0.12], [0.84, 0, z + 0.37], [0.88, -0.1, z + 0.12]], BLACK, true); }); disc(m, [0.9, 0.09, z + 0.22], [1, 0, 0.1], 0.05, WHITE, 6, 0.5);
    for (let i = 0; i < 6; i++) { const a = p / 6 + (i / 6) * TAU, r = 1.92 + (i % 2) * 0.14, u = Math.cos(a) * r, v = Math.sin(a) * r; egg(m, [u, v, z + u * tilt - v * tilt * 0.6 + 0.12], [0.16, 0.13, 0.14], i % 2 ? STONE : ICE, { n: 5, k: 3 }); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, x = Math.cos(a) * 0.46, y = Math.sin(a) * 0.46; gem(m, [x, y, z + 0.76], [x * 1.5, y * 1.5, z + 1.26 + (i % 2) * 0.16], 0.1, i % 2 ? ROSE : SUN, 4); }
  }

  const beings = {
    grunt: creature(warrior, ICE[0], 2.5, 9, '90,220,255'), scout: creature(comet, LAVA[0], 1.95, 8, '255,150,60'), tank: creature(golem, STONE[0], 2.3, 11, '255,130,50'), crusher: creature(titan, VIOLET[0], 3.0, 20, '190,130,255'),
    blob: creature(keeper, VIOLET[0], 2.45, 14, '170,130,255'), mini: creature(star, SUN[0], 1.9, 6, '255,215,90'), drone: creature(watcher, ROSE[0], 2.0, 9, '255,120,210'), manta: creature(wraith, MINT[0], 2.45, 11, '90,245,190'), mothership: creature(hole, SUN[0], 2.9, 20, '255,150,90'),
  };
  const robots = TD.art.creatures;
  Object.defineProperty(TD.art, 'creatures', { get: () => (TD.art.world.night ? beings : robots) }); // each world has its own
})();
