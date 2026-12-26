/* ==========================================================================
   怪兽餐厅 · 小小厨师 — 原创 SVG 美术资产库
   Soft Storybook 2.5D · 正面平视 · 无 Emoji · 无外部资源
   所有函数返回自带 xmlns 与 viewBox 的完整 SVG 字符串
   ========================================================================== */

let _uid = 0;
function U(prefix) { _uid += 1; return `${prefix}${_uid}`; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
function wrap(vb, body, extra = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" ${extra}>${body}</svg>`;
}

export const PALETTE = {
  cream: '#FFF6E8', paper: '#FFFDF8', cocoa: '#4A3528', cocoaSoft: '#7A5C48',
  coral: '#FF7A59', coralDark: '#D95D40', mint: '#66D9B0', mintDark: '#43B58E',
  sun: '#FFD166', sunDark: '#DDA73F', lavender: '#B39DDB', lavenderDark: '#8E79BE',
  sky: '#8FD3F4', skyDark: '#63B4DC', pink: '#F7B7D2', pinkDark: '#DF8FB5',
  wood: '#E7BA84', woodDark: '#C99360', pancake: '#F5B761', syrup: '#C97A3D',
  peach: '#FFAD8C', teal: '#69CFC3', cocoaMilk: '#C88E6B', lilac: '#D8C6F2',
};

export const MONSTERS = {
  bubble:  { id:'bubble',  name:'泡泡兽', color:'#8FD3F4', accent:'#D6F1FD', horns:0, eyes:2, trait:'漂浮泡泡 · 圆润水滴身' },
  munch:   { id:'munch',   name:'大嘴兽', color:'#FF7A59', accent:'#FFC0AA', horns:2, eyes:2, trait:'短粗双角 · 宽笑嘴' },
  twinkle: { id:'twinkle', name:'闪闪兽', color:'#FFD166', accent:'#FFF0BB', horns:1, eyes:3, trait:'星星独角 · 三只眼' },
  mossy:   { id:'mossy',   name:'苔苔兽', color:'#66D9B0', accent:'#C4F3E2', horns:0, eyes:2, trait:'果冻软身 · 头顶叶芽' },
  lulu:    { id:'lulu',    name:'噜噜兽', color:'#B39DDB', accent:'#E3D8F7', horns:2, eyes:1, trait:'独眼大瞳 · 双触角球' },
  puff:    { id:'puff',    name:'蓬蓬兽', color:'#F7B7D2', accent:'#FDE2EE', horns:0, eyes:2, trait:'云朵轮廓 · 眯眼笑' },
  spike:   { id:'spike',   name:'小角兽', color:'#FFAD8C', accent:'#FFD9CA', horns:1, eyes:2, trait:'单弯角 · 害羞腮红' },
  gummy:   { id:'gummy',   name:'咕米兽', color:'#69CFC3', accent:'#C6F2EC', horns:2, eyes:3, trait:'长耳三眼 · 爱分享' },
  choco:   { id:'choco',   name:'可可兽', color:'#C88E6B', accent:'#EBC7AC', horns:0, eyes:2, trait:'圆胖可可 · 慢嚼表情' },
  starry:  { id:'starry',  name:'星仔兽', color:'#D8C6F2', accent:'#F2EAFD', horns:1, eyes:2, trait:'星星徽章 · 庆典嘉宾' },
};

export const FOODS = {
  pancake:       { id:'pancake',       name:'松饼叠',     color:'#F5B761', shape:'stack',   viewBox:'0 0 120 120' },
  pancake_piece: { id:'pancake_piece', name:'松饼块',     color:'#F5B761', shape:'piece',   viewBox:'0 0 120 120' },
  cake:          { id:'cake',          name:'层蛋糕',     color:'#F7B7D2', shape:'cake',    viewBox:'0 0 120 120' },
  cake_slice:    { id:'cake_slice',    name:'蛋糕块',     color:'#F7B7D2', shape:'slice',   viewBox:'0 0 120 120' },
  pizza:         { id:'pizza',         name:'小披萨',     color:'#FFB86B', shape:'pizza',   viewBox:'0 0 120 120' },
  berry:         { id:'berry',         name:'星星莓',     color:'#F2778B', shape:'berry',   viewBox:'0 0 120 120' },
  mushroom:      { id:'mushroom',      name:'彩虹菇',     color:'#B39DDB', shape:'mushroom',viewBox:'0 0 120 120' },
  jelly:         { id:'jelly',         name:'果冻块',     color:'#66D9B0', shape:'jelly',   viewBox:'0 0 120 120' },
  carrot:        { id:'carrot',        name:'脆脆萝卜',   color:'#FF9A56', shape:'carrot',  viewBox:'0 0 120 120' },
  crystal:       { id:'crystal',       name:'蜜糖晶',     color:'#FFD166', shape:'crystal', viewBox:'0 0 120 120' },
  marshmallow:   { id:'marshmallow',   name:'棉花糖',     color:'#FFF3F7', shape:'marsh',   viewBox:'0 0 120 120' },
  muffin:        { id:'muffin',        name:'杯子蛋糕',   color:'#F2A7C3', shape:'muffin',  viewBox:'0 0 120 120' },
  donut:         { id:'donut',         name:'甜甜圈',     color:'#E9A86A', shape:'donut',   viewBox:'0 0 120 120' },
  cookie:        { id:'cookie',        name:'曲奇饼',     color:'#DDA76A', shape:'cookie',  viewBox:'0 0 120 120' },
  icecream:      { id:'icecream',      name:'冰淇淋',     color:'#B39DDB', shape:'icecream',viewBox:'0 0 120 120' },
};

export const DISHES = [
  { id:'pancake', name:'生日松饼', food:'pancake' },
  { id:'cake',    name:'草莓蛋糕', food:'cake' },
  { id:'pizza',   name:'星星披萨', food:'pizza' },
  { id:'muffin',  name:'杯子蛋糕', food:'muffin' },
  { id:'donut',   name:'甜甜圈',   food:'donut' },
  { id:'icecream',name:'彩虹冰淇淋', food:'icecream' },
];

export const FURNITURE = {
  curtain:    { id:'curtain',    name:'云朵窗帘',   price:30, category:'decor',  desc:'柔软奶油窗帘',       viewBox:'0 0 160 180' },
  plant:      { id:'plant',      name:'薄荷盆栽',   price:35, category:'decor',  desc:'窗边绿油油的小盆栽', viewBox:'0 0 160 180' },
  lamp:       { id:'lamp',       name:'星星吊灯',   price:45, category:'light',  desc:'暖暖的星星光',       viewBox:'0 0 160 180' },
  rug:        { id:'rug',        name:'彩虹地毯',   price:40, category:'decor',  desc:'门口的软地毯',       viewBox:'0 0 180 120' },
  banner:     { id:'banner',     name:'庆祝彩旗',   price:35, category:'light',  desc:'挂起来的小彩旗',     viewBox:'0 0 200 120' },
  painting:   { id:'painting',   name:'怪兽画像',   price:50, category:'decor',  desc:'墙上的好朋友',       viewBox:'0 0 160 140' },
  balloons:   { id:'balloons',   name:'派对气球',   price:40, category:'decor',  desc:'飘起来的气球束',     viewBox:'0 0 160 180' },
  bookshelf:  { id:'bookshelf',  name:'甜点书架',   price:60, category:'furniture', desc:'摆满食谱和果酱',  viewBox:'0 0 160 180' },
  chandelier: { id:'chandelier', name:'泡泡吊灯',   price:70, category:'light',  desc:'亮晶晶的泡泡灯',     viewBox:'0 0 180 160' },
  table:      { id:'table',      name:'圆圆小桌',   price:55, category:'furniture', desc:'客人歇脚的地方',  viewBox:'0 0 180 140' },
  windowbox:  { id:'windowbox',  name:'花花草草窗', price:45, category:'decor',  desc:'窗外开满小花',       viewBox:'0 0 160 160' },
  clock:      { id:'clock',      name:'糖果挂钟',   price:45, category:'decor',  desc:'滴答滴答真准时',     viewBox:'0 0 140 140' },
};

export const STAFF = {
  greeter: { id:'greeter', name:'迎宾员', monster:'mossy',   price:60, role:'greeter', desc:'在门口挥手欢迎客人' },
  server:  { id:'server',  name:'服务员', monster:'puff',    price:80, role:'server',  desc:'帮忙把盘子送上前' },
  pastry:  { id:'pastry',  name:'甜点师', monster:'twinkle', price:100, role:'pastry', desc:'演示怎么做甜点' },
};

export const EQUIPMENT = {
  oven:     { id:'oven',     name:'暖暖烤箱', price:60, desc:'烤出金黄松饼，轻轻叮一声' },
  mixer:    { id:'mixer',    name:'泡泡搅拌机', price:80, desc:'搅出蓬松奶油' },
  freezer:  { id:'freezer',  name:'星星冰柜', price:100, desc:'做出彩虹冰淇淋' },
};

export const RECIPES = [
  { id:'pancake', name:'生日松饼', price:0,  dish:'pancake' },
  { id:'muffin',  name:'杯子蛋糕', price:40, dish:'muffin' },
  { id:'donut',   name:'甜甜圈',   price:55, dish:'donut' },
  { id:'icecream',name:'彩虹冰淇淋',price:70, dish:'icecream' },
];

/* ==========================================================================
   通用绘图助手
   ========================================================================== */
function gradBody(id, color, accent) {
  return `<radialGradient id="${id}" cx="34%" cy="24%" r="78%">
    <stop offset="0%" stop-color="${accent}"/>
    <stop offset="52%" stop-color="${color}"/>
    <stop offset="100%" stop-color="${color}" stop-opacity="0.9"/>
  </radialGradient>`;
}
function accentOr(color) {
  // 简单提亮：混白 42%
  const h = color.replace('#','');
  const r = Math.round(parseInt(h.slice(0,2),16) * 0.58 + 255 * 0.42);
  const g = Math.round(parseInt(h.slice(2,4),16) * 0.58 + 255 * 0.42);
  const b = Math.round(parseInt(h.slice(4,6),16) * 0.58 + 255 * 0.42);
  return `rgb(${r},${g},${b})`;
}
function darken(color, k = 0.16) {
  const h = color.replace('#','');
  const r = Math.round(parseInt(h.slice(0,2),16) * (1-k));
  const g = Math.round(parseInt(h.slice(2,4),16) * (1-k));
  const b = Math.round(parseInt(h.slice(4,6),16) * (1-k));
  return `rgb(${r},${g},${b})`;
}
function shadowEllipse(cx, cy, rx, ry, op = 0.16) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${'__shadow'})" opacity="${op}"/>`;
}
function shadowDef(id) {
  return `<radialGradient id="${id}"><stop offset="0%" stop-color="${PALETTE.cocoa}" stop-opacity="0.55"/><stop offset="70%" stop-color="${PALETTE.cocoa}" stop-opacity="0.18"/><stop offset="100%" stop-color="${PALETTE.cocoa}" stop-opacity="0"/></radialGradient>`;
}
function starPath(cx, cy, outer, inner, points = 5, rot = -90) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (rot + i * 180 / points) * Math.PI / 180;
    pts.push(`${(cx + Math.cos(a)*r).toFixed(1)},${(cy + Math.sin(a)*r).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}
const STROKE = `stroke="${PALETTE.cocoa}" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round"`;
const STROKE2 = `stroke="${PALETTE.cocoa}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

/* ==========================================================================
   怪兽角色（10 只原创独立轮廓 + 5 种表情）
   viewBox 0 0 240 280 · 脚底 y=262 接触阴影 · 手臂搭在 y=246 台沿
   ========================================================================== */
const BODY_PATHS = {
  // 圆润水滴身，顶部微微收尖
  bubble: 'M120,42 C132,42 140,62 152,78 C178,96 194,132 192,174 C190,222 162,248 120,248 C78,248 50,222 48,174 C46,132 62,96 88,78 C100,62 108,42 120,42 Z',
  // 宽圆大脸，敦实
  munch:  'M120,64 C164,60 202,98 202,156 C202,214 168,248 120,248 C72,248 38,214 38,156 C38,98 76,60 120,64 Z',
  // 圆润星角身
  twinkle:'M120,52 C136,52 144,72 160,84 C190,104 198,142 190,182 C182,222 158,248 120,248 C82,248 58,222 50,182 C42,142 50,104 80,84 C96,72 104,52 120,52 Z',
  // 果冻软绵身，底边微波浪
  mossy:  'M120,68 C158,68 192,102 192,148 L192,214 C192,236 178,248 160,244 C146,241 138,250 120,248 C102,250 94,241 80,244 C62,248 48,236 48,214 L48,148 C48,102 82,68 120,68 Z',
  // 椭圆独眼身
  lulu:   'M120,68 C164,68 190,108 190,162 C190,216 164,248 120,248 C76,248 50,216 50,162 C50,108 76,68 120,68 Z',
  // 云朵蓬松轮廓
  puff:   'M74,104 C68,84 84,66 104,72 C112,54 142,54 152,72 C174,66 192,84 184,106 C204,118 204,148 188,160 C200,182 186,214 162,214 C152,240 132,250 120,248 C108,250 88,240 78,214 C54,214 40,182 52,160 C36,148 36,118 56,106 C60,105 67,104 74,104 Z',
  // 梨形害羞身
  spike:  'M120,62 C142,62 154,86 164,106 C188,130 196,172 186,208 C176,238 152,248 120,248 C88,248 64,238 54,208 C44,172 52,130 76,106 C86,86 98,62 120,62 Z',
  // 高挑长耳身
  gummy:  'M120,72 C156,72 184,104 184,150 C184,208 162,248 120,248 C78,248 56,208 56,150 C56,104 84,72 120,72 Z',
  // 圆胖巧克力熊身
  choco:  'M120,72 C162,72 196,106 196,158 C196,214 166,248 120,248 C74,248 44,214 44,158 C44,106 78,72 120,72 Z',
  // 柔和庆典身
  starry: 'M120,56 C142,56 154,78 168,94 C192,116 196,158 188,196 C180,230 156,248 120,248 C84,248 60,230 52,196 C44,158 48,116 72,94 C86,78 98,56 120,56 Z',
};

function monsterHorns(id, m, gid) {
  const c = m.color;
  switch (id) {
    case 'munch':
      return `<path d="M72,86 C58,62 62,44 76,40 C88,38 94,58 96,74 Z" fill="${c}" ${STROKE}/>
              <path d="M168,86 C182,62 178,44 164,40 C152,38 146,58 144,74 Z" fill="${c}" ${STROKE}/>
              <path d="M74,54 C76,48 79,46 82,46" fill="none" stroke="${PALETTE.paper}" stroke-width="3" stroke-linecap="round" opacity="0.7"/>`;
    case 'twinkle':
      return `<path d="M120,58 L120,22 M108,44 L132,44" stroke="${PALETTE.cocoa}" stroke-width="4" stroke-linecap="round"/>
              <path d="${starPath(120, 30, 22, 10, 5)}" fill="${PALETTE.sun}" ${STROKE}/>
              <circle cx="114" cy="25" r="3.4" fill="#FFFDF8" opacity="0.9"/>`;
    case 'lulu':
      return `<path d="M84,82 C68,60 58,44 64,34 C70,24 84,32 94,56" fill="none" stroke="${PALETTE.cocoa}" stroke-width="6" stroke-linecap="round"/>
              <circle cx="62" cy="32" r="12" fill="${PALETTE.sun}" ${STROKE}/>
              <path d="M156,82 C172,60 182,44 176,34 C170,24 156,32 146,56" fill="none" stroke="${PALETTE.cocoa}" stroke-width="6" stroke-linecap="round"/>
              <circle cx="178" cy="32" r="12" fill="${PALETTE.sun}" ${STROKE}/>
              <circle cx="58" cy="28" r="3.6" fill="#FFFDF8" opacity="0.8"/><circle cx="174" cy="28" r="3.6" fill="#FFFDF8" opacity="0.8"/>`;
    case 'mossy':
      return `<path d="M120,70 C118,50 126,36 140,32 C136,48 132,56 124,70 Z" fill="${PALETTE.mintDark}" ${STROKE2}/>
              <path d="M118,70 C110,54 96,46 84,48 C94,60 104,66 118,70 Z" fill="${PALETTE.mint}" ${STROKE2}/>`;
    case 'spike':
      return `<path d="M112,68 C114,42 132,20 154,20 C144,38 136,58 130,76 Z" fill="#FFF4DF" ${STROKE}/>
              <path d="M126,38 C133,30 140,27 146,26" fill="none" stroke="${PALETTE.paper}" stroke-width="3" stroke-linecap="round"/>`;
    case 'gummy':
      return `<path d="M76,104 C52,86 40,58 48,44 C58,28 76,44 86,76 Z" fill="${c}" ${STROKE}/>
              <path d="M164,104 C188,86 200,58 192,44 C182,28 164,44 154,76 Z" fill="${c}" ${STROKE}/>
              <path d="M56,52 C60,46 64,44 68,46" fill="none" stroke="${PALETTE.paper}" stroke-width="3" stroke-linecap="round" opacity="0.7"/>`;
    case 'choco':
      return `<circle cx="74" cy="78" r="22" fill="${c}" ${STROKE}/>
              <circle cx="166" cy="78" r="22" fill="${c}" ${STROKE}/>
              <circle cx="74" cy="78" r="11" fill="${m.accent}" opacity="0.75"/>
              <circle cx="166" cy="78" r="11" fill="${m.accent}" opacity="0.75"/>`;
    case 'starry':
      return `<path d="M120,58 L120,30" stroke="${PALETTE.cocoa}" stroke-width="4" stroke-linecap="round"/>
              <path d="${starPath(120, 28, 19, 8.5, 5)}" fill="${PALETTE.sun}" ${STROKE}/>`;
    case 'bubble':
      return `<circle cx="84" cy="40" r="13" fill="${PALETTE.sky}" fill-opacity="0.55" ${STROKE2}/>
              <circle cx="80" cy="36" r="3.5" fill="#FFFDF8" opacity="0.9"/>
              <circle cx="158" cy="30" r="9" fill="${PALETTE.sky}" fill-opacity="0.55" ${STROKE2}/>
              <circle cx="155" cy="27" r="2.5" fill="#FFFDF8" opacity="0.9"/>
              <circle cx="174" cy="56" r="5" fill="${PALETTE.sky}" fill-opacity="0.5" stroke="${PALETTE.cocoa}" stroke-width="1.8"/>`;
    default: return '';
  }
}

function eye(cx, cy, r, mood, solo = false) {
  if (mood === 'blink') {
    return `<path d="M${cx-r},${cy} Q${cx},${cy+r*0.62} ${cx+r},${cy}" fill="none" stroke="${PALETTE.cocoa}" stroke-width="4.5" stroke-linecap="round"/>`;
  }
  if (mood === 'chew' || (mood === 'happy' && !solo)) {
    const rr = solo ? r : r * 0.92;
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rr}" ry="${rr*1.06}" fill="#FFFDF8" ${STROKE2}/>
            <ellipse cx="${cx+rr*0.08}" cy="${cy+rr*0.12}" rx="${rr*0.56}" ry="${rr*0.62}" fill="${PALETTE.cocoa}"/>
            <circle cx="${cx-rr*0.18}" cy="${cy-rr*0.22}" r="${rr*0.22}" fill="#FFFDF8"/>
            <circle cx="${cx+rr*0.3}" cy="${cy+rr*0.36}" r="${rr*0.1}" fill="#FFFDF8" opacity="0.8"/>`;
  }
  const rr = solo ? r : r * 0.94;
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rr}" ry="${rr*1.08}" fill="#FFFDF8" ${STROKE2}/>
          <ellipse cx="${cx}" cy="${cy+rr*0.06}" rx="${rr*0.58}" ry="${rr*0.64}" fill="${PALETTE.cocoa}"/>
          <circle cx="${cx-rr*0.2}" cy="${cy-rr*0.24}" r="${rr*0.24}" fill="#FFFDF8"/>
          <circle cx="${cx+rr*0.28}" cy="${cy+rr*0.34}" r="${rr*0.1}" fill="#FFFDF8" opacity="0.85"/>`;
}

function monsterFace(id, m, mood) {
  const coords = {
    bubble:  [[94,148],[146,148]],
    munch:   [[88,144],[152,144]],
    twinkle: [[120,118],[88,158],[152,158]],
    mossy:   [[94,152],[146,152]],
    lulu:    [[120,152]],
    puff:    [[94,152],[146,152]],
    spike:   [[96,152],[144,152]],
    gummy:   [[120,128],[88,164],[152,164]],
    choco:   [[92,148],[148,148]],
    starry:  [[94,150],[146,150]],
  }[id] || [[94,150],[146,150]];
  const r = id === 'lulu' ? 26 : (id === 'twinkle' || id === 'gummy') ? 15 : 18;
  let out = '';

  // 腮红
  const cheekY = id === 'gummy' || id === 'twinkle' ? 186 : 180;
  out += `<ellipse cx="70" cy="${cheekY}" rx="14" ry="8" fill="${PALETTE.pink}" opacity="0.62"/>
          <ellipse cx="170" cy="${cheekY}" rx="14" ry="8" fill="${PALETTE.pink}" opacity="0.62"/>`;

  // 眼睛
  coords.forEach(([x,y], i) => { out += eye(x, y, r, mood, coords.length === 1); });

  // 嘴
  const my = id === 'gummy' || id === 'twinkle' ? 204 : 196;
  if (id === 'puff' && (mood === 'happy' || mood === 'blink')) {
    out += `<path d="M100,${my} Q110,${my+10} 120,${my} Q130,${my+10} 140,${my}" fill="none" stroke="${PALETTE.cocoa}" stroke-width="4" stroke-linecap="round"/>`;
  } else if (id === 'munch' || mood === 'cheer') {
    out += `<path d="M88,${my-10} Q120,${my+34} 152,${my-10} Q120,${my-2} 88,${my-10} Z" fill="${PALETTE.cocoa}" stroke="${PALETTE.cocoa}" stroke-width="3" stroke-linejoin="round"/>
            <path d="M100,${my+7} Q120,${my+20} 140,${my+7} Q120,${my+12} 100,${my+7} Z" fill="${PALETTE.pink}"/>`;
  } else if (mood === 'curious') {
    out += `<ellipse cx="120" cy="${my+2}" rx="9" ry="11" fill="${PALETTE.cocoa}"/>
            <circle cx="117" cy="${my-2}" r="2.6" fill="#FFFDF8"/>`;
  } else if (mood === 'chew') {
    out += `<path d="M104,${my} Q120,${my+12} 136,${my}" fill="none" stroke="${PALETTE.cocoa}" stroke-width="4" stroke-linecap="round"/>
            <circle cx="145" cy="${my+2}" r="5" fill="${PALETTE.pink}" opacity="0.8"/>`;
  } else {
    out += `<path d="M102,${my} Q120,${my+16} 138,${my}" fill="none" stroke="${PALETTE.cocoa}" stroke-width="4.2" stroke-linecap="round"/>`;
  }

  // 特色装饰
  if (id === 'starry') {
    out += `<path d="${starPath(168, 116, 13, 6, 5)}" fill="${PALETTE.sun}" ${STROKE2}/>`;
  }
  if (id === 'spike') {
    out += `<ellipse cx="70" cy="182" rx="15" ry="9" fill="${PALETTE.pink}" opacity="0.85"/>
            <ellipse cx="170" cy="182" rx="15" ry="9" fill="${PALETTE.pink}" opacity="0.85"/>`;
  }
  return out;
}

export function monsterSvg(id, mood = 'happy', opts = {}) {
  const m = MONSTERS[id] || MONSTERS.munch;
  const gid = U('mg');
  const body = BODY_PATHS[id] || BODY_PATHS.munch;
  const breath = opts.static ? '' : 'class="mc-monster-breathe"';
  const armY = opts.noArms ? '' : `
    <path d="M56,216 C38,224 30,238 42,248 C50,254 68,252 82,246" fill="${m.color}" ${STROKE}/>
    <path d="M184,216 C202,224 210,238 198,248 C190,254 172,252 158,246" fill="${m.color}" ${STROKE}/>
    <ellipse cx="46" cy="246" rx="12" ry="7" fill="${m.accent}" opacity="0.7"/>
    <ellipse cx="194" cy="246" rx="12" ry="7" fill="${m.accent}" opacity="0.7"/>`;
  const shine = `<path d="M76,112 C84,92 104,84 118,84" fill="none" stroke="#FFFDF8" stroke-width="7" stroke-linecap="round" opacity="0.52"/>`;
  const cheekShade = `<path d="M172,120 C188,146 190,194 166,226 C186,214 196,190 194,162 C192,140 184,128 172,120 Z" fill="${PALETTE.cocoa}" opacity="0.08"/>`;

  return wrap('0 0 240 280', `
    <defs>${shadowDef(gid)}${gradBody(gid+'b', m.color, m.accent)}</defs>
    ${shadowEllipse(120, 262, 76, 13, 0.55)}
    <g ${breath}>
      ${monsterHorns(id, m, gid)}
      <path d="${body}" fill="url(#${gid}b)" ${STROKE}/>
      ${cheekShade}${shine}
      ${monsterFace(id, m, mood)}
      ${armY}
    </g>
  `, opts.class ? `class="${esc(opts.class)}"` : '');
}

/* ==========================================================================
   食物资产（15 种，viewBox 0 0 120 120）
   ========================================================================== */
function foodStack(gid) {
  return `
    ${shadowEllipse(60, 106, 40, 8, 0.42)}
    <g ${STROKE}>
      <ellipse cx="60" cy="90" rx="40" ry="12" fill="#E8A85B"/>
      <path d="M20,90 L20,78 C20,71 38,66 60,66 C82,66 100,71 100,78 L100,90 C100,97 82,102 60,102 C38,102 20,97 20,90 Z" fill="#F5B761"/>
      <ellipse cx="60" cy="78" rx="40" ry="12" fill="#FFD68F"/>
      <path d="M22,76 L22,64 C22,57 39,52 60,52 C81,52 98,57 98,64 L98,76 C98,83 81,88 60,88 C39,88 22,83 22,76 Z" fill="#F5B761"/>
      <ellipse cx="60" cy="64" rx="38" ry="12" fill="#FFDC9B"/>
      <path d="M25,62 L25,50 C25,43 41,38 60,38 C79,38 95,43 95,50 L95,62 C95,69 79,74 60,74 C41,74 25,69 25,62 Z" fill="#F5B761"/>
      <ellipse cx="60" cy="50" rx="35" ry="12" fill="#FFE3AA"/>
    </g>
    <path d="M36,48 C36,36 44,28 60,28 C76,28 84,36 84,48 C84,58 74,62 60,62 C46,62 36,58 36,48 Z" fill="#C97A3D" opacity="0.9"/>
    <path d="M42,46 C50,38 70,38 78,46" fill="none" stroke="#EFA76A" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
    <rect x="52" y="24" width="16" height="10" rx="3" fill="#FFF3C4" ${STROKE2}/>
    <circle cx="46" cy="46" r="4" fill="#F2778B" ${STROKE2}/>
    <circle cx="76" cy="50" r="3.5" fill="#66D9B0" ${STROKE2}/>
    <path d="M32,50 C34,60 42,64 50,66" fill="none" stroke="#C97A3D" stroke-width="4" stroke-linecap="round"/>`;
}
function foodPiece(gid) {
  return `${shadowEllipse(60, 100, 36, 7, 0.4)}
    <ellipse cx="60" cy="80" rx="38" ry="14" fill="#E8A85B" ${STROKE}/>
    <path d="M22,80 L22,64 C22,56 39,51 60,51 C81,51 98,56 98,64 L98,80" fill="#F5B761" ${STROKE}/>
    <ellipse cx="60" cy="64" rx="38" ry="14" fill="#FFE0A0" ${STROKE}/>
    <path d="M42,60 C48,54 72,54 78,60 C78,68 70,72 60,72 C50,72 42,68 42,60 Z" fill="#C97A3D"/>
    <rect x="54" y="53" width="12" height="8" rx="2.5" fill="#FFF3C4" ${STROKE2}/>`;
}
function foodCake(gid) {
  return `${shadowEllipse(60, 106, 42, 8, 0.4)}
    <path d="M22,58 L22,94 C22,101 39,106 60,106 C81,106 98,101 98,94 L98,58 Z" fill="#F7B7D2" ${STROKE}/>
    <path d="M22,76 C36,82 48,76 60,82 C72,88 86,80 98,84 L98,94 C98,101 81,106 60,106 C39,106 22,101 22,94 Z" fill="#FFE8F0" opacity="0.9"/>
    <ellipse cx="60" cy="58" rx="38" ry="13" fill="#FFF6F9" ${STROKE}/>
    <path d="M22,58 C22,65 39,70 60,70 C81,70 98,65 98,58" fill="none" stroke="${PALETTE.cocoa}" stroke-width="3"/>
    <path d="M34,55 C38,46 48,45 52,52 C56,42 68,42 72,52 C78,44 88,47 88,56" fill="#FFFDF8" ${STROKE2}/>
    ${[40,60,80].map((x,i)=>`<circle cx="${x}" cy="${i===1?40:46}" r="6" fill="#F2778B" ${STROKE2}/><circle cx="${x-1.5}" cy="${i===1?38:44}" r="1.8" fill="#FFFDF8"/>`).join('')}
    <rect x="57" y="26" width="6" height="18" rx="3" fill="#8FD3F4" ${STROKE2}/>
    <path d="M60,26 Q65,19 60,14 Q55,19 60,26 Z" fill="#FFD166" ${STROKE2}/>`;
}
function foodSlice(gid) {
  return `${shadowEllipse(60, 102, 38, 7, 0.4)}
    <path d="M60,28 L100,88 C100,98 82,104 60,104 C38,104 20,98 20,88 Z" fill="#F7B7D2" ${STROKE}/>
    <path d="M60,28 L100,88 C94,94 80,98 60,98 C40,98 26,94 20,88 Z" fill="#FFE9F1" opacity="0.65"/>
    <path d="M60,44 L88,86 C80,90 70,92 60,92 C50,92 40,90 32,86 Z" fill="#FFF6F9" opacity="0.9"/>
    <path d="M60,28 L60,104" fill="none" stroke="${PALETTE.cocoa}" stroke-width="2" opacity="0.35"/>
    <circle cx="60" cy="34" r="6" fill="#F2778B" ${STROKE2}/>
    <circle cx="58" cy="32" r="1.8" fill="#FFFDF8"/>`;
}
function foodPizza(gid) {
  let pepper = '';
  [[42,44],[78,46],[58,70],[84,78],[36,78]].forEach(([x,y])=>{
    pepper += `<circle cx="${x}" cy="${y}" r="7" fill="#F2778B" ${STROKE2}/><circle cx="${x-2}" cy="${y-2}" r="2" fill="#FFFDF8" opacity="0.75"/>`;
  });
  return `${shadowEllipse(60, 106, 42, 8, 0.42)}
    <ellipse cx="60" cy="84" rx="44" ry="20" fill="#DDA76A" ${STROKE}/>
    <path d="M16,74 L16,84 C16,95 36,104 60,104 C84,104 104,95 104,84 L104,74 Z" fill="#E9B87C" ${STROKE}/>
    <path d="M16,74 C16,62 36,54 60,54 C84,54 104,62 104,74 C104,86 84,94 60,94 C36,94 16,86 16,74 Z" fill="#F5C16C" ${STROKE}/>
    <path d="M20,74 C20,65 38,58 60,58 C82,58 100,65 100,74 C100,82 82,89 60,89 C38,89 20,82 20,74 Z" fill="#FF9C6B" opacity="0.85"/>
    ${pepper}
    <path d="M46,64 C52,60 68,60 74,64" fill="none" stroke="#FFF3C4" stroke-width="4" stroke-linecap="round" opacity="0.85"/>`;
}
function foodBerry(gid) {
  return `${shadowEllipse(60, 104, 28, 6, 0.38)}
    <path d="M60,28 C66,42 76,44 86,48 C78,58 78,72 84,82 C72,82 66,88 60,100 C54,88 48,82 36,82 C42,72 42,58 34,48 C44,44 54,42 60,28 Z" fill="#F2778B" ${STROKE}/>
    <path d="M60,42 C62,56 68,66 60,86" fill="none" stroke="#FFC5D0" stroke-width="4" stroke-linecap="round" opacity="0.85"/>
    <circle cx="50" cy="58" r="2.6" fill="#FFFDF8"/><circle cx="70" cy="64" r="2.2" fill="#FFFDF8"/><circle cx="56" cy="80" r="2" fill="#FFFDF8"/>
    <path d="M60,30 C56,22 48,20 44,24 C50,28 54,32 60,32 C66,32 70,28 76,24 C72,20 64,22 60,30 Z" fill="#66D9B0" ${STROKE2}/>`;
}
function foodMushroom(gid) {
  return `${shadowEllipse(60, 104, 30, 6, 0.38)}
    <path d="M48,66 L46,96 C46,102 74,102 74,96 L72,66 Z" fill="#FFF3DF" ${STROKE}/>
    <path d="M20,70 C20,42 38,26 60,26 C82,26 100,42 100,70 C100,76 82,80 60,80 C38,80 20,76 20,70 Z" fill="#B39DDB" ${STROKE}/>
    <path d="M22,64 C34,58 46,66 60,60 C74,54 86,62 98,58 C94,38 80,26 60,26 C40,26 26,38 22,64 Z" fill="#D8C6F2" opacity="0.65"/>
    <circle cx="42" cy="50" r="7" fill="#FFFDF8" opacity="0.9"/><circle cx="68" cy="42" r="5.5" fill="#FFFDF8" opacity="0.9"/><circle cx="82" cy="60" r="5" fill="#FFFDF8" opacity="0.9"/>
    <path d="M48,88 C54,92 66,92 72,88" fill="none" stroke="${PALETTE.cocoaSoft}" stroke-width="2" opacity="0.5"/>`;
}
function foodJelly(gid) {
  return `${shadowEllipse(60, 104, 32, 7, 0.4)}
    <path d="M30,44 L60,28 L90,44 L90,86 L60,100 L30,86 Z" fill="#66D9B0" ${STROKE}/>
    <path d="M30,44 L60,28 L90,44 L60,60 Z" fill="#B6F2DC" ${STROKE}/>
    <path d="M60,60 L90,44 L90,86 L60,100 Z" fill="#4AC69D" opacity="0.7"/>
    <path d="M40,44 L60,34 L80,44" fill="none" stroke="#FFFDF8" stroke-width="3" stroke-linecap="round" opacity="0.75"/>
    <circle cx="52" cy="72" r="3" fill="#FFFDF8" opacity="0.7"/><circle cx="72" cy="66" r="2.5" fill="#FFFDF8" opacity="0.6"/>`;
}
function foodCarrot(gid) {
  return `${shadowEllipse(60, 106, 26, 6, 0.36)}
    <path d="M42,44 C46,36 74,36 78,44 L64,100 C62,106 58,106 56,100 Z" fill="#FF9A56" ${STROKE}/>
    <path d="M50,52 L58,92" stroke="#FFC89B" stroke-width="3.5" stroke-linecap="round" opacity="0.8"/>
    <path d="M60,42 C54,28 44,22 38,24 C44,32 50,38 60,42 Z" fill="#66D9B0" ${STROKE2}/>
    <path d="M60,42 C62,24 70,18 78,20 C74,30 68,38 60,42 Z" fill="#43B58E" ${STROKE2}/>
    <path d="M58,42 C58,30 58,22 60,16" stroke="#66D9B0" stroke-width="5" stroke-linecap="round"/>`;
}
function foodCrystal(gid) {
  return `${shadowEllipse(60, 104, 28, 6, 0.36)}
    <path d="M60,20 L84,48 L74,94 L46,94 L36,48 Z" fill="#FFD166" ${STROKE}/>
    <path d="M60,20 L84,48 L60,58 L36,48 Z" fill="#FFF0B6" ${STROKE2}/>
    <path d="M60,58 L74,94 L46,94 Z" fill="#F2B84B" opacity="0.7"/>
    <path d="M48,46 L60,28" stroke="#FFFDF8" stroke-width="3.5" stroke-linecap="round" opacity="0.9"/>`;
}
function foodMarsh(gid) {
  return `${shadowEllipse(60, 104, 32, 6, 0.35)}
    <rect x="28" y="40" width="64" height="56" rx="18" fill="#FFF3F7" ${STROKE}/>
    <path d="M40,52 C46,46 74,46 80,52" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
    <path d="M32,82 C46,92 74,92 88,82" fill="none" stroke="#F7B7D2" stroke-width="4" stroke-linecap="round" opacity="0.7"/>`;
}
function foodMuffin(gid) {
  return `${shadowEllipse(60, 106, 32, 7, 0.4)}
    <path d="M30,60 L36,96 C36,102 84,102 84,96 L90,60 Z" fill="#E7BA84" ${STROKE}/>
    <path d="M38,70 L42,94 M52,70 L54,96 M68,70 L68,96 M82,70 L80,94" stroke="#C99360" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M24,60 C22,40 38,28 60,28 C82,28 98,40 96,60 C96,66 24,66 24,60 Z" fill="#F2A7C3" ${STROKE}/>
    <path d="M34,52 C40,40 52,34 64,34" fill="none" stroke="#FFD9E8" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
    <circle cx="60" cy="24" r="8" fill="#F2778B" ${STROKE2}/>
    <circle cx="57" cy="21" r="2.3" fill="#FFFDF8"/>`;
}
function foodDonut(gid) {
  return `${shadowEllipse(60, 104, 38, 7, 0.4)}
    <ellipse cx="60" cy="72" rx="42" ry="32" fill="#E9A86A" ${STROKE}/>
    <path d="M22,66 C28,44 46,36 60,36 C76,36 94,46 98,66 C92,62 84,60 74,62 C66,50 54,50 46,62 C36,60 28,62 22,66 Z" fill="#F7B7D2" ${STROKE2}/>
    <ellipse cx="60" cy="72" rx="14" ry="11" fill="${PALETTE.cream}" ${STROKE}/>
    <path d="M32,76 L36,79 M82,74 L86,78 M46,88 L50,91 M70,88 L74,90" stroke="#8FD3F4" stroke-width="4" stroke-linecap="round"/>
    <path d="M40,54 L43,57 M76,52 L79,55" stroke="#FFD166" stroke-width="4" stroke-linecap="round"/>`;
}
function foodCookie(gid) {
  let chips = '';
  [[42,44],[68,40],[82,60],[50,72],[68,82],[36,64]].forEach(([x,y])=>{
    chips += `<circle cx="${x}" cy="${y}" r="5" fill="${PALETTE.cocoa}" opacity="0.78"/>`;
  });
  return `${shadowEllipse(60, 104, 36, 7, 0.38)}
    <circle cx="60" cy="66" r="40" fill="#DDA76A" ${STROKE}/>
    <circle cx="60" cy="66" r="34" fill="#EBC18C" opacity="0.6"/>
    ${chips}
    <path d="M38,44 C46,36 58,32 68,34" fill="none" stroke="#FFF3DF" stroke-width="4" stroke-linecap="round" opacity="0.7"/>`;
}
function foodIcecream(gid) {
  return `${shadowEllipse(60, 108, 22, 5, 0.35)}
    <path d="M44,70 L52,104 C54,108 66,108 68,104 L76,70 Z" fill="#E7BA84" ${STROKE}/>
    <path d="M48,84 L72,84 M50,94 L70,94" stroke="#C99360" stroke-width="2" opacity="0.6"/>
    <circle cx="46" cy="56" r="19" fill="#B39DDB" ${STROKE}/>
    <circle cx="74" cy="56" r="19" fill="#8FD3F4" ${STROKE}/>
    <circle cx="60" cy="40" r="21" fill="#F7B7D2" ${STROKE}/>
    <path d="M48,32 C52,26 60,24 66,26" fill="none" stroke="#FFFDF8" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
    <circle cx="60" cy="18" r="6" fill="#F2778B" ${STROKE2}/>`;
}

const FOOD_RENDER = {
  stack: foodStack, piece: foodPiece, cake: foodCake, slice: foodSlice, pizza: foodPizza,
  berry: foodBerry, mushroom: foodMushroom, jelly: foodJelly, carrot: foodCarrot,
  crystal: foodCrystal, marsh: foodMarsh, muffin: foodMuffin, donut: foodDonut,
  cookie: foodCookie, icecream: foodIcecream,
};

export function foodSvg(id, opts = {}) {
  const f = FOODS[id] || FOODS.pancake;
  const gid = U('fd');
  const body = (FOOD_RENDER[f.shape] || foodStack)(gid);
  return wrap(f.viewBox, `<defs>${shadowDef(gid)}</defs>${body}`, opts.class ? `class="${esc(opts.class)}"` : '');
}

/* ==========================================================================
   硬币（1/2/5/10 元）与金币
   ========================================================================== */
export function coinSvg(denom = 1, opts = {}) {
  const gid = U('cn');
  const d = Number(denom) || 1;
  const big = d >= 10;
  const face = big ? PALETTE.lavender : d >= 5 ? PALETTE.sun : d >= 2 ? PALETTE.mint : PALETTE.pink;
  const rim = darken(face, 0.18);
  const label = `${d}元`;
  return wrap('0 0 96 96', `
    <defs>${shadowDef(gid)}
      <linearGradient id="${gid}g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${accentOr(face,'#FFFFFF')}"/><stop offset="100%" stop-color="${rim}"/>
      </linearGradient>
    </defs>
    ${shadowEllipse(48, 88, 30, 6, 0.45)}
    <circle cx="48" cy="46" r="38" fill="${rim}" ${STROKE}/>
    <circle cx="48" cy="44" r="33" fill="url(#${gid}g)" ${STROKE2}/>
    <circle cx="48" cy="44" r="26" fill="none" stroke="${PALETTE.paper}" stroke-width="2.5" stroke-dasharray="4 5" opacity="0.85"/>
    <path d="M28,30 C34,22 46,18 56,20" fill="none" stroke="#FFFDF8" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
    <text x="48" y="53" text-anchor="middle" font-size="${big?26:28}" font-weight="900" fill="${PALETTE.cocoa}" font-family="${PALETTE.cocoa ? 'system-ui, sans-serif' : ''}">${label}</text>
  `, opts.class ? `class="${esc(opts.class)}"` : '');
}

export function goldCoinSvg(opts = {}) {
  return coinSvg(10, opts).replace(/>10元</, '>★</');
}

/* ==========================================================================
   功能图标（统一手绘轮廓，禁止 Emoji）
   ========================================================================== */
export function iconSvg(id, opts = {}) {
  const gid = U('ic');
  const s = opts.color || PALETTE.cocoa;
  const sw = `stroke="${s}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  let body = '';
  switch (id) {
    case 'store':
      body = `<path d="M10,26 L16,10 L48,10 L54,26" fill="${PALETTE.coral}" ${STROKE2}/>
              <path d="M14,26 L14,54 L50,54 L50,26 Z" fill="${PALETTE.paper}" ${STROKE2}/>
              <path d="M25,54 L25,36 L39,36 L39,54 Z" fill="${PALETTE.wood}" ${STROKE2}/>
              <path d="M18,16 C24,20 30,16 32,12 C34,16 40,20 46,16" ${sw}/>`;
      break;
    case 'decor':
      body = `<path d="${starPath(32,28,20,9,5)}" fill="${PALETTE.sun}" ${STROKE2}/>
              <path d="M32,48 L32,58 M22,58 L42,58" ${sw}/>`;
      break;
    case 'shop':
      body = `<path d="M12,22 L52,22 L48,54 L16,54 Z" fill="${PALETTE.wood}" ${STROKE2}/>
              <path d="M20,22 C20,12 44,12 44,22" ${sw}/>
              <circle cx="32" cy="38" r="8" fill="${PALETTE.sun}" ${STROKE2}/>`;
      break;
    case 'staff':
      body = `<circle cx="32" cy="22" r="11" fill="${PALETTE.mint}" ${STROKE2}/>
              <path d="M14,54 C14,40 22,34 32,34 C42,34 50,40 50,54 Z" fill="${PALETTE.mint}" ${STROKE2}/>
              <circle cx="28" cy="21" r="2" fill="${PALETTE.cocoa}"/><circle cx="36" cy="21" r="2" fill="${PALETTE.cocoa}"/>`;
      break;
    case 'branch':
      body = `<path d="M8,54 L56,54 M16,54 L16,28 L32,16 L48,28 L48,54" fill="${PALETTE.paper}" ${STROKE2}/>
              <path d="M26,54 L26,38 L38,38 L38,54" fill="${PALETTE.wood}" ${STROKE2}/>
              <path d="${starPath(32,26,7,3,5)}" fill="${PALETTE.sun}" ${STROKE2}/>`;
      break;
    case 'pause':
      body = `<rect x="16" y="12" width="11" height="40" rx="4" fill="${PALETTE.coral}" ${STROKE2}/>
              <rect x="37" y="12" width="11" height="40" rx="4" fill="${PALETTE.coral}" ${STROKE2}/>`;
      break;
    case 'sound':
      body = `<path d="M12,25 L22,25 L34,14 L34,50 L22,39 L12,39 Z" fill="${PALETTE.sky}" ${STROKE2}/>
              <path d="M42,22 C50,28 50,36 42,42 M48,16 C60,24 60,40 48,48" ${sw}/>`;
      break;
    case 'mute':
      body = `<path d="M12,25 L22,25 L34,14 L34,50 L22,39 L12,39 Z" fill="${PALETTE.paper}" ${STROKE2}/>
              <path d="M42,24 L56,40 M56,24 L42,40" ${sw}/>`;
      break;
    case 'back':
      body = `<path d="M40,12 L20,32 L40,52" ${sw} stroke-width="5"/>`;
      break;
    case 'right':
      body = `<path d="M24,12 L44,32 L24,52" ${sw} stroke-width="5"/>`;
      break;
    case 'undo':
      body = `<path d="M22,24 L12,34 L22,44" ${sw}/>
              <path d="M12,34 L36,34 C46,34 52,40 52,48" ${sw}/>`;
      break;
    case 'hint':
      body = `<path d="${starPath(32,28,19,9,5)}" fill="${PALETTE.sun}" ${STROKE2}/>
              <circle cx="26" cy="24" r="2.5" fill="${PALETTE.cocoa}"/><circle cx="38" cy="24" r="2.5" fill="${PALETTE.cocoa}"/>
              <path d="M27,33 Q32,38 37,33" ${sw} stroke-width="2.5"/>`;
      break;
    case 'check':
      body = `<path d="M12,34 L26,48 L52,16" ${sw} stroke-width="6"/>`;
      break;
    case 'star':
      body = `<path d="${starPath(32,32,23,10,5)}" fill="${PALETTE.sun}" ${STROKE2}/>`;
      break;
    case 'gear':
      body = `<circle cx="32" cy="32" r="14" fill="${PALETTE.paper}" ${STROKE2}/>
              <circle cx="32" cy="32" r="5" fill="${PALETTE.wood}" ${STROKE2}/>
              <path d="M32,8 L32,15 M32,49 L32,56 M8,32 L15,32 M49,32 L56,32 M15,15 L20,20 M44,44 L49,49 M49,15 L44,20 M20,44 L15,49" ${sw}/>`;
      break;
    case 'coinbag':
      body = `<path d="M24,20 C18,28 12,40 16,50 C20,58 44,58 48,50 C52,40 46,28 40,20 Z" fill="${PALETTE.sun}" ${STROKE2}/>
              <path d="M24,20 L40,20 L37,13 L27,13 Z" fill="${PALETTE.coral}" ${STROKE2}/>
              <text x="32" y="45" text-anchor="middle" font-size="18" font-weight="900" fill="${PALETTE.cocoa}">¥</text>`;
      break;
    case 'clock':
      body = `<circle cx="32" cy="32" r="22" fill="${PALETTE.paper}" ${STROKE2}/>
              <path d="M32,18 L32,32 L42,38" ${sw}/>
              <circle cx="32" cy="32" r="2.5" fill="${PALETTE.cocoa}"/>`;
      break;
    case 'chefhat':
      body = `<path d="M16,40 C10,34 12,22 22,20 C24,10 40,10 42,20 C52,22 54,34 48,40 L48,52 L16,52 Z" fill="${PALETTE.paper}" ${STROKE2}/>
              <path d="M16,45 L48,45" ${sw}/>`;
      break;
    case 'heart':
      body = `<path d="M32,54 C14,42 10,28 18,20 C24,14 32,18 32,24 C32,18 40,14 46,20 C54,28 50,42 32,54 Z" fill="${PALETTE.coral}" ${STROKE2}/>`;
      break;
    case 'home':
      body = `<path d="M10,32 L32,12 L54,32" ${sw}/>
              <path d="M16,30 L16,54 L48,54 L48,30 Z" fill="${PALETTE.cream}" ${STROKE2}/>
              <rect x="27" y="38" width="10" height="16" rx="2" fill="${PALETTE.wood}" ${STROKE2}/>`;
      break;
    case 'plus':
      body = `<path d="M32,14 L32,50 M14,32 L50,32" ${sw} stroke-width="6"/>`;
      break;
    case 'close':
      body = `<path d="M16,16 L48,48 M48,16 L16,48" ${sw} stroke-width="5"/>`;
      break;
    case 'plate':
      body = `<ellipse cx="32" cy="34" rx="24" ry="14" fill="${PALETTE.paper}" ${STROKE2}/>
              <ellipse cx="32" cy="34" rx="15" ry="8" fill="none" stroke="${PALETTE.sky}" stroke-width="2.5"/>`;
      break;
    default:
      body = `<circle cx="32" cy="32" r="20" fill="${PALETTE.sun}" ${STROKE2}/>`;
  }
  return wrap('0 0 64 64', `<defs>${shadowDef(gid)}</defs>${body}`, opts.class ? `class="${esc(opts.class)}"` : '');
}

/* ==========================================================================
   家具与装饰（viewBox 按 FURNITURE 定义）
   ========================================================================== */
export function furnitureSvg(id, opts = {}) {
  const f = FURNITURE[id] || FURNITURE.plant;
  const gid = U('fu');
  let body = '';
  switch (id) {
    case 'curtain':
      body = `<rect x="10" y="14" width="140" height="8" rx="4" fill="${PALETTE.woodDark}" ${STROKE}/>
        <path d="M14,22 L14,168 C26,160 34,164 44,170 L44,22 Z" fill="${PALETTE.paper}" ${STROKE}/>
        <path d="M116,22 L116,170 C126,164 134,160 146,168 L146,22 Z" fill="${PALETTE.paper}" ${STROKE}/>
        <path d="M44,22 L44,44 C56,50 66,38 80,44 C94,50 104,38 116,44 L116,22 Z" fill="${PALETTE.pink}" ${STROKE}/>
        <path d="M22,42 C26,80 20,120 24,152 M136,42 C132,80 138,120 134,152" fill="none" stroke="${PALETTE.pink}" stroke-width="4" stroke-linecap="round" opacity="0.7"/>`;
      break;
    case 'plant':
      body = `${shadowEllipse(80,170,38,8,0.4)}
        <path d="M60,118 L100,118 L94,164 C94,168 66,168 66,164 Z" fill="${PALETTE.coral}" ${STROKE}/>
        <path d="M56,112 L104,112 L104,122 L56,122 Z" fill="${PALETTE.coralDark}" ${STROKE}/>
        <path d="M80,112 C78,84 62,64 44,58 C50,80 62,98 80,112 Z" fill="${PALETTE.mint}" ${STROKE}/>
        <path d="M80,112 C82,80 98,60 118,54 C112,78 98,98 80,112 Z" fill="${PALETTE.mintDark}" ${STROKE}/>
        <path d="M80,112 C72,86 74,56 80,38 C88,58 88,86 80,112 Z" fill="${PALETTE.mint}" ${STROKE}/>
        <circle cx="64" cy="88" r="3" fill="#FFFDF8" opacity="0.6"/>`;
      break;
    case 'lamp':
      body = `<path d="M80,8 L80,44" stroke="${PALETTE.cocoa}" stroke-width="4" stroke-linecap="round"/>
        <path d="M40,86 C40,58 58,44 80,44 C102,44 120,58 120,86 Z" fill="${PALETTE.sun}" ${STROKE}/>
        <ellipse cx="80" cy="86" rx="40" ry="8" fill="${PALETTE.sunDark}" ${STROKE}/>
        <path d="M56,100 Q80,140 104,100" fill="${PALETTE.sun}" opacity="0.18"/>
        <path d="${starPath(80, 128, 16, 7, 5)}" fill="${PALETTE.sun}" ${STROKE2}/>`;
      break;
    case 'rug':
      body = `<ellipse cx="90" cy="66" rx="80" ry="42" fill="${PALETTE.lavender}" ${STROKE}/>
        <ellipse cx="90" cy="66" rx="64" ry="32" fill="${PALETTE.paper}" ${STROKE2}/>
        <ellipse cx="90" cy="66" rx="44" ry="21" fill="${PALETTE.pink}" opacity="0.75"/>
        <ellipse cx="90" cy="66" rx="24" ry="11" fill="${PALETTE.sun}" ${STROKE2}/>`;
      break;
    case 'banner':
      body = `<path d="M8,20 Q100,42 192,20" fill="none" stroke="${PALETTE.cocoa}" stroke-width="4" stroke-linecap="round"/>
        ${[24,60,96,132,168].map((x,i)=>{ const c=[PALETTE.coral,PALETTE.sun,PALETTE.mint,PALETTE.sky,PALETTE.lavender][i];
          return `<path d="M${x},${26+i} L${x+26},${27+i} L${x+13},${72+i} Z" fill="${c}" ${STROKE2}/>`; }).join('')}`;
      break;
    case 'painting':
      body = `<rect x="14" y="14" width="132" height="112" rx="10" fill="${PALETTE.wood}" ${STROKE}/>
        <rect x="24" y="24" width="112" height="92" rx="6" fill="${PALETTE.sky}" ${STROKE2}/>
        <circle cx="104" cy="48" r="12" fill="${PALETTE.sun}"/>
        <path d="M24,100 Q52,72 78,96 Q100,68 136,98 L136,116 L24,116 Z" fill="${PALETTE.mint}"/>
        <circle cx="64" cy="76" r="16" fill="${PALETTE.coral}" ${STROKE2}/>
        <circle cx="59" cy="73" r="3" fill="${PALETTE.cocoa}"/><circle cx="69" cy="73" r="3" fill="${PALETTE.cocoa}"/>`;
      break;
    case 'balloons':
      body = `<path d="M80,88 Q64,130 80,170 M80,88 Q104,130 80,170 M80,88 Q80,130 80,170" fill="none" stroke="${PALETTE.cocoaSoft}" stroke-width="2.5"/>
        <ellipse cx="54" cy="54" rx="24" ry="30" fill="${PALETTE.coral}" ${STROKE}/>
        <ellipse cx="106" cy="48" rx="24" ry="30" fill="${PALETTE.sun}" ${STROKE}/>
        <ellipse cx="80" cy="30" rx="22" ry="27" fill="${PALETTE.sky}" ${STROKE}/>
        <ellipse cx="46" cy="44" rx="6" ry="9" fill="#FFFDF8" opacity="0.7"/>
        <ellipse cx="98" cy="38" rx="6" ry="9" fill="#FFFDF8" opacity="0.7"/>
        <ellipse cx="72" cy="20" rx="5" ry="8" fill="#FFFDF8" opacity="0.7"/>`;
      break;
    case 'bookshelf':
      body = `${shadowEllipse(80,172,54,7,0.4)}
        <rect x="18" y="24" width="124" height="146" rx="8" fill="${PALETTE.wood}" ${STROKE}/>
        <rect x="28" y="36" width="104" height="52" rx="4" fill="${PALETTE.paper}" ${STROKE2}/>
        <rect x="28" y="100" width="104" height="56" rx="4" fill="${PALETTE.paper}" ${STROKE2}/>
        ${[34,50,66,82].map((x,i)=>`<rect x="${x}" y="${44+i*2}" width="12" height="42" rx="3" fill="${[PALETTE.coral,PALETTE.mint,PALETTE.sky,PALETTE.lavender][i]}" ${STROKE2}/>`).join('')}
        <circle cx="60" cy="128" r="12" fill="${PALETTE.sun}" ${STROKE2}/>
        <rect x="86" y="116" width="34" height="36" rx="6" fill="${PALETTE.pink}" ${STROKE2}/>`;
      break;
    case 'chandelier':
      body = `<path d="M90,8 L90,40" stroke="${PALETTE.cocoa}" stroke-width="4"/>
        <ellipse cx="90" cy="62" rx="54" ry="14" fill="${PALETTE.sun}" ${STROKE}/>
        <circle cx="42" cy="84" r="16" fill="${PALETTE.sky}" fill-opacity="0.75" ${STROKE2}/>
        <circle cx="90" cy="96" r="19" fill="${PALETTE.lavender}" fill-opacity="0.75" ${STROKE2}/>
        <circle cx="138" cy="84" r="16" fill="${PALETTE.pink}" fill-opacity="0.75" ${STROKE2}/>
        <circle cx="36" cy="78" r="4" fill="#FFFDF8" opacity="0.85"/><circle cx="84" cy="88" r="5" fill="#FFFDF8" opacity="0.85"/>`;
      break;
    case 'table':
      body = `${shadowEllipse(90,126,64,8,0.4)}
        <ellipse cx="90" cy="64" rx="70" ry="22" fill="${PALETTE.wood}" ${STROKE}/>
        <path d="M26,68 L26,80 C26,94 56,104 90,104 C124,104 154,94 154,80 L154,68" fill="${PALETTE.woodDark}" ${STROKE}/>
        <path d="M62,102 L58,124 M118,102 L122,124" stroke="${PALETTE.cocoa}" stroke-width="7" stroke-linecap="round"/>
        <ellipse cx="68" cy="58" rx="22" ry="7" fill="#FFFDF8" ${STROKE2}/>`;
      break;
    case 'windowbox':
      body = `<rect x="18" y="18" width="124" height="116" rx="12" fill="${PALETTE.paper}" ${STROKE}/>
        <rect x="28" y="28" width="104" height="88" rx="8" fill="${PALETTE.sky}" ${STROKE2}/>
        <path d="M80,28 L80,116 M28,72 L132,72" stroke="${PALETTE.cocoa}" stroke-width="3"/>
        <circle cx="52" cy="48" r="8" fill="${PALETTE.sun}"/>
        <path d="M28,116 C54,90 82,104 132,88 L132,116 Z" fill="${PALETTE.mint}"/>
        ${[42,66,96,118].map((x,i)=>`<circle cx="${x}" cy="${98-(i%2)*12}" r="5" fill="${[PALETTE.pink,PALETTE.sun,PALETTE.coral,PALETTE.lavender][i]}"/>`).join('')}
        <rect x="14" y="128" width="132" height="18" rx="6" fill="${PALETTE.wood}" ${STROKE}/>`;
      break;
    case 'clock':
      body = `<circle cx="70" cy="70" r="54" fill="${PALETTE.wood}" ${STROKE}/>
        <circle cx="70" cy="70" r="44" fill="${PALETTE.paper}" ${STROKE2}/>
        <path d="M70,38 L70,70 L94,82" stroke="${PALETTE.cocoa}" stroke-width="5" stroke-linecap="round" fill="none"/>
        <circle cx="70" cy="70" r="5" fill="${PALETTE.coral}"/>
        ${[0,1,2,3].map(i=>`<circle cx="${70+Math.cos(i*Math.PI/2)*34}" cy="${70+Math.sin(i*Math.PI/2)*34}" r="3" fill="${PALETTE.cocoa}"/>`).join('')}`;
      break;
    default:
      body = `<circle cx="80" cy="80" r="50" fill="${PALETTE.sun}" ${STROKE}/>`;
  }
  return wrap(f.viewBox, `<defs>${shadowDef(gid)}</defs>${body}`, opts.class ? `class="${esc(opts.class)}"` : '');
}

/* ==========================================================================
   餐厅正面平视横向全景（2400 × 900）
   三段：迎宾门与橱窗 / 点单柜台 / 烤箱厨房 · 无透视倾斜
   ========================================================================== */
export function scenePanoramaSvg(state = {}) {
  const gid = U('sc');
  const branch = (Array.isArray(state.branches) && state.branches.find(b => b.id === state.branchId)) || null;
  const theme = state.theme || (branch && branch.theme && branch.theme !== 'main' ? branch.theme : null);
  const THEME_WALL = {
    birthday: ['#FFF0F4','#FFE2EC'], festival: ['#FFF6E2','#FFE9C7'],
    party: ['#F4EEFF','#E9DFFB'], dessert: ['#FFF1F6','#FCE0EC'],
    pizza: ['#FFF3E6','#FBE1C6'],
  };
  const [wall, wallStripe] = THEME_WALL[theme] || [PALETTE.cream, '#FCECD7'];
  const decor = Array.isArray(state.decor) ? state.decor : [];
  const staff = Array.isArray(state.staff) ? state.staff : [];
  const guests = Array.isArray(state.guests) ? state.guests : [];

  // 墙面竖条纹（低对比，温暖）
  let stripes = '';
  for (let x = 0; x < 2400; x += 96) {
    stripes += `<rect x="${x}" y="0" width="48" height="620" fill="${wallStripe}" opacity="0.65"/>`;
  }

  // 顶部串灯
  let bulbs = '';
  for (let x = 80; x < 2360; x += 140) {
    const y = 92 + Math.round(Math.sin(x / 260) * 16);
    bulbs += `<path d="M${x},${y-16} L${x},${y}" stroke="${PALETTE.cocoaSoft}" stroke-width="2.5"/>
      <circle cx="${x}" cy="${y+8}" r="11" fill="${PALETTE.sun}" ${STROKE2}/>
      <circle cx="${x-3}" cy="${y+5}" r="3" fill="#FFFDF8" opacity="0.9"/>`;
  }
  const lightWire = `<path d="M0,96 Q300,140 600,100 T1200,102 T1800,98 T2400,102" fill="none" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>`;

  // 地板与踢脚线
  let floor = `<rect x="0" y="620" width="2400" height="280" fill="#F2D6B3"/>
    <rect x="0" y="620" width="2400" height="22" fill="${PALETTE.woodDark}" ${STROKE2}/>`;
  for (let x = 0; x < 2400; x += 120) {
    floor += `<path d="M${x},642 L${x},900" stroke="${PALETTE.woodDark}" stroke-width="2" opacity="0.45"/>`;
  }
  for (let y = 700; y < 900; y += 66) {
    floor += `<path d="M0,${y} L2400,${y}" stroke="${PALETTE.woodDark}" stroke-width="2" opacity="0.35"/>`;
  }

  // 左 · 圆拱门与橱窗 (0–720)
  const leftZone = `
    <path d="M96,620 L96,300 C96,180 176,120 272,120 C368,120 448,180 448,300 L448,620 Z" fill="${PALETTE.sky}" ${STROKE}/>
    <path d="M120,620 L120,306 C120,200 188,146 272,146 C356,146 424,200 424,306 L424,620 Z" fill="#DDF3FC"/>
    <circle cx="366" cy="220" r="34" fill="${PALETTE.sun}"/>
    <path d="M120,520 Q180,450 250,500 Q330,430 424,510 L424,620 L120,620 Z" fill="#A7E4C6" opacity="0.85"/>
    <path d="M96,620 L96,300 C96,180 176,120 272,120 C368,120 448,180 448,300 L448,620" fill="none" stroke="${PALETTE.cocoa}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M272,120 L272,620" stroke="${PALETTE.cocoa}" stroke-width="5"/>
    <path d="M120,306 L424,306" stroke="${PALETTE.cocoa}" stroke-width="4"/>
    <circle cx="254" cy="430" r="10" fill="${PALETTE.sun}" ${STROKE2}/>
    <circle cx="290" cy="430" r="10" fill="${PALETTE.sun}" ${STROKE2}/>
    <ellipse cx="272" cy="720" rx="170" ry="34" fill="${PALETTE.pink}" ${STROKE2}/>
    <ellipse cx="272" cy="720" rx="126" ry="20" fill="${PALETTE.paper}" opacity="0.8"/>
    <!-- 橱窗 -->
    <rect x="500" y="226" width="186" height="210" rx="18" fill="${PALETTE.wood}" ${STROKE}/>
    <rect x="516" y="242" width="154" height="178" rx="10" fill="#DFF4FD" ${STROKE2}/>
    <path d="M593,242 L593,420 M516,330 L670,330" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>
    <path d="M522,396 Q560,360 596,388 Q630,350 664,390 L664,420 L522,420 Z" fill="${PALETTE.mint}" opacity="0.75"/>
    <rect x="492" y="430" width="202" height="16" rx="6" fill="${PALETTE.woodDark}" ${STROKE2}/>
    <!-- 欢迎牌 -->
    <path d="M520,510 L650,510 L650,592 L585,612 L520,592 Z" fill="${PALETTE.paper}" ${STROKE}/>
    <path d="${starPath(585, 552, 22, 10, 5)}" fill="${PALETTE.sun}" ${STROKE2}/>`;

  // 中 · 水平点单柜台 (720–1620)
  const midZone = `
    <!-- 墙面菜品画板（正面平视，少量食物图形） -->
    <rect x="980" y="92" width="360" height="104" rx="18" fill="${PALETTE.wood}" ${STROKE}/>
    <rect x="992" y="104" width="336" height="80" rx="12" fill="${PALETTE.paper}" ${STROKE2}/>
    ${[1050,1160,1270].map((x,i)=>{
      const c = [PALETTE.pancake, PALETTE.pink, PALETTE.sky][i];
      return `<g transform="translate(${x-34},116) scale(0.56)">${foodSvg(['pancake','cake','icecream'][i]).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`;
    }).join('')}
    <!-- 背景墙装饰架与果酱罐 -->
    <rect x="780" y="210" width="760" height="16" rx="6" fill="${PALETTE.wood}" ${STROKE2}/>
    <rect x="780" y="336" width="760" height="16" rx="6" fill="${PALETTE.wood}" ${STROKE2}/>
    ${[820, 900, 980, 1060, 1140, 1220, 1300, 1380, 1460].map((x,i)=>{
      const c = [PALETTE.coral,PALETTE.sun,PALETTE.mint,PALETTE.sky,PALETTE.lavender,PALETTE.pink][i%6];
      const top = i%2 ? 254 : 146, h = i%2 ? 82 : 64;
      return `<g>
        <rect x="${x+4}" y="${top+10}" width="34" height="${h-10}" rx="11" fill="${c}" ${STROKE2}/>
        <path d="M${x+4},${top+26} C${x+4},${top+16} ${x+12},${top+10} ${x+21},${top+10} C${x+30},${top+10} ${x+38},${top+16} ${x+38},${top+26}" fill="${accentOr(c)}" opacity="0.45"/>
        <rect x="${x+8}" y="${top+h*0.44}" width="26" height="18" rx="5" fill="${PALETTE.paper}" stroke="${PALETTE.cocoa}" stroke-width="1.8" opacity="0.92"/>
        <circle cx="${x+21}" cy="${top+h*0.44+9}" r="4.5" fill="${c}"/>
        <rect x="${x+1}" y="${top}" width="40" height="12" rx="5" fill="${PALETTE.woodDark}" ${STROKE2}/>
        <path d="M${x+9},${top+30} L${x+9},${top+h-14}" stroke="#FFFDF8" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
      </g>`;
    }).join('')}
    <!-- 柜台主体：严格水平 -->
    <rect x="748" y="560" width="844" height="132" rx="14" fill="${PALETTE.wood}" ${STROKE}/>
    <rect x="734" y="536" width="872" height="34" rx="14" fill="${PALETTE.paper}" ${STROKE}/>
    <path d="M760,610 L1580,610 M760,654 L1580,654" stroke="${PALETTE.woodDark}" stroke-width="3" opacity="0.6"/>
    <!-- 收银钱盒 -->
    <rect x="880" y="486" width="112" height="50" rx="10" fill="${PALETTE.coral}" ${STROKE}/>
    <rect x="892" y="498" width="88" height="18" rx="4" fill="${PALETTE.paper}" ${STROKE2}/>
    <circle cx="936" cy="524" r="3" fill="${PALETTE.sun}"/>
    <!-- 点心展示罩 -->
    <path d="M1360,536 C1360,470 1400,446 1450,446 C1500,446 1540,470 1540,536 Z" fill="#E4F6FD" fill-opacity="0.75" ${STROKE}/>
    <ellipse cx="1450" cy="536" rx="90" ry="12" fill="${PALETTE.paper}" ${STROKE2}/>
    ${[1405,1450,1495].map((x,i)=>`<circle cx="${x}" cy="514" r="14" fill="${[PALETTE.pancake,PALETTE.pink,PALETTE.sun][i]}" ${STROKE2}/>`).join('')}
    <circle cx="1440" cy="466" r="5" fill="#FFFDF8" opacity="0.85"/>`;

  // 右 · 烤箱厨房 (1620–2400)
  let ovenSteam = '';
  [1740, 1780, 1820].forEach((x,i)=>{
    ovenSteam += `<path d="M${x},310 Q${x-14},280 ${x},252 Q${x+14},224 ${x},202" fill="none" stroke="#FFFDF8" stroke-width="8" stroke-linecap="round" opacity="0.7"/>`;
  });
  const rightZone = `
    <!-- 烟囱 -->
    <rect x="1700" y="130" width="150" height="230" rx="12" fill="${PALETTE.wood}" ${STROKE}/>
    <rect x="1682" y="118" width="186" height="24" rx="8" fill="${PALETTE.woodDark}" ${STROKE}/>
    ${ovenSteam}
    <!-- 大烤箱 -->
    <rect x="1660" y="356" width="260" height="270" rx="22" fill="${PALETTE.mint}" ${STROKE}/>
    <rect x="1684" y="386" width="212" height="130" rx="14" fill="${PALETTE.cocoaSoft}" ${STROKE2}/>
    <rect x="1700" y="402" width="180" height="98" rx="8" fill="#FFE3B5"/>
    <ellipse cx="1790" cy="476" rx="62" ry="16" fill="${PALETTE.pancake}" ${STROKE2}/>
    <circle cx="1790" cy="438" r="42" fill="#F5C16C" ${STROKE2}/>
    <circle cx="1776" cy="430" r="4" fill="${PALETTE.cocoa}"/><circle cx="1804" cy="430" r="4" fill="${PALETTE.cocoa}"/>
    <path d="M1780,444 Q1790,452 1800,444" fill="none" stroke="${PALETTE.cocoa}" stroke-width="3" stroke-linecap="round"/>
    <rect x="1686" y="534" width="208" height="68" rx="10" fill="${PALETTE.paper}" ${STROKE2}/>
    ${[1726,1770,1814,1858].map(x=>`<circle cx="${x}" cy="568" r="12" fill="${PALETTE.sun}" ${STROKE2}/>`).join('')}
    <!-- 配料架 -->
    <rect x="1970" y="230" width="350" height="16" rx="6" fill="${PALETTE.wood}" ${STROKE2}/>
    <rect x="1970" y="376" width="350" height="16" rx="6" fill="${PALETTE.wood}" ${STROKE2}/>
    ${[2000,2090,2180,2270].map((x,i)=>`
      <rect x="${x}" y="${i%2?286:162}" width="54" height="${i%2?90:68}" rx="12" fill="${[PALETTE.pink,PALETTE.sun,PALETTE.mint,PALETTE.lavender][i]}" ${STROKE2}/>
      <rect x="${x+8}" y="${i%2?278:154}" width="38" height="11" rx="5" fill="${PALETTE.woodDark}" ${STROKE2}/>`).join('')}
    <!-- 厨房水平操作台 -->
    <rect x="1950" y="560" width="410" height="132" rx="14" fill="${PALETTE.wood}" ${STROKE}/>
    <rect x="1936" y="536" width="438" height="34" rx="14" fill="${PALETTE.paper}" ${STROKE}/>
    <!-- 挂锅 -->
    <path d="M2070,392 L2070,446 M2190,392 L2190,446" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>
    <path d="M2030,446 C2030,484 2110,484 2110,446 Z" fill="${PALETTE.lavender}" ${STROKE2}/>
    <path d="M2150,446 C2150,484 2230,484 2230,446 Z" fill="${PALETTE.coral}" ${STROKE2}/>`;

  // 主题挂饰：生日宴 / 美食节 / 怪兽派对 / 分店特色，让活动一眼可见
  let themeDecor = '';
  const flag = (x, y, c) => `<path d="M${x},${y} L${x+34},${y} L${x+17},${y+38} Z" fill="${c}" ${STROKE2}/>`;
  if (theme === 'birthday' || theme === 'dessert') {
    themeDecor = `<path d="M720,150 Q1140,196 1560,150" fill="none" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>
      ${[780,870,960,1050,1140,1230,1320,1410,1500].map((x,i)=>flag(x,160+(i%2?6:0),[PALETTE.coral,PALETTE.sun,PALETTE.mint,PALETTE.pink][i%4])).join('')}
      <g transform="translate(1460,430) scale(0.55)">${foodSvg('cake').replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')}</g>`;
  } else if (theme === 'festival' || theme === 'pizza') {
    themeDecor = `<path d="M720,148 Q1140,184 1560,148" fill="none" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>
      ${[780,900,1020,1140,1260,1380,1480].map((x,i)=>`<ellipse cx="${x}" cy="${186+(i%2?10:0)}" rx="22" ry="28" fill="${[PALETTE.coral,PALETTE.sun,PALETTE.mint][i%3]}" ${STROKE2}/><path d="M${x},214 L${x},236" stroke="${PALETTE.cocoa}" stroke-width="2.5"/>`).join('')}
      <g transform="translate(1460,430) scale(0.55)">${foodSvg('pizza').replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')}</g>`;
  } else if (theme === 'party') {
    themeDecor = `<path d="M720,150 Q1140,190 1560,150" fill="none" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>
      ${[780,880,980,1080,1180,1280,1380,1480].map((x,i)=>`<path d="${starPath(x+12,178+(i%2?8:0),16,7,5)}" fill="${[PALETTE.sun,PALETTE.lavender,PALETTE.pink,PALETTE.mint][i%4]}" ${STROKE2}/>`).join('')}
      <g transform="translate(1460,430) scale(0.55)">${foodSvg('icecream').replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')}</g>`;
  }

  // 已购装饰摆放位：优先放在默认浏览视野（x≈420–1620）内
  const decorSlots = [
    {x:760, y:120, w:160, h:140}, {x:1460,y:120, w:160, h:140},
    {x:520, y:120, w:160, h:170}, {x:1180,y:120, w:160, h:140},
    {x:520, y:620, w:180, h:120}, {x:1560,y:620, w:180, h:120},
    {x:60,  y:130, w:160, h:180}, {x:1980,y:110, w:160, h:140},
    {x:120, y:620, w:180, h:120}, {x:2210,y:110, w:160, h:140},
  ];
  let decorNodes = '';
  decor.forEach((item, idx) => {
    const slot = decorSlots[(item.slot == null ? idx : item.slot) % decorSlots.length];
    const f = FURNITURE[item.id];
    if (!f) return;
    const svg = furnitureSvg(item.id).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const sy = f.viewBox.split(' ')[3];
    const sx = f.viewBox.split(' ')[2];
    decorNodes += `<g class="mc-decor-item" data-decor-id="${esc(item.id)}" data-slot="${esc(item.slot==null?idx:item.slot)}" transform="translate(${slot.x},${slot.y}) scale(${(slot.w/Number(sx)).toFixed(3)},${(slot.h/Number(sy)).toFixed(3)})">${svg}</g>`;
  });

  // 员工站位
  let staffNodes = '';
  staff.forEach((s, i) => {
    const st = STAFF[s.id];
    if (!st) return;
    const x = [540, 1030, 1880][i % 3];
    const y = [450, 350, 390][i % 3];
    staffNodes += `<g class="mc-staff-sprite" data-staff="${esc(s.id)}" transform="translate(${x},${y}) scale(0.62)">
      ${monsterSvg(st.monster, 'cheer', { static:true, noArms:true }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}
    </g>`;
  });

  return wrap('0 0 2400 900', `
    <defs>${shadowDef(gid)}
      <linearGradient id="${gid}wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${wall}"/><stop offset="100%" stop-color="#FFEEDB"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="2400" height="900" fill="url(#${gid}wall)"/>
    ${stripes}
    <rect x="0" y="620" width="2400" height="14" fill="${PALETTE.paper}" opacity="0.6"/>
    ${leftZone}${midZone}${rightZone}
    ${floor}
    ${lightWire}${bulbs}
    ${themeDecor}
    ${decorNodes}
    ${staffNodes}
  `, 'preserveAspectRatio="xMidYMid slice"');
}

/* ==========================================================================
   操作台背景（1280 × 720，低对比，柜台严格水平）
   ========================================================================== */
export function backdropSvg(kind = 'plate', opts = {}) {
  const gid = U('bd');
  const wallColor = kind === 'register' ? '#FFF3E4' : kind === 'oven' ? '#FFF4E6' : '#FFF7EB';
  const accent = kind === 'register' ? PALETTE.sun : kind === 'oven' ? PALETTE.coral : PALETTE.sky;
  return wrap('0 0 1280 720', `
    <defs>${shadowDef(gid)}
      <linearGradient id="${gid}w" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${wallColor}"/><stop offset="100%" stop-color="#FDEBD6"/>
      </linearGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#${gid}w)"/>
    ${Array.from({length:14},(_,i)=>`<rect x="${i*96}" y="0" width="48" height="440" fill="#FFFFFF" opacity="0.28"/>`).join('')}
    <!-- 左侧圆窗：蓝天、云朵与花草 -->
    <circle cx="160" cy="168" r="92" fill="#E6F6FE" opacity="0.9" stroke="${PALETTE.wood}" stroke-width="11"/>
    <circle cx="160" cy="168" r="80" fill="#DFF3FC" opacity="0.8"/>
    <circle cx="128" cy="132" r="22" fill="${PALETTE.sun}" opacity="0.8"/>
    <path d="M104,206 Q138,176 176,198 Q208,178 232,202 L232,244 L88,244 Z" fill="#B5E7CC" opacity="0.85"/>
    <path d="M160,76 L160,260 M68,168 L252,168" stroke="${PALETTE.wood}" stroke-width="5" opacity="0.7"/>
    <!-- 右侧圆窗与挂画 -->
    <circle cx="1120" cy="152" r="62" fill="#E6F6FE" opacity="0.85" stroke="${PALETTE.wood}" stroke-width="9"/>
    <path d="M1120,90 L1120,214 M1058,152 L1182,152" stroke="${PALETTE.wood}" stroke-width="4" opacity="0.65"/>
    <rect x="900" y="128" width="120" height="92" rx="12" fill="${PALETTE.wood}" stroke="${PALETTE.cocoa}" stroke-width="3" opacity="0.85"/>
    <rect x="910" y="138" width="100" height="72" rx="8" fill="${PALETTE.paper}" opacity="0.95"/>
    <path d="M928,194 Q958,164 988,186 Q1000,174 1010,182" fill="none" stroke="${PALETTE.mintDark}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="988" cy="158" r="10" fill="${PALETTE.sun}"/>
    <!-- 柔和串灯 -->
    <path d="M0,86 Q320,126 640,92 T1280,100" fill="none" stroke="${PALETTE.woodDark}" stroke-width="3" opacity="0.5"/>
    ${[110,300,490,680,870,1060,1230].map(x=>`<circle cx="${x}" cy="${104+(x%3)*5}" r="10" fill="${PALETTE.sun}" opacity="0.82"/>`).join('')}
    <!-- 低对比墙面小装饰 -->
    <rect x="440" y="132" width="400" height="120" rx="18" fill="#FFFFFF" opacity="0.42"/>
    <circle cx="500" cy="192" r="20" fill="${accent}" opacity="0.28"/>
    <circle cx="560" cy="192" r="20" fill="${PALETTE.mint}" opacity="0.28"/>
    <circle cx="620" cy="192" r="20" fill="${PALETTE.pink}" opacity="0.28"/>
    <!-- 水平柜台（前沿绝对水平，y=324 以下为大块操作区） -->
    <rect x="0" y="340" width="1280" height="380" fill="${PALETTE.wood}"/>
    <path d="M0,420 L1280,420 M0,530 L1280,530 M0,640 L1280,640" stroke="${PALETTE.woodDark}" stroke-width="3" opacity="0.28"/>
    ${shadowEllipse(640, 362, 560, 22, 0.18)}
    <rect x="0" y="324" width="1280" height="34" fill="${PALETTE.paper}" stroke="${PALETTE.cocoa}" stroke-width="4"/>
    <rect x="0" y="324" width="1280" height="8" fill="#FFFFFF" opacity="0.65"/>
  `, 'preserveAspectRatio="xMidYMid slice"');
}

/* ==========================================================================
   正面椭圆餐盘 / 蛋糕 / 钟面
   ========================================================================== */
export function plateSvg(opts = {}) {
  const gid = U('pl');
  const w = opts.width || 220;
  return wrap('0 0 220 120', `
    <defs>${shadowDef(gid)}
      <linearGradient id="${gid}p" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#EFE2CE"/>
      </linearGradient>
    </defs>
    ${shadowEllipse(110, 104, 96, 13, 0.42)}
    <path d="M12,62 L12,74 C12,92 56,104 110,104 C164,104 208,92 208,74 L208,62 Z" fill="${PALETTE.cocoa}"/>
    <path d="M12,58 L12,70 C12,88 56,100 110,100 C164,100 208,88 208,70 L208,58 Z" fill="url(#${gid}p)" ${STROKE2}/>
    <ellipse cx="110" cy="58" rx="98" ry="34" fill="${PALETTE.cocoa}"/>
    <ellipse cx="110" cy="54" rx="98" ry="34" fill="url(#${gid}p)" ${STROKE2}/>
    <ellipse cx="110" cy="54" rx="72" ry="22" fill="#F8EFE0" stroke="${PALETTE.sky}" stroke-width="3" opacity="0.95"/>
    <path d="M40,42 C60,28 96,24 126,28" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
    <path d="M46,86 C78,98 142,98 174,86" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
  `, opts.class ? `class="${esc(opts.class)}" style="width:${w}px"` : '');
}

export function clockFaceSvg(opts = {}) {
  const hour = opts.hour == null ? 3 : Number(opts.hour);
  const minute = opts.minute == null ? 10 : Number(opts.minute);
  const mAng = (minute * 6 - 90) * Math.PI / 180;
  const hAng = (((hour % 12) + minute / 60) * 30 - 90) * Math.PI / 180;
  const mLen = 104, hLen = 68;
  const ticks = Array.from({length:60}, (_,i) => {
    const big = i % 5 === 0;
    const a = (i * 6 - 90) * Math.PI / 180;
    const r1 = big ? 116 : 124, r2 = 132;
    return `<line x1="${(160+Math.cos(a)*r1).toFixed(1)}" y1="${(160+Math.sin(a)*r1).toFixed(1)}" x2="${(160+Math.cos(a)*r2).toFixed(1)}" y2="${(160+Math.sin(a)*r2).toFixed(1)}" stroke="${PALETTE.cocoa}" stroke-width="${big?4.5:2}" stroke-linecap="round" opacity="${big?1:0.45}"/>`;
  }).join('');
  const nums = [12,3,6,9].map((n,i)=>{
    const a = (i*90-90)*Math.PI/180;
    return `<text x="${(160+Math.cos(a)*96).toFixed(1)}" y="${(160+Math.sin(a)*96+9).toFixed(1)}" text-anchor="middle" font-size="26" font-weight="800" fill="${PALETTE.cocoa}">${n}</text>`;
  }).join('');
  return wrap('0 0 320 320', `
    <defs>${shadowDef('cf0')}</defs>
    <circle cx="160" cy="166" r="146" fill="${PALETTE.cocoa}"/>
    <circle cx="160" cy="160" r="146" fill="${PALETTE.wood}" stroke="${PALETTE.cocoa}" stroke-width="4"/>
    <circle cx="160" cy="160" r="134" fill="${PALETTE.paper}" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>
    ${ticks}${nums}
    <line x1="160" y1="160" x2="${(160+Math.cos(hAng)*hLen).toFixed(1)}" y2="${(160+Math.sin(hAng)*hLen).toFixed(1)}" stroke="${PALETTE.cocoa}" stroke-width="11" stroke-linecap="round"/>
    <line x1="160" y1="160" x2="${(160+Math.cos(mAng)*mLen).toFixed(1)}" y2="${(160+Math.sin(mAng)*mLen).toFixed(1)}" stroke="${PALETTE.coral}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="160" cy="160" r="10" fill="${PALETTE.sun}" stroke="${PALETTE.cocoa}" stroke-width="3.5"/>
  `, opts.class ? `class="${esc(opts.class)}"` : '');
}

export function cakeSvg(opts = {}) {
  const denominator = Number(opts.denominator) || 0;
  const selected = Array.isArray(opts.selected) ? opts.selected : [];
  const gid = U('ck');
  const x0 = 60, x1 = 360, w = x1 - x0, yTop = 118, yBot = 246;
  const sliceW = denominator > 0 ? w / denominator : w;
  let slices = '';
  for (let i = 0; i < Math.max(1, denominator); i++) {
    const sx = x0 + i * sliceW;
    const sw = sliceW;
    const isTaken = selected.includes(i);
    const shift = isTaken ? (i % 2 === 0 ? -16 : 16) : 0;
    const frosting = isTaken ? '#EED6DE' : '#F7B7D2';
    const sponge = isTaken ? '#F0D9BF' : '#FBE3BF';
    slices += `<g class="mc-cake-slice ${isTaken ? 'is-taken' : ''}" data-slice="${i}" transform="translate(${shift},0)">
      <path d="M${sx},${yTop} L${sx+sw},${yTop} L${sx+sw},${yBot} Q${(sx+sw/2).toFixed(1)},${yBot+8} ${sx},${yBot} Z"
        fill="${sponge}" stroke="${PALETTE.cocoa}" stroke-width="3.4" stroke-linejoin="round"/>
      <rect x="${sx}" y="170" width="${sw}" height="16" fill="#FFFDF8" pointer-events="none"/>
      <path d="M${sx},${yTop} C${sx+sw*0.25},${yTop+20} ${sx+sw*0.5},${yTop+4} ${sx+sw*0.72},${yTop+18} C${sx+sw*0.86},${yTop+24} ${sx+sw*0.94},${yTop+12} ${sx+sw},${yTop+12} L${sx+sw},${yTop-12} Q${(sx+sw/2).toFixed(1)},${yTop-24} ${sx},${yTop-12} Z"
        fill="${frosting}" stroke="${PALETTE.cocoa}" stroke-width="3.2" stroke-linejoin="round" pointer-events="none"/>
      <circle cx="${(sx+sw/2).toFixed(1)}" cy="${yTop-22}" r="10" fill="${PALETTE.coral}" stroke="${PALETTE.cocoa}" stroke-width="2.4" pointer-events="none"/>
      <path d="M${(sx+sw/2-3).toFixed(1)},${yTop-28} L${(sx+sw/2+1).toFixed(1)},${yTop-32}" stroke="${PALETTE.mintDark}" stroke-width="3" stroke-linecap="round" pointer-events="none"/>
    </g>`;
  }
  return wrap('40 72 340 214', `
    <defs>${shadowDef(gid)}
      <linearGradient id="${gid}p" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#EFE3D2"/>
      </linearGradient>
    </defs>
    ${shadowEllipse(210, 272, 164, 18, 0.45)}
    <ellipse cx="210" cy="256" rx="166" ry="26" fill="${PALETTE.cocoa}" pointer-events="none"/>
    <ellipse cx="210" cy="248" rx="166" ry="26" fill="url(#${gid}p)" stroke="${PALETTE.cocoa}" stroke-width="3.5" pointer-events="none"/>
    <path d="M68,256 Q210,278 352,256" fill="none" stroke="${PALETTE.sky}" stroke-width="3" opacity="0.8" pointer-events="none"/>
    ${denominator > 0 ? slices : `<g pointer-events="none">${slices}</g>`}
  `, opts.class ? `class="${esc(opts.class)}"` : '');
}
