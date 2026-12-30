import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { contact } from './details.js';
// 森林温泉旅馆 — 程序化低模场景、光照预设与蒸汽粒子
import * as THREE from 'three';
import { ANCHORS } from './config.js';
import { PALETTE, matte, glowMat, shadowify } from './palette.js';

// 固定种子随机，保证每次构建几何一致
let _seed = 0x5eed1234;
function rand() {
  _seed |= 0;
  _seed = (_seed + 0x6d2b79f5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rnd = (a, b) => a + (b - a) * rand();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}

function box(parent, w, h, d, mat, x = 0, y = 0, z = 0, ry = 0) {
  return add(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, ry, 0);
}

// 柔和径向暖色光晕贴图（用于黄昏地面光斑，无硬边）
let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0.0, 'rgba(255, 208, 132, 0.72)');
  grad.addColorStop(0.35, 'rgba(255, 178, 96, 0.34)');
  grad.addColorStop(0.72, 'rgba(255, 152, 74, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 140, 68, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

// 依据当前锁定镜头，把屏幕归一化坐标 (nx, ny) 与相机前向深度 D 换算为世界坐标
// 用于把天空渐变幕、远山与云朵精确放进竖屏上缘可见区
const camBasis = (() => {
  const look = ANCHORS.cameraLookAt;
  const off = ANCHORS.cameraOffset;
  const pos = look.clone().add(off);
  const f = off.clone().normalize().negate(); // 相机前向
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f).normalize();
  const mat = new THREE.Matrix4().makeBasis(r, u, f.clone().negate());
  const quat = new THREE.Quaternion().setFromRotationMatrix(mat);
  const tanV = Math.tan(THREE.MathUtils.degToRad(ANCHORS.cameraFov / 2));
  const aspect = 9 / 16;
  return { pos, f, r, u, quat, tanV, aspect };
})();

function screenPoint(nx, ny, D) {
  return camBasis.pos.clone()
    .addScaledVector(camBasis.f, D)
    .addScaledVector(camBasis.r, nx * D * camBasis.tanV * camBasis.aspect)
    .addScaledVector(camBasis.u, ny * D * camBasis.tanV);
}

// 柔和蒸汽径向羽化贴图（无硬边、无轮廓，避免泡泡感）
let _steamTex = null;
function steamTexture() {
  if (_steamTex) return _steamTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const paint = (cx, cy, r, alpha) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0.0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.45, `rgba(255,255,255,${alpha * 0.55})`);
    g.addColorStop(0.80, `rgba(255,255,255,${alpha * 0.12})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  };
  paint(64, 64, 62, 0.62);
  paint(46, 54, 36, 0.24);
  paint(84, 70, 34, 0.22);
  _steamTex = new THREE.CanvasTexture(c);
  _steamTex.colorSpace = THREE.SRGBColorSpace;
  return _steamTex;
}

function warmGlowDecal(parent, x, z, radius, list, dayOpacity = 0.02, duskOpacity = 0.22) {
  const mat = new THREE.MeshBasicMaterial({
    map: glowTexture(), transparent: true, opacity: dayOpacity,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const m = add(parent, new THREE.PlaneGeometry(radius * 2, radius * 2), mat,
    x, 0.018, z, -Math.PI / 2, 0, 0);
  list.push({ mat, dayOpacity, duskOpacity });
  return m;
}

// 不规则低模石块：共享原始坐标的顶点获得相同位移，避免切面裂开
function rockGeometry(radius = 1, detail = 0, jag = 0.18, dodeca = true) {
  const geo = dodeca
    ? new THREE.DodecahedronGeometry(radius, detail)
    : new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const offsets = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    let o = offsets.get(key);
    if (!o) {
      o = [rnd(-jag, jag), rnd(-jag, jag), rnd(-jag, jag)].map((v) => v * radius);
      offsets.set(key, o);
    }
    pos.setXYZ(i, x + o[0], y + o[1], z + o[2]);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeRock(parent, x, y, z, sx, sy, sz, colorMat, ry = rnd(0, Math.PI * 2), dodeca = true) {
  const g = rockGeometry(1, 0, rnd(0.12, 0.24), dodeca);
  const m = add(parent, g, colorMat, x, y, z, rnd(-0.25, 0.25), ry, rnd(-0.22, 0.22), sx, sy, sz);
  return m;
}

// 苔藓帽：压扁的低模球冠，覆在大石顶部
function mossCap(parent, x, y, z, r, mat) {
  return add(parent, rockGeometry(1, 0, 0.14, false), mat,
    x, y, z, rnd(-0.2, 0.2), rnd(0, Math.PI * 2), rnd(-0.2, 0.2), r, r * 0.36, r * 0.85);
}

// 障子发光窗格（含木框与细格栅）
function shojiPanel(parent, w, h, x, y, z, ry, glowMaterial, cols = 2, rows = 2) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  const woodDark = matte(PALETTE.woodDark);
  const wood = matte(PALETTE.wood);
  add(g, new THREE.BoxGeometry(w, h, 0.05), glowMaterial, 0, 0, 0);
  const frame = 0.055;
  box(g, w + frame * 2, frame, 0.09, woodDark, 0, h / 2 + frame / 2, 0.02);
  box(g, w + frame * 2, frame, 0.09, woodDark, 0, -h / 2 - frame / 2, 0.02);
  box(g, frame, h, 0.09, woodDark, -w / 2 - frame / 2, 0, 0.02);
  box(g, frame, h, 0.09, woodDark, w / 2 + frame / 2, 0, 0.02);
  for (let i = 1; i < cols; i++) {
    box(g, 0.026, h, 0.075, wood, -w / 2 + (w * i) / cols, 0, 0.035);
  }
  for (let j = 1; j < rows; j++) {
    box(g, w, 0.026, 0.075, wood, 0, -h / 2 + (h * j) / rows, 0.035);
  }
  return g;
}

// 红灯笼 / 檐下灯笼：细木柱或吊挂，含暖色点光与摇曳枢轴
function lanternPost(parent, x, z, red, lanternGlow, lanternLights, swayList, pointScale = 1) {
  const woodDark = matte(PALETTE.woodDark);
  const wood = matte(PALETTE.wood);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const poleH = red ? 1.42 : 1.42;
  if (red) {
    // 细木柱 + 顶部小檐 + 石基座
    add(g, new THREE.CylinderGeometry(0.045, 0.06, poleH, 6), woodDark, 0, poleH / 2, 0);
    box(g, 0.22, 0.12, 0.22, matte(PALETTE.stone), 0, 0.06, 0);
    add(g, new THREE.ConeGeometry(0.21, 0.13, 6), woodDark, 0, poleH + 0.04, 0);
    box(g, 0.05, 0.1, 0.05, woodDark, 0, poleH - 0.05, 0);
  } else {
    // 檐下/柱侧悬吊横臂（无落地柱）
    box(g, 0.40, 0.055, 0.055, woodDark, 0.18, poleH + 0.05, 0);
  }

  const pivot = new THREE.Group();
  pivot.position.set(0, red ? poleH - 0.12 : poleH, 0);
  g.add(pivot);
  const ly = red ? 0 : -0.24;
  add(pivot, new THREE.CylinderGeometry(0.012, 0.012, red ? 0.12 : 0.22, 5), woodDark,
    0, ly + (red ? 0.12 : 0.20), 0);
  // 灯笼主体：略鼓的多面圆柱
  const body = add(pivot, new THREE.CylinderGeometry(red ? 0.155 : 0.12, red ? 0.155 : 0.12, red ? 0.32 : 0.26, 8),
    lanternGlow, 0, ly, 0);
  body.scale.set(1.16, 1, 1.16);
  if (red) {
    for (let i = -2; i <= 2; i++) {
      add(pivot, new THREE.CylinderGeometry(0.184, 0.184, 0.009, 8), matte(0xb73821), 0, i * 0.056, 0);
    }
    pivot.scale.setScalar(1.46);
    add(pivot, new THREE.CylinderGeometry(0.025, 0.048, 0.13, 6), matte(0xe86131), 0, -0.26, 0);
  }
  add(pivot, new THREE.CylinderGeometry(red ? 0.115 : 0.09, red ? 0.115 : 0.09, 0.045, 8),
    woodDark, 0, ly + 0.17, 0);
  add(pivot, new THREE.CylinderGeometry(red ? 0.115 : 0.09, red ? 0.115 : 0.09, 0.045, 8),
    woodDark, 0, ly - 0.17, 0);
  if (red) {
    // 顶盖小木钮
    add(pivot, new THREE.CylinderGeometry(0.06, 0.075, 0.07, 6), wood, 0, ly + 0.22, 0);
  }

  const light = new THREE.PointLight(red ? 0xff9a52 : 0xffb968, 0.3, red ? 5.6 : 4.8, 2);
  light.position.set(pivot.position.x, pivot.position.y + ly, pivot.position.z);
  g.add(light);
  lanternLights.push({ light, scale: pointScale });
  swayList.push({ pivot, phase: rnd(0, Math.PI * 2), amp: red ? 0.035 : 0.025 });
  return g;
}

export function createWorld(scene, renderer) {
  _seed = 0x5eed1234;
  renderer.shadowMap.enabled = true;
  // PCFShadowMap 会使用 shadow.radius 做柔化（PCFSoftShadowMap 忽略 radius）
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const lanternLights = [];
  const windowMats = [];
  const swayList = [];
  const foliageList = [];
  const steamParticles = [];
  const waterPatches = [];
  const petals = [];
  const glowDecals = [];
  const cloudMats = [];
  const noShadowMeshes = [];
  const tinyDecor = [];

  const root = new THREE.Group();
  root.name = 'ForestOnsenWorld';
  scene.add(root);

  // 共享材质
  const M = {
    wood: matte(PALETTE.wood),
    woodLight: matte(PALETTE.woodLight),
    woodDark: matte(PALETTE.woodDark),
    cream: matte(PALETTE.cream),
    roof: matte(PALETTE.roof),
    roofDark: matte(PALETTE.roofDark),
    stone: matte(PALETTE.stone),
    stoneLight: matte(PALETTE.stoneLight),
    stoneDark: matte(PALETTE.stoneDark),
    moss: matte(PALETTE.moss),
    sage: matte(PALETTE.sage),
    grass: matte(PALETTE.grass),
    grassDark: matte(PALETTE.grassDark),
    teaGreen: matte(PALETTE.teaGreen),
    bamboo: matte(PALETTE.bamboo),
    bucket: matte(PALETTE.bucket),
    terracotta: matte(PALETTE.terracotta),
    flower: matte(PALETTE.rice),
    flowerCenter: matte(PALETTE.yuzu),
    // 发光材质（独立键，便于昼夜统一调节）
    shoji: matte(PALETTE.creamLight, { emissive: PALETTE.glow, emissiveIntensity: 0.55, roughness: 0.92 }),
    redLantern: glowMat(PALETTE.lantern, 0.35),
    warmLantern: glowMat(PALETTE.glow, 0.45),
    water: matte(PALETTE.water, {
      transparent: true, opacity: 0.92, roughness: 0.58, flatShading: false,
      emissive: 0x6ee6df, emissiveIntensity: 0.05,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    petal: matte(PALETTE.rice, { roughness: 0.9, side: THREE.DoubleSide }),
  };
  windowMats.push(M.shoji);

  // ------------------------------------------------------------------
  // 1. 柔和起伏的低模草地（开放森林地面，中心庭院压平）
  // ------------------------------------------------------------------
  const groundGroup = new THREE.Group();
  groundGroup.name = 'Ground';
  root.add(groundGroup);

  const gSize = 21, gSeg = 72;
  const groundGeo = new THREE.PlaneGeometry(gSize, gSize, gSeg, gSeg);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  const gColors = new Float32Array(gp.count * 3);
  // 午后暖奶油基调：略提草地饱和度与明度，避免画面发灰
  const cGrass = new THREE.Color(0xa6ae60);
  const cDark = new THREE.Color(0x607641);
  const cSage = new THREE.Color(0xd5b578);
  const tmpC = new THREE.Color();
  // 草地高度函数（同时供石板贴合起伏地面，避免前景入口被地形掩埋）
  const groundHeight = (x, z) => {
    const d = Math.hypot(x - 0.2, z - 1.2);
    const flat = THREE.MathUtils.smoothstep(d, 5.2, 11.0);
    return (Math.sin(x * 0.42 + 0.7) * Math.cos(z * 0.37 - 0.4) * 0.22
      + Math.sin((x + z) * 0.23) * 0.16) * flat;
  };
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    // 庭院中心保持平整，外围缓慢起伏
    const h = groundHeight(x, z);
    gp.setY(i, h);
    const pathX = -1.92 + Math.sin(z * 0.86) * 0.45;
    const pathMix = Math.exp(-((x - pathX) ** 2) / 1.32);
    const shade = Math.sin(x * 2.3 + z * 1.5) * 0.08 + Math.cos(z * 3.6 - x) * 0.065;
    const edge = Math.hypot((x + 0.35) / 2.6, (z - 0.5) / 2.0);
    tmpC.copy(cGrass).lerp(cDark, THREE.MathUtils.clamp((Math.abs(x) - 1.4) * 0.22 + shade, 0, 0.95));
    tmpC.lerp(cSage, z > 2.2 ? pathMix * 0.86 : 0.09);
    tmpC.multiplyScalar(1 - 0.61 * Math.exp(-((edge - 1.02) ** 2) * 15));
    gColors[i * 3] = tmpC.r;
    gColors[i * 3 + 1] = tmpC.g;
    gColors[i * 3 + 2] = tmpC.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(gColors, 3));
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.96, metalness: 0,
  });
  const groundMesh = add(groundGroup, groundGeo, groundMat, 0, -0.02, 0);
  groundMesh.castShadow = false;

  // ------------------------------------------------------------------
  // 2. 木屋旅馆
  //    正面朝 +z，屋脊沿 x，两端山墙带障子窗
  // ------------------------------------------------------------------
  const inn = new THREE.Group();
  inn.position.set(ANCHORS.inn.x, 0, ANCHORS.inn.z);
  inn.rotation.y = 0.43;
  inn.scale.set(0.98, 1.20, 0.98);
  root.add(inn);
  {
    const W = ANCHORS.inn.width, D = ANCHORS.inn.depth;
    const hw = W / 2, hd = D / 2;
    const wallH = 2.12, ridgeY = 3.40, eaveY = 2.00;
    const halfRun = hd + 0.42;
    const rise = ridgeY - eaveY;

    // 石砌基座
    box(inn, W + 0.16, 0.22, D + 0.16, M.stoneDark, 0, 0.11, 0);
    box(inn, W + 0.04, 0.06, D + 0.04, M.stone, 0, 0.24, 0);

    // 主体墙芯（奶油灰泥）
    box(inn, W - 0.12, wallH - 0.24, D - 0.12, M.cream, 0, 0.24 + (wallH - 0.24) / 2, 0);

    // 四角与正面立柱
    for (const px of [-hw, -0.84, 0.84, hw]) {
      box(inn, 0.13, wallH - 0.2, 0.13, M.woodDark, px, 0.2 + (wallH - 0.2) / 2, hd);
    }
    for (const px of [-hw, hw]) {
      box(inn, 0.13, wallH - 0.2, 0.13, M.woodDark, px, 0.2 + (wallH - 0.2) / 2, -hd);
    }
    // 横向木梁
    box(inn, W + 0.06, 0.12, 0.12, M.woodDark, 0, wallH - 0.06, hd);
    box(inn, W + 0.06, 0.12, 0.12, M.woodDark, 0, wallH - 0.06, -hd);
    box(inn, W + 0.06, 0.10, 0.10, M.wood, 0, 0.82, hd + 0.02);
    box(inn, 0.12, 0.12, D + 0.06, M.woodDark, -hw, wallH - 0.06, 0);
    box(inn, 0.12, 0.12, D + 0.06, M.woodDark, hw, wallH - 0.06, 0);
    box(inn, 0.09, 0.09, D, M.wood, -hw - 0.02, 0.86, 0);
    box(inn, 0.09, 0.09, D, M.wood, hw + 0.02, 0.86, 0);

    // 正面障子格窗 + 中央双开拉门
    shojiPanel(inn, 1.18, 0.92, -1.67, 1.38, hd + 0.04, 0, M.shoji, 2, 2);
    shojiPanel(inn, 1.18, 0.92, 1.67, 1.38, hd + 0.04, 0, M.shoji, 2, 2);
    shojiPanel(inn, 0.72, 1.54, -0.42, 1.06, hd + 0.04, 0, M.shoji, 2, 3);
    shojiPanel(inn, 0.72, 1.54, 0.42, 1.06, hd + 0.04, 0, M.shoji, 2, 3);
    box(inn, 0.04, 0.16, 0.05, M.woodDark, -0.08, 1.02, hd + 0.09);
    box(inn, 0.04, 0.16, 0.05, M.woodDark, 0.08, 1.02, hd + 0.09);

    // 两侧山墙：奶油三角填充 + 斜木梁 + 障子窗
    const gableMat = matte(PALETTE.cream, { side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const gx = sx * hw;
      const tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([
        gx, eaveY - 0.02, -hd - 0.02,
        gx, eaveY - 0.02, hd + 0.02,
        gx, ridgeY - 0.06, 0,
      ], 3));
      tri.computeVertexNormals();
      add(inn, tri, gableMat);
      // 山墙斜撑
      const braceLen = Math.hypot(hd, ridgeY - eaveY);
      const bAngle = Math.atan2(ridgeY - eaveY, hd);
      add(inn, new THREE.BoxGeometry(0.10, 0.10, braceLen), M.woodDark,
        gx + sx * 0.03, (eaveY + ridgeY) / 2 - 0.04, hd / 2, bAngle, 0, 0);
      add(inn, new THREE.BoxGeometry(0.10, 0.10, braceLen), M.woodDark,
        gx + sx * 0.03, (eaveY + ridgeY) / 2 - 0.04, -hd / 2, -bAngle, 0, 0);
      box(inn, 0.09, 0.09, 0.72, M.woodDark, gx + sx * 0.03, (eaveY + ridgeY) / 2 - 0.04, 0);
      // 侧墙障子窗（法线朝 ±x）
      shojiPanel(inn, 1.02, 0.82, gx + sx * 0.04, 1.36, 0.05, sx * Math.PI / 2, M.shoji, 2, 2);
      box(inn, 0.10, wallH - 0.2, 0.13, M.woodDark, gx, 0.2 + (wallH - 0.2) / 2, 0);
    }

    // 逐行错落的陶瓦，檐口轻微上翘。
    const tiles = [0x606577, 0x726e78, 0x74717c, 0x666778].map(c => matte(c));
    for (const side of [-1, 1]) {
      const width = W + 0.76;
      for (let j = 0; j < 5; j++) {
        const f = (j + 0.5) / 5;
        const y = ridgeY - rise * f - 0.145 * Math.sin(f * Math.PI);
        const a = side * Math.atan2(rise + 0.45 * Math.cos(f * Math.PI), halfRun);
        const length = halfRun / 5 / Math.cos(a);
        const z = side * halfRun * f;
        add(inn, new THREE.BoxGeometry(width, 0.16, length + 0.03), M.woodDark, 0, y - 0.08, z, a);
        for (let k = 0; k < 11; k++) {
          const x = (k - 5) * width / 11;
          add(inn, new RoundedBoxGeometry(width / 11 - 0.009, 0.115, length + 0.045, 1, 0.025),
            pick(tiles), x, y + 0.056, z, a + side * 0.055);
          add(inn, new THREE.CylinderGeometry(0.045, 0.055, length + 0.025, 7),
            M.roofDark, x - width / 22, y + 0.12, z, Math.PI / 2 + a);
        }
      }
    }
    for (let i = 0; i < 15; i++) {
      box(inn, 0.28, 0.044, 0.93, i % 2 ? M.woodLight : M.wood, (i - 7) * 0.29, 0.3, hd + 0.46);
    }
    for (const side of [-1, 1]) {
      for (const h of [0.4, 0.61]) {
        box(inn, W, 0.20, 0.085, M.wood, 0, h, hd);
        box(inn, 0.08, 0.20, D, M.wood, side * hw, h, 0);
      }
    }
    // 屋脊与两端鬼瓦
    box(inn, W + 0.82, 0.20, 0.26, M.roofDark, 0, ridgeY + 0.03, 0);
    box(inn, W + 0.74, 0.06, 0.34, M.roof, 0, ridgeY + 0.15, 0);
    for (const sx of [-1, 1]) {
      box(inn, 0.26, 0.30, 0.32, M.roofDark, sx * (hw + 0.34), ridgeY + 0.14, 0);
      box(inn, 0.19, 0.12, 0.24, M.roof, sx * (hw + 0.34), ridgeY + 0.34, 0);
    }
    // 檐口椽木
    box(inn, W + 0.54, 0.12, 0.12, M.woodDark, 0, eaveY - 0.08, halfRun);
    box(inn, W + 0.54, 0.12, 0.12, M.woodDark, 0, eaveY - 0.08, -halfRun);
    for (let i = 0; i < 12; i++) {
      const tx = -(W + 0.3) / 2 + ((W + 0.3) * i) / 11;
      box(inn, 0.07, 0.09, 0.26, M.woodLight, tx, eaveY - 0.13, halfRun - 0.08);
    }

    // 木质回廊与台阶（面向 +z，台阶衔接石板小径）
    box(inn, W - 0.25, 0.15, 0.92, M.woodLight, 0, 0.22, hd + 0.46);
    box(inn, W - 0.25, 0.08, 0.10, M.woodDark, 0, 0.16, hd + 0.9);
    for (const px of [-hw + 0.25, -0.8, 0.8, hw - 0.25]) {
      box(inn, 0.11, 0.22, 0.11, M.woodDark, px, 0.11, hd + 0.84);
    }
    box(inn, 1.55, 0.10, 0.34, M.woodLight, 0, 0.17, hd + 1.12);
    box(inn, 1.55, 0.09, 0.34, M.woodLight, 0, 0.062, hd + 1.44);

    // 檐下暖色吊灯
    lanternPost(inn, -0.62, hd + 0.30, false, M.warmLantern, lanternLights, swayList, 1.2);
  }

  // Soft pools of transmitted light outside the paper screens.
  for (const [x,z] of [[-2.5,0], [0.95,2.22]]) {
    const glow = new THREE.PointLight(0xffa34f, 1, 3.6, 2);
    glow.position.set(x, 1.25, z);
    inn.add(glow);
    lanternLights.push({light: glow, scale: 0.71});
  }
  // 石灯笼（旅馆左前方点缀）
  {
    const sl = new THREE.Group();
    sl.position.set(-2.65, 0, -2.90);
    root.add(sl);
    box(sl, 0.48, 0.14, 0.48, M.stoneDark, 0, 0.07, 0);
    add(sl, new THREE.CylinderGeometry(0.13, 0.18, 0.54, 6), M.stone, 0, 0.41, 0);
    box(sl, 0.42, 0.06, 0.42, M.stoneDark, 0, 0.71, 0);
    const slGlow = glowMat(PALETTE.glow, 0.55);
    windowMats.push(slGlow);
    box(sl, 0.26, 0.24, 0.26, slGlow, 0, 0.86, 0);
    for (const dx of [-0.14, 0.14]) for (const dz of [-0.14, 0.14]) {
      box(sl, 0.045, 0.28, 0.045, M.stoneDark, dx, 0.86, dz);
    }
    add(sl, new THREE.ConeGeometry(0.40, 0.24, 4), M.roofDark, 0, 1.11, 0, 0, Math.PI / 4, 0);
    const l = new THREE.PointLight(0xffb968, 0.25, 4.2, 2);
    l.position.set(0, 0.88, 0);
    sl.add(l);
    lanternLights.push({ light: l, scale: 1.0 });
  }

  // ------------------------------------------------------------------
  // 3. 石砌椭圆温泉池（中心 -0.35, 0, 0.5，rx=2.55 rz=1.85）
  // ------------------------------------------------------------------
  const pool = new THREE.Group();
  pool.position.set(ANCHORS.pool.x, 0, ANCHORS.pool.z);
  root.add(pool);
  const { rx, rz } = ANCHORS.pool;
  const waterY = 0.32;

  // 池底暗色椭圆
  const basin = add(pool, new THREE.CircleGeometry(1, 32), M.stoneDark, 0, 0.05, 0, -Math.PI / 2, 0, 0, rx + 0.08, rz + 0.08, 1);
  basin.receiveShadow = true;

  // 不规则低模围石
  const ringCount = 25;
  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2 + rnd(-0.045, 0.045);
    const rad = rnd(1.0, 1.08);
    const px = Math.cos(a) * rx * rad;
    const pz = Math.sin(a) * rz * rad;
    const big = (i % 6 === 0 || i % 9 === 3) && pz < 1.5;
    const sx = big ? rnd(0.52, 0.70) : rnd(0.34, 0.50);
    const sy = big ? rnd(0.57, 0.82) : rnd(0.30, 0.44);
    const sz = big ? rnd(0.46, 0.64) : rnd(0.32, 0.48);
    const colorMat = pick([M.stone, M.stone, M.stoneLight, M.stoneDark]);
    makeRock(pool, px, sy * 0.62, pz, sx, sy, sz, colorMat,
      a + Math.PI / 2 + rnd(-0.3, 0.3), i % 2 === 0);
    if (big && rand() > 0.25) {
      mossCap(pool, px, sy * 1.26, pz, sx * 0.78, rand() > 0.4 ? M.moss : M.sage);
    }
  }

  // 半透明青绿水面（径向网格，update 中做轻缓波纹）
  function buildWaterGeometry() {
    const rings = 9, seg = 48, wrx = rx, wrz = rz;
    const pos = [0, 0, 0];
    for (let r = 1; r <= rings; r++) {
      const f = r / rings;
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        pos.push(Math.cos(a) * wrx * f, 0, Math.sin(a) * wrz * f);
      }
    }
    const idx = [];
    for (let s = 0; s < seg; s++) idx.push(0, 1 + s, 1 + ((s + 1) % seg));
    for (let r = 1; r < rings; r++) {
      const a0 = 1 + (r - 1) * seg, b0 = 1 + r * seg;
      for (let s = 0; s < seg; s++) {
        const sn = (s + 1) % seg;
        idx.push(a0 + s, b0 + s, b0 + sn, a0 + s, b0 + sn, a0 + sn);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const hues = [];
    for (let i = 0; i < pos.length; i += 3) {
      const d = Math.hypot(pos[i] / rx, pos[i + 2] / rz);
      const tint = new THREE.Color(0x85c4c3).lerp(new THREE.Color(0x305e6d), d ** 4);
      tint.multiplyScalar(0.93 + 0.08 * Math.sin(pos[i] * 6 + pos[i + 2] * 9));
      hues.push(tint.r, tint.g, tint.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(hues, 3));
    M.water.vertexColors = true;
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const waterMesh = add(pool, buildWaterGeometry(), M.water, 0, waterY, 0);
  waterMesh.name = 'OnsenWater';
  noShadowMeshes.push(waterMesh);
  const waterBase = Float32Array.from(waterMesh.geometry.attributes.position.array);

  // 水面柔和浅色斑块（无圆环轮廓，极淡的低模光斑缓慢漂移）
  const patchGeo = new THREE.CircleGeometry(0.42, 9);
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdff9f2, transparent: true, opacity: 0.10,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const patch = add(pool, patchGeo, mat,
      rnd(-0.9, 0.9), waterY + 0.006, rnd(-0.55, 0.55),
      -Math.PI / 2, 0, rnd(0, Math.PI),
      rnd(0.7, 1.4), rnd(0.55, 1.0), 1);
    noShadowMeshes.push(patch);
    waterPatches.push({
      mesh: patch, mat, phase: rnd(0, Math.PI * 2),
      ox: patch.position.x, oz: patch.position.z, baseOpacity: rnd(0.07, 0.12),
    });
  }

  // 概念图中的漂浮小花瓣（3 片）
  const petalGeo = new THREE.CircleGeometry(0.075, 5);
  for (let i = 0; i < 3; i++) {
    const pt = add(pool, petalGeo, M.petal,
      rnd(-1.1, 1.1), waterY + 0.014, rnd(-0.65, 0.65),
      -Math.PI / 2, 0, rnd(0, Math.PI),
      rnd(0.8, 1.25), rnd(0.55, 0.8), 1);
    noShadowMeshes.push(pt);
    petals.push({ mesh: pt, ox: pt.position.x, oz: pt.position.z, phase: rnd(0, Math.PI * 2) });
  }

  const glints = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 6),
    new THREE.MeshBasicMaterial({color: 0xfff7d2, transparent: true, depthWrite: false, opacity: 0.75}), 24);
  pool.add(glints);
  glints.renderOrder = 2;
  noShadowMeshes.push(glints);
  const glint = new THREE.Object3D();
  glint.rotation.x = -Math.PI / 2;
  // 竹制出水口（池后左缘）
  {
    const spout = new THREE.Group();
    spout.position.set(-1.95, 0, -1.42);
    pool.add(spout);
    add(spout, new THREE.CylinderGeometry(0.065, 0.075, 0.86, 7), M.bamboo, 0, 0.43, 0);
    for (const by of [0.24, 0.56]) {
      add(spout, new THREE.CylinderGeometry(0.078, 0.078, 0.035, 7), M.woodDark, 0, by, 0);
    }
    add(spout, new THREE.CylinderGeometry(0.052, 0.058, 0.52, 7), M.bamboo,
      0.18, 0.74, 0.08, 0, -0.35, Math.PI / 2 - 0.18);
    const stream = add(spout, new THREE.CylinderGeometry(0.022, 0.032, 0.42, 6),
      matte(PALETTE.creamLight, { transparent: true, opacity: 0.55, depthWrite: false }),
      0.38, 0.48, 0.13, 0, 0, -0.15);
    noShadowMeshes.push(stream);
  }

  // 池边木浴桶（纯装饰）
  {
    const bkt = new THREE.Group();
    bkt.position.set(-2.82, 0, 1.15);
    root.add(bkt);
    add(bkt, new THREE.CylinderGeometry(0.20, 0.17, 0.28, 8, 1, true), M.bucket, 0, 0.15, 0);
    add(bkt, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 8), M.water, 0, 0.26, 0);
    add(bkt, new THREE.TorusGeometry(0.20, 0.018, 4, 8), M.woodDark, 0, 0.28, 0, Math.PI / 2, 0, 0);
  }

  // 柔和蓬松的白色蒸汽雾团（28 团，每团 3~4 个低模球，单 InstancedMesh 批渲染，柔和无轮廓）
  const steamGeo = new THREE.PlaneGeometry(1, 1);
  const steamMat = new THREE.MeshBasicMaterial({
    map: steamTexture(), color: 0xffffff,
    transparent: true, opacity: 0.22, depthWrite: false, fog: false,
    side: THREE.DoubleSide,
  });
  let puffTotal = 0;
  const steamCount = 28;
  for (let i = 0; i < steamCount; i++) {
    const nearSpout = i < 9;
    // Leave the middle of the pool clear around the resident capybara's face.
    const hx = nearSpout ? -1.65 + rnd(-0.26, 0.34) :
      (i % 2 ? rnd(-1.95, -1.23) : rnd(0.68, 1.63));
    const hz = nearSpout ? -1.12 + rnd(-0.25, 0.28) : rnd(-0.65, 0.60);
    const n = 3 + Math.floor(rand() * 2); // 交叠小球，避免圆形轮廓
    const puffs = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rnd(-0.35, 0.35);
      const rad = k === 0 ? 0 : rnd(0.18, 0.42);
      const s = k === 0 ? rnd(0.95, 1.15) : rnd(0.65, 0.96);
      puffs.push(new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad * 0.78 + rnd(-0.08, 0.14), rnd(-0.06, 0.06)),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rnd(-0.7, 0.7)),
        new THREE.Vector3(s * rnd(1.0, 1.35), s * rnd(0.85, 1.20), 1),
      ));
    }
    const puffStart = puffTotal;
    puffTotal += n;
    steamParticles.push({
      puffs, puffStart,
      homeX: hx, homeZ: hz, ox: hx, oz: hz,
      life: rand(), speed: rnd(0.075, 0.125), rise: rnd(1.15, 1.85),
      size: rnd(0.29, 0.41), peak: rnd(0.14, 0.20),
      phase: rnd(0, Math.PI * 2), nearSpout,
    });
  }
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, puffTotal);
  steamInst.name = 'OnsenSteam';
  steamInst.frustumCulled = false;
  steamInst.castShadow = false;
  steamInst.receiveShadow = false;
  pool.add(steamInst);
  noShadowMeshes.push(steamInst);
  const steamGroupMat = new THREE.Matrix4();
  const steamInstanceMat = new THREE.Matrix4();
  const steamPos = new THREE.Vector3();
  const steamQuat = new THREE.Quaternion();
  const steamSpin = new THREE.Quaternion();
  const steamScale = new THREE.Vector3();
  const steamZAxis = new THREE.Vector3(0, 0, 1);

  // ------------------------------------------------------------------
  // 4. 备餐亭（与 items.js 的柜台共用父级）
  // ------------------------------------------------------------------
  const kiosk = new THREE.Group();
  kiosk.position.set(ANCHORS.kiosk.x, 0, ANCHORS.kiosk.z);
  root.add(kiosk);
  // 柜台左右的灯柱和屋架，保留客人与池塘之间的视线。
  for (const side of [-1, 1]) {
    const x = 1.88 * side;
    box(kiosk, 0.17, 3.62, 0.17, M.woodDark, x, 1.81, -0.05);
    box(kiosk, 0.23, 0.14, 0.23, M.wood, x, 1.1, -0.05);
    box(kiosk, 0.23, 0.14, 0.23, M.wood, x, 3.28, -0.05);
    const lamp = lanternPost(kiosk, x * 0.83, 0.0, true, M.redLantern, lanternLights, swayList, 0.66);
    lamp.position.y = 1.24;
    box(kiosk, 0.037, 0.94, 0.037, M.woodDark, x * 0.83, 3.10, 0);
  }
  box(kiosk, 4.46, 0.18, 0.27, M.woodDark, 0, 3.55, 0);
  for (let i = -5; i <= 5; i++) {
    add(kiosk, new RoundedBoxGeometry(0.406, 0.12, 1.02, 1, 0.025),
      i % 2 ? M.wood : M.woodLight, i * 0.41, 3.72, -0.24, 0.32);
  }
  box(kiosk, 4.67, 0.16, 0.17, M.woodDark, 0, 3.9, -0.73);
  // ------------------------------------------------------------------
  const counterLight = new THREE.PointLight(0xffddab, 1, 6, 2);
  counterLight.position.set(-0.24, 3.68, 1.84);
  kiosk.add(counterLight);
  // 5. 石板小径：自画面底部中央绕温泉池左侧蜿蜒至旅馆台阶
  //    （平缓外扩以避让池沿围石与木屋台阶，保持镜面 3/4 视角下连贯可见）
  // ------------------------------------------------------------------
  const pathCurve = new THREE.CatmullRomCurve3([
    [-2.85, 11.2], [-2.24, 9.3], [-1.63, 7.7], [-2.16, 5.8], [-1.78, 3.9],
    [-2.94, 2.93], [-3.74, 1.2], [-3.62, -0.65], [-2.02, -1.9],
    [-0.5, -2.41], [0.82, -2.5], [1.84, -3.15],
  ].map(([x,z]) => new THREE.Vector3(x,0,z)));
  const pathSamples = Array.from({ length: 48 }, (_, i) => pathCurve.getPoint(i / 47));
  const distToPath = (x, z) => {
    let best = Infinity;
    for (const p of pathSamples) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < best) best = d;
    }
    return best;
  };
  {
    // 奶油浅灰扁平宽石：共享几何 + 缩放便于合批；横向宽阔、沿路径留均匀缝隙
    const pathStoneGeo = new THREE.CylinderGeometry(1, 1.04, 0.095, 7);
    const pathStoneMats = [matte(0xd6b995), matte(0xbca58e), matte(0xe1c8ad)];
    const count = 23;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const p = pathCurve.getPointAt(t);
      const tan = pathCurve.getTangentAt(t);
      const r = rnd(0.48, 0.60);
      // 局部 x 轴对齐路径法线，石板横向宽、顺路径略短，块与块之间不粘连
      const ry = Math.atan2(-tan.x, -tan.z) + rnd(-0.14, 0.14);
      const sx = p.x + rnd(-0.03, 0.03), sz = p.z + rnd(-0.03, 0.03);
      const stone = add(root, pathStoneGeo, pick(pathStoneMats),
        sx, groundHeight(sx, sz) + 0.065, sz,
        0, ry, 0, r * 1.14, 1, r * 0.78);
      stone.name = 'PathStone';
    }

    // 石板两侧的小花与草丛，突出蜿蜒小径轮廓
    for (let i = 0; i < 20; i++) {
      const t = 0.04 + (i / 20) * 0.86;
      const p = pathCurve.getPointAt(t);
      const tan = pathCurve.getTangentAt(t);
      const nx = -tan.z, nz = tan.x;
      for (const side of [-1, 1]) {
        const off = side * rnd(0.82, 1.12);
        const x = p.x + nx * off, z = p.z + nz * off;
        if (Math.hypot((x - ANCHORS.pool.x) / (rx + 0.55), (z - ANCHORS.pool.z) / (rz + 0.55)) < 1.0) continue;
        if (Math.abs(x - ANCHORS.kiosk.x) < 1.55 && Math.abs(z - ANCHORS.kiosk.z) < 1.10) continue;
        if (x > -0.7 && x < 1.1 && z > -3.3 && z < -1.5) continue;
        // 小花簇
        if (rand() > 0.38) {
          const fl = new THREE.Group();
          fl.position.set(x, groundHeight(x, z), z);
          root.add(fl);
          tinyDecor.push(fl);
          for (let k = 0; k < 2; k++) {
            const fx = rnd(-0.16, 0.16), fz = rnd(-0.16, 0.16), fh = rnd(0.14, 0.24);
            add(fl, new THREE.CylinderGeometry(0.011, 0.014, fh, 4), M.grassDark, fx, fh / 2, fz);
            add(fl, new THREE.IcosahedronGeometry(0.07, 0), M.flower, fx, fh + 0.02, fz, 0, 0, 0, 1, 0.45, 1);
            add(fl, new THREE.IcosahedronGeometry(0.03, 0), M.flowerCenter, fx, fh + 0.05, fz);
          }
        }
        // 草丛
        if (rand() > 0.30) {
          const tuft = new THREE.Group();
          const tx = x + side * 0.14, tz = z + side * 0.10;
          tuft.position.set(tx, groundHeight(tx, tz), tz);
          root.add(tuft);
          tinyDecor.push(tuft);
          for (let k = 0; k < 4; k++) {
            const h = rnd(0.20, 0.38);
            add(tuft, new THREE.ConeGeometry(0.05, h, 4),
              pick([M.grassDark, M.sage, M.teaGreen]),
              rnd(-0.12, 0.12), h / 2, rnd(-0.12, 0.12),
              rnd(-0.4, 0.4), rnd(0, 3), rnd(-0.4, 0.4));
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 6. 低矮木栅栏（沿庭院左右与下缘围合，底部中央留出小径入口）
  // ------------------------------------------------------------------
  {
    const runs = [
      [[-4.45,-4.4],[-4.72,0],[-5.2,4.85],[-4.8,7.75],[-3.13,8.6]],
      [[-0.87,8.6],[1.3,8.3],[4.10,7.34],[4.18,3.67],[3.95,0],[4.88,-3.84]],
    ];
    for (const run of runs) {
      for (let k = 0; k < run.length - 1; k++) {
        const [x1, z1] = run[k], [x2, z2] = run[k + 1];
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        const ry = Math.atan2(dx, dz);
        const segs = Math.max(1, Math.round(len / 1.45));
        for (let s = 0; s <= segs; s++) {
          const f = s / segs;
          const px = x1 + dx * f, pz = z1 + dz * f;
          box(root, 0.13, 0.78, 0.13, M.woodDark, px, 0.39, pz, ry);
          add(root, new THREE.ConeGeometry(0.105, 0.11, 4), M.wood, px, 0.82, pz, 0, ry + Math.PI / 4, 0);
        }
        const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
        box(root, 0.075, 0.085, len, M.wood, mx, 0.31, mz, ry);
        box(root, 0.075, 0.085, len, M.woodLight, mx, 0.60, mz, ry);
      }
    }
  }

  // ------------------------------------------------------------------
  // 7. 红灯笼柱（小径两侧与备餐亭旁，均避开石板与台面 8 件物品）
  // ------------------------------------------------------------------
  const lanternSpots = [
    [-3.19, 7.13], [-0.58, 8.16], [-3.12, 4.05], [3.74, 1.25],
  ];
  for (const [lx, lz] of lanternSpots) {
    lanternPost(root, lx, lz, true, M.redLantern, lanternLights, swayList, 1.0);
    const decal = warmGlowDecal(root, lx, lz, 1.00, glowDecals, 0.015, 0.16);
    noShadowMeshes.push(decal);
  }
  // 障子窗、屋檐吊灯与石灯笼下方的柔和暖色地面光斑（低强度，消除粉橘大光斑）
  for (const [gx, gz, r, duskO] of [
    [0.62, -4.25, 2.15, 0.38], // 旅馆正面障子窗与檐下吊灯
    [1.8, -3.38, 1.4, 0.24],  // 旅馆台阶
    [0.36, 5.27, 1.25, 0.26],   // 备餐亭吊灯与台前
    [-4.15, -2.55, 0.80, 0.14], // 石灯笼
  ]) {
    noShadowMeshes.push(warmGlowDecal(root, gx, gz, r, glowDecals, 0.015, duskO));
  }

  // ------------------------------------------------------------------
  // 8. 背景松林、圆润阔叶树、苔石、灌木、白花与蕨叶
  // ------------------------------------------------------------------
  function pineTree(x, z, scale) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    root.add(g);
    add(g, new THREE.CylinderGeometry(0.11, 0.16, 1.30, 6), M.woodDark, 0, 0.65, 0);
    const layers = [
      { y: 1.45, r: 1.02, h: 1.30 },
      { y: 2.28, r: 0.84, h: 1.18 },
      { y: 3.05, r: 0.64, h: 1.05 },
      { y: 3.72, r: 0.40, h: 0.85 },
    ];
    const canopy = new THREE.Group();
    canopy.position.y = 0;
    g.add(canopy);
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4 + i * 0.4;
        add(canopy, new THREE.CylinderGeometry(0.065, l.r * 0.36, l.h * 0.62, 5),
          [matte(0x617842), matte(0x7c9246), matte(0xa6b655), matte(0xbcc96b)][i],
          Math.sin(a) * l.r * 0.61, l.y - l.h * 0.26, Math.cos(a) * l.r * 0.61,
          -0.4, a, 0);
      }
      add(canopy, new THREE.CylinderGeometry(l.r * 0.18, l.r, l.h, 9),
        [matte(0x526635), matte(0x748646), matte(0x93a950), matte(0xb1be63)][i], 0, l.y, 0, 0, rnd(0, 1), 0);
    }
    foliageList.push({ node: canopy, phase: rnd(0, Math.PI * 2), amp: 0.015 });
  }

  const leaf = new THREE.IcosahedronGeometry(1, 0);
  function broadleafTree(x, z, scale) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    root.add(g);
    add(g, new THREE.CylinderGeometry(0.14, 0.22, 1.85, 6), M.woodDark, 0, 0.92, 0, 0, 0, rnd(-0.06, 0.06));
    add(g, new THREE.CylinderGeometry(0.08, 0.11, 0.85, 5), M.woodDark, -0.32, 1.65, 0.10, 0, 0, 0.55);
    add(g, new THREE.CylinderGeometry(0.08, 0.11, 0.72, 5), M.woodDark, 0.34, 1.72, -0.08, 0, 0, -0.5);
    const canopy = new THREE.Group();
    canopy.position.set(0, 2.35, 0);
    g.add(canopy);
    const clusters = [
      [0, 0.30, 0, 0.95], [-0.72, -0.05, 0.15, 0.72], [0.72, 0.02, -0.10, 0.75],
      [-0.18, 0.70, -0.35, 0.62], [0.25, -0.18, 0.52, 0.65],
    ];
    for (const [cx, cy, cz, r] of clusters) {
      for (let j = 0; j < 42; j++) {
        const a = j * 2.39996, y = j / 29 - 0.46, rad = Math.sqrt(1 - y * y);
        add(canopy, leaf, pick([M.sage, M.teaGreen, matte(0xb4c35e), matte(0x879b38)]),
          cx + r * rad * Math.cos(a), cy + y * r * 0.93, cz + r * rad * Math.sin(a),
          rnd(-0.48, 0.48), -a, rnd(-0.45, 0.45), r * 0.27, r * 0.105, r * 0.19);
      }
      add(canopy, rockGeometry(r, 1, 0.07, false),
        pick([M.teaGreen, M.sage, M.grass]), cx, cy, cz,
        rnd(-0.4, 0.4), rnd(0, 3), rnd(-0.4, 0.4), 1.05, 0.86, 1.05);
    }
    foliageList.push({ node: canopy, phase: rnd(0, Math.PI * 2), amp: 0.022 });
  }

  // 松树围绕庭院框景
  const pines = [
    [-3.95,-6.7,1.15], [-2.14,-8.6,1.36], [3.35,-8.6,1.21],
    [-4.95,-2.16,1.15], [4.15,-1.32,1.12], [4.47,2.82,1.18],
    [-5.26,3.93,1.07], [-4.99,7.28,0.91], [2.82,9.4,0.72],
  ];
  for (const [x, z, s] of pines) pineTree(x, z, s);

  // 阔叶树（旅馆右侧、池左下与边缘；不上探到天空带）
  const broadleaf = [
    [4.43,-4.27,1.27], [-4.58,1.28,0.86], [-5.44,6.2,0.74], [4.82,5.78,0.86],
    [-4.2,9.02,0.78], [1.38,10.1,0.67], [-3.56,-4.7,0.9],
  ];
  for (const [x, z, s] of broadleaf) broadleafTree(x, z, s);

  // 大苔石与灌木（庭院边缘与池外，避让小径与台前物品）
  const boulderSpots = [
    [-2.58,-1.26,0.69], [2.12,-1.32,0.92], [-3.79,-3.16,0.8],
    [-3.7,7.84,0.74], [0.12,8.63,0.79], [2.5,2.3,0.5], [3.44,0.84,0.74],
    [-5.0, 1.9, 0.85], [-4.9, 5.6, 0.78], [-6.2, 8.2, 0.82],
    [5.1, 6.2, 0.72], [4.75, -2.8, 0.80], [-4.65, -3.4, 0.88],
    [3.35, -2.97, 0.68], [3.25, 0.55, 0.62], [-5.1, 2.85, 0.60],
    [4.15, 8.0, 0.65], [-6.0, 6.8, 0.70], [5.9, -6.9, 0.90],
  ];
  for (const [x, z, s] of boulderSpots) {
    const sy = s * rnd(0.72, 1.05);
    makeRock(root, x, sy * 0.62, z, s * rnd(0.9, 1.2), sy, s * rnd(0.85, 1.15),
      pick([M.stone, M.stone, M.stoneLight]));
    if (rand() > 0.28) mossCap(root, x, sy * 1.22, z, s * 0.70, rand() > 0.45 ? M.moss : M.sage);
  }

  // 小碎石点缀
  for (let i = 0; i < 16; i++) {
    const x = rnd(-6.5, 6.5), z = rnd(-7.5, 9.5);
    if (Math.hypot((x - ANCHORS.pool.x) / rx, (z - ANCHORS.pool.z) / rz) < 1.45) continue;
    if (distToPath(x, z) < 0.95) continue;
    tinyDecor.push(makeRock(root, x, 0.09, z, rnd(0.14, 0.28), rnd(0.09, 0.17), rnd(0.13, 0.26),
      pick([M.stoneLight, M.stone, M.stoneDark])));
  }

  // 灌木：定点分布于庭院左右与后缘框景，中央前景及小径通道保持开阔
  const bushSpots = [
    [-6.4, -2.5, 0.34], [-6.2, 0.8, 0.32], [-6.4, 3.6, 0.36],
    [-7.0, 5.6, 0.36], [-7.2, 8.0, 0.38], [-8.0, 9.6, 0.36],
    [5.6, -2.0, 0.34], [5.8, 0.6, 0.32], [6.2, 3.8, 0.34],
    [5.6, 6.6, 0.36], [4.8, 8.6, 0.38], [3.2, 10.2, 0.34],
    [-3.8, -7.6, 0.32], [1.2, -7.2, 0.34], [2.6, -3.2, 0.30],
  ];
  for (const [x, z, baseS] of bushSpots) {
    const s = baseS * rnd(0.9, 1.12);
    const bush = new THREE.Group();
    bush.position.set(x, 0, z);
    root.add(bush);
    for (let k = 0; k < 3; k++) {
      add(bush, rockGeometry(s * rnd(0.7, 1.1), 0, 0.10, false),
        pick([M.moss, M.sage, M.teaGreen]),
        rnd(-0.22, 0.22), s * 0.55, rnd(-0.22, 0.22),
        1.1, 0.75, 1.1);
    }
    foliageList.push({ node: bush, phase: rnd(0, Math.PI * 2), amp: 0.03 });
  }

  // 蕨叶 / 草丛（避让石板、池沿与亭前物品区）
  for (let i = 0; i < 42; i++) {
    const x = rnd(-6.2, 6.2), z = rnd(-7.0, 9.2);
    if (Math.hypot((x - ANCHORS.pool.x) / (rx + 0.4), (z - ANCHORS.pool.z) / (rz + 0.4)) < 1.0) continue;
    if (distToPath(x, z) < 0.85) continue;
    if (x > 1.7 && x < 4.9 && z > 4.9 && z < 6.6) continue;
    const tuft = new THREE.Group();
    tuft.position.set(x, 0, z);
    root.add(tuft);
    tinyDecor.push(tuft);
    const n = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const h = rnd(0.22, 0.42);
      add(tuft, new THREE.ConeGeometry(0.055, h, 4),
        pick([M.grassDark, M.sage, M.teaGreen]),
        rnd(-0.12, 0.12), h / 2, rnd(-0.12, 0.12),
        rnd(-0.4, 0.4), rnd(0, 3), rnd(-0.4, 0.4));
    }
  }

  // 小白花簇（奶油白花瓣 + 鹅黄花心）
  for (let i = 0; i < 28; i++) {
    const x = rnd(-5.8, 5.8), z = rnd(-6.2, 9.0);
    if (Math.hypot((x - ANCHORS.pool.x) / (rx + 0.35), (z - ANCHORS.pool.z) / (rz + 0.35)) < 1.0) continue;
    if (distToPath(x, z) < 0.85) continue;
    const cluster = new THREE.Group();
    cluster.position.set(x, 0, z);
    root.add(cluster);
    tinyDecor.push(cluster);
    const n = 2 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const fx = rnd(-0.22, 0.22), fz = rnd(-0.22, 0.22), fh = rnd(0.14, 0.26);
      add(cluster, new THREE.CylinderGeometry(0.012, 0.016, fh, 4), M.grassDark, fx, fh / 2, fz);
      add(cluster, new THREE.IcosahedronGeometry(0.075, 0), M.flower, fx, fh + 0.02, fz, 0, 0, 0, 1, 0.45, 1);
      add(cluster, new THREE.IcosahedronGeometry(0.032, 0), M.flowerCenter, fx, fh + 0.05, fz);
    }
  }

  // ------------------------------------------------------------------
  // Along the waterline and the fences, clusters leave the walking route clear.
  const blossom = new THREE.IcosahedronGeometry(1, 0);
  const leafBlade = new THREE.OctahedronGeometry(1);
  const petalsMat = [M.cream, matte(0xffbd7b), matte(0xffdbc4), M.flower];
  function planting(x, z, size) {
    const cluster = new THREE.Group();
    root.add(cluster);
    cluster.position.set(x, groundHeight(x, z), z);
    cluster.scale.setScalar(size);
    tinyDecor.push(cluster);
    for (let j = 0; j < 17; j++) {
      const a = j * 2.4, h = rnd(0.14, 0.34), r = rnd(0.09, 0.39);
      add(cluster, leafBlade, pick([M.moss, M.sage, matte(0xb0bc60), matte(0x77843f)]),
        Math.sin(a) * r, h * 0.65, Math.cos(a) * r, rnd(-0.68, 0.68), a, rnd(-0.62, 0.62),
        0.082, h, 0.068);
    }
    if (rand() < 0.42) return;
    const petal = pick(petalsMat);
    for (let k = 0; k < 4; k++) {
      const x = rnd(-0.33, 0.33), z = rnd(-0.27, 0.27), h = rnd(0.29, 0.57);
      add(cluster, leafBlade, M.grassDark, x, h / 2, z, 0, 0, 0, 0.022, h / 2, 0.022);
      for (let j = 0; j < 5; j++) {
        const a = Math.PI * 0.4 * j + h;
        add(cluster, blossom, petal, x + Math.sin(a) * 0.069, h, z + Math.cos(a) * 0.069,
          -0.26, a, 0, 0.055, 0.041, 0.073);
      }
      add(cluster, blossom, M.flowerCenter, x, h + 0.028, z, 0, 0, 0, 0.055, 0.041, 0.055);
    }
  }
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2;
    if (Math.sin(a) < 0.68) planting(-0.35 + 3.08 * Math.cos(a), 0.5 + 2.33 * Math.sin(a), rnd(0.58, 1.04));
  }
  for (const [x,z] of [[-3.25,4],[-3.2,7.7],[-0.34,8.2],[-2.37,-3.5],[3.29,-2.1],[-4.82,1.1],
      [-4.43,5.4],[3.58,1.6],[-4.49,8.4],[-2.33,-2.93],[0.88,8.31],[3.7,3.6]]) {
    for (let k = 0; k < 5; k++) planting(x + rnd(-0.56,0.56), z + rnd(-0.62,0.62), rnd(0.75,1.24));
  }
  for (const [x,z] of [[-0.41,4.61], [-0.72,5.64], [-0.83,6.31], [1.68,4.55],
      [2.53,3.45], [0.53,8.15], [-2.59,3.08], [-2.82,5.89], [2.35,-2.08], [-0.74,-3.33]]) {
    planting(x, z, 0.91);
    planting(x + 0.26, z + 0.24, 0.63);
    makeRock(root, x - 0.12, 0.065, z - 0.19, 0.16, 0.11, 0.14, M.stoneLight);
  }
  for (const [x, z, r] of boulderSpots) {
    noShadowMeshes.push(contact(root, x, groundHeight(x,z) + 0.012, z, r * 4.1, r * 3.8, 0.52));
  }
  noShadowMeshes.push(contact(root, 0.5, 0.018, -5.75, 8.3, 7.1, 0.66));


  // Warm motes floating in the tree shade, with brighter fireflies after dusk.
  const moteCoords = new Float32Array(44 * 3);
  const moteGeometry = new THREE.BufferGeometry();
  const motePositions = new THREE.BufferAttribute(moteCoords, 3);
  moteGeometry.setAttribute('position', motePositions);
  const moteMaterial = new THREE.PointsMaterial({ color: 0xffed97, size: 0.13,
    map: steamTexture(), transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.7 });
  const motes = new THREE.Points(moteGeometry, moteMaterial);
  motes.frustumCulled = false;
  root.add(motes);
  const seeds = Array.from({ length: motePositions.count }, () => [rnd(-4.2,4.2),rnd(0.6,2.6),rnd(-5,3)]);
  // 8b. 天空渐变幕、远山剪影与低模云朵（按锁定镜头投影到竖屏上缘约 20%）
  // ------------------------------------------------------------------
  const SKY_D = 44;
  const skyBottomNY = 0.45, skyTopNY = 1.22;
  const skyW = 2 * 1.30 * SKY_D * camBasis.tanV * camBasis.aspect;
  const skyH = (skyTopNY - skyBottomNY) * SKY_D * camBasis.tanV;
  const skyGeo = new THREE.PlaneGeometry(skyW, skyH, 1, 14);
  skyGeo.setAttribute('color', new THREE.BufferAttribute(
    new Float32Array(skyGeo.attributes.position.count * 3), 3));
  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true, fog: false, side: THREE.DoubleSide,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'SkyBackdrop';
  skyMesh.position.copy(screenPoint(0, (skyTopNY + skyBottomNY) / 2, SKY_D));
  skyMesh.quaternion.copy(camBasis.quat);
  skyMesh.frustumCulled = false;
  root.add(skyMesh);
  noShadowMeshes.push(skyMesh);

  const SKY_GRAD = {
    day: [new THREE.Color(0xfbddb3), new THREE.Color(0xcbdae2), new THREE.Color(0x749cb9)],
    dusk: [new THREE.Color(0x785885), new THREE.Color(0x403e82), new THREE.Color(0x232a5c)],
  };
  const skyTmp = new THREE.Color();
  function paintSkyGradient(t) {
    const bot = skyTmp.copy(SKY_GRAD.day[0]).lerp(SKY_GRAD.dusk[0], t).clone();
    const mid = skyTmp.copy(SKY_GRAD.day[1]).lerp(SKY_GRAD.dusk[1], t).clone();
    const top = skyTmp.copy(SKY_GRAD.day[2]).lerp(SKY_GRAD.dusk[2], t).clone();
    const pos = skyGeo.attributes.position, col = skyGeo.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const v = pos.getY(i) / skyH + 0.5; // 0 底 → 1 顶
      const c = v < 0.5 ? skyTmp.copy(bot).lerp(mid, v * 2) : skyTmp.copy(mid).lerp(top, (v - 0.5) * 2);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }
  paintSkyGradient(0);

  // 远山剪影：合并为单个低模三角面片网格（屏幕对齐，无投影）
  const mountainMat = new THREE.MeshBasicMaterial({
    color: 0x9fb0a9, vertexColors: true, fog: false, side: THREE.DoubleSide,
  });
  {
    const peaks = [
      [-1.05, 0.82, 0.70, 0.94], [-0.28, 0.76, 0.68, 0.90],
      [0.62, 0.88, 0.74, 0.96], [1.22, 0.65, 0.67, 0.92],
    ];
    const mPos = [], mCol = [];
    for (const [x, w, top, shade] of peaks) {
      const a = screenPoint(x - w, 0.52, SKY_D - 0.5);
      const b = screenPoint(x + w, 0.52, SKY_D - 0.5);
      const c = screenPoint(x, top, SKY_D - 0.5);
      mPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let k = 0; k < 3; k++) mCol.push(shade, shade, shade);
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
    mg.setAttribute('color', new THREE.Float32BufferAttribute(mCol, 3));
    mg.computeVertexNormals();
    const mm = new THREE.Mesh(mg, mountainMat);
    mm.name = 'DistantMountains';
    mm.frustumCulled = false;
    root.add(mm);
    noShadowMeshes.push(mm);
  }

  // 低模云朵：屏幕对齐，位于天空带内，共享几何便于合批
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfff8ee, fog: false });
  cloudMats.push(cloudMat);
  const cloudGeo = rockGeometry(1, 0, 0.06, false);
  const softBgMeshes = [];
  for (const [nx, ny, s] of [[-0.73, 0.84, 0.59], [0.42, 0.86, 0.53]]) {
    const cg = new THREE.Group();
    cg.position.copy(screenPoint(nx, ny, SKY_D - 1.0));
    cg.quaternion.copy(camBasis.quat);
    root.add(cg);
    for (let k = 0; k < 4; k++) {
      const cm = add(cg, cloudGeo, cloudMat,
        (k - 1.5) * 0.68 * s, rnd(-0.14, 0.18) * s, rnd(-0.12, 0.12) * s,
        0, rnd(0, 3), 0, rnd(0.62, 0.95) * s, rnd(0.55, 0.85) * s, rnd(0.45, 0.72) * s);
      softBgMeshes.push(cm);
    }
  }

  // 合并每棵树/灌木的摇曳树冠为单个顶点色网格：保留摇曳，省去上百次 draw call
  (function mergeFoliageCanopies() {
    root.updateMatrixWorld(true);
    const foliageMat = new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, roughness: 0.94, metalness: 0,
    });
    const inv = new THREE.Matrix4(), local = new THREE.Matrix4(), nm = new THREE.Matrix3();
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const f of foliageList) {
      const node = f.node;
      const parts = node.children.filter((o) => o.isMesh);
      if (parts.length < 2) continue;
      inv.copy(node.matrixWorld).invert();
      const pos = [], nor = [], col = [];
      for (const o of parts) {
        local.multiplyMatrices(inv, o.matrixWorld);
        nm.getNormalMatrix(local);
        const g = o.geometry, p = g.attributes.position, nn = g.attributes.normal, idx = g.index;
        const c = o.material.color;
        const count = idx ? idx.count : p.count;
        for (let i = 0; i < count; i++) {
          const vi = idx ? idx.getX(i) : i;
          v.fromBufferAttribute(p, vi).applyMatrix4(local);
          n.fromBufferAttribute(nn, vi).applyMatrix3(nm).normalize();
          pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b);
        }
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      mg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      node.add(new THREE.Mesh(mg, foliageMat));
      for (const o of parts) node.remove(o);
    }
  })();

  // 统一开启投影/接收阴影，再对半透明、细碎装饰与背景元素精调
  shadowify(root);
  for (const m of noShadowMeshes) {
    m.castShadow = false;
    m.receiveShadow = false;
  }
  for (const m of softBgMeshes) {
    m.castShadow = false;
    m.receiveShadow = false;
  }
  for (const o of tinyDecor) {
    o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  }

  waterMesh.receiveShadow = true;
  // Keep the awning from casting a moving bar across the guest’s eyes.
  kiosk.traverse(o => { if (o.isMesh && o.position.y > 3.3) o.castShadow = false; });
  // 按材质合并全部静态几何（石板、屋瓦、栅栏、围石、花草、云朵等），大幅降低主通道与阴影通道 draw call
  (function batchStaticMeshes() {
    root.updateMatrixWorld(true);
    const animated = new Set([
      groundMesh, kiosk,
      ...noShadowMeshes,
      ...swayList.map((s) => s.pivot),
      ...foliageList.map((f) => f.node),
    ]);
    const isAnimated = (o) => {
      let p = o;
      while (p && p !== root) {
        if (animated.has(p)) return true;
        p = p.parent;
      }
      return false;
    };
    const staticMeshes = [];
    root.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && !isAnimated(o)) staticMeshes.push(o);
    });
    const buckets = new Map();
    const normalMat = new THREE.Matrix3();
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const o of staticMeshes) {
      const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}`;
      let b = buckets.get(key);
      if (!b) {
        b = { mat: o.material, castShadow: o.castShadow, receiveShadow: o.receiveShadow, pos: [], nor: [] };
        buckets.set(key, b);
      }
      const g = o.geometry;
      const pos = g.attributes.position, nor = g.attributes.normal, idx = g.index;
      normalMat.getNormalMatrix(o.matrixWorld);
      const count = idx ? idx.count : pos.count;
      for (let i = 0; i < count; i++) {
        const vi = idx ? idx.getX(i) : i;
        v.fromBufferAttribute(pos, vi).applyMatrix4(o.matrixWorld);
        b.pos.push(v.x, v.y, v.z);
        if (nor) {
          n.fromBufferAttribute(nor, vi).applyMatrix3(normalMat).normalize();
          b.nor.push(n.x, n.y, n.z);
        } else {
          b.nor.push(0, 1, 0);
        }
      }
    }
    for (const b of buckets.values()) {
      if (b.pos.length < 9) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      const m = new THREE.Mesh(g, b.mat);
      m.castShadow = b.castShadow;
      m.receiveShadow = b.receiveShadow;
      m.frustumCulled = false;
      root.add(m);
    }
    for (const o of staticMeshes) o.parent.remove(o);
  })();

  // ------------------------------------------------------------------
  // 9. 光照与昼夜平滑过渡
  // ------------------------------------------------------------------
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.72);
  sun.position.set(-10, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 42;
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.85;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xfff5e2, 0xa9b588, 1.58);
  scene.add(hemi);

  scene.background = new THREE.Color(PALETTE.daySky);
  scene.fog = new THREE.Fog(0xf4ead6, 48, 120);

  const PRESET = {
    day: {
      sunColor: new THREE.Color(0xfff2d8), sunI: 2.38,
      hemiSky: new THREE.Color(0xfff6f1), hemiGround: new THREE.Color(0xe4bec8), hemiI: 1.35,
      bg: new THREE.Color(PALETTE.daySky), fog: new THREE.Color(0xf4ead6), fogNear: 34, fogFar: 51,
      shojiI: 0.55, redI: 0.35, warmI: 0.45, pointMul: 0.58,
      waterI: 0.10, waterColor: new THREE.Color(0xc5fcff),
      cloud: new THREE.Color(0xfff8ee),
      mountain: new THREE.Color(0x9fb0a9),
    },
    dusk: {
      sunColor: new THREE.Color(0xb0b2fc), sunI: 1.12,
      hemiSky: new THREE.Color(0x979aed), hemiGround: new THREE.Color(0xb682a5), hemiI: 1.38,
      bg: new THREE.Color(0x2e3565), fog: new THREE.Color(0x2e3565), fogNear: 34, fogFar: 51,
      shojiI: 1.48, redI: 2.35, warmI: 2.15, pointMul: 4.25,
      waterI: 0.18, waterColor: new THREE.Color(0xa2e8fd),
      cloud: new THREE.Color(0x8b85bf),
      mountain: new THREE.Color(0x2b3268),
    },
  };

  let lightT = 0; // 0 = day, 1 = dusk
  let lightTarget = 0;
  const cTmp = new THREE.Color();

  function applyLighting(t) {
    const a = PRESET.day, b = PRESET.dusk;
    sun.color.copy(a.sunColor).lerp(b.sunColor, t);
    sun.intensity = THREE.MathUtils.lerp(a.sunI, b.sunI, t);
    hemi.color.copy(a.hemiSky).lerp(b.hemiSky, t);
    hemi.groundColor.copy(a.hemiGround).lerp(b.hemiGround, t);
    hemi.intensity = THREE.MathUtils.lerp(a.hemiI, b.hemiI, t);
    scene.background.copy(a.bg).lerp(b.bg, t);
    if (scene.fog) {
      scene.fog.color.copy(a.fog).lerp(b.fog, t);
      scene.fog.near = THREE.MathUtils.lerp(a.fogNear, b.fogNear, t);
      scene.fog.far = THREE.MathUtils.lerp(a.fogFar, b.fogFar, t);
    }
    for (const m of windowMats) m.emissiveIntensity = THREE.MathUtils.lerp(a.shojiI, b.shojiI, t);
    M.redLantern.emissiveIntensity = THREE.MathUtils.lerp(a.redI, b.redI, t);
    M.warmLantern.emissiveIntensity = THREE.MathUtils.lerp(a.warmI, b.warmI, t);
    counterLight.intensity = 1.15 + 6.5 * t;
    for (const item of lanternLights) {
      item.light.intensity = item.scale * THREE.MathUtils.lerp(a.pointMul, b.pointMul, t);
    }
    M.water.emissiveIntensity = THREE.MathUtils.lerp(a.waterI, b.waterI, t);
    M.water.color.copy(a.waterColor).lerp(b.waterColor, t);
    for (const d of glowDecals) {
      d.mat.opacity = THREE.MathUtils.lerp(d.dayOpacity, d.duskOpacity, t);
    }
    cTmp.copy(a.cloud).lerp(b.cloud, t);
    for (const m of cloudMats) m.color.copy(cTmp);
    mountainMat.color.copy(a.mountain).lerp(b.mountain, t);
    paintSkyGradient(t);
  }
  applyLighting(0);

  function setLighting(mode, instant = false) {
    lightTarget = mode === 'dusk' ? 1 : 0;
    if (instant) {
      lightT = lightTarget;
      applyLighting(lightT);
    }
  }

  // ------------------------------------------------------------------
  // 10. 逐帧动画：蒸汽、水波、灯笼摇曳、树叶微动
  // ------------------------------------------------------------------
  function update(dt, elapsed) {
    const d = Math.min(dt, 0.1);
    moteMaterial.opacity = 0.38 + 0.6 * lightT;
    moteMaterial.size = 0.12 + 0.085 * lightT;
    seeds.forEach(([x,y,z],i) => {
      const phase = elapsed * 0.55 + i * 0.83;
      motePositions.setXYZ(i, x + Math.sin(phase) * 0.43, y + Math.cos(phase * 1.7) * 0.28, z + Math.sin(phase * 0.63) * 0.19);
    });
    motePositions.needsUpdate = true;

    // 光照过渡约 1 秒
    if (Math.abs(lightT - lightTarget) > 0.0005) {
      const step = d / 1.0;
      lightT = lightTarget > lightT
        ? Math.min(lightTarget, lightT + step)
        : Math.max(lightTarget, lightT - step);
      applyLighting(lightT);
    }

    // 蒸汽雾团：单 InstancedMesh 批渲染，缓慢上升、轻微扩散、柔和淡入淡出
    steamMat.opacity = 0.34 + 0.015 * Math.sin(elapsed * 0.8);
    for (const p of steamParticles) {
      p.life += d * p.speed;
      if (p.life >= 1) {
        p.life -= 1;
        p.ox = p.homeX + rnd(-0.18, 0.18);
        p.oz = p.homeZ + rnd(-0.16, 0.16);
        p.rise = rnd(1.15, 1.85);
        p.size = rnd(0.29, 0.41);
        p.peak = rnd(0.14, 0.20);
      }
      const l = p.life;
      const driftX = Math.sin(elapsed * 0.6 + p.phase) * 0.20 * l;
      const driftZ = Math.cos(elapsed * 0.5 + p.phase) * 0.15 * l;
      steamPos.set(p.ox + driftX, waterY + 0.10 + l * p.rise, p.oz + driftZ);
      steamSpin.setFromAxisAngle(steamZAxis, elapsed * 0.12 + p.phase);
      steamQuat.copy(camBasis.quat).multiply(steamSpin);
      const fade = Math.pow(Math.sin(Math.PI * l), 0.45);
      const s = p.size * (0.84 + l * 1.34) * fade * (p.peak / 0.17) * (p.nearSpout ? 1 : 0.72);
      steamScale.set(s * 1.15, s * 0.85, s);
      steamGroupMat.compose(steamPos, steamQuat, steamScale);
      for (let k = 0; k < p.puffs.length; k++) {
        steamInstanceMat.multiplyMatrices(steamGroupMat, p.puffs[k]);
        steamInst.setMatrixAt(p.puffStart + k, steamInstanceMat);
      }
    }
    steamInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < glints.count; i++) {
      const a = i * 2.39996, pulse = elapsed * 1.7 + i * 3.62;
      const r = Math.sqrt((i + 1) / glints.count);
      const shine = (0.5 + 0.5 * Math.sin(pulse)) ** 3;
      glint.position.set(2.08 * r * Math.sin(a) + 0.045 * Math.cos(pulse), waterY + 0.015, 1.58 * r * Math.cos(a));
      glint.scale.set(0.107 * shine, 0.032 * shine, 1);
      glint.updateMatrix();
      glints.setMatrixAt(i, glint.matrix);
    }
    glints.instanceMatrix.needsUpdate = true;
    // 水面极轻微起伏（无同心圆环）
    const wp = waterMesh.geometry.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const bx = waterBase[i * 3], bz = waterBase[i * 3 + 2];
      const y = Math.sin(bx * 1.8 + elapsed * 1.1) * 0.0032
        + Math.cos(bz * 2.1 - elapsed * 0.9) * 0.0024;
      wp.setY(i, y);
    }
    wp.needsUpdate = true;
    for (const w of waterPatches) {
      w.mesh.position.x = w.ox + Math.sin(elapsed * 0.35 + w.phase) * 0.12;
      w.mesh.position.z = w.oz + Math.cos(elapsed * 0.28 + w.phase) * 0.10;
      w.mat.opacity = w.baseOpacity * (0.75 + 0.25 * Math.sin(elapsed * 0.8 + w.phase));
    }
    for (const pt of petals) {
      pt.mesh.position.x = pt.ox + Math.sin(elapsed * 0.42 + pt.phase) * 0.14;
      pt.mesh.position.z = pt.oz + Math.cos(elapsed * 0.36 + pt.phase) * 0.11;
      pt.mesh.rotation.z = pt.phase + elapsed * 0.12;
    }

    // 灯笼轻微摇曳
    for (const s of swayList) {
      s.pivot.rotation.z = Math.sin(elapsed * 1.45 + s.phase) * s.amp;
      s.pivot.rotation.x = Math.cos(elapsed * 1.10 + s.phase) * s.amp * 0.7;
    }

    // 树叶/灌木微动
    for (const f of foliageList) {
      f.node.rotation.z = Math.sin(elapsed * 0.85 + f.phase) * f.amp;
      f.node.rotation.x = Math.cos(elapsed * 0.65 + f.phase) * f.amp * 0.6;
    }
  }

  return {
    kiosk,
    setLighting,
    update,
    lanternLights: lanternLights.map((item) => item.light),
    windowMats,
    waterMesh,
    groundGroup,
  };
}
