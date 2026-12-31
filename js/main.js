// Ties it together: the clock, taps, buttons and panels.
(function () {
  const { engine: E, render: R, sound: S, text: T } = TD;
  const $ = (id) => document.getElementById(id);
  const canvas = $('field');
  const ui = { picked: null, selected: null, hover: null, lead: null };
  let game = E.create();
  let running = false; // false while a full-screen panel is open
  let speed = 1;
  let lastTime = 0;
  let debt = 0;

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  // How far the player has come: the highest stage that is open, and the stars of every stage that was won.
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const LAST = TD.stages.length;
  const reached = () => Math.min(LAST, read('td-stage') || (read('td-best') >= 20 ? 2 : 1)); // whoever won before there were stages has won the first
  const starsOf = () => read('td-stars') || {};
  // The hero's upgrades. They are his for good once a stage is won with them; a stage that is lost or left gives back what he came with.
  const skills = () => read('td-skills');
  function passed(stage, stars) {
    try {
      const had = skills() || {}, now = game.hero.up;
      localStorage.setItem('td-skills', JSON.stringify(Object.fromEntries(Object.keys(now).map((k) => [k, Math.max(now[k], had[k] || 0)]))));
      localStorage.setItem('td-stage', Math.max(reached(), Math.min(LAST, stage + 1)));
      localStorage.setItem('td-stars', JSON.stringify({ ...starsOf(), [stage]: Math.max(stars, starsOf()[stage] || 0) }));
    } catch { /* private window */ }
  }

  // The game is written down between waves; leaving in mid-wave comes back to the start of that wave.
  const keep = () => { const note = E.save(game); if (note) try { localStorage.setItem('td-game', JSON.stringify(note)); } catch { /* private window */ } };
  // What the player saved on purpose stays aside, so leaving without saving can go back to it.
  const pin = () => { keep(); try { const note = localStorage.getItem('td-game'); if (note) localStorage.setItem('td-saved', note); } catch { /* private window */ } };
  const pinned = () => { try { return localStorage.getItem('td-saved'); } catch { return null; } };
  const forget = () => { try { localStorage.removeItem('td-game'); localStorage.removeItem('td-saved'); } catch { /* private window */ } };
  const kept = () => { try { const g = E.load(JSON.parse(localStorage.getItem('td-game'))); return g && (g.wave || g.towers.length) ? g : null; } catch { return null; } finally { E.enter(game.stage); } };

  let toastTimer;
  function toast(message, long = 1700) {
    $('toast').textContent = message;
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), long);
  }

  // ---- bottom bar
  for (const [type, t] of Object.entries(TD.towers)) {
    const b = el('button', 'card');
    b.dataset.tower = type;
    b.style.setProperty('--tone', t.color);
    b.append(el('canvas'), el('b', '', t.name), el('span', 'price', t.cost));
    $('cards').append(b);
  }

  // Only the towers this world offers. They stand in a gentle arch: the outer ones a little lower.
  function shop() {
    for (const b of $('cards').children) b.hidden = !E.offered(b.dataset.tower, game.stage);
    const all = [...$('cards').children].filter((b) => !b.hidden);
    all.forEach((b, i) => { b.style.setProperty('--b', (((i / (all.length - 1)) * 2 - 1) ** 2).toFixed(2)); R.icon(b.querySelector('canvas'), 'tower', b.dataset.tower); });
    document.body.style.setProperty('--n', all.length);
  }

  function pick(type) {
    if (!E.offered(type, game.stage)) return;
    if (game.money < TD.towers[type].cost && ui.picked !== type) return toast(T.noMoney);
    if (ui.selected) select(null);
    ui.picked = ui.picked === type ? null : type;
    refresh();
  }

  function select(tower) {
    ui.selected = tower;
    ui.picked = null;
    ui.hover = null;
    if (tower) { $('toast').classList.remove('on'); $('ring').classList.add('opening'); buildRing(); }
    if (tower) { const at = getComputedStyle($('ring')), n = (v) => parseFloat(at.getPropertyValue(v)); R.focus(tower, n('--rx') * (tower === game.hero ? 1 : 0.87) + n('--w') / 2 + 8, n('--ry') + n('--h') / 2 + 8); } else R.focus(null);
    refresh();
  }

  // The three basic tracks show "now ← next"; a special trick shows what the next level gives.
  function trackValue(type, track, level) {
    if (type === 'hero') { const h = TD.hero.track[track]; return h.show(h.at(Math.min(level + 1, TD.hero.maxLevel))); }
    const { at, show } = TD.tracks[track];
    const next = Math.min(level + 1, TD.config.maxLevel);
    if (show) return show(at[next]);
    const base = TD.towers[type][{ power: 'damage', rate: 'rate', range: 'range' }[track]];
    const digits = track === 'power' ? (base < 10 ? 1 : 0) : track === 'rate' ? 2 : 1;
    const value = (l) => (base * at[l]).toFixed(digits);
    return next === level ? value(level) : `${value(level)} ← ${value(next)}`;
  }

  // The upgrades stand in a ring around the tower itself: five of them, and selling at the bottom.
  function buildRing() {
    const t = ui.selected, kind = TD.kind(t.type), hero = t.type === 'hero', most = hero ? TD.hero.maxLevel : TD.config.maxLevel, ring = $('ring');
    ring.classList.toggle('hero', hero);
    ring.hidden = false; // so its size can be measured
    ring.setAttribute('aria-label', `${kind.name}, ${T.upgrades(E.upgradesOf(t), kind.tracks.length * most)}`);
    const items = kind.tracks.map((track) => {
      const level = t.up[track];
      const cost = E.upgradeCost(t, track);
      const b = el('button', 'track');
      b.dataset.track = track;
      const pips = hero ? el('span', 'rung', T.level(level)) : el('span', 'pips');
      if (!hero) for (let i = 0; i < TD.config.maxLevel; i++) pips.append(el('i', i < level ? 'on' : ''));
      b.append(el('b', '', (hero ? TD.hero.track : TD.tracks)[track].name), el('small', '', trackValue(t.type, track, level)), pips, el('span', cost === null ? 'full' : 'price', cost ?? T.full));
      return b;
    });
    // Eight for the hero, in a square around him. A tower has five, and selling at the bottom.
    if (hero) items.forEach((b, i) => { const [x, y] = [[1, -1], [0, -1], [-1, -1], [1, 0], [-1, 0], [1, 1], [0, 1], [-1, 1]][i]; b.style.setProperty('--x', x); b.style.setProperty('--y', y); });
    else {
      const sell = el('button', 'track');
      sell.id = 'sell';
      sell.append(el('b', '', T.sell), el('span', 'price', E.sellValue(t)));
      items.splice(3, 0, sell);
    }
    if (!hero) items.forEach((b, i) => { const a = (i / 6) * Math.PI * 2; b.style.setProperty('--x', Math.sin(a).toFixed(3)); b.style.setProperty('--y', (-Math.cos(a)).toFixed(3)); });
    ring.style.setProperty('--tone', kind.color);
    ring.replaceChildren(...items);
  }
  function placeRing() {
    if (!ui.selected) return;
    const [x, y] = R.px(ui.selected.x, ui.selected.y);
    $('ring').style.transform = `translate(${x.toFixed(1)}px, ${(y - R.view.hw * 0.4).toFixed(1)}px)`;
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
      if (ui.selected) select(null);
      ui.picked = drag.type;
      refresh();
    }
    ui.hover = padAt(e);
  });
  addEventListener('pointerup', (e) => {
    if (!drag || !drag.moved) return;
    const { x, y } = padAt(e);
    if (document.elementFromPoint(e.clientX, e.clientY) === canvas) { if (!E.build(game, ui.picked, x, y)) toast(T.blocked); }
    ui.picked = ui.hover = null;
    setTimeout(() => { drag = null; }, 0);
    refresh();
  });
  addEventListener('pointercancel', () => { if (drag) { drag = null; ui.picked = ui.hover = null; refresh(); } });
  $('ring').addEventListener('click', (e) => {
    const b = e.target.closest('button'), t = ui.selected;
    if (!b || !t) return;
    if (b.id === 'sell') { E.sell(game, t); return select(null); }
    if (E.upgradeCost(t, b.dataset.track) === null) return;
    if (!E.upgrade(game, t, b.dataset.track)) return toast(T.noMoney);
    $('ring').classList.remove('opening');
    buildRing();
    refresh();
  });
  $('start').addEventListener('click', () => { E.startWave(game); refresh(); });

  // ---- the map
  const cellOf = (e) => { const b = canvas.getBoundingClientRect(); return R.cellAt(e.clientX - b.left, e.clientY - b.top); };
  // The platform a finger means: the one under it, or a free one right beside it.
  const padAt = (e) => {
    const at = cellOf(e);
    if (E.canBuild(game, at.x, at.y) || E.towerAt(game, at.x, at.y)) return at;
    for (const [a, b] of [[1, 1], [0, 1], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, 1], [-1, -1]]) if (E.canBuild(game, at.x + a, at.y + b)) return { x: at.x + a, y: at.y + b };
    return at;
  };
  // One finger: place the chosen tower, or slide the map. Two fingers: closer or farther.
  const fingers = new Map();
  // The hero goes to the place on the path nearest to the finger. Beyond his border he goes only up to it.
  function send(e) {
    const [x, y] = spot(e), to = R.pathAt(x, y);
    try { localStorage.setItem('td-hero', '1'); } catch { /* private window */ }
    if (!E.sendHero(game, to.dist)) toast(T.heroGate);
  }
  let slide = null; // where a press started, and whether it became a slide or a pinch
  const spot = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (!running || e.button) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, spot(e));
    if (fingers.size === 1) {
      slide = { at: spot(e), moved: false };
      ui.hover = padAt(e);
      ui.lead = !ui.picked && R.heroAt(game, ...spot(e)) ? { moved: false } : null; // a finger on the hero can lead him along
    } else { ui.lead = null; slide = { at: spot(e), moved: true }; ui.hover = null; }
  });
  canvas.addEventListener('pointermove', (e) => {
    const old = fingers.get(e.pointerId), now = spot(e);
    if (!old) { if (e.pointerType === 'mouse') ui.hover = padAt(e); return; }
    if (ui.lead) {
      if (ui.lead.moved || Math.hypot(now[0] - slide.at[0], now[1] - slide.at[1]) > 12) { if (ui.selected) select(null); ui.lead.moved = true; E.sendHero(game, R.pathAt(...now).dist); }
      fingers.set(e.pointerId, now);
      return;
    }
    if (fingers.size === 2) {
      const other = [...fingers].find(([id]) => id !== e.pointerId)[1], far = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
      R.zoom(far(now) / far(old), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
      R.pan((now[0] - old[0]) / 2, (now[1] - old[1]) / 2);
    } else if (slide.moved && !ui.picked) R.pan(now[0] - old[0], now[1] - old[1]);
    else if (ui.picked && !slide.moved) ui.hover = padAt(e);
    else if (Math.hypot(now[0] - slide.at[0], now[1] - slide.at[1]) > 9) { slide.moved = true; R.pan(now[0] - old[0], now[1] - old[1]); }
    fingers.set(e.pointerId, now);
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = spot(e); R.zoom(Math.exp(-e.deltaY * 0.0014), x, y); }, { passive: false });
  canvas.addEventListener('pointerleave', () => { if (!drag) ui.hover = null; });
  canvas.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); ui.hover = ui.lead = null; });
  canvas.addEventListener('pointerup', (e) => {
    const mine = fingers.delete(e.pointerId);
    if (e.pointerType !== 'mouse') ui.hover = null;
    const lead = ui.lead;
    ui.lead = null;
    if (mine && running && lead) return lead.moved ? send(e) : select(ui.selected === game.hero ? null : game.hero);
    if (!mine || !running || slide.moved || (drag && drag.moved)) return; // a drag from a card is finished above
    const { x, y } = ui.picked ? padAt(e) : cellOf(e);
    const tower = E.towerAt(game, x, y) || (!ui.picked && R.towerAt(game, ...spot(e)));
    if (tower) return select(tower === ui.selected ? null : tower);
    if (!ui.picked) {
      const walk = E.pathCells.has(`${x},${y}`) && (!ui.selected || ui.selected === game.hero) && (ui.selected || R.pathAt(...spot(e)).dist >= E.gate - 1.5);
      if (walk) { if (ui.selected) select(null); return send(e); }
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
  $('speed').addEventListener('click', () => { speed = (speed % 3) + 1; refresh(); });
  // The three dots. The game stands still while the menu is open.
  const ICONS = {
    pause: '<path fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
    save: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7"/>',
    sound: '<path fill="currentColor" d="M3 9v6h4l5 4V5L7 9z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    mute: '<path fill="currentColor" d="M3 9v6h4l5 4V5L7 9z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9l5 6M21 9l-5 6"/>',
    tones: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M9 18V5l11-2v13"/><circle cx="6.500" cy="18" r="2.800" fill="currentColor"/><circle cx="17.500" cy="16" r="2.800" fill="currentColor"/>',
    how: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M9.5 9.5a2.5 2.5 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700"/><circle cx="12" cy="16.800" r="1.200" fill="currentColor"/>',
    again: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 12a7 7 0 1 0 2.500-5.400M5 4v4h4"/>',
    quit: '<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/>',
    leave: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M13 4H5v16h8M10 12h10M17 8.500l3.500 3.500-3.500 3.500"/>',
  };
  function buildMenu() {
    const midWave = game.status === 'wave' ? T.midWave(game.wave) : '';
    const item = (icon, label, note, action) => {
      const b = el('button');
      b.dataset.do = icon === 'mute' ? 'sound' : icon;
      b.setAttribute('role', 'menuitem');
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`;
      b.append(el('b', '', label));
      if (note) b.append(el('small', '', note));
      b.addEventListener('click', action);
      return b;
    };
    const items = [
      item('pause', T.pause, '', () => openSheet('paused')),
      item('save', T.save, midWave, () => { pin(); closeMenu(); toast(T.saved); }),
      item(S.isMuted() ? 'mute' : 'sound', T.sound(!S.isMuted()), '', () => { S.wake(); S.toggle(); buildMenu(); }),
      item('tones', T.tones, '', () => openSheet('tones')),
      item('how', T.how, '', () => openSheet('how')),
      item('again', T.restart, '', () => openSheet('sure')),
      item('leave', T.leave, midWave, () => { pin(); toWorlds(); }),
      item('quit', T.quit, '', () => openSheet('quit')),
    ];
    items.at(-2).classList.add('last');
    $('menu-list').replaceChildren(...items);
  }
  function openMenu() {
    if (!running || game.status === 'won' || game.status === 'lost') return;
    running = false;
    select(null);
    buildMenu();
    $('menu').style.setProperty('--top', `${Math.round($('more').getBoundingClientRect().bottom + 6)}px`);
    $('menu').hidden = false;
    $('more').setAttribute('aria-expanded', 'true');
  }
  function hideMenu() { $('menu').hidden = true; $('more').setAttribute('aria-expanded', 'false'); }
  function closeMenu() { hideMenu(); running = true; refresh(); }
  // Out of the play, to the opening screen with the worlds. What was saved waits there.
  function toWorlds() {
    adopt(kept() || E.create(game.stage, 0, skills()));
    refresh();
    openSheet('intro');
  }
  // The back button of a tablet does the same: it saves and goes to the worlds, instead of closing the game.
  let back = null;
  function watchBack() {
    if (back) back.destroy();
    back = null;
    if (!running || !window.CloseWatcher || !matchMedia('(pointer: coarse)').matches) return;
    back = new CloseWatcher();
    back.onclose = () => { back = null; pin(); toWorlds(); };
  }
  // Really out, only from the opening screen: the game closes itself. Where the device does not allow that, a goodbye screen says how to leave.
  // What was saved waits for next time; in mid-wave that is the moment before the wave began.
  function leave() {
    openSheet('bye');
    window.close();
  }
  function quit() { const old = pinned(); try { if (old) localStorage.setItem('td-game', old); else localStorage.removeItem('td-game'); } catch { /* private window */ } toWorlds(); }
  $('more').addEventListener('click', openMenu);
  $('menu').addEventListener('click', (e) => { if (e.target === $('menu')) closeMenu(); });
  document.addEventListener('pointerdown', S.wake);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && $('sheet').dataset.kind === 'bye' && !$('sheet').hidden) openSheet('intro'); }); // came back after leaving
  document.addEventListener('visibilitychange', () => { if (document.hidden && running && game.status === 'wave') openSheet('paused'); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('menu').hidden) return closeMenu();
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
    set('stage', T.stage(game.stage));
    set('wave', `${game.wave}/${TD.waves.length}`);
    set('speed', `×${speed}`);
    $('ring').hidden = !ui.selected;
    for (const b of $('cards').children) {
      b.classList.toggle('poor', game.money < TD.towers[b.dataset.tower].cost);
      b.classList.toggle('on', ui.picked === b.dataset.tower);
      b.setAttribute('aria-pressed', String(ui.picked === b.dataset.tower));
    }
    if (ui.selected) for (const b of $('ring').children) {
      if (!b.dataset.track) continue;
      const cost = E.upgradeCost(ui.selected, b.dataset.track);
      b.classList.toggle('poor', cost !== null && game.money < cost);
    }
    const ready = game.status === 'ready';
    $('start').disabled = !ready;
    set('start-title', ready ? T.startWave(game.wave + 1) : T.waveRunning(game.wave));
    const next = ready ? TD.waves[game.wave].map(([type, n]) => `${n} ${TD.nameOf(type, game.stage)}`).join(', ') : T.left(game.enemies.length + game.queue.length);
    set('start-note', next);
  }

  // ---- full-screen panels
  let fromMenu = false; // a game is waiting behind the panel, and "no" goes back to it
  function openSheet(kind, target = game.stage) { // target: the stage a new game would begin
    if (kind === 'intro' || kind === 'paused') fromMenu = kind === 'paused';
    else if (!$('menu').hidden) fromMenu = true;
    running = false;
    if (kind === 'intro') watchBack();
    hideMenu();
    const box = $('sheet-body');
    const parts = [];
    const button = (label, cls, action) => { const b = el('button', cls, label); b.addEventListener('click', action); return b; };
    const row = (types, name) => {
      const r = el('div', 'parade');
      for (const type of types) { const c = el('canvas'); c.dataset.icon = `${name}/${type}`; r.append(c); requestAnimationFrame(() => R.icon(c, name, type)); }
      return r;
    };
    if (kind === 'intro') {
      const old = kept(), top = reached(), stars = starsOf(), now = old ? old.stage : top;
      const logo = el('h1', 'logo'), sky = el('canvas', 'space'), worlds = el('div', 'worlds'), go = el('div', 'go');
      logo.innerHTML = TD.art.logo;
      logo.setAttribute('aria-label', T.title);
      TD.worlds.forEach((name, world) => {
        const mine = TD.stages.map((s, i) => (s.world === world ? i + 1 : 0)).filter(Boolean), open = top >= mine[0];
        const box = el('section', open ? 'world' : 'world locked'), globe = el('div', 'globe'), about = el('div', 'about');
        globe.append(el('canvas'));
        TD.art.stops(world).forEach(([x, y], i) => {
          const n = mine[i], b = button(n, `dot${stars[n] || n < top ? ' done' : ''}${n === now ? ' now' : ''}`, () => (!old ? begin(n) : old.stage === n ? resumeOld() : openSheet('sure', n)));
          b.style.left = `${x * 100}%`;
          b.style.top = `${y * 100}%`;
          b.disabled = n > top;
          if (stars[n]) b.dataset.stars = '★'.repeat(stars[n]);
          b.setAttribute('aria-label', T.stage(n));
          globe.append(b);
        });
        const done = mine.filter((n) => stars[n] || n < top).length;
        about.append(el('small', 'count', T.world(world + 1)), el('h2', '', name), el('small', '', open ? T.progress(done, mine.length) : T.locked(mine[0] - 1)));
        if (open) about.append(el('small', 'sum', `★ ${mine.reduce((a, n) => a + (stars[n] || 0), 0)}/${mine.length * 3}`));
        box.append(globe, about);
        worlds.append(box);
      });
      const resumeOld = () => { adopt(old); closeSheet(); };
      go.append(old ? button(T.carryOn(old.stage, old.wave + 1), 'main', resumeOld) : button(top > 1 ? T.goStage(top) : T.play, 'main', () => begin(top)), button(T.exit, 'second out', leave));
      parts.push(sky, logo, worlds, go);
      if (location.protocol !== 'file:') go.append(el('small', 'version', T.version(new Date(document.lastModified))));
      requestAnimationFrame(paintWorlds);
    } else if (kind === 'paused') {
      parts.push(el('h1', '', T.paused), button(T.resume, 'main', closeSheet), button(T.restart, 'second', () => openSheet('sure')));
    } else if (kind === 'how') {
      const list = el('ul');
      T.help.forEach((h) => list.append(el('li', '', h)));
      parts.push(el('h1', '', T.how), list, button(T.back, 'main', closeSheet));
    } else if (kind === 'tones') {
      parts.push(el('h1', '', T.tones), el('p', '', T.tonesNote));
      for (const [type, list] of Object.entries(S.CHOICES)) {
        const line = el('div', 'tones');
        const mark = () => [...line.children].forEach((b, i) => { b.classList.toggle('on', S.chosen[type] === i); b.setAttribute('aria-pressed', String(S.chosen[type] === i)); });
        list.forEach((name, i) => line.append(button(`${i + 1}. ${name}`, 'tone', () => { S.choose(type, i); mark(); })));
        mark();
        parts.push(el('h2', '', TD.towers[type]?.name || T.toneNames[type]), line);
      }
      // Opened by its own link (#tones): back goes to the opening screen, so a kept game is not lost.
      parts.push(button(T.back, 'main', () => { if (location.hash !== '#tones') return closeSheet(); history.replaceState(null, '', location.pathname); openSheet('intro'); }));
    } else if (kind === 'bye') {
      parts.push(el('h1', '', T.bye), el('p', '', T.byeNote), button(T.byeBack, 'main', () => openSheet('intro')));
    } else if (kind === 'quit') {
      const old = pinned();
      parts.push(el('h1', '', T.quitSure), el('p', '', old ? T.quitBack(JSON.parse(old).wave + 1) : T.quitLost), button(T.sureNo, 'main', closeSheet), button(T.quitYes, 'second', quit));
    } else if (kind === 'sure') {
      parts.push(el('h1', '', T.sure), el('p', '', T.sureNote), button(T.sureNo, 'main', fromMenu ? closeSheet : () => openSheet('intro')), button(T.sureYes, 'second', () => begin(target)));
    } else {
      const won = kind === 'won';
      if (won) {
        const stars = el('div', 'stars');
        stars.setAttribute('aria-label', `${E.stars(game)}/3`);
        for (let i = 0; i < 3; i++) stars.append(el('span', i < E.stars(game) ? 'on' : '', '★'));
        parts.push(stars);
      } else parts.push(row(['grunt', 'mothership', 'grunt'], 'enemy'));
      if (!won) parts.push(el('h1', '', T.lost), el('p', '', T.lostNote(game.wave)), button(T.again, 'main', restart), button(T.stages, 'second', () => openSheet('intro')));
      else {
        const n = game.stage, more = n < LAST, world = more && TD.stages[n].world !== TD.stages[n - 1].world;
        parts.push(el('h1', '', T.won(n)), el('p', '', T.wonNote(TD.nameOf('mothership', n), game.lives)), el('p', 'best', E.stars(game) < 3 ? T.slipped(game.passed, more && TD.config.starBonus) : T.starBonus(game.passed, TD.config.starBonus, more)), el('p', world || !more ? 'best' : '', !more ? T.allDone : world ? T.nextWorld(TD.worlds[TD.stages[n].world]) : T.nextNote));
        if (E.upgradesOf(game.hero)) parts.push(el('p', '', T.heroStays));
        parts.push(world ? button(T.fly, 'main', () => { openSheet('intro'); fly(TD.stages[n].world); }) : more ? button(T.next(n + 1), 'main', () => begin(n + 1)) : button(T.stages, 'main', () => openSheet('intro')), button(T.sameStage, 'second', restart));
      }
    }
    box.replaceChildren(...parts);
    $('sheet').dataset.kind = kind;
    $('sheet').hidden = false;
    box.querySelector('.main').focus({ preventScroll: true });
  }
  // A world is finished: a rocket leaves its castle and lands on the next planet, which lights up.
  function fly(world) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = $('sheet-body'), planets = box.querySelectorAll('.world'), next = planets[world], rocket = el('div', 'rocket');
    const base = box.getBoundingClientRect(), spot = (globe, x, y) => { const b = globe.getBoundingClientRect(); return [b.left - base.left + b.width * x, b.top - base.top + b.height * y]; };
    const from = spot(planets[world - 1].querySelector('.globe'), 0.5, 0.2), to = spot(next.querySelector('.globe'), ...TD.art.stops(world)[0]);
    const over = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - base.height * 0.12]; // the top of its arc
    const point = (t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * over[k] + t * t * to[k]);
    const frames = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40, [x, y] = point(t), [p, q] = point(Math.max(0, t - 0.01)), [r, s] = point(Math.min(1, t + 0.01));
      return { transform: `translate(${x}px, ${y}px) rotate(${Math.atan2(s - q, r - p) + Math.PI / 2}rad) scale(${0.45 + Math.sin(t * Math.PI) * 0.75})` };
    });
    rocket.innerHTML = '<svg viewBox="-20 -34 40 84" aria-hidden="true"><path class="flame" fill="#ffb545" d="M-7 20Q0 58 7 20z"/><path fill="#e0457f" d="M-9 4L-18 22L-8 18zM9 4L18 22L8 18z"/><path fill="#fff4f0" d="M0-32C12-20 12 4 8 20H-8C-12 4-12-20 0-32z"/><path fill="#d9b9c6" d="M0-32C12-20 12 4 8 20H1z"/><circle cy="-7" r="5" fill="#4fc3c9" stroke="#4a2347" stroke-width="2"/></svg>';
    next.classList.add('locked', 'waiting');
    box.append(rocket);
    S.play('upgrade');
    rocket.animate(frames, { duration: 3400, easing: 'cubic-bezier(.45, 0, .4, 1)', fill: 'both' }).onfinish = () => {
      rocket.remove();
      if (!next.isConnected) return; // the player already went on
      next.classList.remove('locked', 'waiting');
      next.classList.add('landed');
      S.play('waveDone');
    };
  }
  // The planets of the opening screen, painted to the size they have on this device
  function paintWorlds() {
    if ($('sheet').dataset.kind !== 'intro' || $('sheet').hidden) return;
    const k = Math.min(2, devicePixelRatio || 1);
    const size = (c) => { c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k); return c.width > 0 && c.height > 0; };
    const sky = document.querySelector('.space');
    if (size(sky)) TD.art.space(sky);
    document.querySelectorAll('.globe canvas').forEach((c, world) => { if (size(c)) TD.art.planet(c, world); });
  }
  function closeSheet() { $('sheet').hidden = true; running = true; watchBack(); refresh(); }
  // Puts a game on the table: its map, the look of its world, and nothing left over from the one before.
  function adopt(g) {
    game = TD.game = g;
    E.enter(g.stage);
    ui.selected = ui.picked = ui.hover = ui.lead = null;
    document.body.dataset.world = TD.stages[g.stage - 1].world;
    speed = 1;
    shop();
    R.enter(canvas, g.stage);
  }
  // Three stars in the stage before give extra money here.
  function begin(stage) {
    const bonus = starsOf()[stage - 1] === 3 ? TD.config.starBonus : 0;
    forget(); adopt(E.create(stage, bonus, skills())); closeSheet();
    const news = Object.values(TD.towers).find((t) => t.world && TD.stages.findIndex((s) => s.world === t.world) === stage - 1); // a tower that joins here
    if (bonus) toast(T.bonusGiven(bonus));
    if (news) setTimeout(() => toast(T.newTower(news.name)), bonus ? 1900 : 300);
    if (!read('td-hero')) setTimeout(() => { if (running) toast(T.heroHint, 5000); }, (bonus ? 1900 : 0) + (news ? 1900 : 0) + 400); // until he was sent somewhere once
  }
  const restart = () => begin(game.stage);

  function handle(e) {
    S.play(e.type, e.kind, e.x === undefined ? 0 : (R.px(e.x, e.y)[0] / R.view.w - 0.5) * 1.2);
    R.addEffect(e);
    if (['build', 'upgrade', 'sell', 'waveDone'].includes(e.type)) keep();
    if (e.type === 'waveDone') { toast(T.waveDone(e.wave, e.bonus)); }
    if (e.type === 'boss') toast(T.bossComing(TD.nameOf(e.enemy, game.stage)));
    if (e.type === 'won') passed(game.stage, E.stars(game));
    if (e.type === 'won' || e.type === 'lost') { forget(); select(null); setTimeout(() => openSheet(e.type), 700); }
  }

  const STEP = 1 / 60;
  // One thing that goes wrong is skipped, and the game goes on; it must never freeze.
  const safely = (what) => { try { what(); } catch (e) { console.error(e); } };
  // A tablet can wipe all the pictures of a page at once (its graphics chip restarted, or the game was long in the background).
  // Then everything is painted again and the game goes on, instead of smearing over an empty screen.
  function mend() {
    if (document.hidden || !R.wiped()) return;
    R.repair(canvas); for (const wait of [0, 800, 2500]) setTimeout(() => safely(stills), wait); // the small ones come back a moment later
  }
  function stills() {
    shop(); paintWorlds();
    document.querySelectorAll('canvas[data-icon]').forEach((c) => R.icon(c, ...c.dataset.icon.split('/')));
  }
  setInterval(() => safely(mend), 700);
  document.addEventListener('visibilitychange', () => safely(mend));
  document.addEventListener('contextrestored', () => setTimeout(() => safely(stills), 50), true);
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (running) {
      debt += dt * speed;
      while (debt >= STEP) { E.step(game, STEP); debt -= STEP; }
      const events = game.events;
      game.events = [];
      events.forEach((e) => safely(() => handle(e)));
      safely(refresh);
    }
    safely(() => { R.follow(dt); placeRing(); });
    safely(() => R.draw(canvas, game, ui, now / 1000, running ? dt : 0));
  }

  function layout() {
    R.resize(canvas);
    if (ui.selected) select(ui.selected);
    paintWorlds();
    shop();
  }
  new ResizeObserver(layout).observe(canvas.parentElement);
  // Installed on a tablet or phone: works without internet, and the screen stays on during play.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  // A newer version on the site? Load it, but only on the opening screen or between waves, when nothing is lost.
  async function update() {
    try {
      const stamp = (await fetch('index.html', { method: 'HEAD', cache: 'no-store' })).headers.get('last-modified');
      if (!stamp || Date.parse(stamp) <= Date.parse(document.lastModified) + 1000 || sessionStorage.getItem('td-tried') === stamp) return;
      if (game.status !== 'ready') return;
      keep();
      sessionStorage.setItem('td-tried', stamp); // once for each version, never in circles
      location.reload();
    } catch { /* no internet */ }
  }
  if (location.protocol !== 'file:') { document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); }); update(); }
  let awake = null;
  const stayAwake = async () => { try { if (!document.hidden && (!awake || awake.released)) awake = await navigator.wakeLock.request('screen'); } catch { /* not supported */ } };
  document.addEventListener('pointerup', stayAwake);

  adopt(kept() || E.create(reached(), 0, skills())); // the opening screen already shows the place where the play goes on
  layout();
  refresh();
  openSheet(location.hash === '#tones' ? 'tones' : 'intro');
  requestAnimationFrame(frame);
})();
