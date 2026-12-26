/* Simulates an excitable 4-year-old + iPad edge cases */
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const HTML = 'file://' + path.join(ROOT, 'dist', 'valley-builders.html');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME,
    args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.goto(HTML, { waitUntil: 'load' });
  await page.waitForTimeout(300);

  const phase = () => page.evaluate(() => window.__game.state.phase);
  const wait = p => page.waitForFunction(x => window.__game.state.phase === x, p, { timeout: 15000 });

  await page.click('#playBtn');
  await wait('prompt');
  console.log('1. Start -> prompt OK');

  // Spam replay button 5 times
  for (let i = 0; i < 5; i++) { await page.click('#replayBtn'); await page.waitForTimeout(60); }
  console.log('2. Replay spam OK, phase=', await phase());

  // Three wrong answers -> hint should appear, never lock up
  for (let i = 0; i < 3; i++) await page.evaluate(() => window.__game.chooseWrong());
  await page.waitForTimeout(300);
  const hint = await page.evaluate(() => {
    const s = window.__game.stories[window.__game.state.storyIndex];
    const el = document.querySelector('.choice-card[data-id="' + s.key + '"]');
    return el && el.classList.contains('hint');
  });
  console.log('3. Wrong x3 -> hint visible:', hint, 'phase=', await phase());
  if (!hint) errors.push('Hint did not appear after 2 wrong answers');

  // Rapid double-tap on correct card should not break state
  await page.evaluate(() => window.__game.chooseCorrect());
  await page.evaluate(() => window.__game.chooseCorrect());
  await wait('action');
  console.log('4. Correct + double tap -> action OK');

  // Do NOTHING during action: must auto-complete (critical for 4yo)
  await page.waitForFunction(() => window.__game.state.stage >= 1, null, { timeout: 15000 });
  console.log('5. Action auto-completes with zero taps OK, stage=', await page.evaluate(() => window.__game.state.stage));

  // Rotate to portrait mid-game
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(500);
  await wait('prompt');
  await page.waitForTimeout(750);
  const card = await page.evaluate(() => {
    const s = window.__game.stories[window.__game.state.storyIndex];
    return window.__game.cardRect(s.key);
  });
  console.log('6. Portrait rotation OK, card size=', Math.round(card.width), 'x', Math.round(card.height));
  if (card.width < 100 || card.height < 100) errors.push('Choice card too small in portrait');

  // Tap outside cards / on canvas
  await page.mouse.click(380, 200);
  await page.waitForTimeout(100);
  console.log('7. Canvas tap OK, phase=', await phase());

  // Jump to story 20 and check completion screen
  await page.evaluate(() => window.__game.goToStory(20));
  await wait('prompt');
  await page.evaluate(() => window.__game.chooseCorrect());
  await wait('complete');
  await page.waitForTimeout(2000);
  const completeVisible = await page.evaluate(() => !document.getElementById('completeScreen').classList.contains('hidden'));
  console.log('8. Story 20 complete screen visible:', completeVisible);
  if (!completeVisible) errors.push('Complete screen did not appear');

  // Play again
  await page.click('#againBtn');
  await wait('prompt');
  console.log('9. Play again -> story', await page.evaluate(() => window.__game.state.storyIndex + 1), 'OK');

  await browser.close();
  if (errors.length) { console.log('\nFAILURES:\n' + errors.join('\n')); process.exitCode = 1; }
  else console.log('\nAll edge cases passed.');
})();
