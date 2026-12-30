// 共享空间坐标、镜头与玩法常量（所有模块必须以此为准）
import * as THREE from 'three';

export const ASPECT = 9 / 16;

const guestSpot = new THREE.Vector3(0.86, 0, 4.13);
export const ANCHORS = {
  inn: { x: 0.52, y: 0, z: -6.45, width: 4.6, depth: 3.4, height: 3.4 },
  pool: { x: -0.35, y: 0, z: 0.5, rx: 2.55, rz: 1.85 },
  kiosk: { x: guestSpot.x, z: guestSpot.z + 0.74, width: 4.0, depth: 3.72, counterY: 1.02 },
  guestSpot,
  traySpot: new THREE.Vector3(guestSpot.x, 1.12, guestSpot.z + 3.80),
  cameraLookAt: new THREE.Vector3(-0.28, 1.35, -0.45),
  cameraOffset: new THREE.Vector3(-5.5, 22.1, 25.75),
  cameraFov: 26,
  counterLookAt: new THREE.Vector3(guestSpot.x, 1.12, guestSpot.z + 1.33),
  counterScale: 0.56,
  counterZoomSeconds: 1.65,
  counterOffset: new THREE.Vector3(0, 10.9, 11.65),
};

// 两侧是轮换的客人，靠后的位置留给常驻水豚。
export const POOL_SEATS = [
  new THREE.Vector3(-1.54, 0, 0.78),
  new THREE.Vector3(0.86, 0, -0.11),
  new THREE.Vector3(-0.58, 0, -0.38),
];

export const IDLE_WALK_POINTS = [
  new THREE.Vector3(-3.88, 0, 3.52),
  new THREE.Vector3(-4.28, 0, 5.68),
  new THREE.Vector3(-3.92, 0, 6.46),
  new THREE.Vector3(-3.45, 0, 4.82),
];

export const GAMEPLAY = {
  idleLeaveMs: 75000,
  orderBaseItems: 2,
  maxOrderItems: 4,
  coinsPerOrder: 5,
  hintLevels: 3,
};

// 物品定义（id / 英文 / 中文仅作开发参照 / 货架区域）
export const ITEM_DEFS = [
  { id: 'greenTea',   en: 'green tea',      zh: '抹茶',   group: 'drink' },
  { id: 'blackTea',   en: 'black tea',      zh: '红茶',   group: 'drink' },
  { id: 'riceBall',   en: 'rice ball',      zh: '饭团',   group: 'food' },
  { id: 'misoSoup',   en: 'miso soup',      zh: '味噌汤', group: 'food' },
  { id: 'bigTowel',   en: 'big towel',      zh: '大毛巾', group: 'towel' },
  { id: 'smallTowel', en: 'small towel',    zh: '小毛巾', group: 'towel' },
  { id: 'bathBucket', en: 'wooden bucket',  zh: '木浴桶', group: 'bath' },
  { id: 'yuzu',       en: 'yuzu',           zh: '柚子',   group: 'bath' },
];

export const SPECIES = ['capybara', 'bear', 'rabbit', 'fox', 'deer'];
export const STICKER_VARIANTS = 3;

export const SPECIES_LABEL = {
  capybara: 'Capybara', bear: 'Bear', rabbit: 'Bunny', fox: 'Fox', deer: 'Deer',
};
