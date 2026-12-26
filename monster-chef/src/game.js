/* ==========================================================================
   怪兽餐厅 v2 — 主状态机
   home ⇄ restaurant ⇄ workbench → daySummary → (shop/decor/parent/branch)
   未完成订单、摆盘进度、装修位置与家长设置全部本地持久化
   ========================================================================== */
import { createRestaurant } from './restaurant.js';
import { createWorkbench } from './workbench.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { loadSave, writeSave, clearSave, defaultSave } from './save.js';
import { validate, createTracker, sanitizeParent, makeQuestion, questionWithinParent, pickCategory, CATEGORIES } from './math.js';
import { buildOrder, buildDayOrders, eventForDay, EVENTS } from './orders.js';
import { FURNITURE, STAFF, EQUIPMENT, RECIPES, foodSvg, coinSvg, goldCoinSvg } from './art.js';

const ORDER_REWARD = 10;
const ORDERS_PER_DAY = 5;

export function createGame({ root }) {
  let data = loadSave();
  let tracker = createTracker(data.tracker);
  let screen = 'home';
  let modalOpen = false;
  let activeTimer = null;
  let workStartAt = 0;
  let activeMs = 0;
  let lastTickAt = 0;
  let destroyed = false;

  const audio = createAudio(data.sound);

  const ui = createUI(root, {
    onStart: () => { data.seenIntro = true; save(); enterRestaurant(true); },
    onContinue: () => { data.seenIntro = true; save(); enterRestaurant(true); },
    onStartDay: () => startDay(),
    onOpenShop: (tab) => { modalOpen = true; ui.showShop(publicState(), tab); },
    onOpenDecor: () => { modalOpen = true; ui.showDecor(publicState()); },
    onOpenParent: () => { modalOpen = true; ui.showParent(data.parent); },
    onParentGate: () => openParentFromHome(),
    onPause: () => { pauseGame(); },
    onResume: () => { closeModalAndResume(); },
    onHome: () => { closeModal(); showHome(); },
    onBuy: (kind, id) => buy(kind, id),
    onPlace: (id) => placeDecor(id),
    onStore: (id) => storeDecor(id),
    onAssignStaff: (id) => assignStaff(id),
    onSaveParent: (settings) => { setParent(settings); closeModalAndResume(); },
    onSelectBranch: (id) => selectBranch(id),
    onOpenBranches: () => { modalOpen = true; ui.showBranchSelect(publicState()); },
    onNextDay: () => nextDay(),
    onToggleSfx: () => { data.sound.sfx = audio.setEnabled(!audio.isEnabled()); save(); ui.setSound(data.sound.sfx, data.sound.voice); },
    onToggleVoice: () => { data.sound.voice = audio.setVoiceEnabled(!audio.isVoiceEnabled()); save(); ui.setSound(data.sound.sfx, data.sound.voice); },
    onEventStart: () => { modalOpen = false; startDay(true); },
    onEventFinish: () => { closeModal(); showDaySummary(); },
    onCloseModal: () => { if (screen !== 'home') { modalOpen = false; } },
  });

  const restaurant = createRestaurant(root, {
    onGuest: (guestId, orderId) => startOrder(guestId, orderId),
    onAction: (name) => {
      if (name === 'pan') audio.play('step');
      else if (name === 'guestDone') ui.toast('这位客人已经吃到点心啦', 'good');
    },
    onPan: (ratio) => { data.pan = ratio; save(); },
  });

  const workbench = createWorkbench(root, {
    onSubmit: (answer) => submitAnswer(answer),
    onExit: () => leaveWorkbench(),
    onUndo: () => ui.toast('已经回到上一步啦'),
    onHint: (text) => { audio.play('pop'); audio.speak(text); },
    onReplayVoice: () => { audio.play('tap'); if (data.activeOrder) audio.speak(data.activeOrder.voice); },
    onProgress: (progress) => {
      if (!data.activeOrder) return;
      data.activeOrder.progress = progress;
      save();
    },
    onAction: (name) => {
      audio.play(name === 'key' || name === 'tick' ? 'tick' : name === 'place' || name === 'cut' || name === 'slice' || name === 'coin' ? 'pop' : 'step');
    },
  });

  const BRANCH_FIELDS = ['day','orderIndex','dayEarned','guests','dayOrders','activeOrder','eventStage','theme','pan'];
  function syncBranchState() {
    if (!data.branchProgress || typeof data.branchProgress !== 'object') data.branchProgress = {};
    const snap = {};
    BRANCH_FIELDS.forEach(k => { snap[k] = JSON.parse(JSON.stringify(data[k] == null ? null : data[k])); });
    data.branchProgress[data.branchId] = snap;
  }
  function save() {
    data.tracker = tracker.snapshot();
    syncBranchState();
    writeSave(data);
  }
  function openParentFromHome() {
    modalOpen = true;
    audio.play('tap');
    ui.showParent(data.parent);
  }
  function tipPerOrder() {
    const eq = Array.isArray(data.equipment) ? data.equipment : [];
    const st = (Array.isArray(data.staff) ? data.staff : []).filter(s => s.assigned !== false);
    return (eq.includes('oven') ? 2 : 0) + (eq.includes('mixer') ? 3 : 0) + (eq.includes('freezer') ? 5 : 0)
      + st.length * 2;
  }
  function publicState() {
    const branch = (data.branches || []).find(b => b.id === data.branchId) || data.branches[0];
    return Object.assign({}, data, { branchName: branch ? branch.name : '怪兽小馆' });
  }

  function showHome() {
    screen = 'home';
    modalOpen = false;
    stopTimer();
    restaurant.hide();
    workbench.hide();
    ui.showHome(publicState());
  }

  function enterRestaurant(autoStart = false) {
    screen = 'restaurant';
    modalOpen = false;
    workbench.hide();
    const ev = eventForDay(data.day);
    data.theme = ev || null;
    ui.showRestaurant(publicState());
    restaurant.show();
    restaurant.render(publicState());
    if (autoStart && !data.guests.length && data.orderIndex < ORDERS_PER_DAY) {
      prepareDayGuests();
    }
    if (autoStart && ev && (!data.eventStage || data.eventStage.eventId !== ev || !data.eventStage.introShown)) {
      data.eventStage = Object.assign({ eventId:ev, completed:0, opened:false }, data.eventStage || {});
      if (!data.eventStage.introShown) {
        data.eventStage.introShown = true;
        save();
        modalOpen = true;
        audio.play('celebrate');
        audio.speak(EVENTS[ev].voice);
        ui.showEventIntro(EVENTS[ev]);
      }
    }
  }

  function prepareDayGuests() {
    const orders = buildDayOrders({ parent:data.parent, tracker, day:data.day, fromIndex:data.orderIndex, branchId:data.branchId, recipes:data.recipes });
    const ev = eventForDay(data.day);
    data.dayOrders = data.dayOrders || {};
    // 与已完成的 orderIndex 对齐；完整题目持久化，刷新后接单内容一致
    data.guests = orders.map((o) => {
      data.dayOrders[o.id] = o;
      return {
        id:o.id, guestId:o.guestId, guestName:o.guestName, orderId:o.id,
        expression:o.expression, dish:o.dish, state:'waiting', eventTag:o.eventTag,
      };
    });
    void ev;
    save();
    restaurant.render(publicState());
    ui.showRestaurant(publicState());
    if (ev) audio.speak(EVENTS[ev].voice);
    else audio.speak('点一位举着订单的小怪兽，开始备餐吧。');
  }

  function startDay(skipIntro = false) {
    audio.unlock();
    if (data.orderIndex >= ORDERS_PER_DAY) { showDaySummary(); return; }
    if (!data.guests.length || !data.guests.some(g => g.state === 'waiting')) {
      const ev = eventForDay(data.day);
      if (ev && !skipIntro && (!data.eventStage || data.eventStage.eventId !== ev || !data.eventStage.introShown)) {
        data.eventStage = { eventId:ev, completed:0, opened:false, introShown:true };
        save();
        modalOpen = true;
        audio.play('celebrate');
        audio.speak(EVENTS[ev].voice);
        ui.showEventIntro(EVENTS[ev]);
        return;
      }
      prepareDayGuests();
    }
    modalOpen = false;
    ui.hideToast();
    audio.play('tap');
  }

  function startOrder(guestId, orderId) {
    if (modalOpen) return;
    audio.unlock();
    const g = (data.guests || []).find(x => x.guestId === guestId && (orderId ? x.orderId === orderId : true) && x.state === 'waiting');
    let order = null;
    if (data.activeOrder && (!orderId || data.activeOrder.id === orderId) && data.activeOrder.guestId === guestId) {
      order = data.activeOrder;
    } else if (g) {
      const stored = data.dayOrders && data.dayOrders[g.id];
      if (stored) {
        order = JSON.parse(JSON.stringify(stored));
      } else {
        const q = makeQuestion('addsub', data.parent, tracker.levelOf('addsub'));
        order = buildOrder(q, { id:g.id, guestId:g.guestId, eventTag:g.eventTag, branchId:data.branchId, recipes:data.recipes });
        data.dayOrders = data.dayOrders || {};
        data.dayOrders[g.id] = order;
      }
      order.id = g.id;
      order.guestId = g.guestId;
      order.guestName = g.guestName;
      order.dish = g.dish;
      order.expression = g.expression;
      data.activeOrder = order;
      save();
    }
    if (!order) return;
    screen = 'workbench';
    ui.showWorkbench();
    workbench.mount(order, order.progress || {});
    startTimer();
    audio.play('pop');
    audio.speak(order.voice);
  }

  function startTimer() { lastTickAt = Date.now(); workStartAt = Date.now(); }
  function stopTimer() {
    if (lastTickAt) { activeMs += Math.max(0, Date.now() - lastTickAt); lastTickAt = 0; }
    if (activeTimer) { clearTimeout(activeTimer); activeTimer = null; }
  }
  function pauseGame() {
    stopTimer();
    modalOpen = true;
    audio.play('tap');
    ui.showPause(publicState());
  }
  function closeModalAndResume() {
    closeModal();
    if (screen === 'workbench') startTimer();
    audio.play('tap');
  }
  function closeModal() {
    modalOpen = false;
    ui.closeModal();
  }

  function leaveWorkbench() {
    if (data.activeOrder) {
      data.activeOrder.progress = workbench.getProgress();
      save();
    }
    screen = 'restaurant';
    stopTimer();
    workbench.hide();
    ui.showRestaurant(publicState());
    restaurant.show();
    restaurant.render(publicState());
    audio.play('step');
  }

  function spawnCoinFly() {
    const el = document.createElement('div');
    el.className = 'mc-fly-coin';
    el.innerHTML = goldCoinSvg();
    el.style.left = `${window.innerWidth * 0.45}px`;
    el.style.top = `${window.innerHeight * 0.55}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  function submitAnswer(answer) {
    if (!data.activeOrder) return;
    const q = data.activeOrder.question;
    const progress = workbench.getProgress() || {};
    const res = validate(q, answer);
    if (!res.correct) {
      progress.mistakes = (progress.mistakes || 0) + 1;
      workbench.update(progress);
      audio.play('wrong');
      audio.speak(res.feedback);
      workbench.shakeGuest();
      workbench.gentleHint(res.feedback);
      ui.toast(res.feedback, 'warn');
      return;
    }
    // 正确：记录该类首次作答与有效用时，结算金币
    const duration = Math.max(0, activeMs + (lastTickAt ? Date.now() - lastTickAt : 0));
    tracker.record(q.category, {
      firstCorrect: (progress.mistakes || 0) === 0,
      usedHint: (progress.hints || 0) > 0,
      durationMs: duration,
    });
    activeMs = 0; workStartAt = 0;
    stopTimer();

    const order = data.activeOrder;
    const g = (data.guests || []).find(x => x.id === order.id);
    if (g) g.state = 'done';
    const reward = ORDER_REWARD + tipPerOrder();
    data.coins += reward;
    data.dayEarned = (data.dayEarned || 0) + reward;
    data.orderIndex = Math.min(ORDERS_PER_DAY, (data.orderIndex || 0) + 1);
    if (order.eventTag && data.eventStage && data.eventStage.eventId === order.eventTag) {
      data.eventStage.completed = (data.eventStage.completed || 0) + 1;
    }
    data.activeOrder = null;
    save();

    audio.play('correct');
    setTimeout(() => audio.play('coin'), 180);
    spawnCoinFly();
    workbench.playSuccess();
    ui.toast(`${res.feedback} +${reward} 金币`, 'good');
    if (activeTimer) clearTimeout(activeTimer);
    activeTimer = setTimeout(() => {
      if (destroyed) return;
      workbench.hide();
      screen = 'restaurant';
      restaurant.render(publicState());
      ui.showRestaurant(publicState());
      if (data.orderIndex >= ORDERS_PER_DAY) {
        finishDay();
      } else {
        audio.speak('点下一位举着订单的小怪兽吧。');
      }
    }, 1000);
  }

  function finishDay() {
    const ev = eventForDay(data.day);
    if (ev && data.eventStage && data.eventStage.completed >= 3 && !data.eventStage.opened) {
      const branch = EVENTS[ev].branch;
      if (!data.branches.some(b => b.id === branch.id)) {
        data.branches.push(Object.assign({ unlocked:true }, branch));
      }
      data.eventStage.opened = true;
      save();
      audio.play('celebrate');
      modalOpen = true;
      ui.showEventFinale(EVENTS[ev]);
      return;
    }
    showDaySummary();
  }

  function showDaySummary() {
    modalOpen = true;
    audio.play('win');
    audio.speak('今天打烊啦，赚到了金币，去布置小店吧。');
    ui.showDaySummary(publicState());
  }

  function nextDay() {
    closeModal();
    data.day = (data.day || 1) + 1;
    data.orderIndex = 0;
    data.dayEarned = 0;
    data.guests = [];
    data.dayOrders = {};
    data.activeOrder = null;
    data.eventStage = null;
    data.theme = eventForDay(data.day);
    save();
    enterRestaurant(true);
  }

  /* ---------------- 经营操作 ---------------- */
  function buy(kind, id) {
    let price = 0, label = '';
    if (kind === 'decor' && FURNITURE[id]) { price = FURNITURE[id].price; label = FURNITURE[id].name; }
    else if (kind === 'equipment' && EQUIPMENT[id]) { price = EQUIPMENT[id].price; label = EQUIPMENT[id].name; }
    else if (kind === 'recipe' && RECIPES.find(r => r.id === id)) { const r = RECIPES.find(x => x.id === id); price = r.price; label = r.name; }
    else if (kind === 'staff' && STAFF[id]) { price = STAFF[id].price; label = STAFF[id].name; }
    else return false;
    if (data.coins < price) {
      ui.toast(`还差 ${price - data.coins} 金币，再接几单吧`, 'warn');
      audio.play('wrong');
      return false;
    }
    if ((kind === 'equipment' && (data.equipment || []).includes(id))
      || (kind === 'recipe' && (data.recipes || []).includes(id))
      || (kind === 'staff' && (data.staff || []).some(s => s.id === id))
      || (kind === 'decor' && ((data.decorStore || []).some(d => d.id === id) || (data.decor || []).some(d => d.id === id)))) {
      ui.toast('这件已经有了哦', 'warn');
      return false;
    }
    data.coins -= price;
    let extra = '';
    if (kind === 'decor') data.decorStore.push({ id });
    else if (kind === 'equipment') {
      data.equipment.push(id);
      extra = ` 每单多得 ${({ oven:2, mixer:3, freezer:5 })[id] || 2} 金币`;
    } else if (kind === 'recipe') {
      data.recipes.push(id);
      extra = ' 新菜品会出现在客人订单里';
    } else if (kind === 'staff') {
      data.staff.push({ id, role:STAFF[id].role, assigned:true });
      extra = ' 已上岗，每单多得 2 金币';
    }
    save();
    audio.play('unlock');
    ui.toast(`买下「${label}」啦！${extra}`, 'good');
    if (screen === 'restaurant') restaurant.render(publicState());
    ui.showShop(publicState());
    return true;
  }

  function nextSlot() {
    const used = new Set((data.decor || []).map(d => Number(d.slot)).filter(Number.isInteger));
    for (let i = 0; i < 10; i++) if (!used.has(i)) return i;
    return (data.decor || []).length % 10;
  }
  function placeDecor(id) {
    const at = (data.decorStore || []).findIndex(d => d.id === id);
    if (at < 0) return false;
    data.decorStore.splice(at, 1);
    data.decor.push({ id, slot:nextSlot(), paid:true });
    save();
    audio.play('pop');
    ui.toast('摆好啦，回店里看看！', 'good');
    if (screen === 'restaurant') restaurant.render(publicState());
    ui.showDecor(publicState());
    return true;
  }
  function storeDecor(id) {
    const at = (data.decor || []).findIndex(d => d.id === id);
    if (at < 0) return false;
    data.decor.splice(at, 1);
    data.decorStore.push({ id });
    save();
    audio.play('step');
    if (screen === 'restaurant') restaurant.render(publicState());
    ui.showDecor(publicState());
    return true;
  }
  function assignStaff(id) {
    const s = (data.staff || []).find(x => x.id === id);
    if (!s) return false;
    s.assigned = s.assigned === false;
    save();
    audio.play('pop');
    if (screen === 'restaurant') restaurant.render(publicState());
    ui.showShop(publicState(), 'staff');
    ui.toast(s.assigned ? `${STAFF[id].name}上岗啦！` : `${STAFF[id].name}休息一下`, 'good');
    return true;
  }
  function selectBranch(id) {
    const b = (data.branches || []).find(x => x.id === id && x.unlocked);
    if (!b || id === data.branchId) return false;
    save(); // 保存当前分店的独立进度
    data.branchId = id;
    const saved = data.branchProgress && data.branchProgress[id];
    BRANCH_FIELDS.forEach(k => {
      data[k] = saved && saved[k] != null ? JSON.parse(JSON.stringify(saved[k]))
        : ({ day:1, orderIndex:0, dayEarned:0, guests:[], dayOrders:{}, activeOrder:null, eventStage:null, theme:null, pan:0.35 })[k];
    });
    save();
    closeModal();
    enterRestaurant(true);
    ui.toast(`来到「${b.name}」啦！`, 'good');
    return true;
  }
  /** 按家长范围生成一道合法新题；不改动 tracker.recent，避免保存设置污染出题统计 */
  function compliantOrder(ctx = {}) {
    const cat = pickCategory(data.parent, tracker);
    const q = makeQuestion(cat, data.parent, tracker.levelOf(cat));
    return buildOrder(q, {
      guestId: ctx.guestId,
      dish: ctx.dish,
      eventTag: ctx.eventTag,
      branchId: data.branchId,
      recipes: data.recipes,
    });
  }
  function replaceOrderScope(o, ctx = {}) {
    const fresh = compliantOrder({
      guestId: o.guestId,
      dish: o.dish,
      eventTag: o.eventTag,
    });
    fresh.id = o.id;
    fresh.guestId = o.guestId;
    fresh.guestName = o.guestName;
    fresh.dish = o.dish;
    fresh.progress = {};
    Object.assign(o, fresh);
    data.dayOrders = data.dayOrders || {};
    data.dayOrders[o.id] = Object.assign({}, o);
    const g = (data.guests || []).find(x => x.id === o.id);
    if (g) { g.expression = o.expression; g.dish = o.dish; }
  }
  function setParent(settings) {
    data.parent = sanitizeParent(settings);
    let changed = 0;
    // 范围优先：正在做的题 + 所有待接单客人，一律按完整约束重检
    if (data.activeOrder && !questionWithinParent(data.activeOrder.question, data.parent)) {
      replaceOrderScope(data.activeOrder);
      changed += 1;
      if (screen === 'workbench') {
        workbench.mount(data.activeOrder, {});
        audio.speak(data.activeOrder.voice);
      }
    }
    (data.guests || []).forEach(g => {
      if (g.state === 'done') return;
      const o = data.dayOrders && data.dayOrders[g.id];
      if (!o || !questionWithinParent(o.question, data.parent)) {
        const target = o || { id:g.id, guestId:g.guestId, guestName:g.guestName, dish:g.dish, eventTag:g.eventTag };
        replaceOrderScope(target, { guestId:g.guestId, dish:g.dish, eventTag:g.eventTag });
        if (!o) data.dayOrders[g.id] = Object.assign({}, target);
        changed += 1;
      }
    });
    save();
    if (changed) restaurant.render(publicState());
    audio.play('correct');
    ui.toast('家长设置已保存', 'good');
    return true;
  }

  /* ---------------- 测试与调试接口 ---------------- */
  function getState() {
    return {
      screen, modalOpen, day:data.day, coins:data.coins, orderIndex:data.orderIndex,
      dayEarned:data.dayEarned, branchId:data.branchId, branches:data.branches,
      guests:data.guests, dayOrders:data.dayOrders, activeOrder:data.activeOrder,
      decor:data.decor, decorStore:data.decorStore,
      staff:data.staff, equipment:data.equipment, recipes:data.recipes, parent:data.parent,
      tracker:tracker.snapshot(), sound:data.sound, eventStage:data.eventStage, theme:data.theme,
      branchProgress:data.branchProgress, tipPerOrder:tipPerOrder(),
      progress:workbench.getProgress(),
    };
  }
  function resetSave() { clearSave(); data = defaultSave(); tracker = createTracker(); closeModal(); showHome(); }

  window.__MCGAME__ = {
    getState,
    gotoDay: (n) => { data.day = Math.max(1, Math.round(Number(n)||1)); data.orderIndex = 0; data.dayEarned = 0; data.guests = []; data.activeOrder = null; data.eventStage = null; save(); enterRestaurant(true); },
    startOrder: (guestId, orderId) => startOrder(guestId, orderId),
    submitAnswer: (answer) => submitAnswer(answer),
    setParent, buy, placeDecor, storeDecor, upgrade: (id) => buy('equipment', id),
    hire: (id) => buy('staff', id), assign: assignStaff, openBranch: selectBranch,
    resetSave,
    orders: { buildOrder, buildDayOrders, eventForDay, EVENTS },
    math: { validate, makeQuestion, pickCategory: (p) => CATEGORIES.filter(c => sanitizeParent(p).enabled[c])[0], createTracker, sampleQuestions: null },
    currentQuestion: () => data.activeOrder ? data.activeOrder.question : null,
    currentAnswer: () => workbench.currentAnswer(),
    debugOrder: (category, level = 1) => {
      const q = makeQuestion(category, data.parent, level);
      const o = buildOrder(q, { guestId:'munch', branchId:data.branchId, recipes:data.recipes });
      o.progress = {};
      data.activeOrder = o;
      if (!data.dayOrders) data.dayOrders = {};
      data.dayOrders[o.id] = o;
      save();
      screen = 'workbench';
      ui.showWorkbench();
      workbench.mount(o, {});
      return q;
    },
  };

  showHome();
  return {
    getState,
    dispose() {
      destroyed = true;
      stopTimer();
      audio.cancelSpeech();
      restaurant.destroy();
      workbench.destroy();
    },
  };
}
