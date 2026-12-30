// Guest animation and ambient courtyard movement.
import * as THREE from 'three';
import { ANCHORS, IDLE_WALK_POINTS } from './config.js';
import { createAnimal } from './animal-models.js';

export { createAnimal };

function smooth(current, target, k) {
  return current + (target - current) * k;
}

export function animateAnimal(group, state = 'idle', t = 0, dt = 0.016) {
  const parts = group && group.userData && group.userData.parts;
  if (!parts) return;

  t = Number.isFinite(t) ? t : 0;
  dt = Number.isFinite(dt) ? dt : 0.016;
  const { head, body, leftArm, rightArm, leftEar, rightEar, tail, rig,
    leftLeg, rightLeg, eyes } = parts;
  const a = group.userData.anim || (group.userData.anim = {
    rigY: 0, rigZ: 0, bodyX: 0, bodyZ: 0,
    lArmX: 0, rArmX: 0, lArmZ: -0.10, rArmZ: 0.10,
    legX: 0, headX: 0, headY: 0, headZ: 0, earZ: 0, tailZ: 0,
  });
  const step = Math.min(Math.max(dt, 0.001), 0.1);
  const k = 1 - Math.exp(-step * 11);
  const kFast = 1 - Math.exp(-step * 22);
  const phase = (group.userData.animPhase ??=
    ((group.userData.species || 'bear').length * 0.7
      + (Number.isFinite(group.position.x) ? group.position.x + 5 : 5) * 0.3));
  const sink = (group.userData.bathSink || 0) + (state === 'bath' ? 0.10 : 0);
  const baseY = -sink;
  const breathe = Math.sin(t * 2.1 + phase);

  let rigY = baseY + 0.008 * breathe;
  let rigZ = 0;
  let bodyX = 0;
  let bodyZ = 0;
  let lArmX = 0, rArmX = 0;
  let lArmZ = -0.10, rArmZ = 0.10;
  let legX = 0;
  let headX = 0.025 * Math.sin(t * 1.4 + phase);
  let headY = 0.05 * Math.sin(t * 0.7 + phase);
  let headZ = 0.02 * Math.sin(t * 0.9 + phase);
  let earZ = 0.035 * Math.sin(t * 2.3 + phase);
  let tailZ = 0.10 * Math.sin(t * 2.5 + phase);

  switch (state) {
    case 'walk': {
      const w = t * 7.2 + phase;
      rigY = baseY + 0.045 * Math.abs(Math.sin(w));
      rigZ = 0.05 * Math.sin(w);
      lArmX = 0.42 * Math.sin(w);
      rArmX = -0.42 * Math.sin(w);
      lArmZ = -0.16;
      rArmZ = 0.16;
      legX = 0.57 * Math.sin(w);
      headX = -0.03 + 0.025 * Math.sin(w * 2);
      tailZ = 0.22 * Math.sin(w * 1.2);
      break;
    }
    case 'sit': {
      rigY = baseY - 0.075;
      lArmX = -0.22;
      rArmX = -0.22;
      lArmZ = -0.18;
      rArmZ = 0.18;
      legX = -0.85;
      headX = 0.04 + 0.025 * Math.sin(t * 1.3 + phase);
      break;
    }
    case 'bath': {
      rigY = baseY - 0.02;
      lArmZ = -0.42;
      rArmZ = 0.42;
      lArmX = -0.14;
      rArmX = -0.14;
      headX = -0.06 + 0.02 * Math.sin(t * 1.3 + phase);
      headZ = 0.045 * Math.sin(t * 0.8 + phase);
      break;
    }
    case 'talk': {
      // 英语播报时：头部节奏性上下点头 + 右手小幅抬起，孩子能一眼认出说话的客人
      const beat = t * 5.4 + phase;
      headX = 0.014 + 0.065 * Math.sin(beat);
      headY = 0.06 * Math.sin(t * 1.6 + phase);
      headZ = 0.035 * Math.sin(beat * 0.5);
      rArmZ = 0.78 + 0.24 * Math.sin(beat + 0.6);
      rArmX = -0.16;
      lArmZ = -0.14 - 0.04 * Math.sin(beat * 0.5);
      bodyX = 0.035;
      rigY = baseY + 0.012 * Math.abs(Math.sin(beat * 0.5));
      earZ = 0.07 * Math.sin(beat * 0.8);
      tailZ = 0.16 * Math.sin(beat * 0.7);
      break;
    }
    case 'wave': {
      // 绕肩部抬高过肩并大幅左右挥手
      const w = t * 9.0 + phase;
      rArmZ = 2.18 + 0.78 * Math.sin(w);
      rArmX = -0.22;
      lArmZ = -0.16;
      rigY = baseY + 0.022 * Math.abs(Math.sin(w * 0.5));
      bodyZ = -0.05 + 0.04 * Math.sin(w * 0.5);
      headZ = -0.10 + 0.05 * Math.sin(w * 0.5);
      headX = -0.03;
      earZ = 0.11 * Math.sin(w * 0.7);
      tailZ = 0.24 * Math.sin(w * 0.6);
      break;
    }
    case 'happy': {
      // 每个周期轻跳两次 + 双臂欢快上扬
      const c = ((t + phase) % 1.6 + 1.6) % 1.6;
      let hop = 0;
      if (c < 0.36) hop = Math.sin(Math.PI * c / 0.36);
      else if (c >= 0.50 && c < 0.86) hop = Math.sin(Math.PI * (c - 0.50) / 0.36);
      const cheer = Math.sin(t * 11 + phase);
      const longEars = group.userData.species === 'rabbit';
      rigY = baseY + hop * (longEars ? 0.07 : 0.145) + 0.01 * breathe;
      lArmZ = -2.30 - 0.24 * cheer;
      rArmZ = 2.30 + 0.24 * cheer;
      lArmX = -0.18;
      rArmX = -0.18;
      bodyZ = 0.07 * Math.sin(t * 5.5 + phase);
      headX = -0.10 * hop;
      headZ = 0.10 * Math.sin(t * 7 + phase);
      // Long ears fan out during a hop, clearing the wooden awning.
      earZ = (longEars ? 0.38 + 0.22 * hop : 0) + 0.13 * cheer;
      tailZ = 0.34 * Math.sin(t * 10 + phase);
      break;
    }
    case 'leave': {
      // 更明显的挥手告别 + 轻快摆动
      const w = t * 7.4 + phase;
      rArmZ = 2.10 + 0.80 * Math.sin(w);
      rArmX = -0.20;
      rigZ = 0.065 * Math.sin(t * 3.2 + phase);
      rigY = baseY + 0.03 * Math.abs(Math.sin(t * 3.2 + phase));
      lArmX = 0.22 * Math.sin(t * 3.2 + phase);
      headZ = -0.08;
      headY = 0.10 * Math.sin(t * 1.8 + phase);
      earZ = 0.09 * Math.sin(w * 0.8);
      tailZ = 0.22 * Math.sin(w * 0.7);
      break;
    }
    default: {
      bodyZ = 0.012 * Math.sin(t * 1.1 + phase);
      lArmZ = -0.11 + 0.03 * Math.sin(t * 1.7 + phase);
      rArmZ = 0.11 - 0.03 * Math.sin(t * 1.7 + phase);
      headX = 0.04 * Math.sin(t * 1.4 + phase);
      break;
    }
  }

  a.rigY = smooth(a.rigY, rigY, kFast);
  a.rigZ = smooth(a.rigZ, rigZ, k);
  a.bodyX = smooth(a.bodyX, bodyX, k);
  a.bodyZ = smooth(a.bodyZ, bodyZ, k);
  a.lArmX = smooth(a.lArmX, lArmX, k);
  a.rArmX = smooth(a.rArmX, rArmX, k);
  a.lArmZ = smooth(a.lArmZ, lArmZ, k);
  a.rArmZ = smooth(a.rArmZ, rArmZ, k);
  a.legX = smooth(a.legX, legX, k);
  a.headX = smooth(a.headX, headX, k);
  a.headY = smooth(a.headY, headY, k);
  a.headZ = smooth(a.headZ, headZ, k);
  a.earZ = smooth(a.earZ, earZ, k);
  a.tailZ = smooth(a.tailZ, tailZ, k);

  rig.position.y = a.rigY;
  rig.rotation.z = a.rigZ;
  body.rotation.set(a.bodyX, 0, a.bodyZ);
  body.scale.set(1 + 0.012 * breathe, 1 + 0.016 * breathe, 1 + 0.012 * breathe);
  leftArm.rotation.set(a.lArmX, 0, a.lArmZ);
  rightArm.rotation.set(a.rArmX, 0, a.rArmZ);
  if (leftLeg) leftLeg.rotation.x = -a.legX;
  if (rightLeg) rightLeg.rotation.x = a.legX;
  head.rotation.set(a.headX - (group.userData.lookUp ?? 0.25), a.headY, a.headZ);

  const baseEar = group.userData.baseEarZ || { left: 0, right: 0 };
  leftEar.rotation.z = baseEar.left + a.earZ;
  rightEar.rotation.z = baseEar.right - a.earZ;
  tail.rotation.y = a.tailZ;

  // 柔和眨眼：约每 3.6 秒一次短促闭眼
  const blinkPhase = (t + phase * 1.3) % 3.6;
  const blink = blinkPhase < 0.14 ? Math.sin(Math.PI * blinkPhase / 0.14) : 0;
  if (eyes) {
    for (const eye of eyes) {
      const smile = state === 'happy' || (state === 'bath' && (t + phase) % 5.5 < 1.65);
      eye.visible = !smile;
      eye.userData.closed.visible = smile;
      eye.scale.y = 1 - 0.91 * blink;
    }
  }
}

// 闭合庭院安全巡游路径：原始 IDLE_WALK_POINTS 右半环会穿过温泉围石、客人站位、
// 备餐亭与前沿货架；保留其前庭参考点，改在池前开阔草坪完成无遮挡闭环。
export function createAmbientAnimals(scene) {
  const path = IDLE_WALK_POINTS;
  const pool = ANCHORS.pool;
  const guestSpot = ANCHORS.guestSpot;
  // 温泉石沿外扩椭圆、客人安全圈与亭子/货架整体禁区
  const POOL_RX = pool.rx + 1.50;
  const POOL_RZ = pool.rz + 1.45;
  const GUEST_CLEAR = 0.98;
  const SHELF_BOX = { minX: 1.05, maxX: 4.95, minZ: 2.05, maxZ: 6.25 };
  const BOUND = { minX: -4.25, maxX: 4.45, minZ: -1.60, maxZ: 8.15 };

  function keepSafe(out) {
    const dx = out.x - pool.x;
    const dz = out.z - pool.z;
    const e = Math.hypot(dx / POOL_RX, dz / POOL_RZ);
    if (e < 1) {
      if (e > 1e-4) {
        out.x = pool.x + dx / e;
        out.z = pool.z + dz / e;
      } else {
        out.x = pool.x;
        out.z = pool.z + POOL_RZ;
      }
    }
    const gx = out.x - guestSpot.x;
    const gz = out.z - guestSpot.z;
    const gd = Math.hypot(gx, gz);
    if (gd < GUEST_CLEAR) {
      if (gd > 1e-4) {
        out.x = guestSpot.x + gx * (GUEST_CLEAR / gd);
        out.z = guestSpot.z + gz * (GUEST_CLEAR / gd);
      } else {
        out.x = guestSpot.x - GUEST_CLEAR;
      }
    }
    if (out.x > SHELF_BOX.minX && out.x < SHELF_BOX.maxX
      && out.z > SHELF_BOX.minZ && out.z < SHELF_BOX.maxZ) {
      const dLeft = out.x - SHELF_BOX.minX;
      const dRight = SHELF_BOX.maxX - out.x;
      const dBack = out.z - SHELF_BOX.minZ;
      const dFront = SHELF_BOX.maxZ - out.z;
      const m = Math.min(dLeft, dRight, dBack, dFront);
      if (m === dLeft) out.x = SHELF_BOX.minX;
      else if (m === dRight) out.x = SHELF_BOX.maxX;
      else if (m === dBack) out.z = SHELF_BOX.minZ;
      else out.z = SHELF_BOX.maxZ;
    }
    out.x = Math.min(Math.max(out.x, BOUND.minX), BOUND.maxX);
    out.z = Math.min(Math.max(out.z, BOUND.minZ), BOUND.maxZ);
    return out;
  }

  const segLen = [];
  const cum = [0];
  for (let i = 0; i < path.length; i++) {
    const d = path[i].distanceTo(path[(i + 1) % path.length]);
    segLen.push(d);
    cum.push(cum[i] + d);
  }
  const total = cum[cum.length - 1] || 1;

  function sample(dist, lateral, out) {
    const d = ((dist % total) + total) % total;
    let i = 0;
    while (i < segLen.length - 1 && d > cum[i + 1]) i++;
    const len = segLen[i] || 1;
    const u = (d - cum[i]) / len;
    const p0 = path[i];
    const p1 = path[(i + 1) % path.length];
    out.lerpVectors(p0, p1, u);
    const nx = -(p1.z - p0.z) / len;
    const nz = (p1.x - p0.x) / len;
    out.x += nx * lateral;
    out.z += nz * lateral;
    return keepSafe(out);
  }

  const defs = [
    { species: 'fox', start: 0.20, speed: 0.52, lateral: 0.15, phase: 1.9 },
    { species: 'deer', start: 0.72, speed: 0.44, lateral: -0.05, phase: 3.3 },
  ];

  const animals = defs.map((def, idx) => {
    const g = createAnimal(def.species);
    g.userData.ambient = true;
    const dist = def.start * total;
    const pos = sample(dist, def.lateral, new THREE.Vector3());
    g.position.copy(pos);
    const ahead = sample(dist + 0.2, def.lateral, new THREE.Vector3());
    g.rotation.y = Math.atan2(ahead.x - pos.x, ahead.z - pos.z);

    const stroll = {
      dist, lateral: def.lateral, speed: def.speed, phase: def.phase,
      walkTime: 0, nextStop: 2.6 + idx * 1.1,
      pauseTimer: 0, pauseDuration: 2, pauseType: 'sniff',
      state: 'walk', target: new THREE.Vector3(),
      prevX: pos.x, prevZ: pos.z,
    };
    g.userData.stroll = stroll;
    if (scene && typeof scene.add === 'function') scene.add(g);
    return g;
  });

  function update(dt = 0.016, elapsed = 0) {
    const step = Math.min(Math.max(Number.isFinite(dt) ? dt : 0.016, 0.001), 0.1);
    const et = Number.isFinite(elapsed) ? elapsed : 0;
    for (const g of animals) {
      const s = g.userData.stroll;
      if (s.pauseTimer > 0) {
        s.pauseTimer -= step;
        if (s.pauseTimer <= 0) s.state = 'walk';
      } else {
        s.walkTime += step;
        if (s.walkTime >= s.nextStop) {
          s.walkTime = 0;
          s.nextStop = 4.0 + (Math.sin(et * 1.7 + s.phase * 5) * 0.5 + 0.5) * 3.5;
          s.pauseDuration = 1.6 + (Math.cos(et * 1.3 + s.phase * 3) * 0.5 + 0.5) * 1.4;
          s.pauseTimer = s.pauseDuration;
          s.pauseType = Math.sin(et * 0.9 + s.phase * 7) > 0 ? 'sniff' : 'stretch';
          s.state = 'idle';
        } else {
          s.dist += s.speed * step;
          s.state = 'walk';
        }
      }

      sample(s.dist, s.lateral, s.target);
      const kPos = 1 - Math.exp(-step * 5.5);
      g.position.lerp(s.target, kPos);

      const dx = g.position.x - s.prevX;
      const dz = g.position.z - s.prevZ;
      s.prevX = g.position.x;
      s.prevZ = g.position.z;
      if (dx * dx + dz * dz > 1e-6) {
        const desired = Math.atan2(dx, dz);
        let diff = desired - g.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        g.rotation.y += diff * (1 - Math.exp(-step * 6));
      }

      animateAnimal(g, s.state, et + s.phase, step);

      // 停下时的明显姿态变化：低头嗅花 / 伸懒腰
      if (s.pauseTimer > 0) {
        const p = 1 - s.pauseTimer / s.pauseDuration;
        const blend = Math.sin(Math.PI * Math.min(Math.max(p, 0), 1));
        const parts = g.userData.parts;
        if (s.pauseType === 'sniff') {
          parts.head.rotation.x += (0.80 + 0.10 * Math.sin(et * 9 + s.phase)) * blend;
          parts.head.rotation.y += 0.22 * Math.sin(et * 4.5 + s.phase) * blend;
          parts.body.rotation.x += 0.28 * blend;
          parts.rig.position.y -= 0.06 * blend;
          parts.leftEar.rotation.z += 0.12 * Math.sin(et * 11 + s.phase) * blend;
          parts.rightEar.rotation.z -= 0.12 * Math.sin(et * 11 + s.phase) * blend;
          parts.tail.rotation.y += 0.18 * Math.sin(et * 7 + s.phase) * blend;
        } else {
          parts.leftArm.rotation.z -= 2.05 * blend;
          parts.rightArm.rotation.z += 2.05 * blend;
          parts.leftArm.rotation.x -= 0.35 * blend;
          parts.rightArm.rotation.x -= 0.35 * blend;
          parts.body.rotation.x -= 0.18 * blend;
          parts.head.rotation.x -= 0.20 * blend;
          parts.rig.position.y += 0.07 * blend;
          parts.tail.rotation.y += 0.22 * Math.sin(et * 8 + s.phase) * blend;
        }
      }
    }
  }

  return { update, animals };
}
