const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'output', '汉字魔法森林.html');
const SHOTS = path.join(ROOT, 'tests', 'shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  ✅', name, detail || ''); }
  else { fail++; console.log('  ❌', name, detail || ''); }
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
  const errors = [], external = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) external.push(r.url()); });

  await page.goto('file://' + HTML, { waitUntil: 'load' });
  await sleep(1200);
  check('离线加载无外部请求', external.length === 0, external.join(','));
  check('默认音色为婷婷', await page.evaluate(() => window.__GAME__.getVoice()) === 'tingting');

  await page.click('#btn-start'); await sleep(300);
  if (await page.isVisible('#guide-skip')) await page.click('#guide-skip');
  await sleep(600);

  // Open voice panel
  await page.click('#btn-voice'); await sleep(350);
  const cards = await page.evaluate(() => Array.from(document.querySelectorAll('.voice-card')).map(c => c.dataset.voice));
  check('仅 3 种自然中文音色、无趣味音色', JSON.stringify(cards) === '["tingting","meijia","sinji"]', JSON.stringify(cards));
  const panelText = await page.evaluate(() => document.getElementById('voice-overlay').textContent);
  check('界面不含趣味音色字样', !/趣味|卡通|爷爷|奶奶|Eddy|Flo|Grandma|Rocko/.test(panelText));
  await page.screenshot({ path: path.join(SHOTS, 'voice_01_desktop.png') });

  // Preview meijia
  const tingtingSrc = await page.evaluate(() => window.__GAME__.audio.getCharSrc('雨').slice(0, 80));
  await page.click('.voice-card[data-voice="meijia"] .voice-preview-btn');
  await sleep(350);
  const previewState = await page.evaluate(() => ({
    key: window.__GAME__.audio.previewKey,
    playing: document.querySelector('.voice-card[data-voice="meijia"] .voice-preview-btn').classList.contains('playing'),
    activePaused: window.__GAME__.audio.active ? window.__GAME__.audio.active.paused : null,
    currentTime: window.__GAME__.audio.active ? window.__GAME__.audio.active.currentTime : 0
  }));
  check('试听按钮真实发声', previewState.key === 'meijia' && previewState.playing && previewState.currentTime > 0, JSON.stringify(previewState));

  // Stop preview
  await page.click('.voice-card[data-voice="meijia"] .voice-preview-btn'); await sleep(150);
  check('再次点试听可停止', await page.evaluate(() => window.__GAME__.audio.previewKey) === null);

  // Select meijia
  await page.click('.voice-card[data-voice="meijia"] .voice-pick-btn'); await sleep(300);
  const meijia = await page.evaluate(() => ({
    voice: window.__GAME__.getVoice(),
    srcChanged: window.__GAME__.audio.getCharSrc('雨').slice(0, 80) !== window.HANZI_AUDIO['雨'].slice(0, 80),
    voiceChanged: window.__GAME__.audio.getVoiceSrc('great') !== window.HANZI_VOICE['great'],
    lang: window.__GAME__.audio.currentVoiceInfo().lang,
    selectedCard: document.querySelector('.voice-card[data-voice="meijia"]').classList.contains('selected'),
    hudLabel: document.getElementById('btn-voice').title
  }));
  check('选用美佳后单字与提示语音全部切换', meijia.voice === 'meijia' && meijia.srcChanged && meijia.voiceChanged && meijia.selectedCard, JSON.stringify(meijia));

  // Preview sinji + select
  await page.click('.voice-card[data-voice="sinji"] .voice-preview-btn'); await sleep(300);
  check('善怡试听可播放', await page.evaluate(() => window.__GAME__.audio.previewKey) === 'sinji');
  await page.click('.voice-card[data-voice="sinji"] .voice-pick-btn'); await sleep(250);
  check('选用善怡生效', await page.evaluate(() => window.__GAME__.getVoice()) === 'sinji');

  // Reset to default
  await page.click('#btn-voice-default'); await sleep(250);
  const reset = await page.evaluate(() => ({
    voice: window.__GAME__.getVoice(),
    srcRestored: window.__GAME__.audio.getCharSrc('雨') === window.HANZI_AUDIO['雨'],
    tingtingSelected: document.querySelector('.voice-card[data-voice="tingting"]').classList.contains('selected')
  }));
  check('恢复默认回到婷婷', reset.voice === 'tingting' && reset.srcRestored && reset.tingtingSelected, JSON.stringify(reset));

  // Persistence across reload
  await page.evaluate(() => window.__GAME__.setVoice('meijia'));
  await page.reload({ waitUntil: 'load' }); await sleep(1000);
  check('刷新后音色偏好保留', await page.evaluate(() => window.__GAME__.getVoice() === 'meijia' && window.__GAME__.audio.voice === 'meijia'));
  // 欢迎页音色入口：打开 → 试听 / 恢复默认 → 关闭回到欢迎页
  await page.screenshot({ path: path.join(SHOTS, 'voice_00_welcome.png') });
  const welcomeBtn = await page.evaluate(() => {
    const b = document.getElementById('btn-welcome-voice').getBoundingClientRect();
    const c = document.querySelector('.welcome-card').getBoundingClientRect();
    return { label: document.getElementById('welcome-voice-label').textContent,
      btnBottom: Math.round(b.bottom), cardBottom: Math.round(c.bottom), visible: b.height > 0 };
  });
  check('欢迎页音色入口可见且标签同步',
    welcomeBtn.visible && welcomeBtn.label.includes('美佳') && welcomeBtn.btnBottom <= welcomeBtn.cardBottom,
    JSON.stringify(welcomeBtn));

  await page.click('#btn-welcome-voice'); await sleep(300);
  check('欢迎页可打开音色面板',
    await page.evaluate(() => !document.getElementById('voice-overlay').hidden));
  await page.click('.voice-card[data-voice="sinji"] .voice-preview-btn'); await sleep(250);
  check('欢迎页内可试听音色',
    await page.evaluate(() => window.__GAME__.audio.previewKey === 'sinji'));
  await page.click('#btn-voice-default'); await sleep(250);
  check('欢迎页内可恢复默认音色',
    await page.evaluate(() => window.__GAME__.getVoice() === 'tingting' &&
      document.getElementById('welcome-voice-label').textContent.includes('婷婷')));
  await page.click('#btn-voice-done'); await sleep(250);
  const backWelcome = await page.evaluate(() => ({
    welcomeOpen: !document.getElementById('welcome-overlay').hidden,
    voiceOpen: !document.getElementById('voice-overlay').hidden
  }));
  check('关闭音色面板回到欢迎页',
    backWelcome.welcomeOpen && !backWelcome.voiceOpen, JSON.stringify(backWelcome));

  // iPad portrait layout of voice modal
  await page.setViewportSize({ width: 820, height: 1180 }); await sleep(500);
  await page.click('#btn-start'); await sleep(300);
  if (await page.isVisible('#guide-skip')) await page.click('#guide-skip');
  await sleep(500);
  await page.click('#btn-voice'); await sleep(350);
  await page.screenshot({ path: path.join(SHOTS, 'voice_02_ipad_portrait.png') });
  const layout = await page.evaluate(() => {
    const sheet = document.querySelector('.voice-sheet').getBoundingClientRect();
    const foot = document.querySelector('.voice-foot').getBoundingClientRect();
    return { sheetH: Math.round(sheet.height), footBottom: Math.round(foot.bottom), winH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth };
  });
  check('iPad 竖屏音色面板完整无裁切', layout.footBottom <= layout.winH && layout.scrollW === layout.clientW, JSON.stringify(layout));
  await page.click('#btn-voice-done'); await sleep(150);
  await page.reload({ waitUntil: 'load' }); await sleep(900);
  const welcomeViewports = [];
  for (const vp of [{ width: 1280, height: 800 }, { width: 1180, height: 820 }, { width: 820, height: 1180 }, { width: 1024, height: 640 }]) {
    await page.setViewportSize(vp); await sleep(200);
    welcomeViewports.push(await page.evaluate(() => {
      const b = document.getElementById('btn-welcome-voice').getBoundingClientRect();
      const c = document.querySelector('.welcome-card').getBoundingClientRect();
      return { w: window.innerWidth, h: window.innerHeight,
        ok: b.top >= c.top && b.bottom <= c.bottom && b.width > 100 &&
          document.documentElement.scrollWidth === document.documentElement.clientWidth &&
          document.documentElement.scrollHeight === document.documentElement.clientHeight };
    }));
  }
  check('欢迎页音色入口在桌面与 iPad 各视口均完整',
    welcomeViewports.every(v => v.ok), JSON.stringify(welcomeViewports));

  // All 3 voice sets decode cleanly
  const decode = await page.evaluate(async () => {
    const sets = { tingting: window.HANZI_AUDIO, meijia: window.HANZI_AUDIO_SETS.meijia.chars, sinji: window.HANZI_AUDIO_SETS.sinji.chars };
    const out = {};
    for (const k of Object.keys(sets)) {
      let ok = 0;
      for (const c of ['雨', '木', '林', '森', '星']) {
        const a = new Audio(sets[k][c]);
        await new Promise((res) => { a.onloadedmetadata = res; a.onerror = res; });
        if (a.duration > 0 && !a.error) ok++;
      }
      out[k] = ok + '/5';
    }
    return out;
  });
  check('三套离线音色音频均可解码', Object.values(decode).every(v => v === '5/5'), JSON.stringify(decode));
  check('无 console error', errors.length === 0, errors.join(' | '));

  console.log('\n结果:', pass, '通过 /', fail, '失败');
  await browser.close();
  if (fail) process.exitCode = 1;
})();
