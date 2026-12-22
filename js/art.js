// The artwork: creatures, towers, station, asteroids, deep space and the bridge. Pure drawing, knows nothing about the game's state.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const TAU = Math.PI * 2;
  const SUN = [-0.6, -0.8]; // light comes from the top left

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const memo = {};
  // k above 0 goes towards warm white, below 0 towards deep purple shadow.
  function shade(hex, k, alpha = 1) {
    const key = hex + k + '/' + alpha;
    if (memo[key]) return memo[key];
    const to = k > 0 ? [255, 246, 226] : [26, 6, 34];
    const [r, g, b] = rgb(hex).map((v, i) => Math.round(v + (to[i] - v) * Math.abs(k)));
    return (memo[key] = `rgba(${r},${g},${b},${alpha})`);
  }
  // The sun's direction as seen by something that is turned by `angle`.
  const sunFor = (angle) => [SUN[0] * Math.cos(-angle) - SUN[1] * Math.sin(-angle), SUN[0] * Math.sin(-angle) + SUN[1] * Math.cos(-angle)];

  function volume(c, x, y, r, col, L, alpha = 1) {
    const g = c.createRadialGradient(x + L[0] * r * 0.45, y + L[1] * r * 0.45, r * 0.05, x, y, r * 1.08);
    g.addColorStop(0, shade(col, 0.6, alpha));
    g.addColorStop(0.3, shade(col, 0.15, alpha));
    g.addColorStop(0.66, shade(col, -0.22, alpha));
    g.addColorStop(0.9, shade(col, -0.58, alpha));
    g.addColorStop(1, shade(col, -0.34, alpha)); // light bouncing back from the ground
    return g;
  }
  function ball(c, x, y, rx, ry, col, L, line = 0.05, alpha = 1) {
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    c.beginPath(); c.arc(0, 0, rx, 0, TAU);
    c.fillStyle = volume(c, 0, 0, rx, col, L, alpha); c.fill();
    c.restore();
    if (line) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.strokeStyle = shade(col, -0.8); c.lineWidth = line; c.stroke(); }
  }
  // Fill and outline whatever path is current, shaded as one rounded body around (x, y).
  function body(c, x, y, r, col, L, line = 0.05) {
    c.fillStyle = volume(c, x, y, r, col, L); c.fill();
    if (line) { c.strokeStyle = shade(col, -0.8); c.lineWidth = line; c.lineJoin = 'round'; c.stroke(); }
  }
  function gloss(c, x, y, rx, ry, turn = 0, a = 0.75) {
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.5, `rgba(255,255,255,${a * 0.45})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fillStyle = g; c.fill();
    c.restore();
  }
  function glow(c, x, y, r, col, a = 0.8) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, shade(col, 0.3, a)); g.addColorStop(0.35, shade(col, 0, a * 0.45)); g.addColorStop(1, shade(col, 0, 0));
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill();
    c.restore();
  }
  function limb(c, points, w, col, L) {
    const go = (dx, dy) => { c.beginPath(); points.forEach(([x, y]) => c.lineTo(x + dx, y + dy)); c.stroke(); };
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = shade(col, -0.8); c.lineWidth = w + 0.07; go(0, 0);
    c.strokeStyle = shade(col, -0.2); c.lineWidth = w; go(0, 0);
    c.strokeStyle = shade(col, 0.35); c.lineWidth = w * 0.3; go(L[0] * w * 0.24, L[1] * w * 0.24);
  }
  function eyeball(c, x, y, r, dx, dy, iris, L, slit = false) {
    ball(c, x, y, r, r, '#f4efe6', L, r * 0.12);
    const ix = x + dx * r * 0.34, iy = y + dy * r * 0.34, ir = r * 0.6;
    const g = c.createRadialGradient(ix, iy, ir * 0.15, ix, iy, ir);
    g.addColorStop(0, shade(iris, 0.45)); g.addColorStop(0.65, iris); g.addColorStop(1, shade(iris, -0.7));
    c.beginPath(); c.arc(ix, iy, ir, 0, TAU); c.fillStyle = g; c.fill();
    if (r > 0.3) {
      c.strokeStyle = shade(iris, -0.45, 0.6); c.lineWidth = r * 0.03; c.beginPath();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; c.moveTo(ix + Math.cos(a) * ir * 0.42, iy + Math.sin(a) * ir * 0.42); c.lineTo(ix + Math.cos(a) * ir * 0.9, iy + Math.sin(a) * ir * 0.9); }
      c.stroke();
    }
    c.beginPath(); c.ellipse(ix, iy, ir * (slit ? 0.2 : 0.48), ir * (slit ? 0.8 : 0.48), 0, 0, TAU); c.fillStyle = '#12060f'; c.fill();
    c.beginPath(); c.arc(x + L[0] * r * 0.36, y + L[1] * r * 0.36, r * 0.17, 0, TAU); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill();
  }
  const spots = (c, list, col, a = 0.55) => { c.fillStyle = shade(col, -0.45, a); for (const [x, y, r] of list) { c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0.4, 0, TAU); c.fill(); } };

  // ---------------------------------------------------------------- creatures
  // Drawn with body radius 1 around (0,0). p runs 0..2π over one walking cycle.
  // `faces` creatures stand upright and look towards (dx, dy); the rest are seen from above, walking to the right.
  const creatures = {
    grunt: { goo: '#86e04a', faces: true, draw(c, p, L, dx, dy) {
      const col = '#6cc73c', step = Math.sin(p), bob = Math.abs(Math.cos(p)) * 0.07;
      for (const s of [-1, 1]) {
        const lift = Math.max(0, step * s) * 0.2;
        limb(c, [[s * 0.38, 0.5], [s * 0.44, 0.86 - lift]], 0.24, '#4d9a34', L);
        ball(c, s * 0.48, 0.96 - lift, 0.3, 0.17, '#4d9a34', L, 0.04);
        for (const t of [-0.16, 0, 0.16]) ball(c, s * 0.48 + t, 1.04 - lift, 0.075, 0.07, '#e9e2b8', L, 0.02);
      }
      c.translate(0, -bob);
      for (const s of [-1, 1]) {
        limb(c, [[s * 0.75, 0.05], [s * 1.08, 0.28 + step * s * 0.16], [s * 1.0, 0.56 + step * s * 0.2]], 0.17, '#5cb038', L);
        for (const t of [-0.12, 0, 0.12]) limb(c, [[s * 1.0, 0.56 + step * s * 0.2], [s * 1.0 + t, 0.72 + step * s * 0.2]], 0.055, '#5cb038', L);
        const tip = [s * 0.62 + step * 0.06, -1.36];
        limb(c, [[s * 0.3, -0.75], [s * 0.42, -1.1], tip], 0.08, '#4d9a34', L);
        ball(c, tip[0], tip[1], 0.14, 0.14, '#ffb347', L, 0.03); glow(c, tip[0], tip[1], 0.4, '#ffb347', 0.55);
      }
      c.beginPath(); c.moveTo(0, -0.95); c.bezierCurveTo(0.85, -0.98, 0.98, 0.1, 0.84, 0.5); c.bezierCurveTo(0.7, 0.98, -0.7, 0.98, -0.84, 0.5); c.bezierCurveTo(-0.98, 0.1, -0.85, -0.98, 0, -0.95);
      body(c, 0, 0, 1, col, L);
      c.save(); c.clip();
      ball(c, 0, 0.75, 0.56, 0.5, '#d5ec9a', L, 0, 0.8);
      c.strokeStyle = shade(col, -0.5, 0.45); c.lineWidth = 0.035;
      for (const y of [0.55, 0.7, 0.85]) { c.beginPath(); c.arc(0, y - 0.7, 0.75, 0.9, Math.PI - 0.9); c.stroke(); }
      spots(c, [[-0.68, -0.3, 0.13], [-0.56, -0.58, 0.08], [0.68, -0.38, 0.12], [0.76, -0.08, 0.08], [-0.78, 0.02, 0.07], [0.5, -0.68, 0.07]], col);
      c.restore();
      eyeball(c, 0, -0.26, 0.47, dx, dy, '#f08a24', L);
      c.beginPath(); c.arc(0, -0.26, 0.5, Math.PI * 1.12, Math.PI * 1.88); c.strokeStyle = shade(col, -0.35); c.lineWidth = 0.13; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.moveTo(-0.38, 0.36); c.quadraticCurveTo(0, 0.68, 0.38, 0.36); c.quadraticCurveTo(0, 0.46, -0.38, 0.36); c.fillStyle = '#4a1030'; c.fill(); c.strokeStyle = shade(col, -0.75); c.lineWidth = 0.04; c.stroke();
      c.fillStyle = '#fff8e6';
      for (const x of [-0.2, 0, 0.2]) { c.beginPath(); c.moveTo(x - 0.07, 0.41); c.lineTo(x + 0.07, 0.41); c.lineTo(x, 0.53); c.fill(); }
      gloss(c, -0.5, -0.62, 0.28, 0.14, -0.7);
    } },

    scout: { goo: '#d8f04a', draw(c, p, L) {
      const col = '#c3d92c';
      [-0.5, 0, 0.45].forEach((x, i) => { for (const s of [-1, 1]) {
        const k = Math.sin(p + (i % 2 ? Math.PI : 0) + (s > 0 ? Math.PI : 0)) * 0.24;
        limb(c, [[x, s * 0.4], [x + k * 0.5 + 0.05, s * 0.95], [x + k - 0.12, s * 1.28]], 0.09, '#6d5a1c', L);
      } });
      for (const s of [-1, 1]) limb(c, [[1.0, s * 0.14], [1.4, s * 0.32], [1.7, s * (0.26 + Math.sin(p + s) * 0.08)]], 0.045, '#6d5a1c', L);
      ball(c, -0.35, 0, 1.02, 0.62, '#8a6a22', L);
      c.strokeStyle = 'rgba(40,20,10,.55)'; c.lineWidth = 0.05;
      for (const x of [-1.12, -0.94]) { c.beginPath(); c.ellipse(x + 0.3, 0, 0.3, 0.5, 0, Math.PI * 0.6, Math.PI * 1.4); c.stroke(); }
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(0.5, s * 0.03); c.bezierCurveTo(0.5, s * 0.75, -0.5, s * 0.9, -1.2, s * 0.14); c.quadraticCurveTo(-0.4, s * 0.02, 0.5, s * 0.03);
        body(c, -0.3, s * 0.3, 0.85, col, L, 0.04);
        spots(c, [[-0.1, s * 0.36, 0.13], [-0.52, s * 0.38, 0.1], [0.2, s * 0.25, 0.07], [-0.8, s * 0.22, 0.06]], '#7a5a10', 0.75);
      }
      gloss(c, -0.2 + L[0] * 0.25, L[1] * 0.32, 0.5, 0.13, 0.05, 0.8);
      ball(c, 0.62, 0, 0.34, 0.46, '#9bb51f', L);
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(1.02, s * 0.2); c.quadraticCurveTo(1.45, s * 0.34, 1.42, s * (0.06 + Math.abs(Math.sin(p)) * 0.08)); c.quadraticCurveTo(1.24, s * 0.14, 1.02, s * 0.08); body(c, 1.2, s * 0.15, 0.3, '#7a3a18', L, 0.03);
      }
      ball(c, 0.92, 0, 0.27, 0.32, '#87a01a', L);
      for (const s of [-1, 1]) eyeball(c, 0.98, s * 0.25, 0.17, 1, 0, '#e2362a', L);
    } },

    tank: { goo: '#7f93d8', draw(c, p, L) { beetle(c, p, L, false); } },
    crusher: { goo: '#8be04e', draw(c, p, L) { beetle(c, p, L, true); } },

    blob: { goo: '#35d6c8', faces: true, draw(c, p, L, dx, dy) { jelly(c, p, L, dx, dy, true); } },
    mini: { goo: '#35d6c8', faces: true, draw(c, p, L, dx, dy) { jelly(c, p, L, dx, dy, false); } },

    drone: { goo: '#9fe8ff', faces: true, draw(c, p, L, dx, dy) {
      glow(c, 0, 0.5, 0.75, '#4fe6ff', 0.55 + Math.sin(p) * 0.12);
      for (const s of [-1, 1]) { limb(c, [[s * 0.5, 0.2], [s * 0.78, 0.52]], 0.08, '#8c97ad', L); ball(c, s * 0.8, 0.56, 0.1, 0.1, '#4fe6ff', L, 0.03); }
      ball(c, 0, 0.18, 0.72, 0.34, '#5a6580', L);
      ball(c, 0, 0, 1.12, 0.42, '#c9d3e4', L);
      c.strokeStyle = 'rgba(40,50,80,.4)'; c.lineWidth = 0.03; c.beginPath();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.moveTo(Math.cos(a) * 0.6, Math.sin(a) * 0.2 - 0.02); c.lineTo(Math.cos(a) * 1.08, Math.sin(a) * 0.4); }
      c.stroke();
      c.beginPath(); c.ellipse(0, -0.03, 0.64, 0.23, 0, 0, TAU); c.fillStyle = '#e2543a'; c.fill(); c.strokeStyle = 'rgba(60,10,20,.7)'; c.lineWidth = 0.035; c.stroke();
      for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI, on = (i + Math.floor((p / TAU) * 4)) % 2; const x = Math.cos(a) * 0.93, y = Math.sin(a) * 0.3 + 0.03; ball(c, x, y, 0.065, 0.065, on ? '#ffd23f' : '#7a6a48', L, 0.02); if (on) glow(c, x, y, 0.2, '#ffd23f', 0.7); }
      dome(c, 0, -0.1, 0.5, 0.56, '#9fe8ff', L, () => { ball(c, 0, -0.18, 0.27, 0.25, '#86d94f', L, 0.03); for (const s of [-1, 1]) eyeball(c, s * 0.12 + dx * 0.04, -0.24, 0.11, dx, dy, '#5a2a9a', L); });
      limb(c, [[0, -0.64], [0, -0.88]], 0.04, '#8c97ad', L); ball(c, 0, -0.92, 0.07, 0.07, '#ff5fb0', L, 0.02); glow(c, 0, -0.92, 0.25, '#ff5fb0', 0.5 + Math.sin(p * 2) * 0.4);
    } },

    manta: { goo: '#b78bff', draw(c, p, L) {
      const col = '#8657d6', flap = Math.sin(p) * 0.16;
      const tail = [];
      for (let i = 0; i <= 9; i++) tail.push([-0.5 - i * 0.14, Math.sin(p - i * 0.55) * 0.02 * i]);
      limb(c, tail, 0.09, col, L);
      const end = tail[9]; c.beginPath(); c.moveTo(end[0] + 0.08, end[1]); c.lineTo(end[0] - 0.12, end[1] - 0.14); c.lineTo(end[0] - 0.3, end[1]); c.lineTo(end[0] - 0.12, end[1] + 0.14); c.closePath(); body(c, end[0], end[1], 0.25, '#ff7ac8', L, 0.03);
      for (const s of [-1, 1]) {
        const w = 1.32 - flap;
        const wing = () => { c.beginPath(); c.moveTo(0.85, 0); c.bezierCurveTo(0.65, s * 0.45, 0.25, s * 0.8, -0.38, s * w); c.bezierCurveTo(-0.3, s * 0.85, -0.42, s * 0.7, -0.6, s * 0.62); c.bezierCurveTo(-0.45, s * 0.45, -0.6, s * 0.3, -0.72, 0); c.closePath(); };
        wing(); body(c, 0.1, s * 0.25, 1.2, col, L);
        c.save(); wing(); c.clip();
        c.strokeStyle = 'rgba(225,190,255,.55)'; c.lineWidth = 0.035; c.beginPath();
        for (const [x, y] of [[-0.36, w - 0.08], [-0.42, 0.86], [-0.55, 0.56]]) { c.moveTo(0.35, s * 0.14); c.quadraticCurveTo(0.12, s * y * 0.7, x, s * y); }
        c.stroke(); c.restore();
        for (const [x, y, r] of [[0.02, 0.62, 0.08], [-0.17, 0.84, 0.06], [0.24, 0.42, 0.06], [-0.28, 0.5, 0.07]]) { c.beginPath(); c.arc(x, s * y, r, 0, TAU); c.fillStyle = '#ffc2ee'; c.fill(); glow(c, x, s * y, r * 3.2, '#ff7ac8', 0.6); }
        limb(c, [[0.75, s * 0.18], [1.05, s * 0.24], [1.18, s * (0.14 + flap * 0.2)]], 0.11, '#a57bee', L);
      }
      ball(c, 0.12, 0, 0.72, 0.32, '#a57bee', L, 0.03);
      c.strokeStyle = 'rgba(50,14,90,.65)'; c.lineWidth = 0.035; c.lineCap = 'round';
      for (const s of [-1, 1]) for (const x of [0.02, 0.14, 0.26]) { c.beginPath(); c.arc(x, s * 0.17, 0.09, s > 0 ? 0.3 : -1.6, s > 0 ? 1.6 : -0.3); c.stroke(); }
      for (const x of [-0.42, -0.26, -0.1]) ball(c, x, 0, 0.055, 0.075, '#ffd7f4', L, 0.02);
      for (const s of [-1, 1]) eyeball(c, 0.62, s * 0.24, 0.16, 1, 0, '#ffcf3a', L, true);
      gloss(c, 0.1 + L[0] * 0.2, L[1] * 0.16, 0.42, 0.1, 0, 0.6);
    } },

    mothership: { goo: '#c6ff7a', faces: true, draw(c, p, L, dx, dy) {
      const lit = Math.floor((p / TAU) * 8);
      glow(c, 0, 0.55, 0.95, '#9dff5a', 0.6 + Math.sin(p) * 0.15);
      for (const s of [-1, 1]) for (const [x, y] of [[0.42, 0.62], [0.82, 0.46]]) { limb(c, [[s * x * 0.8, 0.2], [s * x, y]], 0.09, '#5b4a86', L); ball(c, s * x, y + 0.03, 0.1, 0.1, '#ff5fb0', L, 0.025); glow(c, s * x, y + 0.05, 0.26, '#ff5fb0', 0.7); }
      ball(c, 0, 0.24, 0.8, 0.36, '#2c2150', L, 0.03);
      ball(c, 0, 0.05, 1.22, 0.46, '#54429a', L, 0.035);
      c.strokeStyle = 'rgba(16,6,40,.55)'; c.lineWidth = 0.022; c.beginPath();
      for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; c.moveTo(Math.cos(a) * 0.72, Math.sin(a) * 0.25); c.lineTo(Math.cos(a) * 1.2, Math.sin(a) * 0.45 + 0.05); }
      c.stroke();
      c.beginPath(); c.ellipse(0, 0.04, 0.98, 0.35, 0, 0, TAU); c.strokeStyle = 'rgba(190,170,255,.4)'; c.lineWidth = 0.02; c.stroke();
      ball(c, 0, -0.06, 0.8, 0.28, '#7a63c8', L, 0.03);
      for (let i = 0; i < 11; i++) { const a = 0.12 + (i / 10) * (Math.PI - 0.24), x = Math.cos(a) * 1.08, y = Math.sin(a) * 0.38 + 0.08, on = (i + lit) % 4 < 2; ball(c, x, y, 0.055, 0.055, on ? '#ffd23f' : '#6a5440', L, 0.015); if (on) glow(c, x, y, 0.17, '#ffd23f', 0.75); }
      for (let i = 0; i < 7; i++) { const a = 0.35 + (i / 6) * (Math.PI - 0.7); c.beginPath(); c.ellipse(Math.cos(a) * 0.68, Math.sin(a) * 0.2 - 0.03, 0.05, 0.035, 0, 0, TAU); c.fillStyle = '#b8f6ff'; c.fill(); }
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(s * 0.86, -0.12); c.quadraticCurveTo(s * 1.2, -0.3, s * 1.16, -0.68); c.quadraticCurveTo(s * 0.98, -0.36, s * 0.7, -0.24); c.closePath(); body(c, s * 0.95, -0.3, 0.45, '#ff5fb0', L, 0.03);
      }
      dome(c, 0, -0.14, 0.52, 0.62, '#c6ff7a', L, () => {
        ball(c, 0, -0.24, 0.36, 0.32, '#e58fc0', L, 0.025);
        c.strokeStyle = 'rgba(120,20,80,.6)'; c.lineWidth = 0.028; for (const [x, y] of [[-0.16, -0.42], [0.02, -0.46], [0.19, -0.4]]) { c.beginPath(); c.arc(x, y, 0.09, 0.3, 3.4); c.stroke(); }
        eyeball(c, 0, -0.18, 0.18, dx, dy, '#d22b2b', L, true);
      });
    } },
  };

  // A glass bubble with something inside it.
  function dome(c, x, y, rx, ry, col, L, inside) {
    const shape = () => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, TAU); c.ellipse(x, y, rx, rx * 0.26, 0, 0, Math.PI); c.closePath(); };
    shape(); c.fillStyle = shade(col, -0.62, 0.75); c.fill();
    c.save(); shape(); c.clip(); inside(); c.restore();
    shape(); const g = c.createLinearGradient(x - rx, y - ry, x + rx, y); g.addColorStop(0, shade(col, 0.6, 0.5)); g.addColorStop(0.45, shade(col, 0, 0.12)); g.addColorStop(1, shade(col, 0.2, 0.42)); c.fillStyle = g; c.fill();
    c.strokeStyle = shade(col, -0.7); c.lineWidth = 0.04; c.stroke();
    gloss(c, x - rx * 0.45, y - ry * 0.55, rx * 0.3, ry * 0.12, -0.8, 0.95);
  }

  function beetle(c, p, L, king) {
    const col = king ? '#3f2f8f' : '#5f76b8', leg = king ? '#2c1f5e' : '#3f4a72', light = king ? '#9dff4a' : '#5fe3ff';
    [-0.55, 0, 0.5].forEach((x, i) => { for (const s of [-1, 1]) {
      const k = Math.sin(p + (i % 2 ? Math.PI : 0) + (s > 0 ? Math.PI : 0)) * 0.14;
      limb(c, [[x, s * 0.55], [x * 1.1 + k, s * 1.04], [x * 1.25 + k * 1.4, s * 1.24]], 0.19, leg, L);
      ball(c, x * 1.1 + k, s * 1.02, 0.14, 0.14, col, L, 0.03);
      for (const t of [-0.08, 0.08]) limb(c, [[x * 1.25 + k * 1.4, s * 1.24], [x * 1.25 + k * 1.4 + t, s * 1.36]], 0.045, '#e8dcc0', L);
    } });
    if (king) for (const s of [-1, 1]) {
      const bite = Math.abs(Math.sin(p)) * 0.12;
      c.beginPath(); c.moveTo(1.0, s * 0.34); c.bezierCurveTo(1.4, s * (0.8 + bite), 1.85, s * (0.55 + bite), 1.82, s * (0.08 + bite)); c.bezierCurveTo(1.66, s * (0.36 + bite), 1.45, s * 0.4, 1.12, s * 0.14); c.closePath(); body(c, 1.4, s * 0.4, 0.55, '#e9d9b4', L, 0.04);
      for (const [x, y] of [[1.5, 0.4], [1.64, 0.3]]) { c.beginPath(); c.moveTo(x - 0.05, s * (y + bite)); c.lineTo(x - 0.1, s * (y - 0.14 + bite)); c.lineTo(x + 0.06, s * (y - 0.03 + bite)); c.fillStyle = '#f7ecd0'; c.fill(); }
    }
    ball(c, 0.9, 0, 0.38, 0.46, king ? '#58a834' : '#4c9c8c', L, 0.04);
    if (king) { for (const s of [-1, 1]) { eyeball(c, 1.08, s * 0.24, 0.15, 1, 0, '#ff3b2a', L, true); eyeball(c, 0.92, s * 0.38, 0.09, 1, 0, '#ff3b2a', L); } }
    else for (const s of [-1, 1]) eyeball(c, 1.08, s * 0.24, 0.17, 1, 0, '#ffb020', L);
    c.beginPath(); c.moveTo(0.98, -0.1); c.lineTo(king ? 1.5 : 1.38, 0); c.lineTo(0.98, 0.1); c.closePath(); body(c, 1.1, 0, 0.35, '#e9d9b4', L, 0.035);
    // three overlapping armour plates, tail to head
    [[-0.52, 0.62, 0.72], [-0.12, 0.7, 0.88], [0.34, 0.6, 0.82]].forEach(([x, rx, ry], i) => {
      ball(c, x, 0, rx, ry, col, L, 0.05);
      c.beginPath(); c.ellipse(x, 0, rx * 0.86, ry * 0.86, 0, -1.25, 1.25); c.strokeStyle = shade(light, 0, 0.85); c.lineWidth = king ? 0.06 : 0.035; c.stroke();
      for (const a of [-1, -0.5, 0.5, 1]) ball(c, x + Math.cos(a) * rx * 0.7, Math.sin(a) * ry * 0.72, 0.05, 0.05, '#d8dff2', L, 0.015);
      if (king) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x - 0.14, s * ry * 0.8); c.lineTo(x - 0.16, s * (ry + 0.26)); c.lineTo(x + 0.14, s * ry * 0.84); c.closePath(); body(c, x, s * ry, 0.3, '#e9d9b4', L, 0.035); }
      if (i === 1) { c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 0.025; c.beginPath(); c.moveTo(x - 0.3, -0.36); c.lineTo(x + 0.02, -0.52); c.moveTo(x - 0.24, -0.3); c.lineTo(x - 0.04, -0.4); c.moveTo(x - 0.1, 0.4); c.lineTo(x + 0.2, 0.3); c.stroke(); }
    });
    c.beginPath(); c.moveTo(-1.05, 0); c.lineTo(0.9, 0); c.strokeStyle = shade(col, -0.75); c.lineWidth = 0.05; c.stroke();
    if (king) {
      c.lineCap = 'round'; c.strokeStyle = '#d9ff9a'; c.lineWidth = 0.05; c.beginPath();
      for (const s of [-1, 1]) { c.moveTo(-0.7, s * 0.12); c.lineTo(-0.5, s * 0.34); c.lineTo(-0.32, s * 0.28); c.lineTo(-0.1, s * 0.56); c.moveTo(0.1, s * 0.16); c.lineTo(0.3, s * 0.4); c.lineTo(0.48, s * 0.34); }
      c.stroke(); glow(c, -0.35, 0, 0.75, light, 0.4 + Math.sin(p) * 0.14); glow(c, 0.3, 0, 0.55, light, 0.35 + Math.sin(p) * 0.14);
      for (const x of [-0.75, -0.35, 0.05, 0.42]) { c.beginPath(); c.moveTo(x + 0.13, -0.1); c.lineTo(x - 0.22, 0); c.lineTo(x + 0.13, 0.1); c.closePath(); body(c, x, 0, 0.2, '#e9d9b4', L, 0.03); }
    }
    gloss(c, L[0] * 0.42, L[1] * 0.45, 0.42, 0.17, 0, 0.55);
  }

  function jelly(c, p, L, dx, dy, big) {
    const col = '#28c4b8';
    const edge = (k) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; const r = (0.97 + Math.sin(a * 3 + p) * 0.05 + Math.sin(a * 5 - p) * 0.025) * k; const low = Math.sin(a) > 0.4 ? 0.94 : 1; c.lineTo(Math.cos(a) * r * (1 + Math.sin(p) * 0.05), Math.sin(a) * r * low * (1 - Math.sin(p) * 0.05)); } c.closePath(); };
    for (const [x, w] of [[-0.6, 0.22], [0, 0.28], [0.58, 0.2]]) ball(c, x + Math.sin(p + x * 4) * 0.05, 0.86, w, 0.16, col, L, 0.03, 0.9);
    edge(1); c.fillStyle = volume(c, 0, 0, 1.05, col, L, 0.88); c.fill();
    c.save(); edge(1); c.clip();
    glow(c, 0.3, 0.4, 0.85, '#7dffe6', 0.55);
    if (big) for (const [a, k] of [[0.6, 0.5], [2.6, 0.55], [4.6, 0.5]]) {
      const x = Math.cos(a + Math.sin(p) * 0.2) * k, y = Math.sin(a + Math.sin(p) * 0.2) * k;
      ball(c, x, y, 0.27, 0.25, '#0f7f8c', L, 0.025, 0.85); ball(c, x, y, 0.12, 0.11, '#ff8a5c', L, 0.015); glow(c, x, y, 0.3, '#ff8a5c', 0.35);
    }
    c.strokeStyle = 'rgba(230,255,250,.7)'; c.lineWidth = 0.03;
    for (const [x, y, r] of [[0.52, 0.02, 0.08], [-0.6, 0.3, 0.06], [0.2, 0.62, 0.07], [-0.2, -0.68, 0.05], [0.66, -0.36, 0.05]]) { c.beginPath(); c.arc(x, y + Math.sin(p + x * 7) * 0.05, r, 0, TAU); c.stroke(); }
    c.restore();
    edge(0.94); c.strokeStyle = 'rgba(200,255,246,.5)'; c.lineWidth = 0.05; c.stroke();
    edge(1); c.strokeStyle = '#0a4a55'; c.lineWidth = 0.055; c.stroke();
    const ex = dx * 0.16, ey = dy * 0.14 - 0.12;
    eyeball(c, -0.33 + ex, ey, big ? 0.25 : 0.3, dx, dy, '#8a3ad0', L); eyeball(c, 0.33 + ex, ey - 0.05, big ? 0.3 : 0.3, dx, dy, '#8a3ad0', L);
    c.beginPath(); c.ellipse(ex, ey + 0.46, 0.2, 0.1 + Math.abs(Math.sin(p)) * 0.05, 0, 0, TAU); c.fillStyle = '#063038'; c.fill();
    c.beginPath(); c.moveTo(ex - 0.1, ey + 0.38); c.lineTo(ex - 0.02, ey + 0.38); c.lineTo(ex - 0.06, ey + 0.47); c.fillStyle = '#fff'; c.fill();
    gloss(c, -0.48, -0.58, 0.32, 0.15, -0.7, 0.95);
  }

  // ---------------------------------------------------------------- towers
  // Drawn with one cell = 1. The base stays still, the head turns to aim (to the right at angle 0).
  const METAL = '#d9d3cf', STEEL = '#6b6480', DARK = '#3a3150';
  const plate = (c, x, y, w, h, r, col, L, line = 0.022) => {
    c.beginPath(); c.roundRect(x, y, w, h, r);
    const g = c.createLinearGradient(x + w / 2 + L[0] * w * 0.5, y + h / 2 + L[1] * h * 0.5, x + w / 2 - L[0] * w * 0.5, y + h / 2 - L[1] * h * 0.5);
    g.addColorStop(0, shade(col, 0.5)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, -0.5));
    c.fillStyle = g; c.fill(); c.strokeStyle = shade(col, -0.82); c.lineWidth = line; c.stroke();
  };
  const ngon = (c, n, r, turn) => { c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(Math.cos(turn + (i / n) * TAU) * r, Math.sin(turn + (i / n) * TAU) * r); c.closePath(); };

  function towerBase(c, color, rank) {
    const L = SUN;
    ngon(c, 8, 0.48, Math.PI / 8); body(c, 0, 0, 0.5, rank === 3 ? '#e0a92a' : STEEL, L, 0.025);
    ngon(c, 8, 0.415, Math.PI / 8); body(c, 0, 0, 0.44, DARK, [-L[0], -L[1]], 0.015);
    c.save(); ngon(c, 8, 0.405, Math.PI / 8); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 0.012; c.beginPath();
    for (let i = -4; i <= 4; i++) { c.moveTo(i * 0.1, -0.5); c.lineTo(i * 0.1, 0.5); c.moveTo(-0.5, i * 0.1); c.lineTo(0.5, i * 0.1); }
    c.stroke(); c.restore();
    c.beginPath(); c.arc(0, 0, 0.335, 0, TAU); c.strokeStyle = shade(color, 0.1); c.lineWidth = 0.022; c.stroke(); glow(c, 0, 0, 0.5, color, 0.3 + rank * 0.12);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; ball(c, Math.cos(a) * 0.435, Math.sin(a) * 0.435, 0.026, 0.026, '#cfc7d8', L, 0.008); }
    const lamps = 2 + rank * 2;
    for (let i = 0; i < lamps; i++) { const a = (i / lamps) * TAU; const x = Math.cos(a) * 0.4, y = Math.sin(a) * 0.4; ball(c, x, y, 0.032, 0.032, color, L, 0.01); glow(c, x, y, 0.1, color, 0.8); }
  }

  const heads = {
    laser(c, rank, L, color) {
      for (const s of [-1, 1]) { plate(c, -0.24, s * 0.2 - 0.065, 0.3, 0.13, 0.04, STEEL, L); for (const x of [-0.17, -0.1, -0.03]) { c.beginPath(); c.moveTo(x, s * 0.2 - 0.035); c.lineTo(x, s * 0.2 + 0.035); c.strokeStyle = DARK; c.lineWidth = 0.018; c.stroke(); } }
      const n = Math.min(3, rank + 1);
      for (let i = 0; i < n; i++) {
        const y = (i - (n - 1) / 2) * 0.14;
        plate(c, 0.05, y - 0.045, 0.36, 0.09, 0.02, METAL, L);
        for (const x of [0.17, 0.24, 0.31]) plate(c, x, y - 0.06, 0.03, 0.12, 0.01, color, L, 0.012);
        ball(c, 0.44, y, 0.055, 0.055, color, L, 0.016); glow(c, 0.44, y, 0.15, color, 0.8);
      }
      ball(c, 0, 0, 0.215, 0.215, METAL, L, 0.024);
      c.beginPath(); c.arc(0, 0, 0.155, 0, TAU); c.strokeStyle = shade(METAL, -0.5); c.lineWidth = 0.016; c.stroke();
      ball(c, 0, 0, 0.115, 0.115, color, L, 0.018); glow(c, 0, 0, 0.26, color, 0.6); gloss(c, L[0] * 0.05, L[1] * 0.05, 0.05, 0.035, 0, 0.95);
    },
    missile(c, rank, L, color) {
      plate(c, -0.3, -0.16, 0.14, 0.32, 0.04, STEEL, L);
      plate(c, -0.22, -0.27, 0.46, 0.54, 0.06, METAL, L, 0.024);
      c.save(); c.beginPath(); c.roundRect(-0.22, -0.27, 0.09, 0.54, [0.06, 0, 0, 0.06]); c.clip(); c.fillStyle = color; c.fillRect(-0.22, -0.27, 0.09, 0.54); c.strokeStyle = '#2b1a30'; c.lineWidth = 0.035; c.beginPath(); for (let i = -4; i < 7; i++) { c.moveTo(-0.24, i * 0.09); c.lineTo(-0.1, i * 0.09 - 0.1); } c.stroke(); c.restore();
      const n = rank >= 2 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const y = (i - (n - 1) / 2) * (n === 3 ? 0.165 : 0.23);
        plate(c, -0.1, y - 0.07, 0.36, 0.14, 0.03, DARK, [-L[0], -L[1]], 0.016);
        plate(c, -0.05, y - 0.048, 0.33, 0.096, 0.03, '#dc4a32', L, 0.014);
        plate(c, 0.06, y - 0.048, 0.04, 0.096, 0, '#f6eadb', L, 0.008);
        c.beginPath(); c.moveTo(0.26, y - 0.048); c.quadraticCurveTo(0.37, y - 0.04, 0.42, y); c.quadraticCurveTo(0.37, y + 0.04, 0.26, y + 0.048); c.closePath(); body(c, 0.32, y, 0.1, color, L, 0.014);
      }
      for (const s of [-1, 1]) ball(c, 0.19, s * 0.225, 0.022, 0.022, '#ffffff', L, 0.008);
    },
    particle(c, rank, L, color) {
      for (const s of [-1, 1]) { plate(c, -0.3, s * 0.15 - 0.06, 0.24, 0.12, 0.05, STEEL, L); limb(c, [[-0.12, s * 0.16], [0.04, s * 0.2], [0.2, s * 0.12]], 0.035, color, L); }
      plate(c, 0.02, -0.085, 0.34, 0.17, 0.03, METAL, L);
      for (let i = 0; i < 3 + Math.min(1, rank); i++) { ball(c, 0.1 + i * 0.085, 0, 0.032, 0.14 + (i % 2) * 0.02, STEEL, L, 0.014); c.beginPath(); c.moveTo(0.1 + i * 0.085, -0.09); c.lineTo(0.1 + i * 0.085, 0.09); c.strokeStyle = shade(color, 0.3); c.lineWidth = 0.022; c.stroke(); }
      const open = 0.13 + rank * 0.018;
      c.beginPath(); c.moveTo(0.35, -0.07); c.lineTo(0.49, -open); c.lineTo(0.49, open); c.lineTo(0.35, 0.07); c.closePath(); body(c, 0.42, 0, 0.17, METAL, L, 0.02);
      ball(c, 0.485, 0, 0.03, open * 0.8, color, L, 0.012); glow(c, 0.49, 0, 0.19, color, 0.8);
      ball(c, -0.06, 0, 0.2, 0.2, METAL, L, 0.024); ball(c, -0.06, 0, 0.15, 0.15, DARK, [-L[0], -L[1]], 0.014);
      c.strokeStyle = shade(color, 0.2); c.lineWidth = 0.018; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-0.06, 0, 0.13, 0.05, (i * Math.PI) / 3, 0, TAU); c.stroke(); }
      ball(c, -0.06, 0, 0.045, 0.045, '#eafff2', L, 0.01); glow(c, -0.06, 0, 0.26, color, 0.6);
    },
    tesla(c, rank, L, color) {
      L = SUN;
      for (const s of [-1, 1]) { limb(c, [[s * 0.3, 0.2], [s * 0.13, 0.02]], 0.05, STEEL, L); ball(c, s * 0.3, 0.21, 0.05, 0.045, METAL, L, 0.014); }
      ball(c, 0, 0.2, 0.23, 0.12, STEEL, L, 0.022); ball(c, 0, 0.15, 0.18, 0.09, METAL, L, 0.018);
      const top = -0.3 - rank * 0.03, turns = 9 + rank * 2;
      plate(c, -0.075, top, 0.15, 0.15 - top, 0.03, DARK, L, 0.018);
      for (let i = 0; i < turns; i++) { const y = 0.12 - (i / (turns - 1)) * (0.08 - top), w = 0.128 - (i / turns) * 0.035; c.beginPath(); c.ellipse(0, y, w, 0.034, 0, 0.05, Math.PI - 0.05); c.lineCap = 'round'; c.strokeStyle = '#4a1c12'; c.lineWidth = 0.038; c.stroke(); c.strokeStyle = '#d9793a'; c.lineWidth = 0.026; c.stroke(); c.beginPath(); c.ellipse(0, y, w, 0.034, 0, 1.7, 2.6); c.strokeStyle = '#ffd9a0'; c.lineWidth = 0.013; c.stroke(); }
      const ring = (y, r) => { ball(c, 0, y, r, r * 0.42, METAL, L, 0.022); c.beginPath(); c.ellipse(0, y - r * 0.08, r * 0.5, r * 0.15, 0, 0, TAU); c.fillStyle = shade(STEEL, -0.35); c.fill(); gloss(c, -r * 0.5, y - r * 0.18, r * 0.3, r * 0.09, -0.25, 0.95); };
      if (rank > 1) ring(top + 0.12, 0.17);
      ring(top, 0.25 + rank * 0.015);
      ball(c, 0, top - 0.07, 0.085, 0.085, color, L, 0.016); glow(c, 0, top - 0.06, 0.32, color, 0.75);
    },
  };

  function station(c, danger) {
    const L = SUN;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2; c.save(); c.rotate(a);
      plate(c, 0.3, -0.03, 0.2, 0.06, 0.01, STEEL, sunFor(a), 0.015); plate(c, 0.44, -0.2, 0.34, 0.4, 0.02, '#2f62b8', sunFor(a), 0.022);
      c.strokeStyle = 'rgba(190,220,255,.55)'; c.lineWidth = 0.012; c.beginPath(); for (const x of [0.525, 0.61, 0.695]) { c.moveTo(x, -0.19); c.lineTo(x, 0.19); } for (const y of [-0.1, 0, 0.1]) { c.moveTo(0.45, y); c.lineTo(0.77, y); } c.stroke();
      c.restore();
    }
    ngon(c, 12, 0.52, 0); body(c, 0, 0, 0.54, STEEL, L, 0.025);
    ball(c, 0, 0, 0.45, 0.45, '#efe6da', L, 0.022);
    c.strokeStyle = 'rgba(90,70,100,.45)'; c.lineWidth = 0.014; c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3); c.lineTo(Math.cos(a) * 0.44, Math.sin(a) * 0.44); } c.stroke();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; ball(c, Math.cos(a) * 0.375, Math.sin(a) * 0.375, 0.03, 0.03, '#ffcf5a', L, 0.01); glow(c, Math.cos(a) * 0.375, Math.sin(a) * 0.375, 0.09, '#ffcf5a', 0.6); }
    const g = danger ? '#ff5a48' : '#46d8f5';
    ball(c, 0, 0, 0.27, 0.27, g, L, 0.022, 0.95);
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.013; for (const k of [0.35, 0.75]) { c.beginPath(); c.ellipse(0, 0, 0.27 * k, 0.27, 0, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(0, 0, 0.27, 0.27 * k, 0, 0, TAU); c.stroke(); }
    glow(c, 0, 0, 0.5, g, 0.45); gloss(c, -0.1, -0.12, 0.11, 0.065, -0.7, 0.95);
  }

  function rock(c, seed) {
    const L = SUN; let s = seed * 7919 + 13; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = 9, rim = [], mid = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = 0.36 + rnd() * 0.1, k = 0.5 + rnd() * 0.16; rim.push([Math.cos(a) * r, Math.sin(a) * r * 0.9]); mid.push([Math.cos(a) * r * k - 0.05, Math.sin(a) * r * k - 0.08]); }
    const face = (pts, light) => { c.beginPath(); pts.forEach((q) => c.lineTo(...q)); c.closePath(); c.fillStyle = shade('#7d7a96', Math.max(-0.75, Math.min(0.5, light))); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = 0.008; c.stroke(); };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = ((i + 0.5) / n) * TAU, d = Math.cos(a) * L[0] + Math.sin(a) * L[1]; face([rim[i], rim[j], mid[j]], d * 0.45 - 0.2 + rnd() * 0.1); face([rim[i], mid[j], mid[i]], d * 0.4 - 0.08 + rnd() * 0.1); }
    for (let i = 0; i < n; i++) face([mid[i], mid[(i + 1) % n], [-0.06, -0.1]], 0.16 + rnd() * 0.16);
    for (const [x, y, r] of [[-0.12, -0.12, 0.07], [0.1, 0.04, 0.05], [-0.04, 0.1, 0.035]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(28,18,52,.5)'; c.fill(); c.beginPath(); c.arc(x + r * 0.2, y + r * 0.25, r * 0.75, 0, TAU); c.fillStyle = 'rgba(170,168,200,.35)'; c.fill(); }
  }

  // ---------------------------------------------------------------- deep space
  function space(canvas) {
    const W = canvas.width, H = canvas.height, c = canvas.getContext('2d'), unit = Math.min(W, H);
    let seed = 29; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const N = 128, lattice = new Float32Array(N * N).map(rnd);
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const a = (yi & 127) * N, b = ((yi + 1) & 127) * N, l = xi & 127, r = (xi + 1) & 127;
      const t = lattice[a + l] + (lattice[a + r] - lattice[a + l]) * fx, u = lattice[b + l] + (lattice[b + r] - lattice[b + l]) * fx;
      return t + (u - t) * fy;
    };
    const cloud = (x, y) => { let v = 0, k = 0.5; for (let i = 0; i < 5; i++) { v += noise(x, y) * k; const nx = x * 1.62 + y * 1.18 + 5; y = y * 1.62 - x * 1.18 + 40; x = nx; k *= 0.5; } return v; };
    // Nebula: two gas colours that bend around each other, soft enough to be painted small and enlarged.
    const q = Math.min(1, Math.sqrt(150000 / (W * H))), w = Math.max(2, Math.round(W * q)), h = Math.max(2, Math.round(H * q));
    const img = new ImageData(w, h), px = img.data, scale = 2.6 / Math.min(w, h);
    for (let j = 0, i = 0; j < h; j++) for (let l = 0; l < w; l++, i += 4) {
      const x = l * scale + 20, y = j * scale + 20, bend = cloud(x + 7, y + 3);
      const a = Math.max(0, cloud(x + bend * 1.6, y + bend) - 0.44) * 3.4, b = Math.max(0, cloud(x + 31 - bend, y + 11 + bend * 1.4) - 0.46) * 3.4, dark = 0.65 + bend * 0.7;
      px[i] = (9 + a * 118 + b * 14) * dark; px[i + 1] = (9 + a * 34 + b * 88) * dark; px[i + 2] = (28 + a * 128 + b * 132) * dark; px[i + 3] = 255;
    }
    const small = document.createElement('canvas'); small.width = w; small.height = h; small.getContext('2d').putImageData(img, 0, 0);
    c.imageSmoothingQuality = 'high'; c.drawImage(small, 0, 0, W, H);
    // stars
    for (let i = 0; i < 900; i++) { const r = unit * (0.0004 + rnd() * rnd() * 0.0016); c.globalAlpha = 0.25 + rnd() * 0.75; c.fillStyle = ['#ffffff', '#cfe0ff', '#ffe6c4', '#ffd0e8'][i % 4]; c.beginPath(); c.arc(rnd() * W, rnd() * H, r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    for (let i = 0; i < 16; i++) { const x = rnd() * W, y = rnd() * H, r = unit * (0.012 + rnd() * 0.02), col = ['#9fc4ff', '#ffc9ec', '#ffe2b0'][i % 3]; glow(c, x, y, r, col, 0.9); c.strokeStyle = shade(col, 0.5, 0.5); c.lineWidth = Math.max(1, unit * 0.001); c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); }
    // a ringed giant in one corner and a small moon in the other
    const planet = (x, y, r, col, rings) => {
      c.save(); c.translate(x, y); c.rotate(-0.4);
      const ring = (from, to) => { for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(0, 0, r * (1.38 + i * 0.075), r * (0.36 + i * 0.02), 0, from, to); c.strokeStyle = i === 4 ? 'rgba(0,0,0,0)' : `rgba(${214 - i * 8},${190 - i * 6},${232},${0.5 - i * 0.03})`; c.lineWidth = r * 0.06; c.stroke(); } };
      glow(c, 0, 0, r * 1.5, col, 0.35);
      if (rings) ring(Math.PI, TAU);
      c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); c.fillStyle = col; c.fillRect(-r, -r, r * 2, r * 2);
      for (let i = 0; i < 13; i++) { const yy = -r + (i / 13) * r * 2; c.beginPath(); c.moveTo(-r, yy); c.bezierCurveTo(-r * 0.3, yy + r * 0.12, r * 0.3, yy - r * 0.08, r, yy + r * 0.05); c.strokeStyle = i % 2 ? 'rgba(255,226,196,.22)' : 'rgba(60,16,80,.25)'; c.lineWidth = r * (0.05 + rnd() * 0.1); c.stroke(); }
      const L = sunFor(-0.4), g = c.createRadialGradient(L[0] * r * 0.5, L[1] * r * 0.5, r * 0.1, L[0] * r * 0.2, L[1] * r * 0.2, r * 1.3); g.addColorStop(0, 'rgba(255,240,220,.4)'); g.addColorStop(0.4, 'rgba(20,6,40,.1)'); g.addColorStop(1, 'rgba(6,2,18,.95)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
      c.restore(); if (rings) ring(0, Math.PI); c.restore();
    };
    planet(W * 0.075, H * 0.8, unit * 0.17, '#c9705f', true);
    planet(W * 0.95, H * 0.16, unit * 0.075, '#5f8fc4', false);
    return [[W * 0.075, H * 0.8, unit * 0.19], [W * 0.95, H * 0.16, unit * 0.09]]; // where no star may twinkle
  }

  // The one path: a floating metal bridge. points are in pixels, s = one cell in pixels.
  function bridge(c, points, s) {
    const line = (width, col) => { c.beginPath(); points.forEach((p) => c.lineTo(...p)); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = width * s; c.stroke(); };
    c.save(); c.shadowColor = 'rgba(70,170,255,.8)'; c.shadowBlur = s * 0.45; line(0.96, '#0c1230'); c.restore();
    c.save(); c.translate(s * 0.05, s * 0.09); line(0.96, '#080b1e'); c.restore(); // the side of the hull
    line(0.96, '#2c3760'); line(0.91, '#6fdcff'); line(0.86, '#232c50'); line(0.8, '#97a1bd');
    const deck = (ax, ay, bx, by, draw) => { const len = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); c.save(); c.translate(ax, ay); c.rotate(a); draw(len, sunFor(a)); c.restore(); };
    let n = 0;
    for (let i = 1; i < points.length; i++) deck(...points[i - 1], ...points[i], (len, L) => {
      const cells = Math.round(len / s);
      for (let k = 0; k < cells; k++) for (const side of [-1, 1]) {
        // plates between the corners; the corners get their own round plate
        const x0 = k * s + (k ? 0 : s * 0.4), x1 = (k + 1) * s - (k === cells - 1 ? s * 0.4 : 0), y = side < 0 ? -s * 0.4 : 0, tone = [0, 0.08, -0.07, 0.04, -0.03][n++ % 5], col = shade('#97a1bd', tone);
        if (x1 - x0 < 1) continue;
        c.fillStyle = col; c.fillRect(x0, y, x1 - x0, s * 0.4);
        c.strokeStyle = 'rgba(28,36,70,.55)'; c.lineWidth = s * 0.018; c.strokeRect(x0, y, x1 - x0, s * 0.4);
        c.fillStyle = 'rgba(255,255,255,.3)'; if (L[1] < 0.2) c.fillRect(x0 + s * 0.02, y + s * 0.015, x1 - x0 - s * 0.04, s * 0.018);
        for (const bx of [x0 + s * 0.06, x1 - s * 0.06]) { c.beginPath(); c.arc(bx, side * s * 0.34, s * 0.018, 0, TAU); c.fillStyle = 'rgba(28,36,70,.7)'; c.fill(); }
      }
      for (let k = 0.5; k < cells; k++) { c.beginPath(); c.moveTo(k * s - s * 0.07, -s * 0.13); c.lineTo(k * s + s * 0.07, 0); c.lineTo(k * s - s * 0.07, s * 0.13); c.strokeStyle = 'rgba(40,60,120,.5)'; c.lineWidth = s * 0.055; c.lineCap = 'butt'; c.lineJoin = 'miter'; c.stroke(); }
    });
    for (const [x, y] of points.slice(1, -1)) { c.beginPath(); c.arc(x, y, s * 0.3, 0, TAU); c.fillStyle = '#a7b0ca'; c.fill(); c.strokeStyle = 'rgba(28,36,70,.55)'; c.lineWidth = s * 0.025; c.stroke(); c.beginPath(); c.arc(x, y, s * 0.2, 0, TAU); c.stroke(); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.047) * s * 0.25, y + Math.sin(i * 1.047) * s * 0.25, s * 0.018, 0, TAU); c.fillStyle = 'rgba(28,36,70,.7)'; c.fill(); } }
  }

  TD.art = { TAU, SUN, sunFor, shade, ball, body, glow, gloss, creatures, towerBase, heads, station, rock, space, bridge };
})();
