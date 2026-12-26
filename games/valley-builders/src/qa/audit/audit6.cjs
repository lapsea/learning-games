const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const FILE = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const OUT = path.join(ROOT, 'src/qa/audit');

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const results = {};

  for (const [name, w, h] of [['landscape', 1024, 768], ['portrait', 768, 1024]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: 'load' });
    // start screen steady state
    await page.waitForTimeout(400);
    const startTargets = await page.evaluate(() => {
      const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; };
      return { playBtn: r('playBtn'), replayBtn: r('replayBtn') };
    });
    await page.evaluate(() => window.__game.start());
    await page.waitForTimeout(2200); // let cardIn and tray transitions settle
    const promptTargets = await page.evaluate(() => {
      const r = el => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
      return {
        replayBtn: r(document.getElementById('replayBtn')),
        cards: [...document.querySelectorAll('.choice-card')].map(c => ({ id: c.dataset.id, ...r(c) })),
        trayBottom: Math.round(document.getElementById('tray').getBoundingClientRect().bottom),
        innerHeight: window.innerHeight
      };
    });
    await page.evaluate(() => window.__game.chooseCorrect());
    await page.waitForTimeout(1200);
    const actionTargets = await page.evaluate(() => {
      const b = document.getElementById('actionBtn').getBoundingClientRect();
      const t = document.getElementById('tray').getBoundingClientRect();
      return { actionBtn: { w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top), bottom: Math.round(b.bottom) }, trayTop: Math.round(t.top) };
    });
    results['steady_' + name] = { startTargets, promptTargets, actionTargets };
    await ctx.close();
  }

  // parade leak & particles ref
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: 'load' });
    results.paradeAndParticles = await page.evaluate(async () => {
      window.__game.goToStory(20);
      await new Promise(r => setTimeout(r, 1300));
      window.__game.chooseCorrect();
      window.__game.setHold(true);
      // wait until complete phase
      const t0 = performance.now();
      while (window.__game.state.phase !== 'complete' && performance.now() - t0 < 15000) await new Promise(r => setTimeout(r, 100));
      const afterComplete = {
        phase: window.__game.state.phase,
        parade: !!window.__game.state.vehiclePose.parade,
        particlesInState: window.__game.state.particles.length
      };
      // go back to story 20
      window.__game.goToStory(20);
      await new Promise(r => setTimeout(r, 1300));
      window.__game.chooseCorrect();
      await new Promise(r => setTimeout(r, 700));
      const secondStory20Action = {
        phase: window.__game.state.phase,
        parade: !!window.__game.state.vehiclePose.parade,
        paradeX: window.__game.state.vehiclePose.paradeX,
        pX: window.__game.state.vehiclePose.x,
        particlesInState: window.__game.state.particles.length
      };
      return { afterComplete, secondStory20Action };
    });
    await ctx.close();
  }

  fs.writeFileSync(path.join(OUT, 'audit6.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
