/* Little Valley Builders — game loop, state machine, input, particles */
(function () {
  'use strict';

  const STORIES = window.VALLEY_STORIES || [];
  const AUDIO = window.VALLEY_AUDIO || {
    unlock: function () {}, play: function () { return Promise.resolve(); },
    playWord: function () { return Promise.resolve(); }, sfx: function () {}
  };
  const WORLD = window.ValleyWorld || { draw: function () {}, getAnchor: function () { return { x: 800, y: 620 }; } };
  const VEH = window.ValleyVehicles || { draw: function () {}, getMeta: function () { return { width: 180, height: 140, tint: '#E9F2D8', label: '' }; } };

  const VW = 1600, VH = 900;
  const MACHINES = { bulldozer: 1, excavator: 1, dumptruck: 1, crane: 1, mixer: 1, tractor: 1 };
  const TOOL_SCALE = {
    hammer: .62, saw: .62, ladder: .62, roof: .72, paint: .54, bridge: .72,
    dam: .64, river: .72, seed: .64, wateringcan: .68, tree: .78,
    fence: .66, windmill: .64, valley: .85
  };
  // These features are built directly by the world renderer; drawing a second
  // floating copy as the "actor" caused distracting double images.
  const SKIP_ACTOR = { roof: 1, bridge: 1, river: 1, dam: 1, windmill: 1, fence: 1 };
  const TOOL_OFFSET = {
    hammer: -72, saw: -45, ladder: 24, roof: 0, paint: -86, bridge: 0,
    dam: -20, river: 0, seed: -30, wateringcan: -55, tree: 0,
    fence: -110, windmill: -75, valley: 0
  };
  function actorX(key, baseX) { return baseX + (MACHINES[key] ? 0 : (TOOL_OFFSET[key] || 0)); }
  function actorY(key, baseY, progress) {
    if (key === 'roof') return (baseY - 130) - (1 - progress) * 95;
    if (key === 'windmill') return 455;
    return baseY;
  }
  function actorScale(key) { return MACHINES[key] ? 1.06 : (TOOL_SCALE[key] || .65); }
  const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOut = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // Reusable constants & buffers so hot frames stay allocation-free.
  const MAX_PARTICLES = 160;
  const CONFETTI_COLORS = ['#F2B632', '#E8732A', '#6FA44C', '#4B9EA8', '#E85D75', '#FFF6DA'];
  const DIRT_COLORS = ['#B87445', '#8C5432', '#C88A55'];
  const CHIP_COLORS = ['#E3B06D', '#C98A55', '#F0C98A'];
  const SPARK_COLORS = ['#FFF3BE', '#F2B632', '#FFF9E6'];
  const EARTH_KEYS = ['bulldozer', 'excavator', 'dumptruck', 'tractor'];
  const WOOD_KEYS = ['hammer', 'saw', 'roof', 'bridge', 'dam', 'fence', 'ladder'];
  const WATER_KEYS = ['river', 'wateringcan', 'seed'];
  const HEAVY_KEYS = ['bulldozer', 'hammer', 'dumptruck', 'roof'];
  const emitOpts = {};
  const anchorBuf = { x: 800, y: 620 };
  const PARADE_OFFSETS = [0, -165, -330];
  const PARADE_IDS = ['bulldozer', 'excavator', 'dumptruck'];

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const tray = document.getElementById('tray');
  const choicesEl = document.getElementById('choices');
  const bannerEl = document.getElementById('banner');
  const feedbackEl = document.getElementById('feedback');
  const replayBtn = document.getElementById('replayBtn');
  const progressWrap = document.getElementById('progressWrap');
  const actionBtn = document.getElementById('actionBtn');
  const actionLabel = document.getElementById('actionLabel');
  const ringFill = document.getElementById('ringFill');
  const startScreen = document.getElementById('startScreen');
  const completeScreen = document.getElementById('completeScreen');
  const playBtn = document.getElementById('playBtn');
  const againBtn = document.getElementById('againBtn');
  const saveInfo = document.getElementById('saveInfo');
  const resetBtn = document.getElementById('resetBtn');
  const storyPill = document.getElementById('storyPill');

  let dpr = 1, cw = 0, ch = 0, scale = 1, visW = VW, visH = VH;
  let camX = 800, camY = 450, targetCamX = 800, targetCamY = 450;
  let shake = 0, shakePhase = 0, camZoom = 1;
  let phaseToken = 0;
  let timers = [];
  let muted = false;
  let hold = false;
  let phaseTime = 0;
  let promptRepeatTimer = 0;
  let promptRepeatCount = 0;
  let wrongCount = 0;
  let workSfxDone = {};
  let particles = [];
  let lastT = 0;
  let elapsed = 0;
  let started = false;
  let lastPoppedStage = 0, poppedDot = null, dotPopTimer = 0, pedalPulseTimer = 0;

  const state = {
    stage: 0,
    storyIndex: 0,
    phase: 'intro',
    actionProgress: 0,
    actionElapsed: 0,
    t: 0,
    hold: false,
    vehiclePose: { x: -200, y: 620, dir: 1, wheelSpin: 0, boomAngle: 0, bucketCurl: 0, drumSpin: 0, hammerY: 0, liftY: 0, armExtend: 0, active: false, visible: false, scale: 1 },
    particles: particles,
    camera: { x: 800, y: 450, zoom: 1, shake: 0 },
    weather: 'sunny'
  };
  window.__gameState = state;

  // ---------- offline progress save (localStorage, degrades silently) ----------
  // stage = where CONTINUE resumes (stories finished in the current run)
  // best  = furthest story ever reached, kept across PLAY AGAIN
  // words = per-story correct / retry counts for little learning records
  const SAVE_KEY = 'littleValleyBuilders.save.v1';
  let saveAvailable = true;
  let saveData = freshSave();
  let resetConfirmTimer = 0;

  function freshSave() {
    return { stage: 0, best: 0, plays: 0, words: {}, savedAt: null };
  }
  function loadSave() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return;
      const stage = clamp(Math.floor(Number(obj.stage) || 0), 0, STORIES.length);
      const best = clamp(Math.floor(Number(obj.best) || 0), 0, STORIES.length);
      saveData.stage = stage;
      saveData.best = Math.max(stage, best);
      saveData.plays = Math.max(0, Math.floor(Number(obj.plays) || 0));
      saveData.words = (obj.words && typeof obj.words === 'object') ? obj.words : {};
      Object.keys(saveData.words).forEach(function (k) {
        const w = saveData.words[k];
        if (!w || typeof w !== 'object') { delete saveData.words[k]; return; }
        w.right = Math.max(0, Math.floor(Number(w.right) || 0));
        w.wrong = Math.max(0, Math.floor(Number(w.wrong) || 0));
      });
      saveData.savedAt = typeof obj.savedAt === 'string' ? obj.savedAt : null;
    } catch (e) {
      saveAvailable = false;
      saveData = freshSave();
    }
  }
  function writeSave() {
    if (!saveAvailable) return;
    try {
      saveData.savedAt = new Date().toISOString();
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    } catch (e) {
      saveAvailable = false;
    }
  }
  function recordWord(key, right) {
    if (!key) return;
    const w = saveData.words[key] || (saveData.words[key] = { right: 0, wrong: 0 });
    w[right ? 'right' : 'wrong'] = (w[right ? 'right' : 'wrong'] || 0) + 1;
    writeSave();
  }
  function recordStage(stage) {
    const n = clamp(Math.floor(stage), 0, STORIES.length);
    if (n === saveData.stage && n <= saveData.best) return;
    saveData.stage = n;
    saveData.best = Math.max(saveData.best, n);
    writeSave();
  }
  function wordsLearned() {
    return Object.keys(saveData.words).filter(function (k) {
      return saveData.words[k] && saveData.words[k].right > 0;
    }).length;
  }
  function refreshStartScreen() {
    if (!saveInfo || !playBtn || !resetBtn) return;
    if (saveData.best > 0 || wordsLearned() > 0) {
      const learned = wordsLearned();
      saveInfo.textContent = (saveData.best >= STORIES.length
        ? 'All ' + STORIES.length + ' stories built'
        : 'Story ' + saveData.best + ' of ' + STORIES.length + ' built')
        + ' · ' + learned + (learned === 1 ? ' word learned' : ' words learned');
      saveInfo.classList.remove('hidden');
      playBtn.textContent = saveData.stage >= STORIES.length
        ? 'PLAY AGAIN' : 'CONTINUE · STORY ' + (saveData.stage + 1);
      resetBtn.textContent = 'Start over';
      resetBtn.classList.remove('confirm');
      resetBtn.classList.remove('hidden');
    } else {
      saveInfo.classList.add('hidden');
      playBtn.textContent = 'PLAY';
      resetBtn.classList.add('hidden');
      resetBtn.classList.remove('confirm');
    }
  }
  function resetSave() {
    clearTimeout(resetConfirmTimer);
    saveData = freshSave();
    try { window.localStorage.removeItem(SAVE_KEY); } catch (e) { saveAvailable = false; }
    refreshStartScreen();
  }

  function later(fn, ms) {
    const tok = phaseToken;
    const id = setTimeout(function () { if (tok === phaseToken) fn(); }, ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }
  function play(key) { if (!muted && AUDIO.play) return AUDIO.play(key); return Promise.resolve(); }
  function playWord(word) { if (!muted && AUDIO.playWord) return AUDIO.playWord(word); return Promise.resolve(); }
  function sfx(key) { if (!muted && AUDIO.sfx) return AUDIO.sfx(key); }

  function showBanner(text, ms) {
    bannerEl.textContent = text;
    bannerEl.classList.remove('spring');
    void bannerEl.offsetWidth;
    bannerEl.classList.add('show', 'spring');
    later(function () { bannerEl.classList.remove('spring'); }, 700);
    later(function () { bannerEl.classList.remove('show'); }, ms || 1500);
  }
  function addShake(amount) {
    shake = Math.max(shake, amount);
    shakePhase = 0;
  }
  function showFeedback(text, cls, ms) {
    feedbackEl.textContent = text;
    feedbackEl.className = 'feedback show ' + (cls || '');
    clearTimeout(feedbackEl._hide);
    feedbackEl._hide = setTimeout(function () { feedbackEl.className = 'feedback ' + (cls || ''); }, ms || 1300);
  }
  function hideFeedback() {
    clearTimeout(feedbackEl._hide);
    feedbackEl.className = 'feedback';
  }

  // ---------- layout ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth; ch = window.innerHeight;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    const aspect = cw / ch;
    // 4:3 iPad landscape needs a slightly wider view so the windmill never clips
    const zoomK = (aspect >= 1.05 && aspect < 1.5) ? 1.12 : 1.26;
    scale = Math.max(cw / VW, ch / VH) * zoomK;
    scale = Math.min(scale, cw / 540);       // portrait: keep at least 540 virtual units wide
    scale = Math.max(scale, ch / VH);        // never show more than full virtual height
    visW = cw / scale;
    visH = ch / scale;
    actionBtn.style.bottom = (tray.offsetHeight + (aspect < 1 ? 18 : 22)) + 'px';
    targetCamY = 900 - visH / 2;
    camY = clamp(camY, visH / 2, Math.max(visH / 2, 900 - visH / 2));
    renderCardThumbs();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 180); });

  // ---------- progress dots ----------
  function buildDots() {
    progressWrap.innerHTML = '';
    for (let i = 0; i < STORIES.length; i++) {
      const d = document.createElement('span');
      d.className = 'dot';
      progressWrap.appendChild(d);
    }
  }
  function updateHud() {
    storyPill.innerHTML = 'STORY ' + (state.storyIndex + 1) + ' <span class="sep">/</span> ' + STORIES.length;
    const dots = progressWrap.children;
    for (let i = 0; i < dots.length; i++) {
      dots[i].className = 'dot' + (i < state.stage ? ' done' : (i === state.storyIndex && started ? ' current' : ''));
    }
    if (state.stage < lastPoppedStage) lastPoppedStage = state.stage;
    if (started && state.stage > lastPoppedStage) {
      const idx = state.stage - 1;
      if (dots[idx]) {
        if (poppedDot && poppedDot !== dots[idx]) poppedDot.classList.remove('pop');
        poppedDot = dots[idx];
        void poppedDot.offsetWidth;
        poppedDot.classList.add('pop');
        clearTimeout(dotPopTimer);
        dotPopTimer = setTimeout(function () {
          if (poppedDot) poppedDot.classList.remove('pop');
          poppedDot = null;
        }, 460);
      }
      lastPoppedStage = state.stage;
    }
  }

  // ---------- choice cards ----------
  function renderCardThumbs() {
    const cards = choicesEl.querySelectorAll('.choice-card');
    const d = Math.min(window.devicePixelRatio || 1, 2);
    cards.forEach(function (card) {
      const id = card.dataset.id;
      const c = card.querySelector('canvas');
      if (!c) return;
      const w = card.clientWidth || 220, h = card.clientHeight || 170;
      const th = Math.round(h * 0.72);
      c.width = Math.round(w * d);
      c.height = Math.round(th * d);
      const g = c.getContext('2d');
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, w, th);
      if (!VEH.draw) return;
      const meta = VEH.getMeta ? VEH.getMeta(id) : { width: 180, height: 140 };
      const s = Math.min((w * 0.86) / (meta.width || 180), (th * 0.86) / (meta.height || 140), 0.92);
      g.save();
      VEH.draw(g, id, w / 2, th * 0.90, s, { active: false }, state.t);
      g.restore();
    });
  }

  function showChoices(story) {
    choicesEl.innerHTML = '';
    story.choices.forEach(function (id) {
      const meta = VEH.getMeta ? VEH.getMeta(id) : { label: id, tint: '#E9F2D8' };
      const btn = document.createElement('button');
      btn.className = 'choice-card';
      btn.dataset.id = id;
      btn.style.setProperty('--card-tint', meta.tint || '#E9F2D8');
      btn.setAttribute('aria-label', meta.label || id);
      const c = document.createElement('canvas');
      const lab = document.createElement('span');
      lab.className = 'card-label';
      lab.textContent = meta.label || id;
      btn.appendChild(c);
      btn.appendChild(lab);
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        btn.classList.add('pressing');
        setTimeout(function () { btn.classList.remove('pressing'); }, 220);
        if (state.phase === 'prompt') choose(id, btn);
      });
      choicesEl.appendChild(btn);
    });
    tray.classList.remove('hidden');
    requestAnimationFrame(renderCardThumbs);
  }

  function anchorFor(storyId) {
    const a = WORLD.getAnchor ? WORLD.getAnchor(storyId) : anchorBuf;
    anchorBuf.x = a.x;
    anchorBuf.y = a.y || 620;
    return anchorBuf;
  }
  function setCameraTarget(storyId) {
    const a = anchorFor(storyId);
    const z = WORLD.getWorkZone ? WORLD.getWorkZone(storyId) : null;
    const zx = z ? z.x + z.w / 2 : a.x;
    targetCamX = lerp(800, zx * 0.65 + a.x * 0.35, 0.8);
    targetCamY = 900 - visH / 2; // bottom-anchored: less empty sky, soil tucked under tray
  }

  // ---------- phases ----------
  function enterStory(index) {
    phaseToken++;
    clearTimers();
    hideFeedback();
    if (index >= STORIES.length) { enterComplete(); return; }
    state.storyIndex = index;
    state.stage = index;
    state.actionProgress = 0;
    state.actionElapsed = 0;
    state.phase = 'intro';
    state.vehiclePose.visible = false;
    state.vehiclePose.active = false;
    camZoom = 1;
    state.hold = false;
    hold = false;
    wrongCount = 0;
    promptRepeatCount = 0;
    workSfxDone = {};
    actionBtn.classList.remove('show');
    replayBtn.classList.remove('pulsing');
    updateHud();
    setCameraTarget(index + 1);
    const story = STORIES[index];
    showBanner('Story ' + story.id + ' · ' + story.title, 1400);
    later(function () { enterPrompt(); }, 1050);
  }

  function enterPrompt() {
    state.phase = 'prompt';
    phaseTime = 0;
    promptRepeatTimer = 0;
    const story = STORIES[state.storyIndex];
    replayBtn.classList.add('pulsing');
    // Give the spoken word a clear head start before the cards appear.
    later(function () { sfx('listen'); }, 80);
    later(function () { playWord(story.word); }, 120);
    later(function () { showChoices(story); }, 480);
  }

  function choose(id, btn) {
    if (state.phase !== 'prompt') return;
    const story = STORIES[state.storyIndex];
    const correctId = story.key;
    if (id !== correctId) {
      wrongCount++;
      recordWord(correctId, false);
      sfx('wrong');
      if (btn) {
        btn.classList.remove('wrong');
        void btn.offsetWidth;
        btn.classList.add('wrong');
        setTimeout(function () { btn.classList.remove('wrong'); }, 700);
      }
      showFeedback('Listen again!', 'try', 1500);
      later(function () { playWord(story.word); }, 700);
      if (wrongCount >= 1) {
        const rightCard = choicesEl.querySelector('.choice-card[data-id="' + correctId + '"]');
        if (rightCard) rightCard.classList.add('hint');
      }
      return;
    }
    // Correct!
    recordWord(correctId, true);
    phaseToken++;
    clearTimers();
    state.phase = 'action';
    state.actionProgress = 0;
    state.actionElapsed = 0;
    replayBtn.classList.remove('pulsing');
    hideFeedback();
    if (btn) btn.classList.add('correct');
    camZoom = 1.03; // subtle zoom punch on a correct tap, eases back during action
    addShake(2.2);
    sfx('correct');
    play('yes');
    showFeedback('Yes! ' + story.word, 'great', 1400);
    later(function () { tray.classList.add('hidden'); }, 420);
    later(function () { startAction(); }, 520);
  }

  function startAction() {
    const story = STORIES[state.storyIndex];
    state.phase = 'action';
    state.actionElapsed = 0;
    state.actionProgress = 0;
    state.actionDoneAt = -1;
    workSfxDone = {};
    actionLabel.textContent = story.verb;
    hideFeedback();
    if (story.key !== 'valley') actionBtn.classList.add('show');
    const p = state.vehiclePose;
    p.visible = true;
    p.active = false;
    p.scale = 1;
    p.wheelSpin = 0;
    p.parade = false;
    p.paradeX = 0;
    p.tilt = 0;
    p.dir = anchorFor(story.id).x < 800 ? 1 : -1;
    p.x = p.dir === 1 ? -180 : VW + 180;
    p.y = anchorFor(story.id).y;
    updateDial();
    sfx('engine');
  }

  function spawn(kind, x, y, n, opts) {
    opts = opts || {};
    const room = MAX_PARTICLES - particles.length;
    if (room <= 0) return;
    const count = Math.min(n, room);
    const fixedAngle = opts.angle !== undefined;
    const baseAngle = fixedAngle ? opts.angle : 0;
    const spread = opts.spread || 1.2;
    const speed = opts.speed || 90;
    const jitterX = opts.jitterX || 24, jitterY = opts.jitterY || 10;
    const sizeBase = opts.size || 10;
    const lifeBase = opts.life || 1.0;
    const grav = opts.grav !== undefined ? opts.grav : 220;
    const vx0 = opts.vx || 0, vy0 = opts.vy || 0;
    const color = opts.color || null;
    for (let i = 0; i < count; i++) {
      const a = (fixedAngle ? baseAngle : Math.random() * Math.PI * 2) + (Math.random() - .5) * spread;
      const spd = speed * (.45 + Math.random() * .9);
      particles.push({
        kind: kind, x: x + (Math.random() - .5) * jitterX,
        y: y + (Math.random() - .5) * jitterY,
        vx: Math.cos(a) * spd + vx0,
        vy: Math.sin(a) * spd + vy0,
        size: sizeBase * (.6 + Math.random() * .8),
        life: 0, max: lifeBase * (.7 + Math.random() * .6),
        rot: Math.random() * 6.28, vrot: (Math.random() - .5) * 8,
        color: color, grav: grav,
        swayPhase: Math.random() * 6.28,
        swayAmp: kind === 'confetti' ? (16 + Math.random() * 20) : 0
      });
    }
  }

  // Zero-allocation helper for the per-frame work particle bursts.
  function emitWork(kind, x, y, count, dx, speed, size, grav, life, jitterX, color) {
    emitOpts.jitterX = jitterX || 48;
    emitOpts.jitterY = 14;
    emitOpts.speed = speed || 100;
    emitOpts.life = life || .9;
    emitOpts.size = size || 9;
    emitOpts.grav = grav !== undefined ? grav : 220;
    emitOpts.vx = 0; emitOpts.vy = 0;
    emitOpts.angle = undefined; emitOpts.spread = undefined;
    emitOpts.color = color || null;
    spawn(kind, x + (dx || 0), y - 28, count, emitOpts);
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.max) { particles.splice(i, 1); continue; }
      const kind = p.kind;
      p.vy += p.grav * dt;
      const drag = (kind === 'dust' || kind === 'smoke') ? 2.0 : (kind === 'confetti' ? 2.8 : 1.2);
      p.vx *= (1 - drag * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (kind === 'confetti') {
        p.x += Math.sin(p.life * 6 + p.swayPhase) * p.swayAmp * dt;
        p.vy += Math.sin(p.life * 5 + p.swayPhase) * 14 * dt;
      }
      p.rot += p.vrot * dt;
    }
  }

  function drawParticles(g) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const k = clamp(1 - p.life / p.max, 0, 1);
      const kind = p.kind;
      const sz = p.size;
      g.save();
      g.globalAlpha = k * (kind === 'dust' || kind === 'smoke' ? .58 : .96);
      g.translate(p.x, p.y);

      if (kind === 'dust' || kind === 'smoke') {
        // Expanding, soft volumetric puff with two staggered lobes + warm core.
        const r = sz * (.8 + (1 - k) * 1.25);
        g.fillStyle = p.color || (kind === 'smoke' ? '#C4B9A8' : '#E6CFA8');
        g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill();
        g.globalAlpha *= .55;
        g.beginPath(); g.arc(-r * .36, r * .18, r * .58, 0, 6.283); g.fill();
        g.beginPath(); g.arc(r * .38, -r * .12, r * .5, 0, 6.283); g.fill();
        g.globalAlpha *= .5;
        g.fillStyle = '#FFF7DA';
        g.beginPath(); g.arc(-r * .2, -r * .22, r * .42, 0, 6.283); g.fill();
      } else if (kind === 'dirt' || kind === 'pebble') {
        // Rotating clay clod with a tiny contact shadow and lit top-left facet.
        g.fillStyle = 'rgba(74,53,38,.24)';
        g.beginPath(); g.ellipse(1.5, sz * .95, sz * .85, sz * .28, 0, 0, 6.283); g.fill();
        g.rotate(p.rot);
        g.fillStyle = p.color || DIRT_COLORS[i % DIRT_COLORS.length];
        g.strokeStyle = '#3E3128'; g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(-sz * .85, -sz * .15); g.lineTo(-sz * .35, -sz * .75);
        g.lineTo(sz * .5, -sz * .6); g.lineTo(sz * .9, sz * .1);
        g.lineTo(sz * .25, sz * .72); g.lineTo(-sz * .6, sz * .55);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,247,218,.42)';
        g.beginPath(); g.ellipse(-sz * .25, -sz * .3, sz * .34, sz * .17, -.35, 0, 6.283); g.fill();
      } else if (kind === 'splash') {
        // Elongated water droplet aligned to flight path, with a bright glint.
        g.rotate(Math.atan2(p.vy, p.vx));
        g.fillStyle = p.color || '#64B9D1';
        g.beginPath(); g.ellipse(0, 0, sz * .95, sz * .48, 0, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(255,250,232,.85)';
        g.beginPath(); g.ellipse(sz * .2, -sz * .16, sz * .26, sz * .12, -.2, 0, 6.283); g.fill();
      } else if (kind === 'chip') {
        g.rotate(p.rot);
        g.fillStyle = p.color || CHIP_COLORS[i % CHIP_COLORS.length];
        g.strokeStyle = '#3E3128'; g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(-sz, -sz * .25); g.lineTo(sz * .9, -sz * .38);
        g.lineTo(sz, sz * .22); g.lineTo(-sz * .85, sz * .32);
        g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(158,98,56,.55)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(-sz * .55, 0); g.lineTo(sz * .55, -sz * .06); g.stroke();
      } else if (kind === 'confetti') {
        // Fluttering paper ribbon: rotation + horizontal sway + edge-on flip.
        g.rotate(p.rot);
        g.scale(Math.max(.22, Math.abs(Math.cos(p.life * 9 + p.swayPhase))), 1);
        g.fillStyle = p.color || CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        g.beginPath();
        g.moveTo(-sz * .8, -sz * .28);
        g.quadraticCurveTo(0, -sz * .55, sz * .8, -sz * .2);
        g.lineTo(sz * .65, sz * .34);
        g.quadraticCurveTo(0, sz * .06, -sz * .75, sz * .32);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(62,49,40,.28)'; g.lineWidth = .9; g.stroke();
      } else if (kind === 'sparkle') {
        // Four-point twinkling star with concave sides and a warm center glint.
        g.rotate(p.rot);
        const r = sz * 1.35 * (.78 + .28 * Math.sin(p.life * 12 + p.swayPhase));
        g.fillStyle = p.color || SPARK_COLORS[i % SPARK_COLORS.length];
        g.beginPath();
        g.moveTo(0, -r);
        g.quadraticCurveTo(r * .16, -r * .16, r, 0);
        g.quadraticCurveTo(r * .16, r * .16, 0, r);
        g.quadraticCurveTo(-r * .16, r * .16, -r, 0);
        g.quadraticCurveTo(-r * .16, -r * .16, 0, -r);
        g.closePath(); g.fill();
        g.fillStyle = '#FFFDF2';
        g.beginPath(); g.arc(0, 0, r * .18, 0, 6.283); g.fill();
      }
      g.restore();
    }
  }

  function updateDial() {
    const C = 326.7;
    ringFill.style.strokeDashoffset = String(C * (1 - clamp(state.actionProgress, 0, 1)));
  }

  function finishAction() {
    if (state.phase !== 'action') return;
    phaseToken++;
    clearTimers();
    state.actionProgress = 1;
    state.stage = state.storyIndex + 1;
    recordStage(state.stage);
    state.phase = 'celebrate';
    state.hold = false;
    hold = false;
    actionBtn.classList.remove('show');
    state.vehiclePose.active = false;
    updateHud();
    const story = STORIES[state.storyIndex];
    const a = anchorFor(story.id);
    spawn('sparkle', a.x, a.y - 130, 18, { speed: 150, life: 1.1, grav: 40, size: 11 });
    spawn('confetti', a.x, a.y - 150, 8, { speed: 120, life: 1.4, grav: 110, size: 10, spread: 2.6 });
    addShake(3.5);
    sfx('celebrate');
    if (!muted && AUDIO.stageChime) AUDIO.stageChime();
    if (state.storyIndex === STORIES.length - 1) {
      play('hooray');
    } else {
      play('story_done');
    }
    later(function () {
      state.vehiclePose.visible = false;
      enterStory(state.storyIndex + 1);
    }, 1650);
  }

  function enterComplete() {
    phaseToken++;
    clearTimers();
    bannerEl.classList.remove('show');
    hideFeedback();
    state.phase = 'complete';
    state.stage = STORIES.length;
    state.weather = 'rainbow';
    targetCamX = 800; targetCamY = 450;
    replayBtn.classList.remove('pulsing');
    actionBtn.classList.remove('show');
    tray.classList.add('hidden');
    updateHud();
    play('valley_complete');
    if (!muted && AUDIO.celebrateJingle) AUDIO.celebrateJingle();
    later(function () { completeScreen.classList.remove('hidden'); }, 1800);
    let burst = 0;
    const tok = phaseToken;
    const interval = setInterval(function () {
      if (tok !== phaseToken || state.phase !== 'complete') { clearInterval(interval); return; }
      burst++;
      spawn('confetti', 250 + Math.random() * 1100, 120 + Math.random() * 120, 22,
        { speed: 80, life: 2.4, grav: 110, size: 11, spread: 2.6, vy: 40 });
      if (burst > 8) clearInterval(interval);
    }, 420);
  }

  // ---------- action update ----------
  function updateAction(dt) {
    const story = STORIES[state.storyIndex];
    const a = anchorFor(story.id);
    const p = state.vehiclePose;
    const k = story.key;
    state.actionElapsed += dt;
    const e = state.actionElapsed;
    const driveTime = 1.15, workTime = 3.15, exitTime = .85, settleTime = .24;
    const workStart = driveTime, workEnd = driveTime + workTime;
    const n = hold ? 3 : 2;

    if (e < driveTime) {
      // Drive-in with wheel spin, dust and a small anticipation dip as it parks.
      const d = clamp(e / driveTime, 0, 1);
      const dip = Math.sin(clamp((d - .76) / .24, 0, 1) * Math.PI);
      p.x = lerp(p.dir === 1 ? -180 : VW + 180, a.x, easeOut(d));
      p.y = a.y + dip * 7;
      p.scale = 1 - dip * .055;
      p.active = true;
      p.wheelSpin += dt * 9 * p.dir;
      p.hammerY = 0; p.liftY = 0; p.tilt = 0; p.armExtend = 0;
      if (Math.random() < .5) spawn('dust', p.x - p.dir * 55, p.y, 1, { life: .65, size: 9, speed: 30, grav: -20, vx: -p.dir * 40 });
    } else if (e < workEnd && state.actionDoneAt < 0) {
      // Anticipation settle -> rhythmic work cycle with tool-specific pose motion.
      const w = e - workStart;
      const ant = Math.sin(clamp(w / .3, 0, 1) * Math.PI);
      const boost = hold ? 1.85 : 1.0;
      state.actionProgress = clamp(state.actionProgress + dt / workTime * boost, 0, 1);
      const cyc = Math.sin(w * (hold ? 5.2 : 3.2));
      p.x = a.x + Math.sin(e * 2.4) * 3;
      p.y = a.y + ant * 6 - Math.abs(cyc) * 3;
      p.scale = 1 - ant * .04 + (hold ? .012 * Math.abs(cyc) : 0);
      p.active = true;
      p.boomAngle = (k === 'excavator') ? (-.16 + cyc * .26) :
        (k === 'tractor') ? (cyc * .28) : p.boomAngle;
      p.bucketCurl = k === 'excavator' ? (.55 + cyc * .35) : p.bucketCurl;
      p.drumSpin += dt * (k === 'mixer' ? 4.5 : 0);
      p.hammerY = (k === 'hammer' || k === 'saw') ? Math.abs(cyc) * 22 : 0;
      p.liftY = (k === 'crane' || k === 'ladder') ? (1 - state.actionProgress) * 70 : 0;
      p.tilt = (k === 'dumptruck') ? clamp(state.actionProgress * 1.4, 0, 1) :
        (k === 'wateringcan' || k === 'paint') ? (.45 + cyc * .12) : 0;
      p.armExtend = k === 'ladder' ? state.actionProgress : p.armExtend;
      if (hold) p.wheelSpin += dt * 3 * p.dir;

      // Work particles & SFX milestones
      const z = WORLD.getWorkZone ? WORLD.getWorkZone(story.id) : null;
      const ax = SKIP_ACTOR[k] && z ? (z.x + z.w * 0.5) : actorX(k, a.x);
      const ay = SKIP_ACTOR[k] && z ? Math.min(a.y, z.y + z.h * 0.7) : actorY(k, a.y, state.actionProgress);
      if (EARTH_KEYS.indexOf(k) >= 0) {
        if (Math.random() < (hold ? .9 : .45)) emitWork('dirt', ax, ay, n, p.dir * 60, 120, 8, 320);
        if (Math.random() < .35) emitWork('dust', ax, ay, n, p.dir * 45, 45, 12, -30);
      } else if (k === 'mixer' || k === 'paint') {
        if (Math.random() < .5) emitWork('dust', ax, ay, n, p.dir * 45, 40, 10, 220, .9, 48, k === 'paint' ? '#F6D36B' : '#C9C3B8');
      } else if (WOOD_KEYS.indexOf(k) >= 0) {
        if (Math.random() < .45) emitWork('chip', ax, ay, n, p.dir * 45, 110, 7, 280);
      } else if (WATER_KEYS.indexOf(k) >= 0) {
        if (Math.random() < .65) emitWork('splash', ax, ay, n, p.dir * 40, 100, 7, 260);
      } else if (Math.random() < .35) {
        emitWork('sparkle', ax, ay - 30, 1, p.dir * 20, 60, 7, 20, .8, 48);
      }
      if (Math.random() < .25) spawn('smoke', p.x - p.dir * 38, p.y - 96, 1, { speed: 28, life: 1.1, size: 8, grav: -45, vx: -p.dir * 14 });

      const sfxKey = story.sfx;
      if (!workSfxDone.first && state.actionProgress > .12) { workSfxDone.first = true; sfx(sfxKey); }
      if (!workSfxDone.mid && state.actionProgress > .55) {
        workSfxDone.mid = true;
        addShake(HEAVY_KEYS.indexOf(k) >= 0 ? 7 : 3);
        if (k === 'river' || k === 'wateringcan') spawn('splash', a.x, a.y - 10, 16, { speed: 150, life: 1.0, size: 8 });
        else if (k === 'seed' || k === 'tree') spawn('dust', a.x, a.y - 10, 8, { speed: 70, life: .8, size: 10, grav: -30 });
        sfx(sfxKey);
      }
      if (state.actionProgress >= 1 || e >= workEnd) {
        state.actionProgress = 1;
        state.actionDoneAt = e;
      }
    } else {
      // Completion snap: tiny overshoot + settle + sparkle burst, then confident drive-off.
      const exitStart = state.actionDoneAt >= 0 ? state.actionDoneAt : workEnd;
      if (state.actionDoneAt < 0) state.actionDoneAt = workEnd;
      const snap = Math.sin(clamp((e - exitStart) / settleTime, 0, 1) * Math.PI);
      const driveK = clamp((e - exitStart - settleTime) / (exitTime - settleTime), 0, 1);
      if (!workSfxDone.done) {
        workSfxDone.done = true;
        addShake(5);
        spawn('sparkle', a.x, a.y - 95, 10, { speed: 130, life: .9, grav: 30, size: 9, spread: 2.4 });
      }
      const relax = clamp(dt * 8, 0, 1);
      p.active = driveK < .25;
      p.scale = 1 + snap * .06;
      p.y = a.y - snap * 10;
      p.boomAngle *= (1 - relax);
      p.tilt = lerp(p.tilt, 0, relax);
      p.hammerY = lerp(p.hammerY, 0, relax);
      p.x = lerp(a.x, p.dir === 1 ? VW + 220 : -220, easeInOut(driveK));
      p.wheelSpin += dt * 10 * p.dir;
      if (driveK >= 1) {
        state.actionProgress = 1;
        p.visible = false;
        finishAction();
        return;
      }
    }
    updateDial();
  }

  function updateFinale(dt) {
    // Parade of the three main machines during story 20
    const p = state.vehiclePose;
    state.actionElapsed += dt;
    const e = state.actionElapsed;
    p.visible = true;
    p.active = true;
    p.parade = PARADE_IDS;
    const k = clamp(e / 4.6, 0, 1);
    p.paradeX = lerp(520, 1180, easeInOut(k));
    p.x = p.paradeX;
    p.y = 620;
    p.dir = 1;
    p.wheelSpin += dt * 9;
    state.actionProgress = clamp(e / 4.6, 0, 1);
    updateDial();
    if (Math.random() < .4) spawn('confetti', 300 + Math.random() * 1000, 200, 2, { speed: 60, life: 1.8, size: 9, grav: 90 });
    if (state.actionProgress >= 1) finishAction();
  }

  // ---------- render ----------
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#F2E7D0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Smooth damped impact shake + subtle zoom punch around the viewport center.
    const sx = Math.sin(shakePhase) * shake;
    const sy = Math.sin(shakePhase * 1.31) * shake * .45;
    const s = scale * camZoom;
    const ox = camX * s - cw / 2 + sx;
    const oy = camY * s - ch / 2 + sy;
    ctx.setTransform(s * dpr, 0, 0, s * dpr, -ox * dpr, -oy * dpr);

    if (WORLD.draw) WORLD.draw(ctx, state);

    // vehicles
    if (state.phase === 'action' || state.phase === 'celebrate') {
      const p = state.vehiclePose;
      if (p.visible && VEH.draw) {
        if (state.storyIndex === STORIES.length - 1 && p.parade) {
          const offsets = PARADE_OFFSETS;
          p.parade.forEach(function (id, idx) {
            VEH.draw(ctx, id, p.paradeX + offsets[idx], 694 + idx * 2, .78, {
              dir: 1, wheelSpin: p.wheelSpin, active: true, boomAngle: Math.sin(state.t * 3 + idx) * .2
            }, state.t + idx);
          });
        } else {
          const key = STORIES[state.storyIndex].key;
          if (!SKIP_ACTOR[key]) {
            VEH.draw(ctx, key, actorX(key, p.x), actorY(key, p.y, state.actionProgress),
              (p.scale || 1) * actorScale(key), p, state.t);
          }
        }
      }
    }
    drawParticles(ctx);
  }

  // ---------- main loop ----------
  function frame(now) {
    const dt = clamp((now - lastT) / 1000 || 0, 0, .05);
    lastT = now;
    elapsed += dt;
    state.t = elapsed;
    phaseTime += dt;
    state.hold = hold;

    if (state.phase === 'prompt') {
      promptRepeatTimer += dt;
      if (promptRepeatTimer > 5.8 && promptRepeatCount < 3) {
        promptRepeatTimer = 0; promptRepeatCount++;
        playWord(STORIES[state.storyIndex].word);
      }
    } else if (state.phase === 'action') {
      if (state.storyIndex === STORIES.length - 1) updateFinale(dt);
      else updateAction(dt);
    } else if (state.phase === 'complete') {
      if (Math.random() < .02) spawn('sparkle', 250 + Math.random() * 1100, 180 + Math.random() * 400, 1, { speed: 20, life: 1.3, grav: -10, size: 8 });
    }

    // Portrait view is narrow: bias toward the cottage + bridge so neither is cut in half
    const camBiasX = ch > cw ? -120 : 0;
    camX = lerp(camX, clamp(targetCamX + camBiasX, visW / 2, VW - visW / 2), clamp(dt * 2.6, 0, 1));
    camY = lerp(camY, targetCamY, clamp(dt * 2.6, 0, 1));
    camX = clamp(camX, visW / 2, VW - visW / 2);
    camY = clamp(camY, visH / 2, VH - visH / 2);
    shakePhase += dt * 38;
    shake *= Math.pow(.06, dt);
    if (shake < .1) shake = 0;
    // 1.03x punch on correct tap eases back to 1 during the action.
    camZoom = lerp(camZoom, 1, clamp(dt * (state.phase === 'action' ? 1.7 : 3.2), 0, 1));
    if (Math.abs(camZoom - 1) < .0005) camZoom = 1;
    state.camera.x = camX; state.camera.y = camY; state.camera.zoom = camZoom; state.camera.shake = shake;

    updateParticles(dt);
    render();
    requestAnimationFrame(frame);
  }

  // ---------- input ----------
  function beginGame() {
    if (started) return;
    started = true;
    AUDIO.unlock && AUDIO.unlock();
    saveData.plays++;
    writeSave();
    const resume = saveData.stage >= STORIES.length
      ? 0 : clamp(saveData.stage, 0, STORIES.length - 1);
    document.getElementById('hud').classList.remove('hidden-hud');
    startScreen.classList.add('hidden');
    play('lets_build');
    enterStory(resume);
  }
  playBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); beginGame(); });
  againBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    // New run from story 1, but keep the best record and word stats.
    saveData.stage = 0;
    writeSave();
    refreshStartScreen();
    completeScreen.classList.add('hidden');
    state.weather = 'sunny';
    particles.length = 0;
    enterStory(0);
  });
  if (resetBtn) {
    resetBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (resetBtn.classList.contains('confirm')) {
        resetSave();
        return;
      }
      resetBtn.textContent = 'Tap again to erase';
      resetBtn.classList.add('confirm');
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = setTimeout(refreshStartScreen, 4000);
    });
  }
  replayBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    AUDIO.unlock && AUDIO.unlock();
    if (!started || state.phase === 'complete') return;
    playWord(STORIES[state.storyIndex].word);
    replayBtn.classList.add('pulsing');
    setTimeout(function () { if (state.phase === 'prompt') replayBtn.classList.add('pulsing'); }, 1400);
  });
  function setHold(v) {
    const pressed = !!v;
    if (pressed && !hold) {
      actionBtn.classList.add('pressing');
      actionBtn.classList.remove('pulse');
      void actionBtn.offsetWidth;
      actionBtn.classList.add('pulse');
      clearTimeout(pedalPulseTimer);
      pedalPulseTimer = setTimeout(function () { actionBtn.classList.remove('pulse'); }, 420);
    }
    if (!pressed) actionBtn.classList.remove('pressing');
    hold = pressed;
    state.hold = hold;
    if (hold && state.phase === 'action') {
      const a = anchorFor(STORIES[state.storyIndex].id);
      spawn('sparkle', a.x, a.y - 100, 3, { speed: 90, life: .6, grav: 60, size: 8 });
    }
  }
  actionBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); setHold(true); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    actionBtn.addEventListener(ev, function () { setHold(false); });
  });
  window.addEventListener('pointerup', function () { setHold(false); });
  canvas.addEventListener('pointerdown', function (e) {
    if (!started) return;
    AUDIO.unlock && AUDIO.unlock();
    // Tap the machine itself to boost the work
    if (state.phase === 'action') {
      setHold(true);
      setTimeout(function () { setHold(false); }, 420);
    } else {
      // tiny friendly dust puff where tapped
      const rect = canvas.getBoundingClientRect();
      const vx = (camX - visW / 2) + (e.clientX - rect.left) / scale;
      const vy = (camY - visH / 2) + (e.clientY - rect.top) / scale;
      spawn('dust', vx, vy, 5, { speed: 60, life: .7, size: 8, grav: -25 });
    }
  });

  // ---------- QA / automation hooks ----------
  window.__game = {
    state: state,
    start: beginGame,
    choose: function (id) {
      const btn = choicesEl.querySelector('.choice-card[data-id="' + id + '"]');
      choose(id, btn);
    },
    chooseCorrect: function () {
      const s = STORIES[state.storyIndex];
      if (state.phase === 'prompt') choose(s.key, choicesEl.querySelector('.choice-card[data-id="' + s.key + '"]'));
    },
    chooseWrong: function () {
      const s = STORIES[state.storyIndex];
      const wrong = s.choices.find(function (c) { return c !== s.key; });
      if (state.phase === 'prompt') choose(wrong, choicesEl.querySelector('.choice-card[data-id="' + wrong + '"]'));
    },
    setHold: setHold,
    goToStory: function (n) {
      started = true;
      document.getElementById('hud').classList.remove('hidden-hud');
      startScreen.classList.add('hidden');
      completeScreen.classList.add('hidden');
      state.weather = 'sunny';
      particles.length = 0;
      enterStory(clamp(n - 1, 0, STORIES.length - 1));
    },
    finishAction: finishAction,
    mute: function (v) { muted = !!v; if (AUDIO.setMuted) AUDIO.setMuted(muted); },
    cardRect: function (id) {
      const el = choicesEl.querySelector('.choice-card[data-id="' + id + '"]');
      return el ? el.getBoundingClientRect().toJSON() : null;
    },
    stories: STORIES,
    audioDataKeys: function () { return Object.keys(window.VALLEY_AUDIO_DATA || {}); },
    saveSnapshot: function () {
      return { key: SAVE_KEY, available: saveAvailable, data: JSON.parse(JSON.stringify(saveData)) };
    },
    resetSave: resetSave
  };

  // deep link for QA: ?story=7
  const q = new URLSearchParams(location.search);
  const jump = parseInt(q.get('story'), 10);
  if (q.get('mute') === '1') window.__game.mute(true);
  loadSave();
  refreshStartScreen();
  buildDots();
  resize();
  requestAnimationFrame(function (t) { lastT = t; requestAnimationFrame(frame); });
  if (jump >= 1 && jump <= STORIES.length) {
    setTimeout(function () { window.__game.goToStory(jump); }, 120);
  }
})();
