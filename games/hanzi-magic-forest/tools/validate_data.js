#!/usr/bin/env node
'use strict';

/**
 * 汉字魔法数据库校验脚本
 * 运行: node tools/validate_data.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHAR_FILE = path.join(ROOT, 'data', 'characters.json');
const RECIPE_FILE = path.join(ROOT, 'data', 'recipes.json');

const EFFECTS = new Set([
  'rain', 'snow', 'wind', 'sun', 'moon', 'star', 'cloud', 'thunder',
  'rainbow', 'mist', 'tree', 'forest', 'flower', 'grass', 'leaf', 'fruit',
  'bamboo', 'mushroom', 'mountain', 'water', 'river', 'lake', 'sea',
  'stone', 'earth', 'field', 'bridge', 'bird', 'fish', 'butterfly',
  'rabbit', 'fox', 'frog', 'cat', 'dog', 'horse', 'fire', 'light',
  'glow', 'dream', 'heart', 'magic', 'crystal', 'lantern', 'sparkle',
  'bloom', 'wave', 'grow', 'default',
]);

// 现代汉语普通话全部合法无声调音节
const BASE_SYLLABLES = new Set(`
a ai an ang ao
ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo
da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo
e ei en eng er
fa fan fang fei fen feng fiao fo fou fu
ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo
ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lue lun luo lü lüe
ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nü nüe nun nuo
o ou
pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo
ta tai tan tang tao te tei teng ti tian tiao tie ting tong tou tu tuan tui tun tuo
wa wai wan wang wei wen weng wo wu
xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
ya yan yang yao ye yi yin ying yong you yu yuan yue yun
za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo
`.trim().split(/\s+/));

const TONED_MARKS = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  'ü': ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};
const MARK_TO_BASE = {};
for (const [base, marks] of Object.entries(TONED_MARKS)) {
  marks.forEach((m, idx) => { MARK_TO_BASE[m] = { base, tone: idx + 1 }; });
}
const TONE_CHAR_RE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/u;

/** 按普通话标调规则，把无声调音节 + 声调(1..4) 转成带调音节 */
function markTone(syllable, tone) {
  let pos = -1;
  if (syllable.includes('a')) pos = syllable.indexOf('a');
  else if (syllable.includes('e')) pos = syllable.indexOf('e');
  else if (syllable.includes('o')) pos = syllable.indexOf('o');
  else if (syllable.includes('iu')) pos = syllable.indexOf('iu') + 1;
  else if (syllable.includes('ui')) pos = syllable.indexOf('ui') + 1;
  else {
    for (let i = syllable.length - 1; i >= 0; i--) {
      if ('iuü'.includes(syllable[i])) { pos = i; break; }
    }
  }
  if (pos < 0) return null;
  const ch = syllable[pos];
  return syllable.slice(0, pos) + TONED_MARKS[ch][tone - 1] + syllable.slice(pos + 1);
}

/** 严格校验带声调拼音：字符合法、音节存在、声调数字与标调位置正确 */
function isValidPinyin(input) {
  if (typeof input !== 'string' || !input) return false;
  const p = input.normalize('NFC');
  if (!/^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/u.test(p)) return false;
  let marks = 0;
  let base = '';
  let tone = 0;
  for (const ch of p) {
    if (MARK_TO_BASE[ch]) {
      marks++;
      if (marks > 1) return false;
      tone = MARK_TO_BASE[ch].tone;
      base += MARK_TO_BASE[ch].base;
    } else {
      base += ch;
    }
  }
  if (marks !== 1 || !BASE_SYLLABLES.has(base)) return false;
  return markTone(base, tone) === p;
}

/** 字理白名单：会意字优先；形声字必须明确标注「形旁表意 + 声旁表读音」 */
const RECIPE_WHITELIST = new Map([
  // 会意（32 条）
  ['木+木=林', '会意'], ['林+木=森', '会意'], ['日+月=明', '会意'],
  ['山+山=出', '会意'], ['火+火=炎', '会意'], ['人+人=从', '会意'],
  ['从+人=众', '会意'], ['女+子=好', '会意'], ['田+力=男', '会意'],
  ['小+大=尖', '会意'], ['上+下=卡', '会意'], ['白+水=泉', '会意'],
  ['木+目=相', '会意'], ['人+木=休', '会意'], ['山+石=岩', '会意'],
  ['小+土=尘', '会意'], ['禾+火=秋', '会意'], ['人+言=信', '会意'],
  ['人+山=仙', '会意'], ['水+目=泪', '会意'], ['鱼+羊=鲜', '会意'],
  ['口+鸟=鸣', '会意'], ['手+目=看', '会意'], ['一+大=天', '会意'],
  ['门+日=间', '会意'], ['日+十=早', '会意'], ['田+心=思', '会意'],
  ['夕+夕=多', '会意'], ['门+人=闪', '会意'], ['爪+木=采', '会意'],
  ['竹+毛=笔', '会意'], ['林+夕=梦', '会意'],
  // 形声（6 条，d 必须含形旁、声旁与「表读音」说明）
  ['女+马=妈', '形声'], ['父+巴=爸', '形声'], ['木+公=松', '形声'],
  ['水+青=清', '形声'], ['土+也=地', '形声'], ['门+口=问', '形声'],
]);

/** 核心特效与魔法短句的低级矛盾守卫（防止回归） */
const EFFECT_FORBIDDEN = {
  tree: ['小木马', '小书桌', '小木船'],
  forest: ['鸟儿唱歌'],
  flower: ['蝴蝶飞舞'],
  heart: ['去爬山', '讲个好故事'],
};

const errors = [];
function check(cond, msg) { if (!cond) errors.push(msg); }

const chars = JSON.parse(fs.readFileSync(CHAR_FILE, 'utf8'));
const recipes = JSON.parse(fs.readFileSync(RECIPE_FILE, 'utf8'));

check(Array.isArray(chars), 'characters.json 必须是数组');
check(Array.isArray(recipes), 'recipes.json 必须是数组');
if (!Array.isArray(chars) || !Array.isArray(recipes)) {
  console.error(errors.join('\n'));
  process.exit(1);
}

check(chars.length === 500, `字表总数应为 500，实际 ${chars.length}`);

const seenChars = new Map();
const themeCounts = [0, 0, 0, 0, 0];
chars.forEach((item, idx) => {
  const tag = `characters[${idx}]`;
  check(item && typeof item === 'object', `${tag} 必须是对象`);
  if (!item || typeof item !== 'object') return;

  check(item.id === idx, `${tag} id 应为 ${idx}，实际 ${item.id}`);
  check(typeof item.c === 'string' && /^[\u4e00-\u9fff]$/.test(item.c), `${tag} c 不是单个简体汉字: ${item.c}`);
  check(!seenChars.has(item.c), `${tag} 汉字重复: ${item.c} (首次出现于 id=${seenChars.get(item.c)})`);
  seenChars.set(item.c, idx);

  check(Number.isInteger(item.t) && item.t >= 0 && item.t <= 4, `${tag} t 非法: ${item.t}`);
  check(item.t === Math.floor(idx / 100), `${tag} 主题顺序不连续: t=${item.t}`);
  if (Number.isInteger(item.t) && item.t >= 0 && item.t <= 4) themeCounts[item.t]++;

  check(isValidPinyin(item.p), `${tag} 拼音格式不合法: ${item.p} (${item.c})`);
  check(typeof item.w === 'string' && item.w.length === 2 && item.w.includes(item.c),
    `${tag} w 应为包含该字的双字词: ${item.w} (${item.c})`);
  check(EFFECTS.has(item.e), `${tag} 视觉效果 key 不在枚举内: ${item.e}`);
  check(typeof item.d === 'string' && item.d.length > 0 && item.d.length <= 14,
    `${tag} d 应 ≤14 字: ${item.d} (${item.d.length})`);
  if (typeof item.d === 'string') {
    for (const bad of (EFFECT_FORBIDDEN[item.e] || [])) {
      check(!item.d.includes(bad), `${tag} d 与特效 ${item.e} 矛盾: ${item.d} (含「${bad}」)`);
    }
  }
});

themeCounts.forEach((n, t) => check(n === 100, `主题 t=${t} 应恰好 100 字，实际 ${n}`));

check(recipes.length >= 30 && recipes.length <= 40, `配方数应在 30~40 之间，实际 ${recipes.length}`);
const seenRecipes = new Set();
const seenResults = new Map();
const recipeTypes = { 会意: 0, 形声: 0 };
recipes.forEach((item, idx) => {
  const tag = `recipes[${idx}]`;
  check(item && typeof item === 'object', `${tag} 必须是对象`);
  if (!item || typeof item !== 'object') return;

  for (const k of ['a', 'b', 'r']) {
    check(typeof item[k] === 'string' && /^[\u4e00-\u9fff]$/.test(item[k]), `${tag} ${k} 不是单个汉字: ${item[k]}`);
    check(seenChars.has(item[k]), `${tag} ${k} 不在 500 字表内: ${item[k]}`);
  }
  check(EFFECTS.has(item.e), `${tag} e 不在枚举内: ${item.e}`);
  check(typeof item.d === 'string' && item.d.length > 0 && item.d.length <= 14,
    `${tag} d 应 ≤14 字: ${item.d} (${item.d.length})`);

  const key = `${item.a}+${item.b}=${item.r}`;
  check(!seenRecipes.has(key), `${tag} 配方重复: ${key}`);
  seenRecipes.add(key);
  check(!seenResults.has(item.r), `${tag} 合字结果重复: ${item.r} (已有 ${seenResults.get(item.r)})`);
  seenResults.set(item.r, key);

  const zhiliType = RECIPE_WHITELIST.get(key);
  check(Boolean(zhiliType), `${tag} 配方不在字理白名单内: ${key}`);
  if (zhiliType) {
    recipeTypes[zhiliType]++;
    if (zhiliType === '形声') {
      check(typeof item.d === 'string' && item.d.includes('表读音'),
        `${tag} 形声字配方 d 必须说明声旁表读音: ${key} -> ${item.d}`);
      check(typeof item.d === 'string' && item.d.includes(item.a) && item.d.includes(item.b),
        `${tag} 形声字配方 d 应写出形旁与声旁: ${key} -> ${item.d}`);
    } else {
      check(typeof item.d === 'string' && !item.d.includes('表读音'),
        `${tag} 会意字配方 d 不应写声旁说明: ${key} -> ${item.d}`);
    }
  }
});

function hasRecipe(a, b, r) {
  return recipes.some(x => x.a === a && x.b === b && x.r === r);
}
check(hasRecipe('木', '木', '林'), '缺少必备配方 木+木=林');
check(hasRecipe('林', '木', '森'), '缺少必备配方 林+木=森');

if (errors.length > 0) {
  console.error(`校验失败，共 ${errors.length} 项错误：`);
  errors.slice(0, 60).forEach(e => console.error('  - ' + e));
  if (errors.length > 60) console.error(`  ... 其余 ${errors.length - 60} 项省略`);
  process.exit(1);
}

console.log('✅ 校验通过');
console.log(`   字表总数: ${chars.length}（唯一汉字 ${seenChars.size} 个）`);
console.log(`   主题分布: ${themeCounts.map((n, t) => `t=${t}:${n}`).join('  ')}`);
console.log(`   配方数量: ${recipes.length}（会意 ${recipeTypes['会意']} 条，形声 ${recipeTypes['形声']} 条）`);
console.log(`   前 10 个字: ${chars.slice(0, 10).map(x => `${x.c}(${x.p})`).join(' ')}`);
