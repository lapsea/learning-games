import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { contact } from './details.js';
// 备餐亭 8 类可点击低模物品、货架摆放与托盘飞行动画
import * as THREE from 'three';
import { ANCHORS, ITEM_DEFS } from './config.js';
import { PALETTE, matte, shadowify } from './palette.js';

// ---------------------------------------------------------------------------
// 低模几何工具（全部圆润倒角、flatShading、哑光陶土）
// ---------------------------------------------------------------------------
function cyl(rt, rb, h, seg, color, opts) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), matte(color, opts));
}

function ball(r, wseg, hseg, color, opts) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, wseg, hseg), matte(color, opts));
}

function box(w, h, d, color, opts) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matte(color, opts));
}

function ring(r, tube, color, opts) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 4, 12), matte(color, opts));
  m.rotation.x = Math.PI / 2;
  return m;
}

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// 圆角扁平块：宽 w（x）、厚 h（y）、深 d（z），底面贴 y=0
function slab(w, h, d, color, radius = 0.05) {
  const bevel = Math.min(0.014, h * 0.22);
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, d, radius), {
    depth: Math.max(0.004, h - 2 * bevel),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 2,
    steps: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return new THREE.Mesh(geo, matte(color));
}

function roundedPolygonShape(pts, r) {
  const s = new THREE.Shape();
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    const d1 = new THREE.Vector2(prev.x - cur.x, prev.y - cur.y).normalize();
    const d2 = new THREE.Vector2(next.x - cur.x, next.y - cur.y).normalize();
    const p1 = new THREE.Vector2(cur.x + d1.x * r, cur.y + d1.y * r);
    const p2 = new THREE.Vector2(cur.x + d2.x * r, cur.y + d2.y * r);
    if (i === 0) s.moveTo(p1.x, p1.y);
    else s.lineTo(p1.x, p1.y);
    s.quadraticCurveTo(cur.x, cur.y, p2.x, p2.y);
  }
  s.closePath();
  return s;
}

function dashedStitch(parent, width, y, z, color = PALETTE.woodLight) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = -width / 2 + 0.045 + (i * (width - 0.09)) / (n - 1);
    const m = box(0.024, 0.004, 0.006, color);
    m.position.set(x, y, z);
    parent.add(m);
  }
}

// ---------------------------------------------------------------------------
// 8 类物品建模（局部原点在物品底面中心）
// ---------------------------------------------------------------------------
const BUILDERS = {
  // 1. 抹茶陶杯：奶油杯身 + 绿色茶汤 + 绿色杯碟 + 淡绿茶叶纹 + 细白蒸汽
  greenTea() {
    const g = new THREE.Group();
    const steam = [];

    const saucer = cyl(0.225, 0.195, 0.032, 10, PALETTE.sage);
    saucer.position.y = 0.016;
    g.add(saucer);
    const saucerRim = ring(0.17, 0.008, PALETTE.teaGreen);
    saucerRim.position.y = 0.033;
    g.add(saucerRim);

    const cup = cyl(0.15, 0.12, 0.18, 10, PALETTE.cream);
    cup.position.y = 0.12;
    g.add(cup);
    const cupRim = ring(0.148, 0.009, PALETTE.creamLight);
    cupRim.position.y = 0.21;
    g.add(cupRim);
    const tea = cyl(0.13, 0.13, 0.008, 10, PALETTE.teaGreen);
    tea.position.y = 0.211;
    g.add(tea);

    // 淡绿双叶纹（朝向镜头 +z / +x）
    for (let i = 0; i < 2; i++) {
      const leaf = ball(0.032, 6, 4, PALETTE.sage);
      leaf.scale.set(1.0, 1.45, 0.32);
      leaf.rotation.z = i === 0 ? -0.55 : 0.55;
      leaf.position.set(i === 0 ? -0.026 : 0.026, 0.115, 0.132);
      g.add(leaf);
    }
    const stem = box(0.006, 0.045, 0.006, PALETTE.sage);
    stem.position.set(0, 0.09, 0.136);
    g.add(stem);

    // 细白蒸汽（半透明哑光，轻微飘动）
    const steamMat = matte(PALETTE.creamLight, {
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      flatShading: false,
    });
    const wispData = [
      { x: -0.04, y: 0.27, z: 0.02, r: 0.028, o: 0.42 },
      { x: 0.03, y: 0.33, z: -0.01, r: 0.036, o: 0.34 },
      { x: -0.01, y: 0.39, z: 0.01, r: 0.042, o: 0.24 },
    ];
    wispData.forEach((w, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(w.r, 6, 5), steamMat.clone());
      m.material.opacity = w.o;
      m.position.set(w.x, w.y, w.z);
      m.userData.noGlow = true;
      m.userData.steamBase = { x: w.x, y: w.y, z: w.z, phase: i * 1.9, o: w.o };
      g.add(m);
      steam.push(m);
    });
    g.userData.steam = steam;
    return g;
  },

  // 2. 红茶陶土马克杯：深赭红杯身 + 明显把手 + 琥珀红茶汤 + 挂出的小茶包标签（无杯碟，与抹茶一眼可分）
  blackTea() {
    const g = new THREE.Group();
    const foot = cyl(0.132, 0.14, 0.022, 10, 0x7d3f27);
    foot.position.y = 0.011;
    g.add(foot);

    const mug = cyl(0.16, 0.138, 0.25, 10, PALETTE.teaBlack);
    mug.position.y = 0.145;
    g.add(mug);
    // 杯身腰线加深陶土色，强化厚重马克杯质感
    const band = cyl(0.163, 0.154, 0.042, 10, 0x8f4529);
    band.position.y = 0.095;
    g.add(band);
    const rim = ring(0.158, 0.011, 0xc47a52);
    rim.position.y = 0.27;
    g.add(rim);
    const tea = cyl(0.14, 0.14, 0.008, 10, 0xd9943a);
    tea.position.y = 0.272;
    g.add(tea);

    // 右侧 C 形陶土把手（3/4 俯视下清晰的剪影差异）
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.078, 0.022, 5, 10, Math.PI * 1.18),
      matte(0x8f4529)
    );
    handle.position.set(0.165, 0.152, 0);
    handle.rotation.z = -Math.PI * 0.59;
    g.add(handle);

    // 挂在杯沿的小茶包细绳与奶油色标签
    const a = new THREE.Vector3(0.055, 0.275, 0.14);
    const b = new THREE.Vector3(0.095, 0.175, 0.175);
    const dir = new THREE.Vector3().subVectors(b, a);
    const str = cyl(0.005, 0.005, dir.length(), 5, PALETTE.creamLight);
    str.position.copy(a).addScaledVector(dir, 0.5);
    str.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    g.add(str);
    const tag = box(0.052, 0.062, 0.008, PALETTE.creamLight);
    tag.position.set(0.102, 0.145, 0.18);
    tag.rotation.z = -0.2;
    g.add(tag);
    const tagMark = box(0.022, 0.016, 0.01, 0xa45632);
    tagMark.position.set(0.103, 0.148, 0.184);
    tagMark.rotation.z = -0.2;
    g.add(tagMark);
    return g;
  },

  // 3. 三角饭团：圆角三角棱柱 + 白色米粒质感 + 深绿海苔片
  riceBall() {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector2(0, 0.37),
      new THREE.Vector2(0.225, 0.0),
      new THREE.Vector2(-0.225, 0.0),
    ];
    const bevel = 0.028;
    const depth = 0.20;
    const geo = new THREE.ExtrudeGeometry(roundedPolygonShape(pts, 0.075), {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 2,
      steps: 1,
    });
    geo.translate(0, bevel, -depth / 2);
    const rice = new THREE.Mesh(geo, matte(PALETTE.rice));
    g.add(rice);

    const nori = box(0.17, 0.135, 0.311, PALETTE.nori);
    nori.position.set(0, 0.068, 0);
    g.add(nori);

    // 低面数米粒点缀
    const grains = [
      [-0.08, 0.20], [0.02, 0.26], [0.09, 0.18], [-0.12, 0.12],
      [0.13, 0.11], [-0.04, 0.16], [0.06, 0.23], [-0.15, 0.06],
      [0.15, 0.05], [0.0, 0.31],
    ];
    grains.forEach(([x, y], i) => {
      const grain = ball(0.017, 5, 4, PALETTE.creamLight);
      grain.scale.set(1.5, 0.85, 0.45);
      grain.rotation.z = (i % 3 - 1) * 0.5;
      grain.position.set(x, y, 0.132);
      g.add(grain);
    });
    return g;
  },

  // 4. 味噌汤碗：青花纹浅陶碗 + 棕褐色汤面 + 豆腐小方块与葱花
  misoSoup() {
    const g = new THREE.Group();
    const foot = cyl(0.105, 0.115, 0.025, 10, PALETTE.creamLight);
    foot.position.y = 0.0125;
    g.add(foot);
    const body = cyl(0.21, 0.12, 0.145, 12, PALETTE.creamLight);
    body.position.y = 0.0975;
    g.add(body);
    const blueBand = cyl(0.212, 0.195, 0.03, 12, 0x557fa0);
    blueBand.position.y = 0.137;
    g.add(blueBand);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dash = box(0.045, 0.012, 0.008, 0x40698b);
      dash.position.set(Math.sin(a) * 0.208, 0.132 + (i % 2) * 0.012, Math.cos(a) * 0.208);
      dash.rotation.y = a;
      g.add(dash);
    }
    const rim = ring(0.208, 0.008, PALETTE.cream);
    rim.position.y = 0.17;
    g.add(rim);
    const soup = cyl(0.188, 0.188, 0.008, 12, PALETTE.soup);
    soup.position.y = 0.168;
    g.add(soup);

    const tofuPos = [[-0.055, 0.02], [0.03, -0.045], [0.075, 0.035]];
    tofuPos.forEach(([x, z]) => {
      const t = box(0.04, 0.026, 0.04, PALETTE.creamLight);
      t.position.set(x, 0.184, z);
      t.rotation.y = 0.3;
      g.add(t);
    });
    const scallionPos = [[-0.08, -0.04], [-0.02, 0.075], [0.06, 0.01], [0.11, -0.055], [-0.11, 0.055]];
    scallionPos.forEach(([x, z]) => {
      const s = cyl(0.015, 0.015, 0.007, 6, PALETTE.sage);
      s.position.set(x, 0.176, z);
      g.add(s);
    });
    return g;
  },

  // 5. 大毛巾叠：3 层厚奶油白圆角叠放 + 每层缝线虚线 + 木托盘（明显厚大）
  bigTowel() {
    const g = new THREE.Group();
    const board = slab(0.60, 0.032, 0.47, PALETTE.woodDark, 0.05);
    g.add(board);
    for (let i = 0; i < 3; i++) {
      const y = 0.032 + i * 0.105;
      const zOff = i === 2 ? -0.008 : 0.008;
      const layer = slab(0.55, 0.105, 0.42, PALETTE.towel, 0.06);
      layer.position.set(i === 1 ? 0.012 : -0.006, y, zOff);
      layer.rotation.y = (i - 1) * 0.025;
      g.add(layer);
      dashedStitch(g, 0.46, y + 0.08, 0.214 + zOff);
    }
    return g;
  },

  // 6. 小毛巾：单块薄折叠浅杏色方巾（尺寸约为大毛巾的 60%，高度约 1/7）
  smallTowel() {
    const g = new THREE.Group();
    const layer = slab(0.32, 0.046, 0.24, PALETTE.towelSmall, 0.04);
    g.add(layer);
    const fold = slab(0.30, 0.012, 0.045, 0xe4d3b6, 0.02);
    fold.position.set(0, 0.046, -0.075);
    g.add(fold);
    dashedStitch(g, 0.24, 0.036, 0.122, PALETTE.wood);
    return g;
  },

  // 7. 木浴桶：桶板条 + 两道铁箍 + 斜插的小木勺 + 桶内浅水面
  bathBucket() {
    const g = new THREE.Group();
    const base = cyl(0.175, 0.175, 0.022, 10, PALETTE.woodDark);
    base.position.y = 0.011;
    g.add(base);

    const staves = 10;
    for (let i = 0; i < staves; i++) {
      const a = (i / staves) * Math.PI * 2;
      const stave = box(0.108, 0.29, 0.034, i % 2 ? PALETTE.bucket : PALETTE.woodLight);
      stave.position.set(Math.sin(a) * 0.178, 0.165, Math.cos(a) * 0.178);
      stave.rotation.y = a;
      g.add(stave);
    }
    [0.075, 0.245].forEach((y) => {
      const hoop = ring(0.198, 0.011, PALETTE.stoneDark);
      hoop.position.y = y;
      g.add(hoop);
    });
    const water = cyl(0.155, 0.155, 0.008, 10, PALETTE.water);
    water.position.y = 0.235;
    g.add(water);

    // 斜插木勺（勺斗浸在桶内，长柄朝右上方伸出）
    const ladle = new THREE.Group();
    const handle = cyl(0.013, 0.014, 0.36, 6, PALETTE.bamboo);
    handle.position.y = 0.18;
    ladle.add(handle);
    const scoop = cyl(0.055, 0.04, 0.045, 8, PALETTE.woodLight);
    scoop.position.y = 0.022;
    ladle.add(scoop);
    ladle.position.set(-0.03, 0.12, 0.01);
    ladle.rotation.z = -0.46;
    ladle.rotation.x = 0.16;
    g.add(ladle);
    return g;
  },

  // 8. 黄色柚子：低面数略扁球体 + 绿叶 + 浅编织垫
  yuzu() {
    const g = new THREE.Group();
    const mat = cyl(0.22, 0.22, 0.022, 12, PALETTE.bamboo);
    mat.position.y = 0.011;
    g.add(mat);
    [0.165, 0.105].forEach((r) => {
      const weave = ring(r, 0.006, PALETTE.woodLight);
      weave.position.y = 0.023;
      g.add(weave);
    });

    const fruit = ball(0.17, 10, 7, PALETTE.yuzu);
    fruit.scale.set(1, 0.86, 1);
    fruit.position.y = 0.168;
    g.add(fruit);
    const stem = cyl(0.012, 0.016, 0.038, 6, PALETTE.woodDark);
    stem.position.y = 0.312;
    g.add(stem);
    const leaf1 = ball(0.07, 6, 4, PALETTE.moss);
    leaf1.scale.set(1.1, 0.16, 0.55);
    leaf1.position.set(0.065, 0.322, 0.02);
    leaf1.rotation.set(0.1, 0.35, -0.32);
    g.add(leaf1);
    const leaf2 = ball(0.048, 6, 4, PALETTE.sage);
    leaf2.scale.set(1.1, 0.16, 0.55);
    leaf2.position.set(-0.045, 0.315, -0.015);
    leaf2.rotation.set(-0.1, -0.4, 0.35);
    g.add(leaf2);
    return g;
  },
};

// ---------------------------------------------------------------------------
// 前伸吧台与托盘布局
// ---------------------------------------------------------------------------
const K = ANCHORS.kiosk;
const ITEM_SCALE = 1.44;
const SHELF_COLS = [-1.395, -0.465, 0.465, 1.395].map(dx => K.x + dx);
const SHELF_ROWS = [K.z + 0.64, K.z + 1.83];
const SHELF_ORDER = [
  ['bigTowel', 'smallTowel', 'bathBucket', 'yuzu'],
  ['greenTea', 'blackTea', 'riceBall', 'misoSoup'],
];
const HITBOX_SIZE = { w: 0.82, h: 0.54, d: 0.77 };
const TRAY_POS = ANCHORS.traySpot;
const TRAY_WIDTH_SCALE = 1.62, TRAY_DEPTH_SCALE = 1.53;
const TRAY_SCALE = 0.74;

function traySlotWorld(index) {
  return new THREE.Vector3(TRAY_POS.x + (index - 1.5) * 0.715,
    TRAY_POS.y + 0.049 * TRAY_WIDTH_SCALE, TRAY_POS.z);
}

function buildFrontBar() {
  const g = new THREE.Group();
  const { x, z, counterY: y, width: w, depth: d } = K;
  g.position.set(x, y, z);
  const wood = [0xd89155, 0xe6a669, 0xe4a266, 0xeaae73, 0xe7a468, 0xde985d];
  function board(w, h, d, color, x, y, z) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.027), matte(color));
    m.position.set(x, y, z);
    g.add(m);
  }
  board(w - 0.25, y - 0.14, d - 0.22, 0x874422, 0, -y / 2 - 0.07, d / 2);
  for (let i = 0; i < 10; i++) {
    board(0.38, 0.85, 0.1, i % 2 ? 0xb36a37 : 0xc07a41, (i - 4.5) * 0.38, -0.57, d - 0.09);
  }
  board(w - 0.1, 0.14, d - 0.08, 0x984f2e, 0, -0.18, d / 2);
  // Six beveled cedar planks, each with a slightly different grain.
  for (let i = 0; i < 6; i++) {
    const zc = (i + 0.5) * d / 6;
    board(w, 0.145, d / 6 - 0.003, wood[i], 0, -0.073, zc);
    for (let j = 0; j < 6; j++) {
      const grain = ball(1, 6, 4, j % 2 ? wood[i] + 0x070806 : wood[i] - 0x070605);
      grain.scale.set(0.25 + (i * 17 + j * 11) % 8 * 0.08, 0.002, 0.009 + j * 0.001);
      grain.position.set(1.15 * Math.sin(i * 33 + j * 41), -0.0004, zc - 0.25 + 0.1 * j);
      g.add(grain);
    }
  }
  for (const side of [-1, 1]) {
    board(0.13, 0.10, d, 0xb86834, side * (w / 2 - 0.05), 0.018, d / 2);
    for (const dz of [0.18, d - 0.18]) {
      board(0.17, 0.86, 0.17, PALETTE.woodDark, side * (w / 2 - 0.15), -0.58, dz);
    }
  }
  shadowify(g);
  contact(g, 0, -y + 0.022, d / 2, 6, 6, 0.6);
  contact(g, 0, 0.003, TRAY_POS.z - z, 4.1, 1.88, 0.54);
  return g;
}

function buildTray() {
  const g = new THREE.Group();
  g.position.copy(TRAY_POS);

  const floor = box(1.85, 0.08, 0.62, 0xa4582f);
  g.add(floor);
  const inlay = slab(1.73, 0.012, 0.50, 0xc47a43, 0.04);
  inlay.position.y = 0.036;
  g.add(inlay);
  // A thin golden border around the recessed serving surface.
  for (const side of [-1,1]) {
    const edge = box(1.64, 0.002, 0.008, 0xefbc76);
    edge.position.set(0, 0.049, side * 0.21);
    const end = box(0.008, 0.002, 0.425, 0xefbc76);
    end.position.set(side * 0.82, 0.049, 0);
    g.add(edge, end);
  }
  // 浅边沿
  const rimF = box(1.85, 0.06, 0.05, PALETTE.wood);
  rimF.position.set(0, 0.065, -0.285);
  g.add(rimF);
  const rimB = rimF.clone();
  rimB.position.z = 0.285;
  g.add(rimB);
  const rimL = box(0.05, 0.06, 0.52, PALETTE.wood);
  rimL.position.set(-0.90, 0.065, 0);
  g.add(rimL);
  const rimR = rimL.clone();
  rimR.position.x = 0.90;
  g.add(rimR);

  // 两侧把手与底脚
  [-1, 1].forEach((side) => {
    const handle = box(0.14, 0.055, 0.22, PALETTE.wood);
    handle.position.set(side * 0.96, 0.055, 0);
    g.add(handle);
    const groove = box(0.06, 0.014, 0.13, PALETTE.woodDark);
    groove.position.set(side * 0.97, 0.084, 0);
    g.add(groove);
    [-0.18, 0.18].forEach((z) => {
      const foot = box(0.12, 0.035, 0.09, PALETTE.woodDark);
      foot.position.set(side * 0.72, -0.055, z);
      g.add(foot);
    });
  });
  // 托盘横向放大约 1.25 倍、进深保持紧凑，槽位坐标同步按世界尺度计算
  g.scale.set(TRAY_WIDTH_SCALE, TRAY_WIDTH_SCALE, TRAY_DEPTH_SCALE);
  return shadowify(g);
}

// 三级提示专用暖橘金：白天在奶油木台面上比浅黄更醒目，同时保持哑光低模气质
const HINT2_COLOR = 0xE8963C;

function makeHalo(radius) {
  const g = new THREE.Group();
  const innerMat = new THREE.MeshBasicMaterial({
    color: HINT2_COLOR,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const inner = new THREE.Mesh(new THREE.RingGeometry(radius * 0.78, radius, 24), innerMat);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.009;
  g.add(inner);

  const outerMat = innerMat.clone();
  const outer = new THREE.Mesh(new THREE.RingGeometry(radius * 1.12, radius * 1.26, 24), outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.008;
  outer.visible = false;
  g.add(outer);
  g.userData.halo = { inner, outer, innerMat, outerMat };
  return g;
}

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// ---------------------------------------------------------------------------
// 主接口
// ---------------------------------------------------------------------------
export function createItemSystem(scene) {
  const shelfItems = new Map();
  const pickables = [];
  const trayItems = new Map();
  const trayOrder = [];
  const flights = new Map();
  const hints = new Map();
  let hoveredId = null;

  const frontBar = buildFrontBar();
  scene.add(frontBar);
  const trayMesh = buildTray();
  scene.add(trayMesh);

  const homeByPos = new Map();
  SHELF_ORDER.forEach((row, r) => {
    row.forEach((id, c) => homeByPos.set(id, new THREE.Vector3(SHELF_COLS[c], ANCHORS.kiosk.counterY, SHELF_ROWS[r])));
  });

  ITEM_DEFS.forEach((def, index) => {
    const id = def.id;
    const mesh = new THREE.Group();
    mesh.name = `item:${id}`;
    mesh.userData.itemId = id;

    const visual = BUILDERS[id]();
    visual.scale.setScalar(id === 'bigTowel' ? 1.27 : id === 'smallTowel' ? 1.7 : ITEM_SCALE);
    visual.rotation.y = [0.26, -0.18, -0.21, -0.17, 0.08, -0.16, 0.18, 0.38][index];
    contact(mesh, 0, 0.006, 0, 1.08, 0.94, 0.53);
    shadowify(visual);
    mesh.add(visual);

    // 鼠标/触摸射线命中区（不可见材质，仍可被 Raycaster 命中）
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(HITBOX_SIZE.w, HITBOX_SIZE.h, HITBOX_SIZE.d),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.name = `hitbox:${id}`;
    hitbox.position.set(0, HITBOX_SIZE.h * 0.38, 0);
    hitbox.castShadow = false;
    hitbox.receiveShadow = false;
    hitbox.userData.itemId = id;
    mesh.add(hitbox);
    pickables.push(hitbox);

    // 发光提示光环（略放大，白天指认更清楚）
    const halo = makeHalo(0.27 * ITEM_SCALE);
    mesh.add(halo);
    halo.visible = false;

    // 每件物品独立材质，避免高亮发光串色到其它物品
    const glowMats = [];
    visual.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material.clone();
      o.material = m;
      if (!o.userData.noGlow) glowMats.push(m);
    });

    const home = homeByPos.get(id);
    mesh.position.copy(home);
    scene.add(mesh);

    shelfItems.set(id, {
      id,
      mesh,
      home,
      hitbox,
      halo,
      glowMats,
      steam: visual.userData.steam || [],
      trayTarget: null,
      phase: index * 0.83,
    });
    hints.set(id, 0);
  });

  function flightToTrayTarget(id) {
    const i = trayOrder.indexOf(id);
    return i >= 0 ? traySlotWorld(i) : null;
  }

  function repackTray(skipId = null) {
    trayOrder.forEach((id, i) => {
      const rec = shelfItems.get(id);
      if (!rec) return;
      rec.trayTarget = traySlotWorld(i);
      if (id === skipId || flights.has(id)) return;
      const from = rec.mesh.position.clone();
      const to = rec.trayTarget.clone();
      if (from.distanceToSquared(to) > 0.0001) {
        flights.set(id, {
          mode: 'slide',
          from,
          to,
          fromScale: rec.mesh.scale.x,
          toScale: TRAY_SCALE,
          t: 0,
          duration: 0.26,
          arc: 0.05,
          bounce: false,
        });
      }
    });
  }

  function addToTray(id) {
    const rec = shelfItems.get(id);
    if (!rec || trayItems.has(id) || trayOrder.length >= 4) return false;
    flights.delete(id);
    trayOrder.push(id);
    trayItems.set(id, rec.mesh);
    rec.trayTarget = traySlotWorld(trayOrder.length - 1);
    flights.set(id, {
      mode: 'toTray',
      from: rec.mesh.position.clone(),
      to: rec.trayTarget.clone(),
      fromScale: rec.mesh.scale.x,
      toScale: TRAY_SCALE,
      t: 0,
      duration: 0.52,
      arc: 0.44,
      bounce: true,
    });
    return true;
  }

  function removeFromTray(id) {
    const rec = shelfItems.get(id);
    if (!rec || !trayItems.has(id)) return false;
    flights.delete(id);
    trayItems.delete(id);
    const idx = trayOrder.indexOf(id);
    if (idx >= 0) trayOrder.splice(idx, 1);
    rec.trayTarget = null;
    flights.set(id, {
      mode: 'toHome',
      from: rec.mesh.position.clone(),
      to: rec.home.clone(),
      fromScale: rec.mesh.scale.x,
      toScale: 1,
      t: 0,
      duration: 0.48,
      arc: 0.40,
      bounce: true,
    });
    repackTray(id);
    return true;
  }

  function clearTray() {
    trayOrder.length = 0;
    trayItems.clear();
    flights.clear();
    shelfItems.forEach((rec) => {
      rec.trayTarget = null;
      rec.mesh.position.copy(rec.home);
      rec.mesh.scale.setScalar(1);
    });
  }

  function setHighlight(id, level) {
    if (id == null) {
      hints.forEach((_, key) => hints.set(key, 0));
      return;
    }
    if (!shelfItems.has(id)) return;
    hints.set(id, Math.max(0, Math.min(2, Number(level) || 0)));
  }

  function setHover(id) {
    hoveredId = shelfItems.has(id) ? id : null;
  }

  function update(dt, elapsed, showHints = true) {
    const step = Math.max(0, Number(dt) || 0);
    const time = Number(elapsed) || 0;
    const smooth = 1 - Math.exp(-12 * step);

    shelfItems.forEach((rec, id) => {
      const level = showHints ? hints.get(id) || 0 : 0;
      const hovered = hoveredId === id;
      const flight = flights.get(id);

      if (flight) {
        flight.t = Math.min(1, flight.t + step / flight.duration);
        const t = flight.t;
        const e = easeInOut(t);
        rec.mesh.position.lerpVectors(flight.from, flight.to, e);
        rec.mesh.position.y += Math.sin(Math.PI * t) * flight.arc;
        if (flight.bounce && t > 0.82) {
          const bt = (t - 0.82) / 0.18;
          rec.mesh.position.y += Math.sin(bt * Math.PI) * 0.055 * (1 - bt * 0.35);
        }
        const s = flight.fromScale + (flight.toScale - flight.fromScale) * e;
        rec.mesh.scale.setScalar(s);
        if (t >= 1) {
          rec.mesh.position.copy(flight.to);
          rec.mesh.scale.setScalar(flight.toScale);
          if (flight.mode === 'toTray') {
            rec.trayTarget = flightToTrayTarget(id);
          }
          flights.delete(id);
        }
      } else {
        const base = rec.trayTarget || rec.home;
        const lift = hovered ? 0.055 : 0;
        const bob = level === 2 ? 0.045 + 0.055 * Math.sin(time * 3.6 + rec.phase) : 0;
        const targetY = base.y + lift + bob;
        rec.mesh.position.x += (base.x - rec.mesh.position.x) * smooth;
        rec.mesh.position.z += (base.z - rec.mesh.position.z) * smooth;
        rec.mesh.position.y += (targetY - rec.mesh.position.y) * smooth;
        const wantScale = rec.trayTarget ? TRAY_SCALE : 1;
        const s = rec.mesh.scale.x + (wantScale - rec.mesh.scale.x) * smooth;
        rec.mesh.scale.setScalar(s);
      }

      // 哑光风格的呼吸发光 + 提示光环（三级用暖橘金与更强脉冲，白天一眼可辨）
      const pulse = Math.sin(time * (level === 2 ? 5.2 : 2.8) + rec.phase);
      const emissive = (level === 1 ? 0.09 + 0.06 * pulse : level === 2 ? 0.34 + 0.18 * pulse : 0) + (hovered ? 0.06 : 0);
      rec.glowMats.forEach((m) => {
        if (emissive > 0.001) {
          m.emissive.setHex(level === 2 ? HINT2_COLOR : PALETTE.glow);
          m.emissiveIntensity = emissive;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 1;
        }
      });

      const haloOpacity = level === 2 ? 0.62 + 0.24 * pulse : level === 1 ? 0.24 + 0.14 * pulse : hovered ? 0.16 : 0;
      const showHalo = haloOpacity > 0.005;
      rec.halo.visible = showHalo;
      if (showHalo) {
        const h = rec.halo.userData.halo;
        h.innerMat.color.setHex(level === 2 ? HINT2_COLOR : PALETTE.glow);
        h.outerMat.color.setHex(HINT2_COLOR);
        h.innerMat.opacity = haloOpacity;
        h.outer.visible = level === 2;
        if (level === 2) {
          h.outerMat.opacity = 0.42 + 0.20 * Math.sin(time * 5.2 + rec.phase + 0.8);
          const k = 1.12 + 0.12 * pulse;
          rec.halo.scale.set(k, 1, k);
        } else {
          rec.halo.scale.set(1, 1, 1);
        }
      }

      // 抹茶热气轻飘
      rec.steam.forEach((m) => {
        const b = m.userData.steamBase;
        m.position.x = b.x + Math.sin(time * 1.8 + b.phase) * 0.014;
        m.position.y = b.y + Math.sin(time * 2.2 + b.phase) * 0.012;
        m.material.opacity = b.o * (0.85 + 0.15 * Math.sin(time * 1.5 + b.phase));
      });
    });
  }

  // Show only the number of places requested, without giving away the words.
  const places = Array.from({ length: 4 }, (_, i) => {
    const place = new THREE.Mesh(new THREE.RingGeometry(0.238, 0.25, 36),
      new THREE.MeshBasicMaterial({ color: 0xffdf95, transparent: true, opacity: 0.78 }));
    place.rotation.x = -Math.PI / 2;
    place.position.copy(traySlotWorld(i));
    place.position.y += 0.003;
    place.visible = false;
    scene.add(place);
    return place;
  });
  return {
    isSettled: () => flights.size === 0,
    isFlying: id => flights.has(id),
    setPlaces(count) {
      places.forEach((place, i) => { place.visible = i < count; });
    },
    shelfItems,
    pickables,
    trayMesh,
    trayItems,
    addToTray,
    removeFromTray,
    clearTray,
    setHighlight,
    setHover,
    update,
  };
}
