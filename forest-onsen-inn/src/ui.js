// 竖屏绘本贴纸感 HUD / 订单气泡 / 纪念册（纯 DOM，无框架）
// 依赖 config.js 的 SPECIES / SPECIES_LABEL / ITEM_DEFS 作为唯一词汇来源
import { GAMEPLAY, ITEM_DEFS, SPECIES, SPECIES_LABEL, STICKER_VARIANTS } from './config.js';

const NOOP = () => {};
const ITEM_EN = Object.fromEntries(ITEM_DEFS.map((d) => [d.id, d.en]));
const ITEM_ID = new Map(ITEM_DEFS.map(({ id, en }) => [en.toLowerCase(), id]));
const ITEM_WORDS = new RegExp('\\b(' + [...ITEM_ID.keys()]
  .map(name => name.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'gi');
const ITEM_GROUP = Object.fromEntries(ITEM_DEFS.map((d) => [d.id, d.group]));
const UNCOUNTABLE_IDS = new Set(['greenTea', 'blackTea', 'misoSoup']);
const ALBUM_STORAGE_KEY = 'forest-onsen-sticker-slots-v1';
const SLOTS_PER_PAGE = 9;
const SLOT_COUNT = SLOTS_PER_PAGE * 2;

/* -------------------------------------------------------------------------- */
/* SVG 图标与贴纸素材                                                          */
/* -------------------------------------------------------------------------- */

const ICON = {
  coin: `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#F3C93F" stroke="#C9905B" stroke-width="2"/><circle cx="16" cy="16" r="9.5" fill="none" stroke="#FCE9A6" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M16 9l2 4.4 4.8.5-3.6 3.2 1 4.7-4.2-2.4-4.2 2.4 1-4.7-3.6-3.2 4.8-.5z" fill="#FFF4C9" opacity=".92"/></svg>`,
  sun: `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="5.5" fill="#F3C93F" stroke="#8F5E3B" stroke-width="1.8"/><g stroke="#8F5E3B" stroke-width="2.2" stroke-linecap="round"><path d="M14 3v2.5M14 22.5V25M3 14h2.5M22.5 14H25M6.2 6.2l1.8 1.8M20 20l1.8 1.8M21.8 6.2L20 8M8 20l-1.8 1.8"/></g></svg>`,
  moon: `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M19.8 20.8A8.8 8.8 0 0 1 10.4 6.6a9.2 9.2 0 1 0 11.6 12.3c-.7.7-1.4 1.4-2.2 1.9z" fill="#FFD79A" stroke="#8F5E3B" stroke-width="1.8" stroke-linejoin="round"/><path d="M21 6l.8 1.8 1.8.8-1.8.8L21 11.2l-.8-1.8-1.8-.8 1.8-.8z" fill="#FBE6B8"/></svg>`,
  speakerOff: `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 11h4.2L13 6.5v15L8.2 17H4z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M17 11l6 6M23 11l-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  check: `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  paw: `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="8" cy="10" r="2.6"/><circle cx="14" cy="7.5" r="2.6"/><circle cx="20" cy="10" r="2.6"/><path d="M14 13c-3.6 0-6.4 2.7-6.4 5.5 0 2.4 1.9 3.7 4 3.7 1 0 1.6-.4 2.4-.4s1.4.4 2.4.4c2.1 0 4-1.3 4-3.7 0-2.8-2.8-5.5-6.4-5.5z"/></svg>`,
};

const STICKER_DEFS = SPECIES.flatMap((species, sIdx) =>
  Array.from({length: STICKER_VARIANTS}, (_, vIdx) => ({
    id: `${species}-${vIdx + 1}`,
    species,
    variant: vIdx,
    label: `${['Hello', 'Bathing', 'Happy'][vIdx]} ${SPECIES_LABEL[species]}`,
    order: sIdx * STICKER_VARIANTS + vIdx,
  }))
);

function escapeHTML(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// 句子归一化：忽略大小写与标点差异，用于判定气泡是否与订单正文重复
function normalizeSentence(str) {
  return String(str ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// 保留朗读原句的大小写和标点，只强调本单的完整物品名称。
function renderVocabulary(el, text, order) {
  el.replaceChildren();
  for (const part of text.split(ITEM_WORDS)) {
    const id = ITEM_ID.get(part.toLowerCase());
    if (!id || !order.itemIds.includes(id)) {
      el.append(part);
      continue;
    }
    const word = document.createElement('mark');
    word.textContent = part;
    word.classList.toggle('is-got', order.trayIds.includes(id));
    el.append(word);
  }
}

// 向后兼容：主控未传 orderText 时，按 itemIds 拼出与朗读一致的英文订单句
function fallbackOrderText(itemIds) {
  const parts = (Array.isArray(itemIds) ? itemIds : [])
    .filter((id) => ITEM_EN[id])
    .map((id, idx) => {
      const en = ITEM_EN[id];
      const art = UNCOUNTABLE_IDS.has(id) ? '' : /^[aeiou]/i.test(en) ? 'an' : 'a';
      const phrase = art ? `${art} ${en}` : en;
      return idx === 0 ? phrase.charAt(0).toUpperCase() + phrase.slice(1) : phrase;
    });
  if (!parts.length) return '';
  const list = parts.length === 1 ? parts[0]
    : parts.length === 2 ? `${parts[0]} and ${parts[1]}`
    : `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
  return `Hello! ${list}, please.`;
}

// 直接使用游戏角色的透明渲染图，保留原有的收藏编号和槽位。
function animalSticker(species, variant = 0) {
  const name = SPECIES.includes(species) ? species : 'bear';
  const src = new URL(`../assets/portraits/${name}-${variant + 1}.png`, import.meta.url);
  return `<img class="onsen-sticker-art" src="${src.href}" alt="" draggable="false">`;
}

// 订单词胶囊的小图标（仅提示等级 >= 2 出现）
function itemGlyph(id) {
  const group = ITEM_GROUP[id];
  if (group === 'drink') {
    const c = id === 'greenTea' ? '#7FAE62' : '#A45632';
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="19" rx="8" ry="2.4" fill="#8DA86F"/><path d="M6 8h12l-1.3 9.5H7.3z" fill="#F6EBD7" stroke="#8F5E3B" stroke-width="1.4"/><path d="M7 8h10l-.6 4H7.6z" fill="${c}"/></svg>`;
  }
  if (id === 'riceBall') {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4L21 19H3z" fill="#F7F1E4" stroke="#8F5E3B" stroke-width="1.3" stroke-linejoin="round"/><path d="M9 14h6v5H9z" fill="#374B3B"/></svg>`;
  }
  if (group === 'food') {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11h18l-2 7H5z" fill="#C96E4C" stroke="#8F5E3B" stroke-width="1.4"/><path d="M5 11h14" stroke="#F6EBD7" stroke-width="2"/><rect x="9" y="7" width="6" height="3" rx="1" fill="#8DA86F"/></svg>`;
  }
  if (group === 'towel') {
    const h = id === 'bigTowel' ? 6 : 4;
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="${14 - h}" width="16" height="${h}" rx="2" fill="#F4ECDC" stroke="#C9905B" stroke-width="1.3"/><rect x="5" y="16" width="14" height="4" rx="1.6" fill="#EEE3CE" stroke="#C9905B" stroke-width="1.2"/></svg>`;
  }
  if (id === 'bathBucket') {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14l-1.5 11h-11z" fill="#C88D54" stroke="#8F5E3B" stroke-width="1.4"/><path d="M6 13h12" stroke="#8F5E3B" stroke-width="1.4"/><path d="M7 9c0-3.5 10-3.5 10 0" fill="none" stroke="#8F5E3B" stroke-width="1.4"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="7.5" fill="#F3C93F" stroke="#C9905B" stroke-width="1.4"/><path d="M12 5.5c1-3 4-3.5 5.5-2.5-1.5 2.2-3.5 2.6-5.5 2.5z" fill="#8DA86F"/></svg>`;
}

/* -------------------------------------------------------------------------- */
/* 工具                                                                        */
/* -------------------------------------------------------------------------- */

function stickerById(id) {
  if (!id) return null;
  const s = String(id);
  const exact = STICKER_DEFS.find((d) => d.id === s || d.id.toLowerCase() === s.toLowerCase());
  if (exact) return exact;
  const speciesKey = SPECIES.find((sp) => s.toLowerCase().includes(sp)) ||
    (s.toLowerCase().includes('bunny') ? 'rabbit' : null);
  const num = s.match(/([123])/);
  if (speciesKey) {
    const variant = num ? Number(num[1]) - 1 : 0;
    return STICKER_DEFS.find((d) => d.species === speciesKey && d.variant === variant) ||
      STICKER_DEFS.find((d) => d.species === speciesKey);
  }
  // 未识别的 ID 仍稳定映射到一张可爱贴纸，保证不出现空白
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return STICKER_DEFS[hash % STICKER_DEFS.length];
}

function readSlotLayout() {
  try {
    const raw = localStorage.getItem(ALBUM_STORAGE_KEY);
    if (!raw) return new Array(SLOT_COUNT).fill(null);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Array(SLOT_COUNT).fill(null);
    // Keep the original two pages intact when adding a third row to each.
    if (parsed.length === 12) parsed.splice(6, 0, null, null, null);
    return Array.from({ length: SLOT_COUNT }, (_, i) =>
      typeof parsed[i] === 'string' ? parsed[i] : null);
  } catch {
    return new Array(SLOT_COUNT).fill(null);
  }
}

function writeSlotLayout(layout) {
  try {
    localStorage.setItem(ALBUM_STORAGE_KEY, JSON.stringify(layout));
  } catch { /* 隐私模式下静默忽略 */ }
}

/* -------------------------------------------------------------------------- */
/* createUI                                                                    */
/* -------------------------------------------------------------------------- */

export function createUI(rootEl, callbacks = {}) {
  const cb = {
    onReplay: NOOP, onHint: NOOP, onServe: NOOP, onToggleLight: NOOP, onToggleView: NOOP,
    onOpenAlbum: NOOP, onCloseAlbum: NOOP, onStickerDrop: NOOP,
    onToggleCaptions: NOOP, onToggleMute: NOOP, onNextGuest: NOOP, onSettings: NOOP,
    ...callbacks,
  };

  const ui = document.createElement('div');
  ui.className = 'onsen-ui';
  ui.setAttribute('data-lighting', 'day');
  ui.innerHTML = `
    <div class="onsen-hud-top">
      <button class="onsen-view-btn" type="button" data-action="toggle-view" lang="zh-CN" hidden>
        <span>返回庭院</span>
        <img src="./assets/paper/garden.png" alt="">
        <img src="./assets/paper/counter.png" alt="">
      </button>
      <div class="onsen-coin-badge" aria-label="Coins collected">
        <span class="onsen-coin-badge__num">0</span>
      </div>
      <div class="onsen-top-tools">
        <button class="paper-tool" type="button" data-action="light" aria-label="Afternoon or dusk" title="Afternoon / Dusk">${ICON.sun}</button>
        <button class="paper-tool" type="button" data-action="captions" aria-label="Toggle captions" title="Captions"><img src="./assets/paper/captions.png" alt=""></button>
        <button class="paper-tool" type="button" data-action="mute" aria-label="Toggle sound" title="Sound"><img src="./assets/paper/sound.png" alt="">${ICON.speakerOff}</button>
        <button class="paper-tool" type="button" data-action="album" aria-label="Open sticker album" title="Sticker album"><img src="./assets/paper/journal.png" alt=""></button>
        <button class="paper-tool" type="button" data-action="settings" aria-label="朗读设置" aria-haspopup="dialog" title="朗读设置">
          <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round">
            <circle cx="16" cy="16" r="9" stroke-width="5"/>
            <path d="M16 3v4m0 18v4M3 16h4m18 0h4M6.8 6.8l3 3m12.4 12.4 3 3M6.8 25.2l3-3M22.2 9.8l3-3"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="onsen-order" hidden>
      <div class="onsen-order__card">
        <span class="onsen-order__name"></span>
        <div class="onsen-order__text" hidden></div>
        <div class="onsen-order__listen-hint" hidden>
          <img src="./assets/paper/replay.png" alt="">
          <span lang="zh-CN">再听</span>
          <span class="onsen-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
        </div>
        <div class="onsen-order__capsules" hidden></div>
        <button class="onsen-order__listen" type="button" data-action="replay" aria-label="再听" lang="zh-CN">
          <img src="./assets/paper/replay.png" alt="">
        </button>
      </div>
    </div>

    <div class="onsen-speech" hidden>
      <span class="onsen-speech__avatar"></span>
      <span class="onsen-speech__text"></span>
    </div>

    <div class="onsen-toast" hidden></div>
    <div class="onsen-caption" hidden></div>
    <div class="onsen-item-label" hidden></div>

    <div class="onsen-hud-bottom" lang="zh-CN">
      <button class="onsen-action" type="button" data-action="hint" aria-label="提示">
        <img src="./assets/paper/hint.png" alt="">
      </button>
      <button class="onsen-action onsen-action--serve" type="button" data-action="serve" aria-label="递送" disabled>
        <img src="./assets/paper/serve.png" alt="">
        <span class="onsen-action__check">${ICON.check}</span>
      </button>
    </div>

    <div class="onsen-album" hidden>
      <div class="onsen-album__scrim" data-action="close-album"></div>
      <div class="onsen-album__shell">
        <div class="onsen-album__head">
          <span class="onsen-album__title">My Sticker Book</span>
          <button class="onsen-circle-btn onsen-album__close" type="button" data-action="close-album" aria-label="Close album">${ICON.close}</button>
        </div>
        <div class="onsen-book">
          <div class="onsen-book__cover">
            <div class="onsen-book__page" data-page="0">
              <div class="onsen-page__title">Forest Friends</div>
              <div class="onsen-page__grid"></div>
            </div>
            <div class="onsen-book__spine" aria-hidden="true"></div>
            <div class="onsen-book__page" data-page="1">
              <div class="onsen-page__title">Warm Memories</div>
              <div class="onsen-page__grid"></div>
            </div>
          </div>
        </div>
        <div class="onsen-tray">
          <div class="onsen-tray__hint">Tap a sticker, then tap an empty slot</div>
          <div class="onsen-tray__list"></div>
        </div>
      </div>
      <div class="onsen-drag-layer"></div>
    </div>

    <div class="onsen-celebration" hidden>
      <div class="onsen-celebration__particles" aria-hidden="true"></div>
      <div class="onsen-celebration__card" role="status">
        <button class="onsen-celebration__close" type="button" data-action="close-celebration" aria-label="Close">${ICON.close}</button>
        <div class="onsen-celebration__coin">${ICON.coin}<span>+${GAMEPLAY.coinsPerOrder}</span></div>
        <div class="onsen-celebration__sticker"></div>
        <div class="onsen-celebration__title">New Sticker!</div>
        <div class="onsen-celebration__sub"></div>
      </div>
    </div>
  `;
  rootEl.appendChild(ui);

  const q = (sel) => ui.querySelector(sel);
  const els = {
    coinNum: q('.onsen-coin-badge__num'),
    coinBadge: q('.onsen-coin-badge'),
    viewBtn: q('[data-action="toggle-view"]'),
    lightBtn: q('[data-action="light"]'),
    captionsBtn: q('.onsen-top-tools [data-action="captions"]'),
    muteBtn: q('.onsen-top-tools [data-action="mute"]'),
    albumBtn: q('.onsen-top-tools [data-action="album"]'),
    order: q('.onsen-order'),
    orderName: q('.onsen-order__name'),
    orderText: q('.onsen-order__text'),
    orderListenHint: q('.onsen-order__listen-hint'),
    orderCapsules: q('.onsen-order__capsules'),
    orderListen: q('.onsen-order__listen'),
    speech: q('.onsen-speech'),
    speechAvatar: q('.onsen-speech__avatar'),
    speechText: q('.onsen-speech__text'),
    toast: q('.onsen-toast'),
    caption: q('.onsen-caption'),
    itemLabel: q('.onsen-item-label'),
    hintBtn: q('.onsen-hud-bottom [data-action="hint"]'),
    serveBtn: q('.onsen-hud-bottom [data-action="serve"]'),
    album: q('.onsen-album'),
    albumShell: q('.onsen-album__shell'),
    pages: Array.from(ui.querySelectorAll('.onsen-book__page')),
    trayList: q('.onsen-tray__list'),
    trayHint: q('.onsen-tray__hint'),
    dragLayer: q('.onsen-drag-layer'),
    celebration: q('.onsen-celebration'),
    particles: q('.onsen-celebration__particles'),
    celebSticker: q('.onsen-celebration__sticker'),
    celebTitle: q('.onsen-celebration__title'),
    celebSub: q('.onsen-celebration__sub'),
    celebClose: q('.onsen-celebration__close'),
  };

  const state = {
    lighting: 'day',
    coins: 0,
    captionsEnabled: false,
    muted: false,
    albumOpen: false,
    captionText: '',
    orderText: '',
    speechText: '',
    speechSpecies: 'bear',
    order: { active: false, itemIds: [], trayIds: [], hintLevel: 0, canServe: false },
    collected: [],
    slotLayout: readSlotLayout(),
    selectedSticker: null,
    drag: null,
    toastTimer: null,
    particlesList: [],
    elapsed: 0,
    scale: 1,
  };

  /* ---------- 尺寸自适应：以 720×1280 为基准的等比缩放 ---------- */
  function syncScale() {
    const w = rootEl.clientWidth || 720;
    state.scale = w / 720;
    ui.style.setProperty('--u', `${state.scale}px`);
  }
  syncScale();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(syncScale);
    ro.observe(rootEl);
  } else {
    window.addEventListener('resize', syncScale);
  }

  /* ---------- 通用按压回弹 ---------- */
  function bindPress(el, onClick) {
    el.addEventListener('pointerdown', () => el.classList.add('is-pressed'));
    const release = () => el.classList.remove('is-pressed');
    el.addEventListener('pointerup', release);
    el.addEventListener('pointerleave', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!el.disabled) onClick();
    });
  }

  bindPress(els.viewBtn, () => cb.onToggleView());
  bindPress(q('[data-action="settings"]'), cb.onSettings);
  bindPress(els.lightBtn, () => {
    cb.onToggleLight();
  });
  bindPress(els.captionsBtn, () => {
    cb.onToggleCaptions(!state.captionsEnabled);
  });
  bindPress(els.muteBtn, () => {
    cb.onToggleMute();
  });
  bindPress(els.albumBtn, () => {
    cb.onOpenAlbum();
    openAlbum(true);
  });
  bindPress(els.orderListen, () => cb.onReplay());
  bindPress(els.hintBtn, () => cb.onHint());
  bindPress(els.serveBtn, () => cb.onServe());
  bindPress(els.celebClose, () => cb.onNextGuest());

  ui.addEventListener('click', (e) => {
    const closer = e.target.closest('[data-action="close-album"]');
    if (closer && state.albumOpen) {
      e.stopPropagation();
      cb.onCloseAlbum();
      closeAlbum(true);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.target.closest('dialog')) {
      if (state.albumOpen) {
        cb.onCloseAlbum();
        closeAlbum(true);
      } else if (!els.celebration.hidden) {
        cb.onNextGuest();
      }
    }
  });

  /* ---------- 渲染：HUD ---------- */
  function setLighting(mode) {
    state.lighting = mode === 'dusk' ? 'dusk' : 'day';
    ui.setAttribute('data-lighting', state.lighting);
    els.lightBtn.innerHTML = state.lighting === 'dusk' ? ICON.moon : ICON.sun;
    els.lightBtn.setAttribute('aria-pressed', String(state.lighting === 'dusk'));
    els.lightBtn.title = state.lighting === 'dusk' ? 'Afternoon' : 'Dusk';
  }

  function setCoins(n) {
    const next = Math.max(0, Math.floor(Number(n) || 0));
    if (next !== state.coins) {
      els.coinBadge.classList.remove('is-pop');
      void els.coinBadge.offsetWidth;
      els.coinBadge.classList.add('is-pop');
    }
    state.coins = next;
    els.coinNum.textContent = String(next);
    els.coinNum.classList.toggle('is-long', next > 999);
  }

  function setCaptionsEnabled(enabled) {
    state.captionsEnabled = Boolean(enabled);
    els.captionsBtn.classList.toggle('is-off', !state.captionsEnabled);
    els.captionsBtn.setAttribute('aria-pressed', String(state.captionsEnabled));
    renderCaption();
    renderOrder();
  }

  function setMuted(muted) {
    state.muted = Boolean(muted);
    els.muteBtn.classList.toggle('is-off', state.muted);
    els.muteBtn.setAttribute('aria-pressed', String(!state.muted));
  }

  function renderCaption() {
    const show = state.captionsEnabled && Boolean(state.captionText);
    els.caption.hidden = !show;
    if (show) renderVocabulary(els.caption, state.captionText, state.order);
  }

  function showCaption(text) {
    state.captionText = String(text ?? '').trim();
    renderCaption();
  }

  function showToast(text) {
    const msg = String(text ?? '').trim();
    if (!msg) {
      clearTimeout(state.toastTimer);
      els.toast.classList.remove('is-in');
      els.toast.hidden = true;
      return;
    }
    clearTimeout(state.toastTimer);
    renderVocabulary(els.toast, msg, state.order);
    els.toast.hidden = false;
    els.toast.classList.remove('is-in');
    void els.toast.offsetWidth;
    els.toast.classList.add('is-in');
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-in');
      setTimeout(() => { els.toast.hidden = true; }, 320);
    }, 2400);
  }

  /* ---------- 渲染：订单气泡与客人气泡 ---------- */
  function renderOrder() {
    const o = state.order;
    els.viewBtn.hidden = !o.active && !o.courtyard;
    els.viewBtn.classList.toggle('is-resume', !!o.courtyard);
    els.viewBtn.querySelector('span').textContent = o.courtyard ? '返回备餐台' : '返回庭院';
    els.order.hidden = !o.active;
    els.lightBtn.hidden = o.active;
    ui.classList.toggle("is-ordering", o.active);
    els.hintBtn.disabled = !o.active;
    els.serveBtn.disabled = !o.active;
    els.serveBtn.classList.toggle('is-ready', Boolean(o.active && o.canServe));
    els.hintBtn.classList.toggle('is-guided', (o.hintLevel || 0) >= 2);

    if (!o.active) return;

    const sp = state.speechSpecies || 'bear';
    els.orderName.textContent = SPECIES_LABEL[sp] || 'Friend';
    // 默认听力模式不显示英文订单句，仅声波条与重听提示；字幕开启后才展示正文
    const showText = state.captionsEnabled && Boolean(state.orderText);
    els.order.classList.toggle('has-text', showText);
    els.orderText.hidden = !showText;
    els.orderListenHint.hidden = showText;
    els.order.classList.toggle('is-long', o.itemIds.length > 2);
    renderVocabulary(els.orderText, showText ? state.orderText : '', o);

    // 开字幕时直接在原句里标示进度，避免重复列出同一组词。
    const showCapsules = !showText && o.hintLevel >= 2 && o.itemIds.length > 0;
    els.order.classList.toggle('has-hints', showCapsules);
    els.orderCapsules.hidden = !showCapsules;
    if (showCapsules) {
      const tray = new Set(o.trayIds || []);
      els.orderCapsules.innerHTML = o.itemIds.map((id) => {
        const got = tray.has(id);
        return `<span class="onsen-capsule${got ? ' is-got' : ''}${(o.hintLevel || 0) >= 3 && !got ? ' is-glow' : ''}">
          ${itemGlyph(id)}<span>${escapeHTML(ITEM_EN[id] || id)}</span>${got ? ICON.check : ''}
        </span>`;
      }).join('');
    }
  }

  function setOrderState(next = {}) {
    state.order = {
      active: Boolean(next.active),
      courtyard: Boolean(next.courtyard),
      itemIds: Array.isArray(next.itemIds) ? next.itemIds.slice() : [],
      trayIds: Array.isArray(next.trayIds) ? next.trayIds.slice() : [],
      hintLevel: Number(next.hintLevel) || 0,
      canServe: Boolean(next.canServe),
    };
    if (next.species) state.speechSpecies = next.species;
    if (!state.order.active) {
      state.orderText = '';
    } else if (typeof next.orderText === 'string' && next.orderText.trim()) {
      state.orderText = next.orderText.trim();
    } else {
      state.orderText = fallbackOrderText(state.order.itemIds);
    }
    renderOrder();
  }

  // 客人气泡仅承载 "One more, please." / "Bye bye!" / "Yay! Thank you!" 等短句；
  // 绝不写入订单正文，完整订单句只由 setOrderState 的 orderText 提供。
  function showSpeechBubble(text, species) {
    const msg = String(text ?? '').trim();
    if (!msg) return;
    if (species) state.speechSpecies = species;

    const key = normalizeSentence(msg);
    const wordCount = key ? key.split(' ').length : 0;
    const isShortPhrase = wordCount <= 5 && msg.length <= 34;

    if (!isShortPhrase || (state.orderText && key === normalizeSentence(state.orderText))) {
      hideSpeechBubble();
      return;
    }

    state.speechText = msg;
    els.speechAvatar.innerHTML = animalSticker(state.speechSpecies, 0);
    els.speechText.textContent = msg;
    els.speech.hidden = false;
  }

  function hideSpeechBubble() {
    state.speechText = '';
    els.speech.hidden = true;
  }

  /* ---------- 渲染：物品悬浮标签 ---------- */
  function showItemLabel(text, x, y) {
    const label = String(text ?? '').trim();
    if (!label) return;
    const w = rootEl.clientWidth || 720;
    const h = rootEl.clientHeight || 1280;
    const px = Math.max(state.scale * 66, Math.min(w - state.scale * 66, Number(x) || 0));
    const py = Math.max(state.scale * 150, Math.min(h - state.scale * 130, Number(y) || 0));
    els.itemLabel.textContent = label;
    els.itemLabel.style.left = `${px}px`;
    els.itemLabel.style.top = `${py}px`;
    els.itemLabel.hidden = false;
  }

  function hideItemLabel() {
    els.itemLabel.hidden = true;
  }

  /* ---------- 纪念册 ---------- */
  function normalizeCollected(ids) {
    const list = Array.isArray(ids) ? ids : [];
    const seen = new Set();
    const out = [];
    list.forEach((raw) => {
      const def = stickerById(raw);
      if (def && !seen.has(def.id)) {
        seen.add(def.id);
        out.push(def.id);
      }
    });
    return out;
  }

  function pruneLayout() {
    const owned = new Set(state.collected);
    state.slotLayout = state.slotLayout.map((id) => (id && owned.has(id) ? id : null));
    const used = new Set(state.slotLayout.filter(Boolean));
    state.slotLayout = state.slotLayout.map((id) => {
      if (!id) return null;
      if (used.has(id)) {
        used.delete(id);
        return id;
      }
      return null;
    });
    writeSlotLayout(state.slotLayout);
  }

  function setStickers(collectedIds) {
    state.collected = normalizeCollected(collectedIds);
    pruneLayout();
    // 新获得的贴纸自动落入第一个空槽，孩子仍可自由拖放重新排版
    const placed = new Set(state.slotLayout.filter(Boolean));
    for (const id of state.collected) {
      if (placed.has(id)) continue;
      const empty = state.slotLayout.indexOf(null);
      if (empty === -1) break;
      state.slotLayout[empty] = id;
      placed.add(id);
    }
    writeSlotLayout(state.slotLayout);
    if (state.selectedSticker && !state.collected.includes(state.selectedSticker)) {
      state.selectedSticker = null;
    }
    if (state.albumOpen) renderAlbum();
  }

  function makeStickerNode(stickerId, place) {
    const def = stickerById(stickerId);
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'onsen-sticker';
    if (state.selectedSticker === stickerId) node.classList.add('is-selected');
    node.dataset.stickerId = stickerId;
    node.setAttribute('aria-label', def.label);
    node.title = def.label;
    node.innerHTML = `${animalSticker(def.species, def.variant)}<span class="onsen-sticker__name">${escapeHTML(def.label)}</span>`;
    node.addEventListener('pointerdown', (e) => startDrag(e, stickerId, place, node));
    return node;
  }

  function renderAlbum() {
    const placed = new Set(state.slotLayout.filter(Boolean));

    els.pages.forEach((page, pageIndex) => {
      const grid = page.querySelector('.onsen-page__grid');
      grid.innerHTML = '';
      for (let i = 0; i < SLOTS_PER_PAGE; i += 1) {
        const slotIndex = pageIndex * SLOTS_PER_PAGE + i;
        const id = state.slotLayout[slotIndex];
        const slot = document.createElement('div');
        slot.className = 'onsen-slot';
        slot.dataset.slotIndex = String(slotIndex);
        if (id) {
          slot.classList.add('is-filled');
          slot.appendChild(makeStickerNode(id, { type: 'slot', slotIndex }));
        } else {
          slot.classList.add('is-empty');
          slot.innerHTML = `<span class="onsen-slot__paw">${ICON.paw}</span>`;
          slot.addEventListener('click', () => {
            if (state.selectedSticker) dropSticker(state.selectedSticker, slotIndex);
          });
        }
        grid.appendChild(slot);
      }
    });

    const unplaced = state.collected.filter((id) => !placed.has(id));
    els.trayList.innerHTML = '';
    els.trayHint.textContent = unplaced.length
      ? 'Tap a sticker, then tap an empty slot'
      : 'Tap a sticker to move it to another slot';
    if (!unplaced.length && !state.collected.length) {
      els.trayHint.textContent = 'Serve guests to collect animal stickers';
    }
    unplaced.forEach((id) => els.trayList.appendChild(makeStickerNode(id, { type: 'tray' })));
  }

  function dropSticker(stickerId, slotIndex) {
    const id = stickerById(stickerId)?.id;
    if (!id || !state.collected.includes(id)) return false;
    const target = Number(slotIndex);
    if (!Number.isInteger(target) || target < 0 || target >= SLOT_COUNT) return false;

    if (state.slotLayout[target] && state.slotLayout[target] !== id) return false;
    const from = state.slotLayout.indexOf(id);
    if (from !== -1) state.slotLayout[from] = null;

    state.slotLayout[target] = id;
    state.selectedSticker = null;
    writeSlotLayout(state.slotLayout);
    cb.onStickerDrop(id, target);
    renderAlbum();
    return true;
  }

  // 触屏/鼠标统一拖放 + 轻触选中（儿童友好双通道）
  function startDrag(e, stickerId, place, node) {
    if (state.albumOpen === false || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    const def = stickerById(stickerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const drag = {
      id: stickerId,
      place,
      node,
      pointerId: e.pointerId,
      startX,
      startY,
      active: false,
      ghost: null,
      hoverSlot: null,
      art: animalSticker(def.species, def.variant),
    };
    state.drag = drag;

    const move = (ev) => {
      if (ev.pointerId !== drag.pointerId) return;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!drag.active && dist > 7) {
        drag.active = true;
        const ghost = document.createElement('div');
        ghost.className = 'onsen-drag-ghost';
        ghost.innerHTML = drag.art;
        els.dragLayer.appendChild(ghost);
        drag.ghost = ghost;
        node.classList.add('is-dragging');
      }
      if (drag.active && drag.ghost) {
        const r = rootEl.getBoundingClientRect();
        drag.ghost.style.left = `${ev.clientX - r.left}px`;
        drag.ghost.style.top = `${ev.clientY - r.top}px`;
        const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.onsen-slot');
        if (drag.hoverSlot && drag.hoverSlot !== under) drag.hoverSlot.classList.remove('is-hover');
        drag.hoverSlot = under && under.classList.contains('is-empty') ? under : null;
        if (drag.hoverSlot) drag.hoverSlot.classList.add('is-hover');
      }
    };

    const finish = (ev) => {
      if (ev.pointerId !== drag.pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      if (drag.ghost) drag.ghost.remove();
      if (drag.hoverSlot) drag.hoverSlot.classList.remove('is-hover');
      node.classList.remove('is-dragging');

      if (drag.active) {
        const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.onsen-slot');
        if (target && target.classList.contains('is-empty')) {
          dropSticker(drag.id, Number(target.dataset.slotIndex));
        }
      } else {
        // 轻触：选中后点空槽位即可放置
        state.selectedSticker = state.selectedSticker === drag.id ? null : drag.id;
        renderAlbum();
      }
      state.drag = null;
    };

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  }

  function openAlbum(internal = false) {
    if (state.albumOpen) return;
    state.albumOpen = true;
    els.album.hidden = false;
    renderAlbum();
    els.albumShell.classList.remove('is-in');
    void els.albumShell.offsetWidth;
    els.albumShell.classList.add('is-in');
    if (!internal) cb.onOpenAlbum();
  }

  function closeAlbum(internal = false) {
    if (!state.albumOpen) return;
    state.albumOpen = false;
    state.selectedSticker = null;
    els.album.hidden = true;
    if (!internal) cb.onCloseAlbum();
  }

  function isAlbumOpen() {
    return state.albumOpen;
  }

  /* ---------- 完成整单庆祝 ---------- */
  function spawnParticles() {
    els.particles.innerHTML = '';
    state.particlesList = [];
    const w = rootEl.clientWidth || 720;
    const h = rootEl.clientHeight || 1280;
    const colors = ['#F6EBD7', '#F3C93F', '#8DA86F', '#C96E4C', '#EFA99B', '#FFD79A'];
    for (let i = 0; i < 28; i += 1) {
      const isStar = i % 3 === 0;
      const el = document.createElement('span');
      el.className = `onsen-petal${isStar ? ' onsen-petal--star' : ''}`;
      el.style.background = colors[i % colors.length];
      el.style.width = `${state.scale * (isStar ? 11 : 13)}px`;
      el.style.height = `${state.scale * (isStar ? 11 : 9)}px`;
      const px = (0.06 + Math.random() * 0.88) * w;
      const py = (-0.08 + Math.random() * 0.42) * h;
      const rot = Math.random() * 360;
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
      els.particles.appendChild(el);
      state.particlesList.push({
        el,
        x: px,
        y: py,
        vx: (Math.random() - 0.5) * state.scale * 26,
        vy: state.scale * (55 + Math.random() * 75),
        rot,
        vrot: (Math.random() - 0.5) * 140,
        sway: Math.random() * Math.PI * 2,
        alpha: 1,
      });
    }
  }

  function showCelebration(species, stickerId) {
    hideCelebration();
    const def = stickerById(stickerId) || stickerById(`${species || 'bear'}-1`);
    els.celebSticker.innerHTML = animalSticker(def.species, def.variant);
    els.celebSub.textContent = `Thank you, ${SPECIES_LABEL[def.species] || 'friend'}!`;
    els.celebTitle.textContent = 'New Sticker!';
    els.celebration.hidden = false;
    els.celebration.classList.remove('is-in');
    void els.celebration.offsetWidth;
    els.celebration.classList.add('is-in');
    els.coinBadge.classList.remove('is-pop');
    void els.coinBadge.offsetWidth;
    els.coinBadge.classList.add('is-pop');
    spawnParticles();

  }

  function hideCelebration() {
    els.celebration.hidden = true;
    els.celebration.classList.remove('is-in');
    els.particles.innerHTML = '';
    state.particlesList = [];
  }

  /* ---------- 动画帧 ---------- */
  function update(dt) {
    let step = Number(dt) || 0;
    if (step > 10) step /= 1000; // 兼容毫秒传入
    state.elapsed += step;
    const t = state.elapsed;
    const floatAmp = state.scale;

    if (!els.order.hidden) {
      els.order.style.setProperty('--float', `${(Math.sin(t * 1.55) * 2.6 * floatAmp).toFixed(2)}px`);
    }
    if (!els.speech.hidden) {
      els.speech.style.setProperty('--float', `${(Math.sin(t * 1.9 + 1.1) * 3.2 * floatAmp).toFixed(2)}px`);
    }
    if (!els.itemLabel.hidden) {
      els.itemLabel.style.setProperty('--float', `${(Math.sin(t * 2.2) * 2.2 * floatAmp).toFixed(2)}px`);
    }

    if (!els.celebration.hidden && state.particlesList.length) {
      const w = rootEl.clientWidth || 720;
      const h = rootEl.clientHeight || 1280;
      state.particlesList.forEach((p) => {
        p.sway += step * 1.7;
        p.x += (p.vx + Math.sin(p.sway) * state.scale * 16) * step;
        p.y += p.vy * step;
        p.rot += p.vrot * step;
        if (p.y > h * 0.92) p.alpha = Math.max(0, p.alpha - step * 2.4);
        p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${p.rot.toFixed(1)}deg)`;
        p.el.style.opacity = p.alpha.toFixed(2);
      });
    }
  }

  return {
    setLighting,
    setCoins,
    setOrderState,
    showSpeechBubble,
    hideSpeechBubble,
    showCaption,
    setCaptionsEnabled,
    setMuted,
    showToast,
    setStickers,
    openAlbum: () => openAlbum(true),
    closeAlbum: () => closeAlbum(true),
    isAlbumOpen,
    showCelebration,
    hideCelebration,
    showItemLabel,
    hideItemLabel,
    update,
  };
}
