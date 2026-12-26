import { chromium } from '/Users/harvey/.dsh/profiles/desktop/node_modules/playwright/index.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
const results = [];
function ok(name, detail = '') { results.push(`PASS ${name}${detail ? ' · ' + detail : ''}`); console.log(`PASS ${name}${detail ? ' · ' + detail : ''}`); }

const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('PAGEERR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
await page.goto(fileUrl, { waitUntil: 'load' });
await page.evaluate(() => window.__MCGAME__.resetSave());

const qOf = () => page.evaluate(() => window.__MCGAME__.currentQuestion());
const stateOf = () => page.evaluate(() => window.__MCGAME__.getState());
async function click(testid) { await page.click(`[data-testid="${testid}"]`); }
async function submit(waitMs = 1250) {
  await click('wb-submit');
  await page.waitForTimeout(waitMs);
}

/* ---------- 八类题型真实 UI 操作求解 ---------- */
async function solve(q, opts = {}) {
  const d = q.data;
  switch (q.answerType) {
    case 'number': {
      if (q.workspace === 'ingredients' && await page.locator('[data-testid="merge-btn"]').count()) await click('merge-btn');
      for (const ch of String(q.answer)) await click(`key-${ch}`);
      break;
    }
    case 'slice': {
      await click(`cut-${d.denominator}`);
      for (let i = 0; i < d.numerator; i++) await page.click(`[data-slice="${i}"]`);
      break;
    }
    case 'coins': {
      let coins = opts.coins;
      if (!coins) {
        coins = [];
        let rem = d.changeUnits;
        for (const c of [10,5,2,1]) while (rem >= c) { coins.push(c); rem -= c; }
      }
      for (const c of coins) await click(`coin-${c}`);
      break;
    }
    case 'clock': {
      const cur = await page.evaluate(() => window.__MCGAME__.currentAnswer());
      const target = d.targetHour * 60 + d.targetMin;
      let now = cur.hour * 60 + cur.minute;
      let guard = 0;
      while (now !== target && guard++ < 40) {
        const diff = target - now;
        if (Math.abs(diff) >= 60 && (diff > 0 ? now % 60 <= target % 60 : true)) {
          await page.click(`[data-dh="${diff > 0 ? 1 : -1}"]`);
          now = ((cur.hour + (diff > 0 ? 1 : -1)) % 24 + 24) % 24 * 60 + cur.minute;
          // 重新读取，避免估算误差
          const c2 = await page.evaluate(() => window.__MCGAME__.currentAnswer());
          now = c2.hour * 60 + c2.minute;
        } else {
          const step = diff > 0 ? d.step : -d.step;
          await page.click(`[data-dm="${step}"]`);
          const c2 = await page.evaluate(() => window.__MCGAME__.currentAnswer());
          now = c2.hour * 60 + c2.minute;
        }
      }
      break;
    }
    case 'compare': {
      const map = { '>':'sym-gt', '<':'sym-lt', '=':'sym-eq' };
      await click(map[q.answer]);
      break;
    }
    case 'share': {
      const total = d.total, groups = d.groups;
      for (let i = 0; i < total; i++) {
        await click('share-source');
        await click(`share-plate-${i % groups}`);
      }
      break;
    }
    case 'puzzle': {
      if (d.kind === 'pattern') await click(`opt-${q.answer}`);
      else {
        const corner = q.answer.dotPos;
        await click('piece-L');
        await click(`puzzle-cell-${corner}`);
        await click('piece-dot');
        await click(`puzzle-cell-${corner}`);
      }
      break;
    }
  }
}

await page.evaluate(() => window.__MCGAME__.setParent(Object.assign({}, window.__MCGAME__.getState().parent, { grade:2 })));

const CATS = ['addsub','muldiv','mixed','fraction','money','time','compare','shape'];
for (const cat of CATS) {
  // 每类至少跑两档难度，覆盖 compare 的 compare/share 与 shape 的 pattern/compose
  const levels = cat === 'compare' || cat === 'shape' ? [1, 4] : [1, 3];
  for (const lvl of levels) {
    const q = await page.evaluate(([c,l]) => window.__MCGAME__.debugOrder(c,l), [cat,lvl]);
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(shots, `v2-cat-${cat}-L${lvl}.png`) });
    // 先故意提交一次初始/空答案（若恰好正确则跳过错误分支），验证温和反馈不扣金币
    const coinsBefore = (await stateOf()).coins;
    const initialCorrect = await page.evaluate(() => {
      const q = window.__MCGAME__.currentQuestion();
      return window.__MCGAME__.math.validate(q, window.__MCGAME__.currentAnswer()).correct;
    });
    if (!initialCorrect) {
      await click('wb-submit');
      await page.waitForTimeout(180);
      const sWrong = await stateOf();
      assert.equal(sWrong.coins, coinsBefore, '答错不应扣金币');
      assert.ok(await page.locator('[data-testid="wb-hint"]').isVisible(), '答错应出现温和提示');
    }
    await solve(q);
    const ans = await page.evaluate(() => window.__MCGAME__.currentAnswer());
    const valid = await page.evaluate(([qq,aa]) => window.__MCGAME__.math.validate(qq,aa).correct, [q,ans]);
    assert.ok(valid, `${cat} L${lvl} UI 操作答案应通过校验`);
    await submit();
    const s = await stateOf();
    assert.equal(s.coins, coinsBefore + 10, `${cat} L${lvl} 应奖励 10 金币`);
    ok(`${cat} L${lvl}`, q.expression);
  }
}

/* ---------- 等价答案验证 ---------- */
{
  const q = await page.evaluate(() => window.__MCGAME__.debugOrder('money', 2));
  const d = q.data;
  if (d.changeUnits >= 3) {
    const coins = [];
    let rem = d.changeUnits;
    for (const c of [5,2,1]) while (rem >= c && (c !== 2 || rem !== 2)) { coins.push(c); rem -= c; }
    while (rem > 0) { coins.push(1); rem -= 1; }
    const other = Array(d.changeUnits).fill(1);
    const check = (cc) => page.evaluate(([qq, coins2, u]) =>
      window.__MCGAME__.math.validate(Object.assign({}, qq, { data: Object.assign({}, qq.data, { unit: u }) }), coins2).correct,
      [q, cc, d.unit || 100]);
    assert.ok(await check(coins), '组合 A 应通过');
    assert.ok(await check(other), '等价 1+1+1 组合应通过');
  }
  ok('金币等价组合校验');
  await page.click('[data-testid="wb-back"]');
  await page.waitForTimeout(150);
}

/* ---------- 家长设置：只开一类 + 关闭乘除法 ---------- */
{
  const single = Object.assign({}, (await stateOf()).parent, {
    enabled: Object.fromEntries(CATS.map(c => [c, c === 'addsub'])), maxNumber: 20, carryBorrow: false,
  });
  await page.evaluate(p => window.__MCGAME__.setParent(p), single);
  const q = await page.evaluate(() => window.__MCGAME__.debugOrder('addsub', 1));
  assert.equal(q.category, 'addsub');
  assert.ok(q.data.a <= 20 && q.data.b <= 20);
  ok('家长仅开加减法 + 上限 20');
  await page.click('[data-testid="wb-back"]');
  await page.waitForTimeout(150);

  const noMul = Object.assign({}, single, {
    enabled: Object.fromEntries(CATS.map(c => [c, c !== 'muldiv'])),
    maxNumber: 100, carryBorrow: true,
  });
  await page.evaluate(p => window.__MCGAME__.setParent(p), noMul);
  await page.evaluate(() => window.__MCGAME__.gotoDay(3));
  await page.waitForTimeout(250);
  const evVisible = await page.locator('[data-testid="event-start"]').isVisible();
  assert.ok(evVisible, '第 3 天应出现生日宴主题活动');
  await click('event-start');
  await page.waitForTimeout(250);
  const gs = await stateOf();
  assert.ok(gs.guests.every(g => g.eventTag === 'birthday' || g.eventTag == null), '活动订单标记正确');
  assert.ok(!gs.guests.some(g => (g.expression || '').includes('×') || (g.expression || '').includes('÷')), '关闭乘除法后活动订单不得出现乘除');
  ok('关闭乘除法后生日宴范围合规', gs.guests.map(g => g.expression).join(' | '));
}

/* ---------- 完成一整天（含活动）→ 庆典 → 开分店 ---------- */
{
  let guard = 0;
  while (guard++ < 8) {
    const s = await stateOf();
    if (s.modalOpen) {
      if (await page.locator('[data-testid="event-finish"]').count()) { await click('event-finish'); continue; }
      if (await page.locator('[data-testid="summary-next"]').count()) break;
    }
    const g = page.locator('.mc-guest.is-ready').first();
    if (await g.count()) {
      await g.click();
      await page.waitForTimeout(150);
      const q = await qOf();
      await solve(q);
      await submit(1150);
      continue;
    }
    await page.waitForTimeout(200);
  }
  const s = await stateOf();
  assert.equal(s.orderIndex, 5, '一天应完成 5 单');
  assert.ok(s.branches.length > 1, '完成庆典应开放分店');
  ok('生日宴庆典与新分店开放', s.branches.map(b => b.name).join(' / '));
}

/* ---------- 打烊结算 → 买装修 → 摆放 → 刷新恢复 ---------- */
{
  if (await page.locator('[data-testid="summary-shop"]').count()) await click('summary-shop');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(shots, 'v2-05-shop.png') });
  const s = await stateOf();
  const affordable = ['curtain','plant','banner','rug'].find(id => {
    const prices = { curtain:30, plant:35, banner:35, rug:40 };
    return s.coins >= prices[id] && !s.decor.some(d => d.id === id) && !s.decorStore.some(d => d.id === id);
  });
  assert.ok(affordable, '应能买得起至少一件装饰');
  await click(`buy-decor:${affordable}`);
  await page.waitForTimeout(200);
  await click('modal-close');
  await page.waitForTimeout(150);
  await click('dock-decor');
  await page.waitForTimeout(180);
  await click(`toggle-decor-${affordable}`);
  await page.waitForTimeout(180);
  await click('modal-close');
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(shots, 'v2-06-decorated.png') });
  const before = await stateOf();
  assert.ok(before.decor.some(d => d.id === affordable), '装饰应摆进店里');

  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(300);
  const after = await stateOf();
  assert.equal(after.decor.length, before.decor.length, '刷新后装饰应保留');
  assert.equal(after.coins, before.coins, '刷新后金币应保留');
  assert.equal(after.day, before.day, '刷新后营业日应保留');
  ok('存档恢复（金币/装饰/营业日）');
}

/* ---------- 暂停 / 继续 / 家长设置入口 ---------- */
{
  await click('home-start');
  await page.waitForTimeout(150);
  await click('hud-pause');
  await page.waitForTimeout(150);
  assert.ok(await page.locator('[data-testid="pause-parent"]').isVisible());
  await page.screenshot({ path: path.join(shots, 'v2-07-pause.png') });
  await click('pause-parent');
  await page.waitForTimeout(180);
  assert.ok(await page.locator('[data-testid="parent-save"]').isVisible());
  await page.screenshot({ path: path.join(shots, 'v2-08-parent.png') });
  await click('parent-save');
  await page.waitForTimeout(150);
  ok('暂停与家长设置入口');
}

/* ---------- iPad 横竖屏截图 ---------- */
for (const [w,h,tag] of [[1024,768,'ipad-landscape'],[768,1024,'ipad-portrait']]) {
  await page.setViewportSize({ width:w, height:h });
  await page.evaluate(() => window.__MCGAME__.debugOrder('muldiv', 2));
  await page.waitForTimeout(220);
  await page.screenshot({ path: path.join(shots, `v2-09-${tag}-plates.png`) });
  await page.evaluate(() => {
    const q = window.__MCGAME__.debugOrder('addsub', 3);
    return q;
  });
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(shots, `v2-10-${tag}-keypad.png`) });
}

console.log('\n=== SUMMARY ===');
console.log(results.join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
if (errors.length) process.exit(1);
