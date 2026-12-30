import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUT = '/Users/harvey/AI Agent/xProject/_客户项目/20261222-森林温泉/screenshots';
const URL = 'http://127.0.0.1:8792/';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--disable-gpu-sandbox', '--no-sandbox'],
});
const context = await browser.newContext({
  viewport: { width: 720, height: 1280 },
  deviceScaleFactor: 1,
  permissions: [],
});
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));

const state = () => page.evaluate(() => window.__onsen?.getState());
const waitFor = async (fn, timeout = 12000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state();
    if (s && fn(s)) return s;
    await page.waitForTimeout(120);
  }
  throw new Error('waitFor timeout, last=' + JSON.stringify(await state()));
};

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForFunction(() => !!window.__onsen, { timeout: 10000 });
await page.waitForTimeout(500);

// 宽景午后（概念图 1 对比）
await page.screenshot({ path: path.join(OUT, '01-wide-day.png') });
console.log('wide-day:', JSON.stringify(await state()));

// 等待第一位客人下单
let s = await waitFor((x) => x.phase === 'ordering');
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(OUT, '02-order-day.png') });
console.log('order-1:', JSON.stringify(s));

// 记录 8 件物品屏幕坐标
const projections = await page.evaluate(() => {
  const ids = ['greenTea','blackTea','riceBall','misoSoup','bigTowel','smallTowel','bathBucket','yuzu'];
  return Object.fromEntries(ids.map((id) => [id, window.__onsen.getProjection(id)]));
});
console.log('item projections:', JSON.stringify(projections));

// 测试真实点击（用鼠标点物品屏幕坐标，而非调试 API）
const firstId = s.order[0];
if (projections[firstId]) {
  await page.mouse.click(projections[firstId].x, projections[firstId].y);
  await page.waitForTimeout(250);
  console.log('after real click', firstId, 'tray=', JSON.stringify((await state()).tray));
}

// 测试少件递送（零惩罚）
await page.evaluate(() => window.__onsen.serve());
await page.waitForTimeout(250);
console.log('after premature serve:', JSON.stringify(await state()));

// 测试三级提示
await page.evaluate(() => { window.__onsen.hint(); window.__onsen.hint(); window.__onsen.hint(); });
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(OUT, '03-hint-day.png') });
console.log('after 3 hints:', JSON.stringify(await state()));

// 用调试接口补齐并递送，验证完整闭环
for (const id of s.order) {
  if (!(await state()).tray.includes(id)) {
    await page.evaluate((x) => window.__onsen.pick(x), id);
    await page.waitForTimeout(80);
  }
}
await page.evaluate(() => window.__onsen.serve());
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, '04-celebrate.png') });
console.log('after serve:', JSON.stringify(await state()));

// 等回到宽景 idle 后切黄昏，拍与概念图 3 对齐的黄昏宽景
await waitFor((x) => x.phase === 'idle', 20000);
await page.evaluate(() => window.__onsen.toggleLighting());
await page.waitForTimeout(1400);
await page.screenshot({ path: path.join(OUT, '05-wide-dusk.png') });
console.log('dusk:', JSON.stringify(await state()));

// 模拟连续玩家完成 8 单，检查自适应难度与稳定性
let completedOrders = 0;
for (let i = 0; i < 8; i++) {
  const st = await waitFor((x) => x.phase === 'ordering', 20000);
  if (i === 1) await page.screenshot({ path: path.join(OUT, '06-order-dusk.png') });
  for (const id of st.order) {
    await page.evaluate((x) => window.__onsen.pick(x), id);
  }
  await page.evaluate(() => window.__onsen.serve());
  completedOrders++;
  console.log('order', i + 1, 'items', st.order.length, 'difficulty', st.difficulty, 'coins', (await state()).coins);
  await waitFor((x) => x.phase !== 'celebrating', 8000);
}
const final = await state();
console.log('simulated orders:', completedOrders, 'final:', JSON.stringify(final));

// 打开贴纸纪念册
await page.click('button[data-action="album"]');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, '07-album.png') });

console.log('CONSOLE ERRORS:', errors.length ? JSON.stringify(errors, null, 2) : 'none');
await browser.close();
