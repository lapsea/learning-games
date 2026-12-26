const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = '/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56';
const FILE = 'file://' + path.join(ROOT, 'dist/valley-builders.html');
const OUT = path.join(ROOT, 'src/qa/audit');

async function makeBrowser() {
  return chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
}

(async () => {
  const browser = await makeBrowser();
  const results = {};

  // ---------- 1. network + boot + labels + audio decode ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true, isMobile: false });
    const page = await ctx.newPage();
    const requests = [];
    const consoleErrs = [];
    const pageErrs = [];
    const rejections = [];
    await page.addInitScript(() => {
      window.__rejections = [];
      window.addEventListener('unhandledrejection', e => window.__rejections.push(String(e.reason && e.reason.message || e.reason)));
    });
    page.on('request', r => requests.push({ url: r.url(), type: r.resourceType() }));
    page.on('console', m => { if (m.type() === 'error') consoleErrs.push(m.text()); });
    page.on('pageerror', e => pageErrs.push(String(e)));
    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(600);

    results.network = {
      total: requests.length,
      nonDataFile: requests.filter(r => !r.url.startsWith('file://') && !r.url.startsWith('data:')),
      byType: requests.reduce((a, r) => { a[r.type] = (a[r.type] || 0) + 1; return a; }, {})
    };
    results.consoleErrs = consoleErrs;
    results.pageErrs = pageErrs;

    // audio decode all clips via WebAudio decodeAudioData
    results.audioDecode = await page.evaluate(async () => {
      const D = window.VALLEY_AUDIO_DATA || {};
      const keys = Object.keys(D);
      const AC = window.AudioContext || window.webkitAudioContext;
      const ac = new AC();
      const bad = [];
      let ok = 0;
      for (const k of keys) {
        try {
          const b64 = D[k].split(',')[1];
          const bin = atob(b64);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const buf = await ac.decodeAudioData(arr.buffer);
          if (!(buf.duration > 0.1)) bad.push([k, 'short duration ' + buf.duration]);
          else ok++;
        } catch (e) { bad.push([k, String(e)]); }
      }
      await ac.close();
      return { total: keys.length, ok, bad };
    });

    // word -> clip mapping and label matching for all 20 stories + all choices
    results.wordMapping = await page.evaluate(() => {
      const s = window.VALLEY_STORIES;
      const meta = window.ValleyVehicles.getMeta;
      const D = window.VALLEY_AUDIO_DATA;
      const WORDS = {
        bulldozer: 'Bulldozer!', excavator: 'Excavator!', dumptruck: 'Dump truck!',
        crane: 'Crane!', mixer: 'Mixer!', hammer: 'Hammer!', saw: 'Saw!', ladder: 'Ladder!',
        roof: 'Roof!', paint: 'Paint!', bridge: 'Bridge!', dam: 'Dam!', river: 'River!',
        tractor: 'Tractor!', seed: 'Seeds!', wateringcan: 'Watering can!', tree: 'Tree!',
        fence: 'Fence!', windmill: 'Windmill!', valley: 'Valley!'
      };
      const out = [];
      for (const st of s) {
        const clipKeys = st.choices.map(c => 'word_' + c);
        const missing = clipKeys.filter(k => !D[k]);
        const cardLabels = st.choices.map(c => meta(c).label);
        const spoken = WORDS[st.key];
        const label = meta(st.key).label;
        out.push({
          id: st.id, word: st.word, key: st.key, targetClip: 'word_' + st.wordKey.slice(5),
          hasTargetClip: !!D['word_' + st.key], missing,
          spoken, cardLabel: label, storyWordMatchesLabel: st.word === label,
          spokenMatchesLabel: spoken.replace(/!$/, '') === label,
          choiceLabels: cardLabels
        });
      }
      return out;
    });

    // Start game, verify audio from file:// gesture and hit targets
    await page.evaluate(() => { window.__game.start(); });
    await page.waitForTimeout(1400);
    results.phaseAfterStart = await page.evaluate(() => ({ phase: window.__game.state.phase, storyIndex: window.__game.state.storyIndex }));
    results.audioPlay = await page.evaluate(async () => {
      const A = window.VALLEY_AUDIO;
      const out = {};
      try { await A.play('yes'); out.playYes = 'resolved'; } catch (e) { out.playYes = 'THREW ' + e; }
      try { await A.playWord('Dump truck'); out.playWord = 'resolved'; } catch (e) { out.playWord = 'THREW ' + e; }
      try { await A.sfx('correct'); out.sfx = 'resolved'; } catch (e) { out.sfx = 'THREW ' + e; }
      out.clipReturns = ['yes', 'word_dumptruck', 'correct'].map(k => [k, !!A.clip(k)]);
      return out;
    });
    results.hitTargetsLandscape = await page.evaluate(() => {
      const ids = ['replayBtn', 'actionBtn', 'playBtn', 'againBtn'];
      const out = {};
      for (const id of ids) {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        out[id] = { w: Math.round(r.width), h: Math.round(r.height), min: Math.round(Math.min(r.width, r.height)),
          visible: getComputedStyle(el).opacity !== '0' && r.width > 0 };
      }
      const cards = [...document.querySelectorAll('.choice-card')];
      out.cards = cards.map(c => { const r = c.getBoundingClientRect(); return { id: c.dataset.id, label: c.querySelector('.card-label').textContent, w: Math.round(r.width), h: Math.round(r.height) }; });
      return out;
    });
    results.rejections = await page.evaluate(() => window.__rejections);
    await ctx.close();
  }

  // ---------- 2. portrait hit targets ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: 'load' });
    await page.evaluate(() => { window.__game.start(); });
    await page.waitForTimeout(1400);
    results.hitTargetsPortrait = await page.evaluate(() => {
      const ids = ['replayBtn', 'actionBtn'];
      const out = {};
      for (const id of ids) {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        out[id] = { w: Math.round(r.width), h: Math.round(r.height) };
      }
      out.cards = [...document.querySelectorAll('.choice-card')].map(c => {
        const r = c.getBoundingClientRect();
        return { id: c.dataset.id, w: Math.round(r.width), h: Math.round(r.height) };
      });
      return out;
    });
    await ctx.close();
  }

  // ---------- 3. ?mute=1 ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(FILE + '?mute=1', { waitUntil: 'load' });
    await page.evaluate(() => { window.__game.start(); });
    await page.waitForTimeout(400);
    results.muteCheck = await page.evaluate(async () => {
      const A = window.VALLEY_AUDIO;
      const el = A.clip('word_bulldozer');
      const before = el && el.volume;
      let playing = false;
      if (el) {
        const h = () => { playing = true; };
        el.addEventListener('playing', h);
        await A.playWord('Bulldozer');
        el.removeEventListener('playing', h);
      }
      await A.play('yes');
      const el2 = A.clip('yes');
      return { isMuted: A.isMuted(), wordVol: before, yesVol: el2 && el2.volume, speechPlaying: playing };
    });
    await ctx.close();
  }

  fs.writeFileSync(path.join(OUT, 'audit1.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
