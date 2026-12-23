// Small synthesized sounds, no audio files.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  let audio = null, out = null, hiss = null;
  let muted = false;
  try { muted = localStorage.getItem('td-muted') === '1'; } catch { /* private window */ }
  const last = {};
  // A sound is one or more layers: [wave shape or a kind of hiss, from Hz, to Hz, seconds, loudness, starts after, seconds to swell].
  // Hiss: 'low' keeps what is under the Hz, 'band' what is around it, 'high' what is above it.
  const SOUNDS = {
    boom: [['triangle', 150, 45, 0.22, 0.13]],
    kill: [['triangle', 520, 900, 0.07, 0.04]],
    build: [['triangle', 260, 520, 0.12, 0.12]],
    upgrade: [['triangle', 500, 1200, 0.2, 0.1]],
    lay: [['triangle', 240, 110, 0.12, 0.13]],
    made: [['triangle', 380, 480, 0.07, 0.035]],
    sell: [['triangle', 500, 250, 0.14, 0.1]],
    leak: [['sawtooth', 220, 80, 0.4, 0.12]],
    boss: [['sawtooth', 90, 60, 1, 0.16]],
    waveDone: [['triangle', 520, 1040, 0.4, 0.12]],
    won: [['triangle', 400, 1600, 1, 0.14]],
    lost: [['sawtooth', 300, 50, 1.1, 0.12]],
  };
  // Least seconds between two of the same.
  const GAP = { laser: 0.09, missile: 0.12, tesla: 0.12, particle: 0.2, boom: 0.08, hit: 0.08, barrel: 0.08, kill: 0.06, made: 0.1, leak: 0.15, boss: 1 };
  // The sounds of the towers, to choose from. `hit` is the landing of a missile.
  const CHOICES = {
    laser: [
      { name: 'פיו רך', fire: [['sine', 1300, 380, 0.13, 0.1]] },
      { name: 'פעמון', fire: [['sine', 1568, 1560, 0.3, 0.06], ['sine', 3136, 3130, 0.14, 0.022]] },
      { name: 'טיפה', fire: [['sine', 380, 1050, 0.09, 0.11]] },
      { name: 'נקישה', fire: [['band', 2600, 1800, 0.04, 0.18], ['triangle', 640, 420, 0.06, 0.09]] },
    ],
    particle: [
      { name: 'זמזום', fire: [['triangle', 110, 100, 0.4, 0.1, 0, 0.05], ['triangle', 223, 203, 0.36, 0.06, 0, 0.05]] },
      { name: 'גל רך', fire: [['band', 400, 1500, 0.45, 0.09, 0, 0.18], ['sine', 170, 300, 0.45, 0.06, 0, 0.15]] },
      { name: 'ניצוצות', fire: [['high', 5000, 4000, 0.03, 0.06], ['high', 6000, 5000, 0.03, 0.05, 0.06], ['high', 4500, 4000, 0.04, 0.06, 0.1], ['high', 6500, 5000, 0.03, 0.04, 0.19]] },
      { name: 'פעימה עמוקה', fire: [['sine', 150, 62, 0.4, 0.16]] },
    ],
    missile: [
      { name: 'רקטה', fire: [['low', 400, 2200, 0.5, 0.17, 0, 0.12]], hit: [['low', 900, 90, 0.4, 0.22], ['sine', 110, 42, 0.32, 0.2]] },
      { name: 'שריקה', fire: [['sine', 700, 1500, 0.38, 0.035, 0, 0.08]], hit: [['sine', 160, 48, 0.28, 0.24]] },
      { name: 'פופ', fire: [['sine', 340, 130, 0.12, 0.13], ['band', 900, 500, 0.08, 0.08]], hit: [['band', 500, 160, 0.26, 0.6], ['sine', 120, 55, 0.18, 0.12]] },
      { name: 'זיקוק', fire: [['band', 900, 3200, 0.4, 0.07, 0, 0.1]], hit: [['sine', 140, 50, 0.2, 0.16], ['high', 3500, 3000, 0.04, 0.05, 0.08], ['high', 4500, 3500, 0.04, 0.05, 0.15], ['high', 5000, 4000, 0.05, 0.04, 0.24]] },
    ],
    tesla: [
      { name: 'ברק', fire: [['high', 2500, 1200, 0.1, 0.1], ['low', 1600, 120, 0.32, 0.16, 0.03]] },
      { name: 'רעם רחוק', fire: [['low', 420, 80, 0.7, 0.3, 0, 0.06]] },
      { name: 'קשת חשמלית', fire: [['band', 2200, 1900, 0.05, 0.13], ['band', 2600, 2000, 0.05, 0.12, 0.07], ['band', 1900, 1500, 0.09, 0.13, 0.14]] },
      { name: 'צליל קסם', fire: [['triangle', 660, 655, 0.35, 0.05], ['triangle', 990, 985, 0.3, 0.035, 0.05], ['triangle', 1320, 1310, 0.3, 0.025, 0.1]] },
    ],
    barrel: [
      { name: 'פיצוץ עמוק', hit: [['low', 1100, 70, 0.6, 0.34], ['sine', 95, 32, 0.5, 0.3]] },
      { name: 'רעם מתגלגל', hit: [['low', 700, 90, 0.4, 0.3], ['low', 450, 70, 0.5, 0.24, 0.18], ['low', 300, 60, 0.6, 0.2, 0.4]] },
      { name: 'בום מצויר', hit: [['sine', 320, 45, 0.35, 0.32], ['band', 800, 300, 0.1, 0.16]] },
      { name: 'פיצוץ ורסיסים', hit: [['low', 1500, 100, 0.35, 0.3], ['band', 2600, 2000, 0.04, 0.12, 0.2], ['band', 3200, 2400, 0.04, 0.1, 0.29], ['band', 2100, 1700, 0.05, 0.09, 0.4]] },
    ],
  };
  const chosen = Object.fromEntries(Object.keys(CHOICES).map((t) => [t, 0]));
  try { const kept = JSON.parse(localStorage.getItem('td-tones')) || {}; for (const t in chosen) if (CHOICES[t][kept[t]]) chosen[t] = kept[t]; } catch { /* nothing kept */ }

  // Everything passes one limiter, so a crowded wave does not get harsh.
  function connect(ctx) {
    const end = ctx.createDynamicsCompressor();
    end.connect(ctx.destination);
    return end;
  }
  function noise(ctx) {
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  const HISS = { low: 'lowpass', band: 'bandpass', high: 'highpass' };
  function layer(ctx, end, rustle, now, [shape, from, to, long, loud, after = 0, swell = 0.004]) {
    const at = now + after, v = ctx.createGain();
    let src, pitch;
    if (HISS[shape]) {
      src = ctx.createBufferSource(); src.buffer = rustle; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = HISS[shape]; pitch = f.frequency;
      src.connect(f).connect(v);
    } else { src = ctx.createOscillator(); src.type = shape; pitch = src.frequency; src.connect(v); }
    pitch.setValueAtTime(from, at);
    pitch.exponentialRampToValueAtTime(to, at + long);
    v.gain.setValueAtTime(0.0001, at);
    v.gain.exponentialRampToValueAtTime(loud, at + swell);
    v.gain.exponentialRampToValueAtTime(0.0001, at + long);
    v.connect(end);
    src.start(at, HISS[shape] ? Math.random() * 0.9 : undefined);
    src.stop(at + long);
  }
  const sing = (layers, after = 0) => { for (const l of layers) layer(audio, out, hiss, audio.currentTime + after, l); };

  // `kind`: whose explosion it is.
  function play(name, kind) {
    if (muted || !audio) return;
    if (name === 'boom' && kind === 'barrel') name = 'barrel';
    else if (name === 'boom' && kind === 'missile') name = 'hit';
    const mine = name === 'hit' ? CHOICES.missile[chosen.missile].hit : name === 'barrel' ? CHOICES.barrel[chosen.barrel].hit : CHOICES[name] ? CHOICES[name][chosen[name]].fire : SOUNDS[name];
    if (!mine) return;
    const now = audio.currentTime;
    if (now - (last[name] ?? -9) < (GAP[name] || 0)) return;
    last[name] = now;
    sing(mine);
  }
  // Choosing a tower's sound plays it, also while the game is muted.
  function choose(tower, i) {
    chosen[tower] = i;
    try { localStorage.setItem('td-tones', JSON.stringify(chosen)); } catch { /* private window */ }
    wake();
    if (!audio) return;
    const { fire, hit } = CHOICES[tower][i];
    if (fire) sing(fire);
    if (hit) sing(hit, fire ? 0.6 : 0);
  }
  // Browsers allow sound only after a tap.
  function wake() { try { if (!audio) { audio = new AudioContext(); out = connect(audio); hiss = noise(audio); } audio.resume(); } catch { /* no sound here */ } }
  function toggle() {
    muted = !muted;
    try { localStorage.setItem('td-muted', muted ? '1' : '0'); } catch { /* private window */ }
    return muted;
  }
  TD.sound = { play, wake, toggle, choose, chosen, CHOICES, isMuted: () => muted, parts: { connect, noise, layer } };
})();
