// 《森林温泉旅馆》主控状态机：入场 → 英语下单 → 备齐整单 → 递送 → 收藏庆祝
import * as THREE from 'three';
import { ANCHORS, POOL_SEATS, GAMEPLAY, ITEM_DEFS, SPECIES, STICKER_VARIANTS } from './config.js';
import { setBathTowel } from './animal-models.js';
import { contact } from './details.js';
import { createWorld } from './world.js';
import { createAnimal, animateAnimal, createAmbientAnimals } from './characters.js';
import { createItemSystem } from './items.js';
import { createAudio, buildOrderText } from './audio.js';
import { createUI } from './ui.js';
import { createVoiceSettings } from './voice-settings.js';

const SAVE_KEY = 'forest-onsen-save-v1';
const stickerIds = new Set(SPECIES.flatMap(species =>
  Array.from({length: STICKER_VARIANTS}, (_, i) => `${species}-${i + 1}`)));
const ITEM_MAP = new Map(ITEM_DEFS.map((d) => [d.id, d]));
const CONFUSABLE_PAIRS = [
  ['greenTea', 'blackTea'],
  ['bigTowel', 'smallTowel'],
  ['riceBall', 'misoSoup'],
];

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        coins: Number(p.coins) || 0,
        completed: Number(p.completed) || 0,
        streak: Number(p.streak) || 0,
        struggles: Number(p.struggles) || 0,
        stickers: Array.isArray(p.stickers)
          ? [...new Set(p.stickers.filter(id => stickerIds.has(id)))]
          : [],
        placements: p.placements && typeof p.placements === 'object' ? p.placements : {},
        lighting: p.lighting === 'dusk' ? 'dusk' : 'day',
        captions: p.captions !== false,
        muted: !!p.muted,
      };
    }
  } catch (_) { /* 忽略损坏存档 */ }
  return {
    coins: 0, completed: 0, streak: 0, struggles: 0,
    stickers: [], placements: {}, lighting: 'day', captions: false, muted: false,
  };
}

export function createGame({ canvas, rootEl }) {
  const save = loadSave();
  const persist = () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) { /* 隐私模式容错 */ }
  };

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: false, powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(ANCHORS.cameraFov, 9 / 16, 0.1, 120);
  const camWideLook = ANCHORS.cameraLookAt.clone();
  const camWidePos = camWideLook.clone().add(ANCHORS.cameraOffset);
  const camOrderLook = ANCHORS.guestSpot.clone().lerp(ANCHORS.counterLookAt, ANCHORS.counterScale);
  const camOrderOffset = ANCHORS.counterOffset.clone().multiplyScalar(ANCHORS.counterScale);
  const orderText = (ids) => buildOrderText(ids);
  camera.position.copy(camWidePos);
  camera.lookAt(camWideLook);

  const world = createWorld(scene, renderer);
  // The woodwork, items and their hitboxes share one fixed world transform.
  const stand = new THREE.Group();
  stand.name = 'counter';
  stand.scale.setScalar(ANCHORS.counterScale);
  stand.position.copy(ANCHORS.guestSpot).multiplyScalar(1 - ANCHORS.counterScale);
  scene.add(stand);
  stand.add(world.kiosk);
  const items = createItemSystem(stand);
  const ambient = createAmbientAnimals(scene);
  const audio = createAudio(message => ui.showToast(message + '，已回退'));

  // 客人轮换使用两个泡汤位置，常驻水豚有自己的模型和位置。
  const actors = new Map(SPECIES.map(species => {
    const actor = createAnimal(species);
    actor.userData.shadow = contact(actor, 0, 0.012, 0, 1.21, 0.98);
    actor.visible = false;
    scene.add(actor);
    return [species, actor];
  }));
  const bathers = [];
  function settle(group, slot, resident = false) {
    group.position.copy(POOL_SEATS[slot]);
    group.rotation.y = resident ? -0.15 : slot === 0 ? 0.25 : -0.48;
    setBathTowel(group, !resident);
    group.userData.lookUp = 0.39;
    if (group.userData.shadow) group.userData.shadow.visible = false;
    group.visible = true;
    bathers.push({ group, slot, resident });
  }
  settle(actors.get('fox'), 0);
  settle(actors.get('deer'), 1);
  const resident = createAnimal('capybara');
  resident.userData.ambient = true;
  scene.add(resident);
  settle(resident, 2, true);
  const ripples = POOL_SEATS.map(seat => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 48),
      new THREE.MeshBasicMaterial({color: 0xf1ffef, transparent: true, depthWrite: false}));
    ring.position.set(seat.x, 0.343, seat.z);
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 2;
    scene.add(ring);
    return ring;
  });
  let phase = 'idle'; // idle → arriving → ordering → celebrating → toBath → bathing
  let guest = null;
  let lighting = save.lighting;
  let captionsEnabled = save.captions;
  let muted = save.muted;
  let nextGuestTimer = 0;
  let speciesIndex = 0;
  let stickerCursor = 0;
  let elapsed = 0;
  let hoveredId = null;

  const settings = createVoiceSettings(rootEl, audio, () => {
    ui.showCaption('');
    ui.setCaptionsEnabled(captionsEnabled || muted || !audio.isSupported());
    if (phase === 'ordering') replayOrder();
  });
  const ui = createUI(rootEl, {
    onSettings: settings.open,
    onToggleView: toggleView,
    onReplay: () => replayOrder(),
    onHint: () => useHint(),
    onServe: () => serveOrder(),
    onToggleLight: () => toggleLighting(),
    onOpenAlbum: () => { audio.playSfx('button'); ui.openAlbum(); },
    onCloseAlbum: () => { audio.playSfx('button'); ui.closeAlbum(); },
    onStickerDrop: (stickerId, slotIndex) => {
      save.placements[stickerId] = slotIndex;
      persist();
      audio.playSfx('button');
    },
    onToggleCaptions: (enabled) => {
      // 语音播放失败时界面会临时打开字幕，按钮应切换屏幕上实际显示的状态。
      if (muted || !audio.isSupported()) {
        ui.showToast('Captions on');
        return;
      }
      captionsEnabled = enabled;
      save.captions = captionsEnabled;
      persist();
      ui.setCaptionsEnabled(captionsEnabled);
      if (!captionsEnabled) ui.showCaption('');
      audio.playSfx('button');
    },
    onToggleMute: () => {
      muted = !muted;
      save.muted = muted;
      persist();
      audio.setMuted(muted);
      ui.showCaption('');
      ui.setMuted(muted);
      ui.setCaptionsEnabled(captionsEnabled || muted || !audio.isSupported());
      if (!muted) audio.playSfx('button');
    },
    onNextGuest: () => { if (phase === 'celebrating') finishCelebration(); },
  });

  audio.setMuted(muted);
  ui.setMuted(muted);
  ui.setCaptionsEnabled(captionsEnabled || muted || !audio.isSupported());
  ui.setCoins(save.coins);
  ui.setStickers(save.stickers);
  ui.setLighting(lighting);
  world.setLighting(lighting, true);
  document.body.dataset.lighting = lighting;

  audio.onCaption((text) => {
    if (captionsEnabled && text && guest && phase === 'ordering') {
      ui.showCaption(text === orderText(guest.order) ? '' : text);
    }
  });

  // ---------------------------------------------------------------------------
  // 自适应订单生成
  // ---------------------------------------------------------------------------
  function difficultyLevel() {
    const base = save.completed < 2 ? 0 : save.completed < 5 ? 1 : 2;
    // 连续两次卡住时静默回退一档，不显示任何失败/降级提示
    if (save.struggles >= 2 && base > 0) return base - 1;
    return base;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function makeOrder() {
    const level = difficultyLevel();
    const count = Math.min(GAMEPLAY.maxOrderItems, GAMEPLAY.orderBaseItems + level);
    const chosen = [];

    if (level >= 1) {
      const pair = CONFUSABLE_PAIRS[Math.floor(Math.random() * CONFUSABLE_PAIRS.length)];
      chosen.push(...pair);
    }
    if (level >= 2 && Math.random() < 0.45) {
      const other = CONFUSABLE_PAIRS.filter((p) => !chosen.includes(p[0]));
      if (other.length) chosen.push(...other[Math.floor(Math.random() * other.length)]);
    }

    const pool = shuffle(ITEM_DEFS.map((d) => d.id).filter((id) => !chosen.includes(id)));
    while (chosen.length < count && pool.length) chosen.push(pool.pop());
    return shuffle(chosen.slice(0, count));
  }

  // ---------------------------------------------------------------------------
  // 客人生命周期
  // ---------------------------------------------------------------------------
  const arrival = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.52, 0, 10.5), new THREE.Vector3(-1.72, 0, 7.8),
    new THREE.Vector3(-2.11, 0, 5.46), new THREE.Vector3(-1.47, 0, 4.46),
    new THREE.Vector3(-0.27, 0, ANCHORS.guestSpot.z), ANCHORS.guestSpot,
  ]);
  const tangent = new THREE.Vector3();
  const smooth = THREE.MathUtils.smoothstep;

  function spawnGuest() {
    if (guest) return;
    items.clearTray();
    items.setPlaces(0);
    clearAllHighlights();

    // 若有客人中途离开，跳过仍在池内的角色。
    let species;
    do {
      species = SPECIES[speciesIndex++ % SPECIES.length];
    } while (bathers.some(b => b.group === actors.get(species)));
    const group = actors.get(species);
    group.visible = true;
    group.userData.shadow.visible = true;
    setBathTowel(group, false);
    group.userData.lookUp = 0.15;
    arrival.getPointAt(0, group.position);
    group.rotation.y = Math.PI;

    guest = {
      species, group, state: 'walk', order: [],
      hintLevel: 0, arrivedAt: 0, struggles: 0,
      phaseT: 0, speakToken: 0,
    };
    phase = 'arriving';
    ui.setOrderState({ active: false, itemIds: [], trayIds: [], hintLevel: 0, canServe: false });
    ui.hideSpeechBubble();
  }

  function beginOrder() {
    phase = 'ordering';
    guest.counterMix = 1;
    guest.state = 'idle';
    guest.phaseT = 0;
    guest.group.position.copy(ANCHORS.guestSpot);
    guest.group.rotation.y = 0;
    guest.order = makeOrder();
    items.setPlaces(guest.order.length);
    guest.hintLevel = 0;
    guest.arrivedAt = elapsed;
    ui.setOrderState({
      active: true, itemIds: guest.order, trayIds: [], hintLevel: 0,
      canServe: false, orderText: orderText(guest.order), species: guest.species,
    });
    speakFullOrder();
  }

  function toggleView() {
    if (phase === 'ordering') {
      phase = 'courtyard';
      guest.speakToken++;
      guest.state = 'idle';
      audio.cancel();
      hoveredId = null;
      items.setHover(null);
      canvas.style.cursor = 'default';
      ui.hideItemLabel();
      ui.hideSpeechBubble();
      ui.showToast('');
      ui.showCaption('');
      ui.setOrderState({ courtyard: true });
    } else if (phase === 'courtyard') {
      phase = 'resuming';
    } else {
      return;
    }
    audio.playSfx('button');
  }

  function speakFullOrder() {
    if (phase !== 'ordering' || !guest) return;
    const token = ++guest.speakToken;
    audio.cancel();
    ui.setOrderState({
      active: true, itemIds: guest.order, trayIds: [...items.trayItems.keys()],
      hintLevel: guest.hintLevel, canServe: trayMatchesOrder(),
      orderText: orderText(guest.order), species: guest.species,
    });
    audio.speakOrder(guest.order, {
      onEnd: () => { if (guest && token === guest.speakToken && phase === 'ordering') guest.state = 'idle'; },
      onUnavailable: () => {
        if (guest && token === guest.speakToken && phase === 'ordering') {
          ui.setCaptionsEnabled(true);
        }
      },
      onStart: () => ui.setCaptionsEnabled(captionsEnabled || muted || !audio.isSupported()),
    });
  }

  function replayOrder() {
    if (phase !== 'ordering' || !guest) return;
    guest.arrivedAt = elapsed;
    ui.showCaption('');
    audio.playSfx('button');
    speakFullOrder(); // 无限次、零惩罚、无冷却
  }

  function clearAllHighlights() {
    ITEM_DEFS.forEach((d) => items.setHighlight(d.id, 0));
  }

  function useHint() {
    if (phase !== 'ordering' || !guest) return;
    audio.playSfx('button');
    guest.arrivedAt = elapsed;
    guest.hintLevel = Math.min(GAMEPLAY.hintLevels, guest.hintLevel + 1);
    const missing = guest.order.filter((id) => !items.trayItems.has(id));
    const targets = missing.length ? missing : guest.order;
    clearAllHighlights();
    audio.cancel();

    if (guest.hintLevel === 1) {
      // 一级：逐件慢速英文复述 + 轻微发光
      targets.forEach((id) => items.setHighlight(id, 1));
      audio.speakSequence(targets, {
        gapMs: 900,
        onItem: (id) => { items.setHover(id); },
      }).finally(() => {
        if (guest && phase === 'ordering') items.setHover(null);
      });
      ui.showToast('Listen to each item');
    } else if (guest.hintLevel === 2) {
      // 二级：逐件复述 + 订单词胶囊点亮
      targets.forEach((id) => items.setHighlight(id, 1));
      ui.setOrderState({
        active: true, itemIds: guest.order,
        trayIds: [...items.trayItems.keys()],
        hintLevel: 2, canServe: trayMatchesOrder(),
        orderText: orderText(guest.order), species: guest.species,
      });
      audio.speakSequence(targets, { gapMs: 900 });
    } else {
      // 三级：指认下一件缺失物品 + 发光圆环
      const target = targets[0];
      items.setHighlight(target, 2);
      audio.speakItem(target);
      ui.showToast('The glowing one!');
    }
    syncOrderState();
  }

  function trayMatchesOrder() {
    if (!guest) return false;
    const tray = [...items.trayItems.keys()];
    return tray.length === guest.order.length && guest.order.every((id) => items.trayItems.has(id));
  }

  function syncOrderState() {
    if (phase !== 'ordering' || !guest) {
      ui.setOrderState({ active: false, itemIds: [], trayIds: [], hintLevel: 0, canServe: false });
      return;
    }
    const trayIds = [...items.trayItems.keys()];
    ui.setOrderState({
      active: true, itemIds: guest.order, trayIds,
      hintLevel: guest.hintLevel, canServe: trayMatchesOrder(),
      orderText: orderText(guest.order), species: guest.species,
    });
  }

  function pickItem(id) {
    if (phase !== 'ordering' || !guest || !ITEM_MAP.has(id)) return;
    guest.arrivedAt = elapsed;
    ui.showToast('');
    if (items.trayItems.has(id)) {
      items.removeFromTray(id);
      audio.playSfx('button');
      items.setHighlight(id, 0);
    } else {
      if (!items.addToTray(id)) return;
      audio.playSfx('pick');
      audio.speakItem(id, { rate: 0.78 }); // 逐件英文复述，强化听力-物体对应
      items.setHighlight(id, 0);
      // 若已凑齐件数且全部正确，自动熄灭其余高亮
      if (trayMatchesOrder()) clearAllHighlights();
    }
    syncOrderState();
  }

  function serveOrder() {
    if (phase !== 'ordering' || !guest) return;
    audio.cancel();
    const tray = [...items.trayItems.keys()];
    if (tray.length !== guest.order.length || !trayMatchesOrder()) {
      const missing = guest.order.filter(id => !items.trayItems.has(id));
      const prompt = missing.length
        ? buildOrderText(missing, { greeting: false })
        : 'Just these, please.';
      audio.speak(prompt);
      ui.showCaption('');
      ui.showToast(prompt);
      guest.arrivedAt = elapsed;
      guest.struggles++;
      save.struggles = Math.min(3, save.struggles + 1);
      persist();
      guest.state = 'idle';
      return;
    }

    // The awning hides the far seats in close-up. Free the oldest seat
    // during the sticker pop-up, before revealing the spring again.
    const [previous] = bathers.splice(bathers.findIndex(b => !b.resident), 1);
    guest.slot = previous.slot;
    previous.group.visible = false;
    phase = 'celebrating';
    guest.state = 'happy';
    audio.speakPhrase('yay');
    audio.playSfx('serve');
    clearAllHighlights();
    items.clearTray();
    items.setPlaces(0);
    ui.hideSpeechBubble();
    ui.showToast('');
    ui.setOrderState({ active: false, itemIds: [], trayIds: [], hintLevel: 0, canServe: false });

    save.coins += GAMEPLAY.coinsPerOrder;
    save.completed++;
    save.streak++;
    save.struggles = 0;
    const stickerId = grantSticker(guest.species);
    persist();
    ui.setCoins(save.coins);
    ui.setStickers(save.stickers);
    ui.showCelebration(guest.species, stickerId);
    audio.playSfx('coin');
    setTimeout(() => audio.playSfx('sticker'), 280);
    guest.phaseT = 0;
    ui.hideItemLabel();
    ui.showCaption('');
  }

  function grantSticker(species) {
    // 贴纸编号从 1 开始，优先发放未收集的款式。
    for (let v = 1; v <= STICKER_VARIANTS; v++) {
      const id = `${species}-${v}`;
      if (!save.stickers.includes(id)) {
        save.stickers.push(id);
        return id;
      }
    }
    const id = `${species}-${(stickerCursor % STICKER_VARIANTS) + 1}`;
    stickerCursor++;
    return id;
  }

  function startLeaving() {
    if (phase !== 'ordering') return;
    phase = 'leaving';
    guest.phaseT = 0;
    items.clearTray();
    items.setPlaces(0);
    clearAllHighlights();
    ui.showCaption('');
    ui.hideItemLabel();
    ui.showToast('');
    ui.setOrderState({ active: false, itemIds: [], trayIds: [], hintLevel: 0, canServe: false });
    audio.speakPhrase('goodbye');
    audio.playSfx('wave');
  }

  function finishCelebration() {
    if (phase !== 'celebrating') return;
    ui.hideCelebration();
    ui.showCaption('');
    setBathTowel(guest.group, true);
    phase = 'toBath';
    guest.phaseT = 0;
    guest.state = 'walk';
    guest.route = new THREE.CatmullRomCurve3([
      ANCHORS.guestSpot, new THREE.Vector3(0.24, 0, 3.70),
      new THREE.Vector3(-0.29, 0, 2.95), new THREE.Vector3(-0.39, 0, 2.26),
      POOL_SEATS[guest.slot],
    ]);
  }

  function toggleLighting() {
    lighting = lighting === 'day' ? 'dusk' : 'day';
    save.lighting = lighting;
    persist();
    world.setLighting(lighting, false);
    ui.setLighting(lighting);
    document.body.dataset.lighting = lighting;
    audio.playSfx('button');
  }

  // ---------------------------------------------------------------------------
  // 指针交互（射线拾取 + 悬浮英文标签）
  // ---------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    return rect;
  }

  function hitTest() {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(items.pickables, false);
    // A flying towel can briefly cross a cup while the player taps the next item.
    const target = hits.find(hit => !items.isFlying(hit.object.userData.itemId)) ?? hits[0];
    return target?.object.userData.itemId ?? null;
  }

  function screenPosOfItem(id, rect) {
    const rec = items.shelfItems.get(id);
    if (!rec) return null;
    const p = rec.hitbox.getWorldPosition(new THREE.Vector3());
    p.project(camera);
    return {
      x: (p.x * 0.5 + 0.5) * rect.width,
      y: (-p.y * 0.5 + 0.5) * rect.height,
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    if (phase !== 'ordering' || e.pointerType === 'touch') return;
    const rect = updatePointer(e);
    const id = hitTest();
    if (id !== hoveredId) {
      hoveredId = id;
      items.setHover(id);
      canvas.style.cursor = id ? 'pointer' : 'default';
    }
    if (id && phase === 'ordering') {
      const pos = screenPosOfItem(id, rect);
      if (pos) ui.showItemLabel(ITEM_MAP.get(id)?.en || '', pos.x, pos.y);
    } else {
      ui.hideItemLabel();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    hoveredId = null;
    items.setHover(null);
    ui.hideItemLabel();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'ordering') return;
    updatePointer(e);
    const id = hitTest();
    if (id) pickItem(id);
    hoveredId = null;
    items.setHover(null);
    ui.hideItemLabel();
  });

  // ---------------------------------------------------------------------------
  // 主循环
  // ---------------------------------------------------------------------------
  function resize() {
    const w = rootEl.clientWidth || 720;
    const h = rootEl.clientHeight || 1280;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (ui.isAlbumOpen() || settings.isOpen()) renderer.render(scene, camera);
  }
  window.addEventListener('resize', resize);
  resize();

  nextGuestTimer = 2.3;
  const bathLook = new THREE.Vector3(-0.36, 0.71, 0.98);
  const bathOffset = new THREE.Vector3(-3.0, 14.4, 17.15);
  const tmpLook = new THREE.Vector3();
  const offset = new THREE.Vector3();
  function frameScene(orderMix, bathMix = 0) {
    tmpLook.copy(camWideLook).lerp(bathLook, bathMix);
    offset.copy(ANCHORS.cameraOffset).lerp(bathOffset, bathMix);
    if (orderMix > 0) {
      // Interpolate distance geometrically for even apparent motion. Pan toward
      // the guest early enough to keep them framed throughout the dolly.
      const distance = offset.length();
      const ratio = (camOrderOffset.length() / distance) ** orderMix;
      tmpLook.lerp(camOrderLook, 1 - (1 - orderMix) * ratio);
      offset.lerp(camOrderOffset, orderMix).setLength(distance * ratio);
    }
    camera.position.copy(tmpLook).add(offset);
    camera.lookAt(tmpLook);
  }

  function update(dt) {
    if (ui.isAlbumOpen() || settings.isOpen()) return;
    elapsed += dt;
    world.update(dt, elapsed);
    items.update(dt, elapsed, phase === 'ordering');
    ambient.update(dt, elapsed);
    for (const {group, slot} of bathers) {
      animateAnimal(group, 'bath', elapsed + slot * 2.6, dt);
      group.position.y = POOL_SEATS[slot].y + Math.sin(elapsed * 2.1 + slot) * 0.015;
    }
    for (let slot = 0; slot < ripples.length; slot++) {
      const wave = ripples[slot];
      const occupied = bathers.some(b => b.slot === slot);
      const splash = phase === 'bathing' && slot === guest.slot;
      const cycle = splash ? Math.min(guest.phaseT / 1.2, 1) : ((elapsed + slot) % 2.4) / 2.4;
      wave.visible = occupied;
      wave.scale.setScalar(0.25 + cycle * (splash ? 0.58 : 0.22));
      wave.material.opacity = (splash ? 0.85 : 0.32) * (1 - cycle);
    }

    if (guest) guest.phaseT += dt;
    if (phase === 'arriving' || phase === 'leaving') {
      const leaving = phase === 'leaving';
      const t = Math.min(1, guest.phaseT / (leaving ? 3.45 : 3.1));
      const u = leaving ? 1 - smooth(t, 0.18, 1) : 1 - (1 - t) ** 1.35;
      const actor = guest.group;
      arrival.getPointAt(u, actor.position);
      arrival.getTangentAt(u, tangent);
      const turn = smooth(u, 0.84, 1);
      const facing = Math.atan2(tangent.x, tangent.z);
      actor.rotation.y = leaving ? (facing - Math.PI) * smooth(t, 0.12, 0.27) : facing * (1 - turn);
      actor.userData.lookUp = 0.13 + turn * 0.49;
      guest.state = leaving && t < 0.18 ? 'wave' : 'walk';
      frameScene(leaving ? 1 - smooth(t, 0, 0.62) : smooth(t, 0.49, 1));
      if (t >= 1) {
        if (!leaving) beginOrder();
        else {
          actor.visible = false;
          guest = null;
          phase = 'idle';
          nextGuestTimer = 0.8;
        }
      }
    } else if (phase === 'courtyard' || phase === 'resuming') {
      // Keep this order alive, without accepting taps or timing out in the wide view.
      const direction = phase === 'courtyard' ? -1 : 1;
      guest.counterMix = THREE.MathUtils.clamp(guest.counterMix + direction * dt / ANCHORS.counterZoomSeconds, 0, 1);
      frameScene(smooth(guest.counterMix, 0, 1));
      if (phase === 'resuming' && guest.counterMix === 1) {
        phase = 'ordering';
        guest.arrivedAt = elapsed;
        syncOrderState();
      }
    } else if (phase === 'ordering') {
      frameScene(1);
      if ((elapsed - guest.arrivedAt) * 1000 > GAMEPLAY.idleLeaveMs) startLeaving();
    } else if (phase === 'celebrating') {
      // Hold the close-up until the sticker clears the guest's path.
      frameScene(1);
      if (guest.phaseT >= 2) finishCelebration();
    } else if (phase === 'toBath') {
      const t = Math.min(1, guest.phaseT / 2.75);
      const actor = guest.group;
      const u = smooth(t, 0.06, 1);
      guest.route.getPointAt(u, actor.position);
      guest.route.getTangentAt(u, tangent);
      // Turn towards the spring, step onto the stone, then drop into warm water.
      const heading = Math.atan2(tangent.x, tangent.z);
      const angle = heading > 0 ? heading - Math.PI * 2 : heading;
      const finalYaw = guest.slot === 0 ? 0.25 : -0.48 - 2 * Math.PI;
      actor.rotation.y = THREE.MathUtils.lerp(angle * smooth(t, 0.02, 0.24), finalYaw, smooth(t, 0.73, 1));
      actor.userData.lookUp = 0.62 - 0.46 * smooth(t, 0, 0.24) + 0.23 * smooth(t, 0.73, 1);
      const hop = smooth(t, 0.33, 0.56) - smooth(t, 0.56, 0.77);
      actor.position.y += hop * 0.91;
      actor.userData.shadow.visible = t < 0.39;
      guest.state = t < 0.75 ? 'walk' : 'bath';
      frameScene(1 - smooth(t, 0, 0.52), 1);
      if (t >= 1) {
        settle(actor, guest.slot);
        phase = 'bathing';
        guest.phaseT = 0;
      }
    } else if (phase === 'bathing') {
      frameScene(0, 1 - smooth(guest.phaseT, 0.85, 2.15));
      if (guest.phaseT >= 2.15) {
        guest = null;
        phase = 'idle';
        nextGuestTimer = 0.4;
      }
    } else {
      frameScene(0);
      nextGuestTimer -= dt;
      if (nextGuestTimer <= 0) spawnGuest();
    }
    if (guest && phase !== 'bathing') animateAnimal(guest.group, guest.state, elapsed, dt);
    ui.update(dt);
    renderer.render(scene, camera);
  }

  // 供自动化实机测试与调试的只读/受控接口
  window.__onsen = {
    getState: () => ({
      phaseTime: guest?.phaseT ?? 0, traySettled: items.isSettled(),
      phase, bathers: bathers.map(b => b.group.userData.species), lighting, coins: save.coins, completed: save.completed,
      order: guest ? guest.order.slice() : [],
      tray: [...items.trayItems.keys()],
      hintLevel: guest ? guest.hintLevel : 0,
      species: guest ? guest.species : null,
      difficulty: difficultyLevel(),
      captionsEnabled, muted,
      stickers: save.stickers.slice(),
    }),
    pick: (id) => pickItem(id),
    serve: () => serveOrder(),
    replay: () => replayOrder(),
    hint: () => useHint(),
    toggleLighting,
    forceOrder: (ids) => {
      if (phase !== 'ordering' || !guest) return false;
      guest.order = ids.slice();
      items.setPlaces(guest.order.length);
      syncOrderState();
      return true;
    },
    spawnGuest: () => { nextGuestTimer = 0; if (phase !== 'idle') startLeaving(); },
    getProjection: (id) => {
      const rect = canvas.getBoundingClientRect();
      return screenPosOfItem(id, rect);
    },
    getCamera: () => ({ pos: camera.position.toArray(), look: tmpLook.toArray(), fov: camera.fov }),
  };

  return { update, resize, scene, camera, renderer, audio, ui, world, items };
}
