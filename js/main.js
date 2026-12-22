// Ties it together: the clock, taps, buttons and panels.
(function () {
  const { engine: E, render: R, sound: S, text: T } = TD;
  const $ = (id) => document.getElementById(id);
  const canvas = $('field');
  const ui = { picked: null, selected: null, hover: null };
  let game = E.create();
  let running = false; // false while a full-screen panel is open
  let speed = 1;
  let lastTime = 0;
  let debt = 0;

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const readBest = () => { try { return Number(localStorage.getItem('td-best')) || 0; } catch { return 0; } };
  const saveBest = (n) => { try { if (n > readBest()) localStorage.setItem('td-best', n); } catch { /* private window */ } };

  // The game is written down between waves; leaving in mid-wave comes back to the start of that wave.
  const keep = () => { const note = E.save(game); if (note) try { localStorage.setItem('td-game', JSON.stringify(note)); } catch { /* private window */ } };
  const forget = () => { try { localStorage.removeItem('td-game'); } catch { /* private window */ } };
  const kept = () => { try { const g = E.load(JSON.parse(localStorage.getItem('td-game'))); return g && (g.wave || g.towers.length) ? g : null; } catch { return null; } };

  let toastTimer;
  function toast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1700);
  }

  // ---- bottom bar
  for (const [type, t] of Object.entries(TD.towers)) {
    const b = el('button', 'card');
    b.dataset.tower = type;
    b.style.setProperty('--tone', t.color);
    b.append(el('canvas'), el('b', '', t.name), el('small', '', t.about), el('span', 'price', t.cost));
    $('cards').append(b);
  }

  function pick(type) {
    if (game.money < TD.towers[type].cost && ui.picked !== type) return toast(T.noMoney);
    ui.picked = ui.picked === type ? null : type;
    refresh();
  }

  function select(tower) {
    ui.selected = tower;
    ui.picked = null;
    ui.hover = null;
    if (tower) buildPanel();
    refresh();
  }

  // The three basic tracks show "now ← next"; a special trick shows what the next level gives.
  function trackValue(type, track, level) {
    const { at, show } = TD.tracks[track];
    const next = Math.min(level + 1, TD.config.maxLevel);
    if (show) return show(at[next]);
    const base = TD.towers[type][{ power: 'damage', rate: 'rate', range: 'range' }[track]];
    const digits = track === 'power' ? (base < 10 ? 1 : 0) : track === 'rate' ? 2 : 1;
    const value = (l) => (base * at[l]).toFixed(digits);
    return next === level ? value(level) : `${value(level)} ← ${value(next)}`;
  }

  function buildPanel() {
    const t = ui.selected;
    const kind = TD.towers[t.type];
    $('panel-name').textContent = kind.name;
    $('panel-count').textContent = T.upgrades(E.upgradesOf(t), kind.tracks.length * TD.config.maxLevel);
    $('sell').textContent = `${T.sell} ${E.sellValue(t)}`;
    $('tracks').replaceChildren(...kind.tracks.map((track) => {
      const level = t.up[track];
      const cost = E.upgradeCost(t, track);
      const b = el('button', 'track');
      b.dataset.track = track;
      b.style.setProperty('--tone', kind.color);
      const pips = el('span', 'pips');
      for (let i = 0; i < TD.config.maxLevel; i++) pips.append(el('i', i < level ? 'on' : ''));
      b.append(el('b', '', TD.tracks[track].name), el('small', '', trackValue(t.type, track, level)), pips, el('span', cost === null ? 'full' : 'price', cost ?? T.full));
      return b;
    }));
  }

  // A tower can be tapped and then placed, or dragged straight from its card onto the map.
  let drag = null;
  $('cards').addEventListener('click', (e) => { const b = e.target.closest('[data-tower]'); if (b && !(drag && drag.moved)) pick(b.dataset.tower); drag = null; });
  $('cards').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-tower]');
    drag = b ? { type: b.dataset.tower, x: e.clientX, y: e.clientY, moved: false } : null;
  });
  addEventListener('pointermove', (e) => {
    if (!drag || !running) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 14) return;
      if (game.money < TD.towers[drag.type].cost) { drag = null; return toast(T.noMoney); }
      drag.moved = true;
      ui.picked = drag.type;
      refresh();
    }
    ui.hover = cellOf(e);
  });
  addEventListener('pointerup', (e) => {
    if (!drag || !drag.moved) return;
    const { x, y } = cellOf(e);
    if (document.elementFromPoint(e.clientX, e.clientY) === canvas) { if (!E.build(game, ui.picked, x, y)) toast(T.blocked); }
    ui.picked = ui.hover = null;
    setTimeout(() => { drag = null; }, 0);
    refresh();
  });
  addEventListener('pointercancel', () => { if (drag) { drag = null; ui.picked = ui.hover = null; refresh(); } });
  $('tracks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-track]');
    if (!b || !ui.selected) return;
    const cost = E.upgradeCost(ui.selected, b.dataset.track);
    if (cost === null) return;
    if (!E.upgrade(game, ui.selected, b.dataset.track)) return toast(T.noMoney);
    buildPanel();
    refresh();
  });
  $('sell').addEventListener('click', () => { if (ui.selected) { E.sell(game, ui.selected); select(null); } });
  $('close').addEventListener('click', () => select(null));
  $('start').addEventListener('click', () => { E.startWave(game); refresh(); });

  // ---- the map
  const cellOf = (e) => { const b = canvas.getBoundingClientRect(); return R.cellAt(e.clientX - b.left, e.clientY - b.top); };
  // On a touch screen the tower shows under the finger, and is built where the finger lifts.
  canvas.addEventListener('pointerdown', (e) => { ui.hover = cellOf(e); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) ui.hover = cellOf(e); });
  canvas.addEventListener('pointerleave', () => { if (!drag) ui.hover = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') ui.hover = null;
    if (!running || e.button || (drag && drag.moved)) return; // a drag from a card is finished below
    const { x, y } = cellOf(e);
    const tower = E.towerAt(game, x, y);
    if (tower) return select(tower === ui.selected ? null : tower);
    if (!ui.picked) {
      if (ui.selected) return select(null);
      if (E.canBuild(game, x, y)) toast(T.pickFirst);
      return;
    }
    if (!E.canBuild(game, x, y)) return toast(T.blocked);
    if (!E.build(game, ui.picked, x, y)) return toast(T.noMoney);
    if (game.money < TD.towers[ui.picked].cost) ui.picked = null;
    refresh();
  });

  // ---- top bar
  $('pause').addEventListener('click', () => openSheet('paused'));
  $('speed').addEventListener('click', () => { speed = (speed % 3) + 1; refresh(); });
  $('sound').addEventListener('click', () => { S.wake(); S.toggle(); refresh(); });
  document.addEventListener('pointerdown', S.wake);
  document.addEventListener('visibilitychange', () => { if (document.hidden && running && game.status === 'wave') openSheet('paused'); });
  document.addEventListener('keydown', (e) => {
    if (!running) return;
    const type = Object.keys(TD.towers)[Number(e.key) - 1];
    if (type) { if (ui.selected) select(null); pick(type); }
    else if (e.key === 'Escape') select(null);
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (game.status === 'ready') E.startWave(game); else openSheet('paused'); refresh(); }
  });

  function set(id, value) { const n = $(id); if (n.textContent !== String(value)) n.textContent = value; }
  function refresh() {
    set('lives', game.lives);
    set('money', game.money);
    set('wave', `${game.wave}/${TD.waves.length}`);
    set('speed', `×${speed}`);
    $('sound').classList.toggle('off', S.isMuted());
    $('sound').setAttribute('aria-pressed', String(!S.isMuted()));
    $('build').hidden = !!ui.selected;
    $('panel').hidden = !ui.selected;
    for (const b of $('cards').children) {
      b.classList.toggle('poor', game.money < TD.towers[b.dataset.tower].cost);
      b.classList.toggle('on', ui.picked === b.dataset.tower);
      b.setAttribute('aria-pressed', String(ui.picked === b.dataset.tower));
    }
    if (ui.selected) for (const b of $('tracks').children) {
      const cost = E.upgradeCost(ui.selected, b.dataset.track);
      b.classList.toggle('poor', cost !== null && game.money < cost);
    }
    const ready = game.status === 'ready';
    $('start').disabled = !ready;
    set('start-title', ready ? T.startWave(game.wave + 1) : T.waveRunning(game.wave));
    const next = ready ? TD.waves[game.wave].map(([type, n]) => `${n} ${TD.enemies[type].name}`).join(', ') : T.left(game.enemies.length + game.queue.length);
    set('start-note', next);
  }

  // ---- full-screen panels
  function openSheet(kind) {
    running = false;
    const box = $('sheet-body');
    const parts = [];
    const button = (label, cls, action) => { const b = el('button', cls, label); b.addEventListener('click', action); return b; };
    const row = (types, name) => {
      const r = el('div', 'parade');
      for (const type of types) { const c = el('canvas'); r.append(c); requestAnimationFrame(() => R.icon(c, name, type)); }
      return r;
    };
    if (kind === 'intro') {
      parts.push(row(['grunt', 'drone', 'tank', 'manta', 'blob'], 'enemy'), el('h1', '', T.title), el('p', '', T.intro));
      const list = el('ul');
      T.help.forEach((h) => list.append(el('li', '', h)));
      parts.push(list);
      const old = kept();
      if (readBest()) parts.push(el('p', 'best', `${T.best}: ${T.wave} ${readBest()}`));
      if (old) parts.push(button(T.carryOn(old.wave + 1), 'main', () => { game = TD.game = old; closeSheet(); }), button(T.fresh, 'second', restart));
      else parts.push(button(T.play, 'main', closeSheet));
    } else if (kind === 'paused') {
      parts.push(el('h1', '', T.paused), button(T.resume, 'main', closeSheet), button(T.restart, 'second', restart));
    } else {
      const won = kind === 'won';
      if (won) {
        const stars = el('div', 'stars');
        stars.setAttribute('aria-label', `${E.stars(game)}/3`);
        for (let i = 0; i < 3; i++) stars.append(el('span', i < E.stars(game) ? 'on' : '', '★'));
        parts.push(stars);
      } else parts.push(row(['grunt', 'mothership', 'grunt'], 'enemy'));
      parts.push(el('h1', '', won ? T.won : T.lost), el('p', '', won ? T.wonNote(game.lives) : T.lostNote(game.wave)), button(T.again, 'main', restart));
    }
    box.replaceChildren(...parts);
    $('sheet').hidden = false;
    box.querySelector('.main').focus({ preventScroll: true });
  }
  function closeSheet() { $('sheet').hidden = true; running = true; refresh(); }
  function restart() { forget(); game = E.create(); TD.game = game; R.clearEffects(); speed = 1; select(null); closeSheet(); }

  function handle(e) {
    S.play(e.type);
    R.addEffect(e);
    if (['build', 'upgrade', 'sell', 'waveDone'].includes(e.type)) keep();
    if (e.type === 'waveDone') { saveBest(e.wave); toast(T.waveDone(e.wave, e.bonus)); }
    if (e.type === 'boss') toast(T.bossComing(TD.enemies[e.enemy].name));
    if (e.type === 'won') saveBest(game.wave);
    if (e.type === 'won' || e.type === 'lost') { forget(); select(null); setTimeout(() => openSheet(e.type), 700); }
  }

  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (running) {
      debt += dt * speed;
      while (debt >= STEP) { E.step(game, STEP); debt -= STEP; }
      const events = game.events;
      game.events = [];
      events.forEach(handle);
      refresh();
    }
    R.draw(canvas, game, ui, now / 1000, running ? dt : 0);
    requestAnimationFrame(frame);
  }

  function layout() {
    R.resize(canvas);
    for (const b of $('cards').children) R.icon(b.querySelector('canvas'), 'tower', b.dataset.tower);
  }
  new ResizeObserver(layout).observe(canvas.parentElement);
  // Installed on a tablet or phone: works without internet, and the screen stays on during play.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  let awake = null;
  const stayAwake = async () => { try { if (!document.hidden && (!awake || awake.released)) awake = await navigator.wakeLock.request('screen'); } catch { /* not supported */ } };
  document.addEventListener('pointerup', stayAwake);

  TD.game = game;
  layout();
  refresh();
  openSheet('intro');
  requestAnimationFrame(frame);
})();
