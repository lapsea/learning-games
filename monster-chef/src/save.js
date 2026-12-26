/* ==========================================================================
   怪兽餐厅 v2 — 版本化本地存档（与旧版 monsterChefSaveV1 完全分离）
   ========================================================================== */
import { DEFAULT_PARENT, sanitizeParent } from './math.js';

export const SAVE_KEY = 'monsterChefV2Save';
const VERSION = 2;
let memorySave = null;

export function storageAvailable() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const k = '__mcv2_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch (_) { return false; }
}

export function defaultSave() {
  return {
    version: VERSION,
    coins: 0,
    day: 1,
    orderIndex: 0,       // 当日已完成单数
    dayEarned: 0,
    activeOrder: null,   // 未完成订单（含 question 与进度）
    guests: [],          // 当日客人列表 [{id, orderId, guestId, state}]
    dayOrders: {},       // 当日完整订单，保证刷新后题目一致
    decor: [],           // [{id, slot, paid}]
    decorStore: [],      // 已买但收回仓库的 [{id}]
    staff: [],           // [{id, assigned}]
    equipment: [],       // [id]
    recipes: ['pancake'],
    branches: [{ id:'main', name:'怪兽小馆', theme:'main', unlocked:true }],
    branchId: 'main',
    branchProgress: {},    // 每个分店独立的营业日与订单进度
    theme: null,         // 当前主题活动 id
    eventDay: 0,         // 上次举办活动的游戏日
    eventStage: null,    // { eventId, completed:0..3, opened:false }
    parent: sanitizeParent(DEFAULT_PARENT),
    tracker: null,
    sound: { sfx:true, voice:true },
    pan: 0.25,
    seenIntro: false,
    updatedAt: Date.now(),
  };
}

export function loadSave() {
  const base = defaultSave();
  let raw = null;
  try {
    raw = storageAvailable() ? window.localStorage.getItem(SAVE_KEY) : memorySave;
  } catch (_) { raw = memorySave; }
  if (!raw) return base;
  try {
    const d = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!d || typeof d !== 'object' || Number(d.version) !== VERSION) return base;
    const merged = Object.assign(base, d);
    merged.parent = sanitizeParent(d.parent);
    merged.sound = Object.assign({ sfx:true, voice:true }, d.sound || {});
    if (!Array.isArray(merged.guests)) merged.guests = [];
    if (!merged.dayOrders || typeof merged.dayOrders !== 'object' || Array.isArray(merged.dayOrders)) merged.dayOrders = {};
    if (!Array.isArray(merged.decor)) merged.decor = [];
    if (!Array.isArray(merged.staff)) merged.staff = [];
    if (!Array.isArray(merged.equipment)) merged.equipment = [];
    if (!Array.isArray(merged.recipes) || !merged.recipes.length) merged.recipes = ['pancake'];
    if (!Array.isArray(merged.branches) || !merged.branches.length) merged.branches = base.branches;
    if (!merged.branchProgress || typeof merged.branchProgress !== 'object' || Array.isArray(merged.branchProgress)) merged.branchProgress = {};
    merged.coins = Math.max(0, Math.round(Number(merged.coins) || 0));
    merged.day = Math.max(1, Math.round(Number(merged.day) || 1));
    merged.orderIndex = Math.max(0, Math.round(Number(merged.orderIndex) || 0));
    return merged;
  } catch (_) { return base; }
}

export function writeSave(data) {
  const payload = Object.assign({}, data, { version:VERSION, updatedAt:Date.now() });
  memorySave = payload;
  try {
    if (!storageAvailable()) return false;
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (_) { return false; }
}

export function clearSave() {
  memorySave = null;
  try { if (storageAvailable()) window.localStorage.removeItem(SAVE_KEY); } catch (_) {}
}
