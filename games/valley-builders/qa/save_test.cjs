/* Offline save / resume / learning record verification */
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const HTML = 'file://' + path.join(ROOT, 'dist', 'valley-builders.html');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
  console.log('  ok: ' + msg);
}

(async () => {
  const browser = await chromium.launch({
    headless: true, executablePath: CHROME,
    args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']
  });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  const waitPhase = p => page.waitForFunction(x => window.__game.state.phase === x, p, { timeout: 15000 });

  console.log('A. Fresh start');
  await page.goto(HTML, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  assert((await page.textContent('#playBtn')).trim() === 'PLAY', 'fresh PLAY button');
  assert(await page.isHidden('#saveInfo'), 'no save info on fresh start');
  assert(await page.isHidden('#resetBtn'), 'no Start over on fresh start');
  assert((await page.evaluate(() => window.__game.saveSnapshot())).available === true, 'localStorage available under file://');

  console.log('B. Wrong + correct + finish story 1');
  await page.click('#playBtn');
  await waitPhase('prompt');
  await page.evaluate(() => window.__game.chooseWrong());
  await page.waitForTimeout(120);
  await page.evaluate(() => window.__game.chooseCorrect());
  await waitPhase('action');
  await page.evaluate(() => window.__game.finishAction());
  await waitPhase('celebrate');
  let snap = await page.evaluate(() => window.__game.saveSnapshot());
  assert(snap.data.stage === 1 && snap.data.best === 1, 'stage/best recorded as 1');
  assert(snap.data.words.bulldozer && snap.data.words.bulldozer.right === 1 && snap.data.words.bulldozer.wrong === 1,
    'word stats recorded right=1 wrong=1');

  console.log('C. Reload -> CONTINUE at story 2');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(250);
  assert((await page.textContent('#playBtn')).trim() === 'CONTINUE · STORY 2', 'CONTINUE button labels next story');
  assert((await page.textContent('#saveInfo')).includes('Story 1 of 20 built'), 'save info shows built count');
  assert((await page.textContent('#saveInfo')).includes('1 word learned'), 'save info shows learned words');
  assert(await page.isVisible('#resetBtn'), 'Start over visible');
  await page.screenshot({ path: path.join(ROOT, 'src', 'qa', 'shots', 'save-start.png') });
  await page.click('#playBtn');
  await waitPhase('prompt');
  assert(await page.evaluate(() => window.__game.state.storyIndex) === 1, 'resumed at story index 1');

  console.log('D. Finish 2 more stories, reload again');
  await page.evaluate(() => window.__game.chooseCorrect());
  await waitPhase('action');
  await page.evaluate(() => window.__game.finishAction());
  await waitPhase('prompt');
  assert(await page.evaluate(() => window.__game.state.storyIndex) === 2, 'advanced to story index 2');
  await page.evaluate(() => window.__game.chooseCorrect());
  await waitPhase('action');
  await page.evaluate(() => window.__game.finishAction());
  await waitPhase('prompt');
  snap = await page.evaluate(() => window.__game.saveSnapshot());
  assert(snap.data.stage === 3 && snap.data.best === 3, 'stage/best recorded as 3');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(250);
  assert((await page.textContent('#playBtn')).trim() === 'CONTINUE · STORY 4', 'resume at story 4 after reload');

  console.log('E. Start over two-step confirm');
  await page.click('#resetBtn');
  assert((await page.textContent('#resetBtn')).trim() === 'Tap again to erase', 'first tap asks confirmation');
  assert(await page.evaluate(() => window.__game.saveSnapshot().data.stage) === 3, 'first tap does not erase');
  await page.click('#resetBtn');
  snap = await page.evaluate(() => window.__game.saveSnapshot());
  assert(snap.data.stage === 0 && snap.data.best === 0 && Object.keys(snap.data.words).length === 0, 'second tap erases save');
  assert((await page.textContent('#playBtn')).trim() === 'PLAY', 'button back to PLAY');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(200);
  assert(await page.evaluate(() => window.__game.saveSnapshot().data.stage) === 0, 'erased save stays erased after reload');

  console.log('F. Completion record + PLAY AGAIN keeps learning stats');
  await page.evaluate(() => window.__game.goToStory(20));
  await waitPhase('prompt');
  await page.evaluate(() => window.__game.chooseCorrect());
  await waitPhase('action');
  await page.evaluate(() => window.__game.finishAction());
  await waitPhase('complete');
  snap = await page.evaluate(() => window.__game.saveSnapshot());
  assert(snap.data.stage === 20 && snap.data.best === 20, 'completion saved as 20/20');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(250);
  assert((await page.textContent('#playBtn')).trim() === 'PLAY AGAIN', 'start screen offers PLAY AGAIN');
  assert((await page.textContent('#saveInfo')).includes('All 20 stories built'), 'all 20 built record shown');
  assert((await page.textContent('#saveInfo')).includes('1 word learned'), 'learning record survives reload');
  await page.click('#playBtn');
  await waitPhase('prompt');
  assert(await page.evaluate(() => window.__game.state.storyIndex) === 0, 'PLAY AGAIN starts from story 1');
  snap = await page.evaluate(() => window.__game.saveSnapshot());
  assert(snap.data.best === 20 && Object.keys(snap.data.words).length === 1, 'PLAY AGAIN keeps best + word stats');

  console.log('G. Graceful degradation when localStorage is blocked');
  const ctx2 = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  await ctx2.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new Error('Storage disabled'); }
    });
  });
  const page2 = await ctx2.newPage();
  page2.on('pageerror', e => errors.push('NOSTORE PAGEERROR: ' + e.message));
  await page2.goto(HTML, { waitUntil: 'load' });
  await page2.waitForTimeout(250);
  assert((await page2.evaluate(() => window.__game.saveSnapshot())).available === false, 'degrades silently');
  await page2.click('#playBtn');
  await page2.waitForFunction(() => window.__game.state.phase === 'prompt', null, { timeout: 15000 });
  await page2.evaluate(() => window.__game.chooseWrong());
  await page2.evaluate(() => window.__game.chooseCorrect());
  assert(await page2.evaluate(() => window.__game.state.phase) === 'action' ||
         await page2.evaluate(() => window.__game.state.actionProgress) >= 0, 'playable without storage');
  await ctx2.close();

  await browser.close();
  if (errors.length) {
    console.error('\nErrors:\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log('\nSAVE QA PASSED (0 console/page errors)');
})().catch(e => { console.error(e); process.exit(1); });
