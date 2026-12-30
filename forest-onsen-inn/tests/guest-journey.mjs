import { chromium } from 'playwright';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const out = 'screenshots/journey';
await mkdir(out, {recursive:true});
const browser = await chromium.launch({channel: 'chrome', headless: true,
  args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
try {
  const motion = process.argv.includes('--motion');
  const page = await browser.newPage({viewport: {width: 405, height: 720}, deviceScaleFactor: motion ? 4/3 : 1.5, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const state = () => page.evaluate(() => window.__onsen.getState());
  const wait = phase => page.waitForFunction(p => window.__onsen?.getState().phase === p, phase, {timeout:45000});
  const snap = async name => {
    await page.screenshot({path: out + '/' + name + '.png'});
    console.log(name, (await state()).phase);
  };
  const button = key => page.locator('button[data-action="' + key + '"]').last().click();
  const tap = async id => {
    const {x,y} = await page.evaluate(id => window.__onsen.getProjection(id), id);
    await page.touchscreen.tap(x,y);
  };
  const rapid = process.argv.includes('--rapid');
  const courtyard = process.argv.includes('--courtyard');
  if (rapid || courtyard || motion) {
    // Advance the scene explicitly for repeatable animation and timeout checks.
    await page.route('**/src/main.js*', r => r.fulfill({contentType:'text/javascript', body:`
      import { createGame } from './game.js';
      const game = createGame({ canvas: document.querySelector('#scene-canvas'), rootEl: document.querySelector('#game-root') });
      window.advance = seconds => game.update(seconds);
      window.counterPose = () => {
        const guest = game.scene.children.find(o => !o.userData.ambient &&
          o.userData.species === window.__onsen.getState().species);
        const counter = game.world.kiosk.parent;
        const point = guest.position.clone().project(game.camera);
        return {
          size: guest.scale.x, stand: counter.matrixWorld.toArray(), roof: game.world.kiosk.matrixWorld.toArray(),
          distance: game.camera.position.distanceTo(guest.position), screen: [point.x, point.y],
        };
      };
      game.update(0.01);
    `}));
  }
  await page.goto('http://127.0.0.1:8792/');
  await wait('idle');
  assert.deepEqual((await state()).bathers, ['fox','deer','capybara']);
  if (motion) {
    const dir = await mkdtemp(join(tmpdir(), 'onsen-camera-'));
    console.log(dir);
    const fps = 24;
    const advance = dt => page.evaluate(seconds => window.advance(seconds), dt);
    await advance(2.31);
    await wait('arriving');
    for (let i = 0; i < fps * 6; i++) {
      if (i === 4 * fps) await button('toggle-view');
      await advance(1 / fps);
      await page.screenshot({path: join(dir, String(i).padStart(3, '0') + '.png')});
      if (i % fps === 0) console.log(i, (await state()).phase);
    }
    assert.equal((await state()).phase, 'courtyard');
    assert.deepEqual(errors, []);
  } else if (rapid || courtyard) {
    const view = page.locator('[data-action="toggle-view"]');
    assert.equal(await view.isVisible(), false);
    const wide = await page.evaluate(() => window.__onsen.getCamera());
    if (courtyard) await snap('01-garden');
    await page.evaluate(() => {
      for (let i = 0; i < 40 && window.__onsen.getState().phase !== 'ordering'; ++i) window.advance(0.16);
    });
    await wait('ordering');
    assert.equal((await state()).species, 'capybara');
    if (courtyard) {
      const advance = dt => page.evaluate(seconds => window.advance(seconds), dt);
      const pose = () => page.evaluate(() => window.counterPose());
      const close = await pose();
      const step = await page.evaluate(async () => (await import('./src/config.js')).ANCHORS.counterZoomSeconds / 4);
      const checkPose = async () => {
        const p = await pose();
        assert.equal(p.size, close.size);
        assert.deepEqual(p.stand, close.stand);
        assert.deepEqual(p.roof, close.roof);
        return p;
      };
      await snap('03-counter');
      const guest = await state();
      assert.equal(guest.bathers.filter(s => s === 'capybara').length, 1);
      await button('hint');
      await tap(guest.order[0]);
      await advance(0.6);
      assert.equal(await view.innerText(), '返回庭院');
      await snap('15-back-button');
      await view.tap();
      await advance(step * 2);
      const mid = await checkPose();
      await advance(step * 2 + 0.01);
      const garden = await checkPose();
      assert.ok(garden.distance > mid.distance && mid.distance > close.distance);
      assert.deepEqual(await page.evaluate(() => window.__onsen.getCamera()), wide);
      assert.equal(await view.innerText(), '返回备餐台');
      assert.equal(await page.locator('.onsen-hud-bottom').isVisible(), false);
      await snap('16-courtyard');
      await tap(guest.order[1]);
      await advance(80);
      assert.equal((await state()).phase, 'courtyard');
      await view.tap();
      let last = garden.distance;
      for (const [i, name] of ['17-zoom-25','18-zoom-50','19-zoom-75'].entries()) {
        await advance(step);
        const p = await checkPose();
        assert.ok(p.distance < last && p.distance > close.distance);
        if (i === 1) assert.deepEqual(p, mid);
        last = p.distance;
        await snap(name);
      }
      await advance(step + 0.01);
      assert.deepEqual(await checkPose(), close);
      const restored = await state();
      assert.equal(restored.phase, 'ordering');
      assert.equal(restored.species, guest.species);
      assert.equal(restored.hintLevel, 1);
      assert.deepEqual(restored.order, guest.order);
      assert.deepEqual(restored.tray, [guest.order[0]]);
      await tap(guest.order[1]);
      await advance(0.6);
      await button('serve');
      assert.equal((await state()).phase, 'celebrating');
      assert.equal(await view.isVisible(), false);
      await advance(0.55);
      await snap('06-sticker');
      assert.deepEqual((await state()).stickers, ['capybara-1']);
      await advance(1.5);
      await advance(1.45);
      await snap('07-pool');
      await advance(1.35);
      assert.equal((await state()).phase, 'bathing');
      assert.equal((await state()).bathers.filter(s => s === 'capybara').length, 2);
      await checkPose();
      await advance(0.45);
      await snap('08-bath');
      // The new physical camera path must preserve all eight touch targets.
      await advance(2);
      await advance(0.5);
      await advance(3.11);
      await wait('ordering');
      assert.equal((await state()).species, 'bear');
      await snap('bear-counter');
      const ids = await page.evaluate(async () => (await import('./src/config.js')).ITEM_DEFS.map(item => item.id));
      for (const id of ids) {
        await tap(id);
        assert.deepEqual((await state()).tray, [id]);
        await advance(0.6);
        await tap(id);
        assert.deepEqual((await state()).tray, []);
        await advance(0.6);
      }
      await button('album');
      await snap('14-stickers');
      assert.equal(await page.locator('.onsen-slot').count(), 18);
      await page.reload();
      await wait('idle');
      assert.deepEqual((await state()).stickers, ['capybara-1']);
      assert.deepEqual(errors, []);
      console.log('courtyard round trip OK');
    } else {
      await tap('bigTowel');
      await page.evaluate(() => { window.advance(0.16); window.advance(0.145); });
      assert.equal((await state()).traySettled, false);
      await tap('greenTea');
      assert.deepEqual((await state()).tray, ['bigTowel', 'greenTea']);
      assert.deepEqual(errors, []);
      console.log('towel in flight + tap green tea OK');
    }
  } else if (process.argv.includes('--cast')) {
    // Check each silhouette against the roofline, then the face above the reward.
    for (const species of ['capybara','bear','rabbit','fox','deer']) {
      await wait('ordering');
      const guest = await state();
      assert.equal(guest.species, species);
      await snap(species + '-counter');
      for (const id of guest.order) await tap(id);
      await page.waitForFunction(() => window.__onsen.getState().traySettled);
      assert.deepEqual((await state()).tray, guest.order);
      await button('serve');
      await wait('celebrating');
      await page.waitForTimeout(450);
      await snap(species === 'capybara' ? '06-sticker' : species + '-sticker');
      const card = await page.locator('.onsen-celebration__card').boundingBox();
      assert.ok(card && card.y >= page.viewportSize().height * 0.45);
      if (species === 'capybara') {
        await wait('toBath');
        await page.waitForFunction(() => window.__onsen.getState().phaseTime >= 1.25);
        await snap('07-pool');
      }
      await wait('bathing');
      assert.ok((await state()).bathers.includes(species));
      if (species === 'capybara') await snap('08-bath');
    }
    assert.deepEqual(errors, []);
  } else {
    await snap('01-garden');
    await wait('arriving');
    await page.waitForFunction(() => window.__onsen.getState().phaseTime >= 1.18);
    await snap('02-walk');
    await wait('ordering');
    await snap('03-counter');
    await button('captions');
    await snap('04-caption');
    const first = await state();
    await button('serve');
    assert.equal((await state()).coins,0);
    for (const id of first.order) await tap(id);
    await page.waitForFunction(() => window.__onsen.getState().traySettled);
    assert.deepEqual((await state()).tray, first.order);
    await snap('05-tray');
    await button('serve');
    await wait('celebrating');
    await page.waitForTimeout(450);
    await snap('06-sticker');
    await wait('toBath');
    await page.waitForFunction(() => window.__onsen.getState().phaseTime >= 1.25);
    await snap('07-pool');
    await wait('bathing');
    await snap('08-bath');
    const served = await state();
    assert.ok(served.bathers.includes(first.species));
    assert.equal(served.completed, 1);
    assert.equal(served.coins, 5);
    await button('light');
    await wait('idle');
    await snap('09-dusk');
    await wait('ordering');
    const second = await state();
    assert.notEqual(second.species, first.species);
    assert.ok(second.bathers.includes(first.species));
    await snap('10-dusk-counter');
    await button('replay');
    await button('hint');
    await button('hint');
    await button('hint');
    await snap('11-hint');
    const ids = ['bigTowel','smallTowel','bathBucket','yuzu','greenTea','blackTea','riceBall','misoSoup'];
    const rest = () => page.waitForFunction(() => window.__onsen.getState().traySettled);
    for (const id of ids) {
      await tap(id);
      assert.deepEqual((await state()).tray, [id]);
      await rest();
      await tap(id);
      assert.deepEqual((await state()).tray, []);
      await rest();
      console.log('touch + return', id);
    }
    for (const id of second.order) await tap(id);
    await rest();
    await button('serve');
    await wait('celebrating');
    await button('close-celebration');
    await wait('toBath');
    await wait('bathing');
    await snap('12-dusk-bath');
    const after = await state();
    assert.deepEqual(after.bathers, ['capybara', first.species, second.species]);
    await wait('ordering');
    await snap('13-rabbit');
    await button('album');
    await snap('14-stickers');
    await page.reload();
    await wait('idle');
    assert.deepEqual((await state()).stickers, after.stickers);
    assert.deepEqual(errors, []);
  }
} finally { await browser.close(); }
