import { chromium } from '/Users/harvey/.dsh/profiles/desktop/node_modules/playwright/index.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const proj = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fileUrl = 'file://' + path.join(proj, '怪兽餐厅-小小厨师-新版.html');
const shots = path.join(proj, 'shots');
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--disable-dev-shm-usage', '--no-sandbox'],
});
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('PAGEERR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
await page.goto(fileUrl, { waitUntil: 'load' });
await page.evaluate(() => window.__MCGAME__.resetSave());
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shots, 'v2-01-home.png') });

await page.click('[data-testid="home-start"]');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shots, 'v2-02-restaurant.png') });

await page.click('[data-testid="dock-start"]');
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(shots, 'v2-03-guests.png') });
console.log('after start day', JSON.stringify(await page.evaluate(() => ({
  day: window.__MCGAME__.getState().day,
  guests: window.__MCGAME__.getState().guests.map(g => g.guestId + ':' + g.expression),
}))));

const first = page.locator('.mc-guest.is-ready').first();
await first.click();
await page.waitForTimeout(350);
await page.screenshot({ path: path.join(shots, 'v2-04-workbench.png') });
console.log('workbench state', JSON.stringify(await page.evaluate(() => {
  const s = window.__MCGAME__.getState();
  return { screen:s.screen, expr:s.activeOrder && s.activeOrder.expression, cat:s.activeOrder && s.activeOrder.question.category, ws:s.activeOrder && s.activeOrder.workspace };
})));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
