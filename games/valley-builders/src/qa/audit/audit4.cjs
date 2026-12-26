const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const FILE = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const OUT = path.join(ROOT, 'src/qa/audit');

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const results = {};

  // ---------- precise per-frame CPU cost at iPad 2x DPR, story 20 ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__frameCosts = [];
      window.__rAFIntervals = [];
      const origRAF = window.requestAnimationFrame.bind(window);
      let lastStart = 0;
      window.requestAnimationFrame = function (cb) {
        return origRAF(function (now) {
          if (lastStart) window.__rAFIntervals.push(now - lastStart);
          lastStart = now;
          const t0 = performance.now();
          cb(now);
          window.__frameCosts.push(performance.now() - t0);
        });
      };
    });
    await page.goto(FILE, { waitUntil: 'load' });
    results.frameCpu = await page.evaluate(async () => {
      window.__game.goToStory(20);
      await new Promise(r => setTimeout(r, 1300));
      window.__frameCosts = [];
      window.__rAFIntervals = [];
      window.__game.chooseCorrect();
      window.__game.setHold(true);
      await new Promise(r => setTimeout(r, 12000));
      window.__game.setHold(false);
      const c = window.__frameCosts.slice().sort((a, b) => a - b);
      const p = q => +c[Math.min(c.length - 1, Math.floor(q * c.length))].toFixed(2);
      return {
        frames: c.length,
        avgCpuMs: +(c.reduce((a, b) => a + b, 0) / c.length).toFixed(2),
        medianCpuMs: p(0.5),
        p95CpuMs: p(0.95),
        p99CpuMs: p(0.99),
        maxCpuMs: +c[c.length - 1].toFixed(2),
        over25msCpu: c.filter(x => x > 25).length,
        over16_7msCpu: c.filter(x => x > 16.7).length,
        worstSamples: window.__frameCosts.map((v, i) => [i, +v.toFixed(2)]).sort((a, b) => b[1] - a[1]).slice(0, 15),
        rafIntervalAvg: +(window.__rAFIntervals.reduce((a, b) => a + b, 0) / window.__rAFIntervals.length).toFixed(2),
        rafIntervalOver25: window.__rAFIntervals.filter(x => x > 25).length,
        phase: window.__game.state.phase
      };
    });
    await ctx.close();
  }

  // ---------- audio concurrency tracking ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__active = new Set();
      window.__maxActive = 0;
      window.__playEvents = [];
      const origPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const el = this;
        window.__active.add(el);
        window.__maxActive = Math.max(window.__maxActive, window.__active.size);
        window.__playEvents.push(Math.round(performance.now()));
        const cleanup = () => window.__active.delete(el);
        el.addEventListener('ended', cleanup, { once: true });
        el.addEventListener('pause', cleanup, { once: true });
        el.addEventListener('error', cleanup, { once: true });
        return origPlay.apply(this, arguments);
      };
    });
    await page.goto(FILE, { waitUntil: 'load' });
    await page.evaluate(() => window.__game.start());
    await page.waitForTimeout(1300);
    for (let i = 0; i < 40; i++) {
      await page.evaluate(idx => {
        document.getElementById('replayBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        if (window.__game.state.phase === 'prompt' && idx % 4 === 0) window.__game.chooseWrong();
      }, i);
      await page.waitForTimeout(12);
    }
    results.audioConcurrency = await page.evaluate(async () => {
      const immediate = { active: window.__active.size, maxActive: window.__maxActive, plays: window.__playEvents.length };
      await new Promise(r => setTimeout(r, 10000));
      return { ...immediate, after10sActive: window.__active.size, after10sMax: window.__maxActive };
    });
    await ctx.close();
  }

  fs.writeFileSync(path.join(OUT, 'audit4.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
