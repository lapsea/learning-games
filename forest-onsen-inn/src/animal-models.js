// Local axes: feet at y=0, gaze along +z. Head height .66, crown at 1.20.
// Ear and antler lengths are independent of the shared head/body proportions.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { shadowify } from './palette.js';

// Each species keeps its courtyard size when it visits the counter or the spring.
const sizes = { capybara: 0.96, bear: 0.96, rabbit: 0.92, fox: 0.90, deer: 0.98 };
const coats = {
  capybara: { fur: '#cf9059', inner: '#703f2a', robe: '#328a9c', sash: '#ffb644', eye: 0.211, citrus: true },
  bear:   { fur: '#d99150', inner: '#914e35', robe: '#4eaa96', sash: '#f8b94e', eye: 0.158 },
  rabbit: { fur: '#fff3e6', inner: '#ffadb2', robe: '#ef8292', sash: '#f6ca5d', eye: 0.152 },
  fox:    { fur: '#ef7632', inner: '#fff0c9', robe: '#5879a9', sash: '#ffb047', eye: 0.166 },
  deer:   { fur: '#bd7243', inner: '#ffccaa', robe: '#79a452', sash: '#e78349', eye: 0.155 },
};
const cream = '#fff2d8';
const ink = '#381f23';
const pi = Math.PI;
const sides = [-1, 1];
const materials = new Map();
const geometries = new Map();

function finish(color, gloss = false) {
  const key = color + (gloss ? '-gloss' : '');
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({
      color, roughness: gloss ? 0.38 : 0.87, metalness: 0,
      emissive: color, emissiveIntensity: gloss ? 0.02 : 0.085,
    }));
  }
  return materials.get(key);
}

function node(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function piece(parent, geometry, material, x, y, z) {
  const m = new THREE.Mesh(geometry, typeof material === 'string' ? finish(material) : material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Sculpt a closed surface with a smooth taper, keeping the UV seam at the back.
function form(name, deform, segments = 28) {
  if (geometries.has(name)) return geometries.get(name);
  const g = new THREE.SphereGeometry(1, segments, segments / 2);
  g.rotateY(-pi / 2);
  if (deform) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; ++i) {
      pos.setXYZ(i, ...deform(pos.getX(i), pos.getY(i), pos.getZ(i)));
    }
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i += segments + 1) {
      const pole = i === 0 || i + segments === n.count - 1;
      const normal = pole ? new THREE.Vector3(0, i ? -1 : 1, 0)
        : new THREE.Vector3().fromBufferAttribute(n, i)
          .add(new THREE.Vector3().fromBufferAttribute(n, i + segments)).normalize();
      for (let j = 0; j <= segments; j += pole ? 1 : segments) n.setXYZ(i + j, ...normal);
    }
  }
  geometries.set(name, g);
  return g;
}

function oval(parent, color, xyz, radii, tilt = 0, geometry = form('round')) {
  const mesh = piece(parent, geometry, color, ...xyz);
  mesh.scale.set(...radii);
  mesh.rotation.z = tilt;
  return mesh;
}

// Local texture coordinates are longitude and latitude measured from the face.
function painted(key, background, draw, width = 1024) {
  if (materials.has(key)) return materials.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = width / 2;
  const c = canvas.getContext('2d');
  c.fillStyle = background;
  c.fillRect(0, 0, width, width / 2);
  c.translate(width / 2, width / 4);
  c.scale(width / (2 * pi), width / (2 * pi));
  c.lineCap = c.lineJoin = 'round';
  draw(c);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 2;
  const m = new THREE.MeshStandardMaterial({
    map, roughness: 0.91, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.09,
  });
  materials.set(key, m);
  return m;
}

function spot(c, fill, x, y, w, h, angle = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, 2 * pi);
  c.fill();
}

function facePaint(species, fur) {
  return painted('face:' + fur, fur, c => {
    if (species === 'fox') {
      c.fillStyle = cream;
      c.beginPath();
      c.moveTo(-1.62, 0.85);
      c.bezierCurveTo(-1.55, -0.18, -0.87, -0.05, 0, 0.18);
      c.bezierCurveTo(0.87, -0.05, 1.55, -0.18, 1.62, 0.85);
      c.bezierCurveTo(1.5, 1.55, -1.5, 1.55, -1.62, 0.85);
      c.fill();
      for (const s of sides) spot(c, cream, s * 0.39, -0.28, 0.092, 0.047, s * 0.13);
    } else if (species === 'deer') {
      spot(c, cream, 0, 0.48, 0.375, 0.344);
      for (const s of sides) {
        spot(c, cream, s * 0.25, -0.52, 0.067, 0.083, -s * 0.35);
        spot(c, cream, s * 0.52, -0.39, 0.06, 0.07);
        spot(c, cream, s * 0.72, -0.26, 0.045, 0.052);
      }
    } else if (species === 'capybara') {
      for (const s of sides) {
        spot(c, '#975733', s * 0.51, -0.26, 0.073, 0.025, s * 0.18);
        spot(c, '#f7be7e', s * 0.32, -0.69, 0.038, 0.074, s * 0.3);
      }
    } else if (species === 'bear') {
      spot(c, cream, 0, 0.398, 0.31, 0.272);
      for (const s of sides) spot(c, '#87482f', s * 0.404, -0.24, 0.064, 0.027, s * 0.12);
    }
    for (const s of sides) {
      c.save();
      c.translate(s * (species === 'capybara' ? 0.74 : 0.625), 0.286);
      c.scale(0.222, 0.129);
      const blush = c.createRadialGradient(0,0,0,0,0,1);
      blush.addColorStop(0, '#fc8283ed');
      blush.addColorStop(0.57, '#ff8888b5');
      blush.addColorStop(1, '#ff998200');
      spot(c, blush, 0, 0, 1, 1);
      c.restore();
    }
    if (species === 'capybara') return; // The smile sits on the broad snout.
    // A small embroidered smile that conforms to the muzzle, even in profile.
    c.strokeStyle = ink;
    c.lineWidth = 0.024;
    const y = species === 'rabbit' ? 0.246 : 0.324;
    c.beginPath();
    c.moveTo(0, y - 0.078);
    c.lineTo(0, y);
    for (const s of sides) {
      c.moveTo(0, y);
      c.bezierCurveTo(0.022 * s, y + 0.07, 0.101 * s, y + 0.07, 0.119 * s, y + 0.012);
    }
    c.stroke();
  });
}

function robePaint(style) {
  return painted('robe:' + style.robe, style.robe, c => {
    // Offset rows of citrus or plum blossoms under a crossed collar and sash.
    for (let i = -8; i < 8; i++) {
      for (let j = -2; j <= 2; j++) {
        const x = (i + (j % 2) * 0.5) * pi / 8, y = j * 0.38;
        if (style.citrus) {
          spot(c, '#ffb437', x, y, 0.093, 0.074);
          spot(c, '#ffecaa', x - 0.031, y - 0.021, 0.023, 0.016);
          spot(c, '#abda76', x + 0.048, y - 0.092, 0.057, 0.023, -0.39);
          continue;
        }
        for (let k = 0; k < 5; k++) {
          const a = k * pi * 0.4;
          spot(c, '#fffbea99', x + Math.cos(a) * 0.054, y + Math.sin(a) * 0.054, 0.037, 0.037);
        }
        spot(c, '#ffdd7d', x, y, 0.027, 0.027);
      }
    }
    c.beginPath();
    c.moveTo(-1.4, -1.57); c.lineTo(0, -0.15); c.lineTo(1.4, -1.57);
    c.fillStyle = style.fur; c.fill();
    for (const s of sides) {
      c.beginPath();
      c.moveTo(1.3 * s, -1.48); c.lineTo(-0.31 * s, 0.2);
      c.strokeStyle = '#65302b55'; c.lineWidth = 0.222; c.stroke();
      c.strokeStyle = cream; c.lineWidth = 0.145; c.stroke();
    }
    c.fillStyle = style.sash; c.fillRect(-pi, 0.07, 2 * pi, 0.32);
    c.fillStyle = '#fff0b5'; c.fillRect(-pi, 0.205, 2 * pi, 0.048);
  }, 512);
}

// Fuller cheeks, a flattened chin and a gentle continuous muzzle.
function shapeHead(x, y, z) {
  const width = 1 - 0.095 * y + 0.043 * Math.exp(-((y + 0.2) ** 2) / 0.24);
  const muzzle = Math.exp(-((y + 0.27) ** 2) / 0.105 - x*x / 0.086);
  return [0.435 * width * x, 0.33 * y * (1.06 - 0.06 * y * y),
    0.369 * z * (1 - 0.06 * y + (z > 0 ? 0.079 * muzzle : 0))];
}

// Rounded crown, heavy cheeks and a long, blunt profile.
function capyHead(x, y, z) {
  const cheek = 1 + 0.15 * y*y - 0.145 * y;
  return [0.451 * x * cheek, 0.333 * y * (1.19 - 0.19 * y*y),
    z * (0.386 + 0.038 * y*y) - 0.053 * y];
}

function capySnout(head) {
  const snout = form('capy-snout', (x,y,z) =>
    [x * (1 + 0.34*y*y - 0.07*y), y * (1.25 - 0.25*y*y), z], 48);
  const color = painted('capy-muzzle', '#92573c', c => {
    for (const s of sides) {
      spot(c, '#432622', s * 0.30, -0.26, 0.084, 0.168, -s * 0.41);
      spot(c, '#c78557', s * 0.91, 0.06, 0.046, 0.056);
      spot(c, '#c78557', s * 0.78, 0.22, 0.037, 0.044);
    }
    c.strokeStyle = '#402122';
    c.lineWidth = 0.069;
    c.beginPath();
    c.moveTo(0, -0.045);
    c.lineTo(0, 0.21);
    for (const s of sides) {
      c.moveTo(0, 0.21);
      c.quadraticCurveTo(s * 0.15, 0.47, s * 0.35, 0.24);
    }
    c.stroke();
  });
  oval(head, color, [0,-0.077,0.361], [0.166,0.143,0.112], 0, snout);
}

function mandarin(head) {
  const fruit = node(head, -0.016, 0.413, 0.013);
  fruit.rotation.z = 0.1;
  oval(fruit, '#ff8c18', [0,0,0], [0.119,0.099,0.114]);
  oval(fruit, '#795230', [0,0.101,0], [0.013,0.025,0.013], -0.35);
  oval(fruit, '#699a40', [0.066,0.131,0.006], [0.079,0.028,0.044], 0.30);
  oval(fruit, '#ffdc79', [-0.055,0.042,0.088], [0.017,0.011,0.008], 0.51);
  return fruit;
}

function buildFace(head, species, style) {
  const capy = species === 'capybara';
  const shape = capy ? form('capy-head', capyHead, 64) : form('cheeks', shapeHead, 64);
  piece(head, shape, facePaint(species, style.fur), 0, 0, 0);
  const eyes = [];
  for (const s of sides) {
    const eye = node(head, s * style.eye, capy ? 0.003 : -0.028, capy ? 0.342 : 0.35);
    const closed = node(head, eye.position.x, eye.position.y, eye.position.z + 0.01);
    closed.visible = false;
    closed.rotation.y = s * (capy ? 0.43 : 0.32);
    roundedBranch(closed, [[-0.038,-0.008,-0.003],[0,0.012,0],[0.038,-0.008,-0.003]], 0.009, ink);
    eye.userData.closed = closed;
    eye.rotation.y = s * (capy ? 0.43 : 0.296);
    eyes.push(eye);
    const iris = capy ? node(eye) : eye;
    if (capy) iris.scale.set(0.88, 0.74, 1);
    oval(iris, finish('#2c1920', true), [0, 0, 0], [0.042, 0.055, 0.018]);
    oval(iris, finish('#673c30'), [0, -0.024, 0.012], [0.026, 0.019, 0.005]);
    oval(iris, finish('#fffaf1'), [-0.012, 0.019, 0.017], [0.013, 0.014, 0.005]);
    oval(iris, finish('#fff8e8'), [0.014, -0.021, 0.018], [0.005, 0.005, 0.003]);
    eye.traverse(m => { if (m.isMesh) m.userData.detail = true; });
  }
  if (capy) {
    capySnout(head);
    return eyes;
  }
  const bunny = species === 'rabbit';
  const nose = form('nose', (x,y,z) => [x * (1 + y * 0.25), y, z]);
  oval(head, finish(bunny ? '#b76262' : ink, true), [0, bunny ? -0.055 : -0.079, 0.39],
    bunny ? [0.026,0.018,0.015] : [0.044,0.028,0.023], 0, nose);
  return eyes;
}

function roundedBranch(parent, coords, radius, material) {
  const points = coords.map(p => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(points);
  piece(parent, new THREE.TubeGeometry(curve, 10, radius, 12, false), material, 0, 0, 0);
  for (const p of [coords[0], coords.at(-1)]) oval(parent, material, p, [radius,radius,radius]);
}

function buildEars(head, species, style) {
  const ears = [], baseZ = {};
  for (const s of sides) {
    const ear = node(head);
    ears.push(ear);
    if (species === 'capybara') {
      ear.position.set(s * 0.276, 0.264, -0.034);
      ear.rotation.z = -s * 0.37;
      oval(ear, '#995a37', [0,0.025,0], [0.076,0.094,0.058]);
      oval(ear, style.inner, [0,0.035,0.033], [0.049,0.059,0.031]);
    } else if (species === 'bear') {
      ear.position.set(s * 0.307, 0.223, -0.049);
      oval(ear, style.fur, [0,0,0], [0.134,0.132,0.086]);
      oval(ear, style.inner, [0,0,0.043], [0.089,0.088,0.052]);
    } else if (species === 'rabbit') {
      ear.position.set(s * 0.169, 0.205, -0.046);
      ear.rotation.z = s < 0 ? 0.31 : -0.14;
      const earShape = form('bunny', (x,y,z) => [x * (1 + y * 0.15), y, z]);
      oval(ear, style.fur, [0,0.167,0], [0.104,0.234,0.089], 0, earShape);
      oval(ear, style.inner, [0,0.17,0.049], [0.058,0.182,0.048], 0, earShape);
    } else if (species === 'fox') {
      ear.position.set(s * 0.29, 0.17, -0.055);
      ear.rotation.z = -s * 0.305;
      const earShape = form('fox', (x,y,z) => [x * (1 - y * 0.393), y, z * (1 - y * 0.24)]);
      oval(ear, style.fur, [0,0.087,0], [0.143,0.189,0.101], 0, earShape);
      oval(ear, style.inner, [0,0.086,0.072], [0.084,0.116,0.052], 0, earShape);
    } else {
      ear.position.set(s * 0.326, 0.158, -0.047);
      ear.rotation.z = -s * 1.10;
      oval(ear, style.fur, [0,0.09,0], [0.092,0.159,0.081]);
      oval(ear, style.inner, [0,0.102,0.054], [0.051,0.102,0.046]);
      const antler = node(head, s * 0.187, 0.247, -0.055);
      roundedBranch(antler, [[0,0,0],[s*0.038,0.119,0],[s*0.024,0.204,0]], 0.035, '#77452d');
      roundedBranch(antler, [[s*0.034,0.111,0],[s*0.082,0.13,0],[s*0.105,0.164,0]], 0.029, '#77452d');
    }
    baseZ[s < 0 ? 'left' : 'right'] = ear.rotation.z;
  }
  return { left: ears[0], right: ears[1], baseZ };
}

function towel(head, style) {
  const g = node(head, 0.012, 0.329, 0.052);
  g.rotation.set(0.15, -0.14, -0.044);
  for (const y of [0,0.042]) {
    piece(g, new RoundedBoxGeometry(0.272, 0.052, 0.206, 3, 0.025), '#fff8e3', 0, y, 0);
    for (const s of sides) {
      piece(g, new RoundedBoxGeometry(0.017, 0.053, 0.208, 2, 0.008), style.robe, s * 0.094, y, 0);
    }
  }
  return g;
}

function flower(head, x, y, z, color) {
  const pin = node(head, x, y, z);
  pin.rotation.set(-0.43, -0.48, -0.17);
  for (let i = 0; i < 5; i++) {
    const a = 2 * pi * i / 5;
    oval(pin, color, [-Math.sin(a)*0.057, Math.cos(a)*0.057, 0], [0.033,0.048,0.018], a);
  }
  oval(pin, '#ffba45', [0,0,0.014], [0.036,0.036,0.023]);
}

function buildTail(body, species, fur) {
  const tail = node(body, 0, -0.046, -0.194);
  if (species === 'capybara') return tail;
  if (species === 'fox') {
    const plume = form('plume', (x,y,z) => [x * (1 - y*y*0.23), y, z + y*y * 0.4]);
    const paint = painted('fox-tail', fur, c => {
      c.fillStyle = cream;
      c.fillRect(-pi, -pi/2, 2*pi, 1.02);
    }, 256);
    const brush = oval(tail, paint, [0,0.079,-0.158], [0.144,0.263,0.143], 0, plume);
    brush.rotation.x = -1.02;
  } else {
    const r = species === 'rabbit' ? 0.095 : 0.071;
    oval(tail, species === 'bear' ? fur : cream, [0,0,-0.024], [r,r,r]);
  }
  return tail;
}

export function createAnimal(species, opts = {}) {
  const style = coats[species];
  const group = new THREE.Group();
  const rig = node(group);
  const body = node(rig, 0, 0.365, 0);
  const head = node(body, 0, 0.504, 0.018);
  const eyes = buildFace(head, species, style);
  const ears = buildEars(head, species, style);
  if (species === 'rabbit') flower(head, -0.252, 0.22, 0.222, '#ff8093');
  const foldedTowel = towel(head, style);
  foldedTowel.visible = !!opts.towel;
  const fruit = species === 'capybara' ? mandarin(head) : null;
  if (fruit) fruit.visible = !foldedTowel.visible;
  const tail = buildTail(body, species, style.fur);

  const pear = form('robe', (x,y,z) => [x * (1 - 0.17*y), y, z * (1 - 0.17*y)], 40);
  oval(body, robePaint(style), [0,0,0], [0.237,0.258,0.211], 0, pear);
  const paws = [], legs = [];
  const foot = species === 'capybara' ? '#875033' :
    species === 'fox' || species === 'deer' ? '#623b32' : style.fur;
  for (const s of sides) {
    const arm = node(body, s * 0.208, 0.093, 0.022);
    oval(arm, style.robe, [0,-0.043,0], [0.084,0.094,0.093]);
    oval(arm, foot, [0,-0.133,0.024], [0.069,0.075,0.078]);
    paws.push(arm);
    const leg = node(rig, s * 0.122, 0.179, 0);
    oval(leg, foot, [0,-0.069,0.025], [0.093,0.111,0.113]);
    leg.visible = !opts.bathing;
    legs.push(leg);
  }

  group.scale.setScalar(sizes[species]);
  group.userData = {
    species, bathSink: opts.bathing ? 0.12 : 0, baseEarZ: ears.baseZ,
    parts: { head, body, leftArm: paws[0], rightArm: paws[1],
      leftEar: ears.left, rightEar: ears.right, tail, rig, leftLeg: legs[0],
      rightLeg: legs[1], eyes, towel: foldedTowel, fruit },
  };
  shadowify(group);
  group.traverse(o => {
    if (o.userData.detail) o.castShadow = o.receiveShadow = false;
  });
  return group;
}

export function setBathTowel(group, visible) {
  const { towel, fruit } = group.userData.parts;
  towel.visible = visible;
  if (fruit) fruit.visible = !visible;
}
