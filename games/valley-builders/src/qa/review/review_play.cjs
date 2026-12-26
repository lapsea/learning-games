const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const OUT = path.join(ROOT, 'src/qa/review');
const URL = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

async function snap(page, name, clip) {
  const opts = { path: path.join(OUT, name + '.png') };
  if (clip) opts.clip = clip;
  await page.screenshot(opts);
  console.log('SHOT', name);
}

async function waitPhase(page, phase, timeout = 20000) {
  await page.waitForFunction(p => window.__game && window.__game.state.phase === p, phase, { timeout });
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.goto(URL);
  await wait(600);
  await snap(page, 'rv-00-start');
  await page.click('#playBtn');
  await waitPhase(page, 'prompt');
  await wait(700);

  // Story 1 prompt + card tray zoom
  await snap(page, 'rv-01-prompt-full');
  const tray = await page.locator('#tray').boundingBox();
  await snap(page, 'rv-01-cards-zoom', { x: tray.x, y: tray.y, width: tray.width, height: tray.height });

  // Wrong answer test (real click)
  const info1 = await page.evaluate(() => {
    const s = window.VALLEY_STORIES[window.__game.state.storyIndex];
    return { key: s.key, choices: s.choices, word: s.word, title: s.title };
  });
  console.log('STORY1', JSON.stringify(info1));
  const wrongId = info1.choices.find(c => c !== info1.key);
  await page.click(`.choice-card[data-id="${wrongId}"]`);
  await wait(280);
  await snap(page, 'rv-01-wrong-feedback', { x: 0, y: 0, width: 1280, height: 800 });
  await wait(1500);

  // Correct answer (real click)
  await page.click(`.choice-card[data-id="${info1.key}"]`);
  await wait(1300);
  await snap(page, 'rv-01-action-mid');
  // hold pedal
  const pedal = await page.locator('#actionBtn').boundingBox();
  await page.mouse.move(pedal.x + pedal.width / 2, pedal.y + pedal.height / 2);
  await page.mouse.down();
  await wait(700);
  await snap(page, 'rv-01-pedal-zoom', {
    x: Math.max(0, pedal.x - 220), y: Math.max(0, pedal.y - 140),
    width: Math.min(1280, pedal.width + 440), height: Math.min(800, pedal.height + 280)
  });
  await page.mouse.up();

  // Play through all 20 stories with real clicks + pedal hold
  const shots = { 2: 'rv-02-action', 3: 'rv-03-action', 5: 'rv-05-action', 8: 'rv-08-action',
    9: 'rv-09-action', 10: 'rv-10-action', 11: 'rv-11-action', 13: 'rv-13-action',
    14: 'rv-14-action', 16: 'rv-16-action', 17: 'rv-17-action', 18: 'rv-18-action',
    19: 'rv-19-action', 20: 'rv-20-action' };
  for (let n = 2; n <= 20; n++) {
    await waitPhase(page, 'prompt');
    await wait(350);
    const st = await page.evaluate(() => {
      const s = window.VALLEY_STORIES[window.__game.state.storyIndex];
      const rects = [...document.querySelectorAll('.choice-card')].map(el => {
        const r = el.getBoundingClientRect();
        return { id: el.dataset.id, w: Math.round(r.width), h: Math.round(r.height) };
      });
      return { idx: window.__game.state.storyIndex, key: s.key, word: s.word, title: s.title, choices: s.choices, rects };
    });
    console.log('STORY', n, JSON.stringify(st));
    if (n === 11 || n === 17) {
      await snap(page, `rv-${String(n).padStart(2,'0')}-prompt-full`);
    }
    await page.click(`.choice-card[data-id="${st.key}"]`);
    await wait(1500);
    if (shots[n]) await snap(page, shots[n]);
    const pb = await page.locator('#actionBtn').boundingBox();
    if (pb) {
      await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
      await page.mouse.down();
      await wait(900);
      await page.mouse.up();
    }
    // wait until next prompt or complete
    await page.waitForFunction(() =>
      window.__game.state.phase === 'prompt' || window.__game.state.phase === 'complete',
      null, { timeout: 25000 });
    if (n === 5 || n === 10 || n === 13 || n === 17 || n === 20) {
      const s = await page.evaluate(() => ({ stage: window.__game.state.stage, phase: window.__game.state.phase }));
      console.log('AFTER', n, 'stage=', s.stage, 'phase=', s.phase);
    }
  }
  await waitPhase(page, 'complete');
  await wait(2200);
  await snap(page, 'rv-21-complete');
  await snap(page, 'rv-21-valley-zoom', { x: 0, y: 140, width: 1280, height: 520 });

  // iPad landscape
  const ipadL = await browser.newContext({ viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pl = await ipadL.newPage();
  await pl.goto(URL);
  await pl.tap('#playBtn');
  await waitPhase(pl, 'prompt');
  await wait(600);
  await pl.evaluate(() => window.__game.goToStory(20));
  await waitPhase(pl, 'prompt');
  await wait(600);
  await snap(pl, 'rv-ipad-land-s20-prompt');
  const lt = await pl.locator('#tray').boundingBox();
  await snap(pl, 'rv-ipad-land-cards', { x: lt.x, y: lt.y, width: lt.width, height: lt.height });

  // iPad portrait
  const ipadP = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pp = await ipadP.newPage();
  await pp.goto(URL);
  await pp.tap('#playBtn');
  await waitPhase(pp, 'prompt');
  await pp.evaluate(() => window.__game.goToStory(20));
  await waitPhase(pp, 'prompt');
  await wait(600);
  await snap(pp, 'rv-ipad-port-s20-prompt');
  await pp.evaluate(() => window.__game.state.stage = 20);
  await wait(300);
  await snap(pp, 'rv-ipad-port-stage20');

  await browser.close();
  console.log('DONE');
})().catch(e => { console.error(e); process.exit(1); });
