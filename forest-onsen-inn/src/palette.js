// 概念图锁定色板与统一低模材质工厂
import * as THREE from 'three';

export const PALETTE = {
  cream: 0xf6ebd7,
  creamLight: 0xfbf4e6,
  wood: 0xc9905b,
  woodLight: 0xdcb083,
  woodDark: 0x8f5e3b,
  roof: 0x5d646e,
  roofDark: 0x474e57,
  sage: 0x8da86f,
  moss: 0x6e8b58,
  grass: 0x9bb276,
  grassDark: 0x7d9961,
  terracotta: 0xc96e4c,
  lantern: 0xd94f3d,
  water: 0x7ccbc4,
  waterDeep: 0x4fa8a5,
  stone: 0x9c9b92,
  stoneLight: 0xbcb9ae,
  stoneDark: 0x747770,
  duskSky: 0x2e3565,
  daySky: 0xd9d3be,
  teaGreen: 0x7fae62,
  teaBlack: 0xa45632,
  nori: 0x374b3b,
  rice: 0xf7f1e4,
  yuzu: 0xf3c93f,
  towel: 0xf4ecdc,
  towelSmall: 0xf0e5d0,
  soup: 0xb98b5e,
  bucket: 0xc88d54,
  bamboo: 0xcba76a,
  glow: 0xffc477,
};

// 共享材质缓存：哑光陶土质感（高粗糙度、无金属高光）
const cache = new Map();

export function matte(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.94,
    metalness: opts.metalness ?? 0.0,
    flatShading: opts.flatShading ?? true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true,
  });
  cache.set(key, m);
  return m;
}

export function glowMat(color, intensity = 1.2) {
  return matte(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.85 });
}

// 给所有 Mesh 开启柔和投影
export function shadowify(object, cast = true, receive = true) {
  object.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return object;
}
