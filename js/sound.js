// Small synthesized sounds, no audio files.
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  let audio = null;
  let muted = false;
  try { muted = localStorage.getItem('td-muted') === '1'; } catch { /* private window */ }
  const last = {};
  // [wave shape, from Hz, to Hz, seconds, loudness, least seconds between two of the same]
  const SOUNDS = {
    laser: ['square', 1100, 500, 0.06, 0.018, 0.09],
    missile: ['sawtooth', 180, 420, 0.16, 0.035, 0.12],
    tesla: ['sawtooth', 2600, 90, 0.2, 0.05, 0.12],
    particle: ['sawtooth', 210, 90, 0.34, 0.03, 0.2],
    zap: ['sawtooth', 1500, 300, 0.07, 0.014, 0.08],
    boom: ['triangle', 150, 45, 0.22, 0.13, 0.08],
    kill: ['triangle', 520, 900, 0.07, 0.04, 0.06],
    build: ['triangle', 260, 520, 0.12, 0.12, 0],
    upgrade: ['triangle', 500, 1200, 0.2, 0.1, 0],
    lay: ['triangle', 240, 110, 0.12, 0.13, 0],
    made: ['triangle', 380, 480, 0.07, 0.035, 0.1],
    sell: ['triangle', 500, 250, 0.14, 0.1, 0],
    leak: ['sawtooth', 220, 80, 0.4, 0.12, 0.15],
    boss: ['sawtooth', 90, 60, 1, 0.16, 1],
    waveDone: ['triangle', 520, 1040, 0.4, 0.12, 0],
    won: ['triangle', 400, 1600, 1, 0.14, 0],
    lost: ['sawtooth', 300, 50, 1.1, 0.12, 0],
  };
  function play(name) {
    const s = SOUNDS[name];
    if (!s || muted || !audio) return;
    const now = audio.currentTime;
    if (now - (last[name] ?? -9) < s[5]) return;
    last[name] = now;
    const o = audio.createOscillator();
    const v = audio.createGain();
    o.type = s[0];
    o.frequency.setValueAtTime(s[1], now);
    o.frequency.exponentialRampToValueAtTime(s[2], now + s[3]);
    v.gain.setValueAtTime(s[4], now);
    v.gain.exponentialRampToValueAtTime(0.0001, now + s[3]);
    o.connect(v).connect(audio.destination);
    o.start(now);
    o.stop(now + s[3]);
  }
  // Browsers allow sound only after a tap.
  function wake() { try { audio = audio || new AudioContext(); audio.resume(); } catch { /* no sound here */ } }
  function toggle() {
    muted = !muted;
    try { localStorage.setItem('td-muted', muted ? '1' : '0'); } catch { /* private window */ }
    return muted;
  }
  TD.sound = { play, wake, toggle, isMuted: () => muted };
})();
