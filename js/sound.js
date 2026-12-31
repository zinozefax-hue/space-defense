// Every sound is a recording from sounds/ (see SOURCES.md there).
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  let audio = null, out = null;
  let muted = false;
  try { muted = localStorage.getItem('td-muted') === '1'; } catch { /* private window */ }
  const last = {};
  // Opened as a plain file the recordings cannot be read; then these simple tones stand in for them:
  // layers of [wave shape, from Hz, to Hz, seconds, loudness].
  const PLAIN = {
    laser: [['sine', 1300, 380, 0.13, 0.08]],
    particle: [['sine', 150, 62, 0.4, 0.16]],
    missile: [['sine', 700, 1500, 0.38, 0.035]],
    'missile-hit': [['sine', 160, 48, 0.28, 0.24]],
    tesla: [['triangle', 660, 90, 0.3, 0.1]],
    barrel: [['sine', 320, 45, 0.35, 0.32]],
    kill: [['triangle', 520, 900, 0.07, 0.04]],
    build: [['triangle', 260, 520, 0.12, 0.12]],
    upgrade: [['triangle', 500, 1200, 0.2, 0.1]],
    hero: [['triangle', 900, 200, 0.12, 0.05]],
    storm: [['sawtooth', 120, 40, 0.7, 0.14]],
    guided: [['sine', 90, 420, 0.7, 0.1]],
    'guided-hit': [['sine', 200, 34, 0.6, 0.4]],
    lay: [['triangle', 240, 110, 0.12, 0.13]],
    sell: [['triangle', 500, 250, 0.14, 0.1]],
    leak: [['sawtooth', 220, 80, 0.4, 0.12]],
    boss: [['sawtooth', 90, 60, 1, 0.16]],
    waveDone: [['triangle', 520, 1040, 0.4, 0.12]],
    won: [['triangle', 400, 1600, 1, 0.14]],
    lost: [['sawtooth', 300, 50, 1.1, 0.12]],
  };
  // Least seconds between two of the same.
  const GAP = { hero: 0.22, storm: 1, laser: 0.09, missile: 0.12, tesla: 0.12, particle: 0.2, 'missile-hit': 0.08, barrel: 0.08, kill: 0.06, lay: 0.1, leak: 0.15, boss: 1 };
  // The sounds to choose from: the names of sounds/<tower>-1.wav, -2 and so on. A missile also has a landing (missile-hit).
  const CHOICES = {
    laser: ['קרן אור', 'קרן כבדה', 'פולס אנרגיה', 'נשק חלל'],
    particle: ['שדה כוח', 'מתח גבוה', 'גל אנרגיה', 'פריקה'],
    missile: ['רקטה כבדה', 'טיל מהיר', 'תותח ושריקה', 'שיגור לחלל'],
    tesla: ['מכת ברק', 'סליל מתח', 'רעם כבד', 'קשת חשמלית'],
    barrel: ['פיצוץ ענק', 'פיצוץ אש', 'תותח', 'פיצוץ ורסיסים'],
    kill: ['מתכת נשברת', 'פיצוץ וחלקים', 'קצר חשמלי'],
    leak: ['פגיעה בחומה', 'אזעקה', 'גונג עמוק'],
    build: ['הנחת אבן', 'נעילה מכנית', 'חללית'],
    upgrade: ['טעינת כוח', 'צלצול', 'כלי עבודה'],
    boss: ['צעדי ענק', 'מנוע ענק', 'איום'],
    waveDone: ['תופי פלדה', 'כלי מיתר', 'סקסופון'],
    won: ['תזמורת', 'פסנתר', 'קסם'],
    lost: ['מנגינה עצובה', 'כיבוי מערכות', 'התמוטטות'],
  };
  const LOUD = { hero: 0.28, storm: 0.8, laser: 0.4, particle: 0.6, missile: 0.5, 'missile-hit': 0.75, tesla: 0.75, barrel: 1.1, kill: 0.4, leak: 1, build: 0.6, upgrade: 0.65, boss: 1, waveDone: 0.7, won: 0.9, lost: 0.9, lay: 0.45, guided: 0.8, 'guided-hit': 1.3, sell: 0.55 };
    const chosen = { laser: 2, particle: 1, missile: 0, tesla: 0, barrel: 3, kill: 0, leak: 0, build: 0, upgrade: 0, boss: 0, waveDone: 0, won: 2, lost: 0 }; // Dad's choice, counted from 0; a player can pick others on their own device
  try { const kept = JSON.parse(localStorage.getItem('td-sounds')) || {}; for (const t in chosen) if (CHOICES[t][kept[t]]) chosen[t] = kept[t]; } catch { /* nothing kept */ }

  const tapes = {}; // file name: the recording, 'none' when it cannot be read, or the wait for it
  function load(name) {
    return (tapes[name] ??= fetch(`sounds/${name}.wav`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then((b) => audio.decodeAudioData(b)).catch(() => 'none').then((t) => (tapes[name] = t)));
  }
  const OWN = { guided: 'missile-4', 'guided-hit': 'barrel-1', hero: 'tesla-4', storm: 'tesla-3' }; // the guided missile and the hero use recordings that no other tower plays
  const fileOf = (sound) => OWN[sound] || `${sound}-${(chosen[sound.split('-')[0]] || 0) + 1}`;
  // side: -1 left to 1 right. Every shot is a touch higher or lower than the one before.
  function tape(sound, name, side = 0, after = 0, louder = 1) {
    const t = tapes[name];
    if (t === 'none') return sing(PLAIN[sound], after);
    if (!t || t.then) { load(name); return; }
    const src = audio.createBufferSource(), v = audio.createGain();
    src.buffer = t; src.playbackRate.value = 0.94 + Math.random() * 0.12;
    v.gain.value = LOUD[sound] * louder;
    src.connect(v);
    if (side && audio.createStereoPanner) { const p = audio.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, side)); v.connect(p).connect(out); } else v.connect(out);
    src.start(audio.currentTime + after);
  }

  // Everything passes one limiter, so a crowded wave does not get harsh.
  function connect(ctx) {
    const end = ctx.createDynamicsCompressor();
    const all = ctx.createGain(); all.gain.value = 0.75; // leaves room, so nothing crackles
    end.connect(all).connect(ctx.destination);
    return end;
  }
  function sing(layers, after = 0) {
    for (const [shape, from, to, long, loud] of layers) {
      const at = audio.currentTime + after, o = audio.createOscillator(), v = audio.createGain();
      o.type = shape;
      o.frequency.setValueAtTime(from, at);
      o.frequency.exponentialRampToValueAtTime(to, at + long);
      v.gain.setValueAtTime(loud, at);
      v.gain.exponentialRampToValueAtTime(0.0001, at + long);
      o.connect(v).connect(out);
      o.start(at);
      o.stop(at + long);
    }
  }

  // `kind`: whose explosion it is. `side`: where on the screen, -1 left to 1 right.
  function play(name, kind, side) {
    if (muted || !audio) return;
    if (name === 'boom') name = kind === 'barrel' ? 'barrel' : kind === 'guided' ? 'guided-hit' : 'missile-hit';
    if (!LOUD[name]) return;
    const now = audio.currentTime;
    if (now - (last[name] ?? -9) < (GAP[name] || 0)) return;
    last[name] = now;
    tape(name, fileOf(name), side);
  }
  // Choosing a tower's sound plays it, also while the game is muted.
  let turn = 0;
  async function choose(tower, i) {
    chosen[tower] = i;
    try { localStorage.setItem('td-sounds', JSON.stringify(chosen)); } catch { /* private window */ }
    wake();
    if (!audio) return;
    const mine = ++turn, sounds = tower === 'missile' ? ['missile', 'missile-hit'] : [tower], files = sounds.map(fileOf);
    await Promise.all(files.map(load));
    if (mine === turn) sounds.forEach((s, n) => tape(s, files[n], 0, n * 0.9, 1.3)); // only the last one touched is heard
  }
  // Browsers allow sound only after a tap.
  function wake() { try { if (!audio) { audio = new AudioContext(); out = connect(audio); for (const s in LOUD) load(fileOf(s)); } audio.resume(); } catch { /* no sound here */ } }
  function toggle() {
    muted = !muted;
    try { localStorage.setItem('td-muted', muted ? '1' : '0'); } catch { /* private window */ }
    return muted;
  }
  TD.sound = { play, wake, toggle, choose, chosen, CHOICES, isMuted: () => muted, tapes };
})();
