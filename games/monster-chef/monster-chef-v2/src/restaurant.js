/* ==========================================================================
   怪兽餐厅 v2 — 正面平视横向滑动餐厅全景
   无 45° 斜视 / 等距 / 俯视；只把「来客」与左右箭头做成可点对象
   ========================================================================== */
import { scenePanoramaSvg, monsterSvg, foodSvg, iconSvg } from './art.js';

const GUEST_SPOTS = [
  { x: 800,  y: 258 }, { x: 1010, y: 258 }, { x: 1220, y: 258 },
  { x: 1430, y: 258 }, { x: 1640, y: 262 },
];

export function createRestaurant(container, callbacks = {}) {
  let state = null;
  let pan = 0.3;
  let dragging = false, dragStartX = 0, panStart = 0, moved = false;
  let destroyed = false;
  const listeners = [];

  const root = document.createElement('div');
  root.className = 'mc-scene mc-restaurant';
  root.innerHTML = `
    <div class="mc-pano-viewport" data-testid="pano-viewport">
      <div class="mc-pano-track" data-testid="pano-track">
        <div class="mc-pano-svg"></div>
        <div class="mc-guest-layer"></div>
      </div>
    </div>
    <button class="mc-pan-arrow mc-pan-arrow--left" data-testid="pan-left" aria-label="向左浏览">${iconSvg('back')}</button>
    <button class="mc-pan-arrow mc-pan-arrow--right" data-testid="pan-right" aria-label="向右浏览">${iconSvg('right')}</button>
  `;
  container.appendChild(root);

  const viewport = root.querySelector('.mc-pano-viewport');
  const track = root.querySelector('.mc-pano-track');
  const svgBox = root.querySelector('.mc-pano-svg');
  const guestLayer = root.querySelector('.mc-guest-layer');
  const btnLeft = root.querySelector('.mc-pan-arrow--left');
  const btnRight = root.querySelector('.mc-pan-arrow--right');

  function on(el, ev, fn, opts) { el.addEventListener(ev, fn, opts); listeners.push([el, ev, fn, opts]); }

  function maxOffset() {
    const scale = track.clientHeight / 900;
    const panoW = 2400 * scale;
    return Math.max(0, panoW - viewport.clientWidth);
  }
  function applyPan() {
    const max = maxOffset();
    const x = -pan * max;
    track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    const scale = track.clientHeight / 900;
    track.style.setProperty('--pano-scale', `${scale.toFixed(4)}px`);
    // 轨道宽度与全景 2400 单位严格同源，避免 slice 裁切导致背景与客人错位
    track.style.width = `${(2400 * scale).toFixed(1)}px`;
    btnLeft.style.opacity = pan <= 0.01 ? '0.35' : '1';
    btnRight.style.opacity = pan >= 0.99 ? '0.35' : '1';
  }
  function setPan(ratio) {
    pan = Math.max(0, Math.min(1, Number(ratio) || 0));
    applyPan();
    if (callbacks.onPan) callbacks.onPan(pan);
  }
  function nudge(delta) { setPan(pan + delta); }

  on(btnLeft, 'click', () => { nudge(-0.3); callbacks.onAction && callbacks.onAction('pan'); });
  on(btnRight, 'click', () => { nudge(0.3); callbacks.onAction && callbacks.onAction('pan'); });

  on(viewport, 'pointerdown', (e) => {
    if (e.button != null && e.button !== 0) return;
    if (e.target.closest('.mc-guest')) return;
    dragging = true; moved = false;
    dragStartX = e.clientX; panStart = pan;
    viewport.classList.add('is-dragging');
    try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
  });
  on(viewport, 'pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 6) moved = true;
    const max = maxOffset();
    if (max > 0) {
      pan = Math.max(0, Math.min(1, panStart - dx / max));
      applyPan();
    }
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    viewport.classList.remove('is-dragging');
    try { viewport.releasePointerCapture(e.pointerId); } catch (_) {}
    if (moved && callbacks.onPan) callbacks.onPan(pan);
  }
  on(viewport, 'pointerup', endDrag);
  on(viewport, 'pointercancel', endDrag);

  function render(next) {
    state = next || {};
    const branch = (Array.isArray(state.branches) && state.branches.find(b => b.id === state.branchId)) || null;
    svgBox.dataset.theme = state.theme || (branch && branch.theme !== 'main' ? branch.theme : '') || '';
    svgBox.innerHTML = scenePanoramaSvg(state);
    const guests = Array.isArray(state.guests) ? state.guests : [];
    const firstWaiting = guests.find(g => g.state !== 'done');
    guestLayer.innerHTML = '';
    guests.slice(0, GUEST_SPOTS.length).forEach((g, i) => {
      const spot = GUEST_SPOTS[i];
      const done = g.state === 'done';
      const featured = !done && g === firstWaiting;
      const mood = done ? 'chew' : 'happy';
      const btn = document.createElement('button');
      btn.className = `mc-guest ${done ? 'is-done' : featured ? 'is-ready is-featured' : 'is-queued'}`;
      btn.dataset.guestId = g.guestId;
      btn.dataset.orderId = g.orderId || '';
      btn.dataset.testid = `guest-${g.guestId}`;
      btn.style.left = `calc(${spot.x} * var(--pano-scale))`;
      btn.style.top = `calc(${spot.y} * var(--pano-scale))`;
      const dishArt = `<svg viewBox="0 0 120 120" width="100%" height="100%">${foodSvg(g.dish || 'pancake').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;
      const bubble = done ? '' : featured
        ? `<div class="mc-guest__bubble"><span class="mc-guest__expr">${g.expression || ''}</span><span class="mc-guest__dish">${dishArt}</span></div>`
        : `<div class="mc-guest__badge" aria-label="排队中">${dishArt}</div>`;
      btn.setAttribute('aria-label', `${g.guestName || '小怪兽'}的订单`);
      btn.innerHTML = `${bubble}
        <div class="mc-guest__body">${monsterSvg(g.guestId, mood)}</div>`;
      on(btn, 'click', (e) => {
        e.stopPropagation();
        if (done) {
          callbacks.onAction && callbacks.onAction('guestDone');
          return;
        }
        // 餐厅横滑期间不接单
        if (moved) { moved = false; return; }
        callbacks.onGuest && callbacks.onGuest(g.guestId, g.orderId);
      });
      guestLayer.appendChild(btn);
    });
    if (typeof state.pan === 'number') pan = state.pan;
    applyPan();
  }

  function getGuestPoint(guestId) {
    const el = guestLayer.querySelector(`[data-guest-id="${guestId}"]`);
    if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  on(window, 'resize', applyPan);
  // 首次渲染后定位到点单柜台，让客人一眼可见
  function focusCounter() { setPan(0.35); }

  return {
    render, setPan, focusCounter, getGuestPoint,
    show() { root.classList.remove('mc-hidden'); applyPan(); },
    hide() { root.classList.add('mc-hidden'); },
    destroy() {
      destroyed = true;
      listeners.forEach(([el, ev, fn, opts]) => el.removeEventListener(ev, fn, opts));
      listeners.length = 0;
      root.remove();
    },
  };
}
