const { chromium } = require('playwright');
const path = require('path');
const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const URL = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const OUT = path.join(ROOT, 'src/qa/review');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto(URL);
  await p.click('#playBtn');
  await p.evaluate(() => window.__game.goToStory(20));
  await p.waitForFunction(() => window.__game.state.phase === 'prompt');
  await p.click('.choice-card[data-id="valley"]');
  for (const t of [900, 1800, 2800]) {
    await wait(t === 900 ? 900 : 900);
    const st = await p.evaluate(() => ({ phase: window.__game.state.phase, x: window.__game.state.vehiclePose.x, parade: window.__game.state.vehiclePose.parade, visible: window.__game.state.vehiclePose.visible, progress: window.__game.state.actionProgress }));
    console.log('T', t, JSON.stringify(st));
    await p.screenshot({ path: path.join(OUT, `rv-parade-${t}.png`) });
  }
  await b.close();
})();
