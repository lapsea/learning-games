import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUT = '/Users/harvey/AI Agent/xProject/_客户项目/20261222-森林温泉/screenshots';
const URL = 'http://127.0.0.1:8792/';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--disable-gpu-sandbox', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

const state = () => page.evaluate(() => window.__onsen?.getState());
const waitFor = async (fn, timeout = 20000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state();
    if (s && fn(s)) return s;
    await page.waitForTimeout(120);
  }
  throw new Error('timeout: ' + JSON.stringify(await state()));
};

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForFunction(() => !!window.__onsen);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT, 'final-01-day-wide.png') });

// 第一单：默认关闭字幕，验证订单卡不显示英文
let s = await waitFor((x) => x.phase === 'ordering');
const cardNoCaption = await page.textContent('.onsen-order__text');
console.log('[A] default captions off, card text =', JSON.stringify(cardNoCaption?.trim()));
await page.screenshot({ path: path.join(OUT, 'final-02-day-order.png') });

// 真实点击 UI Serve（未满单）触发温柔纠错，检查零惩罚
const coinsBefore = (await state()).coins;
await page.click('.onsen-action[data-action="serve"]');
await page.waitForTimeout(250);
const toast = await page.textContent('.onsen-toast');
console.log('[B] premature serve toast =', JSON.stringify(toast?.trim()), 'coins unchanged =', (await state()).coins === coinsBefore);

// 打开字幕，确认订单句显示
await page.click('button[data-action="captions"]');
await page.waitForTimeout(150);
const cardCaption1 = await page.textContent('.onsen-order__text');
console.log('[C] captions on, order 1 card =', JSON.stringify(cardCaption1?.trim()));

// 完成第一单
for (const id of s.order) await page.evaluate((x) => window.__onsen.pick(x), id);
await page.click('.onsen-action[data-action="serve"]');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, 'final-03-celebrate.png') });

// 第二单：验证卡片文本已更新（不再停在第一单）
const s2 = await waitFor((x) => x.phase === 'ordering' && x.completed === 1);
await page.waitForTimeout(200);
const cardCaption2 = await page.textContent('.onsen-order__text');
console.log('[D] order 2 card =', JSON.stringify(cardCaption2?.trim()), 'changed =', cardCaption2 !== cardCaption1);

// 三级提示截图
for (let i = 0; i < 3; i++) await page.click('.onsen-action[data-action="hint"]');
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(OUT, 'final-04-hint.png') });

// 完成剩余 9 单（含难度自适应）
for (let i = 0; i < 9; i++) {
  const st = await waitFor((x) => x.phase === 'ordering' && x.completed === 1 + i, 20000);
  for (const id of st.order) await page.evaluate((x) => window.__onsen.pick(x), id);
  await page.evaluate(() => window.__onsen.serve());
  console.log('[E] completed', st.completed + 1, 'order size', st.order.length, 'difficulty', st.difficulty);
  await waitFor((x) => x.phase !== 'celebrating', 8000);
}

// 切黄昏宽景
await waitFor((x) => x.phase === 'idle', 20000);
await page.evaluate(() => window.__onsen.toggleLighting());
await page.waitForTimeout(1300);
await page.screenshot({ path: path.join(OUT, 'final-05-dusk-wide.png') });

// 纪念册：贴纸自动入槽 + 可拖放
await page.click('button[data-action="album"]');
await page.waitForTimeout(300);
const placed = await page.locator('.onsen-page__grid .onsen-sticker').count();
console.log('[F] stickers auto-placed in album =', placed);
await page.screenshot({ path: path.join(OUT, 'final-06-album.png') });
await page.click('.onsen-album__close');

// 刷新后存档恢复
const beforeReload = await state();
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => !!window.__onsen);
const afterReload = await state();
console.log('[G] reload persistence coins/stickers/lighting =',
  afterReload.coins === beforeReload.coins,
  afterReload.stickers.length === beforeReload.stickers.length,
  afterReload.lighting === beforeReload.lighting);

// 渲染开销
const perf = await page.evaluate(() => {
  const c = document.getElementById('scene-canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  return { drawCalls: window.__onsen?.getDrawCalls?.() ?? 'n/a' };
});
console.log('[H] perf', JSON.stringify(perf), 'console errors =', errors.length ? JSON.stringify(errors) : 'none');
await browser.close();
