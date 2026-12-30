// Render the real gameplay meshes in isolation for silhouette review and album art.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/src/main.js*', r => r.fulfill({contentType:'text/javascript', body:''}));
  await page.goto('http://127.0.0.1:8792/');
  const files = await page.evaluate(async () => {
    const THREE = await import('three');
    const { createAnimal } = await import('./src/characters.js');
    const { setBathTowel } = await import('./src/animal-models.js');
    const { contact } = await import('./src/details.js');
    const { SPECIES } = await import('./src/config.js');
    const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true });
    const scene = new THREE.Scene();
    const key = new THREE.DirectionalLight(0xfff2df, 2.14);
    key.position.set(-4, 6, 4);
    const rim = new THREE.DirectionalLight(0xffe1ac, 2.65);
    rim.position.set(3, 4, -4);
    scene.add(key, rim, new THREE.HemisphereLight(0xfffaff, 0xffdfdb, 1.94));
    const actors = SPECIES.map((species, i) => {
      const actor = createAnimal(species);
      actor.scale.setScalar(1);
      actor.position.x = (i-(SPECIES.length-1)/2)*1.32;
      actor.userData.parts.head.rotation.x = -0.065;
      actor.userData.parts.leftArm.rotation.z = -0.19;
      actor.userData.parts.rightArm.rotation.z = 0.19;
      contact(actor, 0,0.001,0,1.35,0.81,0.28);
      scene.add(actor);
      return actor;
    });
    function render(w,h,width,y,angle,background) {
      renderer.setSize(w,h);
      const height = width*h/w;
      const camera = new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,0.01,50);
      camera.position.set(0, y+Math.sin(angle)*10, Math.cos(angle)*10);
      camera.lookAt(0,y,0);
      renderer.setClearColor(background || 0, background ? 1 : 0);
      renderer.render(scene,camera);
      return renderer.domElement.toDataURL().split(',')[1];
    }
    const images = {};
    const lineup = () => render(360 * actors.length,510,1.32 * actors.length + 0.04,0.728,0.115,0xfaf0da);
    images['screenshots/animals/front'] = lineup();
    actors.forEach(a => {a.rotation.y = -1.30;});
    images['screenshots/animals/side'] = lineup();
    actors.forEach(a => {
      const bounds = new THREE.Box3().setFromObject(a.userData.parts.head, true);
      if (!Number.isFinite(bounds.max.y)) throw new Error('Invalid geometry');
      a.removeFromParent();
    });
    for (const a of actors) {
      const { head, eyes } = a.userData.parts;
      scene.add(head);
      head.position.set(0,0,0);
      for (let variant = 0; variant < 3; variant++) {
        setBathTowel(a, variant === 1);
        head.rotation.set(-0.07,variant === 2 ? -0.27 : 0,variant === 2 ? 0.17 : 0);
        for (const eye of eyes) {
          eye.visible = variant !== 2;
          eye.userData.closed.visible = variant === 2;
        }
        images['assets/portraits/' + a.userData.species + '-' + (variant+1)] =
          render(256,256,1.235, ['rabbit','capybara'].includes(a.userData.species) ? 0.113 : 0.047,0.11);
      }
      scene.remove(head);
    }
    renderer.dispose();
    return images;
  });
  assert.deepEqual(errors, []);
  await mkdir('assets/portraits', {recursive:true});
  await mkdir('screenshots/animals', {recursive:true});
  for (const [path, data] of Object.entries(files)) await writeFile(path + '.png', Buffer.from(data, 'base64'));
  console.log(Object.keys(files).length, 'renders saved');
} finally { await browser.close(); }
