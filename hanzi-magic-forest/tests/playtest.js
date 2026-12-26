const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'output', '汉字魔法森林.html');
const SHOTS = path.join(ROOT, 'tests', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, name) });
  console.log('  📸', name);
}

async function clickTile(page, char) {
  const pos = await page.evaluate((c) => {
    const w = window.__GAME__ && window.__GAME__.world;
    return w ? w.getTilePosition(c) : null;
  }, char);
  if (!pos) { console.log('  ⚠️ tile not found', char); return false; }
  await page.mouse.click(pos.x, pos.y);
  await sleep(220);
  return true;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--no-sandbox', '--disable-gpu-sandbox']
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));

  console.log('Loading', HTML);
  await page.goto('file://' + HTML, { waitUntil: 'load' });
  await sleep(1600);
  await shot(page, '01_welcome_desktop.png');

  // Start adventure via real button
  await page.click('#btn-start');
  await sleep(900);
  await shot(page, '02_guide.png');

  // Skip guide
  const skipVisible = await page.isVisible('#guide-skip');
  if (skipVisible) await page.click('#guide-skip');
  await sleep(1200);
  await shot(page, '03_quiz_sky.png');

  // Inspect current target
  const cur = await page.evaluate(() => {
    const c = window.__GAME__.getCurrent();
    return c ? { target: c.target.c, p: c.target.p, e: c.target.e, items: c.items.map(i => i.c), zone: c.zone } : null;
  });
  console.log('  Current quiz:', JSON.stringify(cur));

  // Wrong answer first (simulate mistake)
  if (cur) {
    const wrong = cur.items.find(x => x !== cur.target);
    if (wrong) {
      await clickTile(page, wrong);
      await sleep(500);
      await shot(page, '04_wrong_feedback.png');
    }
    // Correct answer via 3D canvas click
    await clickTile(page, cur.target);
    await sleep(500);
    await shot(page, '05_correct_magic.png');
    await sleep(2700);
  }

  // Answer a few more rounds across zones using real canvas taps
  for (let z = 0; z < 5; z++) {
    await page.evaluate((zz) => window.__GAME__.switchZone(zz), z);
    await sleep(2600);
    for (let k = 0; k < 3; k++) {
      const c = await page.evaluate(() => {
        const q = window.__GAME__.getCurrent();
        return q && !q.locked ? { target: q.target.c, items: q.items.map(i => i.c) } : null;
      });
      if (!c) break;
      await clickTile(page, c.target);
      await sleep(2800);
    }
    await shot(page, `0${6 + z}_zone_${z}.png`);
  }

  // Combo: 木 + 木 = 林
  await page.click('#btn-combo');
  await sleep(600);
  await shot(page, '11_combo_altar.png');
  await page.evaluate(() => window.__GAME__.setComboPair('木', '木'));
  await sleep(2600);
  await shot(page, '12_combo_lin.png');

  // Collection
  const comboOverlayHidden = await page.evaluate(() => document.getElementById('combo-overlay').hidden);
  if (!comboOverlayHidden) await page.click('#btn-combo-close');
  await sleep(300);
  await page.click('#btn-collection');
  await sleep(600);
  await shot(page, '13_collection.png');
  await page.click('#btn-collection-close');
  await sleep(300);

  // Celebration
  await page.evaluate(() => {
    const g = window.__GAME__;
    g.world.showCelebration();
    const v = document.getElementById('victory-overlay');
    if (v) v.hidden = false;
  });
  await sleep(900);
  await shot(page, '14_celebration.png');
  await page.evaluate(() => { document.getElementById('victory-overlay').hidden = true; });

  // iPad landscape
  await page.setViewportSize({ width: 1180, height: 820 });
  await sleep(1000);
  await shot(page, '15_ipad_landscape.png');
  // iPad portrait
  await page.setViewportSize({ width: 820, height: 1180 });
  await sleep(1000);
  await shot(page, '16_ipad_portrait.png');

  // Check scrollbars and canvas size
  const layout = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
    scrollH: document.documentElement.scrollHeight,
    clientH: document.documentElement.clientHeight,
    canvas: (() => { const c = document.querySelector('canvas'); return c ? { w: c.width, h: c.height, cssW: c.clientWidth, cssH: c.clientHeight } : null; })(),
    learned: Object.keys(window.__GAME__.state.learned || {}).length,
    stars: window.__GAME__.state.stars
  }));
  console.log('  Layout:', JSON.stringify(layout));
  console.log('  Errors:', errors.length);
  errors.forEach(e => console.log('   ❌', e));

  await browser.close();
  if (errors.length) process.exitCode = 1;
})();
