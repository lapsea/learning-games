const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const FILE = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const OUT = path.join(ROOT, 'src/qa/audit');

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const results = {};

  // 1. cache thrash at DPR 1
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: 'load' });
    await page.evaluate(() => {
      window.__game.goToStory(20);
      window.__canvasCreates = [];
      const orig = document.createElement.bind(document);
      document.createElement = function (tag) {
        const el = orig(tag);
        if (String(tag).toLowerCase() === 'canvas') window.__canvasCreates.push([el.width, el.height]);
        return el;
      };
    });
    await page.waitForTimeout(1300);
    await page.evaluate(() => { window.__canvasCreates = []; });
    for (let i = 0; i < 15; i++) {
      await page.setViewportSize({ width: 1280 - i * 3, height: 800 - i * 2 });
      await page.waitForTimeout(30);
    }
    results.thrashDpr1 = await page.evaluate(() => ({
      canvasesCreated: window.__canvasCreates.length,
      big1600x900orMore: window.__canvasCreates.filter(c => c[0] >= 1600).length,
      samples: window.__canvasCreates.slice(0, 10)
    }));
    await ctx.close();
  }

  // 2. overlapping identical word clips on replay spam
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__active = [];
      const origPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const el = this;
        const entry = { tail: (el.src || '').slice(-24), t: Math.round(performance.now()), el };
        window.__active.push(entry);
        const cleanup = () => { const i = window.__active.indexOf(entry); if (i >= 0) window.__active.splice(i, 1); };
        el.addEventListener('ended', cleanup, { once: true });
        el.addEventListener('pause', cleanup, { once: true });
        return origPlay.apply(this, arguments);
      };
    });
    await page.goto(FILE, { waitUntil: 'load' });
    await page.evaluate(() => { window.__game.start(); });
    await page.waitForTimeout(1300);
    for (let i = 0; i < 10; i++) {
      await page.evaluate(() => document.getElementById('replayBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      await page.waitForTimeout(25);
    }
    results.overlapWords = await page.evaluate(() => ({
      activeNow: window.__active.length,
      tails: window.__active.map(x => x.tail),
      distinctEls: new Set(window.__active.map(x => x.el)).size
    }));
    await ctx.close();
  }

  // 3. direct VALLEY_AUDIO call under ?mute=1
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__plays = [];
      const orig = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        window.__plays.push({ vol: this.volume, tail: (this.src || '').slice(-16) });
        return orig.apply(this, arguments);
      };
    });
    await page.goto(FILE + '?mute=1', { waitUntil: 'load' });
    results.muteDirect = await page.evaluate(async () => {
      await window.VALLEY_AUDIO.playWord('Bulldozer');
      return { isMuted: window.VALLEY_AUDIO.isMuted(), plays: window.__plays };
    });
    await ctx.close();
  }

  // 4. hit-target detail iPad landscape & portrait, plus overlap check
  for (const [name, w, h] of [['landscape', 1024, 768], ['portrait', 768, 1024]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: 'load' });
    await page.evaluate(() => window.__game.start());
    await page.waitForTimeout(1300);
    results['targets_' + name] = await page.evaluate(() => {
      const out = {};
      for (const id of ['replayBtn', 'playBtn', 'againBtn', 'actionBtn']) {
        const r = document.getElementById(id).getBoundingClientRect();
        out[id] = { w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom), top: Math.round(r.top) };
      }
      out.cards = [...document.querySelectorAll('.choice-card')].map(c => { const r = c.getBoundingClientRect(); return { id: c.dataset.id, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
      out.tray = document.getElementById('tray').getBoundingClientRect().toJSON();
      out.dpr = window.devicePixelRatio;
      return out;
    });
    await ctx.close();
  }

  fs.writeFileSync(path.join(OUT, 'audit5.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
