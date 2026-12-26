const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const FILE = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const OUT = path.join(ROOT, 'src/qa/audit');
const log = (...a) => { console.log(...a); };

let results = {};
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [], rejects = [];
  await page.addInitScript(() => {
    window.__rejections = [];
    window.addEventListener('unhandledrejection', e => window.__rejections.push(String(e.reason && e.reason.message || e.reason)));
  });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(FILE, { waitUntil: 'load' });
  const snap = () => page.evaluate(() => ({
    phase: window.__game.state.phase,
    storyIndex: window.__game.state.storyIndex,
    stage: window.__game.state.stage,
    progress: window.__game.state.actionProgress,
    elapsed: window.__game.state.actionElapsed,
    particles: window.__game.state.particles.length,
    visible: window.__game.state.vehiclePose.visible,
    parade: !!window.__game.state.vehiclePose.parade,
    trayHidden: document.getElementById('tray').classList.contains('hidden'),
    actionShown: document.getElementById('actionBtn').classList.contains('show'),
    banner: document.getElementById('banner').textContent,
    feedback: document.getElementById('feedback').textContent,
    audioEls: document.querySelectorAll('audio').length
  }));
  results = {};

  // A. Brutal random taps
  await page.evaluate(() => window.__game.start());
  await page.waitForTimeout(1300);
  const sel = ['.choice-card', '#replayBtn', '#actionBtn', '#stage', '#progressWrap'];
  for (let i = 0; i < 140; i++) {
    const s = sel[i % sel.length];
    const loc = page.locator(s).first();
    if (await loc.count()) {
      try {
        const b = await loc.boundingBox();
        if (b && b.width > 0 && b.height > 0) {
          await page.mouse.click(b.x + Math.random() * b.width, b.y + Math.random() * b.height, { delay: 0 });
        }
      } catch (e) {}
    }
    if (i % 17 === 0) await page.waitForTimeout(30);
  }
  results.afterRandomTaps = await snap();
  await page.waitForTimeout(2500);
  results.afterRandomSettle = await snap();

  // B. Replay button spam
  await page.evaluate(() => window.__game.goToStory(1));
  await page.waitForTimeout(1300);
  for (let i = 0; i < 40; i++) {
    await page.evaluate(() => { document.getElementById('replayBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  }
  await page.waitForTimeout(500);
  results.afterReplaySpam = await snap();

  // C. 6 wrong answers in a row
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => window.__game.chooseWrong());
    await page.waitForTimeout(120);
  }
  results.afterWrong6 = { ...(await snap()), hintCards: await page.evaluate(() => document.querySelectorAll('.choice-card.hint').length) };
  // can still complete?
  await page.evaluate(() => window.__game.chooseCorrect());
  await page.waitForTimeout(800);
  results.afterWrongThenCorrect = await snap();

  // D. Pedal hold across story boundary + rotate mid-action
  await page.evaluate(() => window.__game.setHold(true));
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(6000); // cross action -> celebrate -> next story intro/prompt
  results.afterHoldBoundary = await snap();
  await page.evaluate(() => window.__game.setHold(false));

  // E. goToStory jumps + story 20 parade leak check
  const jumps = [20, 1, 19, 20, 5, 20];
  const jumpStates = [];
  for (const n of jumps) {
    await page.evaluate(n => window.__game.goToStory(n), n);
    await page.waitForTimeout(260);
    jumpStates.push({ jump: n, ...(await snap()) });
  }
  results.jumps = jumpStates;

  // F. Full two playthroughs of 20 stories (real-time)
  const playthrough = [];
  let t0 = Date.now();
  for (let pass = 1; pass <= 2; pass++) {
    if (pass === 1) {
      await page.evaluate(() => window.__game.goToStory(1));
      await page.waitForTimeout(300);
    }
    if (pass === 2) {
      // wait for complete overlay then tap Play Again
      await page.waitForFunction(() => window.__game.state.phase === 'complete' && !document.getElementById('completeScreen').classList.contains('hidden'), { timeout: 30000 });
      await page.evaluate(() => document.getElementById('againBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      await page.waitForTimeout(300);
    }
    for (let story = 1; story <= 20; story++) {
      try {
        // wait for prompt of expected story
        await page.waitForFunction(s => window.__game.state.phase === 'prompt' && window.__game.state.storyIndex === s, story - 1, { timeout: 25000 });
      } catch (e) {
        results.stuckAt = { pass, story, waitingFor: 'prompt', state: await snap(), err: String(e) };
        throw e;
      }
      const cards = await page.evaluate(() => [...document.querySelectorAll('.choice-card')].map(c => c.dataset.id));
      await page.evaluate(() => { window.__game.setHold(true); window.__game.chooseCorrect(); });
      // wait until this action is done (phase celebrate or next story)
      try {
        await page.waitForFunction(s => window.__game.state.phase !== 'action' || window.__game.state.storyIndex !== s, story - 1, { timeout: 25000 });
      } catch (e) {
        results.stuckAt = { pass, story, waitingFor: 'action-end', state: await snap(), err: String(e) };
        throw e;
      }
      const s = await snap();
      playthrough.push({ pass, story, cards: cards.length, ...s });
      log('PROGRESS pass=' + pass + ' story=' + story + ' phase=' + s.phase + ' particles=' + s.particles);
    }
  }
  results.playthroughCount = playthrough.length;
  results.playthroughSummary = {
    elapsedSec: Math.round((Date.now() - t0) / 1000),
    anomalies: playthrough.filter(x => x.progress < 1 || x.particles > 340),
    maxParticles: Math.max(...playthrough.map(x => x.particles)),
    last: playthrough[playthrough.length - 1],
    paradeDuringSecondPassStory20: playthrough.find(x => x.pass === 2 && x.story === 20),
    maxAudioEls: Math.max(...playthrough.map(x => x.audioEls))
  };
  await page.waitForFunction(() => window.__game.state.phase === 'complete' && !document.getElementById('completeScreen').classList.contains('hidden'), { timeout: 30000 });
  results.finalComplete = await snap();
  results.rejections = await page.evaluate(() => window.__rejections);
  results.errs = errs;
  fs.writeFileSync(path.join(OUT, 'audit2.json'), JSON.stringify(results, null, 2));
  log(JSON.stringify({ afterRandomSettle: results.afterRandomSettle, afterReplaySpam: results.afterReplaySpam, afterWrong6: results.afterWrong6, afterWrongThenCorrect: results.afterWrongThenCorrect, afterHoldBoundary: results.afterHoldBoundary, jumps: results.jumps, playthroughSummary: results.playthroughSummary, finalComplete: results.finalComplete, rejections: results.rejections, errs }, null, 2));
  await browser.close();
})().catch(e => { console.error('FATAL', e); if (typeof results !== 'undefined') { try { fs.writeFileSync(path.join(OUT, 'audit2-partial.json'), JSON.stringify(results, null, 2)); } catch (x) {} } process.exit(1); });
