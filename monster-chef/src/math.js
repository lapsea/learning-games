/* ==========================================================================
   怪兽餐厅 · 小小厨师 — 八类数学引擎 + 家长范围 + 分类自适应难度
   契约见 docs/ARCHITECTURE.md。所有金额单位为整数分，时间为 24 小时制整数。
   ========================================================================== */

export const CATEGORIES = ['addsub','muldiv','mixed','fraction','money','time','compare','shape'];

export const CATEGORY_META = {
  addsub:   { name:'100以内加减法', short:'加减法',   workspace:'ingredients', voiceHint:'把两堆莓果合起来，算一算一共多少，填在问号上。' },
  muldiv:   { name:'乘除法',       short:'乘除法',   workspace:'plates',      voiceHint:'每盘放一样多，数一数一共需要多少，再填数。' },
  mixed:    { name:'混合与填空',   short:'混合填空', workspace:'bake',        voiceHint:'先算前面的，再算后面的，把答案填进空位。' },
  fraction: { name:'分数启蒙',     short:'分蛋糕',   workspace:'cake',        voiceHint:'先选切成几等分，再取走客人要的份数。' },
  money:    { name:'人民币计算',   short:'找零钱',   workspace:'register',    voiceHint:'看看收了多少、餐费多少，把正好够找零的钱币放进托盘。' },
  time:     { name:'时间认知',     short:'烤炉钟',   workspace:'oven',        voiceHint:'拨动指针，把钟调到点心出炉的时间。' },
  compare:  { name:'比较与均分',   short:'比一比',   workspace:'share',       voiceHint:'比一比哪边多，选对符号；分一分，让每位客人一样多。' },
  shape:    { name:'图形与规律',   short:'拼一拼',   workspace:'puzzle',      voiceHint:'看一看花纹的规律，补齐接下来一块；或者把图形拼进方框。' },
};

export const DEFAULT_PARENT = {
  grade: 2,
  enabled: Object.fromEntries(CATEGORIES.map(c => [c, true])),
  maxNumber: 100,
  carryBorrow: true,
  multMax: 9,
  divideMax: 9,
  denominators: [2, 3, 4],
  moneyUnit: 'yuan',
  clockStep: 5,
};

const GRADE_PRESETS = {
  1: { maxNumber: 20,  carryBorrow: false, multMax: 5, divideMax: 5, denominators: [2, 4],   clockStep: 5,  moneyUnit: 'yuan', enabled: Object.fromEntries(CATEGORIES.map(c => [c, c !== 'mixed'])) },
  2: { maxNumber: 100, carryBorrow: true,  multMax: 9, divideMax: 9, denominators: [2, 3, 4], clockStep: 5,  moneyUnit: 'yuan', enabled: Object.fromEntries(CATEGORIES.map(c => [c, true])) },
  3: { maxNumber: 100, carryBorrow: true,  multMax: 9, divideMax: 9, denominators: [2, 3, 4, 6], clockStep: 5, moneyUnit: 'yuan', enabled: Object.fromEntries(CATEGORIES.map(c => [c, true])) },
};
export { GRADE_PRESETS };

export function sanitizeParent(input) {
  const p = Object.assign({}, DEFAULT_PARENT, input || {});
  p.grade = [1,2,3].includes(Number(p.grade)) ? Number(p.grade) : 2;
  p.maxNumber = clamp(Math.round(Number(p.maxNumber) || 100), 10, 100);
  p.carryBorrow = Boolean(p.carryBorrow);
  p.multMax = clamp(Math.round(Number(p.multMax) || 9), 2, 9);
  p.divideMax = clamp(Math.round(Number(p.divideMax) || 9), 2, 9);
  let dens = Array.isArray(p.denominators) ? p.denominators.map(Number).filter(d => [2,3,4,6].includes(d)) : [];
  if (!dens.length) dens = [2,3,4];
  p.denominators = Array.from(new Set(dens)).sort((a,b)=>a-b);
  p.moneyUnit = p.moneyUnit === 'jiao' ? 'jiao' : 'yuan';
  p.clockStep = [5,15,30].includes(Number(p.clockStep)) ? Number(p.clockStep) : 5;
  const enabled = {};
  CATEGORIES.forEach(c => { enabled[c] = Boolean(input && input.enabled ? input.enabled[c] : true); });
  if (!CATEGORIES.some(c => enabled[c])) enabled.addsub = true;
  p.enabled = enabled;
  return p;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function ri(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function hasCarry(a, b) { return (a % 10) + (b % 10) >= 10; }
function uid(q) { return `${q.category}-${Date.now().toString(36)}-${Math.floor(Math.random()*1e6).toString(36)}`; }
function fmtTime(h, m) { return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`; }
function shortTime(h, m) { return `${h}:${String(m).padStart(2,'0')}`; }

/* L 形三格块在 2×2 方框中的四种旋转：单元格索引 r*2+c */
export const L_CELLS = [
  [[0,0],[0,1],[1,0]],  // rot0：缺右下(3)
  [[0,0],[0,1],[1,1]],  // rot1：缺左下(2)
  [[1,0],[1,1],[0,1]],  // rot2：缺左上(0)
  [[0,0],[1,0],[1,1]],  // rot3：缺右上(1)
];
export function missingCorner(lRot) {
  const r = ((Number(lRot) % 4) + 4) % 4;
  const used = new Set(L_CELLS[r].map(([row, col]) => row * 2 + col));
  for (let i = 0; i < 4; i++) if (!used.has(i)) return i;
  return 3;
}

const DISH_CYCLE = ['pancake','cake','pizza','muffin','donut','icecream'];
const PATTERN_FOODS = ['berry','mushroom','jelly','carrot','crystal','marshmallow'];
function dishFor(rng) { return pick(rng, DISH_CYCLE); }

/* ==========================================================================
   出题：八类
   ========================================================================== */
function makeAddSub(parent, level, rng) {
  const cap = Math.min(parent.maxNumber, [12, 20, 50, 99, 100][level - 1] || 100);
  const maxB = Math.max(2, Math.min(cap - 1, Math.ceil(cap * (0.35 + level * 0.12))));
  const op = rng() < (level >= 3 ? 0.52 : 0.62) ? '+' : '-';
  let a, b, answer;
  if (op === '+') {
    for (let t = 0; t < 60; t++) {
      a = ri(rng, 2, cap - 2); b = ri(rng, 2, Math.min(maxB, cap - a));
      if (parent.carryBorrow || level <= 1 || !hasCarry(a, b)) break;
    }
    if (!parent.carryBorrow && hasCarry(a, b)) {
      // 家长关闭进位：退到不进位组合
      const onesA = ri(rng, 1, 8), onesB = ri(rng, 1, 9 - onesA);
      a = Math.min(cap - onesB, ri(rng, 0, Math.floor(cap/10)-1) * 10 + onesA);
      b = onesB;
    }
    answer = a + b;
  } else {
    for (let t = 0; t < 60; t++) {
      a = ri(rng, Math.max(4, Math.ceil(cap * 0.25)), cap);
      b = ri(rng, 2, Math.min(maxB, a - 1));
      if (parent.carryBorrow || level <= 1 || (a % 10) >= (b % 10)) break;
    }
    if (!parent.carryBorrow && (a % 10) < (b % 10)) {
      if (a % 10 === 0) a = Math.max(1, a - 1);
      b = ri(rng, 1, Math.min(a % 10, 9));
      if (b < 1) b = 1;
    }
    answer = a - b;
  }
  const expr = `${a} ${op === '+' ? '+' : '−'} ${b} = ?`;
  const voice = op === '+'
    ? `盘里有${a}块星星莓，又送来${b}块，一共有几块？填好数字，再点上菜。`
    : `盘里有${a}块星星莓，客人吃掉${b}块，还剩几块？填好数字，再点上菜。`;
  return {
    category:'addsub', expression:expr, voice, dish:'pancake', workspace:'ingredients',
    answerType:'number', difficulty:level, answer,
    data:{ op, a, b, answer, food:'berry' },
  };
}

function makeMulDiv(parent, level, rng) {
  const cap = Math.min(parent.multMax, parent.divideMax, [3,5,7,9,9][level - 1] || 9);
  let groups = 2, perGroup = 2;
  for (let t = 0; t < 60; t++) {
    groups = ri(rng, 2, Math.max(2, cap));
    perGroup = ri(rng, 2, Math.max(2, cap));
    if (groups * perGroup <= Math.max(4, parent.maxNumber)) break;
  }
  if (groups * perGroup > Math.max(4, parent.maxNumber)) { groups = 2; perGroup = 2; }
  const total = groups * perGroup;
  const isDiv = level >= 3 && rng() < 0.42;
  if (!isDiv) {
    return {
      category:'muldiv', expression:`${groups} × ${perGroup} = ?`,
      voice:`要装${groups}盘，每盘放${perGroup}块松饼，一共需要几块？摆好盘，再填总数。`,
      dish:'pancake', workspace:'plates', answerType:'number', difficulty:level, answer:total,
      data:{ op:'×', groups, perGroup, total, answer:total, food:'pancake_piece' },
    };
  }
  return {
    category:'muldiv', expression:`${total} ÷ ${groups} = ?`,
    voice:`${total}块松饼平均分到${groups}个盘子，每盘放几块？先分一分，再填数。`,
    dish:'pancake', workspace:'plates', answerType:'number', difficulty:level, answer:perGroup,
    data:{ op:'÷', groups, perGroup, total, answer:perGroup, food:'pancake_piece' },
  };
}

function makeMixed(parent, level, rng) {
  const cap = Math.min(parent.maxNumber, [12, 20, 50, 100, 100][level - 1] || 100);
  const allowMul = parent.enabled.muldiv;
  const kind = allowMul && level >= 3 ? (rng() < 0.65 ? 'expr' : 'blank') : 'blank';
  if (kind === 'expr') {
    let a = 2, b = 2, c = 1;
    for (let t = 0; t < 80; t++) {
      a = ri(rng, 2, Math.min(parent.multMax, 6));
      b = ri(rng, 2, Math.min(parent.multMax, 6));
      if (a * b <= cap - 1) break;
    }
    if (a * b > cap - 1) { a = 2; b = 2; }
    c = ri(rng, 1, Math.max(1, Math.min(18, cap - a * b)));
    const answer = a * b + c;
    return {
      category:'mixed', expression:`${a} × ${b} + ${c} = ?`,
      voice:`先烤${a}组，每组${b}块，再加${c}块散装点心，一共几块？`,
      dish:'muffin', workspace:'bake', answerType:'number', difficulty:level, answer,
      data:{ kind:'expr', a, b, c, answer, food:'muffin' },
    };
  }
  // 填空：a + ? = c 或 ? + b = c 或 a + b − c
  if (!allowMul && level >= 4 && rng() < 0.5) {
    const a = ri(rng, 3, Math.floor(cap * 0.45));
    const b = ri(rng, 2, Math.floor(cap * 0.35));
    const c = ri(rng, 1, Math.min(a + b - 1, Math.floor(cap * 0.3)));
    const answer = a + b - c;
    return {
      category:'mixed', expression:`${a} + ${b} − ${c} = ?`,
      voice:`先有${a}块，又加${b}块，客人拿走${c}块，还剩几块？`,
      dish:'muffin', workspace:'bake', answerType:'number', difficulty:level, answer,
      data:{ kind:'expr', a, b, c, answer, food:'muffin', chain:'addsub' },
    };
  }
  const total = ri(rng, Math.max(5, Math.floor(cap * 0.35)), cap);
  const part = ri(rng, 1, Math.max(2, Math.floor(total * 0.7)));
  const blankFirst = rng() < 0.3;
  const answer = total - part;
  const expression = blankFirst ? `? + ${part} = ${total}` : `${part} + ? = ${total}`;
  return {
    category:'mixed', expression,
    voice: blankFirst ? `还缺几块，加上${part}块就正好是${total}块？` : `已有${part}块，再添几块就正好是${total}块？`,
    dish:'muffin', workspace:'bake', answerType:'number', difficulty:level, answer,
    data:{ kind:'blank', a:blankFirst ? answer : part, b:blankFirst ? part : answer, c:total, answer, blankPos:blankFirst ? 'a' : 'b', food:'muffin' },
  };
}

function makeFraction(parent, level, rng) {
  const maxD = [2,3,4,4,6][level - 1] || 4;
  const dens = parent.denominators.filter(d => d <= maxD);
  const denominator = pick(rng, dens.length ? dens : parent.denominators);
  const numerator = ri(rng, 1, Math.max(1, denominator - 1));
  return {
    category:'fraction', expression:`取 ${numerator} / ${denominator}`,
    voice:`把整块蛋糕切成${denominator}份，取走其中${numerator}份。先等分，再点走要取的份数。`,
    dish:'cake', workspace:'cake', answerType:'slice', difficulty:level,
    answer:{ parts:denominator, selected:numerator },
    data:{ denominator, numerator, answer:{ parts:denominator, selected:numerator }, dish:'cake' },
  };
}

function makeMoney(parent, level, rng) {
  const unit = parent.moneyUnit === 'jiao' ? 10 : 100; // 每「1 元/1 角」对应的分数
  const maxYuan = [5, 10, 20, 30, 50][level - 1] || 50;
  const paidUnits = pick(rng, [maxYuan, Math.max(5, Math.round(maxYuan * 0.8)), Math.max(10, maxYuan)]);
  const maxChange = Math.max(1, Math.min(paidUnits - 1, [3, 5, 8, 12, 20][level - 1] || 20));
  const changeUnits = ri(rng, 1, maxChange);
  const costUnits = paidUnits - changeUnits;
  const u = unit === 10 ? '角' : '元';
  return {
    category:'money', expression:`${paidUnits}${u} − ${costUnits}${u} = ?`,
    voice:`客人付了${paidUnits}${u}，餐费${costUnits}${u}，找出刚刚好的零钱放进托盘，再点收钱。`,
    dish:'donut', workspace:'register', answerType:'coins', difficulty:level,
    answer:changeUnits,
    data:{
      paidCents: paidUnits * unit, costCents: costUnits * unit, changeCents: changeUnits * unit,
      unit, unitName:u, paidUnits, costUnits, changeUnits, coinOptions:[1,2,5,10], dish:'donut',
    },
  };
}

function makeTime(parent, level, rng) {
  const step = parent.clockStep;
  const startHour = ri(rng, 1, 11);
  const startMin = ri(rng, 0, Math.floor(60 / step) - 1) * step;
  const maxSteps = [1, 2, 4, 8, 12][level - 1] || 12;
  const deltaSteps = level === 1 && rng() < 0.5 ? 0 : ri(rng, 1, Math.max(1, Math.min(maxSteps, Math.floor(180 / step))));
  const deltaMin = deltaSteps * step;
  const total = startHour * 60 + startMin + deltaMin;
  const targetHour = Math.floor(total / 60) % 24;
  const targetMin = total % 60;
  const expression = deltaMin === 0 ? `把钟拨到 ${shortTime(startHour,startMin)}` : `${shortTime(startHour,startMin)} + ${deltaMin} 分 = ?`;
  const voice = deltaMin === 0
    ? `烤箱定在${startHour}点${startMin}分出炉，动手拨好钟面，再点定时。`
    : `现在${startHour}点${startMin}分，再烤${deltaMin}分钟，把钟拨到出炉时间。`;
  return {
    category:'time', expression, voice, dish:'pizza', workspace:'oven',
    answerType:'clock', difficulty:level, answer:{ hour:targetHour, minute:targetMin },
    data:{ startHour, startMin, deltaMin, targetHour, targetMin, step, dish:'pizza' },
  };
}

function makeCompare(parent, level, rng) {
  const cap = Math.min(parent.maxNumber, [10, 14, 18, 20, 20][level - 1] || 20);
  if (rng() < 0.55) {
    let left = ri(rng, 1, cap), right = ri(rng, 1, cap);
    // 控制等值比例约 20%
    if (rng() < 0.2) right = left;
    else if (left === right) right = clamp(right + (rng() < 0.5 ? -1 : 1), 1, cap);
    const answer = left > right ? '>' : left < right ? '<' : '=';
    return {
      category:'compare', expression:`${left} □ ${right}`,
      voice:`左边${left}块，右边${right}块，哪边多？点选中间的比较符号。`,
      dish:'cookie', workspace:'share', answerType:'compare', difficulty:level, answer,
      data:{ kind:'compare', left, right, answer, food:'cookie' },
    };
  }
  // 均分需要孩子逐块摆放：总数控制在 20 以内，避免几十次重复点击
  const shareCap = Math.min(cap, [10, 12, 16, 18, 20][level - 1] || 20);
  const groups = clamp(ri(rng, 2, Math.min(4, 1 + level)), 2, 4);
  const per = ri(rng, 2, Math.max(2, Math.floor(shareCap / groups)));
  const total = groups * per;
  return {
    category:'compare', expression:`${total} 分给 ${groups} 位`,
    voice:`${total}块曲奇平均分给${groups}位小怪兽，每盘放几块？让每盘一样多，没有剩下。`,
    dish:'cookie', workspace:'share', answerType:'share', difficulty:level,
    answer:{ counts:Array(groups).fill(per) },
    data:{ kind:'share', total, groups, answer:{ counts:Array(groups).fill(per) }, food:'cookie' },
  };
}

function makeShape(parent, level, rng) {
  if (level <= 2 ? rng() < 0.75 : rng() < 0.55) {
    // 规律续排：ABAB / AABB / ABCABC
    const n = level <= 2 ? 2 : 3;
    const pool = PATTERN_FOODS.slice();
    const seq = [];
    for (let i = 0; i < n; i++) {
      const f = pool.splice(Math.floor(rng()*pool.length), 1)[0];
      seq.push(f);
    }
    const period = n;
    const showLen = period * (level >= 4 ? 2 : 1) + ri(rng, 0, period - 1);
    const sequence = Array.from({length:showLen}, (_,i)=>seq[i%period]);
    const answer = seq[showLen % period];
    const options = [answer];
    const rest = PATTERN_FOODS.filter(f=>f!==answer).sort(() => rng() - 0.5);
    options.push(rest[0], rest[1]);
    options.sort(() => rng() - 0.5);
    return {
      category:'shape', expression:'补齐花纹',
      voice:'看一看水果排队的规律，选出接下来该放哪一个。',
      dish:'icecream', workspace:'puzzle', answerType:'puzzle', difficulty:level, answer,
      data:{ kind:'pattern', sequence, options, answer, period },
    };
  }
  // 图形拼合：L 形三格块 + 单格块拼满 2×2 方框（4 种等价摆法）
  const lRot = ri(rng, 0, 3);
  const missing = missingCorner(lRot); // 与 L_CELLS 严格同源
  return {
    category:'shape', expression:'拼成正方形',
    voice:'旋转小块，把方框拼满，四种摆法都算对。',
    dish:'pizza', workspace:'puzzle', answerType:'puzzle', difficulty:level,
    answer:{ lRot, dotPos:missing },
    data:{ kind:'compose', target:'square', pieces:[{id:'L',cells:3},{id:'dot',cells:1}], answer:{ lRot, dotPos:missing } },
  };
}

const MAKERS = {
  addsub: makeAddSub, muldiv: makeMulDiv, mixed: makeMixed, fraction: makeFraction,
  money: makeMoney, time: makeTime, compare: makeCompare, shape: makeShape,
};

/** 家长范围一致性断言：出题与家长设置变更时都使用同一把尺子 */
export function questionWithinParent(q, parentInput) {
  if (!q) return false;
  const p = sanitizeParent(parentInput);
  if (!p.enabled[q.category]) return false;
  const d = q.data || {};
  switch (q.category) {
    case 'addsub':
      return d.a <= p.maxNumber && d.b <= p.maxNumber && Number(q.answer) <= p.maxNumber
        && (p.carryBorrow || !(d.op === '+' ? hasCarry(d.a, d.b) : (d.a % 10) < (d.b % 10)));
    case 'muldiv':
      return d.groups <= p.multMax && d.perGroup <= p.multMax && d.total <= Math.max(4, p.maxNumber)
        && (d.op === '×' || d.groups <= p.divideMax);
    case 'mixed':
      return Number(q.answer) <= p.maxNumber
        && d.a <= p.maxNumber && d.b <= p.maxNumber && d.c <= p.maxNumber
        && !(d.kind === 'expr' && !d.chain && d.a * d.b > p.maxNumber);
    case 'fraction':
      return p.denominators.includes(Number(d.denominator));
    case 'money':
      return d.unit === (p.moneyUnit === 'jiao' ? 10 : 100);
    case 'time':
      return Number(d.deltaMin) % p.clockStep === 0 && Number(d.step) === p.clockStep;
    case 'compare':
      return d.kind === 'compare'
        ? (d.left <= p.maxNumber && d.right <= p.maxNumber)
        : (d.total <= p.maxNumber);
    case 'shape':
      return true;
    default:
      return false;
  }
}

export function makeQuestion(category, parentInput, level = 1, rng = Math.random) {
  const parent = sanitizeParent(parentInput);
  const cat = MAKERS[category] ? category : 'addsub';
  const lvl = clamp(Math.round(Number(level) || 1), 1, 5);
  let q = null;
  for (let t = 0; t < 30; t++) {
    const candidate = MAKERS[cat](parent, lvl, rng);
    if (questionWithinParent(candidate, parent)) { q = candidate; break; }
  }
  if (!q) {
    // 极端配置下的兜底：1 + 1，始终满足任何家长范围
    q = {
      category:'addsub', expression:'1 + 1 = ?', difficulty:1, answerType:'number', answer:2,
      voice:'盘里有1块星星莓，又送来1块，一共有几块？填好数字，再点上菜。',
      dish:'pancake', workspace:'ingredients', data:{ op:'+', a:1, b:1, answer:2, food:'berry' },
    };
  }
  q.id = uid(q);
  return q;
}

/* ==========================================================================
   判题：支持等价答案
   ========================================================================== */
export function validate(question, answer) {
  const q = question;
  const d = q.data || {};
  let correct = false;
  let feedback = '';

  switch (q.answerType) {
    case 'number': {
      const n = Number(answer);
      correct = Number.isFinite(n) && Math.abs(n - Number(q.answer)) < 1e-6;
      feedback = correct ? '完全正确！' : '再数一数实物，慢慢来，可以改。';
      break;
    }
    case 'slice': {
      const parts = Number(answer && answer.parts);
      const sel = answer && answer.selected;
      const count = Array.isArray(sel) ? sel.length : Number(sel);
      const distinct = Array.isArray(sel) ? new Set(sel).size : count;
      correct = parts === Number(d.denominator) && count === Number(d.numerator) && distinct === count;
      feedback = correct ? '切得又匀又准！' : (parts !== d.denominator ? '先沿虚线切成一样大的份数哦。' : '数一数需要取走几份，再点一下。');
      break;
    }
    case 'coins': {
      const unit = d.unit || 100;
      if (typeof answer === 'number') {
        correct = Number.isFinite(answer) && answer * unit === Number(d.changeCents);
      } else {
        const list = Array.isArray(answer) ? answer : (answer && Array.isArray(answer.coins) ? answer.coins : []);
        const sum = list.reduce((s, c) => s + Number(c), 0);
        correct = Number.isFinite(sum) && sum * unit === Number(d.changeCents)
          && list.every(c => (d.coinOptions || [1,2,5,10]).includes(Number(c)));
      }
      feedback = correct ? '找零刚刚好！' : '把钱币加起来看看，和要找的零钱一样多吗？';
      break;
    }
    case 'clock': {
      const h = Number(answer && answer.hour), m = Number(answer && answer.minute);
      correct = Number.isFinite(h) && Number.isFinite(m) && ((h * 60 + m) % 1440) === ((Number(d.targetHour) * 60 + Number(d.targetMin)) % 1440);
      feedback = correct ? '时间对准啦！' : '先拨分针，时针也会跟着动，再对照目标时间。';
      break;
    }
    case 'compare': {
      correct = String(answer) === String(q.answer);
      feedback = correct ? '比得真准！' : '看看两边一样多吗？再选一次符号。';
      break;
    }
    case 'share': {
      const counts = answer && Array.isArray(answer.counts) ? answer.counts.map(Number) : [];
      const expected = Number(d.total);
      correct = counts.length === Number(d.groups)
        && counts.every(c => Number.isInteger(c) && c >= 0)
        && counts.reduce((a,b)=>a+b,0) === expected
        && new Set(counts).size === 1 && counts[0] > 0;
      feedback = correct ? '每位客人分得一样多！' : '让每个盘子的数量一样多，而且刚好分完哦。';
      break;
    }
    case 'puzzle': {
      if (d.kind === 'pattern') {
        correct = String(answer) === String(q.answer);
        feedback = correct ? '规律找对啦！' : '看看前面重复的顺序，再选一块。';
      } else {
        // 等价摆法：L 块任意旋转后，单格块补在唯一缺口即算正确
        const a = answer || {};
        const lRot = ((Number(a.lRot) % 4) + 4) % 4;
        const dotPos = Number(a.dotPos);
        const validDot = missingCorner(lRot);
        correct = Number.isInteger(dotPos) && dotPos === validDot;
        feedback = correct ? '拼得满满当当！' : '转一转长块，再把小方块放进空着的角落。';
      }
      break;
    }
    default:
      correct = false; feedback = '再试一次吧。';
  }
  return { correct, feedback, expected:q.answer };
}

/* ==========================================================================
   自适应难度追踪器（每类独立记录最近 5 次）
   ========================================================================== */
export function createTracker(initial = null) {
  const state = {
    levels: Object.fromEntries(CATEGORIES.map(c => [c, 1])),
    history: Object.fromEntries(CATEGORIES.map(c => [c, []])),
    recent: [],
    seen: Object.fromEntries(CATEGORIES.map(c => [c, 0])),
  };
  if (initial && typeof initial === 'object') {
    CATEGORIES.forEach(c => {
      if (Number.isFinite(Number(initial.levels && initial.levels[c]))) state.levels[c] = clamp(Math.round(Number(initial.levels[c])), 1, 5);
      if (Array.isArray(initial.history && initial.history[c])) state.history[c] = initial.history[c].slice(-5).map(e => ({
        firstCorrect: Boolean(e.firstCorrect), usedHint: Boolean(e.usedHint),
        durationMs: clamp(Number(e.durationMs) || 0, 0, 600000),
      }));
      if (Number.isFinite(Number(initial.seen && initial.seen[c]))) state.seen[c] = Math.max(0, Math.round(Number(initial.seen[c])));
    });
    if (Array.isArray(initial.recent)) state.recent = initial.recent.slice(-14).filter(c => CATEGORIES.includes(c));
  }
  return {
    levelOf(cat) { return state.levels[cat] || 1; },
    recentOf(cat) { return state.history[cat] || []; },
    record(cat, entry) {
      if (!CATEGORIES.includes(cat)) return;
      const list = state.history[cat];
      list.push({
        firstCorrect: Boolean(entry.firstCorrect),
        usedHint: Boolean(entry.usedHint),
        durationMs: clamp(Number(entry.durationMs) || 0, 0, 600000),
      });
      if (list.length > 5) list.splice(0, list.length - 5);
      state.seen[cat] += 1;
      // 规则：样本 ≥4 次独立首次答对且用时稳定 → +1（≤5）
      //      连续 2 次需要帮助 → -1（≥1）；只慢不降级
      const latest = list[list.length - 1];
      const last2 = list.slice(-2);
      const needsHelp = last2.length === 2 && last2.every(e => !e.firstCorrect || e.usedHint);
      // 先判降级：连续 2 次需要帮助时减少步骤或加实物辅助；只慢不降级
      if (needsHelp) {
        state.levels[cat] = clamp(state.levels[cat] - 1, 1, 5);
      } else if (list.length >= 4 && latest.firstCorrect && !latest.usedHint) {
        // 样本 ≥4 次独立首次答对且用时稳定才升一档；最近一次用提示则不升
        const last5 = list.slice(-5);
        const independent = last5.filter(e => e.firstCorrect && !e.usedHint).length;
        const durations = last5.map(e => e.durationMs).filter(v => v > 0).sort((a,b)=>a-b);
        const median = durations.length ? durations[Math.floor(durations.length/2)] : 0;
        const stable = median === 0 || median <= 30000;
        if (independent >= 4 && stable) state.levels[cat] = clamp(state.levels[cat] + 1, 1, 5);
      }
    },
    noteCategory(cat) {
      if (!CATEGORIES.includes(cat)) return;
      state.recent.push(cat);
      if (state.recent.length > 14) state.recent.shift();
    },
    snapshot() {
      return JSON.parse(JSON.stringify(state));
    },
    restore(data) {
      const fresh = createTracker(data);
      Object.assign(state, fresh.snapshot());
    },
  };
}

/* ==========================================================================
   混合抽题：第一天即可覆盖全部启用类型，避免连考同类
   ========================================================================== */
export function pickCategory(parentInput, tracker, rng = Math.random) {
  const parent = sanitizeParent(parentInput);
  const enabled = CATEGORIES.filter(c => parent.enabled[c]);
  const recent = tracker.snapshot().recent || [];
  // 近 10 单未出现的类别优先，保证八类全开时覆盖全部
  const last10 = recent.slice(-10);
  const unseen = enabled.filter(c => !last10.includes(c));
  if (unseen.length) return pick(rng, unseen);
  const last1 = recent[recent.length - 1];
  const candidates = enabled.length > 1 ? enabled.filter(c => c !== last1) : enabled;
  // 按近 12 次出现次数反向加权，少出现的更可能被抽中
  const weights = candidates.map(c => {
    const count = recent.filter(x => x === c).length;
    return Math.max(1, 6 - count * 2);
  });
  const total = weights.reduce((a,b)=>a+b,0);
  let r = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function sampleQuestions(parentInput, count = 3, rng = Math.random) {
  const parent = sanitizeParent(parentInput);
  const tracker = createTracker();
  const out = [];
  for (let i = 0; i < count; i++) {
    const cat = pickCategory(parent, tracker, rng);
    out.push(makeQuestion(cat, parent, tracker.levelOf(cat), rng));
    tracker.noteCategory(cat);
  }
  return out;
}
