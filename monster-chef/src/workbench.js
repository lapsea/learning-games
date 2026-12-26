/* ==========================================================================
   怪兽餐厅 v2 — 正面操作近景与八类数学动手交互
   点击 / 拖拽 / 切分 / 摆放 / 钱币 / 拨钟 / 比较符号 / 拼图规律 / 大数字键盘
   ========================================================================== */
import { monsterSvg, foodSvg, coinSvg, goldCoinSvg, plateSvg, backdropSvg, clockFaceSvg, cakeSvg, iconSvg } from './art.js';
import { L_CELLS, missingCorner } from './math.js';

const SUBMIT_LABEL = {
  ingredients:'上菜', plates:'上菜', bake:'上菜', cake:'切好啦',
  register:'收钱', oven:'定时', share:'分好啦', puzzle:'完成',
};

function svgInline(svg) {
  return String(svg || '').replace(/^<svg([^>]*)>/, (_, attrs) => {
    const clean = attrs.replace(/\s+width="[^"]*"/g, '').replace(/\s+style="[^"]*"/g, '');
    return `<svg${clean} width="100%" height="100%">`;
  });
}
function fmtClock(h, m) { return `${((h%24)+24)%24}:${String(((m%60)+60)%60).padStart(2,'0')}`; }

export function createWorkbench(container, callbacks = {}) {
  let order = null;
  let p = null;
  let hintTimer = null;
  let dragCleanup = null;
  const listeners = [];

  const root = document.createElement('div');
  root.className = 'mc-scene mc-wb mc-hidden';
  root.innerHTML = `
    <div class="mc-wb-top">
      <button class="mc-wb-back" data-testid="wb-back" aria-label="返回餐厅">${iconSvg('back')}</button>
      <div class="mc-wb-expr" data-testid="wb-expr"></div>
      <button class="mc-wb-speak" data-testid="wb-speak" aria-label="重听语音">${iconSvg('sound')}</button>
    </div>
    <div class="mc-wb-stage">
      <div class="mc-wb-backdrop"></div>
      <div class="mc-wb-guest"></div>
      <div class="mc-wb-order-bubble"></div>
      <div class="mc-wb-main">
        <div class="mc-wb-play" data-testid="wb-play"></div>
        <div class="mc-wb-keypad mc-keypad mc-hidden"></div>
      </div>
      <div class="mc-wb-hint mc-hidden" data-testid="wb-hint"></div>
    </div>
    <div class="mc-wb-bottom">
      <button class="mc-btn mc-btn--icon" data-testid="wb-undo" aria-label="撤销">${iconSvg('undo')}</button>
      <button class="mc-btn mc-btn--icon mc-btn--sun" data-testid="wb-hint-btn" aria-label="提示">${iconSvg('hint')}</button>
      <button class="mc-btn mc-btn--primary" data-testid="wb-submit">上菜</button>
    </div>
  `;
  container.appendChild(root);

  const stage = root.querySelector('.mc-wb-stage');
  const exprEl = root.querySelector('.mc-wb-expr');
  const backdropEl = root.querySelector('.mc-wb-backdrop');
  const guestEl = root.querySelector('.mc-wb-guest');
  const bubbleEl = root.querySelector('.mc-wb-order-bubble');
  const playEl = root.querySelector('.mc-wb-play');
  const keypadEl = root.querySelector('.mc-wb-keypad');
  const hintEl = root.querySelector('.mc-wb-hint');
  const submitBtn = root.querySelector('[data-testid="wb-submit"]');

  function on(el, ev, fn, opts) { el.addEventListener(ev, fn, opts); listeners.push([el, ev, fn, opts]); }
  function emitProgress() { if (callbacks.onProgress) callbacks.onProgress(p); }

  on(root.querySelector('[data-testid="wb-back"]'), 'click', () => callbacks.onExit && callbacks.onExit());
  on(root.querySelector('[data-testid="wb-speak"]'), 'click', () => callbacks.onReplayVoice && callbacks.onReplayVoice());
  on(root.querySelector('[data-testid="wb-undo"]'), 'click', () => {
    if (p.history && p.history.length) {
      const prev = p.history.pop();
      Object.assign(p, prev);
      renderPlay(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('undo');
    } else if (callbacks.onUndo) callbacks.onUndo();
  });
  on(root.querySelector('[data-testid="wb-hint-btn"]'), 'click', () => {
    p.hints = (p.hints || 0) + 1;
    gentleHint(hintFor());
    emitProgress();
    callbacks.onHint && callbacks.onHint(p.hints);
  });
  on(submitBtn, 'click', () => {
    if (callbacks.onSubmit) callbacks.onSubmit(currentAnswer());
  });

  function hintFor() {
    const q = order && order.question; if (!q) return '';
    switch (q.answerType) {
      case 'number': return '先数一数眼前的实物，再把数填进问号里。';
      case 'slice': return '先选一种等分，切成一样大的块，再取走客人要的份数。';
      case 'coins': return '把托盘里的钱币加起来，和要找的零钱比一比。';
      case 'clock': return `分针每走一格是 ${q.data.step} 分钟，时针会跟着动哦。`;
      case 'compare': return '数一数左右两边各有多少个，再选中间的符号。';
      case 'share': return '一个一个轮流放，最后每盘一样多、刚好分完。';
      case 'puzzle': return q.data.kind === 'pattern' ? '看看前面重复的一小组，接着往下排。' : '转一转长块，再把小方块放进空角落。';
      default: return '慢慢来，可以点撤销重新摆。';
    }
  }

  function gentleHint(text) {
    hintEl.textContent = text || hintFor();
    hintEl.classList.remove('mc-hidden');
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.add('mc-hidden'), 4200);
  }

  function shakeGuest() {
    guestEl.classList.remove('is-shake');
    void guestEl.offsetWidth;
    guestEl.classList.add('is-shake');
    setTimeout(() => guestEl.classList.remove('is-shake'), 500);
  }

  function playSuccess() {
    guestEl.innerHTML = monsterSvg(order ? order.guestId : 'munch', 'cheer');
    playEl.classList.add('mc-success-glow');
    setTimeout(() => playEl.classList.remove('mc-success-glow'), 700);
  }

  function saveStep() {
    p.history = (p.history || []).slice(-12);
    p.history.push({
      answerInput:p.answerInput, placed:p.placed, selection:p.selection,
      ui:JSON.parse(JSON.stringify(p.ui || {})),
    });
  }

  function currentAnswer() {
    const q = order.question, ui = p.ui || {};
    switch (q.answerType) {
      case 'number': return p.answerInput === '' ? null : Number(p.answerInput);
      case 'slice': return { parts:ui.parts || null, selected:ui.selected || [] };
      case 'coins': return (ui.coins || []).slice();
      case 'clock': return { hour:ui.hour, minute:ui.minute };
      case 'compare': return ui.symbol || null;
      case 'share': return q.data.kind === 'share' ? { counts:(ui.plates || []).map(a => a.length) } : (ui.symbol || null);
      case 'puzzle': return q.data.kind === 'pattern' ? ui.selected : { lRot:ui.lRot || 0, dotPos:ui.dotPos };
      default: return null;
    }
  }

  function renderExpr() {
    const q = order.question;
    let txt = q.expression;
    if (q.answerType === 'number') {
      const html = txt.split('?');
      txt = html[0] + `<span class="mc-wb-expr__ans ${p.answerInput !== '' ? 'is-filled' : ''}">${p.answerInput === '' ? '?' : p.answerInput}</span>` + (html[1] || '');
    }
    exprEl.textContent = '';
    exprEl.innerHTML = txt;
  }

  /* ---------------- 通用点选 / 拖拽双通道 ---------------- */
  function wireFoodTransfer(source, getTargets, onDrop) {
    let selected = false;
    let ghost = null, startX = 0, startY = 0, dragging = false;
    function mark(v) {
      selected = v;
      source.classList.toggle('is-selected', v);
      if (callbacks.onAction) callbacks.onAction(v ? 'selectFood' : 'deselectFood');
    }
    function hitTarget(x, y) {
      const el = document.elementFromPoint(x, y);
      return el ? el.closest('[data-drop-target]') : null;
    }
    function clean() {
      if (ghost) ghost.remove();
      ghost = null; dragging = false;
      if (dragCleanup === clean) dragCleanup = null;
    }
    function down(e) {
      if (e.button != null && e.button !== 0) return;
      startX = e.clientX; startY = e.clientY; dragging = false;
      const move = (ev) => {
        if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 8) {
          dragging = true;
          mark(false);
          ghost = document.createElement('div');
          ghost.style.cssText = 'position:fixed;z-index:80;width:64px;height:64px;pointer-events:none;filter:drop-shadow(0 6px 8px rgba(74,53,40,.25))';
          ghost.innerHTML = source.querySelector('svg') ? svgInline(source.querySelector('svg')) : '';
          document.body.appendChild(ghost);
          dragCleanup = clean;
        }
        if (dragging && ghost) {
          ghost.style.left = `${ev.clientX - 32}px`;
          ghost.style.top = `${ev.clientY - 32}px`;
          const h = hitTarget(ev.clientX, ev.clientY);
          getTargets().forEach(t => t.classList.toggle('is-target', t === h));
        }
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (dragging) {
          const h = hitTarget(ev.clientX, ev.clientY);
          getTargets().forEach(t => t.classList.remove('is-target'));
          clean();
          if (h) onDrop(Number(h.dataset.dropTarget));
        } else if (selected) {
          mark(false);
        } else {
          mark(true);
        }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    }
    on(source, 'pointerdown', down);
    return {
      isSelected: () => selected,
      consume: () => { const v = selected; mark(false); return v; },
      clear: () => mark(false),
    };
  }

  function wireTarget(el, idx, onTap) {
    el.dataset.dropTarget = String(idx);
    on(el, 'click', () => onTap(idx));
  }

  /* ---------------- 大数字键盘 ---------------- */
  function renderKeypad() {
    keypadEl.classList.remove('mc-hidden');
    stage.classList.add('has-keypad');
    const keys = ['1','2','3','4','5','6','7','8','9','⌫','0','✓'];
    keypadEl.innerHTML = keys.map(k => {
      const cls = k === '⌫' ? 'mc-key--del' : k === '✓' ? 'mc-key--ok' : '';
      return `<button class="mc-key ${cls}" data-key="${k}" data-testid="key-${k}">${k}</button>`;
    }).join('');
    keypadEl.querySelectorAll('[data-key]').forEach(btn => {
      on(btn, 'click', () => {
        const k = btn.dataset.key;
        if (k === '✓') {
          if (callbacks.onSubmit) callbacks.onSubmit(currentAnswer());
          return;
        }
        if (k !== '⌫' && String(p.answerInput || '').length >= 3) return;
        saveStep();
        if (k === '⌫') {
          p.answerInput = String(p.answerInput || '').slice(0, -1);
        } else {
          p.answerInput = String(p.answerInput || '') + k;
        }
        renderExpr(); emitProgress();
        callbacks.onAction && callbacks.onAction('key');
      });
    });
  }

  /* ---------------- 各工作台渲染 ---------------- */
  function foodSpan(id, cls = 'mc-loose') { return `<span class="${cls}">${svgInline(foodSvg(id))}</span>`; }
  /** 大数量用「十颗盒 + 散装」表示，小数量保持大颗实物，避免缩成小点 */
  function countVisual(n, food) {
    const tens = Math.floor(n / 10), ones = n % 10;
    let out = '<div class="mc-count-vis">';
    for (let i = 0; i < Math.min(5, tens); i++) out += '<span class="mc-tenbox">10</span>';
    for (let i = 0; i < ones; i++) out += foodSpan(food, 'mc-loose mc-loose--big');
    out += '</div>';
    return out;
  }
  function coinBtnHtml(denom, unitName, cls, testid) {
    return `<button class="${cls}" data-denom="${denom}" ${testid ? `data-testid="${testid}"` : ''}>${svgInline(coinSvg(denom, { unit:unitName }))}</button>`;
  }

  /** 把 n 拆成「十颗盒 + 单颗莓果」的独立单元，便于真实拿走与退位拆盒 */
  function berryUnits(n) {
    const out = [];
    for (let i = 0; i < Math.floor(n / 10); i++) out.push({ v: 10 });
    for (let i = 0; i < n % 10; i++) out.push({ v: 1 });
    return out;
  }
  function takeAwayUnits(a, b) {
    const units = berryUnits(a);
    const active = new Set(units.map((_, i) => i));
    let rem = b;
    // 先整盒拿走
    for (let i = 0; i < units.length && rem >= 10; i++) {
      if (units[i].v === 10 && active.has(i)) { active.delete(i); rem -= 10; }
    }
    // 再拿走单颗
    for (let i = 0; i < units.length && rem > 0; i++) {
      if (units[i].v === 1 && active.has(i)) { active.delete(i); rem--; }
    }
    // 单颗不够时拆开一盒十颗（直观呈现退位），拆开的盒子不再单独占位
    if (rem > 0) {
      const idx = units.findIndex((u, i) => u.v === 10 && active.has(i));
      if (idx >= 0) {
        active.delete(idx);
        units[idx].dissolved = true;
        const start = units.length;
        for (let k = 0; k < 10; k++) {
          active.add(units.length);
          units.push({ v: 1 });
        }
        for (let k = start; k < start + rem; k++) active.delete(k);
        rem = 0;
      }
    }
    return { units, active };
  }
  function unitHtml(u, taken) {
    const inner = u.v === 10 ? '<span class="mc-tenbox">10</span>' : svgInline(foodSvg('berry'));
    const cls = u.v === 10 ? 'mc-unit mc-unit--ten' : 'mc-unit mc-unit--one mc-loose mc-loose--big';
    return `<span class="${cls} ${taken ? 'is-taken' : ''}" data-v="${u.v}">${inner}</span>`;
  }

  function renderIngredients() {
    const d = order.question.data, ui = p.ui;
    const isSub = d.op === '-' || d.op === '−';
    const merged = ui.merged;
    const left = isSub && merged
      ? takeAwayUnits(d.a, d.b)
      : { units: berryUnits(d.a), active: new Set(berryUnits(d.a).map((_, i) => i)) };
    const leftVis = `<div class="mc-basket__vis">${left.units.map((u, i) => u.dissolved ? '' : unitHtml(u, !left.active.has(i))).join('')}</div>`;
    const rightUnits = berryUnits(d.b);
    const rightVis = `<div class="mc-basket__vis">${rightUnits.map(u => unitHtml(u, false)).join('')}</div>`;
    const actionLabel = isSub ? (merged ? '已拿走' : '拿走这些') : '合起来';
    const tip = merged
      ? (isSub ? '数一数没被划掉的莓果还剩几块' : '两堆莓果合好啦，数一数一共几块')
      : (isSub ? '从左边篮子里拿走右边这么多' : '把两堆莓果合到一块儿');
    playEl.innerHTML = `
      <div class="mc-ingredient-trays ${isSub ? 'is-sub' : ''}">
        <div class="mc-basket ${merged && !isSub ? 'is-merged' : ''}" data-testid="basket-a">
          <div class="mc-basket__num">${d.a}</div>${leftVis}
        </div>
        <span class="mc-basket__op">${isSub ? '−' : '+'}</span>
        <div class="mc-basket ${merged && !isSub ? 'is-merged' : ''} ${isSub && merged ? 'is-taken' : ''}" data-testid="basket-b">
          <div class="mc-basket__num">${d.b}</div>${rightVis}
        </div>
        ${!merged
          ? `<button class="mc-btn mc-btn--coral" data-testid="merge-btn">${actionLabel}</button>`
          : `<div class="mc-hint-line">${tip}</div>`}
      </div>`;
    const btn = playEl.querySelector('[data-testid="merge-btn"]');
    if (btn) on(btn, 'click', () => {
      saveStep(); ui.merged = true;
      renderIngredients(); emitProgress();
      callbacks.onAction && callbacks.onAction('merge');
    });
    renderKeypad();
  }

  function renderPlates() {
    const d = order.question.data, ui = p.ui;
    const n = Number(d.groups);
    if (!Array.isArray(ui.plates)) ui.plates = Array.from({length:n}, () => []);
    const isDiv = d.op === '÷';
    const used = ui.plates.reduce((s,a)=>s+a.length,0);
    const remaining = Math.max(0, d.total - used);
    const sourceId = d.food || 'pancake_piece';
    let source = null;

    const platesHtml = ui.plates.map((arr, i) => `
      <div class="mc-plate" data-plate="${i}" data-drop-target="${i}" data-testid="plate-${i}">
        <div class="mc-plate__dish">${svgInline(plateSvg({}))}</div>
        <div class="mc-plate__foods">${arr.map(f => `<span class="mc-plate__food">${svgInline(foodSvg(f))}</span>`).join('')}</div>
        <span class="mc-plate__count">${arr.length}</span>
      </div>`).join('');
    const copyBtn = !isDiv && ui.plates[0] && ui.plates[0].length > 0
      ? `<button class="mc-btn mc-btn--sun" data-testid="copy-plate">复制这一盘</button>` : '';
    playEl.innerHTML = `
      <div class="mc-plates-row">${platesHtml}</div>
      <div class="mc-food-tray">
        ${isDiv ? `<span class="mc-tray-label">还剩 ${remaining} 块</span>` : `<span class="mc-tray-label">松饼篮</span>`}
        <button class="mc-food-source" data-testid="food-source" aria-label="选择食物">${svgInline(foodSvg(sourceId))}</button>
        ${copyBtn}
      </div>`;
    const srcEl = playEl.querySelector('[data-testid="food-source"]');
    const targetEls = Array.from(playEl.querySelectorAll('[data-drop-target]'));
    function drop(idx) {
      const arr = ui.plates[idx];
      if (!arr) return;
      if (isDiv) {
        if (remaining <= 0) return;
        saveStep(); arr.push(sourceId);
      } else {
        if (arr.length >= 9) return;
        saveStep(); arr.push(sourceId);
      }
      renderPlates(); emitProgress();
      callbacks.onAction && callbacks.onAction('place');
    }
    source = wireFoodTransfer(srcEl, () => Array.from(playEl.querySelectorAll('[data-drop-target]')), drop);
    targetEls.forEach(el => wireTarget(el, Number(el.dataset.dropTarget), (idx) => {
      if (source && source.consume()) drop(idx);
    }));
    const copy = playEl.querySelector('[data-testid="copy-plate"]');
    if (copy) on(copy, 'click', () => {
      saveStep();
      const first = ui.plates[0].slice();
      ui.plates = ui.plates.map(() => first.slice());
      renderPlates(); emitProgress();
      callbacks.onAction && callbacks.onAction('copy');
    });
    renderKeypad();
  }

  function renderBake() {
    const d = order.question.data, ui = p.ui;
    if (typeof ui.added !== 'number') ui.added = 0;
    const groups = [];
    if (d.kind === 'expr' && !d.chain) {
      for (let i=0;i<d.a;i++) groups.push(`<div class="mc-bake-group"><div class="mc-bake-group__foods">${countVisual(d.b, d.food)}</div><div class="mc-bake-group__tag">1 组 ${d.b} 块</div></div>`);
      groups.push(`<span class="mc-bake-sign">+</span>`);
      groups.push(`<div class="mc-bake-group"><div class="mc-bake-group__foods">${countVisual(d.c, d.food)}</div><div class="mc-bake-group__tag">散装 ${d.c} 块</div></div>`);
    } else if (d.kind === 'expr' && d.chain) {
      groups.push(`<div class="mc-bake-group"><div class="mc-bake-group__foods">${countVisual(d.a, d.food)}</div><div class="mc-bake-group__tag">${d.a} 块</div></div>`);
      groups.push(`<span class="mc-bake-sign">+</span>`);
      groups.push(`<div class="mc-bake-group"><div class="mc-bake-group__foods">${countVisual(d.b, d.food)}</div><div class="mc-bake-group__tag">${d.b} 块</div></div>`);
      groups.push(`<span class="mc-bake-sign">−</span>`);
      groups.push(`<div class="mc-bake-group"><div class="mc-bake-group__foods">${countVisual(d.c, d.food)}</div><div class="mc-bake-group__tag">${d.c} 块</div></div>`);
    } else {
      const given = d.blankPos === 'a' ? d.b : d.a;
      groups.push(`<div class="mc-bake-group"><div class="mc-bake-group__foods">${countVisual(given, d.food)}</div><div class="mc-bake-group__tag">已有 ${given} 块</div></div>`);
      groups.push(`<span class="mc-bake-sign">+</span>`);
      groups.push(`<div class="mc-bake-group" data-testid="bake-fill"><div class="mc-bake-group__foods">${countVisual(ui.added, d.food)}</div><div class="mc-bake-group__tag">补上 ${ui.added} 块</div></div>`);
      groups.push(`<span class="mc-bake-sign">=</span>`);
      groups.push(`<div class="mc-bake-group"><div class="mc-bake-group__foods">${countVisual(d.c, d.food)}</div><div class="mc-bake-group__tag">目标 ${d.c} 块</div></div>`);
    }
    playEl.innerHTML = `<div class="mc-bake-groups">${groups.join('')}</div>
      ${d.kind === 'blank' ? `<button class="mc-btn mc-btn--coral" data-testid="bake-add">添一块</button>` : `<div class="mc-hint-line">先算一算，把数填进问号</div>`}`;
    const add = playEl.querySelector('[data-testid="bake-add"]');
    if (add) on(add, 'click', () => {
      const given = d.blankPos === 'a' ? d.b : d.a;
      if (ui.added >= d.c - given) return;
      saveStep(); ui.added += 1;
      renderBake(); emitProgress();
      callbacks.onAction && callbacks.onAction('add');
    });
    renderKeypad();
  }

  function renderCake() {
    const d = order.question.data, ui = p.ui;
    if (!Array.isArray(ui.selected)) ui.selected = [];
    const choices = [2,3,4,6].filter(x => d.denominator === x || x <= 4);
    playEl.innerHTML = `
      <div class="mc-cut-controls">${choices.map(x => `<button class="mc-cut-btn ${ui.parts===x?'is-active':''}" data-parts="${x}" data-testid="cut-${x}">${x} 等分</button>`).join('')}</div>
      <div class="mc-cake-wrap" data-testid="cake-wrap">${cakeSvg({ denominator:ui.parts || 0, selected:ui.selected })}</div>
      <div class="mc-hint-line">${ui.parts ? `已切 ${ui.parts} 份 · 已取 ${ui.selected.length} 份` : '先把整块蛋糕切成一样大的份数'}</div>`;
    playEl.querySelectorAll('[data-parts]').forEach(btn => on(btn, 'click', () => {
      saveStep(); ui.parts = Number(btn.dataset.parts); ui.selected = [];
      renderCake(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('cut');
    }));
    playEl.querySelectorAll('[data-slice]').forEach(sl => on(sl, 'click', () => {
      if (!ui.parts) { gentleHint('先点上面的等分按钮，把蛋糕切好哦。'); return; }
      const i = Number(sl.dataset.slice);
      if (ui.parts !== d.denominator) {
        gentleHint('这些块不一样大吗？换一种等分试试。');
        return;
      }
      saveStep();
      const at = ui.selected.indexOf(i);
      if (at >= 0) ui.selected.splice(at, 1);
      else if (ui.selected.length < d.denominator) ui.selected.push(i);
      renderCake(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('slice');
    }));
    keypadEl.classList.add('mc-hidden');
    stage.classList.remove('has-keypad');
  }

  function renderRegister() {
    const d = order.question.data, ui = p.ui;
    if (!Array.isArray(ui.coins)) ui.coins = [];
    const unit = d.unitName || '元';
    playEl.innerHTML = `
      <div class="mc-register-row">
        <div class="mc-bill"><div class="mc-bill__label">客人付了</div><div class="mc-bill__num">${d.paidUnits}${unit}</div></div>
        <div class="mc-bill"><div class="mc-bill__label">餐费</div><div class="mc-bill__num">${d.costUnits}${unit}</div></div>
      </div>
      <div class="mc-register-row">
        <div class="mc-coin-tray" data-testid="coin-tray">${(d.coinOptions||[1,2,5,10]).map(c => coinBtnHtml(c, unit, 'mc-coin-btn', `coin-${c}`)).join('')}</div>
        <div class="mc-change-area" data-testid="change-area">${ui.coins.length ? ui.coins.map((c,i) => `<button class="mc-change-coin" data-return="${i}" title="点一下放回">${svgInline(coinSvg(c, { unit }))}</button>`).join('') : `<span class="mc-tray-label">${iconSvg('coin')} 找零放这里</span>`}</div>
      </div>`;
    playEl.querySelectorAll('[data-denom]').forEach(btn => on(btn, 'click', () => {
      saveStep(); ui.coins.push(Number(btn.dataset.denom));
      renderRegister(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('coin');
    }));
    playEl.querySelectorAll('[data-return]').forEach(btn => on(btn, 'click', () => {
      saveStep(); ui.coins.splice(Number(btn.dataset.return), 1);
      renderRegister(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('coinBack');
    }));
    keypadEl.classList.add('mc-hidden');
    stage.classList.remove('has-keypad');
  }

  function renderOven() {
    const d = order.question.data, ui = p.ui;
    if (ui.hour == null) { ui.hour = d.startHour; ui.minute = d.startMin; }
    playEl.innerHTML = `
      <div class="mc-clock-layout">
        <div class="mc-clock-face" data-testid="clock-face">${clockFaceSvg({ hour:ui.hour, minute:ui.minute })}</div>
        <div class="mc-clock-controls">
          <div class="mc-clock-readout" data-testid="clock-readout">${fmtClock(ui.hour, ui.minute)}</div>
          <div class="mc-clock-btns">
            <button class="mc-clock-btn" data-dm="-${d.step}" data-testid="clock-minus">−${d.step}分</button>
            <button class="mc-clock-btn" data-dm="${d.step}" data-testid="clock-plus">+${d.step}分</button>
            <button class="mc-clock-btn" data-dh="-1">−1时</button>
            <button class="mc-clock-btn" data-dh="1">+1时</button>
          </div>
          <div class="mc-hint-line">点钟面拨分针，时针会跟着走</div>
        </div>
      </div>`;
    function adjustMin(delta) {
      saveStep();
      const total = ((ui.hour * 60 + ui.minute + delta) % 1440 + 1440) % 1440;
      ui.hour = Math.floor(total / 60); ui.minute = total % 60;
      renderOven(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('tick');
    }
    function adjustHour(delta) {
      saveStep();
      ui.hour = ((ui.hour + delta) % 24 + 24) % 24;
      renderOven(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('tick');
    }
    playEl.querySelectorAll('[data-dm]').forEach(b => on(b, 'click', () => adjustMin(Number(b.dataset.dm))));
    playEl.querySelectorAll('[data-dh]').forEach(b => on(b, 'click', () => adjustHour(Number(b.dataset.dh))));
    const face = playEl.querySelector('[data-testid="clock-face"]');
    let lastAngle = null;
    function angleTo(e) {
      const r = face.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
      let deg = Math.atan2(y, x) * 180 / Math.PI + 90;
      if (deg < 0) deg += 360;
      return deg;
    }
    function setFromAngle(deg) {
      const step = d.step || 5;
      const m = Math.round(deg / 6 / step) * step % 60;
      if (m === ui.minute) return;
      saveStep();
      // 分钟跨过 12 点时联动时针
      if (lastAngle != null) {
        const prev = lastAngle;
        if (prev > 300 && deg < 60) ui.hour = (ui.hour + 1) % 24;
        else if (prev < 60 && deg > 300) ui.hour = (ui.hour + 23) % 24;
      }
      lastAngle = deg;
      ui.minute = m;
      renderOven(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('tick');
    }
    on(face, 'pointerdown', (e) => {
      lastAngle = angleTo(e);
      setFromAngle(lastAngle);
      const move = (ev) => { const a = angleTo(ev); setFromAngle(a); };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
    keypadEl.classList.add('mc-hidden');
    stage.classList.remove('has-keypad');
  }

  function renderShare() {
    const d = order.question.data, ui = p.ui;
    if (d.kind === 'compare') {
      const foods = (n) => `<div class="mc-compare-col__foods">${countVisual(n, 'cookie')}</div>`;
      playEl.innerHTML = `
        <div class="mc-compare-cols">
          <div class="mc-compare-col">${foods(d.left)}</div>
          <div class="mc-symbol-group">
            ${['>','=','<'].map(s => `<button class="mc-symbol-btn ${ui.symbol===s?'is-selected':''}" data-sym="${s}" data-testid="sym-${s==='>'?'gt':s==='<'?'lt':'eq'}">${s}</button>`).join('')}
          </div>
          <div class="mc-compare-col">${foods(d.right)}</div>
        </div>`;
      playEl.querySelectorAll('[data-sym]').forEach(b => on(b, 'click', () => {
        saveStep(); ui.symbol = b.dataset.sym;
        renderShare(); renderExpr(); emitProgress();
        callbacks.onAction && callbacks.onAction('symbol');
      }));
      keypadEl.classList.add('mc-hidden');
      stage.classList.remove('has-keypad');
      return;
    }
    // 等量分配
    if (!Array.isArray(ui.plates)) ui.plates = Array.from({length:d.groups}, () => []);
    const used = ui.plates.reduce((s,a)=>s+a.length,0);
    const remaining = Math.max(0, d.total - used);
    const platesHtml = ui.plates.map((arr,i) => `
      <div class="mc-plate" data-drop-target="${i}" data-testid="share-plate-${i}">
        <div class="mc-plate__dish">${svgInline(plateSvg({}))}</div>
        <div class="mc-plate__foods">${arr.map(() => foodSpan('cookie')).join('')}</div>
        <span class="mc-plate__count">${arr.length}</span>
      </div>`).join('');
    playEl.innerHTML = `
      <div class="mc-plates-row">${platesHtml}</div>
      <div class="mc-food-tray">
        <span class="mc-tray-label">还剩 ${remaining} 块</span>
        <button class="mc-food-source" data-testid="share-source" aria-label="选择曲奇">${svgInline(foodSvg('cookie'))}</button>
        ${remaining >= d.groups ? `<button class="mc-btn mc-btn--sun" data-testid="share-round">每盘加 1 块</button>` : ''}
      </div>`;
    const srcEl = playEl.querySelector('[data-testid="share-source"]');
    let source = null;
    function drop(idx) {
      if (remaining <= 0 || !ui.plates[idx]) return;
      saveStep(); ui.plates[idx].push('cookie');
      renderShare(); emitProgress();
      callbacks.onAction && callbacks.onAction('place');
    }
    source = wireFoodTransfer(srcEl, () => Array.from(playEl.querySelectorAll('[data-drop-target]')), drop);
    Array.from(playEl.querySelectorAll('[data-drop-target]')).forEach(el => wireTarget(el, Number(el.dataset.dropTarget), (idx) => {
      if (source && source.consume()) drop(idx);
    }));
    const round = playEl.querySelector('[data-testid="share-round"]');
    if (round) on(round, 'click', () => {
      if (remaining < d.groups) return;
      saveStep();
      ui.plates.forEach(a => a.push('cookie'));
      renderShare(); emitProgress();
      callbacks.onAction && callbacks.onAction('copy');
    });
    keypadEl.classList.add('mc-hidden');
    stage.classList.remove('has-keypad');
  }

  function renderPuzzle() {
    const d = order.question.data, ui = p.ui;
    if (d.kind === 'pattern') {
      const cells = d.sequence.map(f => `<div class="mc-pattern-cell">${svgInline(foodSvg(f))}</div>`);
      cells.push(`<div class="mc-pattern-cell is-question" data-testid="pattern-question">?</div>`);
      playEl.innerHTML = `
        <div class="mc-pattern-row">${cells.join('')}</div>
        <div class="mc-pattern-options">${d.options.map(f => `<button class="mc-pattern-opt ${ui.selected===f?'is-selected':''}" data-opt="${f}" data-testid="opt-${f}">${svgInline(foodSvg(f))}</button>`).join('')}</div>`;
      playEl.querySelectorAll('[data-opt]').forEach(b => on(b, 'click', () => {
        saveStep(); ui.selected = b.dataset.opt;
        renderPuzzle(); emitProgress();
        callbacks.onAction && callbacks.onAction('select');
      }));
      keypadEl.classList.add('mc-hidden');
      stage.classList.remove('has-keypad');
      return;
    }
    // 2×2 拼图：L 三格块旋转 + 单格块补角
    if (ui.lRot == null) ui.lRot = 0;
    if (ui.active == null) ui.active = 'L';
    const lSet = new Set(L_CELLS[((ui.lRot % 4) + 4) % 4].map(([r,c]) => r * 2 + c));
    const cells = Array.from({length:4}, (_,i) => {
      const cls = ui.dotPos === i ? 'is-filled-dot' : lSet.has(i) ? 'is-filled-L' : '';
      return `<button class="mc-puzzle-cell ${cls}" data-cell="${i}" data-testid="puzzle-cell-${i}">${ui.dotPos === i ? '★' : lSet.has(i) ? '◆' : ''}</button>`;
    }).join('');
    playEl.innerHTML = `
      <div class="mc-puzzle-layout">
        <div class="mc-puzzle-grid" data-testid="puzzle-grid">${cells}</div>
        <div class="mc-puzzle-tools">
          <button class="mc-puzzle-piece ${ui.active==='L'?'is-active':''}" data-active="L" data-testid="piece-L">长块 ◆◆◆<br>点格子摆放</button>
          <button class="mc-puzzle-piece ${ui.active==='dot'?'is-active':''}" data-active="dot" data-testid="piece-dot">小方块 ★<br>点格子摆放</button>
          <button class="mc-btn mc-btn--sun" data-testid="rotate-L">旋转长块 90°</button>
        </div>
      </div>`;
    playEl.querySelectorAll('[data-active]').forEach(b => on(b, 'click', () => {
      ui.active = b.dataset.active;
      renderPuzzle(); emitProgress();
    }));
    on(playEl.querySelector('[data-testid="rotate-L"]'), 'click', () => {
      saveStep(); ui.lRot = ((ui.lRot || 0) + 1) % 4; ui.active = 'L';
      renderPuzzle(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('rotate');
    });
    playEl.querySelectorAll('[data-cell]').forEach(b => on(b, 'click', () => {
      const i = Number(b.dataset.cell);
      if (ui.active === 'dot') {
        saveStep(); ui.dotPos = i;
      } else {
        saveStep(); ui.lRot = [2,3,1,0][i]; // 点哪个角，L 块就让出该角
      }
      renderPuzzle(); renderExpr(); emitProgress();
      callbacks.onAction && callbacks.onAction('place');
    }));
    keypadEl.classList.add('mc-hidden');
    stage.classList.remove('has-keypad');
  }

  const RENDERERS = {
    ingredients:renderIngredients, plates:renderPlates, bake:renderBake, cake:renderCake,
    register:renderRegister, oven:renderOven, share:renderShare, puzzle:renderPuzzle,
  };

  function renderPlay() {
    if (!order || !p) return;
    if (dragCleanup) dragCleanup();
    playEl.innerHTML = '';
    keypadEl.innerHTML = '';
    (RENDERERS[order.workspace] || renderIngredients)();
    submitBtn.textContent = SUBMIT_LABEL[order.workspace] || '上菜';
  }

  /** 气泡图示与动作词严格对应当前工作台的实际操作物，静音时也能看懂 */
  function bubbleFor(order) {
    const q = order.question, d = q.data || {};
    switch (order.workspace) {
      case 'ingredients': return { art: foodSvg('berry'), action: (d.op === '-' || d.op === '−') ? '从左边篮子里拿走右边的莓果' : '把两堆莓果合在一起' };
      case 'plates':      return { art: foodSvg(d.food || 'pancake_piece'), action: '把点心一盘一盘摆好' };
      case 'bake':        return { art: foodSvg(d.food || 'cookie'), action: '数一数，把点心补够' };
      case 'cake':        return { art: foodSvg('cake'), action: '把蛋糕等分，取给客人' };
      case 'register':    return { art: goldCoinSvg(), action: '收好钱币，找零给客人' };
      case 'oven':        return { art: clockFaceSvg(), action: '把钟拨到点心出炉的时间' };
      case 'share':       return { art: foodSvg('cookie'), action: '把点心平均分给每盘' };
      case 'puzzle':      return d.kind === 'pattern'
        ? { art: foodSvg('icecream'), action: '照着规律排好下一块' }
        : { art: foodSvg('pizza'), action: '把方块拼满小餐盒' };
      default:            return { art: foodSvg(order.dish || 'pancake'), action: '完成这一单' };
    }
  }

  function mount(nextOrder, progress = {}) {
    order = nextOrder;
    const q = order.question;
    p = {
      answerInput: progress.answerInput != null ? String(progress.answerInput) : '',
      placed: progress.placed || 0,
      selection: progress.selection || null,
      mistakes: progress.mistakes || 0,
      hints: progress.hints || 0,
      history: Array.isArray(progress.history) ? progress.history.slice(-12) : [],
      ui: progress.ui ? JSON.parse(JSON.stringify(progress.ui)) : {},
    };
    if (q.answerType === 'clock' && p.ui.hour == null) {
      // 认钟题：指针先停在别处，孩子必须亲手拨到目标时间
      const idle = q.data.deltaMin === 0;
      p.ui.hour = idle ? (q.data.startHour + 2) % 24 : q.data.startHour;
      p.ui.minute = idle ? (q.data.startMin + (q.data.step || 5)) % 60 : q.data.startMin;
    }
    backdropEl.innerHTML = backdropSvg(order.workspace);
    guestEl.innerHTML = monsterSvg(order.guestId, 'happy');
    const bubble = bubbleFor(order);
    bubbleEl.innerHTML = `<div class="mc-wb-order-bubble__food">${svgInline(bubble.art)}</div>
      <div class="mc-wb-order-bubble__text">${order.guestName}请你${bubble.action}！<br><span class="mc-wb-order-bubble__tag">${q.expression}</span></div>`;
    hintEl.classList.add('mc-hidden');
    root.classList.remove('mc-hidden');
    renderPlay();
    renderExpr();
    emitProgress();
  }

  function update(nextProgress) {
    if (!p || !nextProgress) return;
    Object.assign(p, nextProgress);
    renderPlay(); renderExpr();
  }

  function show() { root.classList.remove('mc-hidden'); }
  function hide() { root.classList.add('mc-hidden'); }
  function getProgress() { return p ? JSON.parse(JSON.stringify(p)) : null; }

  return {
    mount, update, playSuccess, gentleHint, shakeGuest,
    show, hide, getProgress, currentAnswer,
    destroy() {
      if (hintTimer) clearTimeout(hintTimer);
      if (dragCleanup) dragCleanup();
      listeners.forEach(([el, ev, fn, opts]) => el.removeEventListener(ev, fn, opts));
      listeners.length = 0;
      root.remove();
    },
  };
}
