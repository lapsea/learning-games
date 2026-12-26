/* Little Valley Builders — handcrafted clay-and-wood diorama world renderer.
 * Virtual coordinate frame: 1600 x 900. No external assets, no Math.random, no modules.
 * window.ValleyWorld = { draw(ctx, state), getAnchor(stage), getWorkZone(stage) }
 */
(function () {
  'use strict';

  var VW = 1600, VH = 900;
  var INK = '#3E3128';

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function ease(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }

  /* ---------- deterministic seeded randomness (computed once at load) ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var rng = mulberry32(20261225);
  function range(a, b) { return a + rng() * (b - a); }

  function cutY(x) {
    return 708 + 12 * Math.sin(x * 0.0052 + 0.4) + 7 * Math.sin(x * 0.0143 + 1.9);
  }

  var RIVER = [
    [596, 529, 15], [655, 550, 22], [740, 564, 24],
    [800, 586, 26], [835, 622, 28], [900, 640, 28], [1000, 650, 30],
    [1140, 662, 32], [1300, 672, 34], [1460, 678, 36], [1660, 684, 38]
  ];
  function riverAt(x) {
    if (x <= RIVER[0][0]) return { y: RIVER[0][1], half: RIVER[0][2] };
    for (var i = 1; i < RIVER.length; i++) {
      if (x <= RIVER[i][0]) {
        var a = RIVER[i - 1], b = RIVER[i];
        var t = smooth((x - a[0]) / (b[0] - a[0]));
        return { y: lerp(a[1], b[1], t), half: lerp(a[2], b[2], t) };
      }
    }
    var last = RIVER[RIVER.length - 1];
    return { y: last[1], half: last[2] };
  }

  var GRASS = [], PEBBLES = [], GRAIN = [], FLOWERS = [], DIST_TREES = [], HILL_MARKS = [];
  var TUFTS = [], CLOVER = [], MEADOW_PEBBLES = [], BANK_STONES = [], REEDS = [];
  var ROOTS = [], FOSSILS = [], POLLEN = [], PETALS = [];
  (function precompute() {
    var i;
    for (i = 0; i < 520; i++) {
      var gx = range(-10, 1610);
      var gy = range(470, cutY(gx) - 3);
      GRASS.push({ x: gx, y: gy, h: range(4, 13), lean: range(-4, 4), a: range(0.18, 0.45), tone: rng() > 0.55 ? 1 : 0 });
    }
    for (i = 0; i < 210; i++) {
      var px = range(-10, 1610);
      var py = range(cutY(px) + 55, 900);
      PEBBLES.push({ x: px, y: py, rx: range(3, 12), ry: range(2, 7), rot: range(-0.5, 0.5), tone: rng() });
    }
    for (i = 0; i < 1700; i++) {
      GRAIN.push({ x: range(0, VW), y: range(0, VH), r: range(0.5, 1.9), a: range(0.025, 0.085), dark: rng() > 0.4 });
    }
    // Wildflowers grow in friendly little clusters rather than even confetti
    for (i = 0; i < 58; i++) {
      var fx0 = range(160, 1460), fy0 = range(512, 690);
      if (fy0 > cutY(fx0) - 14) continue;
      var rv0 = riverAt(fx0);
      if (Math.abs(fy0 - rv0.y) < rv0.half + 16) continue;
      if (fx0 > 390 && fx0 < 640 && fy0 > 495 && fy0 < 612) continue;
      if (fx0 > 960 && fx0 < 1390 && fy0 > 495 && fy0 < 570) continue;
      if (fx0 > 250 && fx0 < 380 && fy0 > 620 && fy0 < 675) continue;
      var nf = 2 + Math.floor(rng() * 3), cc = Math.floor(rng() * 5);
      for (var k = 0; k < nf; k++) {
        var fx = fx0 + (k - (nf - 1) * 0.5) * 8 + range(-3, 3);
        var fy = fy0 + range(-5, 5);
        if (fy > cutY(fx) - 8) continue;
        var rvv = riverAt(fx);
        if (Math.abs(fy - rvv.y) < rvv.half + 10) continue;
        FLOWERS.push({ x: fx, y: fy, c: (cc + k) % 5, s: range(0.75, 1.25), ph: range(0, 6.28), delay: rng() * 0.72 });
      }
    }
    for (i = 0; i < 34; i++) {
      var tx = range(20, 1580);
      var base = 468 + 22 * Math.sin(tx * 0.004 + 1.1) - 58 * Math.exp(-Math.pow((tx - 1250) / 190, 2));
      DIST_TREES.push({ x: tx, y: base + range(-8, 20), s: range(0.45, 1.05), tone: rng() });
    }
    for (i = 0; i < 240; i++) {
      var hx = range(0, 1600), hy = range(370, 610);
      HILL_MARKS.push({ x: hx, y: hy, r: range(3, 10), a: range(0.05, 0.15) });
    }

    var tr = mulberry32(80811);
    // Clustered 3-5 blade grass tufts
    for (i = 0; i < 320; i++) {
      var ux = range(-10, 1610), uy = range(505, cutY(ux) - 10);
      var ur = riverAt(ux);
      if (Math.abs(uy - ur.y) < ur.half + 14) continue;
      var nb = 3 + Math.floor(tr() * 3), blades = [];
      for (var b = 0; b < nb; b++) {
        blades.push({
          dx: (b - (nb - 1) * 0.5) * 2.5 + (tr() - 0.5) * 1.4,
          h: 5 + tr() * 7.5, lean: range(-3.4, 3.4), lit: tr() > 0.52
        });
      }
      TUFTS.push({ x: ux, y: uy, blades: blades });
    }
    // Clover rosettes & warm meadow pebbles
    for (i = 0; i < 130; i++) {
      var clx = range(40, 1560), cly = range(505, cutY(clx) - 12);
      var clr = riverAt(clx);
      if (Math.abs(cly - clr.y) < clr.half + 12) continue;
      CLOVER.push({ x: clx, y: cly, s: 0.7 + tr() * 0.55, rot: tr() * 6.28 });
    }
    for (i = 0; i < 72; i++) {
      var mx = range(10, 1590), my = range(520, cutY(mx) - 8);
      var mr = riverAt(mx);
      if (Math.abs(my - mr.y) < mr.half + 10) continue;
      MEADOW_PEBBLES.push({ x: mx, y: my, rx: 2.2 + tr() * 3.6, ry: 1.3 + tr() * 1.8, tone: tr() });
    }
    // Smooth riverbank stones and reed clumps (skip dam and bridge spans)
    for (var sx = 640; sx < 1590; sx += 27) {
      if (sx > 626 && sx < 714) continue;
      if (sx > 730 && sx < 942) continue;
      for (var side = -1; side <= 1; side += 2) {
        if (tr() < 0.24) continue;
        var bsx = sx + (tr() - 0.5) * 14;
        var bsr = riverAt(bsx);
        BANK_STONES.push({
          x: bsx, y: bsr.y + side * (bsr.half + 2 + tr() * 5),
          r: 3.4 + tr() * 6.5, tone: 0.3 + tr() * 0.55
        });
        if (tr() < 0.45) {
          var rsx = bsx + side * (6 + tr() * 4);
          var rsr = riverAt(rsx);
          var nst = 3 + Math.floor(tr() * 3), stems = [];
          for (var q = 0; q < nst; q++) {
            stems.push({ dx: (q - (nst - 1) * 0.5) * 2.8, h: 11 + tr() * 13, lean: (tr() - 0.5) * 4.5, cattail: tr() > 0.58 });
          }
          REEDS.push({ x: rsx, y: rsr.y + side * (rsr.half + 6 + tr() * 4), stems: stems });
        }
      }
    }
    // Hand-carved root systems & small fossils in the cutaway
    for (i = 0; i < 28; i++) {
      var rx0 = 24 + i * 56 + (tr() - 0.5) * 24;
      ROOTS.push({ x: rx0, y: cutY(rx0) + 6 + tr() * 10, depth: 20 + tr() * 38, lean: (tr() - 0.5) * 24, branches: 2 + Math.floor(tr() * 3) });
    }
    for (i = 0; i < 7; i++) {
      var fsx = 110 + i * 220 + (tr() - 0.5) * 50;
      FOSSILS.push({ x: fsx, y: cutY(fsx) + 105 + tr() * 105, r: 5 + tr() * 4, rot: (tr() - 0.5) * 0.8 });
    }
    // Animated pollen motes & drifting finale petals
    for (i = 0; i < 18; i++) {
      POLLEN.push({ x: range(60, 1540), y: range(170, 650), s: 1.1 + tr() * 1.5, amp: 8 + tr() * 18, v: 4 + tr() * 10, ph: tr() * 6.28 });
    }
    for (i = 0; i < 14; i++) {
      PETALS.push({ x0: range(80, 1520), y0: range(240, 640), vy: 9 + tr() * 14, sway: 16 + tr() * 24, ph: tr() * 6.28, s: 2.4 + tr() * 1.8, c: i % 5, spin: 0.8 + tr() * 1.3 });
    }
  })();

  var CLOUDS = [
    { x: 140, y: 228, s: 1.05, v: 4.2, a: 0.92 },
    { x: 520, y: 198, s: 0.76, v: 2.9, a: 0.78 },
    { x: 890, y: 266, s: 1.16, v: 5.1, a: 0.86 },
    { x: 1290, y: 216, s: 0.88, v: 3.6, a: 0.82 },
    { x: 1580, y: 290, s: 0.68, v: 2.4, a: 0.7 }
  ];
  var BIRDS = [
    { x: 300, y: 275, s: 1.0, v: 13, ph: 0.4 },
    { x: 760, y: 235, s: 0.82, v: 10, ph: 2.1 },
    { x: 1110, y: 308, s: 0.92, v: 15, ph: 4.0 },
    { x: 480, y: 325, s: 0.7, v: 11, ph: 1.3 },
    { x: 1340, y: 255, s: 0.86, v: 14, ph: 5.1 },
    { x: 950, y: 335, s: 0.74, v: 12, ph: 3.2 },
    { x: 180, y: 310, s: 0.68, v: 9, ph: 0.9 },
    { x: 640, y: 210, s: 0.72, v: 16, ph: 2.7 }
  ];

  /* ---------- canvas primitives ---------- */
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function ell(g, x, y, rx, ry) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  }
  function shadow(g, x, y, rx, ry, a) {
    var R = Math.max(rx, ry);
    g.save();
    g.translate(x, y);
    g.scale(1, ry / R);
    var gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0, 'rgba(62,49,40,' + a + ')');
    gr.addColorStop(0.55, 'rgba(62,49,40,' + (a * 0.45) + ')');
    gr.addColorStop(1, 'rgba(62,49,40,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  function plank(g, x, y, w, h, col, grainCol, vertical) {
    rr(g, x, y, w, h, Math.min(3, Math.min(w, h) * 0.25));
    g.fillStyle = col;
    g.fill();
    g.strokeStyle = 'rgba(62,49,40,0.42)';
    g.lineWidth = 1.2;
    g.stroke();
    g.save();
    g.strokeStyle = grainCol || 'rgba(110,75,48,0.24)';
    g.lineWidth = 1;
    g.beginPath();
    if (vertical) {
      var vx = x + w * 0.34;
      g.moveTo(vx, y + 3); g.lineTo(vx + 1.5, y + h - 3);
      if (w > 10) { var vx2 = x + w * 0.7; g.moveTo(vx2, y + 4); g.lineTo(vx2 - 1, y + h - 4); }
    } else {
      var vy = y + h * 0.36;
      g.moveTo(x + 3, vy); g.lineTo(x + w - 3, vy + 1);
      if (h > 10) { var vy2 = y + h * 0.72; g.moveTo(x + 4, vy2); g.lineTo(x + w - 4, vy2 - 1); }
    }
    g.stroke();
    g.restore();
  }
  function stone(g, x, y, r, shade) {
    var base = shade === undefined ? 0.5 : shade;
    g.beginPath();
    for (var i = 0; i < 7; i++) {
      var a = (i / 7) * Math.PI * 2;
      var rr2 = r * (0.82 + 0.22 * Math.sin(i * 2.7 + x * 0.13));
      var px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2 * 0.72;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    var v = Math.round(120 + base * 60);
    g.fillStyle = 'rgb(' + v + ',' + Math.round(v * 0.88) + ',' + Math.round(v * 0.74) + ')';
    g.fill();
    g.strokeStyle = 'rgba(62,49,40,0.4)';
    g.lineWidth = 1.1;
    g.stroke();
    ell(g, x - r * 0.25, y - r * 0.22, r * 0.28, r * 0.14);
    g.fillStyle = 'rgba(255,248,232,0.28)';
    g.fill();
  }

  /* ---------- offscreen caches & patterns ---------- */
  var terrainSlot = { key: '', canvas: null, ctx: null, scale: 1 };
  var structSlot = { key: '', canvas: null, ctx: null, scale: 1 };
  var grainTile = null;
  var cloudSprite = null;
  var glowSprite = null;

  function makeCanvas(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function getGrainTile() {
    if (grainTile) return grainTile;
    grainTile = makeCanvas(256, 256);
    if (!grainTile) return null;
    var g = grainTile.getContext('2d');
    var r = mulberry32(77123);
    for (var i = 0; i < 2100; i++) {
      var x = r() * 256, y = r() * 256, rad = 0.4 + r() * 1.2;
      g.fillStyle = r() > 0.45
        ? 'rgba(62,49,40,' + (0.02 + r() * 0.055).toFixed(3) + ')'
        : 'rgba(255,247,225,' + (0.03 + r() * 0.07).toFixed(3) + ')';
      g.fillRect(x, y, rad, rad);
    }
    return grainTile;
  }
  function getCloudSprite() {
    if (cloudSprite) return cloudSprite;
    cloudSprite = makeCanvas(340, 150);
    if (!cloudSprite) return null;
    var g = cloudSprite.getContext('2d');
    var puffs = [[85, 95, 52], [135, 72, 60], [195, 62, 66], [252, 82, 52], [292, 100, 38], [120, 106, 44], [225, 106, 48]];
    // Cool shaded underside layer
    for (var i = 0; i < puffs.length; i++) {
      var q = puffs[i];
      var ug = g.createRadialGradient(q[0] + 6, q[1] + q[2] * 0.22, 3, q[0] + 4, q[1] + q[2] * 0.12, q[2] * 1.2);
      ug.addColorStop(0, 'rgba(220,216,204,0.72)');
      ug.addColorStop(0.65, 'rgba(232,225,210,0.52)');
      ug.addColorStop(1, 'rgba(232,225,210,0)');
      g.fillStyle = ug;
      ell(g, q[0] + 4, q[1] + q[2] * 0.12, q[2] * 1.22, q[2] * 0.86);
      g.fill();
    }
    // Warm sunlit clay-puff crowns, lit from upper-left
    for (i = 0; i < puffs.length; i++) {
      var p = puffs[i];
      var gr = g.createRadialGradient(p[0] - p[2] * 0.32, p[1] - p[2] * 0.38, 4, p[0], p[1], p[2] * 1.25);
      gr.addColorStop(0, 'rgba(255,249,232,0.96)');
      gr.addColorStop(0.55, 'rgba(250,243,225,0.86)');
      gr.addColorStop(1, 'rgba(238,232,216,0)');
      g.fillStyle = gr;
      ell(g, p[0], p[1] - 3, p[2] * 1.2, p[2] * 0.92);
      g.fill();
      ell(g, p[0] - p[2] * 0.26, p[1] - p[2] * 0.4, p[2] * 0.5, p[2] * 0.22);
      g.fillStyle = 'rgba(255,247,218,0.34)';
      g.fill();
    }
    return cloudSprite;
  }
  function getGlowSprite() {
    if (glowSprite) return glowSprite;
    glowSprite = makeCanvas(256, 256);
    if (!glowSprite) return null;
    var g = glowSprite.getContext('2d');
    var gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,231,160,1)');
    gr.addColorStop(0.55, 'rgba(255,231,160,0.42)');
    gr.addColorStop(1, 'rgba(255,231,160,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return glowSprite;
  }
  function drawGrain(g) {
    var tile = getGrainTile();
    if (!tile) return;
    var pat = g.createPattern(tile, 'repeat');
    if (!pat) return;
    g.save();
    g.globalAlpha = 0.75;
    g.fillStyle = pat;
    g.fillRect(0, 0, VW, VH);
    g.restore();
  }
  function drawVignette(g) {
    var gr = g.createRadialGradient(800, 420, 260, 800, 450, 1010);
    gr.addColorStop(0, 'rgba(62,49,40,0)');
    gr.addColorStop(0.72, 'rgba(62,49,40,0.035)');
    gr.addColorStop(1, 'rgba(62,49,40,0.2)');
    g.fillStyle = gr;
    g.fillRect(0, 0, VW, VH);
  }

  /* ---------- terrain cache (sky, hills, meadow, riverbed, soil cutaway) ---------- */
  function riverPolygon(g, x0, x1, pad) {
    var step = 16, x;
    g.beginPath();
    for (x = x0; x <= x1; x += step) {
      var r = riverAt(x);
      if (x === x0) g.moveTo(x, r.y - r.half - pad);
      else g.lineTo(x, r.y - r.half - pad);
    }
    var endR = riverAt(x1);
    g.lineTo(x1, endR.y - endR.half - pad);
    for (x = x1; x >= x0; x -= step) {
      var r2 = riverAt(x);
      g.lineTo(x, r2.y + r2.half + pad);
    }
    var startR = riverAt(x0);
    g.lineTo(x0, startR.y + startR.half + pad);
    g.closePath();
  }

  function drawTerrain(g) {
    // Sky: cream -> soft blue, warm morning sun upper-left
    var sky = g.createLinearGradient(0, 0, 0, 460);
    sky.addColorStop(0, '#F6EEDC');
    sky.addColorStop(0.42, '#EBEBDC');
    sky.addColorStop(1, '#BFDDE8');
    g.fillStyle = sky;
    g.fillRect(0, 0, VW, 470);

    var sun = g.createRadialGradient(248, 142, 12, 248, 142, 520);
    sun.addColorStop(0, 'rgba(255,247,218,0.98)');
    sun.addColorStop(0.24, 'rgba(255,242,198,0.62)');
    sun.addColorStop(0.62, 'rgba(255,238,192,0.2)');
    sun.addColorStop(1, 'rgba(255,238,192,0)');
    g.fillStyle = sun;
    g.fillRect(-220, -240, 1020, 820);

    // Diagonal warm morning sunbeam wash from upper-left
    g.save();
    var beam = g.createLinearGradient(60, 0, 1240, 900);
    beam.addColorStop(0, 'rgba(255,247,218,0.14)');
    beam.addColorStop(0.42, 'rgba(255,246,218,0.05)');
    beam.addColorStop(1, 'rgba(255,246,218,0)');
    g.fillStyle = beam;
    g.fillRect(0, 0, VW, VH);
    g.restore();
    var disc = g.createRadialGradient(248, 142, 2, 248, 142, 58);
    disc.addColorStop(0, 'rgba(255,249,228,0.92)');
    disc.addColorStop(0.68, 'rgba(255,244,206,0.48)');
    disc.addColorStop(1, 'rgba(255,244,206,0)');
    g.fillStyle = disc;
    ell(g, 248, 142, 58, 58); g.fill();

    // Distant hazy hill silhouettes
    g.beginPath();
    g.moveTo(0, 430);
    g.bezierCurveTo(160, 356, 310, 392, 470, 372);
    g.bezierCurveTo(650, 348, 760, 404, 950, 376);
    g.bezierCurveTo(1140, 346, 1320, 388, 1600, 350);
    g.lineTo(1600, 500); g.lineTo(0, 500); g.closePath();
    var h1 = g.createLinearGradient(0, 340, 0, 500);
    h1.addColorStop(0, '#C3D5CE'); h1.addColorStop(1, '#DCE4D5');
    g.fillStyle = h1; g.fill();

    g.beginPath();
    g.moveTo(0, 468);
    g.bezierCurveTo(210, 410, 370, 438, 540, 418);
    g.bezierCurveTo(720, 398, 880, 452, 1080, 420);
    g.bezierCurveTo(1280, 392, 1440, 434, 1600, 406);
    g.lineTo(1600, 560); g.lineTo(0, 560); g.closePath();
    var h2 = g.createLinearGradient(0, 400, 0, 560);
    h2.addColorStop(0, '#A9C3B4'); h2.addColorStop(1, '#C8D7BE');
    g.fillStyle = h2; g.fill();

    // Misty bands and soft sunlit rim light along distant hill crests
    var mists = [[380, 404, 420, 26, 0.13], [1020, 388, 440, 24, 0.12],
      [700, 442, 520, 30, 0.11], [1320, 422, 360, 26, 0.11]];
    for (var mi = 0; mi < mists.length; mi++) {
      var mm = mists[mi];
      var mg = g.createLinearGradient(0, mm[1] - mm[3], 0, mm[1] + mm[3]);
      mg.addColorStop(0, 'rgba(246,238,220,0)');
      mg.addColorStop(0.5, 'rgba(246,238,220,' + mm[4] + ')');
      mg.addColorStop(1, 'rgba(246,238,220,0)');
      g.fillStyle = mg;
      ell(g, mm[0], mm[1], mm[2], mm[3]); g.fill();
    }
    g.save();
    g.strokeStyle = 'rgba(255,247,218,0.42)'; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 430);
    g.bezierCurveTo(160, 356, 310, 392, 470, 372);
    g.bezierCurveTo(650, 348, 760, 404, 950, 376);
    g.bezierCurveTo(1140, 346, 1320, 388, 1600, 350);
    g.stroke();
    g.strokeStyle = 'rgba(255,247,218,0.32)'; g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(0, 468);
    g.bezierCurveTo(210, 410, 370, 438, 540, 418);
    g.bezierCurveTo(720, 398, 880, 452, 1080, 420);
    g.bezierCurveTo(1280, 392, 1440, 434, 1600, 406);
    g.stroke();
    g.restore();

    // Rolling sage far hills + windmill hill at right
    // left rolling hill
    g.beginPath();
    g.moveTo(0, 540);
    g.bezierCurveTo(130, 450, 260, 396, 420, 420);
    g.bezierCurveTo(570, 442, 680, 486, 880, 464);
    g.bezierCurveTo(1030, 448, 1130, 430, 1230, 430);
    g.bezierCurveTo(1360, 430, 1480, 470, 1600, 488);
    g.lineTo(1600, 650); g.lineTo(0, 650); g.closePath();
    var hill = g.createLinearGradient(0, 390, 0, 640);
    hill.addColorStop(0, '#9BBF82'); hill.addColorStop(0.55, '#86B365'); hill.addColorStop(1, '#6F9A56');
    g.fillStyle = hill; g.fill();

    // windmill hill bump (crest y ~ 430 at x ~ 1250)
    g.beginPath();
    g.moveTo(960, 560);
    g.bezierCurveTo(1060, 462, 1150, 418, 1250, 422);
    g.bezierCurveTo(1350, 426, 1450, 486, 1560, 560);
    g.closePath();
    var wh = g.createLinearGradient(0, 420, 0, 565);
    wh.addColorStop(0, '#A8C882'); wh.addColorStop(1, '#81AC63');
    g.fillStyle = wh; g.fill();

    // Sunlit crest rim and soft valley mist
    g.save();
    g.strokeStyle = 'rgba(255,247,218,0.36)'; g.lineWidth = 2.8; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 540);
    g.bezierCurveTo(130, 450, 260, 396, 420, 420);
    g.bezierCurveTo(570, 442, 680, 486, 880, 464);
    g.bezierCurveTo(1030, 448, 1130, 430, 1230, 430);
    g.bezierCurveTo(1360, 430, 1480, 470, 1600, 488);
    g.stroke();
    g.strokeStyle = 'rgba(255,247,218,0.3)'; g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(960, 560);
    g.bezierCurveTo(1060, 462, 1150, 418, 1250, 422);
    g.bezierCurveTo(1350, 426, 1450, 486, 1560, 560);
    g.stroke();
    g.restore();
    var lowMist = g.createLinearGradient(0, 470, 0, 525);
    lowMist.addColorStop(0, 'rgba(246,238,220,0)');
    lowMist.addColorStop(0.5, 'rgba(246,238,220,0.1)');
    lowMist.addColorStop(1, 'rgba(246,238,220,0)');
    g.fillStyle = lowMist;
    ell(g, 460, 498, 460, 28); g.fill();
    ell(g, 1210, 492, 400, 24); g.fill();

    // hazy sunlit bands & distant tree dots on far hills
    for (var i = 0; i < HILL_MARKS.length; i++) {
      var m = HILL_MARKS[i];
      g.fillStyle = m.a > 0.1 ? 'rgba(255,248,222,' + m.a + ')' : 'rgba(62,49,40,' + m.a + ')';
      ell(g, m.x, m.y, m.r * 1.6, m.r * 0.45); g.fill();
    }
    for (i = 0; i < DIST_TREES.length; i++) {
      var dt = DIST_TREES[i];
      var s = dt.s;
      g.fillStyle = 'rgba(62,49,40,0.14)';
      ell(g, dt.x + 2, dt.y + 1, 7 * s, 2.6 * s); g.fill();
      g.fillStyle = dt.tone > 0.5 ? 'rgba(101,142,86,0.72)' : 'rgba(121,158,97,0.68)';
      ell(g, dt.x, dt.y - 9 * s, 6.5 * s, 10 * s); g.fill();
      g.fillStyle = 'rgba(255,248,220,0.14)';
      ell(g, dt.x - 2 * s, dt.y - 12 * s, 3 * s, 4 * s); g.fill();
    }

    // Winding dirt lane up the windmill hill
    g.save();
    g.beginPath();
    g.moveTo(1080, 560);
    g.bezierCurveTo(1140, 520, 1180, 470, 1246, 446);
    g.lineWidth = 13;
    g.strokeStyle = 'rgba(214,188,142,0.62)';
    g.lineCap = 'round';
    g.stroke();
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(240,222,184,0.55)';
    g.stroke();
    g.restore();

    // Main valley meadow top surface
    var meadow = g.createLinearGradient(0, 470, 0, 740);
    meadow.addColorStop(0, '#A9C973');
    meadow.addColorStop(0.45, '#96BD68');
    meadow.addColorStop(1, '#7EA85B');
    g.fillStyle = meadow;
    g.beginPath();
    g.moveTo(0, 520);
    g.bezierCurveTo(240, 478, 470, 510, 720, 495);
    g.bezierCurveTo(1000, 478, 1280, 512, 1600, 490);
    g.lineTo(1600, 900); g.lineTo(0, 900); g.closePath();
    g.fill();

    // soft rolling light/shade patches on the meadow
    var patches = [[210, 600, 260, 62, 'rgba(255,248,210,0.13)'], [780, 570, 300, 70, 'rgba(255,248,210,0.10)'],
      [1320, 610, 280, 65, 'rgba(255,248,210,0.11)'], [560, 660, 310, 52, 'rgba(62,49,40,0.055)'],
      [1150, 675, 320, 46, 'rgba(62,49,40,0.05)']];
    for (i = 0; i < patches.length; i++) {
      var p = patches[i];
      g.fillStyle = p[4];
      ell(g, p[0], p[1], p[2], p[3]); g.fill();
    }

    // Gentle diagonal mowing bands (light & shadow stripes, clipped to meadow)
    g.save();
    g.beginPath();
    g.moveTo(0, 520);
    g.bezierCurveTo(240, 478, 470, 510, 720, 495);
    g.bezierCurveTo(1000, 478, 1280, 512, 1600, 490);
    g.lineTo(1600, 900); g.lineTo(0, 900); g.closePath();
    g.clip();
    for (i = -2; i < 9; i++) {
      var bx0 = i * 210;
      var c0 = i % 2 === 0 ? 'rgba(255,247,218,' : 'rgba(62,49,40,';
      var ca = i % 2 === 0 ? '0.055)' : '0.038)';
      var mb = g.createLinearGradient(bx0 - 72, 500, bx0 + 152, 560);
      mb.addColorStop(0, c0 + '0)');
      mb.addColorStop(0.34, c0 + ca);
      mb.addColorStop(0.66, c0 + ca);
      mb.addColorStop(1, c0 + '0)');
      g.fillStyle = mb;
      g.beginPath();
      g.moveTo(bx0, 470); g.lineTo(bx0 + 118, 470);
      g.lineTo(bx0 + 44, 740); g.lineTo(bx0 - 74, 740);
      g.closePath(); g.fill();
    }
    g.restore();

    // Grass blades scattered over meadow
    for (i = 0; i < GRASS.length; i++) {
      var bl = GRASS[i];
      g.strokeStyle = bl.tone ? 'rgba(70,112,56,' + bl.a + ')' : 'rgba(220,235,165,' + (bl.a + 0.12) + ')';
      g.lineWidth = 1.15;
      g.beginPath();
      g.moveTo(bl.x, bl.y);
      g.quadraticCurveTo(bl.x + bl.lean * 0.4, bl.y - bl.h * 0.6, bl.x + bl.lean, bl.y - bl.h);
      g.stroke();
    }
    // Clustered 3-5 blade tufts with soft contact shading
    g.lineCap = 'round';
    for (i = 0; i < TUFTS.length; i++) {
      var tf = TUFTS[i];
      ell(g, tf.x, tf.y + 0.8, 4.5, 1.4);
      g.fillStyle = 'rgba(62,49,40,0.08)'; g.fill();
      for (var bi = 0; bi < tf.blades.length; bi++) {
        var bd = tf.blades[bi];
        g.strokeStyle = bd.lit ? 'rgba(205,226,150,0.52)' : 'rgba(69,112,55,0.44)';
        g.lineWidth = 1.35;
        g.beginPath();
        g.moveTo(tf.x + bd.dx, tf.y);
        g.quadraticCurveTo(tf.x + bd.dx + bd.lean * 0.35, tf.y - bd.h * 0.6, tf.x + bd.dx + bd.lean, tf.y - bd.h);
        g.stroke();
      }
    }
    // Tiny clover rosettes
    for (i = 0; i < CLOVER.length; i++) {
      var cl = CLOVER[i];
      ell(g, cl.x, cl.y + 0.6, 3.4 * cl.s, 1.2 * cl.s);
      g.fillStyle = 'rgba(62,49,40,0.07)'; g.fill();
      for (var lf = 0; lf < 3; lf++) {
        var la = cl.rot + lf * 2.094;
        ell(g, cl.x + Math.cos(la) * 2.2 * cl.s, cl.y + Math.sin(la) * 1.5 * cl.s, 2.0 * cl.s, 1.6 * cl.s);
        g.fillStyle = lf === 0 ? '#8CC067' : '#6EA452';
        g.fill();
      }
    }
    // Warm scattered meadow pebbles
    for (i = 0; i < MEADOW_PEBBLES.length; i++) {
      var mp = MEADOW_PEBBLES[i];
      ell(g, mp.x + 0.8, mp.y + 0.9, mp.rx, mp.ry);
      g.fillStyle = 'rgba(62,49,40,0.1)'; g.fill();
      ell(g, mp.x, mp.y, mp.rx, mp.ry);
      g.fillStyle = mp.tone > 0.5 ? '#DCC9AB' : '#BDA88A'; g.fill();
      ell(g, mp.x - mp.rx * 0.3, mp.y - mp.ry * 0.3, mp.rx * 0.4, mp.ry * 0.35);
      g.fillStyle = 'rgba(255,247,218,0.4)'; g.fill();
    }

    // River bed (dry, boulder-jammed at stage 0; water added by feature 13)
    riverPolygon(g, 596, 1640, 8);
    g.fillStyle = 'rgba(62,49,40,0.12)'; g.fill();
    riverPolygon(g, 596, 1640, 0);
    var bed = g.createLinearGradient(0, 500, 0, 720);
    bed.addColorStop(0, '#C6AA83'); bed.addColorStop(0.55, '#AF9170'); bed.addColorStop(1, '#9B7F61');
    g.fillStyle = bed; g.fill();
    riverPolygon(g, 596, 1640, -7);
    g.fillStyle = 'rgba(110,84,60,0.28)'; g.fill();
    // dry bed pebbles
    var pr = mulberry32(4451);
    for (i = 0; i < 110; i++) {
      var bx = 605 + pr() * 1000;
      var br = riverAt(bx);
      var by = br.y + (pr() * 2 - 1) * (br.half - 5);
      stone(g, bx, by, 2.4 + pr() * 4.5, 0.25 + pr() * 0.5);
    }

    // Foreground diorama soil cutaway strata
    g.beginPath();
    g.moveTo(0, cutY(0));
    for (var cx = 16; cx <= 1600; cx += 16) g.lineTo(cx, cutY(cx));
    g.lineTo(1600, 900); g.lineTo(0, 900); g.closePath();
    var clay = g.createLinearGradient(0, 695, 0, 900);
    clay.addColorStop(0, '#C97A4B');
    clay.addColorStop(0.48, '#B46840');
    clay.addColorStop(1, '#8F5638');
    g.fillStyle = clay; g.fill();

    // dark topsoil layer
    g.beginPath();
    g.moveTo(0, cutY(0));
    for (cx = 16; cx <= 1600; cx += 16) g.lineTo(cx, cutY(cx));
    for (cx = 1600; cx >= 0; cx -= 16) g.lineTo(cx, cutY(cx) + 42);
    g.closePath();
    var top = g.createLinearGradient(0, 680, 0, 760);
    top.addColorStop(0, '#6B503A'); top.addColorStop(1, '#4E3A2C');
    g.fillStyle = top; g.fill();

    // Warm hand-carved strata seams with a soft sunlit bevel below each cut
    g.save();
    g.lineCap = 'round';
    for (var s = 0; s < 3; s++) {
      var seamY = function (x, k) {
        return cutY(x) + 48 + k * 48 + 5 * Math.sin(x * 0.011 + k * 1.7) + 2.4 * Math.sin(x * 0.027 + k * 0.9);
      };
      g.beginPath();
      for (cx = 0; cx <= 1600; cx += 20) {
        var sy = seamY(cx, s);
        if (cx === 0) g.moveTo(cx, sy); else g.lineTo(cx, sy);
      }
      g.strokeStyle = 'rgba(62,49,40,0.34)'; g.lineWidth = 2.4; g.stroke();
      g.beginPath();
      for (cx = 0; cx <= 1600; cx += 20) {
        var hy = seamY(cx, s) + 2.6;
        if (cx === 0) g.moveTo(cx, hy); else g.lineTo(cx, hy);
      }
      g.strokeStyle = 'rgba(255,240,210,0.17)'; g.lineWidth = 1.6; g.stroke();
    }
    g.restore();

    // Pebble bed stratum (#DCC9AB derived)
    g.beginPath();
    for (cx = 0; cx <= 1600; cx += 16) {
      var py0 = cutY(cx) + 136 + 4 * Math.sin(cx * 0.009);
      if (cx === 0) g.moveTo(cx, py0); else g.lineTo(cx, py0);
    }
    for (cx = 1600; cx >= 0; cx -= 16) g.lineTo(cx, cutY(cx) + 188);
    g.closePath();
    var pebBed = g.createLinearGradient(0, 840, 0, 910);
    pebBed.addColorStop(0, '#CBB494'); pebBed.addColorStop(1, '#A99076');
    g.fillStyle = pebBed; g.fill();

    // bedrock bottom
    g.beginPath();
    for (cx = 0; cx <= 1600; cx += 16) {
      var by0 = cutY(cx) + 188;
      if (cx === 0) g.moveTo(cx, by0); else g.lineTo(cx, by0);
    }
    g.lineTo(1600, 900); g.lineTo(0, 900); g.closePath();
    var rock = g.createLinearGradient(0, 860, 0, 900);
    rock.addColorStop(0, '#7A6556'); rock.addColorStop(1, '#5C4D43');
    g.fillStyle = rock; g.fill();

    // Embedded roots descending from the grass lip into clay
    g.save();
    g.lineCap = 'round';
    for (i = 0; i < ROOTS.length; i++) {
      var rt = ROOTS[i];
      var ex = rt.x + rt.lean, ey = rt.y + rt.depth;
      g.strokeStyle = 'rgba(78,56,40,0.42)'; g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(rt.x, rt.y);
      g.quadraticCurveTo(rt.x + rt.lean * 0.25, rt.y + rt.depth * 0.55, ex, ey);
      g.stroke();
      for (var rb = 1; rb <= rt.branches; rb++) {
        var t0 = rb / (rt.branches + 1);
        var px = rt.x + rt.lean * t0 * 0.8, py = rt.y + rt.depth * t0;
        var dir = rb % 2 ? -1 : 1;
        g.strokeStyle = 'rgba(78,56,40,0.3)'; g.lineWidth = 1.15;
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo(px + dir * 6, py + 5, px + dir * (9 + rb * 2), py + 11 + rb * 2);
        g.stroke();
      }
    }
    g.restore();
    // Tiny fossils & shell spirals in the lower strata
    for (i = 0; i < FOSSILS.length; i++) {
      var fo = FOSSILS[i];
      g.save();
      g.translate(fo.x, fo.y); g.rotate(fo.rot);
      ell(g, 0, 0, fo.r * 1.25, fo.r * 0.8);
      g.fillStyle = 'rgba(246,234,208,0.22)'; g.fill();
      g.strokeStyle = 'rgba(62,49,40,0.32)'; g.lineWidth = 1.3;
      g.beginPath();
      for (var sp = 0; sp < 18; sp++) {
        var ang = sp * 0.55, rad = 0.4 + sp * (fo.r * 0.055);
        var fx2 = Math.cos(ang) * rad, fy2 = Math.sin(ang) * rad * 0.7;
        if (sp === 0) g.moveTo(fx2, fy2); else g.lineTo(fx2, fy2);
      }
      g.stroke();
      g.restore();
    }
    // strata pebbles with contact shadow & lit top face
    for (i = 0; i < PEBBLES.length; i++) {
      var p = PEBBLES[i];
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      ell(g, 1, 1.2, p.rx, p.ry);
      g.fillStyle = 'rgba(62,49,40,0.13)'; g.fill();
      ell(g, 0, 0, p.rx, p.ry);
      g.fillStyle = p.tone > 0.6 ? '#DCC9AB' : (p.tone > 0.3 ? '#9D8168' : '#C99A76');
      g.fill();
      g.strokeStyle = 'rgba(62,49,40,0.28)';
      g.lineWidth = 1;
      g.stroke();
      ell(g, -p.rx * 0.25, -p.ry * 0.3, p.rx * 0.36, p.ry * 0.3);
      g.fillStyle = 'rgba(255,247,218,0.34)';
      g.fill();
      g.restore();
    }
    for (i = 0; i < 90; i++) {
      var rx0 = (i * 173 + 41) % 1600;
      var ry0 = cutY(rx0) + 8 + ((i * 67) % 30);
      g.strokeStyle = 'rgba(48,35,26,0.34)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(rx0, ry0);
      g.quadraticCurveTo(rx0 + 5, ry0 + 6, rx0 + ((i % 3) - 1) * 9, ry0 + 13);
      g.stroke();
    }

    // cut edge lip: shadow underneath + lush grass overhang
    g.beginPath();
    g.moveTo(0, cutY(0) + 2);
    for (cx = 16; cx <= 1600; cx += 16) g.lineTo(cx, cutY(cx) + 2);
    for (cx = 1600; cx >= 0; cx -= 16) g.lineTo(cx, cutY(cx) + 10);
    g.closePath();
    g.fillStyle = 'rgba(48,35,26,0.32)'; g.fill();

    g.beginPath();
    g.moveTo(0, cutY(0) - 7);
    for (cx = 16; cx <= 1600; cx += 16) g.lineTo(cx, cutY(cx) - 7);
    for (cx = 1600; cx >= 0; cx -= 16) g.lineTo(cx, cutY(cx) + 3);
    g.closePath();
    var lip = g.createLinearGradient(0, 690, 0, 725);
    lip.addColorStop(0, '#A9C973'); lip.addColorStop(1, '#6E9952');
    g.fillStyle = lip; g.fill();
    // soft rim highlight along the hand-carved grass lip
    g.strokeStyle = 'rgba(255,247,218,0.34)'; g.lineWidth = 2;
    g.beginPath();
    for (cx = 0; cx <= 1600; cx += 16) {
      if (cx === 0) g.moveTo(cx, cutY(cx) - 6.5); else g.lineTo(cx, cutY(cx) - 6.5);
    }
    g.stroke();

    var er = mulberry32(9091);
    for (cx = 4; cx < 1600; cx += 7) {
      var ey = cutY(cx) - 5;
      var eh = 7 + er() * 12;
      g.strokeStyle = er() > 0.5 ? '#6F9A55' : '#89B563';
      g.lineWidth = 1.5 + er() * 1.2;
      g.beginPath();
      g.moveTo(cx, ey + 5);
      g.quadraticCurveTo(cx + (er() - 0.5) * 5, ey - eh * 0.5, cx + (er() - 0.5) * 10, ey - eh);
      g.stroke();
    }
    drawGrain(g);
    drawVignette(g);
  }

  /* ---------- cumulative feature painters (p = 0..1 progress) ---------- */
  function drawRocksAndLog(g, t) {
    // Jammed river boulders persist until story 13 clears them
    var jr = mulberry32(31337);
    for (var i = 0; i < 9; i++) {
      var bx = 625 + i * 64 + (jr() - 0.5) * 28;
      var rv = riverAt(bx);
      var by = rv.y + (jr() - 0.5) * rv.half * 0.9;
      var r = 10 + jr() * 12;
      shadow(g, bx + 3, by + r * 0.5, r * 1.1, r * 0.5, 0.22);
      stone(g, bx, by, r, 0.35 + jr() * 0.5);
    }
  }

  function feature1(g, p) {
    // Bulldozer clears boulders & fallen log, grades flat dirt pad
    var e = ease(p);
    // graded pad grows left -> right
    var pw = 330 * e;
    if (pw > 1) {
      var pad = g.createLinearGradient(0, 596, 0, 642);
      pad.addColorStop(0, '#D6B78B'); pad.addColorStop(1, '#BE9A6E');
      rr(g, 372, 600, pw, 38, 10);
      g.fillStyle = pad; g.fill();
      g.strokeStyle = 'rgba(62,49,40,0.22)'; g.lineWidth = 1.2; g.stroke();
      g.save();
      g.strokeStyle = 'rgba(160,124,86,0.35)'; g.lineWidth = 1.4;
      for (var k = 0; k < 4; k++) {
        var ly = 609 + k * 8;
        g.beginPath(); g.moveTo(380, ly); g.lineTo(372 + pw - 10, ly + 1); g.stroke();
      }
      g.restore();
    }
    // rocks pushed from plot toward right edge
    var stones = [[426, 616, 13], [478, 624, 11], [532, 610, 15], [566, 628, 9]];
    for (var i = 0; i < stones.length; i++) {
      var s = stones[i];
      var sx = lerp(s[0], 690 + i * 13, e);
      var sy = lerp(s[1], 624 + (i % 2) * 5, e);
      var sr = s[2] * (1 - 0.35 * e);
      shadow(g, sx + 2, sy + sr * 0.55, sr * 1.1, sr * 0.45, 0.22);
      stone(g, sx, sy, sr, 0.45);
    }
    // fallen log rolled to the left
    var lx = lerp(508, 312, e), ly = lerp(632, 646, e);
    shadow(g, lx, ly + 5, 42, 9, 0.24);
    g.save();
    g.translate(lx, ly); g.rotate(lerp(0.08, -0.04, e));
    plank(g, -40, -9, 80, 18, '#8E623F', 'rgba(62,49,40,0.28)', false);
    ell(g, -40, 0, 5, 9); g.fillStyle = '#C79A6B'; g.fill();
    g.strokeStyle = 'rgba(62,49,40,0.45)'; g.lineWidth = 1; g.stroke();
    ell(g, -40, 0, 2.3, 4); g.fillStyle = '#A97C50'; g.fill();
    g.restore();
  }

  function feature2(g, p) {
    var e = ease(p);
    // foundation pit with beveled earthen walls
    var x = 424, y = 578, w = 184, h = 46 * e;
    if (h < 2) return;
    shadow(g, x + w * 0.5, y + h + 4, w * 0.56, 12, 0.2);
    rr(g, x, y, w, h + 8, 5);
    g.fillStyle = '#B68D62'; g.fill();
    var pit = g.createLinearGradient(0, y, 0, y + h);
    pit.addColorStop(0, '#4E3729'); pit.addColorStop(1, '#6E4E38');
    rr(g, x + 7, y + 5, w - 14, h - 1, 3);
    g.fillStyle = pit; g.fill();
    g.strokeStyle = 'rgba(62,49,40,0.5)'; g.lineWidth = 1.4; g.stroke();
    // soil strata in pit wall
    g.fillStyle = 'rgba(201,122,75,0.55)';
    g.fillRect(x + 8, y + h * 0.48, w - 16, 3);
    // excavated dirt rim
    ell(g, x - 6, y + 10, 16 * e, 7 * e); g.fillStyle = '#C79A6B'; g.fill();
    ell(g, x + w + 8, y + 10, 18 * e, 7 * e); g.fillStyle = '#C79A6B'; g.fill();
    // small pond basin to the left (fills with water at story 13)
    var prx = 312, pry = 646, pr = 48 * e;
    if (pr > 3) {
      ell(g, prx, pry, pr * 1.35, pr * 0.55);
      g.fillStyle = '#B5926C'; g.fill();
      ell(g, prx, pry, pr * 1.08, pr * 0.4);
      g.fillStyle = '#6E543E'; g.fill();
    }
  }

  function dirtMound(g, cx, cy, w, h, col) {
    shadow(g, cx, cy + 3, w * 0.56, h * 0.25, 0.25);
    g.beginPath();
    g.moveTo(cx - w * 0.5, cy);
    g.bezierCurveTo(cx - w * 0.36, cy - h * 0.85, cx - w * 0.08, cy - h, cx + w * 0.06, cy - h * 0.92);
    g.bezierCurveTo(cx + w * 0.32, cy - h * 0.76, cx + w * 0.44, cy - h * 0.25, cx + w * 0.5, cy);
    g.closePath();
    var gr = g.createLinearGradient(cx - w * 0.3, cy - h, cx + w * 0.3, cy);
    gr.addColorStop(0, '#D9B083'); gr.addColorStop(0.55, col || '#C28A5A'); gr.addColorStop(1, '#9E6A42');
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(62,49,40,0.28)'; g.lineWidth = 1.2; g.stroke();
    // scoop ridges & pebbles
    g.strokeStyle = 'rgba(120,78,48,0.32)'; g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(cx - w * 0.28, cy - h * 0.3); g.quadraticCurveTo(cx, cy - h * 0.55, cx + w * 0.28, cy - h * 0.2);
    g.stroke();
    stone(g, cx - w * 0.18, cy - h * 0.35, 4, 0.45);
    stone(g, cx + w * 0.2, cy - h * 0.28, 3, 0.5);
  }

  function feature3(g, p) {
    // Haul dirt away: cover previous pile footprint, shrink mound
    var cover = g.createLinearGradient(0, 585, 0, 650);
    cover.addColorStop(0, '#96BD68'); cover.addColorStop(1, '#7EA85B');
    ell(g, 700, 619, 92, 34);
    g.fillStyle = cover; g.fill();
    // gravel patch left behind
    ell(g, 700, 628, 44, 9); g.fillStyle = 'rgba(190,154,110,0.55)'; g.fill();
    var e = ease(p);
    var w = lerp(120, 42, e), h = lerp(54, 17, e);
    dirtMound(g, 700, 624, w, h);
    // a few scattered clods on the haul track
    for (var i = 0; i < 5; i++) {
      stone(g, 745 + i * 28, 628 + (i % 2) * 4, 3 + (i % 3), 0.5);
    }
  }

  function feature4(g, p) {
    // Crane lifts & places big timber beam
    var e = ease(p);
    var by = lerp(368, 496, e);
    shadow(g, 518, 592, 100, 12, 0.1 + 0.16 * e);
    // temporary trestle posts
    plank(g, 430, 548, 14, 52, '#A97B4F');
    plank(g, 598, 548, 14, 52, '#A97B4F');
    plank(g, 518 - 95, by, 190, 22, '#C08E59', 'rgba(90,58,34,0.32)', false);
    // iron brackets & bolt heads
    g.fillStyle = '#6D6B66';
    rr(g, 445, by - 2, 10, 26, 2); g.fill();
    rr(g, 581, by - 2, 10, 26, 2); g.fill();
    g.fillStyle = '#D7C8A8';
    ell(g, 450, by + 11, 2, 2); g.fill();
    ell(g, 586, by + 11, 2, 2); g.fill();
    if (p < 0.99) {
      g.strokeStyle = 'rgba(62,49,40,0.5)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(450, by - 2); g.lineTo(450, 350); g.moveTo(586, by - 2); g.lineTo(586, 350); g.stroke();
      g.fillStyle = '#E8732A';
      rr(g, 446, 344, 8, 10, 2); g.fill(); rr(g, 582, 344, 8, 10, 2); g.fill();
    }
  }

  function feature5(g, p) {
    // Dressed stone foundation rises left to right
    var e = ease(p);
    var w = 198 * e;
    if (w < 2) return;
    shadow(g, 424 + w * 0.5, 608, w * 0.55, 10, 0.25);
    var gr = g.createLinearGradient(0, 578, 0, 626);
    gr.addColorStop(0, '#E9E2D0'); gr.addColorStop(0.52, '#D4CBB8'); gr.addColorStop(1, '#B6AA96');
    rr(g, 416, 578, w, 48, 5);
    g.fillStyle = gr; g.fill();
    g.save();
    rr(g, 416, 578, w, 48, 5); g.clip();
    g.strokeStyle = 'rgba(62,49,40,0.34)'; g.lineWidth = 1.3;
    for (var row = 1; row < 3; row++) {
      var sy = 578 + row * 16;
      g.beginPath(); g.moveTo(416, sy); g.lineTo(416 + w, sy); g.stroke();
    }
    for (row = 0; row < 3; row++) {
      for (var col = 0; col < 6; col++) {
        var vx = 416 + col * 38 + (row % 2) * 19;
        g.beginPath(); g.moveTo(vx, 578 + row * 16); g.lineTo(vx, 578 + (row + 1) * 16); g.stroke();
        if ((row + col) % 3 === 0 && vx + 24 < 416 + w) {
          g.fillStyle = 'rgba(125,160,92,0.28)';
          ell(g, vx + 24, 578 + row * 16 + 15, 6, 2); g.fill();
        }
      }
    }
    g.strokeStyle = 'rgba(255,247,218,0.55)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(419, 581); g.lineTo(416 + w - 4, 581); g.stroke();
    g.restore();
    rr(g, 416, 578, w, 48, 5);
    g.strokeStyle = 'rgba(62,49,40,0.42)'; g.lineWidth = 1.6; g.stroke();
  }

  function cottageWallsPainted(g, x, y, w, h, sweep) {
    // unfinished timber wall base
    plank(g, x, y, w, h, '#C69A68', 'rgba(92,60,36,0.3)', false);
    g.strokeStyle = 'rgba(62,49,40,0.45)'; g.lineWidth = 1.4;
    for (var i = 1; i < 5; i++) {
      g.beginPath(); g.moveTo(x + i * (w / 5), y); g.lineTo(x + i * (w / 5), y + h); g.stroke();
    }
    if (sweep <= 0) return;
    g.save();
    g.beginPath(); g.rect(x, y, w * clamp(sweep, 0, 1), h); g.clip();
    var gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#FFF5DC'); gr.addColorStop(0.55, '#FBEBD0'); gr.addColorStop(1, '#EAD5AD');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    // subtle plaster grain
    g.fillStyle = 'rgba(196,156,108,0.14)';
    for (var k = 0; k < 26; k++) {
      var px = x + ((k * 37) % w), py = y + ((k * 23) % h);
      ell(g, px, py, 4 + (k % 3), 2); g.fill();
    }
    // warm ochre base trim
    g.fillStyle = '#E0B26D';
    g.fillRect(x, y + h - 10, w, 10);
    g.restore();
    if (sweep < 1) {
      // paint roller gleam at sweep edge
      g.strokeStyle = 'rgba(255,252,232,0.85)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x + w * sweep, y + 1); g.lineTo(x + w * sweep, y + h - 1); g.stroke();
    }
  }

  function cottageDetails(g, alpha) {
    if (alpha <= 0) return;
    g.save();
    g.globalAlpha = alpha;
    // Wooden door frame, raised panels and tiny brass knob
    plank(g, 488, 530, 42, 62, '#C69A68', 'rgba(92,60,36,0.28)', true);
    rr(g, 492, 534, 34, 56, 5);
    var dg = g.createLinearGradient(490, 534, 526, 590);
    dg.addColorStop(0, '#C86B4B'); dg.addColorStop(0.55, '#B75A3E'); dg.addColorStop(1, '#8E402C');
    g.fillStyle = dg; g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
    g.strokeStyle = 'rgba(255,232,190,0.35)'; g.lineWidth = 1.2;
    rr(g, 497, 539, 24, 20, 2); g.stroke();
    rr(g, 497, 563, 24, 21, 2); g.stroke();
    g.strokeStyle = 'rgba(62,49,40,0.28)';
    rr(g, 498, 540, 24, 20, 2); g.stroke();
    rr(g, 498, 564, 24, 21, 2); g.stroke();
    g.fillStyle = '#F2B632'; ell(g, 517, 564, 2.8, 2.8); g.fill();
    g.fillStyle = '#8E623F'; ell(g, 517, 564, 1, 1); g.fill();
    // Windows: warm interior glow, diagonal glass sheen & flower boxes
    var wins = [[440, 528, 32, 32], [548, 528, 32, 32]];
    for (var i = 0; i < wins.length; i++) {
      var w = wins[i];
      rr(g, w[0] - 4, w[1] - 4, w[2] + 8, w[3] + 8, 3);
      g.fillStyle = '#F7E9CC'; g.fill();
      g.strokeStyle = '#C9A574'; g.lineWidth = 1.6; g.stroke();
      var wg = g.createLinearGradient(w[0], w[1], w[0] + w[2], w[1] + w[3]);
      wg.addColorStop(0, '#B5DDE3'); wg.addColorStop(0.55, '#C4DFD6'); wg.addColorStop(1, '#F7DA9C');
      rr(g, w[0], w[1], w[2], w[3], 2); g.fillStyle = wg; g.fill();
      g.save();
      rr(g, w[0], w[1], w[2], w[3], 2); g.clip();
      g.fillStyle = 'rgba(255,250,235,0.44)';
      g.beginPath();
      g.moveTo(w[0] + 4, w[1]); g.lineTo(w[0] + 15, w[1]);
      g.lineTo(w[0] + 2, w[1] + 18); g.lineTo(w[0], w[1] + 9);
      g.closePath(); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(62,49,40,0.55)'; g.lineWidth = 1.3; g.stroke();
      g.beginPath();
      g.moveTo(w[0] + w[2] * 0.5, w[1]); g.lineTo(w[0] + w[2] * 0.5, w[1] + w[3]);
      g.moveTo(w[0], w[1] + w[3] * 0.5); g.lineTo(w[0] + w[2], w[1] + w[3] * 0.5);
      g.stroke();
      // wooden flower box with leaves and blossoms
      shadow(g, w[0] + w[2] * 0.5, w[1] + w[3] + 9, w[2] * 0.58, 3, 0.16);
      plank(g, w[0] - 5, w[1] + w[3] + 1, w[2] + 10, 9, '#A66B46');
      g.strokeStyle = 'rgba(255,235,196,0.35)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(w[0] - 2, w[1] + w[3] + 3); g.lineTo(w[0] + w[2] + 2, w[1] + w[3] + 3); g.stroke();
      g.fillStyle = '#6E9E4F';
      ell(g, w[0] + 4, w[1] + w[3] - 1, 4, 2.2); g.fill();
      ell(g, w[0] + 17, w[1] + w[3] - 2, 4, 2.4); g.fill();
      ell(g, w[0] + 28, w[1] + w[3] - 1, 4, 2.2); g.fill();
      var fc = ['#E8732A', '#F2B632', '#D96A7A'];
      for (var k = 0; k < 3; k++) {
        g.fillStyle = fc[(i + k) % 3];
        ell(g, w[0] + 6 + k * 10, w[1] + w[3] - 3 - (k % 2) * 2, 3.1, 3.1); g.fill();
        g.fillStyle = '#FFF3C9'; ell(g, w[0] + 5.4 + k * 10, w[1] + w[3] - 4 - (k % 2) * 2, 1.1, 1.1); g.fill();
      }
    }
    // Brick-coursed chimney with cap
    plank(g, 566, 458, 16, 34, '#C97A4B', 'rgba(92,60,36,0.28)', true);
    g.strokeStyle = 'rgba(128,62,42,0.42)'; g.lineWidth = 1;
    for (var br = 0; br < 4; br++) {
      g.beginPath(); g.moveTo(566, 464 + br * 7); g.lineTo(582, 464 + br * 7); g.stroke();
    }
    g.fillStyle = '#8E5B3C'; rr(g, 562, 454, 24, 6, 2); g.fill();
    g.strokeStyle = 'rgba(62,49,40,0.42)'; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = '#D08A5E'; rr(g, 562, 452, 24, 3, 1); g.fill();
    // warm doorway step with contact shadow
    shadow(g, 509, 597, 28, 4, 0.2);
    plank(g, 484, 588, 50, 7, '#C9A276');
    g.restore();
  }

  function feature6(g, p) {
    var e = ease(p);
    var top = lerp(590, 496, e);
    var h = 590 - top;
    if (h < 2) return;
    shadow(g, 515, 592, 108, 13, 0.2);
    // corner posts & studs
    var xs = [425, 467, 509, 551, 595];
    for (var i = 0; i < xs.length; i++) {
      plank(g, xs[i], top, 13, h + 4, i === 0 || i === 4 ? '#A9784A' : '#C4935E', null, true);
    }
    plank(g, 420, top, 184, 12, '#B58352');
    plank(g, 420, lerp(588, 542, e), 184, 10, '#B58352');
    // diagonal cross brace
    if (e > 0.6) {
      g.save();
      g.globalAlpha = clamp((e - 0.6) * 2.5, 0, 1);
      g.strokeStyle = '#A9784A'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(438, 584); g.lineTo(470, 546); g.stroke();
      g.beginPath(); g.moveTo(588, 584); g.lineTo(555, 546); g.stroke();
      g.restore();
    }
    // nail dots
    g.fillStyle = '#5E5248';
    for (i = 0; i < xs.length; i++) {
      ell(g, xs[i] + 6, top + 6, 1.6, 1.6); g.fill();
      ell(g, xs[i] + 6, 586, 1.6, 1.6); g.fill();
    }
  }

  function feature7(g, p, isActive) {
    var e = ease(p);
    // stack of freshly cut roof planks beside the cottage (only while sawing)
    if (isActive) {
      var n = Math.floor(1 + e * 5);
      for (var i = 0; i < n; i++) {
        plank(g, 352 + (i % 2) * 3, 622 - i * 6, 74 - i * 3, 6, i % 2 ? '#C99661' : '#D3A470');
      }
      g.fillStyle = 'rgba(240,210,150,0.65)';
      for (i = 0; i < 12; i++) {
        var sx = 346 + ((i * 17) % 84), sy = 626 + ((i * 7) % 12);
        ell(g, sx, sy, 2.2, 1.2); g.fill();
      }
    }
    // rafters appear on top of the cottage frame
    if (e > 0.35) {
      g.save();
      g.globalAlpha = clamp((e - 0.35) * 1.6, 0, 1);
      g.strokeStyle = '#B58352'; g.lineWidth = 10; g.lineCap = 'round';
      g.beginPath(); g.moveTo(412, 502); g.lineTo(515, 454); g.lineTo(618, 502); g.stroke();
      g.strokeStyle = 'rgba(62,49,40,0.35)'; g.lineWidth = 1.2; g.stroke();
      g.restore();
    }
  }

  function feature8(g, p, isActive) {
    var e = ease(p);
    // upper gable frame & ridge beam
    g.save();
    g.globalAlpha = clamp(e * 1.4, 0, 1);
    plank(g, 495, lerp(495, 450, e), 40, 10, '#C08E59');
    g.strokeStyle = '#B58352'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(426, 498); g.lineTo(515, lerp(498, 452, e)); g.lineTo(604, 498);
    g.stroke();
    // king post & collar tie
    if (e > 0.45) {
      plank(g, 510, 462, 10, 36, '#C99661', null, true);
      plank(g, 468, 478, 94, 7, '#C99661');
    }
    g.restore();
    // wooden ladder leaning at the left wall (only while reaching high)
    if (isActive) {
      g.save();
      g.globalAlpha = clamp(e * 1.6, 0, 1);
      g.translate(402, 594); g.rotate(0.22);
      plank(g, -12, -104, 6, 108, '#C99661', null, true);
      plank(g, 8, -104, 6, 108, '#C99661', null, true);
      for (var i = 0; i < 6; i++) plank(g, -10, -96 + i * 17, 24, 5, '#D6A875');
      g.restore();
    }
  }

  function feature9(g, p) {
    var e = ease(p);
    var dy = -(1 - e) * 105;
    g.save();
    g.translate(0, dy);
    // short hoist line fading up into the sky as the roof settles onto the cottage
    if (p < 0.98) {
      var topY = 438 - (60 + (1 - e) * 50);
      g.save();
      g.globalAlpha = clamp((0.98 - p) * 3.5, 0, 0.9);
      var rope = g.createLinearGradient(0, topY, 0, 432);
      rope.addColorStop(0, 'rgba(110,82,64,0)');
      rope.addColorStop(0.45, 'rgba(110,82,64,0.72)');
      rope.addColorStop(1, 'rgba(110,82,64,0.95)');
      g.strokeStyle = rope; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(515, topY); g.lineTo(515, 434); g.stroke();
      g.fillStyle = '#8E623F';
      rr(g, 508, 430, 14, 10, 3); g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
      g.restore();
    }
    shadow(g, 515, 502, 114, 12, 0.22 * e);
    // solid terracotta gable roof
    g.beginPath();
    g.moveTo(398, 505); g.lineTo(515, 438); g.lineTo(632, 505); g.closePath();
    var rgr = g.createLinearGradient(0, 438, 0, 508);
    rgr.addColorStop(0, '#E5805E'); rgr.addColorStop(0.55, '#D25C42'); rgr.addColorStop(1, '#B84932');
    g.fillStyle = rgr; g.fill();
    g.save();
    g.clip();
    // Lit left half & shaded right half for 3/4 miniature depth
    g.beginPath(); g.moveTo(515, 438); g.lineTo(515, 505); g.lineTo(398, 505); g.closePath();
    g.fillStyle = 'rgba(255,244,206,0.13)'; g.fill();
    g.beginPath(); g.moveTo(515, 438); g.lineTo(632, 505); g.lineTo(515, 505); g.closePath();
    g.fillStyle = 'rgba(120,45,30,0.16)'; g.fill();
    // Overlapping terracotta tile rows with light/dark alternation
    for (var row = 0; row < 8; row++) {
      var yy = 446 + row * 8.5;
      var half = (yy - 438) * (117 / 67);
      if (half < 4) continue;
      var count = Math.max(2, Math.floor(half * 2 / 16));
      for (var j = 0; j < count; j++) {
        var tx = 515 - half + (j + 0.5) * (half * 2 / count);
        g.beginPath();
        g.moveTo(tx - 8, yy - 3); g.quadraticCurveTo(tx, yy + 6, tx + 8, yy - 3); g.closePath();
        g.fillStyle = (row + j) % 2 === 0 ? 'rgba(232,128,95,0.5)' : 'rgba(168,64,44,0.38)';
        g.fill();
        g.beginPath();
        g.moveTo(tx - 8, yy); g.quadraticCurveTo(tx, yy + 6, tx + 8, yy);
        g.strokeStyle = 'rgba(128,48,32,0.48)'; g.lineWidth = 1.4; g.stroke();
        g.beginPath();
        g.moveTo(tx - 6, yy - 2); g.quadraticCurveTo(tx, yy + 2, tx + 6, yy - 2);
        g.strokeStyle = 'rgba(255,224,188,0.46)'; g.lineWidth = 1; g.stroke();
      }
    }
    g.restore();
    g.beginPath();
    g.moveTo(398, 505); g.lineTo(515, 438); g.lineTo(632, 505); g.closePath();
    g.strokeStyle = INK; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke();
    // warm eave fascia with underside shadow
    plank(g, 392, 501, 246, 9, '#A66B46', null, true);
    g.strokeStyle = 'rgba(62,49,40,0.32)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(395, 510); g.lineTo(635, 510); g.stroke();
    // rounded ridge cap tiles
    g.strokeStyle = '#9E3F2C'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(503, 440); g.lineTo(527, 440); g.stroke();
    g.strokeStyle = 'rgba(255,220,186,0.45)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(505, 437); g.lineTo(525, 437); g.stroke();
    g.restore();
  }

  function feature10(g, p) {
    // Warm paint sweeps across the cottage walls
    cottageWallsPainted(g, 425, 500, 180, 90, p);
    cottageDetails(g, clamp((p - 0.35) * 1.8, 0, 1));
    // soft sunlit glow on finished cottage
    if (p > 0.8) {
      var gl = g.createRadialGradient(515, 540, 10, 515, 540, 140);
      gl.addColorStop(0, 'rgba(255,232,170,0.16)'); gl.addColorStop(1, 'rgba(255,232,170,0)');
      g.fillStyle = gl; ell(g, 515, 540, 140, 110); g.fill();
    }
  }

  function bridgeDeck(g, x0, x1, y, p) {
    var e = ease(p), w = (x1 - x0) * e;
    if (w < 4) return;
    var arch = function (x) { return -14 * Math.sin(Math.PI * clamp((x - x0) / (x1 - x0), 0, 1)) * e; };
    // Stone abutments with contact shadows & moss
    shadow(g, x0 + 6, y + 30, 16, 5, 0.24);
    shadow(g, x1 - 6, y + 30, 16, 5, 0.24);
    stone(g, x0 + 6, y + 22, 12, 0.5);
    stone(g, x1 - 6, y + 22, 12, 0.5);
    stone(g, x0 + 14, y + 27, 7, 0.42);
    stone(g, x1 - 14, y + 27, 7, 0.42);
    g.fillStyle = 'rgba(125,160,92,0.42)';
    ell(g, x0 + 4, y + 24, 4, 2); g.fill();
    ell(g, x1 - 8, y + 25, 4, 2); g.fill();
    shadow(g, x0 + w * 0.5, y + 36, w * 0.52, 12, 0.26);
    // Thick arched under-beam
    g.save();
    g.strokeStyle = '#8C5E3C'; g.lineWidth = 16; g.lineCap = 'round';
    g.beginPath();
    for (var x = x0; x <= x0 + w; x += 8) {
      var yy = y + 12 + arch(x);
      if (x === x0) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
    g.strokeStyle = 'rgba(62,49,40,0.35)'; g.lineWidth = 1.6;
    g.beginPath();
    for (x = x0; x <= x0 + w; x += 8) {
      var uy = y + 19 + arch(x);
      if (x === x0) g.moveTo(x, uy); else g.lineTo(x, uy);
    }
    g.stroke();
    // Individual deck planks with seams, lit top edge & wooden peg heads
    var n = Math.max(2, Math.floor(w / 13));
    for (var i = 0; i < n; i++) {
      var px = x0 + i * (w / n), pw = Math.min(13, w / n - 1);
      plank(g, px, y + arch(px), pw, 16, i % 2 ? '#C7945F' : '#D9AC78');
      g.fillStyle = '#6E4A30';
      ell(g, px + pw * 0.5, y + arch(px) + 4, 1.2, 1.2); g.fill();
      ell(g, px + pw * 0.5, y + arch(px) + 12, 1.2, 1.2); g.fill();
    }
    // Handrail posts first (behind rails), then double arched rails
    for (i = 0; i <= n; i += 2) {
      var qx = x0 + i * (w / n), qy = y + arch(qx);
      plank(g, qx, qy - 26, 7, 43, '#9B6741', null, true);
      g.fillStyle = '#D7A16B'; ell(g, qx + 3.5, qy - 27, 3, 2); g.fill();
    }
    g.strokeStyle = '#A97247'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath();
    for (x = x0; x <= x0 + w; x += 8) {
      var ry = y - 22 + arch(x);
      if (x === x0) g.moveTo(x, ry); else g.lineTo(x, ry);
    }
    g.stroke();
    g.strokeStyle = 'rgba(255,232,190,0.38)'; g.lineWidth = 1.6;
    g.beginPath();
    for (x = x0; x <= x0 + w; x += 8) {
      var ry2 = y - 24 + arch(x);
      if (x === x0) g.moveTo(x, ry2); else g.lineTo(x, ry2);
    }
    g.stroke();
    g.strokeStyle = '#B58352'; g.lineWidth = 4;
    g.beginPath();
    for (x = x0; x <= x0 + w; x += 8) {
      var my = y - 8 + arch(x);
      if (x === x0) g.moveTo(x, my); else g.lineTo(x, my);
    }
    g.stroke();
    g.restore();
  }

  function feature11(g, p) {
    bridgeDeck(g, 744, 926, 582, p);
  }

  function feature12(g, p) {
    var e = ease(p);
    var cx = 655, cy = 552;
    shadow(g, cx + 3, cy + 24, 50, 12, 0.26);
    // Stacked mossy stone dam wall rising progressively
    var rows = Math.max(1, Math.round(4 * e));
    for (var r = 0; r < rows; r++) {
      var yy = cy + 18 - r * 10;
      var cols = 5 - (r % 2);
      for (var c = 0; c < cols; c++) {
        var xx = cx - 36 + c * 17 + (r % 2) * 8;
        stone(g, xx, yy, 8.8, 0.32 + ((r + c) % 3) * 0.16);
        // moss tucked between the stone seams
        if ((r + c) % 2 === 0) {
          g.fillStyle = 'rgba(112,148,86,0.48)';
          ell(g, xx + 6, yy + 4, 4.2, 1.7); g.fill();
        }
      }
    }
    // Timber sluice gate with iron band & lift handle
    var gh = 28 * e + 2;
    plank(g, cx - 8, cy - 20 * e, 16, gh, '#8E5D3B', 'rgba(62,49,40,0.3)', true);
    g.fillStyle = '#6D6B66';
    rr(g, cx - 9, cy - 20 * e + gh * 0.35, 18, 3, 1); g.fill();
    if (e > 0.5) {
      g.strokeStyle = '#6D6B66'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(cx, cy - 20 * e + 2); g.lineTo(cx, cy - 20 * e - 10); g.stroke();
      ell(g, cx, cy - 20 * e - 11, 3, 2); g.stroke();
    }
    // Water wheel mount bracket (blades animated in overlay)
    if (p > 0.45) {
      plank(g, 668, 556, 7, 20, '#7B5438', null, true);
      g.fillStyle = '#6D6B66'; ell(g, 681, 570, 2.6, 2.6); g.fill();
    }
  }

  function waterShape(g, x0, x1) {
    if (x1 - x0 < 4) return;
    var step = 16, x;
    g.beginPath();
    for (x = x0; x <= x1; x += step) {
      var r = riverAt(x);
      if (x === x0) g.moveTo(x, r.y - r.half); else g.lineTo(x, r.y - r.half);
    }
    var er = riverAt(x1);
    g.lineTo(x1, er.y - er.half);
    for (x = x1; x >= x0; x -= step) {
      var r2 = riverAt(x);
      g.lineTo(x, r2.y + r2.half);
    }
    var sr = riverAt(x0);
    g.lineTo(x0, sr.y + sr.half);
    g.closePath();
  }

  function feature13(g, p) {
    var e = ease(p);
    var x1 = 596 + 1064 * e;
    // clear boulders shrink with progress
    var jr = mulberry32(31337);
    for (var i = 0; i < 9; i++) {
      var bx = 625 + i * 64 + (jr() - 0.5) * 28;
      var rv = riverAt(bx);
      var by = rv.y + (jr() - 0.5) * rv.half * 0.9;
      var rad = 10 + jr() * 12;
      var shrink = clamp(1 - e * 1.4 + i * 0.03, 0, 1);
      if (shrink > 0.05 && bx < x1 + 30) stone(g, bx, by, rad * shrink, 0.45);
    }
    // flowing clear blue water with a rounded foamy advancing wave front
    if (x1 > 602) {
      var endX = Math.min(1660, x1);
      var endR = riverAt(endX);
      g.save();
      waterShape(g, 596, endX);
      var wg = g.createLinearGradient(0, 500, 0, 720);
      wg.addColorStop(0, '#6AB8BC'); wg.addColorStop(0.45, '#4B9EA8'); wg.addColorStop(1, '#356F79');
      g.fillStyle = wg; g.fill();
      // rounded crest instead of a vertical hard cut
      ell(g, endX, endR.y, Math.min(22, endR.half * 0.85), endR.half);
      g.fill();
      // Lighter shallow center current with soft banks on both shores
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(181,226,223,0.26)'; g.lineWidth = 15;
      g.beginPath();
      for (var x = 600; x <= endX; x += 20) {
        var r = riverAt(x);
        if (x === 600) g.moveTo(x, r.y - 2); else g.lineTo(x, r.y - 2);
      }
      g.stroke();
      g.strokeStyle = 'rgba(53,111,121,0.42)'; g.lineWidth = 7;
      for (var side = -1; side <= 1; side += 2) {
        g.beginPath();
        for (x = 596; x <= endX; x += 20) {
          var rs = riverAt(x);
          var by = rs.y + side * (rs.half - 4);
          if (x === 596) g.moveTo(x, by); else g.lineTo(x, by);
        }
        g.stroke();
      }
      // Shoreline ambient occlusion + foam rim
      g.strokeStyle = 'rgba(45,104,110,0.4)'; g.lineWidth = 3;
      g.beginPath();
      for (x = 596; x <= endX; x += 20) {
        var rt = riverAt(x);
        if (x === 596) g.moveTo(x, rt.y - rt.half + 2); else g.lineTo(x, rt.y - rt.half + 2);
      }
      g.stroke();
      g.strokeStyle = 'rgba(247,250,240,0.48)'; g.lineWidth = 2.2;
      g.beginPath();
      for (x = 596; x <= endX; x += 20) {
        var rb = riverAt(x);
        if (x === 596) g.moveTo(x, rb.y + rb.half - 3); else g.lineTo(x, rb.y + rb.half - 3);
      }
      g.stroke();
      if (endX < 1620) {
        // Layered foamy advancing wave head & spray droplets
        g.strokeStyle = 'rgba(247,250,240,0.88)'; g.lineWidth = 3.2;
        g.beginPath();
        g.ellipse(endX, endR.y, Math.min(20, endR.half * 0.78), endR.half - 2, 0, -Math.PI * 0.45, Math.PI * 0.45);
        g.stroke();
        g.fillStyle = 'rgba(247,250,240,0.82)';
        ell(g, endX + 6, endR.y - endR.half * 0.4, 9, 3.5); g.fill();
        ell(g, endX + 2, endR.y + endR.half * 0.45, 11, 3); g.fill();
        ell(g, endX + 18, endR.y - 4, 5, 3); g.fill();
        ell(g, endX + 24, endR.y - endR.half * 0.25, 2.6, 2.2); g.fill();
        ell(g, endX + 14, endR.y + endR.half * 0.72, 2.8, 2); g.fill();
      }
      g.restore();
      // rounded boulder spring at the river source
      stone(g, 598, 528, 13, 0.52);
      stone(g, 610, 542, 9, 0.42);
    }
    // pond basin fills with water too
    if (e > 0.3) {
      g.save();
      g.globalAlpha = clamp((e - 0.3) * 1.5, 0, 1);
      ell(g, 312, 646, 50, 19);
      g.fillStyle = '#5CA7AE'; g.fill();
      ell(g, 304, 641, 22, 6);
      g.fillStyle = 'rgba(230,248,242,0.35)'; g.fill();
      g.restore();
    }
  }

  function feature14(g, p) {
    var e = ease(p);
    var x = 980, y = 508, w = 390, h = 52;
    var cx0 = x + w * 0.5, cy0 = y + h * 0.55, rx0 = w * 0.54, ry0 = h * 0.62;
    shadow(g, cx0 + 3, cy0 + ry0 + 3, rx0 * 0.98, ry0 * 0.28, 0.2);
    // Neat oval plowed field
    var soil = g.createLinearGradient(0, y, 0, y + h);
    soil.addColorStop(0, '#D2955F'); soil.addColorStop(0.55, '#C98A58'); soil.addColorStop(1, '#9E5E39');
    ell(g, cx0, cy0, rx0, ry0);
    g.fillStyle = soil; g.fill();
    // Curved furrow ridges clipped inside the oval
    g.save();
    ell(g, cx0, cy0, rx0 - 2, ry0 - 2); g.clip();
    var n = 7;
    for (var i = 0; i < n; i++) {
      var fy = y + 7 + i * 7.6;
      var fw = w * clamp((e - i * 0.025) * 1.18, 0, 1);
      if (fw < 6) continue;
      var curve = function (xx) { return fy - 6 * Math.sin(Math.PI * clamp((xx - x) / w, 0, 1)); };
      g.strokeStyle = 'rgba(122,74,44,0.65)'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath();
      for (var fx = x + 6; fx <= x + fw - 6; fx += 16) {
        var fyy = curve(fx) + 1.6;
        if (fx === x + 6) g.moveTo(fx, fyy); else g.lineTo(fx, fyy);
      }
      g.stroke();
      g.strokeStyle = 'rgba(235,194,150,0.72)'; g.lineWidth = 1.9;
      g.beginPath();
      for (fx = x + 6; fx <= x + fw - 6; fx += 16) {
        var hy = curve(fx) - 1.4;
        if (fx === x + 6) g.moveTo(fx, hy); else g.lineTo(fx, hy);
      }
      g.stroke();
    }
    // plowed clods with tiny shadows
    for (i = 0; i < 24; i++) {
      var clx = x + 14 + ((i * 53) % 360) * e;
      var cly = y + 6 + ((i * 19) % 48);
      ell(g, clx + 1, cly + 1, 2.8, 1.8); g.fillStyle = 'rgba(62,49,40,0.16)'; g.fill();
      ell(g, clx, cly, 2.6, 1.7); g.fillStyle = '#8A5232'; g.fill();
    }
    g.restore();
    ell(g, cx0, cy0, rx0, ry0);
    g.strokeStyle = 'rgba(62,49,40,0.3)'; g.lineWidth = 1.5; g.stroke();
    // sunlit upper-left rim of the raised bed
    g.strokeStyle = 'rgba(255,240,205,0.3)'; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(cx0, cy0, rx0 - 2, ry0 - 2, 0, Math.PI * 1.08, Math.PI * 1.65); g.stroke();
  }

  function cropRowPoints() {
    var pts = [];
    for (var row = 0; row < 6; row++) {
      var yy = 518 + row * 8;
      for (var col = 0; col < 12; col++) {
        var xx = 1000 + col * 31 + (row % 2) * 10;
        pts.push({ x: xx, y: yy, row: row, col: col, d: ((col * 7 + row * 3) % 13) / 13 });
      }
    }
    return pts;
  }
  var CROPS = cropRowPoints();

  function feature15(g, p) {
    var e = ease(p);
    for (var i = 0; i < CROPS.length; i++) {
      var c = CROPS[i];
      var a = clamp((e - c.d * 0.55) * 3, 0, 1);
      if (a <= 0) continue;
      g.save();
      g.globalAlpha = a;
      ell(g, c.x, c.y, 3.4, 1.8);
      g.fillStyle = '#6A3F26'; g.fill();
      ell(g, c.x - 1, c.y - 1, 1.4, 0.8);
      g.fillStyle = '#E3C48E'; g.fill();
      g.restore();
    }
  }

  function feature16(g, p) {
    var e = ease(p);
    for (var i = 0; i < CROPS.length; i++) {
      var c = CROPS[i];
      var a = clamp((e - c.d * 0.6) * 2.6, 0, 1);
      if (a <= 0) continue;
      var size = 0.8 + ((c.col * 3 + c.row * 5) % 7) * 0.08;
      var h = (7 + (c.col % 3) * 2.4) * size * a;
      g.save();
      g.globalAlpha = a;
      ell(g, c.x, c.y + 0.8, 2.6, 1.1); g.fillStyle = 'rgba(62,49,40,0.12)'; g.fill();
      g.strokeStyle = '#5F9A48'; g.lineWidth = 1.9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(c.x, c.y); g.quadraticCurveTo(c.x + 1.2, c.y - h * 0.6, c.x + 0.4, c.y - h); g.stroke();
      ell(g, c.x - 3.2 * size, c.y - h * 0.72, 3.3 * size, 1.7 * size);
      g.fillStyle = '#7FB45A'; g.fill();
      ell(g, c.x + 3.2 * size, c.y - h * 0.8, 3.4 * size, 1.8 * size);
      g.fillStyle = '#A9D074'; g.fill();
      g.strokeStyle = 'rgba(255,247,218,0.32)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(c.x + 1.5 * size, c.y - h * 0.84); g.lineTo(c.x + 4.6 * size, c.y - h * 0.86); g.stroke();
      g.restore();
    }
    // gentle watering droplets arcing over the sprouts
    if (e > 0.15 && e < 0.98) {
      var da = Math.sin(clamp((e - 0.15) / 0.83, 0, 1) * Math.PI) * 0.62;
      g.fillStyle = 'rgba(181,221,227,' + da.toFixed(3) + ')';
      for (i = 0; i < 16; i++) {
        var c2 = CROPS[(i * 7) % CROPS.length];
        ell(g, c2.x + 2, c2.y - 12 - (i % 3) * 5, 1.5, 2.4); g.fill();
      }
    }
  }

  function appleTree(g, x, y, s, p) {
    var e = ease(p);
    if (e <= 0.01) return;
    shadow(g, x + 5 * s, y + 4, 30 * s * e, 8 * s * e, 0.24);
    var th = 46 * s * e;
    plank(g, x - 5 * s, y - th, 10 * s, th + 2, '#8E603C', 'rgba(62,49,40,0.3)', true);
    // Bark lines & sunlit trunk edge
    g.strokeStyle = 'rgba(62,49,40,0.28)'; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 1 * s, y - 3 * s); g.lineTo(x - 1.5 * s, y - th + 5 * s);
    g.moveTo(x + 2.2 * s, y - 8 * s); g.lineTo(x + 1.5 * s, y - th * 0.7);
    g.stroke();
    g.strokeStyle = 'rgba(255,232,190,0.3)';
    g.beginPath(); g.moveTo(x - 4 * s, y - th * 0.85); g.lineTo(x - 4 * s, y - 4 * s); g.stroke();
    if (e < 0.35) return;
    var cs = clamp((e - 0.3) / 0.7, 0, 1);
    var cy = y - th - 12 * s * cs;
    // Shaded underside canopy first
    var under = [[-14, 7, 17], [12, 8, 16], [0, -7, 20]];
    for (var u = 0; u < under.length; u++) {
      var ub = under[u];
      ell(g, x + ub[0] * s * cs + 2 * s, cy + ub[1] * s * cs + 3 * s, ub[2] * s * cs, ub[2] * 0.82 * s * cs);
      g.fillStyle = '#587E46'; g.fill();
    }
    // Layered mid-tone & sunlit upper-left crown
    var blobs = [[-14, 4, 17], [12, 5, 16], [0, -10, 20], [-8, -14, 14], [10, -12, 13]];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var gr = g.createRadialGradient(x + (b[0] - 6) * s * cs, cy + (b[1] - 7) * s * cs, 2,
        x + b[0] * s * cs, cy + b[1] * s * cs, b[2] * s * cs);
      gr.addColorStop(0, '#B8D683'); gr.addColorStop(0.58, '#86B964'); gr.addColorStop(1, '#5F9248');
      g.fillStyle = gr;
      ell(g, x + b[0] * s * cs, cy + b[1] * s * cs, b[2] * s * cs, b[2] * 0.85 * s * cs);
      g.fill();
    }
    // Sunlit crown highlight arcs
    g.strokeStyle = 'rgba(255,247,218,0.34)'; g.lineWidth = 2.2 * s; g.lineCap = 'round';
    g.beginPath();
    g.arc(x - 2 * s * cs, cy - 9 * s * cs, 15 * s * cs, Math.PI * 1.05, Math.PI * 1.62);
    g.stroke();
    if (e > 0.75) {
      var apples = [[-12, -6], [8, -14], [14, 4], [-3, 8], [2, -18], [-18, 3]];
      for (i = 0; i < apples.length; i++) {
        var ap = apples[i];
        var ax = x + ap[0] * s, ay = cy + ap[1] * s;
        ell(g, ax + 0.8 * s, ay + 1 * s, 3.5 * s, 3.3 * s);
        g.fillStyle = 'rgba(62,49,40,0.16)'; g.fill();
        ell(g, ax, ay, 3.5 * s, 3.4 * s);
        g.fillStyle = '#E06A50'; g.fill();
        g.strokeStyle = 'rgba(62,49,40,0.32)'; g.lineWidth = 0.9; g.stroke();
        g.strokeStyle = '#6B4A32'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(ax, ay - 3.2 * s); g.lineTo(ax + 0.8 * s, ay - 5.2 * s); g.stroke();
        ell(g, ax - 1.2 * s, ay - 1.2 * s, 1.2 * s, 1.2 * s);
        g.fillStyle = 'rgba(255,238,208,0.7)'; g.fill();
      }
    }
  }

  var TREES = [[948, 578, 0.95], [1348, 586, 0.9], [1432, 598, 0.78], [250, 616, 0.86], [145, 600, 0.92]];
  function feature17(g, p) {
    var e = ease(p);
    for (var i = 0; i < TREES.length; i++) {
      var t = TREES[i];
      var tp = clamp((e - i * 0.12) * 1.55, 0, 1);
      appleTree(g, t[0], t[1], t[2], tp);
    }
  }

  function feature18(g, p) {
    var e = ease(p);
    var y = 650;
    // horizontal rails sit behind the pickets
    var rw = 344 * clamp((e - 0.08) * 1.15, 0, 1);
    if (rw > 8) {
      plank(g, 348, y - 22, rw, 6, '#E8DEC8');
      plank(g, 348, y - 9, rw, 6, '#E8DEC8');
      g.strokeStyle = 'rgba(255,247,225,0.45)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(350, y - 21); g.lineTo(348 + rw - 2, y - 21); g.stroke();
    }
    // front picket fence x=348..692 with gate gap at 494..544
    var n = 30;
    for (var i = 0; i <= n; i++) {
      var x = 348 + i * 11.4;
      if (x > 492 && x < 544) continue;
      var ap = clamp((e - i / n * 0.8) * 4, 0, 1);
      if (ap <= 0) continue;
      g.save();
      g.globalAlpha = ap;
      var fh = 32 * ap;
      ell(g, x + 5, y + 1, 5.5, 1.8); g.fillStyle = 'rgba(62,49,40,0.16)'; g.fill();
      plank(g, x, y - fh, 8, fh, '#FFF6E5', 'rgba(160,140,110,0.24)', true);
      g.beginPath();
      g.moveTo(x, y - fh); g.lineTo(x + 4, y - fh - 5); g.lineTo(x + 8, y - fh); g.closePath();
      g.fillStyle = '#FFF6E5'; g.fill();
      g.strokeStyle = 'rgba(62,49,40,0.45)'; g.lineWidth = 1.1; g.stroke();
      g.strokeStyle = 'rgba(255,250,232,0.55)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 1.5, y - fh + 2); g.lineTo(x + 1.5, y - 2); g.stroke();
      g.restore();
    }
    // gate posts with rounded brass finials
    if (e > 0.7) {
      shadow(g, 495, y + 1, 7, 2.2, 0.2);
      shadow(g, 545, y + 1, 7, 2.2, 0.2);
      plank(g, 490, y - 40, 10, 42, '#EFE6D3', 'rgba(160,140,110,0.25)', true);
      plank(g, 540, y - 40, 10, 42, '#EFE6D3', 'rgba(160,140,110,0.25)', true);
      g.fillStyle = '#F2B632'; ell(g, 495, y - 44, 4, 4); g.fill();
      ell(g, 545, y - 44, 4, 4); g.fill();
      g.fillStyle = 'rgba(255,247,218,0.6)'; ell(g, 493.8, y - 45.4, 1.4, 1.4); g.fill();
      ell(g, 543.8, y - 45.4, 1.4, 1.4); g.fill();
    }
    // short side returns
    if (e > 0.55) {
      var se = clamp((e - 0.55) * 2.2, 0, 1);
      for (var j = 0; j < 4; j++) {
        plank(g, 344, y - 32 - j * 10, 8, 11 * se, '#FFF6E5', null, true);
        plank(g, 690, y - 32 - j * 10, 8, 11 * se, '#FFF6E5', null, true);
      }
    }
    // cottage garden flower clusters
    if (e > 0.4) {
      var cols = ['#E8732A', '#D96A7A', '#F2B632', '#9A82C8'];
      for (i = 0; i < 16; i++) {
        var fx = 358 + i * 10, fy = 636 + (i % 3) * 3;
        g.strokeStyle = '#5E9A4B'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(fx, fy + 5); g.lineTo(fx, fy - 3); g.stroke();
        ell(g, fx - 2, fy + 1, 2.4, 1.2); g.fillStyle = '#7FB45A'; g.fill();
        ell(g, fx + 2, fy + 1, 2.4, 1.2); g.fill();
        g.fillStyle = cols[i % 4]; ell(g, fx, fy - 4, 3.1, 3.1); g.fill();
        g.fillStyle = '#FFF3C9'; ell(g, fx - 0.6, fy - 4.8, 1.1, 1.1); g.fill();
      }
    }
  }

  function drawWindmillTower(g, p) {
    var e = ease(p);
    if (e <= 0.01) return;
    var bx = 1250, by = 448, h = 124 * e;
    shadow(g, bx + 4, by + 3, 44 * e, 10 * e, 0.24);
    // tapered stone/wood tower
    g.beginPath();
    g.moveTo(bx - 28, by);
    g.lineTo(bx - 17, by - h);
    g.lineTo(bx + 17, by - h);
    g.lineTo(bx + 28, by);
    g.closePath();
    var tg = g.createLinearGradient(bx - 28, 0, bx + 28, 0);
    tg.addColorStop(0, '#D6BE98'); tg.addColorStop(0.32, '#FAEED6'); tg.addColorStop(0.72, '#EAD9B8'); tg.addColorStop(1, '#C8AE89');
    g.fillStyle = tg; g.fill();
    g.save();
    // Clip staggered masonry courses to the tapered tower
    g.beginPath();
    g.moveTo(bx - 28, by); g.lineTo(bx - 17, by - h);
    g.lineTo(bx + 17, by - h); g.lineTo(bx + 28, by); g.closePath();
    g.clip();
    g.strokeStyle = 'rgba(145,116,84,0.32)'; g.lineWidth = 1.1;
    for (var r = 1; r < 8; r++) {
      var yy = by - r * (h / 8);
      var hw = 28 - r * 1.4;
      g.beginPath(); g.moveTo(bx - hw, yy); g.lineTo(bx + hw, yy); g.stroke();
      for (var vc = -2; vc <= 2; vc++) {
        var vx = bx + vc * 12 + (r % 2) * 6;
        g.beginPath(); g.moveTo(vx, yy); g.lineTo(vx, yy - h / 8); g.stroke();
      }
    }
    g.restore();
    g.strokeStyle = 'rgba(62,49,40,0.55)'; g.lineWidth = 1.6; g.stroke();
    if (e > 0.35) {
      // Timber cap with terracotta shingles & eave band
      plank(g, bx - 22, by - h - 2, 44, 7, '#A66B46');
      g.beginPath();
      g.moveTo(bx - 22, by - h + 2);
      g.quadraticCurveTo(bx, by - h - 28, bx + 22, by - h + 2);
      g.closePath();
      var cg = g.createLinearGradient(0, by - h - 28, 0, by - h + 2);
      cg.addColorStop(0, '#E5805E'); cg.addColorStop(1, '#B84932');
      g.fillStyle = cg; g.fill();
      g.strokeStyle = 'rgba(62,49,40,0.55)'; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = 'rgba(128,48,32,0.34)'; g.lineWidth = 1;
      for (var sh = 0; sh < 3; sh++) {
        g.beginPath();
        g.moveTo(bx - 17 + sh * 3, by - h - 3 - sh * 6);
        g.quadraticCurveTo(bx, by - h - 8 - sh * 6, bx + 17 - sh * 3, by - h - 3 - sh * 6);
        g.stroke();
      }
      // Arched wooden doorway with step
      g.fillStyle = '#E0C8A4'; rr(g, bx - 10, by - 4, 20, 5, 2); g.fill();
      rr(g, bx - 7, by - 24, 14, 24, 5);
      var wdg = g.createLinearGradient(bx - 7, 0, bx + 7, 0);
      wdg.addColorStop(0, '#B76C49'); wdg.addColorStop(1, '#85492F');
      g.fillStyle = wdg; g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke();
      g.strokeStyle = 'rgba(255,232,190,0.3)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(bx - 4, by - 21); g.lineTo(bx - 4, by - 3); g.stroke();
      g.fillStyle = '#F2B632'; ell(g, bx + 3, by - 12, 1.3, 1.3); g.fill();
      // Round window with glass sheen & cross muntins
      ell(g, bx, by - h * 0.55, 6.5, 7.5);
      g.fillStyle = '#B5DDE3'; g.fill();
      g.strokeStyle = '#8D6442'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = 'rgba(62,49,40,0.5)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(bx - 5, by - h * 0.55); g.lineTo(bx + 5, by - h * 0.55);
      g.moveTo(bx, by - h * 0.55 - 6); g.lineTo(bx, by - h * 0.55 + 6); g.stroke();
      g.fillStyle = 'rgba(255,250,235,0.5)';
      ell(g, bx - 2, by - h * 0.55 - 2.5, 1.8, 2.4); g.fill();
    }
  }
  function feature19(g, p) { drawWindmillTower(g, p); }

  function feature20(g, p) {
    var e = ease(p);
    if (e <= 0.01) return;
    var cols = ['#E8732A', '#F2B632', '#E48293', '#A78CCB', '#FFF3D0'];
    for (var i = 0; i < FLOWERS.length; i++) {
      var f = FLOWERS[i];
      var a = clamp((e - f.delay * 0.7) * 3.2, 0, 1);
      if (a <= 0) continue;
      var s = f.s * a;
      g.save();
      g.globalAlpha = a;
      ell(g, f.x, f.y + 6, 3.4 * s, 1.2 * s);
      g.fillStyle = 'rgba(62,49,40,0.1)'; g.fill();
      g.strokeStyle = '#5E9A4B'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(f.x, f.y + 6); g.quadraticCurveTo(f.x - 1, f.y + 1, f.x, f.y - 2 * s); g.stroke();
      ell(g, f.x - 2.4 * s, f.y + 2, 2.1 * s, 1.1 * s); g.fillStyle = '#7FB45A'; g.fill();
      ell(g, f.x + 2.4 * s, f.y + 2, 2.1 * s, 1.1 * s); g.fill();
      for (var k = 0; k < 5; k++) {
        var ang = (k / 5) * Math.PI * 2 + Math.sin(f.ph) * 0.2;
        ell(g, f.x + Math.cos(ang) * 3 * s, f.y - 3 * s + Math.sin(ang) * 3 * s, 2.7 * s, 2.7 * s);
        g.fillStyle = cols[f.c]; g.fill();
      }
      ell(g, f.x, f.y - 3 * s, 1.7 * s, 1.7 * s);
      g.fillStyle = '#FFF2B2'; g.fill();
      g.restore();
    }
    // Blossoms among the garden sprouts at finale
    if (e > 0.45) {
      var ba = clamp((e - 0.45) * 2.2, 0, 1);
      g.save();
      g.globalAlpha = ba;
      for (i = 0; i < CROPS.length; i += 3) {
        var c = CROPS[i];
        ell(g, c.x + 1, c.y - 10, 2.8, 2.8);
        g.fillStyle = (i % 2) ? '#FFF3D0' : '#F2B632'; g.fill();
        ell(g, c.x + 1, c.y - 10, 1.1, 1.1);
        g.fillStyle = '#E8732A'; g.fill();
      }
      g.restore();
    }
  }

  var FEATURES = [null,
    feature1, feature2, feature3, feature4, feature5,
    feature6, feature7, feature8, feature9, feature10,
    feature11, feature12, feature13, feature14, feature15,
    feature16, feature17, feature18, feature19, feature20
  ];
  // Painter's order: river water under bridges/dam, structures over river
  var ORDER = [1, 2, 3, 14, 15, 16, 13, 4, 5, 6, 7, 8, 9, 10, 11, 12, 17, 18, 19, 20];

  function drawEarlyTrickle(g) {
    // A shallow stream under the bridge once the crossing is built (story 11+),
    // before the boulders are fully cleared in story 13.
    g.save();
    g.globalAlpha = 0.82;
    g.beginPath();
    for (var x = 596; x <= 1010; x += 16) {
      var r = riverAt(x), hh = r.half * 0.78;
      if (x === 596) g.moveTo(x, r.y - hh); else g.lineTo(x, r.y - hh);
    }
    for (x = 1010; x >= 596; x -= 16) {
      var r2 = riverAt(x), hh2 = r2.half * 0.78;
      g.lineTo(x, r2.y + hh2);
    }
    g.closePath();
    var tg = g.createLinearGradient(0, 510, 0, 690);
    tg.addColorStop(0, '#6AB8BC'); tg.addColorStop(1, '#4796A2');
    g.fillStyle = tg; g.fill();
    g.strokeStyle = 'rgba(220,246,242,0.55)'; g.lineWidth = 2;
    g.beginPath();
    for (x = 610; x <= 995; x += 18) {
      var rc = riverAt(x);
      if (x === 610) g.moveTo(x, rc.y); else g.lineTo(x, rc.y);
    }
    g.stroke();
    g.restore();
  }

  function drawRiverBanks(g) {
    // Smooth bank stones and reed clumps along both shores (static, cached)
    for (var i = 0; i < BANK_STONES.length; i++) {
      var bs = BANK_STONES[i];
      shadow(g, bs.x + 1.5, bs.y + bs.r * 0.45, bs.r * 1.05, bs.r * 0.42, 0.2);
      stone(g, bs.x, bs.y, bs.r, bs.tone);
    }
    g.lineCap = 'round';
    for (i = 0; i < REEDS.length; i++) {
      var rd = REEDS[i];
      for (var k = 0; k < rd.stems.length; k++) {
        var st = rd.stems[k];
        var sx = rd.x + st.dx, sy = rd.y;
        g.strokeStyle = k % 2 ? '#6E9E4F' : '#86AE5E';
        g.lineWidth = 1.7;
        g.beginPath();
        g.moveTo(sx, sy);
        g.quadraticCurveTo(sx + st.lean * 0.4, sy - st.h * 0.6, sx + st.lean, sy - st.h);
        g.stroke();
        if (st.cattail) {
          g.strokeStyle = '#8E623F'; g.lineWidth = 3.1;
          g.beginPath(); g.moveTo(sx + st.lean, sy - st.h); g.lineTo(sx + st.lean + st.lean * 0.1, sy - st.h - 4); g.stroke();
        }
      }
    }
  }

  function fgRoad(g, extent) {
    // Softly worn grassy lane along the near bank — feathered ends, no hard slab, no river crossing.
    var e = ease(extent);
    var x0 = 120, x1 = 120 + 760 * e;
    if (x1 - x0 < 12) return;
    var mid = (x0 + x1) * 0.5, half = (x1 - x0) * 0.5;
    g.save();
    // Feathered warm worn-grass wash, fading at both ends and top/bottom
    var wash = g.createRadialGradient(mid, 688, 12, mid, 688, Math.max(30, half * 1.05));
    wash.addColorStop(0, 'rgba(224,181,137,0.32)');
    wash.addColorStop(0.65, 'rgba(224,181,137,0.18)');
    wash.addColorStop(1, 'rgba(224,181,137,0)');
    g.save();
    g.translate(mid, 688); g.scale(1, 24 / Math.max(30, half * 1.05));
    g.translate(-mid, -688);
    ell(g, mid, 688, Math.max(30, half * 1.05), Math.max(30, half * 1.05));
    g.fillStyle = wash; g.fill();
    g.restore();
    // Gentle paired tyre tracks with a horizontal fade so the lane dissolves into grass
    var track = g.createLinearGradient(x0, 0, x1, 0);
    track.addColorStop(0, 'rgba(150,110,72,0)');
    track.addColorStop(0.16, 'rgba(150,110,72,0.26)');
    track.addColorStop(0.82, 'rgba(150,110,72,0.24)');
    track.addColorStop(1, 'rgba(150,110,72,0)');
    g.strokeStyle = track; g.lineWidth = 2.4; g.lineCap = 'round';
    for (var k = 0; k < 2; k++) {
      var yy = 684 + k * 10;
      g.beginPath(); g.moveTo(x0 + 12, yy);
      g.bezierCurveTo(360, yy + 5, 700, yy + 5, x1 - 12, yy);
      g.stroke();
    }
    // Grass tufts poking through the worn lane edges
    g.strokeStyle = 'rgba(96,138,72,0.42)'; g.lineWidth = 1.4;
    for (var gx = x0 + 26; gx < x1 - 20; gx += 34) {
      var gy = (Math.floor(gx) % 2) ? 676 : 701;
      g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - 2, gy - 6); g.moveTo(gx, gy); g.lineTo(gx + 2.5, gy - 5); g.stroke();
    }
    g.restore();
  }

  function drawStructures(g, stage, activeN, progress) {
    // Foreground lane grows as the valley is rebuilt; parade travels along it.
    var roadP = stage >= 1 ? 1 : (activeN === 1 ? progress : 0);
    if (roadP > 0.02) fgRoad(g, roadP);
    // Jammed river boulders remain while the river is still being cleared (before story 13)
    var riverCleared = stage >= 13 || (activeN === 13 && progress > 0.05);
    if (!riverCleared) drawRocksAndLog(g, 0);
    // Shallow water flows beneath the bridge from story 11 onward, tinting the jammed stones
    if ((stage >= 11 && stage < 13) || (activeN === 11 && progress > 0.05)) drawEarlyTrickle(g);
    for (var i = 0; i < ORDER.length; i++) {
      var n = ORDER[i];
      var p;
      if (n === activeN) p = progress;
      else if (n <= stage) p = 1;
      else continue;
      FEATURES[n](g, p, n === activeN);
    }
    // Smooth bank stones and reeds sit on top of the water's edge
    drawRiverBanks(g);
    // Stage 0: boulders and fallen log waiting to be cleared by story 1
    if (stage === 0 && activeN !== 1) feature1(g, 0);
  }

  /* ---------- animated overlay ---------- */
  function drawClouds(g, t) {
    var sprite = getCloudSprite();
    if (!sprite) return;
    for (var i = 0; i < CLOUDS.length; i++) {
      var c = CLOUDS[i];
      var x = ((c.x + t * c.v + 220) % 1960) - 220;
      var y = c.y + Math.sin(t * 0.35 + i * 1.4) * 4;
      g.save();
      g.globalAlpha = c.a;
      g.drawImage(sprite, x - 170 * c.s, y - 75 * c.s, 340 * c.s, 150 * c.s);
      g.restore();
    }
  }
  function drawBirds(g, t, count) {
    for (var i = 0; i < count; i++) {
      var b = BIRDS[i];
      var x = ((b.x + t * b.v + 180) % 1960) - 180;
      var y = b.y + Math.sin(t * 0.8 + b.ph) * 15;
      var flap = Math.sin(t * 7 + b.ph * 2) * 4 * b.s;
      g.save();
      g.translate(x, y);
      g.strokeStyle = 'rgba(78,60,48,0.72)';
      g.lineWidth = 2.2 * b.s;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-9 * b.s, flap);
      g.quadraticCurveTo(-4 * b.s, -5 * b.s - flap * 0.4, 0, 0);
      g.quadraticCurveTo(4 * b.s, -5 * b.s - flap * 0.4, 9 * b.s, flap);
      g.stroke();
      g.restore();
    }
  }
  function drawWaterShimmer(g, t) {
    g.lineCap = 'round';
    // Two drifting translucent caustic ribbons following the current
    for (var rib = 0; rib < 2; rib++) {
      g.strokeStyle = rib === 0 ? 'rgba(181,226,223,0.26)' : 'rgba(247,250,240,0.16)';
      g.lineWidth = rib === 0 ? 5 : 2.4;
      g.beginPath();
      for (var x = 606; x <= 1600; x += 26) {
        var r = riverAt(x);
        var yy = r.y + Math.sin(x * 0.023 - t * 2.2 + rib * 1.9) * r.half * 0.42 + (rib ? 5 : -4);
        if (x === 606) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.stroke();
    }
    // Staggered foam chevrons drifting downstream
    g.strokeStyle = 'rgba(247,250,240,0.56)'; g.lineWidth = 2.1;
    for (var i = 0; i < 14; i++) {
      var s = ((i * 76 + t * 34) % 990);
      var cx = 608 + s;
      var cr = riverAt(cx);
      var cy = cr.y + Math.sin(i * 2.3) * cr.half * 0.52;
      var a = 0.24 + 0.32 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7));
      g.globalAlpha = a;
      g.beginPath();
      g.moveTo(cx - 8, cy - 3.2); g.lineTo(cx, cy + 2); g.lineTo(cx + 8, cy - 3.2);
      g.stroke();
    }
    // Gentle eddy rings around dam stones and bridge pilings
    g.globalAlpha = 0.42;
    g.strokeStyle = 'rgba(247,250,240,0.7)'; g.lineWidth = 1.7;
    var eddies = [[676, 560], [760, 598], [910, 622]];
    for (i = 0; i < eddies.length; i++) {
      var ed = eddies[i];
      var rad = 5 + 2.5 * Math.sin(t * 2.6 + i * 1.5);
      g.beginPath();
      g.ellipse(ed[0], ed[1], rad, rad * 0.45, 0, 0.2 + t * 0.8, Math.PI * 1.55 + t * 0.8);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  function drawWindmillBlades(g, t, p) {
    if (p < 0.55) return;
    var a = clamp((p - 0.55) / 0.45, 0, 1);
    var cx = 1250, cy = 448 - 124 + 4;
    g.save();
    g.translate(cx, cy);
    g.rotate(t * 0.55);
    g.globalAlpha = a;
    for (var i = 0; i < 4; i++) {
      g.save();
      g.rotate(i * Math.PI / 2);
      // Timber main spar
      plank(g, -4, -76, 8, 76, '#9C6A42');
      // Cream canvas panel with sunlit fold
      g.beginPath();
      g.moveTo(4, -68); g.lineTo(23, -62); g.lineTo(20, -16); g.lineTo(4, -20); g.closePath();
      g.fillStyle = '#FBF1D8'; g.fill();
      g.strokeStyle = 'rgba(62,49,40,0.45)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = 'rgba(255,247,218,0.42)';
      g.beginPath(); g.moveTo(5, -66); g.lineTo(12, -64); g.lineTo(10, -19); g.lineTo(5, -20); g.closePath(); g.fill();
      // Lattice battens & diagonal cross-bracing
      g.strokeStyle = 'rgba(140,101,66,0.6)'; g.lineWidth = 1.1;
      g.beginPath();
      for (var r = 0; r < 5; r++) {
        var ly = -62 + r * 11;
        g.moveTo(3, ly); g.lineTo(22 - r * 0.4, ly + 3);
      }
      g.moveTo(4, -62); g.lineTo(21, -30);
      g.moveTo(21, -62); g.lineTo(4, -30);
      g.stroke();
      g.restore();
    }
    ell(g, 0, 0, 8.5, 8.5); g.fillStyle = '#D25C42'; g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#F2B632'; ell(g, 0, 0, 2.6, 2.6); g.fill();
    g.restore();
  }
  function drawDamWheel(g, t, p, riverOn) {
    if (p < 0.45) return;
    var cx = 681, cy = 570, r = 18;
    g.save();
    g.translate(cx, cy);
    g.rotate(t * 1.25);
    g.strokeStyle = '#8E5D3B'; g.lineWidth = 3;
    ell(g, 0, 0, r, r); g.stroke();
    ell(g, 0, 0, r * 0.62, r * 0.62); g.strokeStyle = 'rgba(110,72,46,0.55)'; g.lineWidth = 1.6; g.stroke();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      g.beginPath(); g.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke();
      plank(g, Math.cos(a) * r - 3.5, Math.sin(a) * r - 3.5, 7, 7, '#C08E59');
    }
    ell(g, 0, 0, 4.5, 4.5); g.fillStyle = '#6B4A32'; g.fill();
    g.fillStyle = '#F2B632'; ell(g, 0, 0, 1.6, 1.6); g.fill();
    g.restore();
    // Paddles kick up glinting water droplets when the river is flowing
    if (riverOn) {
      g.fillStyle = 'rgba(247,250,240,0.78)';
      for (i = 0; i < 8; i++) {
        var ph = (t * 2.3 + i * 0.78) % 2.4;
        var dx = cx + 10 + ph * 12 + Math.sin(i * 2.1) * 5;
        var dy = cy + 14 - 18 * ph + ph * ph * 10;
        ell(g, dx, dy, 2.1 - ph * 0.45, 1.7 - ph * 0.35); g.fill();
      }
      g.strokeStyle = 'rgba(247,250,240,0.5)'; g.lineWidth = 2.2;
      g.beginPath();
      g.ellipse(cx + 12, cy + 18, 9 + 2 * Math.sin(t * 5), 3.4, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  function drawChimneySmoke(g, t, p) {
    if (p < 0.5) return;
    var a0 = clamp((p - 0.5) * 2, 0, 1);
    for (var i = 0; i < 6; i++) {
      var ph = ((t * 0.42 + i / 6) % 1);
      var x = 574 + ph * 34 + Math.sin(ph * 5 + i) * 5;
      var y = 450 - ph * 66;
      var rad = 4 + ph * 11;
      g.fillStyle = 'rgba(246,238,220,' + (a0 * (1 - ph) * 0.48).toFixed(3) + ')';
      ell(g, x, y, rad, rad * 0.78); g.fill();
    }
  }
  function drawPollen(g, t, p) {
    var a0 = clamp(p, 0, 1) * 0.45;
    if (a0 <= 0) return;
    g.fillStyle = 'rgba(255,247,218,' + a0.toFixed(3) + ')';
    for (var i = 0; i < POLLEN.length; i++) {
      var m = POLLEN[i];
      var x = ((m.x + t * m.v) % 1660) - 30;
      var y = m.y + Math.sin(t * 0.9 + m.ph) * m.amp;
      ell(g, x, y, m.s, m.s * 0.85); g.fill();
    }
  }
  function drawPetals(g, t, p) {
    if (p <= 0.05) return;
    var cols = ['#E8732A', '#F2B632', '#E48293', '#A78CCB', '#FFF3D0'];
    g.globalAlpha = clamp(p, 0, 1) * 0.72;
    for (var i = 0; i < PETALS.length; i++) {
      var pt = PETALS[i];
      var y = ((pt.y0 + t * pt.vy) % 620) + 150;
      var x = pt.x0 + Math.sin(t * 0.9 + pt.ph) * pt.sway;
      g.save();
      g.translate(x, y); g.rotate(t * pt.spin + pt.ph);
      ell(g, 0, 0, pt.s, pt.s * 0.55);
      g.fillStyle = cols[pt.c]; g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  }
  function drawBunting(g, t, p) {
    if (p <= 0.01) return;
    var strings = [
      { x0: 516, y0: 448, x1: 1250, y1: 330, sag: 78, n: 22 },
      { x0: 250, y0: 420, x1: 506, y1: 446, sag: 34, n: 10 }
    ];
    var cols = ['#E8732A', '#F2B632', '#4B9EA8', '#D25C42', '#9A82C8', '#8DC163'];
    g.save();
    g.globalAlpha = clamp(p * 1.5, 0, 1);
    for (var s = 0; s < strings.length; s++) {
      var st = strings[s];
      g.strokeStyle = 'rgba(92,70,52,0.65)'; g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(st.x0, st.y0);
      g.quadraticCurveTo((st.x0 + st.x1) / 2, (st.y0 + st.y1) / 2 + st.sag * 2, st.x1, st.y1);
      g.stroke();
      for (var i = 1; i < st.n; i++) {
        var u = i / st.n, iu = 1 - u;
        var px = iu * iu * st.x0 + 2 * iu * u * (st.x0 + st.x1) / 2 + u * u * st.x1;
        var py = iu * iu * st.y0 + 2 * iu * u * ((st.y0 + st.y1) / 2 + st.sag * 2) + u * u * st.y1;
        var fl = Math.sin(t * 3.1 + i * 0.7 + s) * 3;
        // Cloth-sag pennant with gently curved bottom & sunlit fold
        g.beginPath();
        g.moveTo(px - 8, py); g.lineTo(px + 8, py);
        g.quadraticCurveTo(px + fl * 0.5 + 4, py + 11, px + fl, py + 18);
        g.quadraticCurveTo(px + fl * 0.5 - 4, py + 11, px - 8, py);
        g.closePath();
        g.fillStyle = cols[(i + s * 2) % cols.length]; g.fill();
        g.strokeStyle = 'rgba(62,49,40,0.32)'; g.lineWidth = 0.9; g.stroke();
        g.fillStyle = 'rgba(255,247,218,0.28)';
        g.beginPath();
        g.moveTo(px - 7, py + 1); g.lineTo(px - 2, py + 1);
        g.lineTo(px + fl * 0.5 - 2, py + 13); g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  function drawRainbow(g, t, p) {
    if (p <= 0.02) return;
    var cols = ['#E27B6A', '#EBA96B', '#F2D775', '#9BC88A', '#7DBBC6', '#8FA4CF', '#B79AC8'];
    g.save();
    g.globalAlpha = clamp(p, 0, 1) * 0.34;
    for (var i = 0; i < cols.length; i++) {
      g.strokeStyle = cols[i];
      g.lineWidth = 11;
      g.beginPath();
      g.ellipse(800, 452, 560 - i * 11, 362 - i * 11, 0, Math.PI * 1.02, Math.PI * 1.98);
      g.stroke();
    }
    g.restore();
    // warm golden valley glow (cached sprite, no per-frame gradient)
    var glow = getGlowSprite();
    if (glow) {
      g.save();
      g.globalAlpha = 0.2 * clamp(p, 0, 1);
      g.drawImage(glow, -40, -280, 1520, 1520);
      g.restore();
    }
  }
  function drawButterflies(g, t, p) {
    if (p <= 0.1) return;
    var cols = ['#F2B632', '#E8732A', '#D96A7A', '#F7E9B8', '#9A82C8'];
    for (var i = 0; i < 6; i++) {
      var x = 380 + i * 170 + Math.sin(t * 0.7 + i * 2) * 36;
      var y = 560 + Math.cos(t * 0.9 + i * 1.7) * 28;
      var flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 8.5 + i));
      g.save();
      g.translate(x, y);
      g.globalAlpha = clamp(p, 0, 1) * 0.92;
      g.fillStyle = cols[i % cols.length];
      ell(g, -4.5 * flap, -1.5, 4.6 * flap, 3.4); g.fill();
      ell(g, 4.5 * flap, -1.5, 4.6 * flap, 3.4); g.fill();
      ell(g, -3 * flap, 2.6, 3 * flap, 2.1); g.fill();
      ell(g, 3 * flap, 2.6, 3 * flap, 2.1); g.fill();
      g.fillStyle = 'rgba(255,247,218,0.62)';
      ell(g, -4.5 * flap, -2, 1.2 * flap, 1.1); g.fill();
      ell(g, 4.5 * flap, -2, 1.2 * flap, 1.1); g.fill();
      g.strokeStyle = '#3E3128'; g.lineWidth = 1.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -3); g.lineTo(0, 4.5); g.stroke();
      g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(0, -3); g.lineTo(-2.4, -6); g.moveTo(0, -3); g.lineTo(2.4, -6); g.stroke();
      g.restore();
    }
  }
  function drawWorkHighlight(g, zone, t) {
    if (!zone) return;
    var a = 0.13 + 0.07 * Math.sin(t * 3.6);
    g.save();
    g.strokeStyle = 'rgba(242,182,50,' + a.toFixed(3) + ')';
    g.lineWidth = 3;
    g.setLineDash([9, 9]);
    g.lineDashOffset = -t * 14;
    rr(g, zone.x, zone.y, zone.w, zone.h, 18);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  /* ---------- cache management ---------- */
  function currentScale(ctx) {
    var a = 1;
    try { if (ctx.getTransform) a = ctx.getTransform().a || 1; } catch (e) { a = 1; }
    return clamp(a, 1, 1.5);
  }
  function acquire(slot, key, scale, painter) {
    scale = Math.round(scale * 20) / 20; // quantize to avoid float cache misses
    if (slot.canvas && slot.key === key && slot.scale === scale) return slot.canvas;
    var w = Math.round(VW * scale), h = Math.round(VH * scale);
    var c = slot.canvas;
    if (!c || c.width !== w || c.height !== h) {
      c = makeCanvas(w, h);
      if (!c) return null;
    }
    var g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    painter(g);
    slot.canvas = c; slot.ctx = g; slot.key = key; slot.scale = scale;
    return c;
  }

  function featureProgress(stage, storyIndex, phase, actionProgress) {
    var activeN = storyIndex + 1;
    if ((phase === 'action' || phase === 'celebrate') && activeN > stage && activeN >= 1 && activeN <= 20) {
      return { n: activeN, p: phase === 'action' ? clamp(actionProgress || 0, 0, 1) : 1 };
    }
    return { n: 0, p: 0 };
  }

  /* ---------- public API ---------- */
  var ANCHORS = [
    { x: 430, y: 624 }, // 1 bulldozer
    { x: 412, y: 616 }, // 2 excavator (bucket reaches into foundation pit)
    { x: 742, y: 616 }, // 3 dump truck (beside the soil pile, clear of the pit)
    { x: 620, y: 626 }, // 4 crane
    { x: 658, y: 626 }, // 5 mixer
    { x: 515, y: 626 }, // 6 hammer
    { x: 390, y: 626 }, // 7 saw
    { x: 400, y: 626 }, // 8 ladder
    { x: 515, y: 626 }, // 9 roof
    { x: 515, y: 626 }, // 10 paint
    { x: 825, y: 616 }, // 11 bridge
    { x: 655, y: 614 }, // 12 dam
    { x: 780, y: 616 }, // 13 river
    { x: 1020, y: 558 }, // 14 tractor (well inland on the north-bank field)
    { x: 1160, y: 556 }, // 15 seeds
    { x: 1220, y: 556 }, // 16 watering can
    { x: 1330, y: 578 }, // 17 tree
    { x: 690, y: 640 }, // 18 fence
    { x: 1250, y: 455 }, // 19 windmill
    { x: 820, y: 690 }  // 20 valley (foreground dirt road)
  ];
  var ZONES = [
    { x: 320, y: 500, w: 440, h: 165 }, // 1
    { x: 260, y: 520, w: 400, h: 150 }, // 2
    { x: 590, y: 545, w: 250, h: 120 }, // 3
    { x: 390, y: 340, w: 280, h: 290 }, // 4
    { x: 390, y: 530, w: 270, h: 120 }, // 5
    { x: 390, y: 465, w: 260, h: 175 }, // 6
    { x: 330, y: 440, w: 330, h: 200 }, // 7
    { x: 350, y: 430, w: 290, h: 210 }, // 8
    { x: 380, y: 410, w: 290, h: 210 }, // 9
    { x: 400, y: 445, w: 250, h: 185 }, // 10
    { x: 720, y: 520, w: 230, h: 145 }, // 11
    { x: 570, y: 490, w: 190, h: 145 }, // 12
    { x: 460, y: 500, w: 620, h: 200 }, // 13
    { x: 960, y: 480, w: 460, h: 115 }, // 14
    { x: 960, y: 480, w: 460, h: 115 }, // 15
    { x: 960, y: 475, w: 460, h: 120 }, // 16
    { x: 880, y: 460, w: 600, h: 170 }, // 17
    { x: 320, y: 570, w: 400, h: 145 }, // 18
    { x: 1100, y: 270, w: 320, h: 240 }, // 19
    { x: 180, y: 160, w: 1240, h: 570 }  // 20
  ];

  function getAnchor(stage) {
    var idx = clamp(Math.round(stage) - 1, 0, ANCHORS.length - 1);
    var a = ANCHORS[idx];
    return { x: a.x, y: a.y };
  }
  function getWorkZone(stage) {
    var idx = clamp(Math.round(stage) - 1, 0, ZONES.length - 1);
    var z = ZONES[idx];
    return { x: z.x, y: z.y, w: z.w, h: z.h };
  }

  function draw(ctx, state) {
    if (!ctx) return;
    state = state || {};
    var stage = clamp(state.stage || 0, 0, 20);
    var storyIndex = clamp(state.storyIndex || 0, 0, 19);
    var phase = state.phase || 'prompt';
    var t = typeof state.t === 'number' ? state.t : 0;
    var act = featureProgress(stage, storyIndex, phase, state.actionProgress || 0);
    var scale = currentScale(ctx);

    // Static terrain layer (built once per DPR scale)
    var terrain = acquire(terrainSlot, 'terrain', scale, drawTerrain);
    if (terrain) ctx.drawImage(terrain, 0, 0, VW, VH);
    else drawTerrain(ctx);

    // Cumulative structures layer (rebuilt only when stage or progress bucket changes)
    var bucket = act.n ? Math.round(act.p * 20) : 0;
    var skey = stage + ':' + act.n + ':' + bucket;
    var structs = acquire(structSlot, skey, scale, function (g) {
      drawStructures(g, stage, act.n, act.n ? bucket / 20 : 0);
    });
    if (structs) ctx.drawImage(structs, 0, 0, VW, VH);
    else drawStructures(ctx, stage, act.n, act.p);

    // Animated atmosphere overlay
    drawClouds(ctx, t);
    drawPollen(ctx, t, 0.7 + 0.3 * clamp(stage / 20, 0, 1));
    var cottageP = stage >= 10 ? 1 : (act.n === 10 ? act.p : 0);
    drawChimneySmoke(ctx, t, cottageP);
    var riverOn = stage >= 13 || (act.n === 13 && act.p > 0.35);
    if (riverOn) drawWaterShimmer(ctx, t);
    var damP = stage >= 12 ? 1 : (act.n === 12 ? act.p : 0);
    drawDamWheel(ctx, t, damP, riverOn);
    var millP = stage >= 19 ? 1 : (act.n === 19 ? act.p : 0);
    drawWindmillBlades(ctx, t, millP);
    var finaleP = stage >= 20 ? 1 : (act.n === 20 ? act.p : 0);
    if (finaleP > 0.02) {
      drawRainbow(ctx, t, finaleP);
      drawBunting(ctx, t, finaleP);
      drawPetals(ctx, t, finaleP);
      drawButterflies(ctx, t, finaleP);
    }
    drawBirds(ctx, t, stage >= 20 || finaleP > 0.5 ? 8 : (stage >= 16 ? 4 : 2));

    if (phase === 'action') {
      drawWorkHighlight(ctx, getWorkZone(act.n || storyIndex + 1), t);
    }
    // final unifying tactile grain, very light
    ctx.save();
    ctx.globalAlpha = 0.16;
    drawGrain(ctx);
    ctx.restore();
  }

  var root = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
  root.ValleyWorld = { draw: draw, getAnchor: getAnchor, getWorkZone: getWorkZone };
})();
