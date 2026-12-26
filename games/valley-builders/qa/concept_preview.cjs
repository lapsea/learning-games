const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(ROOT, 'docs', 'concept.svg'), { waitUntil: 'load' });
  await page.screenshot({ path: path.join(ROOT, 'src', 'qa', 'shots', 'concept.png') });
  await browser.close();
  console.log('concept preview rendered');
})();
