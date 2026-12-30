// Shared contact shadows soften the seam where a prop meets the counter or path.
import * as THREE from 'three';

let penumbra;
export function contact(parent, x, y, z, width, depth, opacity = 0.45) {
  if (!penumbra) {
    const pixels = new Uint8Array(64 * 64 * 4).fill(255);
    for (let i = 0; i < 64 * 64; i++) {
      const r = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
      pixels[4 * i + 3] = Math.round(255 * Math.max(0, 1 - r * r) ** 3);
    }
    penumbra = new THREE.DataTexture(pixels, 64, 64);
    penumbra.magFilter = THREE.LinearFilter;
    penumbra.needsUpdate = true;
  }
  const mat = new THREE.MeshBasicMaterial({
    color: 0x4a201b, transparent: true, depthWrite: false, opacity,
    map: penumbra, fog: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}
