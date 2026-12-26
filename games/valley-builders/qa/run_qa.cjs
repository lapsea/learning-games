/* Automated playthrough + screenshot harness for Little Valley Builders */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'src', 'qa', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const HTML = 'file://' + path.join(ROOT, 'dist', 'valley-builders.html');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function shot(page, name) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p });
  console.log('  shot:', name);
}

async function waitPhase(page, phase, timeout = 12000) {
  await page.waitForFunction(function (ph) {
    return window.__game && window.__game.state.phase === ph;
  }, phase, { timeout: timeout });
}

(async () => {
  const mode = process.argv[2] || 'full';
  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME,
    args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']
  });
  const errors = [];

  async function newPage(w, h, label) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: false
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(label + ' PAGEERROR: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(label + ' CONSOLE: ' + m.text()); });
    await page.goto(HTML, { waitUntil: 'load' });
    await page.waitForTimeout(400);
    return { ctx, page };
  }

  if (mode === 'shots') {
    // Visual review: capture a few representative stories on desktop + iPad
    const { ctx, page } = await newPage(1440, 900, 'desktop');
    await shot(page, '00-start');
    await page.click('#playBtn');
    for (const n of [1, 2, 3, 5, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20]) {
      await page.evaluate(k => window.__game.goToStory(k), n);
      await waitPhase(page, 'prompt');
      await page.waitForTimeout(1250);
      await shot(page, 'story-' + String(n).padStart(2, '0') + '-prompt');
      await page.evaluate(() => window.__game.chooseCorrect());
      await waitPhase(page, 'action');
      await page.waitForTimeout(2200);
      await shot(page, 'story-' + String(n).padStart(2, '0') + '-action');
    }
    // Story 20 action is already running from the loop above; let it finish.
    console.log('  after loop:', await page.evaluate(() => ({ ph: window.__game.state.phase, e: window.__game.state.actionElapsed, prog: window.__game.state.actionProgress, idx: window.__game.state.storyIndex })));
    await page.waitForFunction(() => window.__game.state.phase === 'complete', null, { timeout: 18000 });
    await page.waitForTimeout(2200);
    await shot(page, '21-complete');
    await ctx.close();

    const ipad = await newPage(1024, 768, 'ipad-landscape');
    await ipad.page.click('#playBtn');
    await ipad.page.evaluate(() => window.__game.goToStory(4));
    await waitPhase(ipad.page, 'prompt');
    await ipad.page.waitForTimeout(1250);
    await shot(ipad.page, 'ipad-land-prompt');
    await ipad.page.evaluate(() => window.__game.goToStory(20));
    await waitPhase(ipad.page, 'prompt');
    await ipad.page.waitForTimeout(1250);
    await shot(ipad.page, 'ipad-land-valley');
    await ipad.ctx.close();

    const port = await newPage(768, 1024, 'ipad-portrait');
    await port.page.click('#playBtn');
    await port.page.evaluate(() => window.__game.goToStory(4));
    await waitPhase(port.page, 'prompt');
    await port.page.waitForTimeout(1250);
    await shot(port.page, 'ipad-port-prompt');
    await port.page.evaluate(() => window.__game.goToStory(20));
    await waitPhase(port.page, 'prompt');
    await port.page.waitForTimeout(1250);
    await shot(port.page, 'ipad-port-valley');
    await port.ctx.close();
  } else {
    // Full 20-story playthrough with REAL pointer clicks on choice cards
    const { ctx, page } = await newPage(1024, 768, 'playthrough');
    await shot(page, 'play-00-start');
    await page.click('#playBtn');
    await waitPhase(page, 'prompt');
    for (let n = 1; n <= 20; n++) {
      await waitPhase(page, 'prompt', 15000);
      await page.waitForTimeout(1250); // word head start + cards fully settled
      const s = await page.evaluate(() => {
        const st = window.__game.state;
        const story = window.__game.stories[st.storyIndex];
        return { story: st.storyIndex + 1, word: story.word, key: story.key, choices: story.choices };
      });
      // Test a gentle wrong answer on stories 1 and 2
      if (n <= 2) {
        const wrong = s.choices.find(c => c !== s.key);
        const r = await page.evaluate(id => window.__game.cardRect(id), wrong);
        await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
        await page.waitForTimeout(250);
      }
      const r = await page.evaluate(id => window.__game.cardRect(id), s.key);
      if (!r) throw new Error('No card rect for ' + s.key + ' at story ' + n);
      await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
      await waitPhase(page, 'action', 8000);
      // Hold pedal briefly with real pointer
      if (n % 3 === 0) {
        const btn = await page.locator('#actionBtn').boundingBox();
        if (btn) {
          await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2);
          await page.mouse.down();
          await page.waitForTimeout(650);
          await page.mouse.up();
        }
      }
      await page.waitForFunction(function (target) {
        return window.__game.state.stage >= target || window.__game.state.phase === 'complete';
      }, n, { timeout: 18000 });
      console.log('  story', n, s.word, 'OK, stage=', await page.evaluate(() => window.__game.state.stage));
      if (n === 5 || n === 13 || n === 20) {
        await page.waitForTimeout(300);
        await shot(page, 'play-stage-' + n);
      }
    }
    await waitPhase(page, 'complete', 10000);
    await page.waitForTimeout(2100);
    await shot(page, 'play-complete');
    const audioKeys = await page.evaluate(() => window.__game.audioDataKeys().length);
    console.log('  audio clip keys:', audioKeys);
    await ctx.close();
  }

  await browser.close();
  if (errors.length) {
    console.log('\nERRORS (' + errors.length + '):');
    errors.forEach(e => console.log('  ' + e));
    process.exitCode = 1;
  } else {
    console.log('\nNo console/page errors.');
  }
})();
