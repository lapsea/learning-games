/* 独立专业评审反馈后的专项回归：P0 缺陷 + 经营闭环 + 横竖屏视觉 */
import { chromium } from '/Users/harvey/.dsh/profiles/desktop/node_modules/playwright/index.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const proj = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fileUrl = 'file://' + path.join(proj, '怪兽餐厅-小小厨师-新版.html');
const shots = path.join(proj, 'shots');
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--disable-dev-shm-usage', '--no-sandbox'],
});
const errors = [];
const ok = (n, d = '') => console.log(`PASS ${n}${d ? ' · ' + d : ''}`);

const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('PAGEERR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
await page.goto(fileUrl, { waitUntil: 'load' });
await page.evaluate(() => window.__MCGAME__.resetSave());
const stateOf = () => page.evaluate(() => window.__MCGAME__.getState());
const click = async (id) => page.click(`[data-testid="${id}"]`);

/* 1. 拼图 L 块四种旋转：UI 点角映射与 L_CELLS 完全一致 */
{
  const map = [3, 2, 0, 1]; // 目标 lRot -> 应该点的空格索引
  for (let rot = 0; rot < 4; rot++) {
    // 通过反复重出 compose 题直到拿到目标旋转
    let q = null;
    for (let t = 0; t < 60; t++) {
      q = await page.evaluate(() => window.__MCGAME__.debugOrder('shape', 4));
      if (q.data.kind === 'compose' && q.answer.lRot === rot) break;
    }
    assert.equal(q.data.kind, 'compose', '应能抽到拼图题');
    assert.equal(q.answer.lRot, rot, `应能抽到 lRot=${rot}`);
    await click('piece-L');
    await click(`puzzle-cell-${map[rot]}`);
    await click('piece-dot');
    await click(`puzzle-cell-${q.answer.dotPos}`);
    const ans = await page.evaluate(() => window.__MCGAME__.currentAnswer());
    const valid = await page.evaluate(([qq, aa]) => window.__MCGAME__.math.validate(qq, aa).correct, [q, ans]);
    assert.ok(valid, `lRot=${rot} 视觉补满方框应判对`);
    await page.click('[data-testid="wb-back"]');
  }
  ok('拼图 L 块四种旋转答案与视觉一致');
}

/* 2. 数字键盘撤销 */
{
  const q = await page.evaluate(() => window.__MCGAME__.debugOrder('addsub', 1));
  await click('key-7');
  assert.equal((await stateOf()).progress.answerInput, '7');
  await click('wb-undo');
  assert.equal((await stateOf()).progress.answerInput, '', '键盘输入应可撤销');
  await page.click('[data-testid="wb-back"]');
  ok('大数字键盘撤销有效');
}

/* 3. 家长调低上限：正在做的题与待接单全部即时合规 */
{
  await page.evaluate(() => window.__MCGAME__.gotoDay(1));
  await page.evaluate(() => window.__MCGAME__.setParent(Object.assign({}, window.__MCGAME__.getState().parent, { grade: 2, maxNumber: 20, denominators: [2, 4] })));
  await click('dock-start');
  await page.waitForTimeout(150);
  const first = (await stateOf()).guests.find(g => g.state !== 'done');
  await page.click(`[data-testid="guest-${first.guestId}"]`);
  await page.waitForTimeout(120);
  // 调低上限并关闭乘除法
  await page.evaluate(() => window.__MCGAME__.setParent(Object.assign({}, window.__MCGAME__.getState().parent, {
    enabled: Object.assign({}, window.__MCGAME__.getState().parent.enabled, { muldiv: false }),
    maxNumber: 20, denominators: [2, 4],
  })));
  const s = await stateOf();
  const inScope = (q) => {
    if (q.category === 'muldiv') return false;
    if (q.category === 'fraction') return [2, 4].includes(q.data.denominator);
    if (q.answerType === 'number') return Number(q.answer) <= 20;
    if (q.data && q.data.total) return q.data.total <= 20;
    return true;
  };
  assert.ok(inScope(s.activeOrder.question), '正在做的题应即时换到新范围');
  for (const g of s.guests.filter(x => x.state !== 'done')) {
    assert.ok(inScope(s.dayOrders[g.id].question), `待接单 ${g.id} 应合规`);
  }
  await page.click('[data-testid="wb-back"]');
  ok('家长设置变更即时重检当前与待接订单');
}

/* 4. 语音与提示不泄露答案 */
{
  const html = fs.readFileSync(path.join(proj, '怪兽餐厅-小小厨师-新版.html'), 'utf8');
  assert.ok(!html.includes('拖出${changeUnits}'), '找零语音不应报答案');
  assert.ok(!html.includes('点走 ${d.numerator} 份'), '分蛋糕提示不应报分子');
  assert.ok(!html.includes('客人要的是 ${d.denominator}'), '切错提示不应报分母');
  assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(html), '离线包不应有外链');
  assert.ok(!html.includes('roundRect'), '不应使用老 iPad 不支持的 roundRect');
  ok('语音提示不泄题 · 离线无外链 · Safari 兼容');
}

/* 5. 厨具 / 菜谱 / 员工真实生效 */
{
  await page.evaluate(() => window.__MCGAME__.resetSave());
  await click('home-start');
  await page.waitForTimeout(120);
  await page.evaluate(() => {
    // 给足金币以验证购买 → 加成 → 指派完整经济闭环
    const raw = JSON.parse(localStorage.getItem('monsterChefV2Save'));
    raw.coins = 600;
    localStorage.setItem('monsterChefV2Save', JSON.stringify(raw));
  });
  await page.reload({ waitUntil: 'load' });
  await click('home-start');
  await page.waitForTimeout(150);
  const baseTip = (await stateOf()).tipPerOrder;
  assert.equal(baseTip, 0);

  await click('dock-shop');
  await click('tab-equipment');
  await click('buy-equipment:oven');
  assert.ok((await stateOf()).equipment.includes('oven'));
  assert.equal((await stateOf()).tipPerOrder, 2, '暖暖烤箱应提升每单收益');

  await click('tab-recipes');
  await click('buy-recipe:muffin');
  assert.ok((await stateOf()).recipes.includes('muffin'));

  await click('tab-staff');
  await click('buy-staff:greeter');
  let s = await stateOf();
  assert.ok(s.staff.some(x => x.id === 'greeter' && x.assigned));
  assert.equal(s.tipPerOrder, 4, '员工上岗应提升每单收益');
  await click('assign-greeter');
  s = await stateOf();
  assert.equal(s.staff.find(x => x.id === 'greeter').assigned, false, '员工可休息');
  assert.equal(s.tipPerOrder, 2, '休息后不再加成');
  await click('assign-greeter');
  await click('modal-close');
  assert.ok(await page.locator('.mc-staff-sprite').count() >= 1, '上岗员工应出现在全景中');
  ok('厨具加成 · 菜谱解锁 · 员工上岗/休息均有真实效果');
}

/* 6. 主题活动视觉与分店独立进度 */
{
  await page.evaluate(() => window.__MCGAME__.gotoDay(3));
  await page.waitForTimeout(150);
  assert.equal(await page.locator('.mc-pano-svg').getAttribute('data-theme'), 'birthday');
  await page.screenshot({ path: path.join(shots, 'v2-r2-birthday.png') });
  const intro = page.locator('[data-testid="event-start"]');
  if (await intro.count()) await intro.click();
  ok('生日宴主题装饰与横幅可见');

  // 解锁甜品屋并切换，验证分店独立进度
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('monsterChefV2Save'));
    if (!raw.branches.some(b => b.id === 'dessert')) raw.branches.push({ id:'dessert', name:'甜品屋', theme:'dessert', unlocked:true });
    localStorage.setItem('monsterChefV2Save', JSON.stringify(raw));
  });
  await page.reload({ waitUntil: 'load' });
  await click('home-start');
  await page.waitForTimeout(150);
  await click('dock-branch');
  await click('branch-dessert');
  await page.waitForTimeout(180);
  const s = await stateOf();
  assert.equal(s.branchId, 'dessert');
  assert.equal(s.day, 1, '新分店应从第 1 天开始');
  assert.equal(s.orderIndex, 0, '新分店应有独立订单进度');
  assert.equal(await page.locator('.mc-pano-svg').getAttribute('data-theme'), 'dessert');
  await page.screenshot({ path: path.join(shots, 'v2-r2-branch-dessert.png') });
  ok('分店独立进度与专属主题');
}

/* 7. 新版货架、正面蛋糕与 iPad 横竖屏截图 */
{
  await page.evaluate(() => window.__MCGAME__.resetSave());
  await page.reload({ waitUntil: 'load' });
  await click('home-start');
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, 'v2-r2-restaurant.png') });
  await click('dock-shop');
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(shots, 'v2-r2-shop-shelf.png') });
  await click('modal-close');
  await page.evaluate(() => window.__MCGAME__.debugOrder('fraction', 3));
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(shots, 'v2-r2-cake-whole.png') });
  await click('cut-3');
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(shots, 'v2-r2-cake-cut.png') });
  ok('新版餐厅 / 货架 / 正面蛋糕截图已生成');
}

for (const [label, viewport] of [
  ['ipad-landscape', { width: 1024, height: 768 }],
  ['ipad-portrait', { width: 768, height: 1024 }],
]) {
  const c2 = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true });
  const p2 = await c2.newPage();
  p2.on('pageerror', e => errors.push(`PAGEERR(${label}): ` + e.message));
  await p2.goto(fileUrl, { waitUntil: 'load' });
  await p2.evaluate(() => window.__MCGAME__.resetSave());
  await p2.evaluate(() => window.__MCGAME__.debugOrder('addsub', 3));
  await p2.waitForTimeout(150);
  await p2.screenshot({ path: path.join(shots, `v2-r2-${label}-workbench.png`) });
  await p2.evaluate(() => window.__MCGAME__.debugOrder('fraction', 2));
  await p2.waitForTimeout(120);
  await p2.screenshot({ path: path.join(shots, `v2-r2-${label}-cake.png`) });
  await c2.close();
  ok(`iPad ${label} 截图已生成`);
}

console.log('=== ERRORS ===');
console.log(errors.length ? errors.join('\n') : 'ERRORS: none');
await browser.close();
if (errors.length) process.exit(1);
