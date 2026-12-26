/* 最终验收：离线零依赖、静音与存档分离、刷新恢复、桌面/iPad 横竖屏无溢出与无裁切 */
import { chromium } from '/Users/harvey/.dsh/profiles/desktop/node_modules/playwright/index.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const proj = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(proj, '怪兽餐厅-小小厨师-新版.html');
const fileUrl = 'file://' + htmlPath;
const shots = path.join(proj, 'shots');
const html = fs.readFileSync(htmlPath, 'utf8');
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--disable-dev-shm-usage', '--no-sandbox'],
});
const errors = [];
const ok = (n, d = '') => console.log(`PASS ${n}${d ? ' · ' + d : ''}`);

/* 1. 单文件离线静态检查 */
{
  const urls = html.match(/https?:\/\/[^"'\s<>)]+/g) || [];
  const external = urls.filter(u => !/^https?:\/\/(www\.w3\.org|www\.w3\.org\/2000\/svg|www\.w3\.org\/1999\/xhtml)/.test(u));
  assert.deepEqual(external, [], `不应存在外部网络 URL：${external.join(', ')}`);
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|roundRect\s*\(|<script[^>]+src=|<link[^>]+href=/.test(html), '不应有网络请求或外链资源或 Safari 15 不兼容 API');
  assert.ok(html.includes('monsterChefV2Save') && !html.includes('monsterChefSaveV1'), '应使用新版独立存档键且不含旧版键');
  ok('离线单文件零外链 · 无 Safari 15 不兼容 API · 新旧存档键分离', `${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
}

/* 2. 断网环境实操完整一单 + 静音开关 + 刷新恢复 */
const offCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true });
const off = await offCtx.newPage();
off.on('pageerror', e => errors.push('OFF PAGEERR: ' + e.message));
off.on('console', m => { if (m.type() === 'error') errors.push('OFF CONSOLE: ' + m.text()); });
await off.goto(fileUrl, { waitUntil: 'load' });
await off.evaluate(() => {
  window.__MCGAME__.resetSave();
  // 预置旧版存档，验证新版不会覆盖或读取旧键
  localStorage.setItem('monsterChefSaveV1', JSON.stringify({ legacy: true, coins: 9999 }));
  const s = window.__MCGAME__.getState();
  window.__MCGAME__.setParent(Object.assign({}, s.parent, {
    enabled: Object.fromEntries(Object.keys(s.parent.enabled).map(c => [c, c === 'addsub'])),
  }));
});
await off.click('[data-testid="home-start"]');
await off.waitForTimeout(160);
const stateOf = (p = off) => p.evaluate(() => window.__MCGAME__.getState());
let st = await stateOf();
assert.equal(st.screen, 'restaurant');
assert.ok(st.guests.length === 5, '首日应有 5 位客人');
const first = st.guests[0];
await off.click(`[data-testid="guest-${first.guestId}"]`);
await off.waitForTimeout(130);
const q = await off.evaluate(() => window.__MCGAME__.currentQuestion());
assert.equal(q.category, 'addsub');
const coinsBefore = (await stateOf()).coins;
for (const ch of String(q.answer)) await off.click(`[data-testid="key-${ch}"]`);
await off.click('[data-testid="wb-submit"]');
await off.waitForTimeout(1250);
st = await stateOf();
assert.equal(st.coins, coinsBefore + 10 + st.tipPerOrder, '断网完成订单应正常获得金币');
assert.equal(await off.evaluate(() => localStorage.getItem('monsterChefSaveV1')), JSON.stringify({ legacy: true, coins: 9999 }), '旧版存档不应被改动');
ok('断网模式完整接单、作答、上菜与金币结算', `${q.expression} → +${10 + st.tipPerOrder}`);

/* 静音开关 */
await off.click('[data-testid="hud-pause"]');
await off.waitForTimeout(120);
await off.click('[data-testid="pause-sfx"]');
await off.click('[data-testid="pause-voice"]');
st = await stateOf();
assert.equal(st.sound.sfx, false);
assert.equal(st.sound.voice, false);
await off.click('[data-testid="pause-resume"]');
await off.waitForTimeout(120);
ok('音效与语音可独立关闭并写入存档');

/* 刷新恢复 */
const before = await stateOf();
await off.reload({ waitUntil: 'load' });
await off.waitForTimeout(160);
const after = await stateOf();
assert.equal(after.day, before.day);
assert.equal(after.coins, before.coins);
assert.equal(after.sound.sfx, false);
assert.equal(after.sound.voice, false);
assert.equal(after.orderIndex, before.orderIndex);
assert.ok(after.guests.length === 5, '刷新后应恢复当日客人队列');
ok('刷新后恢复营业日、金币、订单进度与静音设置');
await offCtx.close();

/* 2.5 减法实操：真实划掉要拿走的实物，按钮与气泡语义一致 */
{
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage();
  await p.goto(fileUrl, { waitUntil: 'load' });
  await p.evaluate(() => window.__MCGAME__.resetSave());
  let q = null;
  for (let t = 0; t < 80; t++) {
    q = await p.evaluate(() => window.__MCGAME__.debugOrder('addsub', 2));
    if (q.data.op === '-') break;
  }
  assert.equal(q.data.op, '-', '应能抽到减法题');
  const label = await p.locator('[data-testid="merge-btn"]').innerText();
  assert.equal(label.trim(), '拿走这些', '减法题按钮不应写「合起来」');
  const bubble = await p.locator('.mc-wb-order-bubble__text').innerText();
  assert.ok(bubble.includes('拿走'), '减法气泡动作词应与实物操作一致');
  await p.click('[data-testid="merge-btn"]');
  await p.waitForTimeout(120);
  const taken = await p.locator('[data-testid="basket-a"] .mc-unit.is-taken').count();
  assert.ok(taken > 0, '点击后左篮应真实划掉被拿走的实物');
  const leftValue = await p.evaluate(() => Array.from(document.querySelectorAll('[data-testid="basket-a"] .mc-unit:not(.is-taken)'))
    .reduce((s, el) => s + Number(el.dataset.v || 0), 0));
  assert.equal(leftValue, q.data.a - q.data.b, '未被划掉的实物总量应等于减法答案');
  await p.screenshot({ path: path.join(shots, 'v2-final-subtract-takeaway.png') });
  ok('减法真实划掉实物 · 按钮与气泡语义一致', `${q.expression} · 拿走 ${taken} 单元`);
  await c.close();
}

/* 3. 桌面 / iPad 横竖屏布局与关键按钮可见性 */
const views = [
  { name: 'desktop', width: 1280, height: 800, isMobile: false },
  { name: 'ipad-landscape', width: 1024, height: 768, isMobile: true, hasTouch: true },
  { name: 'ipad-portrait', width: 768, height: 1024, isMobile: true, hasTouch: true },
];
for (const v of views) {
  const c = await browser.newContext({ viewport: { width: v.width, height: v.height }, isMobile: v.isMobile, hasTouch: Boolean(v.hasTouch) });
  const p = await c.newPage();
  p.on('pageerror', e => errors.push(`${v.name} PAGEERR: ` + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push(`${v.name} CONSOLE: ` + m.text()); });
  await p.goto(fileUrl, { waitUntil: 'load' });
  await p.evaluate(() => window.__MCGAME__.resetSave());
  await p.click('[data-testid="home-start"]');
  await p.waitForTimeout(160);
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `${v.name} 餐厅不应横向溢出 (${overflow}px)`);
  await p.screenshot({ path: path.join(shots, `v2-final-${v.name}-restaurant.png`) });

  await p.evaluate(() => window.__MCGAME__.debugOrder('addsub', 2));
  await p.waitForTimeout(150);
  const wbOverflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(wbOverflow <= 1, `${v.name} 操作台不应横向溢出 (${wbOverflow}px)`);
  const submitBox = await p.locator('[data-testid="wb-submit"]').boundingBox();
  assert.ok(submitBox && submitBox.y >= 0 && submitBox.y + submitBox.height <= v.height + 1, `${v.name} 上菜按钮应完整可见`);
  const keyBox = await p.locator('[data-testid="key-9"]').boundingBox();
  assert.ok(keyBox && keyBox.y >= 0 && keyBox.y + keyBox.height <= v.height + 1, `${v.name} 数字键盘应完整可见`);
  await p.screenshot({ path: path.join(shots, `v2-final-${v.name}-workbench.png`) });

  await p.evaluate(() => window.__MCGAME__.debugOrder('fraction', 1));
  await p.waitForTimeout(150);
  const cakeWrap = await p.locator('[data-testid="cake-wrap"] svg').boundingBox();
  assert.ok(cakeWrap && cakeWrap.y >= 0 && cakeWrap.y + cakeWrap.height <= v.height - 80, `${v.name} 蛋糕应完整位于底栏之上`);
  await p.screenshot({ path: path.join(shots, `v2-final-${v.name}-cake.png`) });
  ok(`${v.name} 无横向溢出 · 按钮/键盘/蛋糕完整可见`);
  await c.close();
}

console.log('=== ERRORS ===');
console.log(errors.length ? errors.join('\n') : 'ERRORS: none');
await browser.close();
if (errors.length) process.exit(1);
