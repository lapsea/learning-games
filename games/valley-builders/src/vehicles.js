/* Little Valley Builders — Character & Machine Renderer (v2 clay & wood polish)
 * window.ValleyVehicles = { draw(ctx, id, x, y, scale, pose, t), getMeta(id) }
 * Local space: origin = horizontal center at ground contact (y = 0), facing +x.
 * All rendering is deterministic in (pose, t); no external assets, no Math.random.
 */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var INK = '#3E3128';
  var SUN = '#FFF7DA';
  var GLOW = 'rgba(255,247,218,';
  var YELLOW = '#F2B632';
  var YELLOW_L = '#F9D36B';
  var YELLOW_D = '#C9881C';
  var ORANGE = '#E8732A';
  var ORANGE_L = '#F49B5A';
  var ORANGE_D = '#B8501C';
  var TEAL = '#4B9EA8';
  var TEAL_L = '#7EC2C8';
  var TEAL_D = '#357B84';
  var CREAM = '#FBEBD0';
  var PAPER = '#F6EEDC';
  var MEADOW = '#86B365';
  var MEADOW_L = '#A9C973';
  var MEADOW_D = '#66934B';
  var CLAY = '#C97A4B';
  var CLAY_D = '#A75E38';
  var TERRA = '#D25C42';
  var TERRA_L = '#E78365';
  var WOOD = '#C48B55';
  var WOOD_L = '#E0AE78';
  var WOOD_D = '#A06A3C';
  var STEEL = '#D4CEC0';
  var STEEL_L = '#EDE7D8';
  var STEEL_D = '#9EA5A3';
  var RUBBER = '#4A3F38';
  var RUBBER_L = '#63554A';
  var RUBBER_D = '#332B25';
  var WATER = '#4B9EA8';
  var WATER_L = '#B5E2DF';
  var WATER_D = '#356F79';
  var GLASS = '#B5DDE3';
  var GLASS_L = '#DDF2F4';
  var GLASS_D = '#8FBEC9';
  var HUB = '#FBEBD0';

  var META = {
    bulldozer:   { label: 'Bulldozer',     tint: '#F7E6C4', width: 192, height: 150 },
    excavator:   { label: 'Excavator',     tint: '#FBE7C6', width: 192, height: 156 },
    dumptruck:   { label: 'Dump truck',    tint: '#F9E3CE', width: 190, height: 148 },
    crane:       { label: 'Crane',         tint: '#E4F0F2', width: 204, height: 180 },
    mixer:       { label: 'Mixer',         tint: '#E6F0E6', width: 190, height: 144 },
    hammer:      { label: 'Hammer',        tint: '#F6E7D3', width: 142, height: 154 },
    saw:         { label: 'Saw',           tint: '#EFE7D8', width: 180, height: 100 },
    ladder:      { label: 'Ladder',        tint: '#F5E8D2', width: 122, height: 182 },
    roof:        { label: 'Roof',          tint: '#F9DFD4', width: 182, height: 128 },
    paint:       { label: 'Paint',         tint: '#FFF2CD', width: 142, height: 158 },
    bridge:      { label: 'Bridge',        tint: '#E3F1F5', width: 190, height: 112 },
    dam:         { label: 'Dam',           tint: '#E2EFF2', width: 186, height: 132 },
    river:       { label: 'River',         tint: '#DFF1F7', width: 188, height: 90  },
    tractor:     { label: 'Tractor',       tint: '#E4F0E2', width: 186, height: 142 },
    seed:        { label: 'Seeds',         tint: '#F4E9D2', width: 132, height: 146 },
    wateringcan: { label: 'Watering can',  tint: '#E2F4EC', width: 164, height: 132 },
    tree:        { label: 'Tree',          tint: '#E6F2DC', width: 150, height: 182 },
    fence:       { label: 'Fence',         tint: '#F5EFE0', width: 184, height: 114 },
    windmill:    { label: 'Windmill',      tint: '#EBF0E2', width: 164, height: 174 },
    valley:      { label: 'Valley',        tint: '#EBF3E6', width: 182, height: 150 }
  };

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function val(p, key, fallback) { return p[key] != null ? num(p[key]) : fallback; }
  // game.js sends hammerY in 0..22 and liftY in 0..70; card poses use 0..1.
  function axis(p, key, unit, fallback) {
    if (p[key] == null) return fallback;
    var v = num(p[key]);
    return clamp(Math.abs(v) > 1.5 ? v / unit : v, -1, 1);
  }
  function boomAxis(p, fallback) {
    if (p.boomAngle == null) return fallback;
    return clamp(num(p.boomAngle) * 2.5, -1, 1);
  }

  /* ---------- consistent clay tone + path helpers ---------- */

  var LIT_CACHE = {}, DIM_CACHE = {};
  function mixHex(hex, to, f) {
    var n = parseInt(hex.slice(1), 16);
    var t = parseInt(to.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * (1 - f) + ((t >> 16) & 255) * f);
    var g = Math.round(((n >> 8) & 255) * (1 - f) + ((t >> 8) & 255) * f);
    var b = Math.round((n & 255) * (1 - f) + (t & 255) * f);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  function lit(hex) { return LIT_CACHE[hex] || (LIT_CACHE[hex] = mixHex(hex, SUN, 0.34)); }
  function dim(hex) { return DIM_CACHE[hex] || (DIM_CACHE[hex] = mixHex(hex, INK, 0.26)); }

  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function circ(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
  }

  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function fillS(ctx, fill, lw, stroke) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw !== 0) {
      ctx.lineWidth = lw == null ? 2.5 : lw;
      ctx.strokeStyle = stroke || INK;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function strokeLine(ctx, x1, y1, x2, y2, color, lw) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = lw || 2;
    ctx.strokeStyle = color || INK;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function lg(ctx, x0, y0, x1, y1, stops) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  function rg(ctx, x, y, r0, r1, stops) {
    var g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  // Diagonal sun upper-left -> shade bottom-right, shared by every clay volume.
  function clayG(ctx, x, y, w, h, base) {
    return lg(ctx, x, y, x + w * 0.88, y + h, [[0, lit(base)], [0.46, base], [1, dim(base)]]);
  }

  function rim(ctx, x, y, w, h, r) {
    var t = clamp(Math.min(w, h) * 0.055, 1.5, 2.2);
    strokeLine(ctx, x + r * 0.6 + 2, y + t, x + w * 0.76, y + t, GLOW + '0.52)', t);
    strokeLine(ctx, x + t, y + r * 0.6 + 2, x + t, y + h * 0.58, GLOW + '0.26)', t * 0.8);
  }

  function clayBox(ctx, x, y, w, h, r, base, lw, noRim) {
    rr(ctx, x, y, w, h, r);
    fillS(ctx, clayG(ctx, x, y, w, h, base), lw == null ? 2.5 : lw);
    if (!noRim) rim(ctx, x, y, w, h, r);
  }

  function clayPoly(ctx, pts, base, lw) {
    var minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (var i = 0; i < pts.length; i++) {
      if (pts[i][0] < minx) minx = pts[i][0];
      if (pts[i][1] < miny) miny = pts[i][1];
      if (pts[i][0] > maxx) maxx = pts[i][0];
      if (pts[i][1] > maxy) maxy = pts[i][1];
    }
    poly(ctx, pts);
    fillS(ctx, clayG(ctx, minx, miny, maxx - minx, maxy - miny, base), lw == null ? 2.5 : lw);
  }

  function clayBall(ctx, x, y, r, base, lw) {
    circ(ctx, x, y, r);
    fillS(ctx, rg(ctx, x - r * 0.34, y - r * 0.34, r * 0.08, r * 1.42,
      [[0, lit(base)], [0.55, base], [1, dim(base)]]), lw == null ? 2.2 : lw);
  }

  function shadow(ctx, w) {
    var rx = w * 0.46;
    ctx.save();
    ctx.translate(3, 1);
    ctx.scale(1, 0.2);
    circ(ctx, 0, 0, rx);
    ctx.fillStyle = rg(ctx, 0, 0, rx * 0.08, rx, [
      [0, 'rgba(74,53,38,0.28)'],
      [0.58, 'rgba(74,53,38,0.16)'],
      [1, 'rgba(74,53,38,0)']
    ]);
    ctx.fill();
    circ(ctx, -rx * 0.1, 0, rx * 0.56);
    ctx.fillStyle = 'rgba(74,53,38,0.10)';
    ctx.fill();
    ctx.restore();
  }

  function beam(ctx, x1, y1, x2, y2, w, fill) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    var len = Math.hypot(x2 - x1, y2 - y1);
    if (typeof fill === 'string') fill = clayG(ctx, 0, -w / 2, 0, w, fill);
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(a);
    rr(ctx, 0, -w / 2, len, w, w / 2);
    fillS(ctx, fill, 2.5);
    strokeLine(ctx, 5, -w * 0.25, len - 5, -w * 0.25, GLOW + '0.58)', 1.8);
    strokeLine(ctx, 6, w * 0.26, len - 6, w * 0.26, 'rgba(62,49,40,0.18)', 1.5);
    ctx.restore();
  }

  function piston(ctx, x1, y1, x2, y2, w) {
    w = w || 5.5;
    var a = Math.atan2(y2 - y1, x2 - x1);
    var len = Math.max(8, Math.hypot(x2 - x1, y2 - y1));
    var body = Math.max(10, len * 0.56);
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(a);
    // brushed chrome rod
    rr(ctx, 0, -w * 0.32, len - body + 4, w * 0.64, 2);
    fillS(ctx, lg(ctx, 0, -w * 0.32, 0, w * 0.32,
      [[0, STEEL_L], [0.42, STEEL], [1, STEEL_D]]), 1.6);
    strokeLine(ctx, 4, -w * 0.16, len - body, -w * 0.16, SUN, 1.5);
    // painted cylinder barrel
    rr(ctx, len - body - 2, -w * 0.62, body, w * 1.24, 2.8);
    fillS(ctx, clayG(ctx, len - body - 2, -w * 0.62, body, w * 1.24, TEAL), 2);
    strokeLine(ctx, len - body + 2, -w * 0.38, len - 6, -w * 0.38, GLOW + '0.5)', 1.5);
    bolt(ctx, 0, 0, 3.4);
    bolt(ctx, len, 0, 3.4);
    ctx.restore();
  }

  function bolt(ctx, x, y, r) {
    r = r || 2.4;
    circ(ctx, x, y, r);
    fillS(ctx, STEEL_L, 1.5);
    strokeLine(ctx, x - r * 0.45, y - r * 0.2, x + r * 0.45, y + r * 0.2, INK, 1.5);
  }

  function rotPt(x, y, cx, cy, a) {
    var dx = x - cx, dy = y - cy;
    var c = Math.cos(a), s = Math.sin(a);
    return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
  }

  function rimArc(ctx, cx, cy, r, a0, a1, alpha) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.strokeStyle = GLOW + (alpha == null ? 0.55 : alpha) + ')';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  function sparkle(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
    ctx.closePath();
    fillS(ctx, color || SUN, 0);
  }

  function beacon(ctx, x, y, active, t) {
    var pulse = active ? 0.5 + 0.5 * Math.sin(t * 9.5) : 0.1;
    if (active) {
      circ(ctx, x, y - 10, 26);
      ctx.fillStyle = rg(ctx, x, y - 10, 2, 26, [
        [0, 'rgba(246,175,54,' + (0.52 * pulse).toFixed(3) + ')'],
        [0.55, 'rgba(246,175,54,' + (0.18 * pulse).toFixed(3) + ')'],
        [1, 'rgba(246,175,54,0)']
      ]);
      ctx.fill();
    }
    clayBox(ctx, x - 8, y - 4, 16, 6, 2.5, '#5C4E43', 1.8);
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 4);
    ctx.quadraticCurveTo(x - 7, y - 17, x, y - 18);
    ctx.quadraticCurveTo(x + 7, y - 17, x + 7, y - 4);
    ctx.closePath();
    fillS(ctx, clayG(ctx, x - 7, y - 18, 14, 14,
      active && pulse > 0.5 ? '#FFD35A' : '#F2A632'), 2);
    strokeLine(ctx, x - 3, y - 14, x - 4, y - 8, GLOW + '0.85)', 1.8);
  }

  function exhaust(ctx, x, y, active, t) {
    if (!active) return;
    ctx.save();
    for (var i = 0; i < 3; i++) {
      var ph = ((t * 0.72 + i / 3) % 1 + 1) % 1;
      var px = x + 14 * ph + Math.sin(t * 3 + i * 2) * 2.4;
      var py = y - 8 - ph * 40;
      var r = 4 + ph * 8.5;
      ctx.globalAlpha = (1 - ph) * 0.62;
      circ(ctx, px, py, r);
      fillS(ctx, rg(ctx, px - r * 0.3, py - r * 0.3, r * 0.1, r * 1.2,
        [[0, '#FFF9EC'], [0.65, '#F3E9D6'], [1, '#D8CCB8']]), 1.5, 'rgba(62,49,40,0.32)');
    }
    ctx.restore();
  }

  /* ---------- oversized lugged rubber wheels, treads, cab + kid ---------- */

  function wheel(ctx, cx, cy, r, spin, opt) {
    opt = opt || {};
    var rim = opt.rim || YELLOW;
    ctx.save();
    ctx.translate(cx, cy);
    // chunky rotating rubber lugs (drawn behind tire body edge for a toothed silhouette)
    var n = opt.lugs || 12;
    for (var i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate(spin + i * TAU / n);
      rr(ctx, r - 6, -4.4, 9, 8.8, 2.6);
      fillS(ctx, i % 2 ? RUBBER_L : '#6B5C50', 1.5);
      strokeLine(ctx, r - 3.5, -2.4, r + 1.6, -2.4, GLOW + '0.28)', 1.4);
      ctx.restore();
    }
    // tire sidewall
    circ(ctx, 0, 0, r - 1);
    fillS(ctx, rg(ctx, -r * 0.36, -r * 0.36, r * 0.1, r * 1.38,
      [[0, RUBBER_L], [0.55, RUBBER], [1, RUBBER_D]]), 2.8);
    circ(ctx, 0, 0, r * 0.74);
    ctx.strokeStyle = 'rgba(62,49,40,0.42)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // colored rim + cream hubcap
    circ(ctx, 0, 0, r * 0.62);
    fillS(ctx, rg(ctx, -r * 0.24, -r * 0.24, r * 0.06, r * 0.82,
      [[0, lit(rim)], [0.55, rim], [1, dim(rim)]]), 2.2);
    circ(ctx, 0, 0, r * 0.45);
    fillS(ctx, rg(ctx, -r * 0.18, -r * 0.18, r * 0.04, r * 0.62,
      [[0, '#FFF8E8'], [0.6, HUB], [1, '#DCC7A4']]), 1.8);
    // rotating spokes / studs make spin legible
    var spokes = opt.spokes || 5;
    for (var k = 0; k < spokes; k++) {
      ctx.save();
      ctx.rotate(spin + k * TAU / spokes);
      rr(ctx, r * 0.19, -2.1, r * 0.2, 4.2, 2);
      fillS(ctx, dim(rim), 1.2);
      ctx.restore();
    }
    bolt(ctx, 0, 0, clamp(r * 0.145, 2.6, 3.8));
    rimArc(ctx, 0, 0, r * 0.86, -2.55, -1.55, 0.5);
    ctx.restore();
  }

  function tractorWheel(ctx, cx, cy, r, spin) {
    ctx.save();
    ctx.translate(cx, cy);
    // oversized angled chevron lugs
    var n = 12;
    for (var i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate(spin + i * TAU / n);
      poly(ctx, [[r - 8, -5.2], [r + 3, -2.4], [r + 3, 4.2], [r - 8, 5.2]]);
      fillS(ctx, i % 2 ? RUBBER_L : '#6B5C50', 1.6);
      strokeLine(ctx, r - 5, -2.8, r + 1.5, -1.2, GLOW + '0.28)', 1.4);
      ctx.restore();
    }
    circ(ctx, 0, 0, r - 2);
    fillS(ctx, rg(ctx, -r * 0.35, -r * 0.35, r * 0.1, r * 1.4,
      [[0, RUBBER_L], [0.55, RUBBER], [1, RUBBER_D]]), 2.8);
    circ(ctx, 0, 0, r * 0.62);
    fillS(ctx, rg(ctx, -r * 0.22, -r * 0.22, r * 0.05, r * 0.82,
      [[0, YELLOW_L], [0.55, YELLOW], [1, YELLOW_D]]), 2.4);
    circ(ctx, 0, 0, r * 0.42);
    fillS(ctx, rg(ctx, -r * 0.14, -r * 0.14, r * 0.04, r * 0.56,
      [[0, '#FFF8E8'], [0.6, HUB], [1, '#DCC7A4']]), 1.8);
    for (var k = 0; k < 6; k++) {
      ctx.save();
      ctx.rotate(spin + k * TAU / 6);
      rr(ctx, r * 0.21, -1.8, r * 0.15, 3.6, 1.6);
      fillS(ctx, YELLOW_D, 1.2);
      ctx.restore();
    }
    bolt(ctx, 0, 0, clamp(r * 0.13, 3, 4.2));
    rimArc(ctx, 0, 0, r * 0.82, -2.5, -1.5, 0.45);
    ctx.restore();
  }

  function stadiumPoint(x0, x1, cy, r, s, straight, perim) {
    s = ((s % perim) + perim) % perim;
    var arc = Math.PI * r;
    if (s < straight) return { x: x0 + s, y: cy - r, a: 0 };
    if (s < straight + arc) {
      var th = -Math.PI / 2 + (s - straight) / r;
      return { x: x1 + r * Math.cos(th), y: cy + r * Math.sin(th), a: th + Math.PI / 2 };
    }
    if (s < 2 * straight + arc) return { x: x1 - (s - straight - arc), y: cy + r, a: Math.PI };
    var th2 = Math.PI / 2 + (s - 2 * straight - arc) / r;
    return { x: x0 + r * Math.cos(th2), y: cy + r * Math.sin(th2), a: th2 + Math.PI / 2 };
  }

  function trackBelt(ctx, x0, x1, cy, h, spin, rollerXs) {
    var r = h / 2;
    var straight = x1 - x0;
    var perim = 2 * straight + TAU * r;
    ctx.beginPath();
    ctx.moveTo(x0, cy - r);
    ctx.lineTo(x1, cy - r);
    ctx.arc(x1, cy, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x0, cy + r);
    ctx.arc(x0, cy, r, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    fillS(ctx, lg(ctx, x0, cy - r, x1, cy + r,
      [[0, RUBBER_L], [0.5, RUBBER], [1, RUBBER_D]]), 2.8);
    // chunky cleats travelling around the belt with wheelSpin
    var count = Math.max(16, Math.round(perim / 11));
    var pitch = perim / count;
    var offset = ((spin * r) % pitch + pitch) % pitch;
    for (var i = 0; i < count; i++) {
      var pt = stadiumPoint(x0, x1, cy, r, i * pitch + offset, straight, perim);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.a);
      rr(ctx, -4, -3.2, 8, 6.4, 2);
      fillS(ctx, i % 2 ? '#6B5C50' : RUBBER_L, 1.5);
      strokeLine(ctx, -2.5, -1.8, 2.5, -1.8, GLOW + '0.28)', 1.3);
      ctx.restore();
    }
    strokeLine(ctx, x0 + 5, cy - r + 3.2, x1 - 5, cy - r + 3.2, GLOW + '0.3)', 1.8);
    // rollers with cream hubcaps + central bolts
    for (var j = 0; j < rollerXs.length; j++) {
      var rx = rollerXs[j];
      var rr0 = r * (j === 0 || j === rollerXs.length - 1 ? 0.64 : 0.56);
      circ(ctx, rx, cy, rr0);
      fillS(ctx, lg(ctx, rx - rr0, cy - rr0, rx + rr0, cy + rr0,
        [[0, STEEL_L], [0.5, STEEL], [1, STEEL_D]]), 2);
      circ(ctx, rx, cy, rr0 * 0.62);
      fillS(ctx, HUB, 1.6);
      var ba = spin + j * 0.6;
      strokeLine(ctx, rx - Math.cos(ba) * rr0 * 0.34, cy - Math.sin(ba) * rr0 * 0.34,
                 rx + Math.cos(ba) * rr0 * 0.34, cy + Math.sin(ba) * rr0 * 0.34, INK, 1.5);
      bolt(ctx, rx, cy, 2.6);
    }
  }

  function kidDriver(ctx, cx, bottomY, s) {
    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(s, s);
    // torso + overalls
    clayBox(ctx, -17, -20, 34, 22, 8, TEAL, 1.8);
    strokeLine(ctx, -8, -19, -8, -2, YELLOW_L, 2.4);
    strokeLine(ctx, 8, -19, 8, -2, YELLOW_L, 2.4);
    bolt(ctx, -8, -15, 2); bolt(ctx, 8, -15, 2);
    // little hands gripping a steering wheel
    strokeLine(ctx, -16, -11, -22, -18, '#F0A97E', 3.2);
    strokeLine(ctx, 16, -11, 22, -18, '#F0A97E', 3.2);
    circ(ctx, -22, -18, 3); fillS(ctx, '#F5C79C', 1.5);
    circ(ctx, 22, -18, 3); fillS(ctx, '#F5C79C', 1.5);
    // neck + cheerful face
    rr(ctx, -4.5, -25, 9, 8, 3); fillS(ctx, '#EAB88C', 1.5);
    clayBall(ctx, 0, -33, 12, '#F3C9A0', 2);
    circ(ctx, -4.2, -34, 1.7); ctx.fillStyle = INK; ctx.fill();
    circ(ctx, 4.6, -34, 1.7); ctx.fillStyle = INK; ctx.fill();
    circ(ctx, -4.7, -34.7, 0.6); ctx.fillStyle = SUN; ctx.fill();
    circ(ctx, 4.1, -34.7, 0.6); ctx.fillStyle = SUN; ctx.fill();
    ctx.beginPath();
    ctx.arc(0.2, -29, 4.2, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    circ(ctx, -8, -30, 2.3); ctx.fillStyle = 'rgba(232,115,42,0.32)'; ctx.fill();
    circ(ctx, 8.3, -30, 2.3); ctx.fillStyle = 'rgba(232,115,42,0.32)'; ctx.fill();
    // #F2B632 hard hat with brim + crown ridge
    ctx.beginPath();
    ctx.arc(0, -38, 12.2, Math.PI, 0);
    ctx.closePath();
    fillS(ctx, clayG(ctx, -12, -50, 24, 12, YELLOW), 1.8);
    clayBox(ctx, -15.5, -40, 31, 5, 2.4, YELLOW_L, 1.6);
    strokeLine(ctx, 0, -50, 0, -40, YELLOW_D, 1.6);
    circ(ctx, -5.5, -44, 2.2); ctx.fillStyle = GLOW + '0.72)'; ctx.fill();
    ctx.restore();
  }

  function cab(ctx, x, y, w, h, opt) {
    opt = opt || {};
    var body = opt.body || YELLOW;
    var roof = opt.roof || CREAM;
    clayBox(ctx, x, y, w, h, 9, body, 2.6);
    clayBox(ctx, x - 5, y - 7, w + 10, 12, 5, roof, 2.5);
    var wx = x + 7, wy = y + 10, ww = w - 14, wh = h - 21;
    rr(ctx, wx, wy, ww, wh, 5);
    fillS(ctx, lg(ctx, wx, wy, wx + ww * 0.7, wy + wh,
      [[0, GLASS_L], [0.55, GLASS], [1, GLASS_D]]), 2);
    ctx.save();
    rr(ctx, wx, wy, ww, wh, 5);
    ctx.clip();
    var ds = Math.min(ww / 42, wh / 44);
    kidDriver(ctx, wx + ww * 0.50, wy + wh + 10 * ds, ds);
    // diagonal specular glass sheen + secondary glint
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.66, wy - 4);
    ctx.lineTo(wx + ww * 0.98, wy - 4);
    ctx.lineTo(wx + ww * 0.46, wy + wh + 4);
    ctx.lineTo(wx + ww * 0.20, wy + wh + 4);
    ctx.closePath();
    ctx.fillStyle = GLOW + '0.34)';
    ctx.fill();
    strokeLine(ctx, wx + ww * 0.84, wy + 3, wx + ww * 0.58, wy + wh * 0.55, GLOW + '0.55)', 2);
    ctx.restore();
    rr(ctx, wx, wy, ww, wh, 5);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    // door seam + handle
    strokeLine(ctx, x + 4, y + h - 7, x + w - 4, y + h - 7, 'rgba(62,49,40,0.32)', 1.6);
    clayBox(ctx, x + w - 13, y + h - 15, 8, 4, 1.5, dim(body), 1.5, true);
  }

  /* ---------- motorized machines ---------- */

  function drawBulldozer(ctx, p, t) {
    var active = !!p.active;
    var spin = val(p, 'wheelSpin', active ? t * 2.6 : 0);
    var liftRaw = p.liftY != null ? axis(p, 'liftY', 70, 0) : (p.boomAngle != null ? boomAxis(p, 0) : (active ? Math.sin(t * 2) * 0.4 : 0));
    var lift = clamp(liftRaw, -1, 1);
    var bladeY = -42 - lift * 25;
    var bladeTilt = clamp(num(p.tilt), -0.5, 0.5) * 0.18;

    trackBelt(ctx, -78, 28, -20, 36, spin, [-62, -36, -10, 14]);
    clayBox(ctx, -70, -34, 90, 14, 6, YELLOW_D, 2.4);
    for (var i = 0; i < 4; i++) bolt(ctx, -60 + i * 24, -27, 2.3);

    // main body + rear counterweight + louvered engine hood
    clayBox(ctx, -84, -66, 116, 33, 9, YELLOW, 2.6);
    clayBox(ctx, -94, -60, 15, 27, 5, ORANGE, 2.6);
    clayBox(ctx, -84, -86, 60, 24, 8, YELLOW, 2.6);
    for (var v = 0; v < 3; v++) strokeLine(ctx, -76 + v * 9, -80, -80 + v * 9, -67, '#A87524', 2.2);
    clayBox(ctx, -72, -108, 10, 24, 3, '#6E6054', 2);
    clayBox(ctx, -75, -110, 16, 5, 2, '#5C4E43', 1.8);
    exhaust(ctx, -67, -110, active, t);

    // ROPS canopy + cab + amber beacon
    strokeLine(ctx, -35, -64, -35, -131, '#6E6054', 5.5);
    strokeLine(ctx, -35, -131, -7, -131, '#6E6054', 5.5);
    cab(ctx, -32, -128, 56, 64);
    beacon(ctx, -5, -134, active, t);

    // twin push arms (upper steel + lower orange) & hydraulic cylinder
    clayBox(ctx, 18, -58, 11, 12, 3, YELLOW_L, 2);
    beam(ctx, 12, -48, 48, bladeY - 20, 9.5, STEEL);
    beam(ctx, -2, -58, 47, bladeY - 7, 8.5, ORANGE);
    piston(ctx, -10, -62, 44, bladeY - 12, 5.5);
    bolt(ctx, 12, -48, 3); bolt(ctx, -2, -58, 3);

    // ribbed curved dozer blade with bolted steel cutting edge
    ctx.save();
    ctx.translate(49, bladeY);
    ctx.rotate(bladeTilt);
    ctx.beginPath();
    ctx.moveTo(-5, -36);
    ctx.quadraticCurveTo(26, -32, 37, -13);
    ctx.lineTo(42, 9);
    ctx.lineTo(20, 11);
    ctx.quadraticCurveTo(14, -9, -5, -15);
    ctx.closePath();
    fillS(ctx, clayG(ctx, -5, -36, 47, 47, ORANGE), 3);
    // reinforcing ribs
    for (var b = 0; b < 3; b++) {
      strokeLine(ctx, 2 + b * 10, -27 + b * 3, 12 + b * 9, -11 + b * 3, 'rgba(62,49,40,0.42)', 2.2);
      strokeLine(ctx, 3 + b * 10, -28 + b * 3, 13 + b * 9, -12 + b * 3, GLOW + '0.42)', 1.6);
    }
    ctx.beginPath();
    ctx.moveTo(20, 11); ctx.lineTo(42, 9); ctx.lineTo(43, 15); ctx.lineTo(21, 17); ctx.closePath();
    fillS(ctx, lg(ctx, 20, 9, 43, 17, [[0, STEEL_L], [1, STEEL_D]]), 2.2);
    for (var r = 0; r < 3; r++) bolt(ctx, 24 + r * 6, 13, 1.9);
    strokeLine(ctx, 0, -31, 28, -20, GLOW + '0.62)', 2.2);
    ctx.restore();
  }

  function drawExcavator(ctx, p, t) {
    var active = !!p.active;
    var spin = val(p, 'wheelSpin', active ? t * 2.2 : 0);
    var boom = clamp(p.boomAngle != null ? boomAxis(p, 0) : (active ? Math.sin(t * 1.9) * 0.55 : 0), -1, 1);
    var curl = clamp(p.bucketCurl != null ? num(p.bucketCurl) : (active ? Math.sin(t * 1.9 + 0.9) * 0.7 : 0), -1, 1);
    var a1 = 0.72 + boom * 0.45;
    var a2 = -1.05 + boom * 0.55;
    var p0x = 20, p0y = -88, L1 = 52, L2 = 54;
    var p1x = p0x + L1 * Math.cos(a1), p1y = p0y - L1 * Math.sin(a1);
    var p2x = p1x + L2 * Math.cos(a2), p2y = p1y - L2 * Math.sin(a2);

    trackBelt(ctx, -74, 34, -18, 34, spin, [-58, -32, -6, 20]);
    clayBox(ctx, -66, -26, 92, 12, 5, YELLOW_D, 2.4);

    // rotating house with counterweight + louvers + cab
    clayBox(ctx, -78, -78, 104, 46, 10, YELLOW, 2.6);
    clayBox(ctx, -82, -74, 24, 40, 7, ORANGE, 2.6);
    for (var k = 0; k < 3; k++) strokeLine(ctx, -62 + k * 7, -72, -65 + k * 7, -60, '#B57E22', 2.2);
    clayBox(ctx, -64, -100, 9, 24, 3, '#6E6054', 2);
    exhaust(ctx, -59, -100, active, t);
    cab(ctx, -50, -130, 48, 56);
    beacon(ctx, -26, -134, active, t);

    // boom + stick + chrome hydraulic pistons + pinned joints
    piston(ctx, 2, -76, p0x + (p1x - p0x) * 0.48, p0y + (p1y - p0y) * 0.48, 6);
    beam(ctx, p0x, p0y, p1x, p1y, 15, YELLOW);
    beam(ctx, p0x, p0y + 5, p1x, p1y + 5, 5.5, ORANGE);
    piston(ctx, p0x + (p1x - p0x) * 0.72, p0y + (p1y - p0y) * 0.72,
               p1x + (p2x - p1x) * 0.42, p1y + (p2y - p1y) * 0.42, 5.5);
    beam(ctx, p1x, p1y, p2x, p2y, 12.5, YELLOW_L);
    var joints = [[p0x, p0y, 7.5], [p1x, p1y, 7], [p2x, p2y, 6]];
    for (var j = 0; j < joints.length; j++) {
      clayBall(ctx, joints[j][0], joints[j][1], joints[j][2], '#8A7A6B', 2);
      bolt(ctx, joints[j][0], joints[j][1], 2.6);
    }

    // toothed steel bucket with clay scoop
    ctx.save();
    ctx.translate(p2x, p2y);
    ctx.rotate(-0.55 + curl * 0.9);
    ctx.beginPath();
    ctx.moveTo(-5, -11);
    ctx.quadraticCurveTo(27, -15, 34, 4);
    ctx.quadraticCurveTo(32, 24, 6, 26);
    ctx.lineTo(-7, 19);
    ctx.closePath();
    fillS(ctx, lg(ctx, -7, -14, 34, 26, [[0, STEEL_L], [0.52, STEEL], [1, STEEL_D]]), 2.8);
    ctx.beginPath();
    ctx.moveTo(2, -12); ctx.quadraticCurveTo(19, -13, 27, -2);
    ctx.lineTo(6, 2); ctx.closePath();
    fillS(ctx, clayG(ctx, 2, -12, 25, 14, CLAY), 1.8);
    for (var tooth = 0; tooth < 4; tooth++) {
      ctx.beginPath();
      ctx.moveTo(-5 + tooth * 6.5, 19);
      ctx.lineTo(-9 + tooth * 6.5, 28);
      ctx.lineTo(1 + tooth * 6.5, 24);
      ctx.closePath();
      fillS(ctx, STEEL_D, 1.6);
    }
    bolt(ctx, 4, 7, 2.2); bolt(ctx, 14, 10, 2.2);
    strokeLine(ctx, 6, -7, 26, -4, GLOW + '0.6)', 1.8);
    ctx.restore();
  }

  function drawDumptruck(ctx, p, t) {
    var active = !!p.active;
    var spin = val(p, 'wheelSpin', active ? t * 2.8 : 0);
    var tiltRaw = p.tilt != null ? num(p.tilt) : (p.liftY != null ? axis(p, 'liftY', 70, 0) : (active ? Math.max(0, Math.sin(t * 1.8)) : 0));
    var tilt = clamp(tiltRaw, 0, 1);
    var a = tilt * 0.58;

    wheel(ctx, -54, -23, 22, spin);
    wheel(ctx, -22, -23, 22, spin + 0.3);
    wheel(ctx, 56, -22, 21, spin);
    clayBox(ctx, -84, -52, 164, 16, 5, '#6E6054', 2.6);
    clayBox(ctx, -89, -46, 11, 11, 3, STEEL, 2.2);
    clayBox(ctx, 75, -46, 11, 12, 3, STEEL, 2.2);

    clayBox(ctx, 22, -66, 58, 18, 6, ORANGE, 2.6);
    cab(ctx, 26, -110, 54, 58, { body: ORANGE, roof: CREAM });
    clayBox(ctx, 72, -68, 14, 17, 4, YELLOW_D, 2.2);
    clayBox(ctx, 79, -64, 6, 7, 2, '#FFF0B8', 1.5);
    for (var g = 0; g < 3; g++) strokeLine(ctx, 78, -55 + g * 3, 85, -55 + g * 3, '#7B5330', 1.5);
    clayBox(ctx, 18, -104, 8, 40, 3, '#6E6054', 2);
    exhaust(ctx, 22, -104, active, t);
    beacon(ctx, 52, -114, active, t);

    var px = -80, py = -52;
    var endX = px + 72 * Math.cos(a) + (-6) * Math.sin(a);
    var endY = py - 72 * Math.sin(a) + (-6) * Math.cos(a);
    piston(ctx, 4, -48, endX, endY, 6);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-a);
    // ribbed tilting bed
    clayPoly(ctx, [[0, -39], [114, -39], [110, 0], [2, 0]], YELLOW, 2.8);
    for (var r = 0; r < 5; r++) {
      var rx = 14 + r * 21;
      strokeLine(ctx, rx, -35, rx, -4, 'rgba(62,49,40,0.32)', 2.2);
      strokeLine(ctx, rx + 2, -35, rx + 2, -4, GLOW + '0.45)', 1.5);
    }
    clayBox(ctx, 0, -42, 114, 7, 2.5, ORANGE, 2.2);
    // hinged tailgate at the rear
    clayBox(ctx, -4, -38, 8, 38, 2.5, ORANGE_L, 2.2);
    for (var tg = 0; tg < 3; tg++) strokeLine(ctx, -2, -30 + tg * 11, 2, -30 + tg * 11, ORANGE_D, 1.8);
    bolt(ctx, -1, -35, 2); bolt(ctx, -1, -4, 2);
    // heaped clay load
    ctx.beginPath();
    ctx.moveTo(10, -39);
    ctx.quadraticCurveTo(30, -62, 56, -54);
    ctx.quadraticCurveTo(82, -47, 104, -39);
    ctx.closePath();
    fillS(ctx, clayG(ctx, 10, -62, 94, 23, CLAY), 2.2);
    strokeLine(ctx, 24, -47, 48, -56, GLOW + '0.5)', 2);
    strokeLine(ctx, 62, -49, 84, -43, 'rgba(62,49,40,0.24)', 1.8);
    if (tilt > 0.2) {
      for (var c = 0; c < 3; c++) {
        var ph = ((t * 1.4 + c / 3) % 1);
        var cx = -8 - ph * 22;
        var cy = -36 + ph * 40 + c * 3;
        clayBall(ctx, cx, cy, 3.8 - ph * 1.3, CLAY, 1.5);
      }
    }
    ctx.restore();
  }

  function drawCrane(ctx, p, t) {
    var active = !!p.active;
    var spin = val(p, 'wheelSpin', active ? t * 1.6 : 0);
    var ext = clamp(val(p, 'armExtend', 0), 0, 1);
    var lift = clamp(p.liftY != null ? axis(p, 'liftY', 70, 0) : (active ? Math.sin(t * 1.6) * 0.6 : 0), -1, 1);
    var a = 0.62 + boomAxis(p, 0) * 0.3;
    var pivotX = -18, pivotY = -92;
    var L = 114 + ext * 18;
    var tipX = pivotX + L * Math.cos(a), tipY = pivotY - L * Math.sin(a);
    var nx = -Math.sin(a), ny = Math.cos(a);

    wheel(ctx, -60, -21, 20, spin);
    wheel(ctx, -28, -21, 20, spin);
    wheel(ctx, 54, -21, 20, spin);
    clayBox(ctx, -86, -48, 162, 16, 5, '#6E6054', 2.6);
    // stabilizing outriggers with orange foot pads
    var oy = -46 - ext * 5;
    beam(ctx, -74, oy, -74, -5, 7.5, STEEL);
    beam(ctx, 40, oy, 40, -5, 7.5, STEEL);
    clayBox(ctx, -84, -8, 19, 7, 2.5, ORANGE, 2);
    clayBox(ctx, 31, -8, 19, 7, 2.5, ORANGE, 2);

    clayBox(ctx, 28, -62, 56, 18, 6, YELLOW, 2.6);
    cab(ctx, 36, -102, 46, 54);
    clayBox(ctx, 24, -98, 8, 36, 3, '#6E6054', 2);
    exhaust(ctx, 28, -98, active, t);
    beacon(ctx, 58, -106, active, t);

    clayBox(ctx, -86, -84, 36, 27, 6, ORANGE, 2.6);
    for (var s = 0; s < 3; s++) strokeLine(ctx, -79 + s * 10, -80, -83 + s * 10, -60, '#9A4E1F', 2.2);
    clayBox(ctx, -50, -94, 68, 32, 7, YELLOW, 2.6);
    rr(ctx, -44, -88, 22, 18, 4);
    fillS(ctx, lg(ctx, -44, -88, -22, -70, [[0, GLASS_L], [1, GLASS_D]]), 1.8);
    strokeLine(ctx, -30, -86, -38, -72, GLOW + '0.62)', 1.8);

    // lattice boom with diagonals
    strokeLine(ctx, pivotX + nx * 8.5, pivotY + ny * 8.5, tipX + nx * 5, tipY + ny * 5, INK, 10);
    strokeLine(ctx, pivotX - nx * 8.5, pivotY - ny * 8.5, tipX - nx * 5, tipY - ny * 5, INK, 10);
    strokeLine(ctx, pivotX + nx * 8.5, pivotY + ny * 8.5, tipX + nx * 5, tipY + ny * 5, YELLOW_D, 5.6);
    strokeLine(ctx, pivotX - nx * 8.5, pivotY - ny * 8.5, tipX - nx * 5, tipY - ny * 5, YELLOW_L, 5.6);
    var segs = 7;
    for (var i = 0; i < segs; i++) {
      var f0 = i / segs, f1 = (i + 1) / segs;
      var w0 = 8.5 - 3.5 * f0, w1 = 8.5 - 3.5 * f1;
      var ax = pivotX + L * f0 * Math.cos(a), ay = pivotY - L * f0 * Math.sin(a);
      var bx = pivotX + L * f1 * Math.cos(a), by = pivotY - L * f1 * Math.sin(a);
      strokeLine(ctx, ax + nx * w0, ay + ny * w0, bx - nx * w1, by - ny * w1, '#9A742C', 2);
      strokeLine(ctx, ax - nx * w0, ay - ny * w0, bx + nx * w1, by + ny * w1, '#9A742C', 2);
    }
    piston(ctx, -26, -88, pivotX + L * 0.36 * Math.cos(a), pivotY - L * 0.36 * Math.sin(a), 6.5);
    clayBall(ctx, pivotX, pivotY, 7.5, '#8A7A6B', 2);
    bolt(ctx, pivotX, pivotY, 2.6);
    clayBall(ctx, tipX, tipY, 8.5, YELLOW_L, 2.2);
    bolt(ctx, tipX, tipY, 2.6);

    // hoist cable + pulley + hook + suspended timber
    var hookY = tipY + 40 - lift * 22;
    var sway = active ? Math.sin(t * 2.2) * 3 : 0;
    var hx = tipX + sway;
    strokeLine(ctx, tipX, tipY + 7, hx, hookY, '#6E6054', 2.2);
    clayBox(ctx, hx - 8, hookY - 5, 16, 13, 4, ORANGE, 2.2);
    circ(ctx, hx, hookY + 2, 3); fillS(ctx, STEEL_L, 1.5);
    ctx.beginPath();
    ctx.arc(hx + 3, hookY + 11, 5, -0.5, Math.PI * 0.85);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.save();
    ctx.translate(hx, hookY + 17);
    ctx.rotate(sway * 0.008);
    strokeLine(ctx, -20, 0, -20, 8, '#6E6054', 2);
    strokeLine(ctx, 20, 0, 20, 8, '#6E6054', 2);
    clayBox(ctx, -38, 8, 76, 15, 3, WOOD, 2.4);
    strokeLine(ctx, -30, 12, 28, 12, GLOW + '0.55)', 1.5);
    for (var pl = -22; pl <= 22; pl += 15) strokeLine(ctx, pl, 14, pl, 21, 'rgba(110,70,36,0.35)', 1.5);
    ctx.restore();
  }

  function drawMixer(ctx, p, t) {
    var active = !!p.active;
    var spin = val(p, 'drumSpin', active ? t * 2.5 : 0);
    var wheelSpin = val(p, 'wheelSpin', active ? t * 2 : 0);

    wheel(ctx, -58, -21, 20, wheelSpin);
    wheel(ctx, -24, -21, 20, wheelSpin);
    wheel(ctx, 54, -21, 20, wheelSpin);
    clayBox(ctx, -86, -46, 164, 14, 5, '#6E6054', 2.6);
    clayBox(ctx, 26, -62, 56, 18, 6, TEAL, 2.6);
    cab(ctx, 28, -106, 52, 58, { body: TEAL, roof: CREAM });
    clayBox(ctx, 79, -60, 7, 7, 2, '#FFF0B8', 1.5);
    clayBox(ctx, 18, -100, 8, 40, 3, '#6E6054', 2);
    exhaust(ctx, 22, -100, active, t);
    beacon(ctx, 53, -110, active, t);
    clayBox(ctx, 6, -66, 22, 20, 5, CREAM, 2.2);
    beam(ctx, -66, -46, -58, -70, 8.5, STEEL);
    beam(ctx, 14, -46, 8, -70, 8.5, STEEL);

    // tilted drum with spinning spiral bands
    ctx.save();
    ctx.translate(-24, -86);
    ctx.rotate(-0.28);
    rr(ctx, -46, -32, 92, 64, 25);
    fillS(ctx, lg(ctx, -46, -32, 46, 32,
      [[0, '#FFF8E8'], [0.5, CREAM], [1, '#D6BE99']]), 2.8);
    ctx.save();
    rr(ctx, -46, -32, 92, 64, 25);
    ctx.clip();
    var shift = ((spin * 16) % 34 + 34) % 34;
    for (var k = -3; k < 5; k++) {
      var bx = -58 + k * 34 + shift;
      ctx.beginPath();
      ctx.moveTo(bx, -36);
      ctx.lineTo(bx + 13, -36);
      ctx.lineTo(bx - 5, 36);
      ctx.lineTo(bx - 18, 36);
      ctx.closePath();
      ctx.fillStyle = (k % 2 === 0) ? TEAL : ORANGE;
      ctx.fill();
      strokeLine(ctx, bx + 12, -34, bx - 6, 34, GLOW + '0.4)', 1.6);
    }
    ctx.restore();
    rr(ctx, -46, -32, 92, 64, 25);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
    // end rims with rotating crossbars
    ctx.beginPath(); ctx.ellipse(-44, 0, 9, 31, 0, 0, TAU);
    fillS(ctx, clayG(ctx, -53, -31, 18, 62, '#D7C3A2'), 2.2);
    ctx.beginPath(); ctx.ellipse(44, 0, 9, 31, 0, 0, TAU);
    fillS(ctx, clayG(ctx, 35, -31, 18, 62, TEAL_L), 2.2);
    for (var f = 0; f < 4; f++) {
      var fa = spin + f * Math.PI / 2;
      strokeLine(ctx, 44 + Math.cos(fa) * 3, Math.sin(fa) * 25,
                 44 - Math.cos(fa) * 3, -Math.sin(fa) * 25, INK, 1.6);
    }
    bolt(ctx, 44, 0, 2.6);
    strokeLine(ctx, -34, -25, 30, -25, GLOW + '0.62)', 2.6);
    ctx.restore();

    beam(ctx, -68, -68, -90, -34, 9.5, STEEL);
    if (active) {
      ctx.beginPath();
      ctx.moveTo(-90, -34);
      ctx.quadraticCurveTo(-95, -18, -85, -2);
      ctx.lineTo(-75, -2);
      ctx.quadraticCurveTo(-85, -18, -82, -34);
      ctx.closePath();
      fillS(ctx, lg(ctx, -95, -34, -75, -2, [[0, STEEL_L], [1, STEEL_D]]), 1.8);
      clayBall(ctx, -80, -2, 4, CREAM, 1.5);
    }
  }

  function drawTractor(ctx, p, t) {
    var active = !!p.active;
    var spin = val(p, 'wheelSpin', active ? t * 2.4 : 0);
    var plow = clamp(p.boomAngle != null ? boomAxis(p, 0) : (p.liftY != null ? axis(p, 'liftY', 70, 0) : (p.active ? Math.sin(t * 2) * 0.3 : 0)), -1, 1);
    tractorWheel(ctx, -48, -32, 30, spin);
    wheel(ctx, 56, -19, 17, spin * 1.8, { rim: YELLOW_L, lugs: 10 });

    clayBox(ctx, -62, -54, 128, 18, 6, '#6E6054', 2.6);
    // hood + grille + headlamp + exhaust stack
    clayBox(ctx, -6, -76, 78, 32, 10, TEAL, 2.6);
    for (var v = 0; v < 4; v++) strokeLine(ctx, 12 + v * 7, -70, 12 + v * 7, -56, TEAL_D, 2);
    clayBox(ctx, 66, -72, 10, 24, 3, YELLOW_D, 2.2);
    clayBall(ctx, 72, -56, 5, '#FFF0B8', 1.5);
    clayBox(ctx, 10, -108, 8, 34, 3, '#6E6054', 2);
    clayBox(ctx, 8, -110, 12, 5, 2, '#5C4E43', 1.8);
    exhaust(ctx, 14, -110, active, t);

    // open cab + cheerful kid with hard hat + steering wheel
    clayBox(ctx, -56, -65, 30, 13, 4, ORANGE, 2.2);
    kidDriver(ctx, -40, -65, 0.94);
    strokeLine(ctx, -12, -62, -22, -88, '#6E6054', 3.8);
    circ(ctx, -23, -89, 9); fillS(ctx, RUBBER, 2);
    circ(ctx, -23, -89, 4); fillS(ctx, STEEL_L, 1.5);
    strokeLine(ctx, -62, -46, -62, -110, '#6E6054', 5.5);
    strokeLine(ctx, -62, -110, -24, -110, '#6E6054', 5.5);
    strokeLine(ctx, -24, -110, -24, -74, '#6E6054', 5.5);
    beacon(ctx, -62, -114, active, t);

    // rear hydraulic plow
    var py = -30 - plow * 20;
    beam(ctx, -62, -44, -82, py, 8, STEEL);
    piston(ctx, -56, -54, -80, py - 4, 5);
    ctx.save();
    ctx.translate(-86, py);
    ctx.rotate(-0.25 + plow * 0.2);
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(-16, -4, -9, 19);
    ctx.lineTo(3, 19);
    ctx.quadraticCurveTo(0, 0, 7, -20);
    ctx.closePath();
    fillS(ctx, clayG(ctx, -16, -22, 23, 41, ORANGE), 2.4);
    strokeLine(ctx, -2, -17, -8, 10, GLOW + '0.48)', 1.8);
    ctx.restore();
  }

  /* ---------- hand tools & story props ---------- */

  function drawHammer(ctx, p, t) {
    var strike = clamp(axis(p, 'hammerY', 22, p.active ? 0.5 + 0.5 * Math.sin(t * 5.2) : 0), 0, 1);
    var rot = -0.34 + strike * 0.82;
    var drop = strike * 40;

    // wooden post + steel nail
    clayBox(ctx, 24, -48, 21, 48, 4, WOOD, 2.6);
    strokeLine(ctx, 30, -42, 30, -6, 'rgba(120,74,38,0.45)', 1.5);
    strokeLine(ctx, 38, -40, 38, -10, 'rgba(120,74,38,0.35)', 1.4);
    clayBox(ctx, 31, -56, 6, 9, 2, STEEL, 1.8);
    clayBox(ctx, 27, -58, 14, 5, 2, STEEL_L, 1.8);

    ctx.save();
    ctx.translate(-20, -10 + drop);
    ctx.rotate(rot);
    // chunky tapered wood handle with orange grip
    clayPoly(ctx, [[-6.5, 0], [6.5, 0], [5.2, -112], [-5.2, -112]], WOOD, 2.6);
    for (var g = 0; g < 3; g++) strokeLine(ctx, -2 + g * 2, -14, -2 + g * 2, -44, 'rgba(120,74,38,0.42)', 1.4);
    clayBox(ctx, -7, -15, 14, 15, 4, ORANGE, 2);
    // exaggerated iron head: flat face + curved claw
    ctx.beginPath();
    ctx.moveTo(-40, -128);
    ctx.lineTo(36, -128);
    ctx.lineTo(40, -122);
    ctx.lineTo(36, -97);
    ctx.lineTo(-34, -97);
    ctx.quadraticCurveTo(-44, -98, -46, -112);
    ctx.quadraticCurveTo(-40, -108, -34, -112);
    ctx.lineTo(-38, -126);
    ctx.closePath();
    fillS(ctx, clayG(ctx, -46, -128, 86, 31, STEEL), 2.8);
    clayBox(ctx, 34, -126, 8, 27, 3, STEEL_L, 2);
    strokeLine(ctx, -28, -122, 28, -122, GLOW + '0.72)', 2.2);
    bolt(ctx, -5, -112, 2.4); bolt(ctx, 6, -112, 2.4);
    ctx.restore();

    if (strike > 0.75) {
      var a = (strike - 0.75) / 0.25;
      ctx.save();
      ctx.globalAlpha = a;
      for (var i = 0; i < 4; i++) {
        var ang = -2.4 + i * 0.42;
        strokeLine(ctx, 34 + Math.cos(ang) * 8, -56 + Math.sin(ang) * 8,
                   34 + Math.cos(ang) * (17 + a * 5), -56 + Math.sin(ang) * (17 + a * 5), YELLOW, 2.4);
      }
      ctx.restore();
    }
  }

  function drawSaw(ctx, p, t) {
    var stroke = p.active ? Math.sin(t * 11) * 7 : axis(p, 'hammerY', 22, 0) * 8;
    // wooden plank with grain + saw kerf
    clayBox(ctx, -84, -20, 168, 20, 3, WOOD_L, 2.6);
    strokeLine(ctx, -74, -13, 74, -13, 'rgba(140,88,44,0.42)', 1.5);
    strokeLine(ctx, -70, -6, 68, -6, 'rgba(140,88,44,0.32)', 1.4);
    ctx.beginPath();
    ctx.moveTo(18, -20); ctx.lineTo(22, -12); ctx.lineTo(18, -5);
    ctx.strokeStyle = '#8C582C'; ctx.lineWidth = 2; ctx.stroke();

    ctx.save();
    ctx.translate(stroke, 0);
    // bold triangular teeth silhouette
    ctx.beginPath();
    ctx.moveTo(-70, -62);
    ctx.lineTo(78, -49);
    ctx.lineTo(84, -41);
    var teeth = 13;
    for (var i = 0; i < teeth; i++) {
      var x1 = 82 - (i + 1) * (152 / teeth);
      var xm = 82 - (i + 0.5) * (152 / teeth);
      ctx.lineTo(xm, -30);
      ctx.lineTo(x1, -41 + i * 0.4);
    }
    ctx.closePath();
    fillS(ctx, lg(ctx, 0, -62, 0, -30, [[0, STEEL_L], [0.5, STEEL], [1, STEEL_D]]), 2.8);
    strokeLine(ctx, -62, -56, 70, -45, GLOW + '0.78)', 2.2);
    bolt(ctx, -60, -51, 2.4); bolt(ctx, -50, -50, 2.4);
    // chunky D-handle
    clayBox(ctx, -98, -68, 17, 44, 7, WOOD, 2.6);
    clayBox(ctx, -88, -68, 32, 11, 4, WOOD_L, 2.4);
    clayBox(ctx, -88, -34, 32, 11, 4, WOOD_D, 2.4);
    bolt(ctx, -79, -62, 2.2); bolt(ctx, -79, -28, 2.2);
    ctx.restore();

    if (p.active) {
      for (var d = 0; d < 4; d++) {
        var ph = ((t * 2.2 + d * 0.25) % 1);
        clayBall(ctx, 20 + Math.sin(d * 2.3) * 10 + ph * 8, -22 - ph * 14, 2.1 - ph * 0.6, WOOD_L, 1.2);
      }
    }
  }

  function drawLadder(ctx, p, t) {
    var ext = clamp(p.armExtend != null ? num(p.armExtend) : axis(p, 'liftY', 70, 0), 0, 1);
    var topY = -136 - ext * 24;
    // rear A-frame leg + front rails
    beam(ctx, 30, -2, 12, topY + 8, 8.5, WOOD_D);
    beam(ctx, -42, -2, -17, topY, 9.5, WOOD);
    beam(ctx, 42, -2, 17, topY, 9.5, WOOD_L);
    // wide rungs with peg heads
    for (var i = 1; i <= 5; i++) {
      var f = i / 6;
      var y = -2 + (topY + 2) * f;
      var half = 42 - 25 * f;
      clayBox(ctx, -half + 2, y - 4.5, (half - 2) * 2, 9, 2.5, i % 2 ? WOOD_L : WOOD, 2.2);
      strokeLine(ctx, -half + 7, y - 1.5, half - 7, y - 1.5, GLOW + '0.55)', 1.5);
      bolt(ctx, -half + 6, y, 1.8); bolt(ctx, half - 6, y, 1.8);
    }
    if (ext > 0.25) {
      for (var e = 0; e < 2; e++) {
        var ey = topY + 10 + e * 16;
        var eh = 19 - e * 3;
        clayBox(ctx, -eh, ey - 3, eh * 2, 6, 2, CREAM, 1.8);
      }
    }
    // top platform + orange safety rail + brace
    clayBox(ctx, -21, topY - 8, 42, 10, 3, WOOD_L, 2.4);
    clayBox(ctx, -19, topY - 16, 38, 9, 2.5, ORANGE, 2.2);
    strokeLine(ctx, -25, topY + 40, 25, topY + 40, WOOD_D, 4);
    clayBox(ctx, -46, -4, 13, 5, 2, RUBBER, 1.8);
    clayBox(ctx, 33, -4, 13, 5, 2, RUBBER, 1.8);
    bolt(ctx, 0, topY - 4, 2.6);
  }

  function drawRoof(ctx, p, t) {
    var lift = p.liftY != null ? axis(p, 'liftY', 70, 0) : (p.active ? Math.sin(t * 1.8) * 0.2 : 0);
    var dy = -lift * 22;
    ctx.save();
    ctx.translate(0, dy);
    ctx.rotate(clamp(num(p.tilt), -1, 1) * 0.12 + (p.active ? Math.sin(t * 2) * 0.02 : 0));
    // timber eave + rafter ends
    clayBox(ctx, -86, -24, 172, 12, 3, WOOD, 2.6);
    for (var rf = 0; rf < 5; rf++) {
      clayBox(ctx, -76 + rf * 36, -13, 8, 8, 2, WOOD_D, 1.8);
    }
    // staggered terracotta tile rows tapering to a bold ridge
    var rows = [
      { y: -42, x: -86, w: 172, n: 7 },
      { y: -58, x: -74, w: 148, n: 6 },
      { y: -74, x: -58, w: 116, n: 5 },
      { y: -90, x: -40, w: 80, n: 4 }
    ];
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var tw = row.w / row.n;
      for (var j = 0; j < row.n; j++) {
        var tx = row.x + j * tw;
        ctx.beginPath();
        ctx.moveTo(tx + 1, row.y + 18);
        ctx.lineTo(tx + 1, row.y + 5);
        ctx.quadraticCurveTo(tx + tw / 2, row.y - 6, tx + tw - 1, row.y + 5);
        ctx.lineTo(tx + tw - 1, row.y + 18);
        ctx.closePath();
        fillS(ctx, (r + j) % 2 ? TERRA : TERRA_L, 2.2);
        strokeLine(ctx, tx + tw * 0.45, row.y + 2, tx + tw * 0.45, row.y + 15, GLOW + '0.5)', 1.5);
      }
    }
    // sloping bargeboards emphasize the pitched silhouette
    beam(ctx, -86, -24, -40, -94, 6, WOOD_L);
    beam(ctx, 86, -24, 40, -94, 6, WOOD_D);
    clayBox(ctx, -42, -100, 84, 11, 5, CLAY_D, 2.4);
    strokeLine(ctx, -34, -97, 34, -97, GLOW + '0.55)', 1.8);
    ctx.restore();
  }

  function drawPaint(ctx, p, t) {
    var tilt = p.tilt != null ? num(p.tilt) : (p.active ? 0.36 + 0.2 * Math.sin(t * 2.4) : axis(p, 'hammerY', 22, 0));
    var pouring = Math.abs(tilt) > 0.2;
    ctx.save();
    ctx.translate(24, -2);
    ctx.rotate(-tilt * 0.42);
    ctx.translate(-24, 2);

    // wire bail handle
    ctx.beginPath();
    ctx.moveTo(-40, -90);
    ctx.quadraticCurveTo(0, -146, 40, -90);
    ctx.strokeStyle = '#6E6054'; ctx.lineWidth = 3; ctx.stroke();
    clayBox(ctx, -10, -132, 20, 8, 3.5, WOOD, 2);

    // tapered bucket body + label
    clayPoly(ctx, [[-44, -92], [44, -92], [35, -2], [-35, -2]], CREAM, 2.8);
    clayBox(ctx, -41, -68, 82, 31, 3, TEAL, 2);
    clayBall(ctx, 0, -53, 9, YELLOW_L, 1.5);
    for (var sp = 0; sp < 6; sp++) {
      var sa = sp * TAU / 6;
      strokeLine(ctx, 0, -53, Math.cos(sa) * 12, -53 + Math.sin(sa) * 12, YELLOW_D, 1.6);
    }
    // thick paint drip over the rim
    ctx.beginPath();
    ctx.moveTo(12, -92); ctx.lineTo(27, -92); ctx.lineTo(27, -60);
    ctx.quadraticCurveTo(27, -49, 19.5, -49);
    ctx.quadraticCurveTo(12, -49, 12, -60);
    ctx.closePath();
    fillS(ctx, clayG(ctx, 12, -92, 15, 43, YELLOW), 1.8);
    ctx.beginPath(); ctx.ellipse(0, -92, 44, 9, 0, 0, TAU);
    fillS(ctx, lg(ctx, -44, -100, 44, -84, [[0, YELLOW_L], [0.55, YELLOW], [1, YELLOW_D]]), 2.6);
    ctx.beginPath(); ctx.ellipse(0, -92, 34, 5, 0, 0, TAU);
    fillS(ctx, YELLOW_D, 0);

    // paint brush leaning in can
    ctx.save();
    ctx.translate(19, -96);
    ctx.rotate(0.28);
    clayBox(ctx, -4.5, -42, 9, 44, 3, WOOD, 2);
    clayBox(ctx, -6, -48, 12, 8, 2, STEEL, 2);
    clayPoly(ctx, [[-6, -48], [6, -48], [9, -62], [-9, -62]], YELLOW_L, 2);
    strokeLine(ctx, -4, -50, -4, -59, YELLOW_D, 1.5);
    ctx.restore();
    ctx.restore();

    if (pouring) {
      var strength = Math.abs(tilt);
      var side = tilt >= 0 ? -1 : 1;
      var lip = rotPt(side * 42, -90, 24, -2, -tilt * 0.42);
      var landX = lip.x + side * (26 + strength * 16);
      ctx.beginPath();
      ctx.moveTo(lip.x, lip.y);
      ctx.quadraticCurveTo(lip.x + side * 26, lip.y + 20, landX, -3);
      ctx.lineTo(landX - side * 10, -3);
      ctx.quadraticCurveTo(lip.x + side * 14, lip.y + 24, lip.x - side * 4, lip.y + 3);
      ctx.closePath();
      fillS(ctx, clayG(ctx, Math.min(lip.x, landX), lip.y, Math.abs(landX - lip.x), -lip.y, YELLOW), 2);
      ctx.beginPath(); ctx.ellipse(landX - side * 4, -2, 21, 6, 0, 0, TAU);
      fillS(ctx, YELLOW_L, 1.8);
      for (var d = 0; d < 3; d++) {
        var ph = ((t * 1.8 + d * 0.33) % 1);
        clayBall(ctx, landX + Math.sin(d * 3) * 7, lip.y + ph * (-lip.y - 4), 2.8 * strength, YELLOW, 1.3);
      }
    } else {
      var ph2 = ((t * 1.4) % 1);
      clayBall(ctx, 40, -112 + ph2 * 56, 3.2, YELLOW, 1.3);
    }
  }

  function drawBridge(ctx, p, t) {
    var dy = -clamp(p.liftY != null ? axis(p, 'liftY', 70, 0) : (p.active ? Math.sin(t * 1.7) * 0.3 : 0), -1, 1) * 20;
    ctx.save();
    ctx.translate(0, dy);
    // water + foam chevrons
    ctx.beginPath();
    ctx.moveTo(-90, -12);
    for (var wx = -90; wx <= 90; wx += 15) {
      ctx.quadraticCurveTo(wx + 7.5, -18 + Math.sin(t * 2 + wx * 0.08) * 2, wx + 15, -12);
    }
    ctx.lineTo(90, 0); ctx.lineTo(-90, 0); ctx.closePath();
    fillS(ctx, lg(ctx, 0, -18, 0, 0, [[0, WATER_L], [0.5, WATER], [1, WATER_D]]), 2.2);
    strokeLine(ctx, -68, -8, -28, -8, WATER_L, 2.2);
    strokeLine(ctx, 22, -7, 66, -7, WATER_L, 2.2);
    // stone abutments with rounded masonry blocks
    clayBox(ctx, -92, -46, 25, 46, 4, '#B7B2A4', 2.6);
    clayBox(ctx, 67, -46, 25, 46, 4, '#B7B2A4', 2.6);
    for (var st = 0; st < 3; st++) {
      rr(ctx, -89, -40 + st * 14, 19, 11, 3);
      fillS(ctx, st % 2 ? '#CFC9B8' : '#DED8C7', 1.6);
      rr(ctx, 70, -40 + st * 14, 19, 11, 3);
      fillS(ctx, st % 2 ? '#DED8C7' : '#CFC9B8', 1.6);
    }
    // arched timber deck with plank seams + peg heads
    ctx.beginPath();
    ctx.moveTo(-76, -44);
    ctx.quadraticCurveTo(0, -68, 76, -44);
    ctx.lineTo(76, -33);
    ctx.quadraticCurveTo(0, -57, -76, -33);
    ctx.closePath();
    fillS(ctx, lg(ctx, -76, -68, 76, -33, [[0, WOOD_L], [0.55, WOOD], [1, WOOD_D]]), 2.8);
    for (var pl = -60; pl <= 60; pl += 15) {
      var py = -44 - 12 * (1 - (pl / 76) * (pl / 76));
      strokeLine(ctx, pl, py + 1, pl, py + 12, 'rgba(110,70,36,0.52)', 1.8);
      bolt(ctx, pl, py + 5, 1.5);
    }
    // cream picket railings
    var xs = [-68, -34, 0, 34, 68];
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i];
      var deckY = -44 - 12 * (1 - (x / 76) * (x / 76));
      clayBox(ctx, x - 3.5, deckY - 32, 7, 34, 2, CREAM, 2.2);
      if (i < xs.length - 1) {
        var nx = xs[i + 1];
        var ndY = -44 - 12 * (1 - (nx / 76) * (nx / 76));
        strokeLine(ctx, x, deckY - 27, nx, ndY - 27, INK, 6);
        strokeLine(ctx, x, deckY - 27, nx, ndY - 27, CREAM, 3.6);
        strokeLine(ctx, x, deckY - 6, nx, ndY - 6, WOOD_L, 3);
      }
    }
    ctx.restore();
  }

  function drawDam(ctx, p, t) {
    var spin = val(p, 'wheelSpin', val(p, 'drumSpin', p.active ? t * 1.6 : t * 0.8));
    // downstream pool
    clayBox(ctx, -92, -16, 184, 16, 5, WATER, 2.2);
    for (var w = 0; w < 3; w++) {
      var wy = -12 + w * 5;
      strokeLine(ctx, -84 + w * 12, wy, -30 + w * 9, wy, WATER_L, 2);
      strokeLine(ctx, 30, wy, 80 - w * 8, wy, WATER_L, 2);
    }
    // tapered stone wall with staggered rounded blocks
    clayPoly(ctx, [[-86, -3], [-62, -90], [62, -90], [86, -3]], '#B7B2A4', 2.8);
    for (var row = 0; row < 4; row++) {
      var y = -84 + row * 20;
      var half = 60 + row * 6;
      var n = 5 + row;
      for (var j = 0; j < n; j++) {
        var x = -half + (j + 0.5) * (half * 2 / n);
        rr(ctx, x - (half * 0.92 / n), y, half * 1.84 / n, 16, 4);
        fillS(ctx, (row + j) % 2 ? '#B9B3A3' : '#DED8C7', 1.6);
        strokeLine(ctx, x - (half * 0.92 / n) + 4, y + 3,
                   x + (half * 0.92 / n) - 4, y + 3, GLOW + '0.38)', 1.5);
      }
    }
    // moss patches
    ctx.beginPath(); ctx.ellipse(-50, -78, 11, 4, -0.3, 0, TAU); fillS(ctx, MEADOW, 0);
    ctx.beginPath(); ctx.ellipse(40, -51, 10, 4, 0.2, 0, TAU); fillS(ctx, MEADOW_L, 0);
    // spillway cascade
    ctx.beginPath();
    ctx.moveTo(-13, -90); ctx.lineTo(13, -90);
    ctx.quadraticCurveTo(19, -40, 27, -3);
    ctx.lineTo(-19, -3);
    ctx.quadraticCurveTo(-15, -42, -13, -90);
    ctx.closePath();
    fillS(ctx, lg(ctx, -19, -90, 27, -3, [[0, WATER_L], [0.6, '#8ED5D8'], [1, WATER]]), 2.2);
    for (var c = 0; c < 3; c++) {
      var cx = -8 + c * 9 + Math.sin(t * 3 + c) * 1.5;
      strokeLine(ctx, cx, -80, cx + 5, -16, SUN, 2);
    }
    sparkle(ctx, 0, -28 + Math.sin(t * 3) * 4, 4.5, SUN);
    // rotating wooden waterwheel
    ctx.save();
    ctx.translate(54, -44);
    ctx.rotate(spin);
    for (var b = 0; b < 8; b++) {
      ctx.save(); ctx.rotate(b * TAU / 8);
      clayBox(ctx, -4.5, -39, 9, 12, 2, WOOD_L, 1.8);
      ctx.restore();
    }
    circ(ctx, 0, 0, 29);
    fillS(ctx, clayG(ctx, -29, -29, 58, 58, WOOD), 2.6);
    circ(ctx, 0, 0, 22); fillS(ctx, HUB, 1.8);
    for (var s = 0; s < 6; s++) {
      var sa = s * TAU / 6;
      strokeLine(ctx, 0, 0, Math.cos(sa) * 22, Math.sin(sa) * 22, WOOD_D, 2.6);
    }
    clayBall(ctx, 0, 0, 6.5, ORANGE, 2);
    ctx.restore();
  }

  function drawRiver(ctx, p, t) {
    var wave = function (x, ph) { return Math.sin(x * 0.055 + t * 2.2 + ph) * 4; };
    ctx.beginPath();
    ctx.moveTo(-92, -30 + wave(-92, 0));
    for (var x = -92; x <= 92; x += 15) ctx.lineTo(x, -30 + wave(x, 0));
    ctx.lineTo(92, -3 + wave(92, 1));
    for (var x2 = 92; x2 >= -92; x2 -= 15) ctx.lineTo(x2, -3 + wave(x2, 1));
    ctx.closePath();
    fillS(ctx, lg(ctx, 0, -32, 0, 0, [[0, WATER_L], [0.45, WATER], [1, WATER_D]]), 2.6);
    ctx.beginPath();
    ctx.moveTo(-86, -23 + wave(-86, 0.5));
    for (var x3 = -86; x3 <= 86; x3 += 15) ctx.lineTo(x3, -23 + wave(x3, 0.5));
    ctx.strokeStyle = GLOW + '0.82)'; ctx.lineWidth = 2.4; ctx.stroke();
    // foam chevrons
    for (var ch = 0; ch < 3; ch++) {
      var fx = -54 + ch * 52 + Math.sin(t * 1.6 + ch) * 5;
      var fy = -14 + ch % 2 * 5;
      strokeLine(ctx, fx - 5, fy, fx, fy - 3, WATER_L, 2);
      strokeLine(ctx, fx, fy - 3, fx + 5, fy, WATER_L, 2);
    }
    for (var s = 0; s < 4; s++) {
      var sx = -64 + s * 42 + Math.sin(t * 1.3 + s) * 6;
      var sy = -16 + Math.cos(t * 1.8 + s * 2) * 5;
      sparkle(ctx, sx, sy, 4.5, SUN);
    }
    // bank pebbles
    var pebbles = [[-78, -4, 7.5], [-52, -1, 5.5], [40, -2, 6.5], [72, -4, 8.5]];
    for (var i = 0; i < pebbles.length; i++) {
      clayBall(ctx, pebbles[i][0], pebbles[i][1], pebbles[i][2], '#CFC9B8', 1.6);
    }
    // little fish
    for (var f = 0; f < 2; f++) {
      var pfx = Math.sin(t * (0.9 + f * 0.35) + f * 2.6) * 56;
      var pfy = -17 + f * 9 + Math.sin(t * 2 + f) * 2;
      var dir = Math.cos(t * (0.9 + f * 0.35) + f * 2.6) >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(pfx, pfy);
      ctx.scale(dir, 1);
      ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 5.5, 0, 0, TAU);
      fillS(ctx, clayG(ctx, -9, -5, 19, 10, f ? YELLOW_L : ORANGE_L), 1.8);
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.lineTo(-16, -5 + Math.sin(t * 9) * 2); ctx.lineTo(-16, 5 + Math.sin(t * 9) * 2);
      ctx.closePath();
      fillS(ctx, f ? YELLOW : ORANGE, 1.5);
      circ(ctx, 4, -1, 1.5); ctx.fillStyle = INK; ctx.fill();
      ctx.restore();
    }
  }

  function drawSeed(ctx, p, t) {
    var grow = clamp(p.armExtend != null ? num(p.armExtend) : (p.liftY != null ? axis(p, 'liftY', 70, 0) : (p.active ? 0.4 + 0.3 * Math.sin(t * 2) : 0)), 0, 1);
    // burlap sack
    ctx.beginPath();
    ctx.moveTo(-37, -2);
    ctx.quadraticCurveTo(-50, -46, -35, -75);
    ctx.quadraticCurveTo(-22, -89, -12, -93);
    ctx.lineTo(12, -93);
    ctx.quadraticCurveTo(22, -89, 35, -75);
    ctx.quadraticCurveTo(50, -46, 37, -2);
    ctx.closePath();
    ctx.save();
    ctx.fillStyle = clayG(ctx, -48, -93, 96, 91, '#D9BC8A');
    ctx.fill();
    ctx.clip();
    for (var i = -8; i < 9; i++) {
      strokeLine(ctx, i * 9 - 18, -96, i * 9 + 10, 4, 'rgba(150,115,70,0.22)', 1.4);
      strokeLine(ctx, i * 9 + 18, -96, i * 9 - 10, 4, 'rgba(150,115,70,0.16)', 1.4);
    }
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
    // gathered top + twine
    ctx.beginPath();
    ctx.moveTo(-15, -93);
    ctx.quadraticCurveTo(-19, -106, -25, -108);
    ctx.lineTo(25, -108);
    ctx.quadraticCurveTo(19, -106, 15, -93);
    ctx.closePath();
    fillS(ctx, clayG(ctx, -25, -108, 50, 15, '#E3C99A'), 2.4);
    clayBox(ctx, -17, -97, 34, 7, 3, WOOD_D, 1.8);
    strokeLine(ctx, 12, -95, 25, -86, WOOD_D, 2.2);
    // wheat emblem
    strokeLine(ctx, 0, -34, 0, -67, WOOD_D, 2.6);
    for (var k = 0; k < 4; k++) {
      var ey = -65 + k * 8;
      ctx.beginPath(); ctx.ellipse(-5, ey, 5.5, 2.8, -0.5, 0, TAU); fillS(ctx, YELLOW_D, 1.3);
      ctx.beginPath(); ctx.ellipse(5, ey, 5.5, 2.8, 0.5, 0, TAU); fillS(ctx, YELLOW_D, 1.3);
    }
    // spilled seeds
    var seeds = [[45, -3, 3.8], [56, -2, 3.2], [49, -8, 3], [37, -4, 3.2]];
    for (var s = 0; s < seeds.length; s++) {
      ctx.beginPath();
      ctx.ellipse(seeds[s][0], seeds[s][1], seeds[s][2], seeds[s][2] * 0.62, 0.3, 0, TAU);
      fillS(ctx, clayG(ctx, seeds[s][0] - 4, seeds[s][1] - 4, 8, 8, WOOD_L), 1.5);
    }
    // sprouts
    var stemH = 13 + grow * 25;
    var sway = Math.sin(t * 1.8) * (p.active ? 2 : 0.8);
    for (var g = 0; g < 3; g++) {
      var bx = -24 + g * 24;
      var by = -108 - (g === 1 ? 3 : 0);
      var h = stemH * (g === 1 ? 1.15 : 0.85);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway, by - h * 0.6, bx + sway, by - h);
      ctx.strokeStyle = MEADOW_D; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bx + sway - 6, by - h + 2, 7.5, 4, -0.5, 0, TAU);
      fillS(ctx, clayG(ctx, bx + sway - 13, by - h - 2, 15, 8, MEADOW_L), 1.5);
      ctx.beginPath(); ctx.ellipse(bx + sway + 6, by - h + 1, 7.5, 4, 0.5, 0, TAU);
      fillS(ctx, clayG(ctx, bx + sway - 1, by - h - 3, 15, 8, MEADOW), 1.5);
    }
  }

  function drawWateringcan(ctx, p, t) {
    var tilt = clamp(p.tilt != null ? num(p.tilt) : (p.active ? 0.42 + 0.12 * Math.sin(t * 2.2) : 0), 0, 1);
    ctx.save();
    ctx.translate(0, -4);
    ctx.rotate(tilt * 0.5);
    ctx.translate(0, 4);
    // back handle
    ctx.beginPath();
    ctx.moveTo(-40, -72);
    ctx.quadraticCurveTo(-74, -70, -70, -42);
    ctx.quadraticCurveTo(-68, -25, -40, -25);
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
    ctx.strokeStyle = '#8FD3C0'; ctx.lineWidth = 4; ctx.stroke();
    // rounded tapered body
    clayPoly(ctx, [[-43, -78], [34, -78], [41, -2], [-39, -2]], '#8FD3C0', 2.8);
    clayBox(ctx, -39, -12, 78, 7, 2, '#61B09C', 1.6);
    strokeLine(ctx, -28, -70, -24, -20, GLOW + '0.65)', 3);
    ctx.beginPath(); ctx.ellipse(-4, -78, 39, 9, 0, 0, TAU);
    fillS(ctx, clayG(ctx, -43, -87, 78, 18, '#A6E2D0'), 2.4);
    ctx.beginPath(); ctx.ellipse(-4, -78, 31, 5, 0, 0, TAU);
    fillS(ctx, WATER, 0);
    // top arch handle
    ctx.beginPath();
    ctx.moveTo(-35, -80);
    ctx.quadraticCurveTo(-8, -126, 25, -80);
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = '#8FD3C0'; ctx.lineWidth = 4.6; ctx.stroke();
    // long spout + rose sprinkler
    beam(ctx, 32, -24, 80, -70, 12, '#8FD3C0');
    ctx.save();
    ctx.translate(80, -70);
    ctx.rotate(-0.78);
    clayPoly(ctx, [[-7, -9], [9, -15], [9, 15], [-7, 9]], '#A6E2D0', 2.4);
    for (var h = -1; h <= 1; h++) bolt(ctx, 7, h * 6, 1.6);
    ctx.restore();
    ctx.restore();

    if (tilt > 0.12) {
      var rose = rotPt(86, -70, 0, -4, tilt * 0.5);
      for (var d = 0; d < 7; d++) {
        var ph = ((t * 1.9 + d * 0.17) % 1);
        var dx = rose.x + ph * (18 + d * 2);
        var dy = rose.y + ph * ph * (4 - rose.y) + (d % 3) * 3;
        clayBall(ctx, dx, dy, 3 - ph * 0.9, d % 2 ? WATER_L : WATER, 1.2);
      }
      ctx.beginPath(); ctx.ellipse(rose.x + 20, -2, 19, 5.5, 0, 0, TAU);
      fillS(ctx, WATER_L, 1.6);
    }
  }

  function drawTree(ctx, p, t) {
    var grow = 0.9 + clamp(p.armExtend != null ? num(p.armExtend) : (p.liftY != null ? axis(p, 'liftY', 70, 0) : (p.active ? 0.5 : 0)), 0, 1) * 0.1;
    var sway = Math.sin(t * 1.6) * (p.active ? 0.035 : 0.01);
    ctx.save();
    ctx.scale(grow, grow);
    // trunk + roots
    clayPoly(ctx, [[-15, 0], [-11, -36], [-9, -76], [9, -76], [11, -36], [16, 0]], WOOD, 2.8);
    strokeLine(ctx, -19, -2, -10, -19, WOOD_D, 3.2);
    strokeLine(ctx, 21, -2, 10, -19, WOOD_D, 3.2);
    strokeLine(ctx, -3, -14, -3, -64, 'rgba(110,70,36,0.45)', 1.5);
    ctx.save();
    ctx.translate(0, -78);
    ctx.rotate(sway);
    beam(ctx, 0, 0, -30, -28, 8.5, WOOD_D);
    beam(ctx, 0, 0, 28, -26, 8.5, WOOD_D);
    // layered canopy: shaded underside first, sunlit crown on top
    var under = [[-32, -41, 28, MEADOW_D], [30, -39, 28, MEADOW_D]];
    for (var u = 0; u < under.length; u++) {
      clayBall(ctx, under[u][0], under[u][1], under[u][2], under[u][3], 2.4);
    }
    var blobs = [
      [0, -64, 35, MEADOW], [-25, -62, 27, MEADOW_L],
      [25, -60, 26, MEADOW], [0, -39, 31, MEADOW_L]
    ];
    for (var i = 0; i < blobs.length; i++) {
      clayBall(ctx, blobs[i][0], blobs[i][1], blobs[i][2], blobs[i][3], 2.4);
    }
    ctx.beginPath(); ctx.arc(-22, -69, 13, -2.4, -0.9);
    ctx.strokeStyle = GLOW + '0.62)'; ctx.lineWidth = 3; ctx.stroke();
    // glossy apples
    var apples = [[-33, -49], [-6, -80], [23, -68], [35, -41], [-12, -35], [8, -47]];
    for (var a = 0; a < apples.length; a++) {
      var ax = apples[a][0], ay = apples[a][1];
      clayBall(ctx, ax, ay, 7, a % 2 ? '#D8493A' : TERRA, 1.7);
      strokeLine(ctx, ax, ay - 6, ax + 1, ay - 10, WOOD_D, 1.5);
      ctx.beginPath(); ctx.ellipse(ax + 4.5, ay - 9, 4.2, 2.1, -0.4, 0, TAU);
      fillS(ctx, MEADOW_L, 1.2);
      circ(ctx, ax - 2.3, ay - 2.3, 1.7); ctx.fillStyle = GLOW + '0.7)'; ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawFence(ctx, p, t) {
    var dy = -clamp(p.liftY != null ? axis(p, 'liftY', 70, 0) : (p.active ? Math.sin(t * 1.7) * 0.3 : 0), -1, 1) * 18;
    ctx.save();
    ctx.translate(0, dy);
    ctx.rotate(clamp(num(p.tilt), -1, 1) * 0.1);
    clayBox(ctx, -86, -66, 172, 11, 3, '#EFE0C2', 2.4);
    clayBox(ctx, -86, -32, 172, 11, 3, '#EFE0C2', 2.4);
    for (var i = 0; i < 7; i++) {
      var x = -76 + i * 25.3;
      var h = i % 2 ? 84 : 89;
      clayPoly(ctx, [[x - 9.5, 0], [x - 9.5, -h + 11], [x, -h], [x + 9.5, -h + 11], [x + 9.5, 0]], CREAM, 2.4);
      strokeLine(ctx, x - 3, -h + 17, x - 3, -8, 'rgba(170,145,110,0.38)', 1.5);
      strokeLine(ctx, x - 6, -h + 13, x, -h + 3, GLOW + '0.6)', 1.5);
    }
    clayBox(ctx, -92, -95, 13, 95, 3, CREAM, 2.6);
    clayBox(ctx, -95, -99, 19, 7, 2, '#EFE0C2', 2.2);
    clayBox(ctx, 79, -95, 13, 95, 3, CREAM, 2.6);
    clayBox(ctx, 76, -99, 19, 7, 2, '#EFE0C2', 2.2);
    ctx.restore();
    // daisy at base
    strokeLine(ctx, -58, 0, -58, -13, MEADOW_D, 2);
    clayBall(ctx, -58, -15, 3.4, YELLOW_L, 1.3);
  }

  function drawWindmill(ctx, p, t) {
    var spin = t * 1.15 + val(p, 'wheelSpin', 0) * 0.35 + val(p, 'drumSpin', 0);
    // tapered stone tower with masonry seams
    clayPoly(ctx, [[-37, 0], [-22, -108], [22, -108], [37, 0]], CREAM, 2.8);
    clayBox(ctx, -37, -26, 74, 26, 3, '#B7B2A4', 2.2);
    for (var pl = 0; pl < 4; pl++) {
      strokeLine(ctx, -34 + pl * 1.5, -40 - pl * 16, 34 - pl * 1.5, -40 - pl * 16, 'rgba(150,110,70,0.4)', 1.5);
      var mx = -20 + (pl % 2) * 18;
      strokeLine(ctx, mx, -40 - pl * 16, mx, -56 - pl * 16, 'rgba(150,110,70,0.28)', 1.4);
    }
    // arched door + round window with glass sheen
    ctx.beginPath();
    ctx.moveTo(-10, 0); ctx.lineTo(-10, -19); ctx.quadraticCurveTo(0, -28, 10, -19); ctx.lineTo(10, 0);
    ctx.closePath();
    fillS(ctx, clayG(ctx, -10, -28, 20, 28, WOOD_D), 2.2);
    clayBall(ctx, -11, -58, 8, GLASS, 1.8);
    strokeLine(ctx, -11, -65, -11, -51, INK, 1.5);
    strokeLine(ctx, -18, -58, -4, -58, INK, 1.5);
    strokeLine(ctx, -15, -62, -12, -56, GLOW + '0.75)', 1.5);
    // conical terracotta cap
    clayPoly(ctx, [[-29, -105], [0, -134], [29, -105]], TERRA, 2.8);
    strokeLine(ctx, -18, -109, 0, -128, TERRA_L, 2.2);
    // four lattice sails with cream canvas panels
    ctx.save();
    ctx.translate(0, -102);
    ctx.rotate(spin);
    for (var b = 0; b < 4; b++) {
      ctx.save();
      ctx.rotate(b * Math.PI / 2);
      strokeLine(ctx, 0, 0, 0, -66, INK, 6.5);
      strokeLine(ctx, 0, 0, 0, -66, WOOD_D, 3.6);
      clayBox(ctx, 3, -64, 17, 46, 2, CREAM, 2.2);
      for (var s = 0; s < 3; s++) strokeLine(ctx, 3, -57 + s * 14, 20, -57 + s * 14, WOOD, 1.5);
      strokeLine(ctx, 11, -62, 11, -20, ORANGE, 1.8);
      ctx.restore();
    }
    clayBall(ctx, 0, 0, 7.5, ORANGE, 2.2);
    bolt(ctx, 0, 0, 2.6);
    ctx.restore();
  }

  function drawValley(ctx, p, t) {
    // soft glowing sun
    circ(ctx, -58, -118, 26);
    ctx.fillStyle = rg(ctx, -58, -118, 4, 26, [[0, 'rgba(255,227,161,0.55)'], [1, 'rgba(255,227,161,0)']]);
    ctx.fill();
    clayBall(ctx, -58, -118, 15, '#FFE3A1', 1.8);
    for (var r = 0; r < 7; r++) {
      var ra = r * TAU / 7 + t * 0.2;
      strokeLine(ctx, -58 + Math.cos(ra) * 19, -118 + Math.sin(ra) * 19,
                 -58 + Math.cos(ra) * 24, -118 + Math.sin(ra) * 24, YELLOW_L, 2.2);
    }
    // pastel rainbow arcs
    var bands = ['#E78365', '#F2B632', '#F6E36B', '#8FD3C0', '#7EC2C8'];
    for (var i = 0; i < bands.length; i++) {
      var rad = 69 - i * 7;
      ctx.beginPath();
      ctx.arc(6, -28, rad, Math.PI, 0);
      ctx.strokeStyle = bands[i]; ctx.lineWidth = 7; ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, -28, rad + 3.5, Math.PI, 0);
      ctx.strokeStyle = 'rgba(62,49,40,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // clouds with warm top / cool underside
    var clouds = [[-62, -28], [74, -28]];
    for (var c = 0; c < 2; c++) {
      var cx = clouds[c][0], cy = clouds[c][1];
      clayBall(ctx, cx - 10, cy + 2, 10, '#E8E1D2', 1.8);
      clayBall(ctx, cx, cy - 6, 13, '#FFF9ED', 1.8);
      clayBall(ctx, cx + 11, cy + 2, 10, '#E8E1D2', 1.8);
    }
    // layered rolling hills
    ctx.beginPath();
    ctx.moveTo(-90, -2);
    ctx.quadraticCurveTo(-40, -54, 8, -29);
    ctx.quadraticCurveTo(48, -64, 90, -12);
    ctx.lineTo(90, 0); ctx.lineTo(-90, 0); ctx.closePath();
    fillS(ctx, clayG(ctx, -90, -64, 180, 64, MEADOW_L), 2.6);
    ctx.beginPath();
    ctx.moveTo(-90, 0);
    ctx.quadraticCurveTo(-30, -29, 20, -6);
    ctx.quadraticCurveTo(56, -31, 90, -4);
    ctx.lineTo(90, 0); ctx.closePath();
    fillS(ctx, clayG(ctx, -90, -31, 180, 31, MEADOW), 2.4);
    // winding river
    ctx.beginPath();
    ctx.moveTo(4, -29);
    ctx.quadraticCurveTo(29, -16, 14, -8);
    ctx.quadraticCurveTo(2, -2, 26, 0);
    ctx.lineTo(39, 0);
    ctx.quadraticCurveTo(12, -4, 25, -10);
    ctx.quadraticCurveTo(39, -18, 12, -29);
    ctx.closePath();
    fillS(ctx, lg(ctx, 4, -29, 39, 0, [[0, WATER_L], [1, WATER]]), 2);
    // tiny cottage with terracotta roof
    clayBox(ctx, -49, -38, 29, 20, 2, CREAM, 2);
    clayPoly(ctx, [[-54, -38], [-34, -55], [-14, -38]], TERRA, 2.2);
    clayBox(ctx, -39, -30, 8, 12, 2, WOOD_D, 1.5);
    clayBox(ctx, -26, -32, 6, 6, 1, GLASS, 1.5);
    // tiny trees + wildflowers
    for (var tr = 0; tr < 2; tr++) {
      var tx = tr ? 58 : -68;
      strokeLine(ctx, tx, -6, tx, -22, WOOD_D, 3.2);
      clayBall(ctx, tx, -29, 10.5, MEADOW_D, 1.8);
      clayBall(ctx, tx - 3, -32, 5.5, MEADOW_L, 0);
    }
    var fl = [[-20, -6, TERRA_L], [44, -9, YELLOW_L], [72, -5, '#E78365']];
    for (var f = 0; f < fl.length; f++) {
      clayBall(ctx, fl[f][0], fl[f][1], 3 + Math.sin(t * 2 + f) * 0.3, fl[f][2], 1.2);
    }
    // celebration birds
    var bx = 22 + Math.sin(t * 0.9) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 7, -106); ctx.quadraticCurveTo(bx - 3, -111, bx, -106);
    ctx.quadraticCurveTo(bx + 3, -111, bx + 7, -106);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    sparkle(ctx, 46, -104 + Math.sin(t * 2) * 2, 4.2, SUN);
  }

  var DRAW = {
    bulldozer: drawBulldozer,
    excavator: drawExcavator,
    dumptruck: drawDumptruck,
    crane: drawCrane,
    mixer: drawMixer,
    hammer: drawHammer,
    saw: drawSaw,
    ladder: drawLadder,
    roof: drawRoof,
    paint: drawPaint,
    bridge: drawBridge,
    dam: drawDam,
    river: drawRiver,
    tractor: drawTractor,
    seed: drawSeed,
    wateringcan: drawWateringcan,
    tree: drawTree,
    fence: drawFence,
    windmill: drawWindmill,
    valley: drawValley
  };

  function draw(ctx, id, x, y, scale, pose, t) {
    if (!ctx || !DRAW[id]) return;
    pose = pose || {};
    t = num(t);
    scale = typeof scale === 'number' && isFinite(scale) ? scale : 1;
    var dir = pose.dir === -1 ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * dir, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var meta = META[id];
    shadow(ctx, meta ? meta.width : 160);
    DRAW[id](ctx, pose, t);
    ctx.restore();
  }

  function getMeta(id) {
    var m = META[id];
    if (!m) return null;
    return { label: m.label, tint: m.tint, width: m.width, height: m.height };
  }

  window.ValleyVehicles = { draw: draw, getMeta: getMeta };
})();
