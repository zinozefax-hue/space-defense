// The hero: a knight of electricity with a tesla coil on each arm. Built from the same solids as the robots in creatures.js.
(function () {
  const { solids } = TD.art, { face, part, egg, limb, disc, lift, creature } = solids;
  // middle, shade, light
  const SUIT = ['#2f4fb8', '#16235e', '#6f95f5'], DARK = ['#1d2450', '#0f1230', '#3d4a8c'], GOLD = ['#ffc93c', '#c47a1c', '#fff0a8'], GLOW = ['#59e6ff', '#2bb8f0', '#d8fbff'], WHITE = ['#ffffff', '#dff6ff', '#ffffff'], CAPE = ['#ffb52e', '#d9651f', '#ffe07a'], STEEL = ['#c9d3ee', '#7682b8', '#ffffff'];
  // A lightning sign on the front (+x)
  const sign = (m, x, y, z, s, cols, up) => lift(m, up, () => { face(m, [[x, y + 0.5 * s, z + s], [x, y - 0.35 * s, z + s], [x, y - 0.6 * s, z - 0.1 * s], [x, y + 0.15 * s, z - 0.1 * s]], cols, true); face(m, [[x, y + 0.6 * s, z + 0.15 * s], [x, y - 0.15 * s, z + 0.15 * s], [x, y + 0.35 * s, z - 1.1 * s]], cols, true); });

  // p = the moment in the step, rank 0..3 = how upgraded he is, aim = both hands forward, stand = the legs are still
  function hero(m, p, rank, aim, stand) {
    const s = stand ? 0.45 : Math.sin(p), c = stand ? 0 : Math.cos(p), b = stand ? 0.03 + Math.sin(p) * 0.025 : Math.abs(c) * 0.07, trim = rank > 1 ? GOLD : STEEL;
    for (const k of [-1, 1]) {
      const x = s * k * (stand ? 0.3 : 0.44), up = Math.max(0, c * k) * 0.24, knee = [x * 0.5 + 0.1, k * 0.2, 0.56 + up * 0.6];
      limb(m, [0, k * 0.17, 0.98 + b], knee, 0.15, 0.12, DARK, 7); egg(m, knee, [0.14, 0.13, 0.14], trim, { n: 6, k: 4 });
      limb(m, knee, [x, k * 0.21, 0.16 + up], 0.13, 0.17, SUIT, 7); limb(m, [x - 0.08, k * 0.21, 0.08 + up], [x + 0.28, k * 0.22, 0.07 + up], 0.13, 0.08, DARK, 6);
      disc(m, [x + 0.15, k * 0.21, 0.36 + up], [1, 0, 0.1], 0.06, GLOW, 6, 0.1);
    }
    // the cape
    part(m); const wave = Math.sin(p * (stand ? 1 : 2)) * 0.09, fly = stand ? 0.12 : 0.34, at = (y, z, back) => [-0.27 - back, y, z + b];
    face(m, [at(-0.36, 1.68, 0), at(0.36, 1.68, 0), at(0.44, 1.05, fly * 0.6 + wave), at(-0.44, 1.05, fly * 0.6 + wave)], CAPE, true); face(m, [at(-0.44, 1.05, fly * 0.6 + wave), at(0.44, 1.05, fly * 0.6 + wave), at(0.52, 0.42, fly + 0.12 - wave), at(-0.52, 0.42, fly + 0.12 + wave)], CAPE, true);
    // body
    limb(m, [0, 0, 0.92 + b], [0, 0, 1.12 + b], 0.23, 0.22, GOLD, 8); limb(m, [0, 0, 1.1 + b], [0.02, 0, 1.52 + b], 0.23, 0.4, SUIT, 8); limb(m, [0.02, 0, 1.52 + b], [0.02, 0, 1.72 + b], 0.4, 0.17, SUIT, 8);
    disc(m, [0.36, 0, 1.45 + b], [1, 0, 0.04], 0.21, DARK, 10, 0.14); sign(m, 0.39, 0, 1.46 + b, 0.15, GOLD, 0.22);
    // arms: coils of gold around them, and a ball of electricity in each hand
    for (const k of [-1, 1]) {
      const swing = aim ? 0 : -s * k * 0.22, shoulder = [0, k * 0.46, 1.58 + b], elbow = aim ? [0.26, k * 0.56, 1.36 + b] : [0.02 + swing * 0.5, k * 0.6, 1.24 + b], hand = aim ? [0.72, k * 0.44, 1.46 + b] : [0.26 + swing, k * 0.6, 0.98 + b], to = (q) => elbow.map((v, i) => v + (hand[i] - v) * q);
      egg(m, shoulder, [0.22, 0.19, 0.2], trim, { n: 8, k: 4 }); limb(m, [0, k * 0.52, 1.66 + b], [-0.06, k * 0.78, 1.96 + b], 0.09, 0, GOLD, 5); if (rank > 0) limb(m, [-0.08, k * 0.44, 1.7 + b], [-0.18, k * 0.56, 2.06 + b], 0.08, 0, GOLD, 5);
      limb(m, shoulder, elbow, 0.11, 0.1, DARK, 6); limb(m, elbow, to(0.78), 0.12, 0.15, SUIT, 8);
      for (const q of [0.2, 0.45, 0.7]) limb(m, to(q), to(q + 0.12), 0.18, 0.18, GOLD, 9);
      const r = (aim ? 0.2 : 0.15) + rank * 0.015; egg(m, hand, [r, r, r], GLOW, { n: 8, k: 5 }); disc(m, [hand[0] + r * 0.8, hand[1], hand[2]], [1, 0, 0.2], r * 0.6, WHITE, 8, 0.16);
      const a = p * 3 + k; for (let i = 0; i < 3; i++) limb(m, hand, [hand[0] + Math.cos(a + i * 2.1) * r * 1.9, hand[1] + Math.sin(a * 1.3 + i * 2.6) * r * 1.6, hand[2] + Math.sin(a + i * 2.1) * r * 1.9], r * 0.3, 0, WHITE, 4);
    }
    // two coils on his back, once he has grown
    if (rank > 0) for (const k of [-1, 1]) { limb(m, [-0.32, k * 0.2, 1.4 + b], [-0.44, k * 0.28, 2.02 + b + rank * 0.06], 0.06, 0.05, STEEL, 6); for (let i = 0; i < 3; i++) limb(m, [-0.35 - i * 0.03, k * (0.22 + i * 0.02), 1.52 + i * 0.16 + b], [-0.36 - i * 0.03, k * (0.225 + i * 0.02), 1.59 + i * 0.16 + b], 0.13, 0.12, GOLD, 8); egg(m, [-0.45, k * 0.29, 2.1 + b + rank * 0.06], [0.12, 0.12, 0.12], GLOW, { n: 7, k: 4 }); }
    // the helmet: a glowing visor, and a crest like a bolt
    limb(m, [0.02, 0, 1.68 + b], [0.02, 0, 1.82 + b], 0.13, 0.13, DARK, 7); egg(m, [0.04, 0, 2.04 + b], [0.31, 0.29, 0.31], SUIT, { n: 10, k: 6 });
    lift(m, 0.16, () => { for (const k of [-1, 1]) face(m, [[0.36, 0, 1.99 + b], [0.3, k * 0.24, 2.07 + b], [0.28, k * 0.25, 2.17 + b], [0.36, 0, 2.08 + b]], GLOW, true); }); limb(m, [0.3, 0, 1.88 + b], [0.36, 0, 1.8 + b], 0.1, 0.05, trim, 5);
    for (const k of [-1, 1]) { limb(m, [0.02, k * 0.27, 2.1 + b], [-0.06, k * 0.42, 2.34 + b], 0.08, 0.06, GOLD, 5); limb(m, [-0.06, k * 0.42, 2.34 + b], [-0.02, k * (0.36 + rank * 0.02), 2.66 + b + rank * 0.05], 0.06, 0, GOLD, 5); }
    if (rank > 2) limb(m, [0.12, 0, 2.3 + b], [-0.04, 0, 2.86 + b], 0.08, 0, GOLD, 5);
  }
  const made = new Map();
  // One of the pictures of the hero, ready to draw like any creature
  TD.art.hero = (rank, aim, stand) => { const key = `${rank}${+aim}${+stand}`; if (!made.has(key)) made.set(key, creature((m, p) => hero(m, p, rank, aim, stand), GLOW[0], 2.7, 9, '70,190,255')); return made.get(key); };
  TD.art.heroHand = (k) => [0.8, k * 0.44, 1.48]; // where a bolt leaves his hand
})();
