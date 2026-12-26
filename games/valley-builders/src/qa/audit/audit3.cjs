const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const FILE = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const OUT = path.join(ROOT, 'src/qa/audit');

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const results = {};

  // ---------- Performance: story 20, iPad 2x DPR ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: 'load' });
    results.perf = await page.evaluate(async () => {
      window.__game.goToStory(20);
      await new Promise(r => setTimeout(r, 1300));
      // instrument world.draw and canvas creation
      const origDraw = window.ValleyWorld.draw;
      const draws = [];
      const canvases = [];
      const origCreate = document.createElement.bind(document);
      document.createElement = function (tag) {
        const el = origCreate(tag);
        if (String(tag).toLowerCase() === 'canvas') canvases.push({ t: performance.now(), w: 0, h: 0 });
        return el;
      };
      window.ValleyWorld.draw = function (g, s) {
        const t0 = performance.now();
        origDraw(g, s);
        draws.push(performance.now() - t0);
      };
      const deltas = [];
      let last = 0;
      const done = new Promise(resolve => {
        const start = performance.now();
        function tick(now) {
          if (last) deltas.push(now - last);
          last = now;
          if (now - start < 12500) requestAnimationFrame(tick);
          else resolve();
        }
        requestAnimationFrame(tick);
      });
      window.__game.chooseCorrect();
      window.__game.setHold(true);
      await done;
      window.__game.setHold(false);
      document.createElement = origCreate;
      window.ValleyWorld.draw = origDraw;
      const sorted = deltas.slice().sort((a, b) => a - b);
      const pct = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
      return {
        frames: deltas.length,
        avgFrameMs: +(deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(2),
        medianFrameMs: +pct(0.5).toFixed(2),
        p95FrameMs: +pct(0.95).toFixed(2),
        p99FrameMs: +pct(0.99).toFixed(2),
        worstFrameMs: +sorted[sorted.length - 1].toFixed(2),
        over25ms: deltas.filter(d => d > 25).length,
        over40ms: deltas.filter(d => d > 40).length,
        over25Samples: deltas.map((d, i) => [i, +d.toFixed(1)]).filter(x => x[1] > 25).slice(0, 25),
        worldDrawCalls: draws.length,
        worldDrawAvgMs: +(draws.reduce((a, b) => a + b, 0) / draws.length).toFixed(2),
        worldDrawWorstMs: +Math.max(...draws).toFixed(2),
        worldDrawOver25: draws.filter(d => d > 25).length,
        worldDrawOver25Samples: draws.map((d, i) => [i, +d.toFixed(1)]).filter(x => x[1] > 25).slice(0, 25),
        canvasesCreated: canvases.length,
        state: { phase: window.__game.state.phase, stage: window.__game.state.stage, particles: window.__game.state.particles.length },
        dpr: window.devicePixelRatio,
        canvasSize: [document.getElementById('stage').width, document.getElementById('stage').height]
      };
    });
    await ctx.close();
  }

  // ---------- Cache thrashing on resize / rotation ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: 'load' });
    await page.evaluate(() => {
      window.__game.goToStory(20);
      window.__canvasCreates = [];
      const orig = document.createElement.bind(document);
      document.createElement = function (tag) {
        const el = orig(tag);
        if (String(tag).toLowerCase() === 'canvas') window.__canvasCreates.push([Math.round(performance.now()), el.width, el.height]);
        return el;
      };
    });
    await page.waitForTimeout(1300);
    await page.evaluate(() => { window.__canvasCreates = []; });
    // simulate 20 resize events typical of iPad rotation / Safari toolbar show-hide
    for (let i = 0; i < 20; i++) {
      await page.setViewportSize({ width: 1024 - i * 2, height: 768 - i });
      await page.waitForTimeout(35);
    }
    results.resizeThrash = await page.evaluate(() => ({
      canvasesCreated: window.__canvasCreates.length,
      largeCanvases: window.__canvasCreates.filter(c => c[1] >= 1600).length,
      samples: window.__canvasCreates.slice(0, 12)
    }));
    await ctx.close();
  }

  // ---------- Audio overlap / mute=1 instrumentation ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__audioLog = [];
      const origPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const src = (this.src || '').slice(-40);
        window.__audioLog.push({ t: Math.round(performance.now()), src, vol: this.volume, paused: this.paused });
        return origPlay.apply(this, arguments);
      };
      window.__speakLog = [];
      if (window.speechSynthesis) {
        const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
        window.speechSynthesis.speak = function (u) { window.__speakLog.push(String(u.text)); return origSpeak(u); };
      }
      window.__rejections = [];
      window.addEventListener('unhandledrejection', e => window.__rejections.push(String(e.reason)));
    });
    await page.goto(FILE + '?mute=1', { waitUntil: 'load' });
    await page.evaluate(() => window.__game.start());
    await page.waitForTimeout(1500);
    results.muteReal = await page.evaluate(() => ({
      isMuted: window.VALLEY_AUDIO.isMuted(),
      mediaPlays: window.__audioLog.length,
      speakCalls: window.__speakLog,
      audioLog: window.__audioLog.slice(0, 10)
    }));
    // unmute, spam replay & choices
    await page.evaluate(() => window.__game.mute(false));
    for (let i = 0; i < 30; i++) {
      await page.evaluate(idx => {
        document.getElementById('replayBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        if (window.__game.state.phase === 'prompt' && idx % 3 === 0) window.__game.chooseWrong();
      }, i);
    }
    await page.waitForTimeout(1200);
    results.audioSpam = await page.evaluate(() => {
      const active = [...document.querySelectorAll('audio')].filter(a => !a.paused && !a.ended);
      return {
        totalPlays: window.__audioLog.length,
        activeNow: active.length,
        activeSrcs: active.map(a => a.src.slice(-30)),
        rejections: window.__rejections
      };
    });
    await page.waitForTimeout(9500);
    results.audioSpamAfter10s = await page.evaluate(() => {
      const active = [...document.querySelectorAll('audio')].filter(a => !a.paused && !a.ended);
      return { activeNow: active.length, activeSrcs: active.map(a => a.src.slice(-30)), totalAudioEls: document.querySelectorAll('audio').length };
    });
    await ctx.close();
  }

  fs.writeFileSync(path.join(OUT, 'audit3.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
