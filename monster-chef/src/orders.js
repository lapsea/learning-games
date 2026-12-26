/* ==========================================================================
   怪兽餐厅 v2 — 题目 → 餐厅订单与当日客人队列
   主题与角色不绑定知识点；家长关闭的题型绝不出现在普通或活动订单中
   ========================================================================== */
import { MONSTERS, DISHES } from './art.js';
import { CATEGORY_META, makeQuestion, pickCategory, sanitizeParent } from './math.js';

const GUEST_IDS = Object.keys(MONSTERS);
let _oid = 0;
function nextId(prefix) { _oid += 1; return `${prefix}-${Date.now().toString(36)}-${_oid}`; }

export const EVENTS = {
  birthday: { id:'birthday', name:'生日宴',   color:'#FF7A59', voice:'今天是生日宴！给小寿星准备三道特别的点心吧。', finale:'生日宴开席啦，大家一起吹蜡烛！', branch:{ id:'dessert', name:'甜品屋', theme:'dessert' } },
  festival: { id:'festival', name:'美食节',   color:'#FFD166', voice:'美食节开始啦，来了好多馋嘴的客人！',           finale:'美食节圆满成功，餐厅更热闹了！',   branch:{ id:'pizza',   name:'披萨坊', theme:'pizza' } },
  party:    { id:'party',    name:'怪兽派对', color:'#B39DDB', voice:'怪兽派对要开场了，快准备派对点心！',           finale:'怪兽派对嗨起来，新分店开张咯！',   branch:{ id:'party',   name:'星光店', theme:'party' } },
};
export const EVENT_ORDER = ['birthday','festival','party'];

export function eventForDay(day) {
  if (!day || day % 3 !== 0) return null;
  return EVENT_ORDER[Math.floor((day / 3 - 1) % EVENT_ORDER.length)];
}

export function buildOrder(question, ctx = {}) {
  const guestId = ctx.guestId || GUEST_IDS[Math.floor(Math.random() * GUEST_IDS.length)];
  const m = MONSTERS[guestId] || MONSTERS.munch;
  const unlocked = Array.isArray(ctx.recipes) && ctx.recipes.length ? ctx.recipes : ['pancake'];
  const allowed = DISHES.filter(d => unlocked.includes(d.id));
  const pool = allowed.length ? allowed : [DISHES[0]];
  let dish = pool.find(d => d.id === (ctx.dish || question.dish));
  if (!dish) dish = pool[Math.floor(Math.random() * pool.length)];
  const meta = CATEGORY_META[question.category] || CATEGORY_META.addsub;
  return {
    id: ctx.id || nextId('ord'),
    question,
    guestId: m.id,
    guestName: m.name,
    dish: dish.id,
    title: meta.short,
    expression: question.expression,
    voice: question.voice,
    workspace: question.workspace,
    answerType: question.answerType,
    reward: 10,
    eventTag: ctx.eventTag || null,
    branchId: ctx.branchId || 'main',
    guestMood: 'happy',
  };
}

/** 生成一个游戏日的 5 笔订单；主题活动日最后 3 单带 eventTag */
export function buildDayOrders(ctx = {}) {
  const parent = sanitizeParent(ctx.parent);
  const tracker = ctx.tracker;
  const day = Number(ctx.day) || 1;
  const event = eventForDay(day);
  const from = Number(ctx.fromIndex) || 0;
  const total = 5;
  const out = [];
  // 打乱客人顺序，避免同一只连着出现
  const pool = GUEST_IDS.slice().sort(() => Math.random() - 0.5);
  for (let i = from; i < total; i++) {
    const cat = pickCategory(parent, tracker);
    const level = tracker ? tracker.levelOf(cat) : 1;
    const q = makeQuestion(cat, parent, level);
    const isEvent = event && i >= 2;
    if (tracker) tracker.noteCategory(cat);
    out.push(buildOrder(q, {
      guestId: pool[i % pool.length],
      eventTag: isEvent ? event : null,
      branchId: ctx.branchId || 'main',
      recipes: ctx.recipes,
    }));
  }
  return out;
}
