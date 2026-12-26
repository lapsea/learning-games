/* ==========================================================================
   怪兽餐厅 v2 — HUD / 首页 / 弹层 / 商店 / 装修 / 家长中心
   ========================================================================== */
import { MONSTERS, FURNITURE, STAFF, EQUIPMENT, RECIPES, monsterSvg, foodSvg, furnitureSvg, iconSvg, coinSvg, goldCoinSvg } from './art.js';
import { CATEGORIES, CATEGORY_META, GRADE_PRESETS, sampleQuestions, sanitizeParent } from './math.js';

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
function inline(svg) {
  return String(svg || '').replace(/^<svg([^>]*)>/, (_, a) => `<svg${a} width="100%" height="100%">`);
}

export function createUI(root, callbacks = {}) {
  const layer = document.createElement('div');
  layer.id = 'mc-ui-layer';
  root.appendChild(layer);

  const homeEl = document.createElement('div');
  const hudEl = document.createElement('div');
  const dockEl = document.createElement('div');
  const overlayEl = document.createElement('div');
  const toastEl = document.createElement('div');
  homeEl.className = 'mc-home mc-hidden';
  hudEl.className = 'mc-hud mc-hidden';
  dockEl.className = 'mc-dock mc-hidden';
  overlayEl.className = 'mc-overlay mc-hidden';
  toastEl.className = 'mc-toast mc-hidden';
  layer.append(homeEl, hudEl, dockEl, overlayEl, toastEl);

  let toastTimer = null;
  let shopTab = 'decor';
  let shopPage = 0;
  let currentState = {};
  let parentDraft = null;
  let parentFromPause = false;

  function cb(name, ...args) { if (callbacks[name]) callbacks[name](...args); }
  function hideToast() { toastEl.classList.add('mc-hidden'); if (toastTimer) clearTimeout(toastTimer); }
  function toast(text, kind = '') {
    hideToast();
    toastEl.textContent = text;
    toastEl.className = `mc-toast ${kind ? 'mc-toast--' + kind : ''}`;
    toastTimer = setTimeout(hideToast, 2600);
  }
  function hideAll() {
    homeEl.classList.add('mc-hidden');
    hudEl.classList.add('mc-hidden');
    dockEl.classList.add('mc-hidden');
    overlayEl.classList.add('mc-hidden');
    hideToast();
  }
  function closeModal() { overlayEl.classList.add('mc-hidden'); overlayEl.innerHTML = ''; }
  function modal(html, small = false, wide = false) {
    overlayEl.innerHTML = `<div class="mc-modal ${small ? 'mc-modal--small' : ''} ${wide ? 'mc-modal--wide' : ''}" data-testid="mc-modal">${html}</div>`;
    overlayEl.classList.remove('mc-hidden');
    overlayEl.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { closeModal(); cb('onCloseModal'); }));
    return overlayEl.querySelector('.mc-modal');
  }
  function head(title, close = true) {
    return `<div class="mc-modal__head"><div class="mc-modal__title">${esc(title)}</div>${close ? `<button class="mc-modal__close" data-close data-testid="modal-close">${iconSvg('close')}</button>` : ''}</div>`;
  }

  /* ---------------- 首页 ---------------- */
  function showHome(state = {}) {
    currentState = state;
    hideAll();
    const cast = ['bubble','munch','twinkle','mossy'].map((id, i) =>
      `<div style="transform:translateY(${i%2 ? 14 : 0}px) scale(${i===1 ? 1.12 : 0.94})">${monsterSvg(id, i===1 ? 'cheer' : 'happy', { noArms:true })}</div>`
    ).join('');
    const hasProgress = (state.day > 1 || state.coins > 0 || state.orderIndex > 0 || state.activeOrder);
    homeEl.innerHTML = `
      <div class="mc-home__rays"><svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">${Array.from({length:12},(_,i)=>`<path d="M50,50 L${(50+Math.cos(i*Math.PI/6)*90).toFixed(1)},${(50+Math.sin(i*Math.PI/6)*90).toFixed(1)}" stroke="#FFD166" stroke-width="4" stroke-linecap="round"/>`).join('')}</svg></div>
      <button class="mc-hud__btn mc-home__gear" data-testid="home-parent" aria-label="家长设置">${iconSvg('gear')}</button>
      <h1 class="mc-home__title">怪兽餐厅</h1>
      <div class="mc-home__sub">小小厨师 · 第 ${state.day || 1} 天</div>
      <div class="mc-home__cast">${cast}</div>
      <div class="mc-home__actions">
        <button class="mc-btn mc-home__start" data-testid="home-start">${hasProgress ? '继续营业' : '开店营业'}</button>
      </div>
      <div class="mc-home__branch">${esc(state.branchName || '怪兽小馆')} · ${state.coins || 0} 金币</div>`;
    homeEl.classList.remove('mc-hidden');
    homeEl.querySelector('[data-testid="home-start"]').addEventListener('click', () => cb(hasProgress ? 'onContinue' : 'onStart'));
    const gear = homeEl.querySelector('[data-testid="home-parent"]');
    let holdTimer = null;
    let held = false;
    const startHold = () => {
      held = false;
      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { held = true; parentFromPause = false; cb('onParentGate'); }, 1100);
    };
    const endHold = () => {
      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = null;
      if (!held) toast('请家长按住齿轮 1 秒进入设置', 'warn');
    };
    gear.addEventListener('pointerdown', startHold);
    gear.addEventListener('pointerup', endHold);
    gear.addEventListener('pointerleave', () => { if (holdTimer) clearTimeout(holdTimer); holdTimer = null; });
    gear.addEventListener('click', () => { if (held) { held = false; return; } });
  }

  /* ---------------- 餐厅 HUD 与底部栏 ---------------- */
  function showRestaurant(state = {}) {
    currentState = state;
    hideAll();
    const done = Math.max(0, Number(state.orderIndex) || 0);
    const dots = Array.from({length:5}, (_,i) =>
      `<span class="mc-hud__dot ${i < done ? 'is-done' : i === done ? 'is-next' : ''}"></span>`).join('');
    hudEl.innerHTML = `
      <div class="mc-hud__pill" data-testid="hud-day">第 ${state.day || 1} 天</div>
      <div class="mc-hud__pill mc-hud__progress"><div class="mc-hud__dots">${dots}</div></div>
      <div class="mc-hud__pill mc-hud__coin" data-testid="hud-coins">${inline(goldCoinSvg())} ${state.coins || 0}</div>
      <div class="mc-hud__spacer"></div>
      <button class="mc-hud__btn ${state.sound && !state.sound.sfx ? 'is-off' : ''}" data-testid="hud-sfx" aria-label="音效开关">${iconSvg(state.sound && !state.sound.sfx ? 'mute' : 'sound')}</button>
      <button class="mc-hud__btn" data-testid="hud-pause" aria-label="暂停">${iconSvg('pause')}</button>`;
    hudEl.querySelector('[data-testid="hud-sfx"]').addEventListener('click', () => cb('onToggleSfx'));
    hudEl.querySelector('[data-testid="hud-pause"]').addEventListener('click', () => cb('onPause'));

    dockEl.innerHTML = `
      <button class="mc-dock__btn mc-dock__btn--primary" data-testid="dock-start">${iconSvg('store')}<span>开店</span></button>
      <button class="mc-dock__btn mc-dock__btn--decor" data-testid="dock-decor">${iconSvg('decor')}<span>装修</span></button>
      <button class="mc-dock__btn mc-dock__btn--shop" data-testid="dock-shop">${iconSvg('shop')}<span>商店</span></button>
      <button class="mc-dock__btn" data-testid="dock-staff">${iconSvg('staff')}<span>员工</span></button>
      <button class="mc-dock__btn" data-testid="dock-branch">${iconSvg('branch')}<span>分店</span></button>`;
    dockEl.querySelector('[data-testid="dock-start"]').addEventListener('click', () => cb('onStartDay'));
    dockEl.querySelector('[data-testid="dock-decor"]').addEventListener('click', () => cb('onOpenDecor'));
    dockEl.querySelector('[data-testid="dock-shop"]').addEventListener('click', () => cb('onOpenShop'));
    dockEl.querySelector('[data-testid="dock-staff"]').addEventListener('click', () => cb('onOpenShop', 'staff'));
    dockEl.querySelector('[data-testid="dock-branch"]').addEventListener('click', () => cb('onOpenBranches'));

    hudEl.classList.remove('mc-hidden');
    dockEl.classList.remove('mc-hidden');
  }

  function showWorkbench() { hideAll(); }

  /* ---------------- 每日结算 ---------------- */
  function showDaySummary(state = {}) {
    hideToast();
    const stamps = Array.from({length:5}, () => `<span class="mc-summary__stamp">${iconSvg('check')}</span>`).join('');
    const m = modal(`${head('今天打烊啦', false)}
      <div class="mc-summary">
        <div class="mc-summary__coins">${inline(goldCoinSvg())} +${state.dayEarned != null ? state.dayEarned : 50}</div>
        <div class="mc-summary__stamps">${stamps}</div>
        <div class="mc-summary__msg">5 位客人都吃得很开心！去布置一下小店吧。</div>
      </div>
      <div class="mc-modal__foot">
        <button class="mc-btn mc-btn--sun" data-testid="summary-decor">${iconSvg('decor')} 装修</button>
        <button class="mc-btn mc-btn--primary" data-testid="summary-shop">${iconSvg('shop')} 商店</button>
        <button class="mc-btn mc-btn--coral" data-testid="summary-next">明天营业</button>
      </div>`, true);
    m.querySelector('[data-testid="summary-decor"]').addEventListener('click', () => cb('onOpenDecor'));
    m.querySelector('[data-testid="summary-shop"]').addEventListener('click', () => cb('onOpenShop'));
    m.querySelector('[data-testid="summary-next"]').addEventListener('click', () => cb('onNextDay'));
  }

  /* ---------------- 商店：三件大货架轮播，无密集卡片与说明句 ---------------- */
  function shelfCard(name, art, price, owned, testid, badge, action) {
    return `<div class="mc-shelf-item ${owned ? 'is-owned' : ''}">
      <div class="mc-shelf-item__art">${inline(art)}</div>
      <div class="mc-shelf-item__name">${esc(name)}</div>
      ${owned
        ? `<div class="mc-shelf-item__tag">${esc(badge || '已拥有')}</div>${action || ''}`
        : `<button class="mc-btn mc-btn--sun mc-shelf-item__buy" data-buy="${testid}" data-testid="buy-${testid}">${inline(goldCoinSvg())} ${price}</button>`}
    </div>`;
  }
  function showShop(state = {}, tab = null) {
    currentState = state;
    if (tab && tab !== shopTab) { shopTab = tab; shopPage = 0; }
    const tabs = [
      ['decor','家具','decor'], ['equipment','厨具','chefhat'],
      ['recipes','菜谱','plate'], ['staff','员工','staff'],
    ];
    let list = [];
    if (shopTab === 'decor') {
      list = Object.values(FURNITURE).map(f => ({
        id:f.id, name:f.name, art:furnitureSvg(f.id), price:f.price,
        owned:(state.decor || []).some(d => d.id === f.id) || (state.decorStore || []).some(d => d.id === f.id),
        testid:`decor:${f.id}`, badge:'已拥有',
      }));
    } else if (shopTab === 'equipment') {
      list = Object.values(EQUIPMENT).map(e => ({
        id:e.id, name:e.name, art:iconSvg('chefhat'), price:e.price,
        owned:(state.equipment || []).includes(e.id),
        testid:`equipment:${e.id}`, badge:`每单 +${({ oven:2, mixer:3, freezer:5 })[e.id] || 2} 金币`,
      }));
    } else if (shopTab === 'recipes') {
      list = RECIPES.filter(r => r.price > 0 || !(state.recipes || []).includes(r.id)).map(r => ({
        id:r.id, name:r.name, art:foodSvg(r.dish), price:r.price,
        owned:(state.recipes || []).includes(r.id),
        testid:`recipe:${r.id}`, badge:'新菜品已上桌',
      }));
    } else {
      list = Object.values(STAFF).map(s => {
        const st = (state.staff || []).find(x => x.id === s.id);
        return {
          id:s.id, name:s.name, art:monsterSvg(s.monster, 'cheer', { noArms:true }), price:s.price,
          owned:Boolean(st), testid:`staff:${s.id}`,
          badge:st && st.assigned === false ? '休息中' : '上岗中',
          action:st ? `<button class="mc-btn mc-shelf-item__toggle" data-assign="${s.id}" data-testid="assign-${s.id}">${st.assigned === false ? '请上岗' : '休息一下'}</button>` : '',
        };
      });
    }
    const perPage = 3;
    const pages = Math.max(1, Math.ceil(list.length / perPage));
    shopPage = Math.min(shopPage, pages - 1);
    const pageItems = list.slice(shopPage * perPage, shopPage * perPage + perPage);
    const items = pageItems.map(x => shelfCard(x.name, x.art, x.price, x.owned, x.testid, x.badge, x.action)).join('');
    const m = modal(`${head('小商店')}
      <div class="mc-tabs">${tabs.map(([id,label,ico]) => `<button class="mc-tab ${shopTab===id?'is-active':''}" data-tab="${id}" data-testid="tab-${id}">${iconSvg(ico)} ${label}</button>`).join('')}</div>
      <div class="mc-shelf">${items}</div>
      <div class="mc-shelf-nav">
        <button class="mc-btn mc-btn--icon" data-page="-1" data-testid="shop-prev" ${shopPage===0?'disabled':''}>${iconSvg('back')}</button>
        <div class="mc-shelf-dots">${Array.from({length:pages},(_,i)=>`<span class="mc-shelf-dot ${i===shopPage?'is-active':''}"></span>`).join('')}</div>
        <button class="mc-btn mc-btn--icon" data-page="1" data-testid="shop-next" ${shopPage>=pages-1?'disabled':''}>${iconSvg('right')}</button>
      </div>
      <div class="mc-modal__foot"><button class="mc-btn" data-close>回到餐厅</button></div>`, false, true);
    m.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => showShop(currentState, b.dataset.tab)));
    m.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const [kind, id] = b.dataset.buy.split(':');
      cb('onBuy', kind, id);
    }));
    m.querySelectorAll('[data-assign]').forEach(b => b.addEventListener('click', () => cb('onAssignStaff', b.dataset.assign)));
    m.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => {
      shopPage = Math.max(0, Math.min(pages - 1, shopPage + Number(b.dataset.page)));
      showShop(currentState);
    }));
  }

  /* ---------------- 装修 ---------------- */
  function showDecor(state = {}) {
    currentState = state;
    const owned = [];
    (state.decor || []).forEach(d => owned.push({ ...d, placed:true }));
    (state.decorStore || []).forEach(d => owned.push({ ...d, placed:false }));
    const cards = owned.length ? owned.map((d, i) => {
      const f = FURNITURE[d.id]; if (!f) return '';
      return `<div class="mc-shelf-item ${d.placed ? 'is-owned' : ''}">
        <div class="mc-shelf-item__art">${inline(furnitureSvg(d.id))}</div>
        <div class="mc-shelf-item__name">${esc(f.name)}</div>
        <button class="mc-btn mc-shelf-item__buy ${d.placed ? '' : 'mc-btn--sun'}" data-toggle-decor="${i}" data-testid="toggle-decor-${d.id}">
          ${d.placed ? '收回' : '摆好'}
        </button>
      </div>`;
    }).join('') : `<div class="mc-summary__msg" style="padding:30px">还没有家具哦，去商店挑一件吧！</div>`;
    const m = modal(`${head('布置小店')}
      <div class="mc-shelf">${cards}</div>
      <div class="mc-modal__foot">
        <button class="mc-btn mc-btn--sun" data-testid="decor-shop">${iconSvg('shop')} 买新家具</button>
        <button class="mc-btn" data-close>回到餐厅</button>
      </div>`, false, true);
    m.querySelectorAll('[data-toggle-decor]').forEach(b => b.addEventListener('click', () => {
      const d = owned[Number(b.dataset.toggleDecor)];
      cb(d.placed ? 'onStore' : 'onPlace', d.id);
    }));
    m.querySelector('[data-testid="decor-shop"]').addEventListener('click', () => showShop(state, 'decor'));
  }

  /* ---------------- 暂停 ---------------- */
  function showPause(state = {}) {
    currentState = state;
    const sfx = state.sound && state.sound.sfx !== false;
    const voice = state.sound && state.sound.voice !== false;
    const m = modal(`${head('休息一下')}
      <div class="mc-modal__foot" style="margin-top:8px">
        <button class="mc-btn mc-btn--primary" data-testid="pause-resume">继续游戏</button>
        <button class="mc-btn ${sfx ? 'mc-btn--sun' : ''}" data-testid="pause-sfx">${iconSvg(sfx ? 'sound' : 'mute')} 音效${sfx ? '开' : '关'}</button>
        <button class="mc-btn ${voice ? 'mc-btn--sun' : ''}" data-testid="pause-voice">${iconSvg('sound')} 语音${voice ? '开' : '关'}</button>
      </div>
      <div class="mc-modal__foot">
        <button class="mc-btn" data-testid="pause-parent">${iconSvg('gear')} 家长设置</button>
        <button class="mc-btn" data-testid="pause-home">${iconSvg('home')} 回到首页</button>
      </div>`, true);
    m.querySelector('[data-testid="pause-resume"]').addEventListener('click', () => cb('onResume'));
    m.querySelector('[data-testid="pause-sfx"]').addEventListener('click', () => { cb('onToggleSfx'); showPause(currentState); });
    m.querySelector('[data-testid="pause-voice"]').addEventListener('click', () => { cb('onToggleVoice'); showPause(currentState); });
    m.querySelector('[data-testid="pause-parent"]').addEventListener('click', () => {
      parentFromPause = true;
      closeModal();
      cb('onOpenParent');
    });
    m.querySelector('[data-testid="pause-home"]').addEventListener('click', () => cb('onHome'));
  }

  /* ---------------- 分店 ---------------- */
  function showBranchSelect(state = {}) {
    currentState = state;
    const cards = (state.branches || []).map(b => {
      const active = b.id === state.branchId;
      return `<div class="mc-item ${active ? 'is-owned' : ''}">
        <div class="mc-item__art">${inline(iconSvg('branch'))}</div>
        <div class="mc-item__name">${esc(b.name)}</div>
        <div class="mc-item__desc">${active ? '正在经营' : (b.unlocked ? '可以前往' : '完成庆典解锁')}</div>
        ${b.unlocked && !active ? `<button class="mc-btn mc-item__buy" data-branch="${b.id}" data-testid="branch-${b.id}">去这家店</button>` : ''}
      </div>`;
    }).join('');
    const m = modal(`${head('我的分店')}<div class="mc-items">${cards}</div>
      <div class="mc-modal__foot"><button class="mc-btn" data-close>回到餐厅</button></div>`);
    m.querySelectorAll('[data-branch]').forEach(b => b.addEventListener('click', () => cb('onSelectBranch', b.dataset.branch)));
  }

  /* ---------------- 主题活动 ---------------- */
  function showEventIntro(event = {}) {
    const m = modal(`${head(event.name || '主题活动', false)}
      <div class="mc-event-banner">${monsterSvg('starry','cheer',{noArms:true})}
        <div style="font-size:26px;font-weight:900;line-height:1.5">${esc(event.voice || '今天有特别的活动！')}</div>
      </div>
      <div class="mc-modal__foot"><button class="mc-btn mc-btn--coral" data-testid="event-start">开始准备</button></div>`, true);
    m.querySelector('[data-testid="event-start"]').addEventListener('click', () => { closeModal(); cb('onEventStart'); });
  }
  function showEventFinale(event = {}) {
    const m = modal(`${head(`${event.name || '庆典'}成功！`, false)}
      <div class="mc-event-banner">${monsterSvg('twinkle','cheer',{noArms:true})}
        <div style="font-size:24px;font-weight:900;line-height:1.5">${esc(event.finale || '大家一起庆祝！')}<br>${event.branch ? `新分店「${esc(event.branch.name)}」开张啦！` : ''}</div>
      </div>
      <div class="mc-modal__foot"><button class="mc-btn mc-btn--primary" data-testid="event-finish">太棒啦</button></div>`, true);
    m.querySelector('[data-testid="event-finish"]').addEventListener('click', () => { closeModal(); cb('onEventFinish'); });
  }

  /* ---------------- 家长设置 ---------------- */
  function showParent(settings = {}) {
    const p = sanitizeParent(settings);
    parentDraft = JSON.parse(JSON.stringify(p));
    function render() {
      const d = parentDraft;
      const samples = sampleQuestions(d, 3);
      const m = modal(`<div class="mc-parent">
        ${head('家长设置')}
        <div class="mc-parent__row">
          <div><div class="mc-parent__label">年级参考预设</div><div class="mc-parent__hint">选完可继续逐项调整；难度只由孩子表现决定</div></div>
          <select data-grade data-testid="parent-grade">
            <option value="1" ${d.grade===1?'selected':''}>一年级</option>
            <option value="2" ${d.grade===2?'selected':''}>二年级</option>
            <option value="3" ${d.grade===3?'selected':''}>三年级</option>
          </select>
        </div>
        <div class="mc-parent__label" style="margin-top:12px">允许出现的知识范围 <span class="mc-parent__hint">至少保留一项</span></div>
        <div class="mc-parent__cats">${CATEGORIES.map(c =>
          `<label class="mc-parent__cat"><input type="checkbox" data-cat="${c}" ${d.enabled[c]?'checked':''}>${CATEGORY_META[c].name}</label>`).join('')}</div>
        <div class="mc-parent__row"><div class="mc-parent__label">加减法数值上限</div>
          <select data-field="maxNumber">${[20,50,100].map(v=>`<option value="${v}" ${d.maxNumber===v?'selected':''}>${v} 以内</option>`).join('')}</select></div>
        <div class="mc-parent__row"><div class="mc-parent__label">允许进位与退位</div>
          <input type="checkbox" data-field="carryBorrow" ${d.carryBorrow?'checked':''} style="width:26px;height:26px"></div>
        <div class="mc-parent__row"><div class="mc-parent__label">乘法口诀 / 表内除法上限</div>
          <div>乘 <select data-field="multMax">${[5,7,9].map(v=>`<option ${d.multMax===v?'selected':''}>${v}</option>`).join('')}</select>
               除 <select data-field="divideMax">${[5,7,9].map(v=>`<option ${d.divideMax===v?'selected':''}>${v}</option>`).join('')}</select></div></div>
        <div class="mc-parent__row"><div class="mc-parent__label">分数分母</div>
          <div>${[2,3,4,6].map(v=>`<label style="margin-right:10px"><input type="checkbox" data-den="${v}" ${d.denominators.includes(v)?'checked':''}> ${v}</label>`).join('')}</div></div>
        <div class="mc-parent__row"><div class="mc-parent__label">钱币单位 / 钟表刻度</div>
          <div><select data-field="moneyUnit"><option value="yuan" ${d.moneyUnit==='yuan'?'selected':''}>整元</option><option value="jiao" ${d.moneyUnit==='jiao'?'selected':''}>整角</option></select>
               <select data-field="clockStep">${[5,15,30].map(v=>`<option value="${v}" ${d.clockStep===v?'selected':''}>${v} 分钟</option>`).join('')}</select></div></div>
        <div class="mc-parent__samples"><b>保存前示例（从当前范围随机抽取）</b>
          ${samples.map(q=>`<span>${esc(q.expression)}</span>`).join('')}</div>
        <div class="mc-modal__foot">
          <button class="mc-btn" data-close>取消</button>
          <button class="mc-btn mc-btn--primary" data-testid="parent-save">保存设置</button>
        </div>
      </div>`, false, true);
      m.querySelector('[data-grade]').addEventListener('change', (e) => {
        const g = Number(e.target.value);
        parentDraft = sanitizeParent(Object.assign({}, parentDraft, GRADE_PRESETS[g], { grade:g }));
        render();
      });
      m.querySelectorAll('[data-cat]').forEach(c => c.addEventListener('change', () => {
        parentDraft.enabled[c.dataset.cat] = c.checked;
        if (!CATEGORIES.some(k => parentDraft.enabled[k])) { c.checked = true; return; }
        render();
      }));
      m.querySelectorAll('[data-field]').forEach(el => el.addEventListener('change', () => {
        const f = el.dataset.field;
        parentDraft[f] = el.type === 'checkbox' ? el.checked : (f === 'maxNumber' || f === 'multMax' || f === 'divideMax' ? Number(el.value) : el.value);
        render();
      }));
      m.querySelectorAll('[data-den]').forEach(el => el.addEventListener('change', () => {
        const v = Number(el.dataset.den);
        const set = new Set(parentDraft.denominators);
        if (el.checked) set.add(v); else set.delete(v);
        if (!set.size) { el.checked = true; return; }
        parentDraft.denominators = Array.from(set).sort((a,b)=>a-b);
        render();
      }));
      m.querySelector('[data-testid="parent-save"]').addEventListener('click', () => {
        const clean = sanitizeParent(parentDraft);
        parentFromPause = false;
        closeModal();
        cb('onSaveParent', clean);
      });
      m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => {
        if (parentFromPause) { parentFromPause = false; cb('onPause'); }
      }));
    }
    render();
  }

  function setSound(sfx, voice) {
    if (currentState.sound) currentState.sound = { sfx:Boolean(sfx), voice:Boolean(voice) };
  }

  return {
    showHome, showRestaurant, showWorkbench, showDaySummary, showShop, showDecor,
    showParent, showPause, showBranchSelect, showEventIntro, showEventFinale,
    toast, hideToast, setSound, hideAll, closeModal,
  };
}
