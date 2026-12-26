const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'output', '汉字魔法森林.html');
const SHOTS = path.join(ROOT, 'tests', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  ✅', name, detail || ''); }
  else { fail++; console.log('  ❌', name, detail || ''); }
}

async function waitForChoices(page, timeout = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const ok = await page.evaluate(() => {
      const q = window.__GAME__.getCurrent();
      const w = window.__GAME__.world;
      return !!(q && w.choices.some(t => t.char === q.target.c));
    });
    if (ok) return true;
    await sleep(120);
  }
  return false;
}

async function waitFreshQuiz(page, prevTarget, timeout = 6000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const ok = await page.evaluate((prev) => {
      const q = window.__GAME__.getCurrent();
      const w = window.__GAME__.world;
      return !!(q && !q.locked && q.target.c !== prev && w.choices.some(t => t.char === q.target.c));
    }, prevTarget);
    if (ok) return true;
    await sleep(120);
  }
  return false;
}

async function clickTile(page, char) {
  const pos = await page.evaluate((c) => {
    const w = window.__GAME__ && window.__GAME__.world;
    return w ? w.getTilePosition(c) : null;
  }, char);
  if (!pos) return false;
  await page.mouse.click(pos.x, pos.y);
  await sleep(160);
  return true;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--no-sandbox']
  });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await ctx.setOffline(true);
  const page = await ctx.newPage();
  const errors = [], warnings = [], requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warnings.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) requests.push(r.url()); });

  await page.goto('file://' + HTML, { waitUntil: 'load' });
  await sleep(1200);
  check('离线加载无外部请求', requests.length === 0, requests.join(','));
  check('无 console error', errors.length === 0, errors.join(' | '));
  check('无 three color undefined warning', !warnings.some(w => w.includes('undefined')), warnings.slice(0,3).join(' | '));

  await page.click('#btn-start'); await sleep(400);
  if (await page.isVisible('#guide-skip')) await page.click('#guide-skip');
  await sleep(600);

  // 1. no pinyin on tiles
  const py = await page.evaluate(() => window.__GAME__.world.choices.map(t => !!(t.pyMesh && t.pyMesh.visible)));
  check('答题符文石默认不显示拼音', py.every(v => !v), JSON.stringify(py));

  // 2. hint ladder
  const t0 = await page.evaluate(() => window.__GAME__.getCurrent().target.c);
  await page.click('#btn-hint'); await sleep(250);
  const h1 = await page.evaluate(() => document.getElementById('hint-reveal').textContent);
  check('一级提示不报答案', !h1.includes(t0) && h1.length > 0, 'hint1=' + h1 + ' target=' + t0);
  await page.click('#btn-hint'); await sleep(250);
  const h2 = await page.evaluate(() => document.getElementById('hint-reveal').textContent);
  check('二级提示给拼音不报汉字', !h2.includes(t0), 'hint2=' + h2);

  // 3. awakening tied to unique learned
  let answered = 0;
  for (let k = 0; k < 5; k++) {
    await waitForChoices(page);
    const st = await page.evaluate(() => { const q = window.__GAME__.getCurrent(); return { c: q.target.c, locked: q.locked }; });
    const ok = await clickTile(page, st.c);
    const res = await page.evaluate(() => window.__GAME__.getCurrent().locked);
    if (ok && res) answered++;
    console.log('    answer round', k, st.c, 'tileClicked=', ok, 'lockedAfter=', res);
    await waitFreshQuiz(page, st.c);
    await sleep(120);
  }
  const prog = await page.evaluate(() => ({
    learned: Object.keys(window.__GAME__.state.learned).length,
    total: window.__GAME__.state.totalRatio ? window.__GAME__.state.totalRatio() : null,
    percent: document.getElementById('forest-percent').textContent,
    zone0: window.__GAME__.state.zoneAwakening ? window.__GAME__.state.zoneAwakening(0) : null
  }));
  check('苏醒度绑定唯一新字数(5字≈5%)', prog.percent === '5%' || prog.percent.includes('5'), JSON.stringify(prog));

  // 3b. 答对反馈语音与下一题读音严格串行，不得重叠
  await page.evaluate(() => {
    const a = window.__GAME__.audio;
    window.__AUDIO_LOG__ = [];
    window.__FEEDBACK_LOG__ = [];
    const fb = document.getElementById('center-feedback');
    new MutationObserver(function () {
      window.__FEEDBACK_LOG__.push({ event: fb.hidden ? 'hidden' : 'shown', t: performance.now() });
    }).observe(fb, { attributes: true, attributeFilter: ['hidden'] });
    const origPlay = a._play.bind(a);
    a._play = function (src, key, fallbackText, onDone) {
      const t = performance.now();
      window.__AUDIO_LOG__.push({ event: 'start', key: key, t: t });
      return origPlay(src, key, fallbackText, function () {
        window.__AUDIO_LOG__.push({ event: 'end', key: key, t: performance.now() });
        if (typeof onDone === 'function') onDone();
      });
    };
  });
  const seqTarget = await page.evaluate(() => window.__GAME__.getCurrent().target.c);
  await clickTile(page, seqTarget);
  await waitFreshQuiz(page, seqTarget);
  await sleep(300);
  const seq = await page.evaluate(() => ({
    audio: window.__AUDIO_LOG__.map(x => ({ event: x.event, key: x.key, t: Math.round(x.t) })),
    feedback: window.__FEEDBACK_LOG__.map(x => ({ event: x.event, t: Math.round(x.t) }))
  }));
  const starts = seq.audio.filter(x => x.event === 'start');
  let overlap = false;
  for (let i = 1; i < starts.length; i++) {
    const prevEnd = seq.audio.find(x => x.event === 'end' && x.key === starts[i - 1].key);
    if (prevEnd && starts[i].t < prevEnd.t - 5) overlap = true;
  }
  const hasGreat = starts.some(x => x.key.indexOf(':great') > 0);
  const nextCharStart = starts.length >= 3 && starts[2].key.indexOf('c:') === 0;
  const hideEvent = seq.feedback.find(x => x.event === 'hidden' && x.t > starts[0].t);
  const afterCardHidden = !!(hideEvent && nextCharStart && starts[2].t > hideEvent.t + 200);
  check('答对反馈与下一题语音不重叠', !overlap && hasGreat && nextCharStart && starts.length === 3,
    JSON.stringify(seq.audio));
  check('新字发音晚于答对题卡完全消失', afterCardHidden,
    JSON.stringify({ hideEvent, nextCharStart: starts[2], gap: hideEvent ? starts[2].t - hideEvent.t : null }));

  // 4. modal timer race
  const before = await page.evaluate(() => window.__GAME__.getCurrent().target.c);
  await clickTile(page, before);
  await sleep(150);
  await page.click('#btn-collection');
  await sleep(1800);
  const during = await page.evaluate(() => ({
    target: window.__GAME__.getCurrent().target.c,
    collectionOpen: !document.getElementById('collection-overlay').hidden
  }));
  check('弹窗打开时答题计时器暂停', during.target === before, JSON.stringify(during));
  await page.click('#btn-collection-close'); await sleep(300);
  const afterClose = await page.evaluate(() => ({
    hasOverlay: document.getElementById('app').classList.contains('has-overlay'),
    promptVis: getComputedStyle(document.getElementById('top-center-stack')).visibility
  }));
  check('关闭图鉴后提示条恢复', !afterClose.hasOverlay && afterClose.promptVis === 'visible', JSON.stringify(afterClose));
  await sleep(1800);

  // 5. combo 木+木=林 clears quiz choices and resolves promise
  await page.click('#btn-combo'); await sleep(350);
  const choicesCleared = await page.evaluate(() => window.__GAME__.world.choices.length);
  check('进入合字祭坛清空答题石', choicesCleared === 0, 'choices=' + choicesCleared);
  await page.evaluate(() => window.__GAME__.setComboPair('木', '木'));
  await sleep(700);
  const celeb = await page.evaluate(() => ({
    visible: !document.getElementById('combo-celebration').hidden,
    eq: document.getElementById('combo-equation').textContent,
    overlayHidden: document.getElementById('combo-overlay').hidden
  }));
  check('木+木=林庆祝无遮挡', celeb.visible && celeb.eq === '木 + 木 = 林' && celeb.overlayHidden, JSON.stringify(celeb));
  await page.screenshot({ path: path.join(SHOTS, 'final_combo_celebration.png') });
  await sleep(2800);
  const comboState = await page.evaluate(() => ({
    combo: !!window.__GAME__.world.combo,
    targets: window.__GAME__.world.choices.length,
    newbieHidden: document.getElementById('newbie-task').hidden
  }));
  check('合字动画结束后恢复出题', !comboState.combo && comboState.targets > 0, JSON.stringify(comboState));

  // 6. repeat combo does not farm progress
  const p1 = await page.evaluate(() => ({ stars: window.__GAME__.state.stars, pct: document.getElementById('forest-percent').textContent, learn: Object.keys(window.__GAME__.state.learned).length }));
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.__GAME__.openCombo());
    await sleep(200);
    await page.evaluate(() => window.__GAME__.setComboPair('木', '木'));
    await sleep(2900);
  }
  const p2 = await page.evaluate(() => ({ stars: window.__GAME__.state.stars, pct: document.getElementById('forest-percent').textContent, learn: Object.keys(window.__GAME__.state.learned).length }));
  check('重复合字不刷苏醒度', p1.pct === p2.pct && p1.learn === p2.learn, JSON.stringify({p1,p2}));

  // 7. memory stability across rapid combos and 60 effects
  const mem1 = await page.evaluate(() => ({ children: window.__GAME__.world.scene.children.length, tex: window.__GAME__.world.renderer.info.memory.textures }));
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => window.__GAME__.openCombo());
    await sleep(150);
    await page.evaluate(() => window.__GAME__.setComboPair('日', '月'));
    await sleep(450);
    await page.evaluate((z) => window.__GAME__.switchZone(z), i + 1);
    await sleep(300);
  }
  await sleep(3200);
  const mem2 = await page.evaluate(() => ({ children: window.__GAME__.world.scene.children.length, tex: window.__GAME__.world.renderer.info.memory.textures, combo: !!window.__GAME__.world.combo }));
  // 再切区 6 次确认纹理是有限缓存而非线性泄漏
  for (let r = 0; r < 2; r++) for (let z = 0; z < 5; z++) {
    await page.evaluate((zz) => window.__GAME__.switchZone(zz), z);
    await sleep(90);
  }
  await sleep(400);
  const mem2b = await page.evaluate(() => ({ children: window.__GAME__.world.scene.children.length, tex: window.__GAME__.world.renderer.info.memory.textures, combo: !!window.__GAME__.world.combo }));
  check('连续合字+切区无对象/纹理泄漏', !mem2.combo && mem2b.children <= mem1.children + 4 && mem2b.tex <= 14, JSON.stringify({mem1, mem2, mem2b}));

  await page.evaluate(() => {
    const w = window.__GAME__.world;
    const keys = ['rain','tree','forest','flower','fire','light','butterfly','crystal'];
    for (let i = 0; i < 64; i++) w.castEffect(keys[i % keys.length]);
  });
  await sleep(1200);
  const mem3 = await page.evaluate(() => ({ children: window.__GAME__.world.scene.children.length, tex: window.__GAME__.world.renderer.info.memory.textures }));
  check('64 次特效后对象/纹理仍受控', mem3.children <= mem2.children + 6 && mem3.tex <= mem2.tex + 4, JSON.stringify(mem3));

  // 8. victory once
  const victory = await page.evaluate(() => {
    const s = window.__GAME__.state;
    const data = window.__GAME__.data;
    for (let z = 0; z < 5; z++) {
      let n = 0;
      for (const it of data) if (it.t === z && n < 20) { if (s.learned.indexOf(it.c) < 0) s.learned.push(it.c); n++; }
    }
    s.recomputeZoneRounds();
    window.__GAME__.syncWorld();
    window.__GAME__.checkVictory();
    const first = !document.getElementById('victory-overlay').hidden;
    document.getElementById('btn-victory-close').click();
    window.__GAME__.checkVictory();
    const second = !document.getElementById('victory-overlay').hidden;
    return { first, second, pct: document.getElementById('forest-percent').textContent };
  });
  check('100% 苏醒只弹一次胜利页', victory.first && !victory.second, JSON.stringify(victory));

  // 9. viewport checks + wizard/tile separation
  for (const vp of [{w:1280,h:800,name:'desktop'},{w:1180,h:820,name:'ipad_land'},{w:820,h:1180,name:'ipad_port'}]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await sleep(700);
    const r = await page.evaluate(() => {
      const w = window.__GAME__.world;
      const canvas = document.querySelector('canvas').getBoundingClientRect();
      const wizard = w.wizard.group.position.clone().project(w.camera);
      const wx = (wizard.x * 0.5 + 0.5) * canvas.width + canvas.left;
      const tiles = w.choices.map(t => w.getTilePosition(t.char));
      return {
        scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
        scrollH: document.documentElement.scrollHeight, clientH: document.documentElement.clientHeight,
        wx, tileXs: tiles.map(t => t && Math.round(t.x)),
        wizardOnScreen: wx > 10 && wx < canvas.width - 10
      };
    });
    check(`视口 ${vp.name} 无滚动条且巫师完整`, r.scrollW === r.clientW && r.scrollH === r.clientH && r.wizardOnScreen, JSON.stringify(r));
    await page.screenshot({ path: path.join(SHOTS, `final_${vp.name}.png`) });
  }

  console.log('\n结果:', pass, '通过 /', fail, '失败 | errors:', errors.length, '| warnings:', warnings.length);
  await browser.close();
  if (fail || errors.length) process.exitCode = 1;
})();
