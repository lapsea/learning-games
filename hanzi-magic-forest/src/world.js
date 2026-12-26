/* ============================================================================
 * 汉字魔法森林 · MagicWorld
 * 绘本风 Storybook low-poly 3D 世界模块（three@0.160.1 UMD, window.THREE）
 * 无外部资源 / 无网络 / 无 ES module import
 * ========================================================================== */
(function () {
  'use strict';

  var THREE = window.THREE;
  if (!THREE) throw new Error('MagicWorld: window.THREE is required');

  /* ------------------------------------------------------------------------
   * 0. 工具与调色板
   * ---------------------------------------------------------------------- */
  var FONT_STACK = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  var MAX_PARTICLES = 600;
  var MAX_RAIN = 200;
  var MAX_DYNAMIC_PER_ZONE = 60;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / (b - a || 1), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  // 弹性生长：0 → 1.25 → 1（0.7s 落地回弹）
  function easeGrow(t) {
    t = clamp(t, 0, 1);
    if (t < 0.62) return easeOutBack(t / 0.62) * 1.25;
    return 1.25 - 0.25 * smoothstep(0.62, 1, t);
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  var PAL = {
    cream: 0xfff5e6,
    cloud: 0xfffaf2,
    peach: 0xffc6a5,
    coral: 0xff9f91,
    mint: 0xa8e6b8,
    leaf: 0x7fd19b,
    deepLeaf: 0x59b987,
    sky: 0xbfe6ff,
    aqua: 0x8fdcf0,
    blue: 0x76c7f0,
    lavender: 0xc8b6f2,
    violet: 0x9d87dd,
    night: 0x30356e,
    gold: 0xffd76b,
    warmGold: 0xffc24d,
    brown: 0xb07d55,
    wood: 0xcf9a6b,
    pink: 0xffb7d5,
    rose: 0xff8fb8,
    white: 0xffffff,
    dark: 0x4a3a4a,
    orange: 0xffa960,
    apple: 0xff6f6f,
    yellow: 0xffe07a,
    cyan: 0x8af0ec,
    purple: 0xb69cf0,
    sleep: 0xa6b5c8,
    sleepSky: 0x9fb3cf,
    sleepFog: 0x9fb3cf
  };

  var ZONE_CFG = [
    { name: '云朵天空城', sky: 0xa8dcfb, fog: 0xdff1ff, domeTint: 0xeef6ff, ground: 0xfff2de, night: false },
    { name: '精灵树木林', sky: 0xa9e8cf, fog: 0xdaf5e6, domeTint: 0xf0faf2, ground: 0xa8e6b8, night: false },
    { name: '清泉山水谷', sky: 0x9fd8f4, fog: 0xd9eff9, domeTint: 0xeaf7ff, ground: 0xb8dfc6, night: false },
    { name: '奇趣动物村', sky: 0xffd3ad, fog: 0xffead6, domeTint: 0xfff4e8, ground: 0xc8e8a8, night: false },
    { name: '星月魔法殿', sky: 0x3b3b82, fog: 0x4b4790, domeTint: 0xa79fe0, ground: 0x6c5ea8, night: true }
  ];

  // 绘本立体八角魔法符文石：暖棕 / 淡紫灰交替（石质，非糖果 App 图标）
  var TILE_PALETTES = [
    { body: 0xa97b5a, recess: 0xb98c6c, groove: 0x5c3c2b },
    { body: 0x6d5f7a, recess: 0x847792, groove: 0x3d344d },
    { body: 0x9f7356, recess: 0xaf8162, groove: 0x563928 },
    { body: 0x776a85, recess: 0x8e809e, groove: 0x423953 }
  ];

  function octagonShape(rx, ry) {
    var s = new THREE.Shape();
    for (var i = 0; i < 8; i++) {
      var a = Math.PI / 8 + i * Math.PI / 4;
      var x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  function octagonPoints(rx, ry, z) {
    var pts = [];
    for (var i = 0; i < 8; i++) {
      var a = Math.PI / 8 + i * Math.PI / 4;
      pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, z || 0));
    }
    return pts;
  }

  /* ------------------------------------------------------------------------
   * 1. 几何辅助
   * ---------------------------------------------------------------------- */
  function roundedRectShape(w, h, r) {
    var s = new THREE.Shape();
    var x = -w / 2, y = -h / 2;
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

  function roundedRectPoints(w, h, r, seg) {
    var pts = [], x = -w / 2, y = -h / 2, n = seg || 5;
    function corner(cx, cy, a0) {
      for (var i = 0; i <= n; i++) {
        var a = a0 + (Math.PI / 2) * (i / n);
        pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0));
      }
    }
    corner(x + w - r, y + r, -Math.PI / 2);
    corner(x + w - r, y + h - r, 0);
    corner(x + r, y + h - r, Math.PI / 2);
    corner(x + r, y + r, Math.PI);
    return pts;
  }

  function starShape(outer, inner, points) {
    var s = new THREE.Shape();
    var n = points || 5;
    for (var i = 0; i < n * 2; i++) {
      var r = (i % 2 === 0) ? outer : inner;
      var a = Math.PI / 2 + i * Math.PI / n;
      var x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  function heartShape() {
    var s = new THREE.Shape();
    s.moveTo(0, -0.9);
    s.bezierCurveTo(-1.1, -0.15, -1.15, 0.75, -0.5, 0.85);
    s.bezierCurveTo(-0.15, 0.9, 0, 0.55, 0, 0.42);
    s.bezierCurveTo(0, 0.55, 0.15, 0.9, 0.5, 0.85);
    s.bezierCurveTo(1.15, 0.75, 1.1, -0.15, 0, -0.9);
    return s;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // 石面内嵌发光雕字：透明底，奶油字 + 金色微光 + 细微暗刻描边
  function makeGlyphTexture(char, opts) {
    opts = opts || {};
    var cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    var size = opts.big ? 350 : ((char && char.length > 1) ? 230 : 330);
    ctx.font = '900 ' + size + 'px ' + FONT_STACK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    var m = ctx.measureText(char || '?');
    var asc = m.actualBoundingBoxAscent || size * 0.78;
    var desc = m.actualBoundingBoxDescent || size * 0.12;
    var tx = 256;
    var ty = 258 + (asc - desc) / 2;

    // 暗刻凹槽描边（细微、偏右下）
    ctx.save();
    ctx.translate(3, 6);
    ctx.lineWidth = 20;
    ctx.strokeStyle = 'rgba(48,30,26,0.72)';
    ctx.strokeText(char || '?', tx, ty);
    ctx.restore();

    // 金色内发光
    ctx.save();
    ctx.shadowColor = 'rgba(255,208,106,0.95)';
    ctx.shadowBlur = 30;
    ctx.strokeStyle = 'rgba(255,218,138,0.55)';
    ctx.lineWidth = 10;
    ctx.strokeText(char || '?', tx, ty);
    var cream = ctx.createLinearGradient(0, ty - asc, 0, ty + desc);
    cream.addColorStop(0, '#fff9e4');
    cream.addColorStop(0.6, '#fff4d2');
    cream.addColorStop(1, '#ffe3a6');
    ctx.fillStyle = cream;
    ctx.fillText(char || '?', tx, ty);
    ctx.shadowBlur = 10;
    ctx.fillText(char || '?', tx, ty);
    ctx.restore();

    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = opts.anisotropy || 4;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function makePinyinTexture(pinyin) {
    var cv = document.createElement('canvas');
    cv.width = 384; cv.height = 112;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 384, 112);
    roundRectPath(ctx, 30, 14, 324, 84, 42);
    ctx.fillStyle = 'rgba(58,40,82,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,154,0.98)';
    ctx.lineWidth = 6; ctx.stroke();
    ctx.font = '700 52px ' + FONT_STACK;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff8e6';
    ctx.fillText(pinyin || '', 192, 58);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function crescentShape(R) {
    var s = new THREE.Shape();
    var d = R * 0.44, r = R * 0.86;
    var xi = (R * R - r * r + d * d) / (2 * d);
    var yi = Math.sqrt(Math.max(0, R * R - xi * xi));
    var th = Math.atan2(yi, xi);
    var n = 26;
    for (var i = 0; i <= n; i++) {
      var a = th + (Math.PI * 2 - 2 * th) * (i / n);
      var x = Math.cos(a) * R, y = Math.sin(a) * R;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    var phi = Math.atan2(yi, xi - d);
    for (var j = 0; j <= n; j++) {
      var b = -phi - (Math.PI * 2 - 2 * phi) * (j / n);
      s.lineTo(d + Math.cos(b) * r, Math.sin(b) * r);
    }
    s.closePath();
    return s;
  }

  function skyGradientTexture() {
    var cv = document.createElement('canvas');
    cv.width = 16; cv.height = 256;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.00, '#a995e0');
    g.addColorStop(0.28, '#cfbff0');
    g.addColorStop(0.52, '#f4d9de');
    g.addColorStop(0.74, '#ffe5c2');
    g.addColorStop(1.00, '#fff5df');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 256);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function radialGlowTexture() {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    var ctx = cv.getContext('2d');
    var g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(255,248,224,0.42)');
    g.addColorStop(1.0, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeRuneCircleTexture() {
    var cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);
    ctx.translate(256, 256);
    ctx.strokeStyle = 'rgba(255,226,150,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 232, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 206, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 128, 0, Math.PI * 2); ctx.stroke();
    // 放射线
    for (var i = 0; i < 24; i++) {
      var a = i * Math.PI / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 208, Math.sin(a) * 208);
      ctx.lineTo(Math.cos(a) * 230, Math.sin(a) * 230);
      ctx.stroke();
    }
    // 六芒星
    ctx.lineWidth = 3;
    for (var k = 0; k < 2; k++) {
      ctx.beginPath();
      for (var j = 0; j <= 3; j++) {
        var aa = k * Math.PI / 3 + j * 2 * Math.PI / 3;
        var px = Math.cos(aa) * 126, py = Math.sin(aa) * 126;
        if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // 符文小星
    ctx.fillStyle = 'rgba(255,240,180,0.95)';
    for (var s = 0; s < 12; s++) {
      var as = s * Math.PI / 6;
      var x = Math.cos(as) * 168, y = Math.sin(as) * 168;
      ctx.beginPath();
      for (var p = 0; p < 8; p++) {
        var ap = p * Math.PI / 4, rr = (p % 2 === 0) ? 11 : 4;
        var qx = x + Math.cos(ap) * rr, qy = y + Math.sin(ap) * rr;
        if (p === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
      }
      ctx.closePath(); ctx.fill();
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 软边光束纹理：横向径向 + 纵向双端 alpha 归零，绝不出现实心白梯形
  function makeBeamTexture() {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(128, 256);
    for (var y = 0; y < 256; y++) {
      var vy = y / 255;
      var fadeY = Math.pow(Math.sin(vy * Math.PI), 1.4);
      for (var x = 0; x < 128; x++) {
        var vx = (x / 127) * 2 - 1;
        var fadeX = Math.pow(Math.max(0, 1 - Math.abs(vx)), 2.2);
        var a = Math.round(255 * fadeX * fadeY);
        var k = (y * 128 + x) * 4;
        img.data[k] = 255; img.data[k + 1] = 244; img.data[k + 2] = 214;
        img.data[k + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 径向接触阴影（角色 / 符文石脚下）
  function makeContactShadowTexture() {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    var ctx = cv.getContext('2d');
    var g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(46,34,52,0.92)');
    g.addColorStop(0.5, 'rgba(46,34,52,0.42)');
    g.addColorStop(1.0, 'rgba(46,34,52,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 树冠用 icosahedron(detail 1)：上浅下深顶点色，柔和绘本球形
  function makeCanopyGeometry() {
    var geo = new THREE.IcosahedronGeometry(1, 1);
    var pos = geo.attributes.position;
    var col = new Float32Array(pos.count * 3);
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i);
      var f = clamp(0.74 + (y + 1) * 0.19, 0.72, 1.14);
      col[i * 3] = f; col[i * 3 + 1] = f; col[i * 3 + 2] = f;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  }

  /* ------------------------------------------------------------------------
   * 2. 主类
   * ---------------------------------------------------------------------- */
  window.MagicWorld = class MagicWorld {
    constructor(opts) {
      opts = opts || {};
      this.opts = opts;
      this.container = opts.container || document.body;
      this.onTileClick = opts.onTileClick || function () {};

      this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
      this.height = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.time = 0;
      this.zoneIndex = 0;
      this.choices = [];
      this.choiceOpts = {};
      this.awakening = [0, 0, 0, 0, 0];
      this.totalAwakening = 0;
      this.weather = { rain: 0, snow: 0, wind: 0, sunBoost: 0, night: 0, rainbow: 0, mist: 0 };
      this.celebration = 0;
      this.wakeSweep = 0;
      this.rainbowSweep = 0;
      this.castTrailT = 0;
      this.wizardMood = 'happy';
      this.bursts = [];
      this.rings = [];
      this.beams = [];
      this.combo = null;
      this.disposed = false;

      this.yaw = 0;
      this.yawTarget = 0;
      this.parallaxX = 0;
      this.parallaxY = 0;
      this.pointer = { down: false, x: 0, y: 0, sx: 0, sy: 0, st: 0, dragged: false };
      this.raycaster = new THREE.Raycaster();
      this.ndc = new THREE.Vector2();
      this._tmpV = new THREE.Vector3();

      this._initRenderer();
      this._initScene();
      this._initCamera();
      this._initLights();
      this._initSharedAssets();
      this._initParticles();
      this._initRain();
      this._initRingBeamPools();
      this._initWizard();
      this._initZones();
      this._initComboStage();
      this._initGlobalRainbow();
      this._bindEvents();

      this.setZone(0);
      this.setTotalAwakening(0);
      this.resize();
      this._lastFrame = performance.now();
      this._loopBound = this._loop.bind(this);
      this._raf = requestAnimationFrame(this._loopBound);
    }

    /* ----------------------------------------------------------------------
     * 2.1 渲染器 / 场景 / 相机 / 灯光
     * -------------------------------------------------------------------- */
    _initRenderer() {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(this.width, this.height, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.NoToneMapping;
      var el = this.renderer.domElement;
      el.style.display = 'block';
      el.style.width = '100%';
      el.style.height = '100%';
      el.style.touchAction = 'none';
      el.style.userSelect = 'none';
      this.container.appendChild(el);
    }

    _initScene() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(PAL.sleepSky);
      this.scene.fog = new THREE.FogExp2(PAL.sleepFog, 0.055);
      this.beamTex = makeBeamTexture();
      this.contactShadowTex = makeContactShadowTexture();

      // 绘本渐变天空穹顶（淡紫 → 蜜桃 → 奶油暖光）
      var skyMat = new THREE.MeshBasicMaterial({
        map: skyGradientTexture(), side: THREE.BackSide, depthWrite: false, fog: false
      });
      var dome = new THREE.Mesh(new THREE.SphereGeometry(62, 24, 16), skyMat);
      dome.renderOrder = -100;
      dome.frustumCulled = false;
      this.scene.add(dome);
      this.skyDome = dome;
      this.skyDomeMat = skyMat;

      // 柔和暖光束 / 中心光晕，营造概念图中的温暖体积光
      var glowTex = radialGlowTexture();
      this.glowTex = glowTex;
      var g1 = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({
        map: glowTex, color: 0xffe8b8, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      g1.position.set(-4.2, 5.0, -10.5);
      g1.renderOrder = -90;
      var g2 = new THREE.Mesh(new THREE.PlaneGeometry(13, 10), new THREE.MeshBasicMaterial({
        map: glowTex, color: 0xffd2e2, transparent: true, opacity: 0.10,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      g2.position.set(4.6, 4.0, -10.0);
      g2.renderOrder = -90;
      var g3 = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshBasicMaterial({
        map: glowTex, color: 0xfff2cf, transparent: true, opacity: 0.12,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      g3.position.set(0, 1.8, -9.5);
      g3.renderOrder = -90;
      this.scene.add(g1, g2, g3);
      this.warmGlows = [g1, g2, g3];

      // 斜向体积暖光束：自 (-5,7,-8) 射向中心，柔边 alpha，绝不盖住符文石
      var volMat = new THREE.MeshBasicMaterial({
        map: this.beamTex, color: 0xffe6b0, transparent: true, opacity: 0.20,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
      });
      var volBeam = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 15), volMat);
      volBeam.position.set(-2.6, 3.9, -6.4);
      volBeam.rotation.set(0.06, 0.20, -0.54);
      volBeam.renderOrder = -80;
      this.scene.add(volBeam);
      this.volBeam = volBeam;
    }

    _initCamera() {
      this.camera = new THREE.PerspectiveCamera(45, this.width / this.height, 0.1, 140);
      this.camTarget = new THREE.Vector3(0, 1.4, -0.2);
      this.camBase = new THREE.Vector3(0, 6.5, 13.4);
      this.tileScale = 1;
      this.camera.position.set(0, 6.5, 13.4);
      this.camera.lookAt(this.camTarget);
    }

    _initLights() {
      this.ambient = new THREE.AmbientLight(0xb8c8e8, 0.28);
      this.scene.add(this.ambient);

      this.hemi = new THREE.HemisphereLight(0xb8c8e8, 0x9aa6bd, 0.30);
      this.scene.add(this.hemi);

      this.sun = new THREE.DirectionalLight(0xb8c8e8, 0.5);
      this.sun.position.set(7, 14, 9);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.radius = 3;
      this.sun.shadow.camera.near = 1;
      this.sun.shadow.camera.far = 40;
      this.sun.shadow.camera.left = -12;
      this.sun.shadow.camera.right = 12;
      this.sun.shadow.camera.top = 12;
      this.sun.shadow.camera.bottom = -12;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.025;
      this.scene.add(this.sun);
      this.scene.add(this.sun.target);

      this.wandLight = new THREE.PointLight(0xffd76b, 1.6, 7, 2);
      this.scene.add(this.wandLight);

      this.altarLight = new THREE.PointLight(0xffd88a, 0, 8, 2);
      this.altarLight.position.set(0, 2.1, -0.6);
      this.scene.add(this.altarLight);

      this.flashLight = new THREE.PointLight(0xffffff, 0, 22, 1.6);
      this.flashLight.position.set(0, 5, 2);
      this.scene.add(this.flashLight);
    }

    /* ----------------------------------------------------------------------
     * 2.2 复用几何体与共享材质
     * -------------------------------------------------------------------- */
    _initSharedAssets() {
      // 发光立体八角魔法符文石：厚石牌 depth .35 / bevel .08
      var tileBody = new THREE.ExtrudeGeometry(octagonShape(0.60, 0.66), {
        depth: 0.35, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08,
        bevelSegments: 3, curveSegments: 1
      });
      tileBody.center();
      var tileRecess = new THREE.ShapeGeometry(octagonShape(0.48, 0.54));
      var starGeo = new THREE.ExtrudeGeometry(starShape(0.5, 0.22, 5), {
        depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1
      });
      starGeo.center();
      var heartGeo = new THREE.ExtrudeGeometry(heartShape(), {
        depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1
      });
      heartGeo.center();
      heartGeo.scale(0.38, 0.38, 0.38);

      this.G = {
        sphere: new THREE.SphereGeometry(1, 14, 10),
        sphereSmooth: new THREE.SphereGeometry(1, 20, 14),
        ico: new THREE.IcosahedronGeometry(1, 1),
        icoCanopy: makeCanopyGeometry(),
        ico0: new THREE.IcosahedronGeometry(1, 0),
        cone: new THREE.ConeGeometry(1, 1, 12),
        cone8: new THREE.ConeGeometry(1, 1, 8),
        cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
        cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
        taper: new THREE.CylinderGeometry(0.62, 1, 1, 12),
        box: new THREE.BoxGeometry(1, 1, 1),
        torus: new THREE.TorusGeometry(1, 0.1, 8, 28),
        ring: new THREE.TorusGeometry(1, 0.055, 6, 36),
        floorRing: new THREE.TorusGeometry(1, 0.012, 6, 64),
        plane: new THREE.PlaneGeometry(1, 1),
        disc: new THREE.CircleGeometry(1, 32),
        tileBody: tileBody,
        tileRecess: tileRecess,
        tileGroove: new THREE.BufferGeometry().setFromPoints(octagonPoints(0.485, 0.545, 0)),
        star: starGeo,
        heart: heartGeo,
        octa: new THREE.OctahedronGeometry(1, 0),
        arch: new THREE.TorusGeometry(1, 0.14, 8, 40, Math.PI),
        crescent: new THREE.ExtrudeGeometry(crescentShape(1), {
          depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1
        })
      };
      this.G.crescent.center();

      var self = this;
      this.M = {};
      var defs = {
        cream: PAL.cream, cloud: PAL.cloud, peach: PAL.peach, coral: PAL.coral,
        mint: PAL.mint, leaf: PAL.leaf, deepLeaf: PAL.deepLeaf, sky: PAL.sky,
        aqua: PAL.aqua, blue: PAL.blue, lavender: PAL.lavender, violet: PAL.violet,
        gold: PAL.gold, brown: PAL.brown, wood: PAL.wood, pink: PAL.pink,
        rose: PAL.rose, white: 0xffffff, dark: 0x4a3a4a, orange: 0xffa960,
        apple: 0xff6f6f, yellow: 0xffe07a, cyan: 0x8af0ec, purple: 0xb69cf0
      };
      Object.keys(defs).forEach(function (k) {
        self.M[k] = new THREE.MeshStandardMaterial({
          color: defs[k], roughness: 0.86, metalness: 0.01, flatShading: false
        });
      });
      // 树冠顶点色材质（上浅下深）与去塑料哑光
      self.M.canopyLeaf = new THREE.MeshStandardMaterial({
        color: PAL.leaf, vertexColors: true, roughness: 0.88, metalness: 0, flatShading: false
      });
      self.M.canopyMint = new THREE.MeshStandardMaterial({
        color: PAL.mint, vertexColors: true, roughness: 0.88, metalness: 0, flatShading: false
      });
      self.M.canopyDeep = new THREE.MeshStandardMaterial({
        color: PAL.deepLeaf, vertexColors: true, roughness: 0.88, metalness: 0, flatShading: false
      });
      self.M.canopyPeach = new THREE.MeshStandardMaterial({
        color: PAL.peach, vertexColors: true, roughness: 0.88, metalness: 0, flatShading: false
      });
      this.M.water = new THREE.MeshStandardMaterial({
        color: 0x7ad4f0, roughness: 0.12, metalness: 0.12,
        transparent: true, opacity: 0.78, flatShading: false, side: THREE.DoubleSide
      });
      this.M.glowGold = new THREE.MeshStandardMaterial({
        color: 0xffe08a, emissive: 0xffb84d, emissiveIntensity: 0.5, roughness: 0.55
      });
      this.M.glowCyan = new THREE.MeshStandardMaterial({
        color: 0xb9f6ff, emissive: 0x69d8f0, emissiveIntensity: 0.55, roughness: 0.5
      });
      this.M.glowPink = new THREE.MeshStandardMaterial({
        color: 0xffd2e8, emissive: 0xff8cc4, emissiveIntensity: 0.45, roughness: 0.55
      });
      this.M.glowViolet = new THREE.MeshStandardMaterial({
        color: 0xd9c6ff, emissive: 0x9b7cf0, emissiveIntensity: 0.5, roughness: 0.55
      });
      this.M.ghost = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    }

    _mesh(geo, mat, x, y, z, sx, sy, sz, shadow) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x === undefined ? 0 : x, y === undefined ? 0 : y, z === undefined ? 0 : z);
      if (sx !== undefined) m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
      if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
      return m;
    }

    _sleepTint(hex) {
      var c = new THREE.Color(hex);
      var hsl = {};
      c.getHSL(hsl);
      var sleep = new THREE.Color(PAL.sleep);
      var shsl = {};
      sleep.getHSL(shsl);
      // 薄雾轻笼：降低饱和但不抹去形体色彩，仍明显低于唤醒态
      c.setHSL(lerp(hsl.h, shsl.h, 0.35), hsl.s * 0.58, lerp(hsl.l, shsl.l, 0.18));
      return c;
    }

    /* ----------------------------------------------------------------------
     * 2.3 粒子系统（两个 Points 池，合计 600 上限）
     * -------------------------------------------------------------------- */
    _makePool(cap, blending, pixelRatio) {
      var pos = new Float32Array(cap * 3);
      var col = new Float32Array(cap * 3);
      var size = new Float32Array(cap);
      var alpha = new Float32Array(cap);
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
      var mat = new THREE.ShaderMaterial({
        uniforms: { uPR: { value: pixelRatio } },
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: blending,
        vertexShader: [
          'attribute float aSize;',
          'attribute float aAlpha;',
          'uniform float uPR;',
          'varying vec3 vColor;',
          'varying float vAlpha;',
          'void main(){',
          '  vColor = color; vAlpha = aAlpha;',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_PointSize = aSize * uPR * (260.0 / max(1.0, -mv.z));',
          '  gl_Position = projectionMatrix * mv;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'varying vec3 vColor;',
          'varying float vAlpha;',
          'void main(){',
          '  vec2 d = gl_PointCoord - vec2(0.5);',
          '  float r = length(d);',
          '  if(r > 0.5) discard;',
          '  float a = smoothstep(0.5, 0.08, r) * vAlpha;',
          '  gl_FragColor = vec4(vColor, a);',
          '}'
        ].join('\n')
      });
      var pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 10;
      this.scene.add(pts);
      var free = [];
      for (var i = cap - 1; i >= 0; i--) free.push(i);
      return { cap: cap, pos: pos, col: col, size: size, alpha: alpha, geo: geo, mat: mat, pts: pts, slots: new Array(cap), free: free, dirty: false };
    }

    _initParticles() {
      var pr = Math.min(window.devicePixelRatio || 1, 2);
      this.pools = {
        soft: this._makePool(420, THREE.NormalBlending, pr),
        glow: this._makePool(180, THREE.AdditiveBlending, pr)
      };
    }

    spawnParticle(p) {
      var pool = p.glow ? this.pools.glow : this.pools.soft;
      if (!pool.free.length) return false;
      var idx = pool.free.pop();
      var c = new THREE.Color(p.color === undefined ? 0xffffff : p.color);
      var rec = {
        x: p.x || 0, y: p.y || 0, z: p.z || 0,
        vx: p.vx || 0, vy: p.vy || 0, vz: p.vz || 0,
        grav: p.grav === undefined ? -2.2 : p.grav,
        drag: p.drag === undefined ? 0.995 : p.drag,
        life: 0, max: p.life || 1.2,
        r: c.r, g: c.g, b: c.b,
        size: p.size || 0.22,
        alpha: p.alpha === undefined ? 1 : p.alpha,
        sway: p.sway || 0,
        phase: Math.random() * 6.283
      };
      pool.slots[idx] = rec;
      pool.dirty = true;
      return true;
    }

    _burst(count, o) {
      o = o || {};
      var cx = o.x || 0, cy = o.y || 1.5, cz = o.z || 0;
      var colors = o.colors || [PAL.gold, PAL.cream, PAL.peach];
      var spd = o.speed || 2.4;
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var up = o.up === undefined ? rand(0.25, 1.2) : o.up;
        var rad = Math.random() * spd;
        this.spawnParticle({
          x: cx + rand(-(o.spread || 0.35), o.spread || 0.35),
          y: cy + rand(-0.2, 0.2),
          z: cz + rand(-(o.spread || 0.35), o.spread || 0.35),
          vx: Math.cos(a) * rad + (o.vx || 0),
          vy: up * spd * 0.6 + (o.vy || 0),
          vz: Math.sin(a) * rad + (o.vz || 0),
          grav: o.grav === undefined ? -2.4 : o.grav,
          drag: o.drag === undefined ? 0.988 : o.drag,
          life: o.life || rand(0.7, 1.5),
          color: colors[Math.floor(Math.random() * colors.length)],
          size: o.size || rand(0.13, 0.28),
          alpha: o.alpha === undefined ? 1 : o.alpha,
          glow: o.glow !== false,
          sway: o.sway || 0
        });
      }
    }

    _updateParticles(dt) {
      var pools = [this.pools.soft, this.pools.glow];
      for (var pi = 0; pi < pools.length; pi++) {
        var pool = pools[pi];
        for (var i = 0; i < pool.cap; i++) {
          var p = pool.slots[i];
          if (!p) continue;
          p.life += dt;
          if (p.life >= p.max) {
            pool.slots[i] = null;
            pool.free.push(i);
            pool.size[i] = 0;
            pool.alpha[i] = 0;
            pool.dirty = true;
            continue;
          }
          p.vy += p.grav * dt;
          p.vx *= Math.pow(p.drag, dt * 60);
          p.vz *= Math.pow(p.drag, dt * 60);
          var sw = p.sway ? Math.sin(this.time * 3.1 + p.phase) * p.sway * dt : 0;
          p.x += p.vx * dt + sw;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          var k = 1 - p.life / p.max;
          var i3 = i * 3;
          pool.pos[i3] = p.x; pool.pos[i3 + 1] = p.y; pool.pos[i3 + 2] = p.z;
          pool.col[i3] = p.r; pool.col[i3 + 1] = p.g; pool.col[i3 + 2] = p.b;
          pool.size[i] = p.size * (0.65 + 0.35 * Math.min(1, k * 3));
          pool.alpha[i] = p.alpha * Math.min(1, k * 2.2);
          pool.dirty = true;
        }
        if (pool.dirty) {
          pool.geo.attributes.position.needsUpdate = true;
          pool.geo.attributes.color.needsUpdate = true;
          pool.geo.attributes.aSize.needsUpdate = true;
          pool.geo.attributes.aAlpha.needsUpdate = true;
          pool.dirty = false;
        }
      }
    }

    /* ----------------------------------------------------------------------
     * 2.4 雨线 / 涟漪 / 光环 / 光束池
     * -------------------------------------------------------------------- */
    _initRain() {
      var pos = new Float32Array(MAX_RAIN * 6);
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var mat = new THREE.LineBasicMaterial({ color: 0xbce9ff, transparent: true, opacity: 0.82, depthWrite: false });
      var lines = new THREE.LineSegments(geo, mat);
      lines.frustumCulled = false;
      lines.visible = false;
      this.scene.add(lines);
      var drops = [];
      for (var i = 0; i < MAX_RAIN; i++) {
        drops.push({ x: rand(-7.5, 7.5), y: rand(0.8, 10), z: rand(-6.5, 5.5), spd: rand(8, 13) });
      }
      this.rain = { geo: geo, pos: pos, lines: lines, drops: drops, rippleT: 0 };
      // 落点涟漪池
      this.ripples = [];
      for (var r = 0; r < 16; r++) {
        var rm = new THREE.MeshBasicMaterial({ color: 0xd9f5ff, transparent: true, opacity: 0, depthWrite: false });
        var ro = new THREE.Mesh(this.G.ring, rm);
        ro.rotation.x = -Math.PI / 2;
        ro.position.y = 0.70;
        ro.visible = false;
        this.scene.add(ro);
        this.ripples.push({ mesh: ro, mat: rm, t: 0, active: false });
      }
    }

    _initRingBeamPools() {
      this.ringPool = [];
      for (var i = 0; i < 12; i++) {
        var m = new THREE.MeshBasicMaterial({ color: PAL.gold, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
        var o = new THREE.Mesh(this.G.ring, m);
        o.visible = false;
        this.scene.add(o);
        this.ringPool.push({ mesh: o, mat: m, active: false, t: 0, dur: 1, from: 0.2, to: 2, flat: false, rise: 0 });
      }
      this.beamPool = [];
      for (var k = 0; k < 6; k++) {
        var bm = new THREE.MeshBasicMaterial({
          map: this.beamTex, color: PAL.gold, transparent: true, opacity: 0,
          depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false
        });
        // 软边光柱平面（半径 0.22–0.45 → 宽 0.44–0.90），边缘 alpha 归零
        var bo = new THREE.Mesh(this.G.plane, bm);
        bo.scale.set(0.72, 6.8, 1);
        bo.rotation.z = -0.14;
        bo.visible = false;
        this.scene.add(bo);
        this.beamPool.push({ mesh: bo, mat: bm, active: false, t: 0, dur: 1.2 });
      }
      this.lightning = null;
    }

    _pulseRing(x, y, z, color, opts) {
      opts = opts || {};
      for (var i = 0; i < this.ringPool.length; i++) {
        var r = this.ringPool[i];
        if (!r.active) {
          r.active = true; r.t = 0;
          r.dur = opts.dur || 0.85;
          r.from = opts.from || 0.15;
          r.to = opts.to || 2.2;
          r.flat = !!opts.flat;
          r.rise = opts.rise || 0;
          r.mat.color.setHex(color === undefined ? PAL.gold : color);
          r.mesh.position.set(x, y, z);
          r.mesh.rotation.set(r.flat ? -Math.PI / 2 : 0, r.flat ? 0 : (opts.ry || 0), 0);
          r.mesh.visible = true;
          return r;
        }
      }
      return null;
    }

    _beam(x, y, z, color, dur) {
      // 永远置于中央符文石斜后方 z ≤ -2，绝不遮挡符文
      var bz = Math.min(-2.2, z === undefined ? -3.2 : z);
      var bx = clamp(x === undefined ? 0 : x, -5.5, 5.5);
      for (var i = 0; i < this.beamPool.length; i++) {
        var b = this.beamPool[i];
        if (!b.active) {
          b.active = true; b.t = 0; b.dur = Math.min(1.2, dur || 1.2);
          b.mat.color.setHex(color === undefined ? 0xffe1a0 : color);
          b.mesh.position.set(bx, Math.max(2.8, Math.min(3.4, y === undefined ? 3.2 : y)), bz);
          b.mesh.scale.set(rand(0.48, 0.88), 6.8, 1); // 半径 0.24–0.44
          b.mesh.rotation.z = bx < 0 ? -0.15 : 0.15;
          b.mesh.visible = true;
          return b;
        }
      }
      return null;
    }

    _flash(color, intensity, dur) {
      this.flashLight.color.setHex(color || 0xfff4d0);
      this.flashLight.intensity = intensity || 3;
      this.flashT = dur || 0.35;
      this.flashMax = this.flashT;
    }

    _updateRingsBeams(dt) {
      for (var i = 0; i < this.ringPool.length; i++) {
        var r = this.ringPool[i];
        if (!r.active) continue;
        r.t += dt;
        var k = clamp(r.t / r.dur, 0, 1);
        r.mesh.scale.setScalar(lerp(r.from, r.to, easeOutCubic(k)));
        r.mesh.position.y += r.rise * dt;
        r.mat.opacity = (1 - k) * 0.9;
        if (k >= 1) { r.active = false; r.mesh.visible = false; }
      }
      for (var j = 0; j < this.beamPool.length; j++) {
        var b = this.beamPool[j];
        if (!b.active) continue;
        b.t += dt;
        var kk = clamp(b.t / b.dur, 0, 1);
        b.mat.opacity = Math.sin(kk * Math.PI) * 0.15; // 峰值 opacity ≤ 0.18
        if (kk >= 1) { b.active = false; b.mesh.visible = false; }
      }
      if (this.flashT > 0) {
        this.flashT = Math.max(0, this.flashT - dt);
        this.flashLight.intensity = 3.4 * (this.flashT / (this.flashMax || 0.35));
      }
      if (this.lightning) {
        this.lightning.t += dt;
        this.lightning.mat.opacity = Math.max(0, 1 - this.lightning.t / this.lightning.dur) * (Math.sin(this.time * 55) > 0 ? 1 : 0.4);
        if (this.lightning.t >= this.lightning.dur) {
          this.scene.remove(this.lightning.mesh);
          this.lightning.mesh.geometry.dispose();
          this.lightning.mat.dispose();
          this.lightning = null;
        }
      }
    }

    _strikeLightning() {
      if (this.lightning) {
        this.scene.remove(this.lightning.mesh);
        this.lightning.mesh.geometry.dispose();
        this.lightning.mat.dispose();
      }
      var pts = [];
      var x = rand(-3, 3), z = rand(-4, -1);
      for (var i = 0; i <= 8; i++) {
        pts.push(new THREE.Vector3(x + rand(-0.55, 0.55) * (i / 8), 9 - i * 1.05, z + rand(-0.3, 0.3)));
      }
      var geo = new THREE.BufferGeometry().setFromPoints(pts);
      var mat = new THREE.LineBasicMaterial({ color: 0xfff7c4, transparent: true, opacity: 1, blending: THREE.AdditiveBlending });
      var mesh = new THREE.Line(geo, mat);
      this.scene.add(mesh);
      this.lightning = { mesh: mesh, mat: mat, t: 0, dur: 0.45 };
      this._flash(0xdcecff, 5, 0.4);
    }

    /* ----------------------------------------------------------------------
     * 2.5 小魔法师主角（头身比 1:1.6，绘本大眼 + 刘海 + S 弯帽尖 + 星芒魔杖）
     * -------------------------------------------------------------------- */
    _initWizard() {
      var g = new THREE.Group();
      g.position.set(-3.05, 0.62, 3.85);
      g.rotation.y = 0.34;

      // 脚下径向接触阴影
      var contact = this._mesh(this.G.plane, new THREE.MeshBasicMaterial({
        map: this.contactShadowTex, transparent: true, opacity: 0.18, depthWrite: false
      }), 0, 0.06, 0.06, 1.65, 1.30, 1, false);
      contact.rotation.x = -Math.PI / 2;
      g.add(contact);

      var body = new THREE.Group();
      g.add(body);
      var robeMat = new THREE.MeshStandardMaterial({ color: 0x8e73d8, roughness: 0.86, metalness: 0.01 });
      var goldTrim = new THREE.MeshStandardMaterial({ color: 0xffd06a, emissive: 0xffb84d, emissiveIntensity: 0.4, roughness: 0.55 });
      var hairMat = new THREE.MeshStandardMaterial({ color: 0x6b4636, roughness: 0.88 });
      var skinMat = new THREE.MeshStandardMaterial({ color: 0xffdcbb, roughness: 0.86 });
      var bootMat = new THREE.MeshStandardMaterial({ color: 0x7a4e34, roughness: 0.88 });

      // 棕靴
      [-0.18, 0.18].forEach(function (bx) {
        body.add(this._mesh(this.G.sphere, bootMat, bx, 0.13, 0.13, 0.16, 0.13, 0.23));
        body.add(this._mesh(this.G.cyl, bootMat, bx, 0.21, 0.02, 0.10, 0.22, 0.10));
      }, this);

      // 紫袍 + 金滚边 + 圆扣腰带
      body.add(this._mesh(this.G.taper, robeMat, 0, 0.61, 0, 0.55, 1.02, 0.55));
      var hem = this._mesh(this.G.torus, goldTrim, 0, 0.11, 0, 0.53, 0.53, 0.42);
      hem.rotation.x = Math.PI / 2;
      body.add(hem);
      var belt = this._mesh(this.G.torus, new THREE.MeshStandardMaterial({ color: 0x6b4a7a, roughness: 0.86 }), 0, 0.66, 0, 0.49, 0.49, 0.42);
      belt.rotation.x = Math.PI / 2;
      body.add(belt);
      var buckle = this._mesh(this.G.torus, goldTrim, 0, 0.66, 0.45, 0.13, 0.13, 0.13, false);
      body.add(buckle);
      body.add(this._mesh(this.G.star, goldTrim, 0, 0.66, 0.48, 0.16, 0.16, 0.16, false));
      [-1, 1].forEach(function (s) {
        var lapel = this._mesh(this.G.box, goldTrim, s * 0.20, 0.86, 0.36, 0.055, 0.44, 0.045, false);
        lapel.rotation.z = -s * 0.20;
        body.add(lapel);
        body.add(this._mesh(this.G.star, goldTrim, s * 0.26, 0.36, 0.42, 0.14, 0.14, 0.14, false));
      }, this);
      body.add(this._mesh(this.G.star, goldTrim, 0, 0.22, 0.50, 0.15, 0.15, 0.15, false));
      var collar = this._mesh(this.G.torus, goldTrim, 0, 1.08, 0, 0.29, 0.29, 0.25);
      collar.rotation.x = Math.PI / 2;
      body.add(collar);

      // 大头（半径 0.42）
      var head = new THREE.Group();
      head.position.set(0, 1.48, 0.02);
      body.add(head);
      head.add(this._mesh(this.G.sphere, skinMat, 0, 0, 0, 0.42, 0.40, 0.39));
      // 棕色刘海簇与后发
      head.add(this._mesh(this.G.sphere, hairMat, 0, 0.16, -0.08, 0.43, 0.33, 0.40));
      var bangs = [
        [-0.26, 0.24, 0.27, 0.13, 0.10, 0.10, 0.42],
        [-0.12, 0.29, 0.32, 0.15, 0.11, 0.10, 0.18],
        [0.03, 0.30, 0.33, 0.16, 0.12, 0.10, -0.08],
        [0.18, 0.27, 0.30, 0.14, 0.11, 0.10, -0.28],
        [0.29, 0.20, 0.24, 0.11, 0.09, 0.09, -0.50]
      ];
      bangs.forEach(function (b) {
        var o = this._mesh(this.G.sphere, hairMat, b[0], b[1], b[2], b[3], b[4], b[5]);
        o.rotation.z = b[6];
        head.add(o);
      }, this);
      [-0.36, 0.36].forEach(function (hx) {
        head.add(this._mesh(this.G.sphere, hairMat, hx, 0.02, 0.06, 0.09, 0.18, 0.12));
      }, this);

      // 大眼睛 0.075×0.09 + 双高光 + 自然眨眼
      var eyeMat = new THREE.MeshStandardMaterial({ color: 0x3d2c3c, roughness: 0.22 });
      var glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      var irisMat = new THREE.MeshStandardMaterial({ color: 0x7a4f3a, roughness: 0.45 });
      var eyes = [];
      [-0.145, 0.145].forEach(function (ex) {
        var eg = new THREE.Group();
        eg.position.set(ex, 0.00, 0.345);
        eg.add(this._mesh(this.G.sphere, irisMat, 0, 0, -0.006, 0.088, 0.10, 0.032, false));
        eg.add(this._mesh(this.G.sphere, eyeMat, 0, 0, 0.015, 0.075, 0.09, 0.038, false));
        eg.add(this._mesh(this.G.sphere, glintMat, -0.024, 0.032, 0.048, 0.026, 0.030, 0.016, false));
        eg.add(this._mesh(this.G.sphere, glintMat, 0.026, -0.026, 0.048, 0.013, 0.015, 0.010, false));
        head.add(eg);
        eyes.push(eg);
      }, this);
      // 腮红与微笑
      [-0.27, 0.27].forEach(function (bx) {
        head.add(this._mesh(this.G.sphere, this.M.pink, bx, -0.10, 0.27, 0.075, 0.045, 0.025, false));
      }, this);
      var smile = this._mesh(this.G.torus, new THREE.MeshBasicMaterial({ color: 0xc86e5a }), 0, -0.15, 0.365, 0.09, 0.065, 0.06, false);
      smile.rotation.z = Math.PI;
      smile.userData.baseScale = smile.scale.clone();
      head.add(smile);

      // S 弯下垂尖帽 + 金帽檐 + 立体星徽
      var hat = new THREE.Group();
      hat.position.set(0, 0.41, -0.02);
      head.add(hat);
      var brim = this._mesh(this.G.cyl, robeMat, 0, 0, 0, 0.76, 0.075, 0.76);
      brim.rotation.z = -0.07;
      hat.add(brim);
      var brimRim = this._mesh(this.G.torus, goldTrim, 0, 0.025, 0, 0.75, 0.75, 0.75, false);
      brimRim.rotation.x = Math.PI / 2;
      brimRim.rotation.z = -0.07;
      hat.add(brimRim);
      var hatBand = this._mesh(this.G.torus, goldTrim, 0, 0.10, 0, 0.45, 0.45, 0.45, false);
      hatBand.rotation.x = Math.PI / 2;
      hat.add(hatBand);
      var s1 = this._mesh(this.G.taper, robeMat, 0, 0.27, 0, 0.46, 0.42, 0.46);
      s1.rotation.z = 0.08;
      var s2 = this._mesh(this.G.taper, robeMat, 0.10, 0.60, -0.01, 0.31, 0.38, 0.31);
      s2.rotation.z = -0.26;
      var s3 = this._mesh(this.G.cone, robeMat, 0.28, 0.88, -0.03, 0.20, 0.44, 0.20);
      s3.rotation.z = -1.02;
      hat.add(s1, s2, s3);
      hat.add(this._mesh(this.G.star, goldTrim, 0.49, 1.04, -0.03, 0.15, 0.15, 0.15, false));
      var badge = this._mesh(this.G.star, goldTrim, 0.02, 0.34, 0.44, 0.30, 0.30, 0.30, false);
      hat.add(badge);
      hat.add(this._mesh(this.G.star, this.M.lavender, 0.36, 0.56, 0.26, 0.16, 0.16, 0.16, false));

      // 小手与发光魔杖
      var armL = this._mesh(this.G.sphere, robeMat, -0.50, 0.86, 0.12, 0.15);
      var armR = new THREE.Group();
      armR.position.set(0.50, 0.86, 0.14);
      body.add(armL, armR);
      armR.add(this._mesh(this.G.sphere, robeMat, 0, 0, 0, 0.16));
      armR.add(this._mesh(this.G.sphere, skinMat, 0.07, 0.04, 0.11, 0.095));

      var wand = new THREE.Group();
      wand.position.set(0.10, 0.06, 0.12);
      wand.rotation.z = -0.42;
      armR.add(wand);
      wand.add(this._mesh(this.G.cyl, this.M.brown, 0, 0.40, 0, 0.030, 0.80, 0.030));
      var wandTip = new THREE.Group();
      wandTip.position.set(0, 0.84, 0);
      wand.add(wandTip);
      wandTip.add(this._mesh(this.G.star, goldTrim, 0, 0, 0, 0.34, 0.34, 0.34, false));
      var wandGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xffe49a, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      wandGlow.scale.set(0.85, 0.85, 1);
      wandTip.add(wandGlow);

      this.scene.add(g);
      this.wizard = {
        group: g, body: body, head: head, hat: hat, armR: armR, armL: armL,
        wand: wand, wandTip: wandTip, wandGlow: wandGlow, smile: smile, eyes: eyes,
        contact: contact, blinkIn: rand(3, 5), blinkT: 0,
        castT: -1, cheerT: 0, thinkT: 0
      };
    }

    setWizardMood(mood) {
      this.wizardMood = mood || 'happy';
      if (mood === 'cheer') {
        this.wizard.cheerT = 1.6;
        this._burst(18, {
          x: -3.05, y: 2.2, z: 2.6,
          colors: [PAL.gold, PAL.pink, PAL.mint, PAL.sky],
          speed: 2.0, life: 1.1, glow: true
        });
      } else if (mood === 'think') {
        this.wizard.thinkT = 2.0;
      }
    }

    _castWizardAnim(strong) {
      this.wizard.castT = 0;
      this.wizard.castStrong = strong ? 1 : 0;
      var v = this._wandWorldPos();
      this._burst(strong ? 34 : 22, {
        x: v.x, y: v.y, z: v.z,
        colors: [PAL.gold, PAL.cream, PAL.peach, PAL.lavender],
        speed: strong ? 3.2 : 2.2, grav: -1.4, life: 1.0, size: 0.22, glow: true
      });
      this._pulseRing(v.x, v.y, v.z, PAL.gold, { dur: 0.7, from: 0.12, to: 1.4 });
    }

    _wandWorldPos() {
      if (!this.wizard) return new THREE.Vector3(-3.05, 2, 2.6);
      var v = new THREE.Vector3();
      this.wizard.wandTip.getWorldPosition(v);
      return v;
    }

    _updateWizard(dt) {
      var w = this.wizard;
      var t = this.time;
      var mood = this.wizardMood;
      var bob = Math.sin(t * 2.2) * 0.028;
      var breath = 1 + Math.sin(t * 2.2) * 0.018;
      var jump = 0, wave = 0, lean = 0, squint = 1;
      if (w.castT >= 0) {
        w.castT += dt;
        var p = clamp(w.castT / 0.78, 0, 1);
        jump = Math.sin(p * Math.PI) * 0.42;
        wave = Math.sin(p * Math.PI * 5) * 0.75 * (1 - p * 0.5);
        lean = Math.sin(p * Math.PI) * 0.18;
        squint = 1 - Math.sin(p * Math.PI) * 0.55; // 施法眯眼笑
        if (w.castT > 0.78) w.castT = -1;
      }
      if (w.cheerT > 0) {
        w.cheerT = Math.max(0, w.cheerT - dt);
        jump += Math.abs(Math.sin(t * 9)) * 0.28 * Math.min(1, w.cheerT);
        wave += Math.sin(t * 12) * 0.25;
      }
      if (w.thinkT > 0) w.thinkT = Math.max(0, w.thinkT - dt);

      // 3–5 秒自然眨眼
      w.blinkIn -= dt;
      if (w.blinkIn <= 0) { w.blinkT = 0.16; w.blinkIn = rand(3, 5); }
      if (w.blinkT > 0) w.blinkT = Math.max(0, w.blinkT - dt);
      var blinkScale = w.blinkT > 0 ? (0.12 + 0.88 * Math.abs(w.blinkT / 0.16 - 0.5) * 2) : 1;
      var eyeY = Math.min(squint, blinkScale);
      for (var e = 0; e < w.eyes.length; e++) w.eyes[e].scale.y = eyeY;

      w.group.position.y = 0.62 + bob + jump;
      w.body.scale.set(1 / Math.sqrt(breath), breath, 1 / Math.sqrt(breath));
      w.body.rotation.x = lean;
      w.contact.scale.set(1.65 * (1 - jump * 0.20), 1.30 * (1 - jump * 0.20), 1);
      w.head.rotation.z = (w.thinkT > 0 ? 0.18 : 0) + Math.sin(t * 1.4) * 0.035;
      w.hat.rotation.z = Math.sin(t * 2.0 + 0.7) * 0.045 - (w.thinkT > 0 ? 0.08 : 0);
      w.armR.rotation.z = -0.35 - wave + Math.sin(t * 1.9) * 0.06;
      w.armL.rotation.z = (w.thinkT > 0 ? -0.7 : 0.15) + Math.sin(t * 1.9 + 1) * 0.05;
      w.wand.rotation.z = -0.42 + Math.sin(t * 2.5) * 0.07;
      var wp = this._wandWorldPos();
      this.wandLight.position.copy(wp);
      this.wandLight.intensity = 1.35 + Math.sin(t * 4) * 0.25 + (w.castT >= 0 ? 1.8 : 0);
      w.wandGlow.material.opacity = 0.58 + Math.sin(t * 5) * 0.12 + (w.castT >= 0 ? 0.2 : 0);
      w.smile.scale.copy(w.smile.userData.baseScale).multiplyScalar(mood === 'cheer' ? 1.45 : (mood === 'think' ? 0.7 : 1));

      // 魔杖星芒拖尾粒子
      this.castTrailT += dt;
      var trailGap = w.castT >= 0 ? 0.035 : 0.18;
      if (this.castTrailT >= trailGap) {
        this.castTrailT = 0;
        this.spawnParticle({
          x: wp.x + rand(-0.05, 0.05), y: wp.y + rand(-0.05, 0.05), z: wp.z + rand(-0.05, 0.05),
          vx: rand(-0.25, 0.25), vy: rand(0.15, 0.6), vz: rand(-0.2, 0.2),
          grav: 0.05, drag: 0.99, life: w.castT >= 0 ? 0.7 : 0.45,
          color: pick([0xffe49a, 0xfff4d2, 0xffd06a]), size: w.castT >= 0 ? 0.16 : 0.10,
          alpha: w.castT >= 0 ? 0.95 : 0.45, glow: true
        });
      }
    }

    /* ----------------------------------------------------------------------
     * 2.6 区域通用工具
     * -------------------------------------------------------------------- */
    _newZone(idx) {
      var z = {
        index: idx,
        root: new THREE.Group(),
        mats: [],
        awakeParts: [],
        anims: [],
        dynamic: [],
        spots: [],
        fade: idx === 0 ? 1 : 0,
        targetFade: 0,
        awake: 0,
        rainbow: null,
        windmills: []
      };
      this.scene.add(z.root);
      z.root.visible = idx === 0;
      this.zones[idx] = z;
      return z;
    }

    _zm(z, color, opts) {
      opts = opts || {};
      if (color === undefined || color === null) color = PAL.cream;
      var opacity = opts.opacity === undefined ? 1 : opts.opacity;
      var m = new THREE.MeshStandardMaterial({
        color: color,
        vertexColors: !!opts.vertexColors,
        roughness: opts.roughness === undefined ? 0.86 : opts.roughness,
        metalness: opts.metalness === undefined ? 0.01 : opts.metalness,
        flatShading: opts.flatShading === undefined ? false : opts.flatShading,
        emissive: opts.emissive === undefined ? 0x000000 : opts.emissive,
        emissiveIntensity: opts.emissiveIntensity || 0,
        transparent: opacity < 1,
        opacity: opacity,
        side: opts.side === undefined ? THREE.FrontSide : opts.side,
        depthWrite: opts.depthWrite === undefined ? true : opts.depthWrite
      });
      z.mats.push({ m: m, awake: new THREE.Color(color), asleep: this._sleepTint(color), baseOpacity: opacity });
      return m;
    }

    _add(z, geo, mat, x, y, zz, sx, sy, sz, shadow) {
      var m = this._mesh(geo, mat, x, y, zz, sx, sy, sz, shadow);
      z.root.add(m);
      return m;
    }

    _awakePart(z, obj, threshold, always) {
      var s = obj.scale.clone();
      z.awakeParts.push({ obj: obj, base: s, threshold: threshold || 0, always: !!always });
      if (!always) obj.visible = false;
      return obj;
    }

    _anim(z, fn) { z.anims.push(fn); }

    _cloudPuff(z, x, y, zz, s, color, drift) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      var m = this._zm(z, color || PAL.cloud, { roughness: 0.92, flatShading: false });
      g.add(this._mesh(this.G.sphere, m, 0, 0, 0, 0.85, 0.62, 0.7));
      g.add(this._mesh(this.G.sphere, m, -0.62, -0.08, 0.05, 0.58, 0.45, 0.55));
      g.add(this._mesh(this.G.sphere, m, 0.62, -0.06, -0.02, 0.62, 0.48, 0.55));
      g.add(this._mesh(this.G.sphere, m, 0.05, 0.32, 0, 0.54, 0.46, 0.5));
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, 0.06, true);
      // 睡眠态略缩小且灰蓝
      g.scale.setScalar(s * 0.82);
      var base = s, ph = Math.random() * 6.283, sp = drift === undefined ? 0.22 : drift;
      this._anim(z, function (t) {
        g.position.x = x + Math.sin(t * sp + ph) * 0.45;
        g.position.y = y + Math.sin(t * 0.9 + ph) * 0.08 + (this.weather.wind * 0.08);
      }.bind(this));
      return g;
    }

    _makeRainbow(z, x, y, zz, scale) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      var cols = [0xffa8a8, 0xffcc99, 0xffe999, 0xa8e6b8, 0x9bd7ff, 0xc9b3f2];
      for (var i = 0; i < cols.length; i++) {
        var r = 4.55 - i * 0.17;
        var mat = this._zm(z, cols[i], { roughness: 0.6, emissive: cols[i], emissiveIntensity: 0.16 });
        var arc = this._mesh(this.G.arch, mat, 0, 0, -i * 0.012, r, r, r, false);
        g.add(arc);
      }
      g.scale.setScalar(0.001);
      z.root.add(g);
      z.rainbow = { group: g, baseScale: scale || 1 };
      return g;
    }

    _makeTree(z, x, y, zz, s, tone) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      var trunk = this._zm(z, PAL.wood, { roughness: 0.9 });
      var leaf = this._zm(z, tone || PAL.leaf, { roughness: 0.88, vertexColors: true });
      var leaf2 = this._zm(z, tone === PAL.peach ? PAL.cream : PAL.mint, { roughness: 0.88, vertexColors: true });
      g.add(this._mesh(this.G.taper, trunk, 0, 0.48, 0, 0.16, 0.96, 0.16));
      // 6–9 个不等径 icosahedron(detail 1)，上浅下深顶点色
      var puffs = [
        [0, 1.16, 0, 0.58, 0.55, 0.58, 0],
        [-0.38, 0.94, 0.14, 0.38, 0.35, 0.38, 1],
        [0.38, 0.98, -0.10, 0.42, 0.39, 0.42, 0],
        [0.04, 1.52, 0.04, 0.38, 0.36, 0.38, 1],
        [-0.24, 1.34, -0.30, 0.34, 0.32, 0.34, 0],
        [0.28, 1.36, 0.26, 0.31, 0.30, 0.31, 1],
        [0.00, 0.82, 0.30, 0.30, 0.26, 0.30, 0]
      ];
      puffs.forEach(function (p) {
        g.add(this._mesh(this.G.icoCanopy, p[6] ? leaf2 : leaf, p[0], p[1], p[2], p[3], p[4], p[5]));
      }, this);
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, 0.20 + Math.random() * 0.38, true);
      var swayPh = Math.random() * 6.283;
      this._anim(z, function (t) {
        g.rotation.z = Math.sin(t * 1.1 + swayPh) * 0.035 * (1 + this.weather.wind * 2);
      }.bind(this));
      return g;
    }

    _makeFlower(z, x, y, zz, s, color) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      var stem = this._zm(z, PAL.deepLeaf, { roughness: 0.8 });
      var petal = this._zm(z, color || PAL.rose, { roughness: 0.75 });
      var core = this._zm(z, PAL.gold, { roughness: 0.6, emissive: PAL.gold, emissiveIntensity: 0.12 });
      g.add(this._mesh(this.G.cyl, stem, 0, 0.16, 0, 0.028, 0.32, 0.028, false));
      for (var i = 0; i < 5; i++) {
        var a = i * Math.PI * 2 / 5;
        g.add(this._mesh(this.G.sphere, petal, Math.cos(a) * 0.11, 0.34, Math.sin(a) * 0.11, 0.095, 0.055, 0.095, false));
      }
      g.add(this._mesh(this.G.sphere, core, 0, 0.35, 0, 0.075, 0.06, 0.075, false));
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, 0.25 + Math.random() * 0.5);
      return g;
    }

    _makeMushroom(z, x, y, zz, s, color) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      var stem = this._zm(z, PAL.cream, { roughness: 0.85 });
      var cap = this._zm(z, color || PAL.coral, { roughness: 0.7 });
      var dot = this._zm(z, PAL.white, { roughness: 0.7 });
      g.add(this._mesh(this.G.taper, stem, 0, 0.19, 0, 0.13, 0.38, 0.13));
      g.add(this._mesh(this.G.sphere, cap, 0, 0.42, 0, 0.30, 0.19, 0.30));
      g.add(this._mesh(this.G.sphere, dot, 0.12, 0.52, 0.08, 0.05, 0.03, 0.05, false));
      g.add(this._mesh(this.G.sphere, dot, -0.10, 0.54, -0.06, 0.045, 0.03, 0.045, false));
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, 0.3 + Math.random() * 0.4);
      return g;
    }

    _makeRock(z, x, y, zz, s, color) {
      var m = this._zm(z, color || 0xb6c9d4, { roughness: 0.9 });
      var o = this._add(z, this.G.ico0, m, x, y + 0.18 * s, zz, s * 0.42, s * 0.3, s * 0.38);
      o.rotation.set(rand(0, 1), rand(0, 3), rand(0, 1));
      return o;
    }

    _makeIsland(z, x, y, zz, s, topColor, underColor) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      var top = this._zm(z, topColor || PAL.cream, { roughness: 0.9, flatShading: false });
      var under = this._zm(z, underColor || PAL.lavender, { roughness: 0.85 });
      g.add(this._mesh(this.G.cyl, top, 0, 0, 0, 2.4, 0.55, 2.4));
      g.add(this._mesh(this.G.cone, under, 0, -1.25, 0, 2.2, 2.1, 2.2));
      for (var i = 0; i < 10; i++) {
        var a = i * Math.PI * 2 / 10;
        g.add(this._mesh(this.G.sphere, top, Math.cos(a) * 2.3, -0.05, Math.sin(a) * 2.3, 0.65, 0.42, 0.65));
      }
      g.scale.setScalar(s);
      z.root.add(g);
      return g;
    }

    /* ----------------------------------------------------------------------
     * 2.6b 绘本框景与分层布景（每区域复用同一批材质与几何体）
     * -------------------------------------------------------------------- */
    _frameMats(cfg) {
      cfg = cfg || {};
      var self = this;
      var m = {
        trunk: this._zm(this._curZone, cfg.trunk || PAL.wood, { roughness: 0.9 }),
        leafA: this._zm(this._curZone, cfg.leafA || PAL.leaf, { roughness: 0.88, vertexColors: true }),
        leafB: this._zm(this._curZone, cfg.leafB || PAL.mint, { roughness: 0.88, vertexColors: true }),
        leafC: this._zm(this._curZone, cfg.leafC || PAL.deepLeaf, { roughness: 0.88, vertexColors: true }),
        bushA: this._zm(this._curZone, cfg.bushA || PAL.deepLeaf, { roughness: 0.88 }),
        bushB: this._zm(this._curZone, cfg.bushB || PAL.leaf, { roughness: 0.88 }),
        grass: this._zm(this._curZone, cfg.grass || PAL.deepLeaf, { roughness: 0.9 }),
        stem: this._zm(this._curZone, PAL.deepLeaf, { roughness: 0.9 }),
        rock: this._zm(this._curZone, cfg.rock || 0xbacbd6, { roughness: 0.92 }),
        cap: this._zm(this._curZone, cfg.mushroom || PAL.coral, { roughness: 0.85 }),
        dot: this._zm(this._curZone, PAL.white, { roughness: 0.85 }),
        core: this._zm(this._curZone, PAL.gold, { roughness: 0.6, emissive: PAL.gold, emissiveIntensity: 0.35 }),
        firefly: this._zm(this._curZone, 0xfff0a6, { roughness: 0.5, emissive: 0xffcf63, emissiveIntensity: 0.55 }),
        blossom: cfg.blossom ? this._zm(this._curZone, cfg.blossom, { roughness: 0.75 }) : null,
        flowers: []
      };
      var cols = cfg.flowers || [PAL.rose, PAL.yellow, PAL.pink, PAL.lavender, PAL.peach];
      cols.forEach(function (c) {
        m.flowers.push(self._zm(self._curZone, c, { roughness: 0.72 }));
      });
      return m;
    }

    _makeFrameTree(z, x, y, zz, s, mats, side, threshold, always, toneShift) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      g.add(this._mesh(this.G.taper, mats.trunk, 0, 0.95, 0, 0.23, 1.9, 0.23));
      var br = this._mesh(this.G.cyl, mats.trunk, (side || 1) * 0.36, 1.5, 0.05, 0.09, 0.82, 0.09);
      br.rotation.z = -(side || 1) * 0.68;
      g.add(br);
      var canopy = new THREE.Group();
      canopy.position.x = (side || 0) * 0.72;
      g.add(canopy);
      var cA = toneShift === 1 ? mats.leafB : (toneShift === 2 ? mats.leafC : mats.leafA);
      var cB = toneShift === 1 ? mats.leafC : mats.leafB;
      // 8 个不等径 icosahedron(detail 1) 圆润树冠，上浅下深顶点色
      var puffs = [
        [0, 2.55, 0, 1.28, 1.14, 1.18, cA],
        [-0.90, 2.24, 0.22, 0.92, 0.86, 0.90, cA],
        [0.94, 2.30, -0.10, 0.96, 0.88, 0.92, cB],
        [-0.14, 3.20, 0.22, 0.80, 0.74, 0.78, mats.leafC],
        [-0.46, 2.92, -0.42, 0.74, 0.68, 0.72, cB],
        [0.54, 2.90, 0.46, 0.68, 0.62, 0.66, cA],
        [-1.36, 2.12, -0.18, 0.58, 0.54, 0.58, cB],
        [1.38, 2.14, 0.24, 0.60, 0.56, 0.58, mats.leafC]
      ];
      puffs.forEach(function (p) {
        canopy.add(this._mesh(this.G.icoCanopy, p[6], p[0], p[1], p[2], p[3], p[4], p[5]));
      }, this);
      if (mats.blossom) {
        [[-0.5, 2.95, 0.9], [0.6, 2.7, 0.85], [0.1, 3.42, 0.5]].forEach(function (b) {
          canopy.add(this._mesh(this.G.sphere, mats.blossom, b[0], b[1], b[2], 0.16, 0.15, 0.16, false));
        }, this);
      }
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, threshold === undefined ? 0.12 : threshold, always !== false);
      var ph = Math.random() * 6.283;
      this._anim(z, function (t) {
        g.rotation.z = Math.sin(t * 0.9 + ph) * 0.022 * (1 + this.weather.wind * 2);
      }.bind(this));
      return g;
    }

    _makeFrameBush(z, x, y, zz, s, mats, tone, threshold, always) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      var m1 = tone ? mats.bushA : mats.bushB;
      var m2 = tone ? mats.bushB : mats.bushA;
      g.add(this._mesh(this.G.sphere, m1, 0, 0.35, 0, 0.72, 0.46, 0.62));
      g.add(this._mesh(this.G.sphere, m2, -0.48, 0.28, 0.14, 0.50, 0.36, 0.46));
      g.add(this._mesh(this.G.sphere, m1, 0.46, 0.30, -0.10, 0.52, 0.38, 0.48));
      if (mats.blossom) {
        g.add(this._mesh(this.G.sphere, mats.blossom, -0.2, 0.62, 0.28, 0.11, 0.10, 0.11, false));
        g.add(this._mesh(this.G.sphere, mats.blossom, 0.34, 0.55, 0.20, 0.10, 0.09, 0.10, false));
      }
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, threshold === undefined ? 0.18 : threshold, !!always);
      return g;
    }

    _makeFrameFlower(z, x, y, zz, s, petalMat, mats, threshold) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      g.add(this._mesh(this.G.cyl, mats.stem, 0, 0.16, 0, 0.035, 0.32, 0.035, false));
      for (var i = 0; i < 5; i++) {
        var a = i * Math.PI * 2 / 5;
        g.add(this._mesh(this.G.sphere, petalMat, Math.cos(a) * 0.135, 0.36, Math.sin(a) * 0.135, 0.12, 0.07, 0.12, false));
      }
      g.add(this._mesh(this.G.sphere, mats.core, 0, 0.375, 0, 0.085, 0.07, 0.085, false));
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, threshold === undefined ? 0.2 : threshold);
      return g;
    }

    _makeFrameMushroom(z, x, y, zz, s, mats, threshold) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      g.add(this._mesh(this.G.taper, mats.dot, 0, 0.2, 0, 0.14, 0.4, 0.14));
      g.add(this._mesh(this.G.sphere, mats.cap, 0, 0.44, 0, 0.34, 0.22, 0.34));
      g.add(this._mesh(this.G.sphere, mats.dot, 0.13, 0.54, 0.08, 0.06, 0.035, 0.06, false));
      g.add(this._mesh(this.G.sphere, mats.dot, -0.11, 0.55, -0.07, 0.055, 0.035, 0.055, false));
      g.add(this._mesh(this.G.sphere, mats.dot, 0.02, 0.60, -0.12, 0.045, 0.03, 0.045, false));
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, threshold === undefined ? 0.28 : threshold);
      return g;
    }

    _makeGrassTuft(z, x, y, zz, s, mats, threshold) {
      var g = new THREE.Group();
      g.position.set(x, y, zz);
      for (var i = 0; i < 4; i++) {
        var a = i * 1.55;
        var b = this._mesh(this.G.cone, i % 2 ? mats.grass : mats.bushB,
          Math.cos(a) * 0.09, 0.21, Math.sin(a) * 0.09, 0.075, 0.42, 0.075, false);
        b.rotation.z = Math.cos(a) * 0.24;
        b.rotation.x = Math.sin(a) * 0.24;
        g.add(b);
      }
      g.scale.setScalar(s);
      z.root.add(g);
      this._awakePart(z, g, threshold === undefined ? 0.12 : threshold);
      return g;
    }

    _addStorybookFrame(z, cfg) {
      cfg = cfg || {};
      var mats = this._frameMats(cfg);
      var edge = cfg.edge === undefined ? 1 : cfg.edge;
      var baseY = cfg.baseY === undefined ? 0.66 : cfg.baseY;
      var fl = mats.flowers;

      // 左右与后景圆润大树冠框景（天空城/山水谷去掉近景大树）
      if (!cfg.noTrees) {
        this._makeFrameTree(z, -6.05 * edge, baseY, -0.9, 1.55, mats, -1, 0.16, true, 0);
        this._makeFrameTree(z, 6.05 * edge, baseY, -1.1, 1.50, mats, 1, 0.16, true, 1);
        this._makeFrameTree(z, -4.35 * edge, baseY, -4.9, 1.22, mats, -1, 0.26, true, 2);
        this._makeFrameTree(z, 4.35 * edge, baseY, -5.1, 1.18, mats, 1, 0.26, true, 0);

        // 中景可生长树木（随唤醒逐步成片长出）
        var grove = cfg.grove || [
          [-5.2, -2.6, 0.95, 1], [-2.9, -4.6, 0.88, 2], [3.0, -4.5, 0.92, 0], [5.3, -2.8, 0.9, 2]
        ];
        grove.forEach(function (t, idx) {
          this._makeFrameTree(z, t[0] * edge, baseY, t[1], t[2], mats,
            t[0] < 0 ? -1 : 1, 0.24 + idx * 0.10, false, t[3]);
        }, this);
      }

      // 圆润灌木丛
      var bushes = cfg.bushes || [
        [-5.3, -0.2, 1.1, 1], [-4.5, 1.6, 0.95, 0], [5.2, -0.3, 1.1, 0], [4.5, 1.5, 0.95, 1],
        [-3.0, -5.2, 0.95, 1], [3.1, -5.3, 0.9, 0], [0.2, -6.0, 1.05, 0]
      ];
      bushes.forEach(function (b, idx) {
        this._makeFrameBush(z, b[0] * edge, baseY, b[1], b[2], mats, b[3], 0.05 + (idx % 4) * 0.09, idx < 4);
      }, this);

      // 前景左右花海与蘑菇
      var fCount = cfg.flowerCount === undefined ? 7 : cfg.flowerCount;
      for (var side = -1; side <= 1; side += 2) {
        for (var i = 0; i < fCount; i++) {
          var a = i * 1.17 + (side < 0 ? 0.4 : 1.1);
          var fx = side * (4.45 + (i % 3) * 0.55) * edge + Math.cos(a) * 0.28;
          var fz = 2.45 + Math.floor(i / 3) * 0.85 + Math.sin(a) * 0.35;
          this._makeFrameFlower(z, fx, baseY, fz, 0.88 + (i % 3) * 0.2,
            fl[(i + (side > 0 ? 2 : 0)) % fl.length], mats, 0.48 + i * 0.055);
        }
        this._makeFrameMushroom(z, side * 5.3 * edge, baseY, 1.25 + (side > 0 ? 0.7 : 0), 0.95, mats, 0.38);
        this._makeFrameMushroom(z, side * 3.9 * edge, baseY, 3.45, 0.72, mats, 0.55);
        for (var g = 0; g < 4; g++) {
          this._makeGrassTuft(z, side * (3.3 + g * 0.65) * edge, baseY, 3.9 - (g % 2) * 0.5,
            0.85 + (g % 2) * 0.2, mats, 0.02 + g * 0.03);
        }
      }
      // 小石子
      [[-5.6, 3.1, 0.42], [-4.2, 4.2, 0.32], [5.5, 3.2, 0.45], [4.1, 4.3, 0.3], [-2.4, 4.6, 0.3], [2.5, 4.6, 0.28]].forEach(function (p) {
        var o = this._add(z, this.G.ico0, mats.rock, p[0] * edge, baseY + 0.09, p[1], p[2], p[2] * 0.7, p[2] * 0.9);
        o.rotation.set(rand(0, 0.8), rand(0, 3), rand(0, 0.8));
      }, this);

      // 萤火与飘浮星尘（唤醒后成片点亮）
      var ff = cfg.fireflies === undefined ? 10 : cfg.fireflies;
      for (var k = 0; k < ff; k++) {
        var sideK = k % 2 ? 1 : -1;
        var x = sideK * rand(2.6, 6.4) * edge;
        var yy = baseY + rand(0.8, 3.0);
        var zz = rand(-4.5, 3.8);
        var orb = this._add(z, this.G.sphere, mats.firefly, x, yy, zz, rand(0.045, 0.085), rand(0.045, 0.085), rand(0.045, 0.085), false);
        this._awakePart(z, orb, 0.62 + (k % 5) * 0.065);
        (function (obj, by, ph) {
          this._anim(z, function (t) {
            obj.position.y = by + Math.sin(t * 1.7 + ph) * 0.22;
            obj.position.x = x + Math.cos(t * 0.9 + ph) * 0.18;
          });
        }).call(this, orb, yy, k * 1.3);
      }
      z.frameMats = mats;
      return mats;
    }

    /* ----------------------------------------------------------------------
     * 2.7 五大主题区域
     * -------------------------------------------------------------------- */
    _initZones() {
      this.zones = [];
      this._buildZone0(this._newZone(0));
      this._buildZone1(this._newZone(1));
      this._buildZone2(this._newZone(2));
      this._buildZone3(this._newZone(3));
      this._buildZone4(this._newZone(4));
      for (var i = 0; i < 5; i++) this._applyZoneAwakening(i);
    }

    /* --- t=0 云朵天空城 --- */
    _buildZone0(z) {
      var cream = this._zm(z, PAL.cream, { roughness: 0.9, flatShading: false });
      var lilac = this._zm(z, 0xd7c4ee, { roughness: 0.85 });
      var peach = this._zm(z, PAL.peach, { roughness: 0.85 });
      var mint = this._zm(z, PAL.mint, { roughness: 0.85 });

      var island = this._makeIsland(z, 0, 0.33, -0.8, 1.0, PAL.cream, 0xd7c4ee);
      island.scale.set(2.65, 1.0, 2.25);
      island.children[0].scale.set(2.6, 0.8, 2.2);
      for (var i = 0; i < 18; i++) {
        var a = i * Math.PI * 2 / 18;
        this._add(z, this.G.sphere, cream, Math.cos(a) * 6.1, 0.38, -0.8 + Math.sin(a) * 5.1, 0.85, 0.52, 0.85);
      }
      // 中心云纹地板
      this._add(z, this.G.disc, this._zm(z, 0xfff9ee, { roughness: 0.95 }), 0, 0.615, -0.4, 5.2, 4.4, 1, false).rotation.x = -Math.PI / 2;
      z.spots = [[-1.6, 0.6, -2.2], [1.8, 0.6, -2.4], [3.3, 0.6, -1.0], [-2.6, 0.6, -0.6], [2.7, 0.6, 1.2], [0.4, 0.6, -3.0]];

      // 立体浮云岛（含小树、风车与云团，构成天空城层次）
      var isl1 = this._makeIsland(z, -5.6, 2.6, -4.2, 0.46, PAL.cream, PAL.lavender);
      var isl2 = this._makeIsland(z, 5.5, 3.0, -4.6, 0.5, 0xfff0e0, PAL.peach);
      var isl3 = this._makeIsland(z, -2.6, 4.4, -7.2, 0.34, 0xfff8ee, PAL.aqua);
      var isl4 = this._makeIsland(z, 2.9, 4.7, -7.4, 0.32, 0xfff5e8, PAL.lavender);
      this._anim(z, function (t) {
        isl1.position.y = 2.6 + Math.sin(t * 0.8) * 0.18;
        isl2.position.y = 3.0 + Math.sin(t * 0.7 + 1.5) * 0.2;
        isl3.position.y = 4.4 + Math.sin(t * 0.65 + 2.4) * 0.22;
        isl4.position.y = 4.7 + Math.sin(t * 0.6 + 0.8) * 0.2;
      });
      this._add(z, this.G.cyl, this._zm(z, PAL.wood), -5.6, 3.0, -4.2, 0.07, 0.35, 0.07);
      this._add(z, this.G.icoCanopy, this._zm(z, PAL.mint, { vertexColors: true }), -5.6, 3.25, -4.2, 0.38, 0.42, 0.38);
      this._add(z, this.G.cyl, this._zm(z, PAL.wood), 5.5, 3.45, -4.6, 0.07, 0.35, 0.07);
      this._add(z, this.G.icoCanopy, this._zm(z, PAL.peach, { vertexColors: true }), 5.5, 3.72, -4.6, 0.42, 0.44, 0.42);
      this._cloudPuff(z, -2.6, 4.95, -7.2, 0.42, PAL.cloud, 0.15);
      this._cloudPuff(z, 2.9, 5.25, -7.4, 0.40, PAL.cloud, 0.18);

      // 棉花糖云朵（多层立体云团）
      this._cloudPuff(z, -4.6, 4.4, -6.2, 1.15, 0xfffaf2);
      this._cloudPuff(z, 0.2, 5.1, -7.0, 1.35, 0xfff2f0);
      this._cloudPuff(z, 4.6, 4.2, -6.0, 1.05, 0xf3ecff);
      this._cloudPuff(z, -2.4, 3.6, -5.4, 0.85, 0xffffff);
      this._cloudPuff(z, 2.8, 3.9, -5.6, 0.9, 0xffffff);
      this._cloudPuff(z, -6.4, 2.3, -1.4, 0.80, 0xfff6eb);
      this._cloudPuff(z, 6.4, 2.5, -1.0, 0.82, 0xfff6eb);
      this._cloudPuff(z, -7.3, 4.7, -4.6, 1.05, 0xfff4ea);
      this._cloudPuff(z, 7.4, 4.9, -4.4, 1.10, 0xf7eeff);
      this._cloudPuff(z, -1.2, 6.4, -8.2, 0.95, 0xfffbf4);
      this._cloudPuff(z, 3.2, 6.2, -8.4, 0.90, 0xfff3f6);
      this._cloudPuff(z, -5.5, 1.6, 2.8, 0.65, 0xfff8ee);
      this._cloudPuff(z, 5.8, 1.7, 2.6, 0.68, 0xfff8ee);

      // 太阳
      var sunG = new THREE.Group();
      sunG.position.set(-4.9, 5.6, -7.4);
      var sunMat = this._zm(z, 0xffe27a, { emissive: 0xffc24d, emissiveIntensity: 0.65, roughness: 0.5 });
      sunG.add(this._mesh(this.G.sphere, sunMat, 0, 0, 0, 0.85, 0.85, 0.85, false));
      var haloMat = this._zm(z, 0xfff0b0, { emissive: 0xffd76b, emissiveIntensity: 0.4, opacity: 0.3, depthWrite: false });
      var halo = this._mesh(this.G.sphere, haloMat, 0, 0, -0.1, 1.35, 1.35, 1.35, false);
      sunG.add(halo);
      for (var r = 0; r < 10; r++) {
        var ra = r * Math.PI * 2 / 10;
        var ray = this._mesh(this.G.cone, sunMat, Math.cos(ra) * 1.15, Math.sin(ra) * 1.15, 0, 0.14, 0.45, 0.14, false);
        ray.rotation.z = ra - Math.PI / 2;
        sunG.add(ray);
      }
      z.root.add(sunG);
      this.sunObj = sunG;
      this._anim(z, function (t) {
        sunG.rotation.z = t * 0.12;
        halo.scale.setScalar(1.3 + Math.sin(t * 2) * 0.08 + this.weather.sunBoost * 0.45);
      }.bind(this));

      // 弯月（无遮挡圆盘的干净月牙）
      var moonG = new THREE.Group();
      moonG.position.set(5.0, 5.5, -7.2);
      var moonMat = this._zm(z, 0xfff4cc, { emissive: 0xffe8a0, emissiveIntensity: 0.65, roughness: 0.5 });
      moonG.add(this._mesh(this.G.crescent, moonMat, 0, 0, 0, 0.82, 0.82, 0.82, false));
      z.root.add(moonG);
      this.moonObj = moonG;
      this._anim(z, function () {
        moonG.position.y = 5.5 + this.weather.night * 0.8 - (1 - clamp(this.weather.night + (z.awake > 0.5 ? 0.2 : 0), 0, 1)) * 0.65;
        moonG.rotation.z = Math.sin(this.time * 0.5) * 0.08;
      }.bind(this));

      // 彩虹拱
      this._makeRainbow(z, 0.2, 0.55, -7.8, 1.0);

      // 风车
      var wm = new THREE.Group();
      wm.position.set(3.5, 0.62, -2.6);
      wm.add(this._mesh(this.G.taper, this._zm(z, 0xfff1df), 0, 0.85, 0, 0.42, 1.7, 0.42));
      wm.add(this._mesh(this.G.cone, this._zm(z, PAL.coral), 0, 2.05, 0, 0.62, 0.75, 0.62));
      wm.add(this._mesh(this.G.cyl, this._zm(z, PAL.wood), 0, 1.72, 0.34, 0.07, 0.3, 0.07));
      var blades = new THREE.Group();
      blades.position.set(0, 1.72, 0.48);
      var bladeMat = this._zm(z, 0xffe9c4, { roughness: 0.7 });
      for (var b = 0; b < 4; b++) {
        var arm = new THREE.Group();
        arm.rotation.z = b * Math.PI / 2;
        arm.add(this._mesh(this.G.box, bladeMat, 0, 0.55, 0, 0.22, 1.0, 0.05));
        arm.add(this._mesh(this.G.sphere, this._zm(z, PAL.peach), 0, 1.0, 0, 0.14, 0.14, 0.06));
        blades.add(arm);
      }
      blades.add(this._mesh(this.G.sphere, this.M.glowGold, 0, 0, 0.06, 0.13, 0.13, 0.13, false));
      wm.add(blades);
      z.root.add(wm);
      z.windmills.push(blades);
      this._awakePart(z, wm, 0.05, true);

      // 悬挂小星星与彩旗
      var starMat = this._zm(z, PAL.gold, { emissive: PAL.gold, emissiveIntensity: 0.5 });
      for (var st = 0; st < 7; st++) {
        var sx = -4.5 + st * 1.5, sy = 3.2 + Math.sin(st * 1.7) * 0.55, sz = -5.2 - (st % 2) * 0.8;
        var sm = this._add(z, this.G.star, starMat, sx, sy, sz, 0.22, 0.22, 0.22, false);
        (function (obj, ph, baseY) {
          this._anim(z, function (t) {
            obj.position.y = baseY + Math.sin(t * 1.6 + ph) * 0.16;
            obj.rotation.y = t * 0.7 + ph;
          });
        }).call(this, sm, st, sy);
        this._awakePart(z, sm, 0.4 + st * 0.06);
      }
      // 岛上花朵
      for (var f = 0; f < 12; f++) {
        var fa = f * 0.52 + 0.3;
        this._makeFlower(z, Math.cos(fa) * (3.6 + (f % 3) * 0.8), 0.62, -0.8 + Math.sin(fa) * 3.2, 0.8, pick([PAL.rose, PAL.pink, PAL.yellow, PAL.lavender]));
      }
      // 绘本框景：云城花园（无近景大树，突出浮云岛、风车、太阳与彩虹）
      this._curZone = z;
      this._addStorybookFrame(z, {
        noTrees: true, edge: 0.92, baseY: 0.62, flowerCount: 9, fireflies: 14,
        leafA: 0xb7e6c8, leafB: 0xffe0c2, leafC: 0x8fdcb6,
        bushA: 0x9adbb4, bushB: 0xd7e9c4, blossom: 0xffd2e6,
        flowers: [PAL.rose, PAL.yellow, PAL.pink, PAL.lavender, PAL.peach]
      });
    }

    /* --- t=1 精灵树木林 --- */
    _buildZone1(z) {
      var grass = this._zm(z, PAL.mint, { roughness: 0.92, flatShading: false });
      var hill = this._zm(z, 0x8fdba8, { roughness: 0.9, flatShading: false });
      var soil = this._zm(z, 0xd9b48a, { roughness: 0.95 });

      this._add(z, this.G.cyl, soil, 0, 0.22, -0.4, 6.9, 0.76, 6.9);
      this._add(z, this.G.cyl, grass, 0, 0.61, -0.4, 6.7, 0.12, 6.7);
      // 草丘
      [[-3.3, -3.2, 2.0, 0.95], [3.0, -3.4, 2.2, 0.85], [0.0, -5.0, 2.6, 1.05], [-5.0, 0.4, 1.4, 0.65], [5.1, 0.2, 1.5, 0.7]].forEach(function (h) {
        this._add(z, this.G.sphere, hill, h[0], 0.58, h[1], h[2], h[3], h[2] * 0.85);
      }, this);
      z.spots = [[-2.2, 0.66, -2.0], [-0.6, 0.66, -3.4], [1.4, 0.66, -2.8], [3.0, 0.66, -1.4], [2.4, 0.66, 1.3], [-4.2, 0.66, 0.2], [0.4, 0.66, -0.8]];

      // 可生长大树（成片树林）
      var trees = [
        [-3.6, 0.66, -2.6, 1.15, PAL.leaf], [3.6, 0.66, -2.4, 1.05, PAL.deepLeaf],
        [-1.1, 0.66, -4.4, 1.25, PAL.mint], [1.6, 0.66, -4.7, 1.1, PAL.leaf],
        [4.8, 0.66, 0.6, 0.85, PAL.peach], [-4.8, 0.66, -0.8, 0.9, PAL.peach],
        [0.1, 0.66, -5.5, 1.0, PAL.deepLeaf], [2.5, 0.66, 2.0, 0.75, PAL.mint],
        [-2.6, 0.66, -5.6, 0.95, PAL.leaf], [3.8, 0.66, -4.0, 0.88, PAL.mint],
        [-5.2, 0.66, -3.6, 0.9, PAL.deepLeaf], [5.1, 0.66, -3.2, 0.96, PAL.leaf],
        [-1.9, 0.66, -3.4, 0.82, PAL.peach], [0.9, 0.66, -5.9, 0.9, PAL.peach]
      ];
      trees.forEach(function (t, i) { this._makeTree(z, t[0], t[1], t[2], t[3], t[4]); }, this);

      // 蘑菇与花海
      [[-2.9, 0.66, 0.2], [2.9, 0.66, 0.4], [-1.4, 0.66, -1.8], [4.0, 0.66, -0.2], [1.0, 0.66, 1.8],
       [-3.8, 0.66, 1.2], [3.2, 0.66, -1.6], [-0.3, 0.66, 2.8]].forEach(function (m, i) {
        this._makeMushroom(z, m[0], m[1], m[2], 0.85 + (i % 2) * 0.25, i % 2 ? PAL.coral : PAL.peach);
      }, this);
      for (var f = 0; f < 22; f++) {
        var fa = f * 0.52, fr = 1.9 + (f % 4) * 1.15;
        this._makeFlower(z, Math.cos(fa) * fr, 0.66, -0.4 + Math.sin(fa) * fr * 0.85, 0.75 + (f % 3) * 0.16,
          pick([PAL.rose, PAL.yellow, PAL.lavender, PAL.pink, PAL.peach]));
      }
      // 藤蔓拱门
      var archMat = this._zm(z, PAL.deepLeaf, { roughness: 0.85 });
      var vine = this._add(z, this.G.torus, archMat, 0.0, 0.66, -3.1, 1.25, 1.25, 1.25);
      vine.rotation.z = 0;
      vine.scale.set(1.25, 1.25, 0.25);
      for (var v = 0; v < 7; v++) {
        var va = Math.PI * (v + 0.5) / 7;
        this._add(z, this.G.ico, this._zm(z, PAL.leaf), Math.cos(va) * 1.25, 0.66 + Math.sin(va) * 1.25, -3.1, 0.18, 0.14, 0.18, false);
      }
      // 小灌木与石子
      for (var b = 0; b < 8; b++) {
        var ba = b * 0.78;
        this._add(z, this.G.ico, this._zm(z, b % 2 ? PAL.leaf : PAL.mint), Math.cos(ba) * 5.2, 0.8, -0.4 + Math.sin(ba) * 4.8, 0.38, 0.3, 0.38);
      }
      this._makeRock(z, -2.0, 0.66, 1.6, 0.7);
      this._makeRock(z, 3.4, 0.66, 1.8, 0.55);
      // 奶油色弯曲小径（宽 1.5，#f6dfb8）
      var pathCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.2, 0, 4.6), new THREE.Vector3(0.45, 0, 2.8),
        new THREE.Vector3(-0.55, 0, 0.8), new THREE.Vector3(0.25, 0, -1.6),
        new THREE.Vector3(-0.1, 0, -4.2)
      ]);
      var pathGeo = new THREE.TubeGeometry(pathCurve, 44, 0.75, 10, false);
      var pathMat = this._zm(z, 0xf6dfb8, { roughness: 0.9 });
      var path = this._mesh(pathGeo, pathMat, 0, 0.675, 0, 1, 0.06, 1, false);
      z.root.add(path);
      // 小径卵石边
      for (var ps = 0; ps < 10; ps++) {
        var pp = pathCurve.getPoint(ps / 9);
        this._makeRock(z, pp.x + (ps % 2 ? 0.98 : -0.98), 0.66, pp.z, 0.22 + (ps % 3) * 0.06, 0xd7c8b4);
      }

      // 绘本框景：成片圆润树冠与前景花海
      this._curZone = z;
      this._addStorybookFrame(z, {
        leafA: 0x7fd49b, leafB: 0xa8e6b8, leafC: 0x59b987,
        bushA: 0x59b987, bushB: 0x9be0a8, blossom: 0xffd0e2,
        flowers: [PAL.rose, PAL.yellow, PAL.lavender, PAL.pink, PAL.peach],
        flowerCount: 8, fireflies: 12
      });
    }

    /* --- t=2 清泉山水谷 --- */
    _buildZone2(z) {
      var floor = this._zm(z, 0xc4e5cf, { roughness: 0.9, flatShading: false });
      var hillA = this._zm(z, 0x9fd6c4, { roughness: 0.9 });
      var hillB = this._zm(z, 0xa9c7e0, { roughness: 0.9 });
      var hillC = this._zm(z, 0xc6b8e4, { roughness: 0.9 });
      var snow = this._zm(z, 0xf7fbff, { roughness: 0.85 });

      this._add(z, this.G.cyl, this._zm(z, 0xb0c8c2), 0, 0.2, -0.4, 7.0, 0.8, 7.0);
      this._add(z, this.G.cyl, floor, 0, 0.6, -0.4, 6.8, 0.12, 6.8);
      // 分层圆润山峦（远景淡紫蓝 → 中景青绿 → 雪顶）
      var farHill = this._zm(z, 0xc7c4e8, { roughness: 0.92 });
      var farMts = [[-5.8, -7.2, 3.0, 4.6], [-1.9, -7.8, 3.4, 5.4], [2.2, -7.6, 3.2, 5.0], [5.9, -7.1, 2.9, 4.4]];
      farMts.forEach(function (m) {
        this._add(z, this.G.cone, farHill, m[0], 0.6 + m[3] / 2, m[1], m[2], m[3], m[2], false);
      }, this);
      var mts = [
        [-3.2, -5.2, 2.3, 3.0, hillA], [-0.4, -5.8, 2.8, 3.9, hillB],
        [2.8, -5.4, 2.4, 3.2, hillC], [-5.0, -3.5, 1.6, 2.0, hillB], [5.0, -3.8, 1.7, 2.2, hillA],
        [-1.8, -4.8, 1.7, 2.4, hillC], [1.5, -4.6, 1.6, 2.3, hillA]
      ];
      mts.forEach(function (m) {
        this._add(z, this.G.cone, m[4], m[0], 0.6 + m[3] / 2, m[1], m[2], m[3], m[2]);
        this._add(z, this.G.cone, snow, m[0], 0.6 + m[3] * 0.82, m[1], m[2] * 0.38, m[3] * 0.22, m[2] * 0.38, false);
      }, this);
      z.spots = [[-3.0, 0.66, -1.0], [-1.5, 0.66, -3.2], [2.8, 0.66, -2.2], [3.6, 0.66, 1.2], [-3.6, 0.66, 1.4], [0.6, 0.66, -4.0]];

      // 中央放大镜面水池（r≈2.6, z≈-1.0）
      var lakeMat = this._zm(z, 0x8fdcf0, { roughness: 0.10, metalness: 0.16, opacity: 0.84, flatShading: false, side: THREE.DoubleSide });
      var lake = this._add(z, this.G.disc, lakeMat, 0, 0.688, -1.0, 2.6, 2.35, 1, false);
      lake.rotation.x = -Math.PI / 2;
      this.zone2Lake = lake;
      var shore = this._add(z, this.G.floorRing, this._zm(z, 0xdfd4c2, { roughness: 0.92 }), 0, 0.678, -1.0, 2.66, 2.40, 1, false);
      shore.rotation.x = -Math.PI / 2;
      // 湖岸石
      for (var i = 0; i < 14; i++) {
        var a = i * Math.PI * 2 / 14;
        this._makeRock(z, Math.cos(a) * 2.68, 0.64, -1.0 + Math.sin(a) * 2.42, 0.42 + (i % 2) * 0.16, 0xbacdd6);
      }
      // 蜿蜒小溪
      var curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.1, 0.685, -4.6), new THREE.Vector3(-3.0, 0.685, -2.6),
        new THREE.Vector3(-2.4, 0.685, -0.4), new THREE.Vector3(-2.0, 0.685, 1.4),
        new THREE.Vector3(-1.6, 0.685, 3.4), new THREE.Vector3(-1.1, 0.685, 4.5)
      ]);
      var riverGeo = new THREE.TubeGeometry(curve, 36, 0.55, 8, false);
      var riverMat = this._zm(z, 0x8adcf3, { roughness: 0.14, opacity: 0.78, flatShading: false });
      var river = this._mesh(riverGeo, riverMat, 0, 0, 0, 1, 0.2, 1, false);
      z.root.add(river);
      this.zone2River = river;

      // 小石桥（跨过镜面水池与溪流，清晰可见）
      var bridge = new THREE.Group();
      bridge.position.set(-0.1, 0.70, -1.0);
      bridge.rotation.y = 0.24;
      var stone = this._zm(z, 0xd9c9b8, { roughness: 0.9 });
      var deck = this._mesh(this.G.box, stone, 0, 0.24, 0, 1.9, 0.14, 0.85);
      bridge.add(deck);
      for (var s = -1; s <= 1; s += 2) {
        bridge.add(this._mesh(this.G.box, stone, 0, 0.42, s * 0.38, 1.9, 0.12, 0.08));
        for (var p = -1; p <= 1; p++) {
          bridge.add(this._mesh(this.G.cyl, stone, p * 0.7, 0.4, s * 0.38, 0.05, 0.36, 0.05));
        }
      }
      z.root.add(bridge);
      this._awakePart(z, bridge, 0.2, true);

      // 荷叶与莲花
      var pad = this._zm(z, PAL.leaf, { roughness: 0.8 });
      var lotus = this._zm(z, PAL.pink, { roughness: 0.7 });
      [[1.3, -0.2], [1.8, -1.8], [0.9, -2.2], [1.9, 0.7]].forEach(function (lp, idx) {
        var g = new THREE.Group();
        g.position.set(lp[0], 0.71, lp[1]);
        g.add(this._mesh(this.G.cyl, pad, 0, 0, 0, 0.42, 0.04, 0.42, false));
        if (idx % 2 === 0) {
          g.add(this._mesh(this.G.cone, lotus, 0, 0.12, 0, 0.16, 0.24, 0.16, false));
          g.add(this._mesh(this.G.sphere, this.M.glowGold, 0, 0.07, 0, 0.06, 0.05, 0.06, false));
        }
        z.root.add(g);
        this._awakePart(z, g, 0.3 + idx * 0.1);
        this._anim(z, function (t) { g.position.y = 0.71 + Math.sin(t * 1.8 + idx) * 0.025; });
      }, this);

      // 瀑布
      var fallMat = this._zm(z, 0xdff7ff, { opacity: 0.58, roughness: 0.2, emissive: 0x9ce4ff, emissiveIntensity: 0.2 });
      var fall = this._add(z, this.G.box, fallMat, -4.2, 1.9, -2.9, 0.65, 2.5, 0.08, false);
      this._anim(z, function (t) {
        fall.material.opacity = (0.45 + Math.sin(t * 7) * 0.1) * z.fade;
      });

      // 芦苇
      var reed = this._zm(z, PAL.deepLeaf);
      for (var r = 0; r < 10; r++) {
        var rx = -2.9 + r * 0.32, rz = 1.8 + Math.sin(r) * 0.4;
        this._add(z, this.G.cyl, reed, rx, 0.94, rz, 0.03, 0.6, 0.03, false);
      }

      // 水面反光波纹（明亮闪片，随唤醒更亮）
      var glintMat = this._zm(z, 0xf2fdff, { roughness: 0.1, emissive: 0xb8f0ff, emissiveIntensity: 0.55, opacity: 0.72 });
      z.waterGlints = [];
      for (var g = 0; g < 9; g++) {
        var gx = -0.9 + (g % 3) * 0.95 + rand(-0.2, 0.2);
        var gz = -1.9 + Math.floor(g / 3) * 0.85 + rand(-0.1, 0.1);
        var gl = this._add(z, this.G.disc, glintMat, gx, 0.695, gz, 0.22, 0.055, 1, false);
        gl.rotation.x = -Math.PI / 2;
        z.waterGlints.push(gl);
        (function (obj, ph) {
          this._anim(z, function (t) {
            obj.scale.set(0.22 + Math.sin(t * 2.4 + ph) * 0.07, 0.055 + Math.sin(t * 2.4 + ph) * 0.02, 1);
            obj.material.opacity = 0.72 * z.fade;
          });
        }).call(this, gl, g * 1.1);
      }
      // 河面光带
      var riverGlow = this._zm(z, 0xdff8ff, { emissive: 0x9be4ff, emissiveIntensity: 0.35, opacity: 0.62 });
      for (var rg = 0; rg < 5; rg++) {
        var rl = this._add(z, this.G.disc, riverGlow, -3.0 + rg * 0.35, 0.695, -3.8 + rg * 1.6, 0.14, 0.32, 1, false);
        rl.rotation.x = -Math.PI / 2;
      }
      // 绘本框景：去近树，突出山峦与镜面水池
      this._curZone = z;
      this._addStorybookFrame(z, {
        noTrees: true, flowerCount: 8, fireflies: 11,
        leafA: 0x8fd3b0, leafB: 0xb6e2cc, leafC: 0x6cbfa2,
        bushA: 0x6cbfa2, bushB: 0xa8ddc2, blossom: 0xffd9e4,
        flowers: [PAL.rose, PAL.yellow, PAL.lavender, PAL.pink, PAL.peach],
        flowerCount: 6, fireflies: 9
      });
    }

    /* --- t=3 奇趣动物村 --- */
    _buildZone3(z) {
      var meadow = this._zm(z, 0xc9e9a8, { roughness: 0.92, flatShading: false });
      var warm = this._zm(z, 0xe7d7a8, { roughness: 0.92 });

      this._add(z, this.G.cyl, this._zm(z, 0xd4b78b), 0, 0.22, -0.4, 7.0, 0.78, 7.0);
      this._add(z, this.G.cyl, meadow, 0, 0.61, -0.4, 6.8, 0.12, 6.8);
      this._add(z, this.G.cyl, warm, 0, 0.665, -0.4, 3.6, 0.03, 2.8, false);
      z.spots = [[-1.8, 0.67, -1.4], [0.2, 0.67, -2.6], [2.6, 0.67, -1.8], [3.6, 0.67, 1.0], [-4.0, 0.67, 0.6], [0.6, 0.67, 1.6]];

      // 小屋
      var house = new THREE.Group();
      house.position.set(-3.4, 0.66, -3.2);
      var wall = this._zm(z, 0xfff3df, { roughness: 0.85 });
      var roof = this._zm(z, PAL.coral, { roughness: 0.8 });
      house.add(this._mesh(this.G.box, wall, 0, 0.72, 0, 1.5, 1.44, 1.35));
      house.add(this._mesh(this.G.cone, roof, 0, 1.92, 0, 1.35, 1.05, 1.35));
      house.add(this._mesh(this.G.box, this._zm(z, PAL.wood), 0, 0.42, 0.69, 0.42, 0.84, 0.06));
      house.add(this._mesh(this.G.sphere, this._zm(z, 0xffe999, { emissive: 0xffd76b, emissiveIntensity: 0.4 }), -0.42, 0.95, 0.69, 0.19, 0.19, 0.05, false));
      house.add(this._mesh(this.G.box, this._zm(z, 0xe6b29a), 0.42, 2.18, -0.2, 0.22, 0.5, 0.22));
      z.root.add(house);
      this._awakePart(z, house, 0.0, true);

      // 栅栏
      var fence = this._zm(z, 0xf2dec0);
      for (var i = 0; i < 6; i++) {
        this._add(z, this.G.cyl, fence, -0.8 + i * 0.62, 0.92, -4.8, 0.055, 0.52, 0.055);
      }
      this._add(z, this.G.box, fence, 0.75, 1.02, -4.8, 3.2, 0.07, 0.06);

      // 花田（铺满前景与两侧，避开符文石遮挡）
      var flowerCols = [PAL.rose, PAL.yellow, PAL.pink, PAL.lavender, PAL.peach];
      for (var fx = -2; fx <= 5; fx++) {
        for (var fz = 0; fz <= 3; fz++) {
          this._makeFlower(z, -1.3 + fx * 0.78, 0.67, 2.05 + fz * 0.58, 0.66, flowerCols[(fx + fz + 8) % flowerCols.length]);
        }
      }
      // 后景花带与果树
      for (var bf2 = 0; bf2 < 12; bf2++) {
        this._makeFlower(z, -5.0 + bf2 * 0.95, 0.67, -4.2 + (bf2 % 2) * 0.5, 0.72, flowerCols[bf2 % flowerCols.length]);
      }

      // 鱼池（前景右侧）
      var pondMat = this._zm(z, 0x82d9f0, { opacity: 0.82, roughness: 0.16, flatShading: false });
      var pond = this._add(z, this.G.disc, pondMat, 3.6, 0.695, 2.2, 1.4, 1.1, 1, false);
      pond.rotation.x = -Math.PI / 2;
      this.zone3Pond = pond;
      for (var pr = 0; pr < 8; pr++) {
        var pa = pr * Math.PI * 2 / 8;
        this._makeRock(z, 3.6 + Math.cos(pa) * 1.4, 0.66, 2.2 + Math.sin(pa) * 1.1, 0.4);
      }

      // 干草堆与气球
      var hay = this._zm(z, 0xf1d182);
      this._add(z, this.G.cyl, hay, 4.5, 0.92, -2.2, 0.45, 0.5, 0.45);
      this._add(z, this.G.sphere, this._zm(z, PAL.pink, { opacity: 0.95 }), 5.0, 2.4, -3.0, 0.34, 0.42, 0.34);
      this._add(z, this.G.cyl, this.M.brown, 5.0, 1.5, -3.0, 0.012, 1.2, 0.012, false);
      this._add(z, this.G.sphere, this._zm(z, PAL.sky, { opacity: 0.95 }), 4.4, 2.1, -2.6, 0.28, 0.35, 0.28);
      this._add(z, this.G.cyl, this.M.brown, 4.4, 1.35, -2.6, 0.01, 1.0, 0.01, false);

      // 沉睡→唤醒出现的动物：放大 1.6×，置于 z≈2.5 两侧显眼位置
      var animals = [
        ['rabbit', -3.9, 0.67, 2.5, 1.02, 0.14],
        ['fox', 3.9, 0.67, 2.5, 1.08, 0.20],
        ['cat', -5.0, 0.67, 2.6, 0.96, 0.26],
        ['dog', 5.1, 0.67, 2.4, 0.98, 0.30],
        ['frog', 2.2, 0.67, 3.4, 0.92, 0.36],
        ['rabbit', -2.5, 0.67, 3.6, 0.88, 0.40],
        ['bird', -3.2, 2.9, -3.0, 0.85, 0.18],
        ['bird', 3.6, 3.2, -2.6, 0.82, 0.24],
        ['horse', 2.6, 0.67, -4.1, 0.92, 0.50],
        ['butterfly', 4.6, 1.9, 1.9, 1.05, 0.26],
        ['butterfly', -2.0, 2.1, 2.2, 0.95, 0.42]
      ];
      animals.forEach(function (a, idx) {
        var an = this._buildAnimal(a[0], 3, { scale: a[4] * 1.6 });
        an.position.set(a[1], a[2], a[3]);
        an.rotation.y = idx % 2 ? -0.45 : 0.45;
        z.root.add(an);
        this._awakePart(z, an, a[5]);
        if (a[0] === 'bird' || a[0] === 'butterfly') {
          (function (obj, ox, oy, oz, ph) {
            this._anim(z, function (t) {
              obj.position.set(ox + Math.cos(t * 1.1 + ph) * 0.85, oy + Math.sin(t * 2.6 + ph) * 0.24, oz + Math.sin(t * 1.1 + ph) * 0.55);
              obj.rotation.y = -t * 1.1 + ph;
              if (obj.userData.wings) {
                obj.userData.wings[0].rotation.y = Math.sin(t * 14 + ph) * 0.65;
                obj.userData.wings[1].rotation.y = -Math.sin(t * 14 + ph) * 0.65;
              }
            });
          }).call(this, an, a[1], a[2], a[3], idx * 1.7);
        }
      }, this);

      var fish = this._buildAnimal('fish', 3, { scale: 1.05 });
      fish.position.set(3.6, 0.85, 2.4);
      z.root.add(fish); this._awakePart(z, fish, 0.48);
      this._anim(z, function (t) {
        fish.position.x = 3.6 + Math.cos(t * 0.9) * 0.5;
        fish.position.z = 2.4 + Math.sin(t * 0.9) * 0.4;
        fish.rotation.y = -t * 0.9;
      });

      // 绘本框景：温暖果树与花丛
      this._curZone = z;
      this._addStorybookFrame(z, {
        leafA: 0x8fd69a, leafB: 0xc3e8a2, leafC: 0x69bd88,
        bushA: 0x69bd88, bushB: 0x9edb9a, blossom: 0xffb8cf,
        mushroom: 0xff8f80,
        flowers: [PAL.rose, PAL.yellow, PAL.pink, PAL.lavender, PAL.peach],
        flowerCount: 7, fireflies: 12
      });
    }

    /* --- t=4 星月魔法殿 --- */
    _buildZone4(z) {
      var floor = this._zm(z, 0x5b4f96, { roughness: 0.82 });
      var trim = this._zm(z, 0x8f7bd1, { roughness: 0.7 });
      var glow = this._zm(z, 0xffe29a, { emissive: 0xffc76b, emissiveIntensity: 0.5, roughness: 0.6 });

      this._add(z, this.G.cyl, this._zm(z, 0x3c356e), 0, 0.2, -0.4, 7.0, 0.8, 7.0);
      this._add(z, this.G.cyl, floor, 0, 0.61, -0.4, 6.7, 0.12, 6.7);
      [6.4, 5.1, 3.3].forEach(function (r) {
        var o = this._add(z, this.G.floorRing, glow, 0, 0.685, -0.4, r, r, 1, false);
        o.rotation.x = -Math.PI / 2;
      }, this);
      var runeTex = makeRuneCircleTexture();
      var runeMat = new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
      var rune = this._add(z, this.G.plane, runeMat, 0, 0.69, -0.4, 9.5, 9.5, 1, false);
      rune.rotation.x = -Math.PI / 2;
      z.runeMat = runeMat;
      this._anim(z, function (t) { rune.rotation.z = t * 0.08; runeMat.opacity = (0.45 + Math.sin(t * 2) * 0.15) * z.fade; });

      // 中央合字祭坛
      var altar = new THREE.Group();
      altar.position.set(0, 0.66, -0.8);
      altar.add(this._mesh(this.G.cyl, trim, 0, 0.16, 0, 1.0, 0.32, 1.0));
      altar.add(this._mesh(this.G.cyl, this._zm(z, 0x7563b8), 0, 0.44, 0, 0.78, 0.28, 0.78));
      altar.add(this._mesh(this.G.octa, this.M.glowCyan, 0, 1.15, 0, 0.35, 0.52, 0.35, false));
      z.root.add(altar);
      this.zone4Crystal = altar.children[2];
      this._anim(z, function (t) {
        altar.children[2].position.y = 1.15 + Math.sin(t * 2) * 0.1;
        altar.children[2].rotation.y = t * 0.8;
      });

      // 悬浮水晶
      var crystalCols = [0x8af0ec, 0xc9b3f2, 0xffb7d5, 0xa8d8ff, 0xffe29a];
      for (var c = 0; c < 8; c++) {
        var ca = c * Math.PI * 2 / 8 + 0.2, cr = 3.6 + (c % 2) * 1.2;
        var cm = this._zm(z, crystalCols[c % crystalCols.length], {
          emissive: crystalCols[c % crystalCols.length], emissiveIntensity: 0.55, roughness: 0.22
        });
        var co = this._add(z, this.G.octa, cm, Math.cos(ca) * cr, 1.5 + (c % 3) * 0.55, -0.4 + Math.sin(ca) * cr * 0.8, 0.28, 0.52, 0.28, false);
        (function (obj, ph, by) {
          this._anim(z, function (t) {
            obj.position.y = by + Math.sin(t * 1.5 + ph) * 0.18;
            obj.rotation.y = t * 0.6 + ph;
          });
        }).call(this, co, c, co.position.y);
        this._awakePart(z, co, 0.1 + c * 0.05, true);
      }

      // 灯笼柱
      for (var l = 0; l < 4; l++) {
        var la = Math.PI / 4 + l * Math.PI / 2;
        var lx = Math.cos(la) * 5.3, lz = -0.4 + Math.sin(la) * 4.6;
        var lg = new THREE.Group();
        lg.position.set(lx, 0.66, lz);
        lg.add(this._mesh(this.G.cyl, trim, 0, 0.9, 0, 0.09, 1.8, 0.09));
        lg.add(this._mesh(this.G.box, trim, 0, 1.8, 0, 0.85, 0.09, 0.09));
        lg.add(this._mesh(this.G.sphere, glow, 0.36, 1.45, 0, 0.24, 0.3, 0.24, false));
        lg.add(this._mesh(this.G.cone, this._zm(z, PAL.violet), 0.36, 1.8, 0, 0.28, 0.18, 0.28, false));
        z.root.add(lg);
        this._awakePart(z, lg, 0.2 + l * 0.1, true);
      }

      // 紫水晶柱（两侧高耸，区分星月魔法殿）
      var pillarMat = this._zm(z, 0x9c85df, { roughness: 0.82, flatShading: false });
      for (var cp = 0; cp < 4; cp++) {
        var sideP = cp % 2 ? 1 : -1;
        var px = sideP * (4.6 + Math.floor(cp / 2) * 1.5), pz = -2.6 - Math.floor(cp / 2) * 1.8;
        var pg = new THREE.Group();
        pg.position.set(px, 0.66, pz);
        pg.add(this._mesh(this.G.cyl, pillarMat, 0, 1.25, 0, 0.30, 2.5, 0.30));
        pg.add(this._mesh(this.G.octa, this.M.glowCyan, 0, 2.75, 0, 0.22, 0.46, 0.22, false));
        pg.add(this._mesh(this.G.torus, glow, 0, 0.18, 0, 0.42, 0.42, 0.42, false));
        z.root.add(pg);
        this._awakePart(z, pg, 0.10 + cp * 0.08, true);
      }

      // 星轨拱门（倾斜光环 + 沿轨星辰）
      var orbit = new THREE.Group();
      orbit.position.set(0, 2.6, -5.8);
      orbit.rotation.z = -0.22;
      var orbitMat = this._zm(z, 0xc9b3f2, { roughness: 0.55, emissive: 0x9b7cf0, emissiveIntensity: 0.42, opacity: 0.72 });
      orbit.add(this._mesh(this.G.torus, orbitMat, 0, 0, 0, 3.9, 3.9, 0.65, false));
      for (var os = 0; os < 10; os++) {
        var oa = os * Math.PI * 2 / 10;
        orbit.add(this._mesh(this.G.star, glow, Math.cos(oa) * 3.9, Math.sin(oa) * 3.9, 0.08, 0.18, 0.18, 0.18, false));
      }
      z.root.add(orbit);
      this._anim(z, function (t) { orbit.rotation.z = -0.22 + Math.sin(t * 0.4) * 0.05; });

      // 弯月与星辰
      var moon = new THREE.Group();
      moon.position.set(4.4, 5.8, -7.4);
      var mm = this._zm(z, 0xfff2c6, { emissive: 0xffe099, emissiveIntensity: 0.9 });
      moon.add(this._mesh(this.G.crescent, mm, 0, 0, 0, 1.05, 1.05, 1.05, false));
      z.root.add(moon);
      this.zone4Moon = moon;
      this._anim(z, function (t) {
        moon.position.y = 5.8 + Math.sin(t * 0.8) * 0.12;
        moon.rotation.z = -0.18 + Math.sin(t * 0.45) * 0.06;
      });

      var sm = this._zm(z, 0xfff4c4, { emissive: 0xffe499, emissiveIntensity: 0.9 });
      for (var s = 0; s < 22; s++) {
        var sx = rand(-7, 7), sy = rand(3.2, 7.4), sz = rand(-8.5, -5.5);
        var so = this._add(z, this.G.star, sm, sx, sy, sz, rand(0.08, 0.2), rand(0.08, 0.2), rand(0.08, 0.2), false);
        (function (obj, ph, baseS) {
          this._anim(z, function (t) {
            obj.scale.setScalar(baseS * (0.7 + 0.3 * Math.sin(t * 3 + ph)));
          });
        }).call(this, so, s, so.scale.x);
      }
      // 星夜框景：蓝紫树冠、发光花朵与星尘
      this._curZone = z;
      this._addStorybookFrame(z, {
        leafA: 0x8879cf, leafB: 0xb29ce8, leafC: 0x6257ad,
        bushA: 0x6257ad, bushB: 0x9986d8, blossom: 0xffe4a8,
        mushroom: 0xd79be8, rock: 0x8c83bd,
        flowers: [0xffb7d5, 0xffe29a, 0xb9e8ff, 0xd5b6ff, 0xffc6a5],
        flowerCount: 6, fireflies: 14
      });
      z.spots = [[-2.4, 0.66, -1.8], [2.4, 0.66, -1.8], [3.4, 0.66, 0.8], [-3.6, 0.66, 0.6], [0.0, 0.66, -3.4], [1.6, 0.66, 1.8]];
    }

    /* ----------------------------------------------------------------------
     * 2.8 符文石
     * -------------------------------------------------------------------- */
    _makeTile(item, options) {
      options = options || {};
      var g = new THREE.Group();
      var pal = TILE_PALETTES[Math.abs(options.paletteIndex || 0) % TILE_PALETTES.length];
      var bodyMat = new THREE.MeshStandardMaterial({ color: pal.body, roughness: 0.65, metalness: 0.02, flatShading: false });
      var recessMat = new THREE.MeshStandardMaterial({ color: pal.recess, roughness: 0.82, metalness: 0.01, flatShading: false });
      var grooveMat = new THREE.LineBasicMaterial({ color: pal.groove, transparent: true, opacity: 0.55 });
      var aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      var faceTex = makeGlyphTexture(item.c, { anisotropy: aniso, big: !!options.big });
      // 内嵌发光雕字：奶油 #fff4d2 + 金色 emissive #ffd06a 强度 1.2–1.8
      var faceMat = new THREE.MeshStandardMaterial({
        map: faceTex, emissiveMap: faceTex, emissive: 0xffd06a,
        emissiveIntensity: options.highlight ? 1.8 : 1.35,
        roughness: 0.65, transparent: true, alphaTest: 0.02, depthWrite: false
      });

      var body = new THREE.Mesh(this.G.tileBody, bodyMat);
      body.castShadow = true; body.receiveShadow = true;
      var recess = new THREE.Mesh(this.G.tileRecess, recessMat);
      recess.position.z = 0.258;
      var groove = new THREE.LineLoop(this.G.tileGroove, grooveMat);
      groove.position.z = 0.262;
      var face = new THREE.Mesh(this.G.plane, faceMat);
      face.scale.set(1.04, 1.14, 1);
      face.position.z = 0.268;
      // 命中区 ≤ 1.45 × 1.55
      var hit = new THREE.Mesh(this.G.plane, this.M.ghost);
      hit.scale.set(1.42, 1.52, 1);
      hit.position.z = 0.30;

      g.add(body, recess, groove, face, hit);

      // 拼音仅在 options.showPinyin === true 时放石板下缘独立小胶囊
      var pyTex = null, pyMesh = null;
      if (options.showPinyin === true && item.p) {
        pyTex = makePinyinTexture(item.p);
        pyMesh = new THREE.Mesh(this.G.plane, new THREE.MeshBasicMaterial({
          map: pyTex, transparent: true, depthWrite: false
        }));
        pyMesh.scale.set(0.74, 0.215, 1);
        pyMesh.position.set(0, -0.86, 0.27);
        g.add(pyMesh);
      }

      // 柔和微光晕（非粗金框）
      var halo = new THREE.Mesh(this.G.plane, new THREE.MeshBasicMaterial({
        map: this.glowTex, color: 0xffd06a, transparent: true, opacity: 0.10,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      halo.scale.set(2.15, 2.35, 1);
      halo.position.z = -0.18;
      g.add(halo);

      // 符文石脚下径向接触阴影
      var shadow = new THREE.Mesh(this.G.plane, new THREE.MeshBasicMaterial({
        map: this.contactShadowTex, transparent: true, opacity: 0.18, depthWrite: false
      }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.35, 1.05, 1);
      shadow.position.y = 0.70;
      this.scene.add(shadow);

      var tile = {
        char: item.c, item: item, group: g, body: body, recess: recess, groove: groove, face: face,
        hit: hit, halo: halo, shadow: shadow, faceTex: faceTex, pyTex: pyTex, pyMesh: pyMesh,
        bodyMat: bodyMat, recessMat: recessMat, grooveMat: grooveMat,
        faceMat: faceMat, haloMat: halo.material, shadowMat: shadow.material,
        basePos: new THREE.Vector3(), baseScale: 1, baseYaw: 0,
        hover: false, highlight: !!options.highlight, revealing: !!options.reveal,
        pulse: 0, phase: Math.random() * 6.283, alive: true
      };
      hit.userData.tile = tile;
      return tile;
    }

    _layoutTiles() {
      var n = this.choices.length;
      if (!n) return;
      var s = this.tileScale;
      var spacing = 1.60 * s;
      var centerX = 1.45 * s;
      var half = (n - 1) / 2 || 1;
      for (var i = 0; i < n; i++) {
        var t = this.choices[i];
        var off = i - half;
        var norm = off / half;
        // 弧形排布：中间略高略后，两侧略低略前，yaw 收至 ±0.04 rad
        var x = centerX + off * spacing;
        var z = 2.80 + Math.abs(off) * 0.18;
        var y = 2.18 - Math.abs(off) * 0.11;
        t.basePos.set(x, y, z);
        t.baseYaw = clamp(-norm * 0.025, -0.025, 0.025);
        t.baseScale = s;
        t.group.position.copy(t.basePos);
        t.group.rotation.y = t.baseYaw;
        t.group.scale.setScalar(t.revealing ? 0.001 : s);
        if (t.shadow) t.shadow.position.set(x, 0.70, z);
      }
    }

    presentChoices(items, options) {
      this.clearChoices();
      items = items || [];
      options = options || {};
      this.choiceOpts = options;
      var self = this;
      var aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var tile = this._makeTile(it, {
          showPinyin: options.showPinyin === true,
          highlight: options.highlightChar === it.c,
          reveal: options.revealChar === it.c,
          anisotropy: aniso,
          paletteIndex: i
        });
        it.tile = tile;
        it.char = it.c;
        it.group = tile.group;
        this.choices.push(tile);
        this.scene.add(tile.group);
        if (tile.revealing) {
          tile.revealT = 0;
          this._burst(18, {
            x: tile.basePos.x, y: tile.basePos.y, z: tile.basePos.z,
            colors: [PAL.gold, PAL.cream, PAL.peach], speed: 1.8, life: 0.9
          });
        }
      }
      this._layoutTiles();
      return this.choices.map(function (t) { return t.item; });
    }

    clearChoices() {
      for (var i = 0; i < this.choices.length; i++) {
        this._disposeTile(this.choices[i]);
      }
      this.choices = [];
    }

    _disposeTile(t) {
      if (!t || !t.alive) return;
      t.alive = false;
      if (t.group.parent) t.group.parent.remove(t.group);
      if (t.shadow && t.shadow.parent) t.shadow.parent.remove(t.shadow);
      if (t.faceTex) t.faceTex.dispose();
      if (t.pyTex) t.pyTex.dispose();
      if (t.faceMat) t.faceMat.dispose();
      if (t.bodyMat) t.bodyMat.dispose();
      if (t.recessMat) t.recessMat.dispose();
      if (t.grooveMat) t.grooveMat.dispose();
      if (t.haloMat) t.haloMat.dispose();
      if (t.shadowMat) t.shadowMat.dispose();
      if (t.pyMesh && t.pyMesh.material) t.pyMesh.material.dispose();
    }

    _findTile(c) {
      for (var i = 0; i < this.choices.length; i++) {
        if (this.choices[i].char === c) return this.choices[i];
      }
      return null;
    }

    pulseTile(char) {
      var t = this._findTile(char);
      if (!t) return false;
      t.pulse = 0.85;
      this._burst(14, {
        x: t.group.position.x, y: t.group.position.y, z: t.group.position.z + 0.25,
        colors: [PAL.gold, PAL.white, PAL.peach], speed: 1.6, life: 0.75, glow: true
      });
      this._pulseRing(t.group.position.x, t.group.position.y, t.group.position.z + 0.2, PAL.gold, { dur: 0.6, from: 0.5, to: 1.5 });
      return true;
    }

    getTilePosition(char) {
      var t = this._findTile(char);
      if (!t) return null;
      var p = t.group.position.clone();
      p.y += 0.15 * t.baseScale;
      p.project(this.camera);
      return {
        x: (p.x * 0.5 + 0.5) * this.width,
        y: (-p.y * 0.5 + 0.5) * this.height,
        world: t.group.position.clone()
      };
    }

    _updateTiles(dt) {
      var t = this.time;
      for (var i = 0; i < this.choices.length; i++) {
        var tile = this.choices[i];
        if (this.combo && (this.combo.t1 === tile || this.combo.t2 === tile)) continue;
        var sc = tile.baseScale;
        var targetY = tile.basePos.y + Math.sin(t * 1.6 + tile.phase) * 0.09;
        tile.group.position.x = lerp(tile.group.position.x, tile.basePos.x, Math.min(1, dt * 8));
        tile.group.position.y = lerp(tile.group.position.y, targetY, Math.min(1, dt * 8));
        tile.group.position.z = lerp(tile.group.position.z, tile.basePos.z, Math.min(1, dt * 8));
        // yaw 总幅度收至 ±0.04 rad，杜绝相邻命中区交叠
        tile.group.rotation.y = tile.baseYaw + Math.sin(t * 0.9 + tile.phase) * 0.012;
        tile.group.rotation.z = Math.sin(t * 1.2 + tile.phase) * 0.018;
        if (tile.shadow) tile.shadow.position.set(tile.group.position.x, 0.70, tile.group.position.z);

        if (tile.revealing) {
          tile.revealT += dt;
          sc *= clamp(easeGrow(tile.revealT / 0.70), 0.001, 1.25);
          if (tile.revealT > 0.70) tile.revealing = false;
        }
        var pulse = 0;
        if (tile.pulse > 0) {
          tile.pulse = Math.max(0, tile.pulse - dt);
          pulse = Math.sin((1 - tile.pulse / 0.85) * Math.PI) * 0.12;
        }
        var hi = tile.highlight || tile.hover;
        var want = sc * (1 + pulse + (hi ? 0.08 : 0));
        tile.group.scale.setScalar(lerp(tile.group.scale.x, want, Math.min(1, dt * 10)));
        tile.faceMat.emissiveIntensity = hi ? (1.65 + Math.sin(t * 5) * 0.15) : (1.25 + Math.sin(t * 2 + tile.phase) * 0.08);
        tile.haloMat.opacity = hi ? (0.18 + Math.sin(t * 4) * 0.04) : (tile.pulse > 0 ? 0.20 : 0.07);
        tile.halo.rotation.z = t * 0.25;
      }
    }

    /* ----------------------------------------------------------------------
     * 2.9 动态物体生成器（每区域上限 60）
     * -------------------------------------------------------------------- */
    // 统一释放动态物体的非共享 Geometry / Material / Texture（保留 this.M 与 z.mats）
    _disposeDynamicEntry(entry) {
      if (!entry || entry.disposed) return;
      entry.disposed = true;
      var obj = entry.obj;
      if (!obj) return;
      if (obj.parent) obj.parent.remove(obj);
      if (!this._sharedMats || !this._sharedGeos) {
        var self = this;
        this._sharedGeos = Object.keys(this.G).map(function (k) { return self.G[k]; });
        var mats = Object.keys(this.M).map(function (k) { return self.M[k]; });
        this.zones.forEach(function (z) {
          z.mats.forEach(function (e) { mats.push(e.m); });
        });
        if (this.comboStage) mats.push(this.comboStage.runeMat);
        this._sharedMats = mats;
      }
      var self = this;
      obj.traverse(function (o) {
        if (o.geometry && self._sharedGeos.indexOf(o.geometry) < 0) o.geometry.dispose();
        if (o.material) {
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (m) {
            if (self._sharedMats.indexOf(m) >= 0) return;
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
    }

    _addDynamic(zi, obj, x, y, z, opts) {
      opts = opts || {};
      var zdata = this.zones[zi];
      obj.position.set(x, y, z);
      if (opts.ry !== undefined) obj.rotation.y = opts.ry;
      zdata.root.add(obj);
      obj.scale.setScalar(0.001);
      var entry = {
        obj: obj, target: opts.scale || 1, t: 0, grow: opts.grow === undefined ? 0.65 : opts.grow,
        kind: opts.kind || 'static', life: opts.life || 0, elastic: !!opts.elastic,
        dust: !!opts.dust, dustDone: false,
        phase: Math.random() * 6.283, vy: opts.vy || 0, spin: opts.spin || 0,
        ox: x, oy: y, oz: z
      };
      zdata.dynamic.push(entry);
      while (zdata.dynamic.length > MAX_DYNAMIC_PER_ZONE) {
        this._disposeDynamicEntry(zdata.dynamic.shift());
      }
      return entry;
    }

    // 特效落点移至两侧展示位 x=±3.2, z=0.5~1.8，绝不藏在符文石后
    _spot(zi) {
      var side = Math.random() < 0.5 ? -1 : 1;
      return { x: side * 3.2 + rand(-0.25, 0.25), y: this.zones[zi].spots[0][1], z: rand(0.5, 1.8) };
    }

    _buildTreeObj(opts) {
      opts = opts || {};
      var g = new THREE.Group();
      var tone = opts.tone || pick(['canopyLeaf', 'canopyMint', 'canopyDeep', 'canopyPeach']);
      var cm = this.M[tone] || this.M.canopyLeaf;
      g.add(this._mesh(this.G.taper, this.M.brown, 0, 0.48, 0, 0.15, 0.96, 0.15));
      // 7 个不等径 icosahedron(detail 1)，上浅下深顶点色
      var puffs = [
        [0, 1.15, 0, 0.58, 0.55, 0.58], [-0.34, 0.94, 0.12, 0.36, 0.34, 0.36],
        [0.34, 0.98, -0.08, 0.39, 0.37, 0.39], [0.02, 1.52, 0.03, 0.37, 0.35, 0.37],
        [-0.22, 1.32, -0.28, 0.32, 0.30, 0.32], [0.26, 1.34, 0.24, 0.30, 0.28, 0.30],
        [0.00, 0.82, 0.28, 0.28, 0.25, 0.28]
      ];
      puffs.forEach(function (p) {
        g.add(this._mesh(this.G.icoCanopy, cm, p[0], p[1], p[2], p[3], p[4], p[5]));
      }, this);
      if (opts.fruit) {
        for (var i = 0; i < 5; i++) {
          var a = i * 1.25;
          g.add(this._mesh(this.G.sphere, this.M.apple, Math.cos(a) * 0.45, 0.9 + (i % 3) * 0.24, Math.sin(a) * 0.45, 0.1, 0.1, 0.1, false));
        }
      }
      return g;
    }

    _buildFlowerObj(color) {
      var g = new THREE.Group();
      g.add(this._mesh(this.G.cyl, this.M.deepLeaf, 0, 0.18, 0, 0.03, 0.36, 0.03, false));
      var cm = new THREE.MeshStandardMaterial({ color: color || pick([PAL.rose, PAL.pink, PAL.yellow, PAL.lavender, PAL.peach]), roughness: 0.7, flatShading: true });
      for (var i = 0; i < 5; i++) {
        var a = i * Math.PI * 2 / 5;
        g.add(this._mesh(this.G.sphere, cm, Math.cos(a) * 0.13, 0.38, Math.sin(a) * 0.13, 0.105, 0.06, 0.105, false));
      }
      g.add(this._mesh(this.G.sphere, this.M.glowGold, 0, 0.39, 0, 0.08, 0.07, 0.08, false));
      return g;
    }

    _buildGrassObj() {
      var g = new THREE.Group();
      for (var i = 0; i < 5; i++) {
        var a = i * 1.25;
        var blade = this._mesh(this.G.cone, i % 2 ? this.M.leaf : this.M.deepLeaf, Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12, 0.075, 0.45, 0.075, false);
        blade.rotation.z = Math.cos(a) * 0.25;
        blade.rotation.x = Math.sin(a) * 0.25;
        g.add(blade);
      }
      return g;
    }

    _buildMushroomObj(color) {
      var g = new THREE.Group();
      g.add(this._mesh(this.G.taper, this.M.cream, 0, 0.2, 0, 0.14, 0.4, 0.14));
      g.add(this._mesh(this.G.sphere, new THREE.MeshStandardMaterial({ color: color || PAL.coral, roughness: 0.7, flatShading: true }), 0, 0.44, 0, 0.32, 0.2, 0.32));
      g.add(this._mesh(this.G.sphere, this.M.white, 0.12, 0.54, 0.08, 0.055, 0.03, 0.055, false));
      g.add(this._mesh(this.G.sphere, this.M.white, -0.1, 0.55, -0.06, 0.05, 0.03, 0.05, false));
      return g;
    }

    _buildBambooObj() {
      var g = new THREE.Group();
      var bm = new THREE.MeshStandardMaterial({ color: 0x8fdc8a, roughness: 0.72, flatShading: true });
      for (var s = 0; s < 5; s++) {
        g.add(this._mesh(this.G.cyl, bm, 0, 0.3 + s * 0.48, 0, 0.09, 0.46, 0.09));
        g.add(this._mesh(this.G.torus, this.M.deepLeaf, 0, 0.54 + s * 0.48, 0, 0.1, 0.1, 0.1, false));
      }
      for (var l = 0; l < 5; l++) {
        var a = l * 1.3;
        var leaf = this._mesh(this.G.sphere, this.M.leaf, Math.cos(a) * 0.32, 1.4 + (l % 3) * 0.35, Math.sin(a) * 0.32, 0.26, 0.05, 0.09, false);
        leaf.rotation.z = Math.cos(a) * 0.4;
        g.add(leaf);
      }
      return g;
    }

    _buildRockObj(color) {
      var g = new THREE.Group();
      var m = new THREE.MeshStandardMaterial({ color: color || 0xb9c9d4, roughness: 0.9, flatShading: true });
      var base = this._mesh(this.G.ico0, m, 0, 0.24, 0, 0.45, 0.32, 0.42);
      base.rotation.set(0.2, 0.6, 0.1);
      g.add(base);
      return g;
    }

    _buildCrystalObj(color) {
      var g = new THREE.Group();
      var m = new THREE.MeshStandardMaterial({
        color: color || PAL.cyan, emissive: color || PAL.cyan, emissiveIntensity: 0.6, roughness: 0.22, flatShading: true
      });
      [[0, 0.7, 0, 0.3, 0.78], [-0.32, 0.45, 0.1, 0.2, 0.5], [0.34, 0.42, -0.08, 0.22, 0.48]].forEach(function (c) {
        g.add(this._mesh(this.G.octa, m, c[0], c[1], c[2], c[3], c[4], c[3], false));
      }, this);
      return g;
    }

    _buildLanternObj() {
      var g = new THREE.Group();
      g.add(this._mesh(this.G.cyl, this.M.brown, 0, 0.55, 0, 0.06, 1.1, 0.06));
      g.add(this._mesh(this.G.box, this.M.brown, 0.22, 1.1, 0, 0.5, 0.06, 0.06));
      g.add(this._mesh(this.G.sphere, this.M.glowGold, 0.4, 0.82, 0, 0.22, 0.28, 0.22, false));
      g.add(this._mesh(this.G.cone, this.M.violet, 0.4, 1.18, 0, 0.27, 0.18, 0.27, false));
      return g;
    }

    _buildCampfireObj() {
      var g = new THREE.Group();
      for (var i = 0; i < 5; i++) {
        var a = i * Math.PI * 2 / 5;
        var log = this._mesh(this.G.cyl, this.M.brown, Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2, 0.08, 0.55, 0.08);
        log.rotation.z = 1.0; log.rotation.y = a;
        g.add(log);
      }
      // 3 层橙红摇曳火苗 + 暖橙点光（不要白闪）
      var outer = this._mesh(this.G.cone, new THREE.MeshStandardMaterial({
        color: 0xff6b35, emissive: 0xff5a22, emissiveIntensity: 0.55, roughness: 0.7
      }), 0, 0.46, 0, 0.24, 0.72, 0.24, false);
      var mid = this._mesh(this.G.cone, this.M.orange, 0.03, 0.40, 0.04, 0.17, 0.52, 0.17, false);
      var inner = this._mesh(this.G.cone, this.M.glowGold, -0.02, 0.32, -0.02, 0.10, 0.34, 0.10, false);
      g.add(outer, mid, inner);
      var fl = new THREE.PointLight(0xff8c42, 2.2, 5.5, 2);
      fl.position.set(0, 0.75, 0);
      g.add(fl);
      g.userData.flames = [outer, mid, inner];
      g.userData.fireLight = fl;
      return g;
    }

    _buildAnimal(kind, zi, opts) {
      opts = opts || {};
      var g = new THREE.Group();
      var wings = [];
      function mat(name) {
        if (!zi) return this.M[name];
        return this._zm(this.zones[zi], PAL[name] || (name === 'dark' ? 0x4a3a4a : 0xffffff));
      }
      var M = mat.bind(this);
      switch (kind) {
        case 'bird': {
          g.add(this._mesh(this.G.sphere, M('sky'), 0, 0, 0, 0.24, 0.2, 0.28));
          g.add(this._mesh(this.G.sphere, M('sky'), 0, 0.17, 0.15, 0.16, 0.16, 0.16));
          g.add(this._mesh(this.G.cone, M('orange'), 0, 0.15, 0.32, 0.055, 0.14, 0.055, false)).rotation.x = Math.PI / 2;
          g.add(this._mesh(this.G.sphere, M('dark'), -0.07, 0.2, 0.27, 0.025, 0.025, 0.02, false));
          g.add(this._mesh(this.G.sphere, M('dark'), 0.07, 0.2, 0.27, 0.025, 0.025, 0.02, false));
          var w1 = this._mesh(this.G.sphere, M('aqua'), -0.26, 0.02, -0.02, 0.22, 0.045, 0.14, false);
          var w2 = this._mesh(this.G.sphere, M('aqua'), 0.26, 0.02, -0.02, 0.22, 0.045, 0.14, false);
          g.add(w1, w2); wings.push(w1, w2);
          g.add(this._mesh(this.G.cone, M('aqua'), 0, 0.02, -0.32, 0.11, 0.25, 0.04, false)).rotation.x = -Math.PI / 2;
          break;
        }
        case 'rabbit': {
          g.add(this._mesh(this.G.sphere, M('cream'), 0, 0.26, 0, 0.28, 0.25, 0.34));
          g.add(this._mesh(this.G.sphere, M('cream'), 0, 0.55, 0.2, 0.22, 0.21, 0.22));
          [-0.1, 0.1].forEach(function (ex) {
            var ear = this._mesh(this.G.sphere, M('cream'), ex, 0.88, 0.16, 0.07, 0.28, 0.06);
            ear.rotation.z = ex * 0.6;
            g.add(ear);
            g.add(this._mesh(this.G.sphere, M('pink'), ex, 0.88, 0.2, 0.04, 0.2, 0.02, false));
            g.add(this._mesh(this.G.sphere, M('dark'), ex * 0.7, 0.58, 0.39, 0.028, 0.032, 0.02, false));
          }, this);
          g.add(this._mesh(this.G.sphere, M('pink'), 0, 0.51, 0.41, 0.04, 0.03, 0.02, false));
          g.add(this._mesh(this.G.sphere, M('white'), 0, 0.24, -0.34, 0.13, 0.13, 0.13, false));
          break;
        }
        case 'fox': {
          g.add(this._mesh(this.G.sphere, M('orange'), 0, 0.3, 0, 0.28, 0.25, 0.4));
          g.add(this._mesh(this.G.sphere, M('orange'), 0, 0.56, 0.28, 0.24, 0.22, 0.24));
          g.add(this._mesh(this.G.cone, M('cream'), 0, 0.45, 0.52, 0.11, 0.22, 0.1, false)).rotation.x = Math.PI / 2;
          [-0.14, 0.14].forEach(function (ex) {
            g.add(this._mesh(this.G.cone, M('orange'), ex, 0.8, 0.26, 0.09, 0.22, 0.08));
            g.add(this._mesh(this.G.sphere, M('dark'), ex * 0.65, 0.6, 0.49, 0.028, 0.03, 0.02, false));
          }, this);
          var tail = this._mesh(this.G.cone, M('orange'), 0, 0.36, -0.5, 0.2, 0.65, 0.2);
          tail.rotation.x = -1.1;
          g.add(tail);
          g.add(this._mesh(this.G.sphere, M('white'), 0, 0.56, -0.76, 0.14, 0.14, 0.14, false));
          break;
        }
        case 'frog': {
          g.add(this._mesh(this.G.sphere, M('mint'), 0, 0.2, 0, 0.3, 0.22, 0.32));
          g.add(this._mesh(this.G.sphere, M('cream'), 0, 0.14, 0.24, 0.22, 0.12, 0.08, false));
          [-0.15, 0.15].forEach(function (ex) {
            g.add(this._mesh(this.G.sphere, M('mint'), ex, 0.41, 0.16, 0.1, 0.1, 0.1));
            g.add(this._mesh(this.G.sphere, M('white'), ex, 0.42, 0.23, 0.06, 0.06, 0.04, false));
            g.add(this._mesh(this.G.sphere, M('dark'), ex, 0.42, 0.27, 0.028, 0.03, 0.02, false));
          }, this);
          break;
        }
        case 'butterfly': {
          var bmat = M('pink');
          var l1 = this._mesh(this.G.sphere, bmat, -0.22, 0.06, 0, 0.22, 0.22, 0.03, false);
          var l2 = this._mesh(this.G.sphere, M('lavender'), 0.22, 0.06, 0, 0.22, 0.22, 0.03, false);
          var l3 = this._mesh(this.G.sphere, M('yellow'), -0.14, -0.12, 0, 0.14, 0.14, 0.03, false);
          var l4 = this._mesh(this.G.sphere, M('yellow'), 0.14, -0.12, 0, 0.14, 0.14, 0.03, false);
          g.add(l1, l2, l3, l4);
          g.add(this._mesh(this.G.cyl, M('dark'), 0, 0, 0, 0.025, 0.36, 0.025, false));
          wings.push(l1, l3, l2, l4);
          break;
        }
        case 'fish': {
          g.add(this._mesh(this.G.sphere, M('orange'), 0, 0, 0, 0.32, 0.2, 0.17));
          var tail = this._mesh(this.G.cone, M('peach'), -0.4, 0, 0, 0.16, 0.3, 0.05, false);
          tail.rotation.z = Math.PI / 2;
          g.add(tail);
          g.add(this._mesh(this.G.sphere, M('white'), 0.18, 0.04, 0.12, 0.05, 0.05, 0.03, false));
          g.add(this._mesh(this.G.sphere, M('dark'), 0.19, 0.04, 0.15, 0.025, 0.025, 0.015, false));
          break;
        }
        case 'cat': {
          g.add(this._mesh(this.G.sphere, M('peach'), 0, 0.26, 0, 0.26, 0.24, 0.34));
          g.add(this._mesh(this.G.sphere, M('peach'), 0, 0.54, 0.22, 0.23, 0.21, 0.21));
          [-0.13, 0.13].forEach(function (ex) {
            g.add(this._mesh(this.G.cone, M('peach'), ex, 0.76, 0.2, 0.08, 0.18, 0.07));
            g.add(this._mesh(this.G.sphere, M('dark'), ex * 0.6, 0.57, 0.41, 0.025, 0.03, 0.02, false));
          }, this);
          g.add(this._mesh(this.G.sphere, M('pink'), 0, 0.49, 0.43, 0.035, 0.025, 0.02, false));
          var ct = this._mesh(this.G.cyl, M('peach'), 0, 0.42, -0.42, 0.06, 0.6, 0.06);
          ct.rotation.x = -0.6;
          g.add(ct);
          break;
        }
        case 'dog': {
          g.add(this._mesh(this.G.sphere, M('cream'), 0, 0.26, 0, 0.28, 0.25, 0.36));
          g.add(this._mesh(this.G.sphere, M('cream'), 0, 0.55, 0.24, 0.23, 0.22, 0.22));
          [-0.2, 0.2].forEach(function (ex) {
            var ear = this._mesh(this.G.sphere, M('brown'), ex, 0.55, 0.18, 0.08, 0.2, 0.05, false);
            ear.rotation.z = ex * 1.2;
            g.add(ear);
            g.add(this._mesh(this.G.sphere, M('dark'), ex * 0.6, 0.58, 0.44, 0.028, 0.03, 0.02, false));
          }, this);
          g.add(this._mesh(this.G.sphere, M('dark'), 0, 0.48, 0.46, 0.06, 0.05, 0.03, false));
          var dt = this._mesh(this.G.cone, M('cream'), 0, 0.45, -0.42, 0.1, 0.32, 0.08, false);
          dt.rotation.x = -0.9;
          g.add(dt);
          break;
        }
        case 'horse': {
          g.add(this._mesh(this.G.sphere, M('wood'), 0, 0.44, 0, 0.34, 0.34, 0.5));
          for (var i = 0; i < 4; i++) {
            g.add(this._mesh(this.G.cyl, M('wood'), (i % 2 ? 0.2 : -0.2) * 1, 0.18, (i < 2 ? 0.28 : -0.28), 0.075, 0.38, 0.075));
          }
          var neck = this._mesh(this.G.cyl, M('wood'), 0, 0.82, 0.34, 0.14, 0.65, 0.14);
          neck.rotation.x = 0.35;
          g.add(neck);
          g.add(this._mesh(this.G.sphere, M('wood'), 0, 1.14, 0.48, 0.19, 0.18, 0.28));
          [-0.12, 0.12].forEach(function (ex) {
            g.add(this._mesh(this.G.cone, M('brown'), ex, 1.3, 0.4, 0.05, 0.14, 0.05));
            g.add(this._mesh(this.G.sphere, M('dark'), ex * 0.9, 1.16, 0.68, 0.025, 0.03, 0.02, false));
          }, this);
          var mane = this._mesh(this.G.cone, M('brown'), 0, 1.0, 0.26, 0.12, 0.5, 0.12, false);
          mane.rotation.x = -0.2;
          g.add(mane);
          break;
        }
        default:
          g.add(this._mesh(this.G.sphere, M('cream'), 0, 0.3, 0, 0.3));
      }
      if (opts.scale) g.scale.setScalar(opts.scale);
      if (wings.length) g.userData.wings = wings;
      return g;
    }

    _updateDynamics(dt) {
      var t = this.time;
      for (var zi = 0; zi < this.zones.length; zi++) {
        var z = this.zones[zi];
        for (var i = z.dynamic.length - 1; i >= 0; i--) {
          var e = z.dynamic[i];
          e.t += dt;
          var g = clamp(e.grow > 0 ? e.t / e.grow : 1, 0, 1);
          var sc = e.target * (e.elastic ? easeGrow(g) : easeOutBack(g)) * z.fade;
          if (e.dust && !e.dustDone && g >= 1) {
            e.dustDone = true;
            this._pulseRing(e.ox, e.oy + 0.05, e.oz, 0xdfcbaa, { dur: 0.55, from: 0.15, to: 1.25, flat: true });
            this._burst(10, {
              x: e.ox, y: e.oy + 0.10, z: e.oz,
              colors: [0xe6d2b0, 0xd6c2a0, PAL.cream], speed: 1.2, grav: -0.6,
              life: 0.6, size: 0.14, glow: false
            });
          }
          var obj = e.obj;
          if (e.kind === 'fly') {
            obj.position.x = e.ox + Math.cos(t * 1.4 + e.phase) * 1.3;
            obj.position.y = e.oy + Math.sin(t * 2.0 + e.phase) * 0.45 + e.t * e.vy;
            obj.position.z = e.oz + Math.sin(t * 1.4 + e.phase) * 0.9;
            obj.rotation.y = -t * 1.4;
            if (obj.userData.wings) {
              obj.userData.wings[0].rotation.y = Math.sin(t * 15) * 0.65;
              obj.userData.wings[1].rotation.y = -Math.sin(t * 15) * 0.65;
            }
          } else if (e.kind === 'hop') {
            var hop = Math.abs(Math.sin(t * 4.2 + e.phase)) * 0.25 * Math.max(0, 1 - e.t * 0.18);
            obj.position.y = e.oy + hop;
            obj.rotation.y = Math.sin(t * 0.8 + e.phase) * 0.4;
          } else if (e.kind === 'swim') {
            obj.position.x = e.ox + Math.cos(t * 1.1 + e.phase) * 0.85;
            obj.position.z = e.oz + Math.sin(t * 1.1 + e.phase) * 0.7;
            obj.rotation.y = -t * 1.1;
          } else if (e.kind === 'float') {
            obj.position.y = e.oy + Math.sin(t * 1.6 + e.phase) * 0.16;
            obj.rotation.y += e.spin * dt;
          } else if (e.kind === 'fire') {
            if (obj.userData.flames) {
              var fl = obj.userData.flames;
              fl[0].scale.y = 1 + Math.sin(t * 13) * 0.22;
              fl[0].rotation.z = Math.sin(t * 9) * 0.10;
              fl[1].scale.y = 0.9 + Math.cos(t * 17) * 0.24;
              fl[1].rotation.z = Math.cos(t * 11) * 0.12;
              fl[2].scale.y = 0.85 + Math.sin(t * 21) * 0.18;
            }
            if (obj.userData.fireLight) {
              obj.userData.fireLight.intensity = (2.0 + Math.sin(t * 15) * 0.5) * clamp(sc, 0, 1);
            }
          } else if (e.kind === 'confetti') {
            obj.position.y = Math.max(0.7, e.oy - e.t * e.vy);
            obj.position.x = e.ox + Math.sin(t * 2 + e.phase) * 0.35;
            obj.rotation.x += dt * 4.2;
            obj.rotation.z += dt * 3.1;
          } else if (e.spin) {
            obj.rotation.y += e.spin * dt;
          }
          obj.scale.setScalar(Math.max(0.0001, sc));
          if (e.life > 0 && e.t > e.life) {
            this._disposeDynamicEntry(e);
            z.dynamic.splice(i, 1);
          }
        }
      }
    }

    /* ----------------------------------------------------------------------
     * 2.10 区域切换 / 唤醒度 / 大气
     * -------------------------------------------------------------------- */
    _clearWeather() {
      var self = this;
      Object.keys(this.weather).forEach(function (k) { self.weather[k] = 0; });
      this.bursts.length = 0;
      if (this.rain) this.rain.lines.visible = false;
      this.ripples.forEach(function (r) { r.active = false; r.mesh.visible = false; r.mat.opacity = 0; });
      this.ringPool.forEach(function (r) { r.active = false; r.mesh.visible = false; r.mat.opacity = 0; });
      this.beamPool.forEach(function (b) { b.active = false; b.mesh.visible = false; b.mat.opacity = 0; });
      if (this.lightning) {
        this.scene.remove(this.lightning.mesh);
        this.lightning.mesh.geometry.dispose();
        this.lightning.mat.dispose();
        this.lightning = null;
      }
      this.flashT = 0;
      this.flashLight.intensity = 0;
      if (this.globalRainbow) {
        this.globalRainbow.vis = 0;
        this.globalRainbow.group.visible = false;
      }
      ['soft', 'glow'].forEach(function (key) {
        var pool = self.pools[key];
        for (var i = 0; i < pool.cap; i++) {
          pool.slots[i] = null;
          pool.size[i] = 0;
          pool.alpha[i] = 0;
        }
        pool.free.length = 0;
        for (var j = pool.cap - 1; j >= 0; j--) pool.free.push(j);
        pool.geo.attributes.aSize.needsUpdate = true;
        pool.geo.attributes.aAlpha.needsUpdate = true;
        pool.dirty = false;
      });
    }

    setZone(zoneIndex) {
      var i = clamp(Math.floor(zoneIndex || 0), 0, 4);
      // 切区域时清空天气与残留动画，仅保留世界唤醒进度
      this._clearWeather();
      this.cancelCombo();
      if (i === this.zoneIndex && this.zones[i].targetFade === 1) return;
      this.zoneIndex = i;
      // 0.25s 硬切渐显：同一时刻只显示一个区域，彻底消除双场景半透明叠影
      for (var k = 0; k < this.zones.length; k++) {
        this.zones[k].targetFade = (k === i) ? 1 : 0;
        this.zones[k].fade = 0;
        this.zones[k].root.visible = (k === i);
        this.zones[k].mats.forEach(function (e) { e.m.opacity = 0; e.m.transparent = true; });
      }
    }

    setAwakening(zoneIndex, ratio) {
      var i = clamp(Math.floor(zoneIndex || 0), 0, 4);
      var prev = this.awakening[i];
      var r = clamp(Number(ratio) || 0, 0, 1);
      this.awakening[i] = r;
      if (r >= 0.999) {
        // 完成 8 题即完全绽放：花、树、动物、彩虹、光照全部到位
        this.zones[i].awake = 1;
        this._applyZoneAwakening(i);
        if (prev < 0.999 && this.celebration <= 0 && i === this.zoneIndex) {
          this.wakeSweep = 1.6;
          this.weather.rainbow = 7;
          this.weather.sunBoost = 5;
          this._flash(0xffe6b0, 2.2, 0.55);
          this._burst(42, {
            x: 0, y: 1.8, z: -0.5,
            colors: [PAL.gold, PAL.rose, PAL.mint, PAL.lavender, PAL.sky],
            speed: 3.0, grav: -0.9, life: 1.6, size: 0.26, glow: true
          });
          this._pulseRing(0, 1.2, -0.5, PAL.gold, { dur: 1.2, from: 0.3, to: 5.0, flat: true });
        }
      } else {
        this._applyZoneAwakening(i);
      }
    }

    setTotalAwakening(ratio) {
      this.totalAwakening = clamp(Number(ratio) || 0, 0, 1);
    }

    _applyZoneAwakening(zi) {
      var z = this.zones[zi];
      var r = smoothstep(0, 1, z.awake);
      for (var i = 0; i < z.mats.length; i++) {
        var e = z.mats[i];
        e.m.color.copy(e.asleep).lerp(e.awake, r);
      }
      for (var k = 0; k < z.awakeParts.length; k++) {
        var p = z.awakeParts[k];
        // 三级依次生长：草(0.02) → 树(0.16+) → 花/萤火(0.48+)
        var kk = smoothstep(p.threshold, Math.min(1, p.threshold + 0.30), z.awake);
        if (p.always) kk = lerp(0.55, 1, r); // 沉睡态树缩至约 0.55
        var v = Math.max(0.0001, kk);
        p.obj.scale.set(p.base.x * v, p.base.y * v, p.base.z * v);
        p.obj.visible = kk > 0.004;
      }
      if (z.rainbow) {
        var rv = smoothstep(0.45, 0.95, z.awake) + this.weather.rainbow * 0.6;
        z.rainbow.group.scale.setScalar(Math.max(0.001, z.rainbow.baseScale * clamp(rv, 0, 1.15)));
        z.rainbow.group.visible = rv > 0.01;
      }
    }

    _updateZones(dt) {
      for (var i = 0; i < this.zones.length; i++) {
        var z = this.zones[i];
        if (z.targetFade > 0) {
          z.fade = Math.min(1, z.fade + dt / 0.25); // 0.25s 硬切渐显
        } else {
          z.fade = 0;
        }
        z.root.visible = z.targetFade > 0 && z.fade > 0.004;
        for (var m = 0; m < z.mats.length; m++) {
          var e = z.mats[m];
          e.m.opacity = e.baseOpacity * z.fade;
          e.m.transparent = e.baseOpacity < 1 || z.fade < 0.995;
        }
        // 唤醒平滑过渡
        var targetA = this.awakening[i];
        if (Math.abs(z.awake - targetA) > 0.002) {
          z.awake += (targetA - z.awake) * Math.min(1, dt * 3.5);
          this._applyZoneAwakening(i);
        }
        if (z.fade > 0.01) {
          for (var a = 0; a < z.anims.length; a++) z.anims[a](this.time);
        }
      }
    }

    _updateAtmosphere(dt) {
      var cfg = ZONE_CFG[this.zoneIndex];
      var za = this.zones[this.zoneIndex].awake;
      var e = clamp(za * 0.78 + this.totalAwakening * 0.34 + this.weather.sunBoost * 0.12 - this.weather.night * 0.55, 0, 1);
      var night = clamp(this.weather.night * 0.72 + (cfg.night ? 0.58 : 0), 0, 1);
      if (this.wakeSweep > 0) this.wakeSweep = Math.max(0, this.wakeSweep - dt);
      var sweep = clamp(this.wakeSweep / 1.6, 0, 1);

      var skyAwake = new THREE.Color(cfg.sky);
      if (night < 0.4) skyAwake.offsetHSL(0, 0.07 * (1 - night), 0.025 * (1 - night));
      if (this.weather.rain > 0) skyAwake.lerp(new THREE.Color(0xa8b9cc), clamp(this.weather.rain * 0.30, 0, 0.45));
      if (night > 0) skyAwake.lerp(new THREE.Color(0x2e2f68), night * 0.75);
      var sky = new THREE.Color(0x9fb3cf).lerp(skyAwake, e);
      if (this.celebration > 0) sky.lerp(new THREE.Color(0xc9ecff), Math.min(0.5, this.celebration * 0.05));
      this.scene.background.copy(sky);

      // 天空穹顶：沉睡冷蓝雾，唤醒按区域转晴透亮 + 金色泛光
      if (this.skyDomeMat) {
        var tint = new THREE.Color(0xa4b3cb).lerp(new THREE.Color(cfg.domeTint || 0xffffff), e * (1 - night * 0.4));
        tint.lerp(new THREE.Color(0x8f86cc), night * 0.5);
        this.skyDomeMat.color.copy(tint);
      }
      if (this.warmGlows) {
        var glowK = e * (1 - night * 0.5) + this.weather.sunBoost * 0.06 + sweep * 0.5;
        this.warmGlows[0].material.opacity = 0.02 + 0.18 * clamp(glowK, 0, 1);
        this.warmGlows[1].material.opacity = 0.01 + 0.12 * clamp(glowK, 0, 1);
        this.warmGlows[2].material.opacity = 0.01 + 0.14 * clamp(glowK, 0, 1);
      }
      if (this.volBeam) {
        this.volBeam.material.opacity = (0.04 + 0.20 * e + sweep * 0.02) * (1 - night * 0.5);
      }
      var fogCol = new THREE.Color(0x9fb3cf).lerp(new THREE.Color(cfg.fog), e);
      if (night > 0) fogCol.lerp(new THREE.Color(0x3c3c78), night * 0.6);
      this.scene.fog.color.copy(fogCol);
      // 沉睡浓雾 density 0.055 → 唤醒 0.006；mist 上限压到 0.02 防止全屏泛白
      var dens = lerp(0.055, 0.006, e) + Math.min(0.02, this.weather.mist * 0.006) + this.weather.rain * 0.004;
      this.scene.fog.density = clamp(dens, 0.005, 0.075);

      // 沉睡压暗冷调 ambient≈0.28, sun≈0.5 冷蓝 #b8c8e8
      // 唤醒暖阳扫光 sun #ffd08a 峰值 2.0 → 稳定 1.55
      this.ambient.intensity = lerp(0.28, 0.62, e) * (1 - night * 0.24);
      this.ambient.color.setHex(0xb8c8e8).lerp(new THREE.Color(0xfff2dc), e * (1 - night * 0.5));
      this.hemi.intensity = lerp(0.28, 0.78, e) * (1 - night * 0.26);
      this.hemi.color.setHex(0xb8c8e8).lerp(new THREE.Color(0xfff0dc), e * (1 - night * 0.5));
      var sunPeak = sweep * 0.45 + Math.min(0.18, this.weather.sunBoost * 0.045);
      this.sun.intensity = (lerp(0.50, 1.55, e) + sunPeak) * (1 - night * 0.55);
      this.sun.color.setHex(0xb8c8e8).lerp(new THREE.Color(0xffd08a), clamp(e * (1 - night * 0.55) + sweep * 0.3, 0, 1));
      this.altarLight.intensity = (this.combo ? 2.6 : (this.zoneIndex === 4 ? 1.0 * e : 0)) + this.celebration * 0.06;
    }

    _updateWeather(dt) {
      var w = this.weather;
      Object.keys(w).forEach(function (k) { w[k] = Math.max(0, w[k] - dt); });
      if (this.celebration > 0) this.celebration = Math.max(0, this.celebration - dt);

      // 雨线
      var raining = w.rain > 0;
      this.rain.lines.visible = raining;
      if (raining) {
        var arr = this.rain.pos, drops = this.rain.drops;
        for (var i = 0; i < drops.length; i++) {
          var d = drops[i];
          d.y -= d.spd * dt;
          if (d.y < 0.65) {
            d.y = rand(8.5, 11);
            d.x = rand(-7.5, 7.5);
            d.z = rand(-6.5, 5.5);
            if (Math.random() < 0.22) this._ripple(d.x, d.z);
          }
          var j = i * 6;
          arr[j] = d.x; arr[j + 1] = d.y; arr[j + 2] = d.z;
          arr[j + 3] = d.x - 0.14; arr[j + 4] = d.y - 0.78; arr[j + 5] = d.z;
        }
        this.rain.geo.attributes.position.needsUpdate = true;
      }
      // 涟漪
      for (var r = 0; r < this.ripples.length; r++) {
        var rp = this.ripples[r];
        if (!rp.active) continue;
        rp.t += dt;
        var k = clamp(rp.t / 0.75, 0, 1);
        rp.mesh.scale.setScalar(lerp(0.06, 0.55, k));
        rp.mat.opacity = (1 - k) * 0.65;
        if (k >= 1) { rp.active = false; rp.mesh.visible = false; }
      }
      // 风车
      for (var zi = 0; zi < this.zones.length; zi++) {
        var zms = this.zones[zi].windmills;
        for (var m = 0; m < zms.length; m++) zms[m].rotation.z -= dt * (0.65 + w.wind * 6.5);
      }
      // 彩虹（全局魔法彩虹优先；区域完全唤醒时自动绽放）
      var gr = this.globalRainbow;
      var wantRainbow = Math.max(w.rainbow > 0.02 ? 1 : 0, smoothstep(0.70, 0.98, this.zones[this.zoneIndex].awake));
      if (wantRainbow > 0.5 && gr.vis < 0.05) gr.sweep = 0;
      gr.vis += (wantRainbow - gr.vis) * Math.min(1, dt * 2.6);
      gr.sweep = Math.min(1, (gr.sweep || 0) + dt * 0.85);
      gr.group.visible = gr.vis > 0.015;
      // 前移至 z=-5.5，scale 1.35，扫光展开
      var sweepX = clamp(gr.sweep * 1.45, 0.02, 1);
      gr.group.scale.set(Math.max(0.001, 1.35 * gr.vis * sweepX), Math.max(0.001, 1.35 * gr.vis), 1);
      for (var z = 0; z < this.zones.length; z++) {
        var zb = this.zones[z];
        if (!zb.rainbow) continue;
        var rv = smoothstep(0.45, 0.95, zb.awake);
        zb.rainbow.group.visible = rv > 0.01 && gr.vis < 0.05;
        zb.rainbow.group.scale.setScalar(Math.max(0.001, zb.rainbow.baseScale * clamp(rv, 0, 1.15)));
      }
      // 持续发射器：沉睡有轻雾星尘，唤醒后萤火成片
      var fireflies = clamp(this.totalAwakening * 0.34 + this.zones[this.zoneIndex].awake * 0.72 + (this.zoneIndex === 4 ? 0.3 : 0) + this.celebration * 0.05, 0, 1);
      this._emitAcc = (this._emitAcc || 0) + dt;
      if (this._emitAcc >= 0.09) {
        this._emitAcc = 0;
        // 沉睡态安静冷寂，唤醒后星尘与萤火成片
        if (fireflies > 0.08 && Math.random() < 0.40) {
          this.spawnParticle({
            x: rand(-7.2, 7.2), y: rand(1.0, 5.4), z: rand(-5.0, 3.6),
            vx: rand(-0.12, 0.12), vy: rand(0.03, 0.16), vz: rand(-0.12, 0.12),
            grav: 0.01, drag: 0.999, life: rand(2.8, 5.2),
            color: pick([0xfff6d8, 0xe6f2ff, 0xffe9f4]), size: rand(0.07, 0.13),
            alpha: lerp(0.28, 0.5, fireflies), glow: true, sway: 0.28
          });
        }
        var ffCount = fireflies > 0.55 ? 2 : 1;
        for (var fc = 0; fc < ffCount; fc++) {
          if (fireflies > 0.12 && Math.random() < fireflies * 0.95) {
            this.spawnParticle({
              x: rand(-6.4, 6.4), y: rand(0.8, 3.8), z: rand(-4.8, 3.4),
              vx: rand(-0.28, 0.28), vy: rand(0.08, 0.38), vz: rand(-0.28, 0.28),
              grav: 0.02, drag: 0.998, life: rand(2.4, 4.4),
              color: pick([0xffe98a, 0xd8ff9a, 0xfff4c2, 0xffd6ec]), size: rand(0.11, 0.22),
              alpha: fireflies * 0.98, glow: true, sway: 0.38
            });
          }
        }
        if (w.snow > 0) {
          for (var s = 0; s < 3; s++) {
            this.spawnParticle({
              x: rand(-7, 7), y: rand(6, 9), z: rand(-6, 5),
              vx: rand(-0.3, 0.3), vy: rand(-1.3, -0.7), vz: rand(-0.2, 0.2),
              grav: -0.12, drag: 0.999, life: 6.5,
              color: 0xffffff, size: rand(0.11, 0.24), alpha: 0.95, glow: false, sway: 0.55
            });
          }
        }
        if (w.wind > 0 && Math.random() < 0.65) {
          this.spawnParticle({
            x: rand(-6.5, -4), y: rand(1.0, 3.5), z: rand(-4, 3),
            vx: rand(2.6, 5.0), vy: rand(-0.3, 0.8), vz: rand(-0.6, 0.6),
            grav: -0.35, drag: 0.999, life: 2.6,
            color: pick([PAL.peach, PAL.gold, PAL.leaf, PAL.coral]), size: rand(0.13, 0.22), glow: false, sway: 0.2
          });
        }
        if (this.zoneIndex === 2 && this.zones[2].fade > 0.5) {
          this.spawnParticle({
            x: -4.2 + rand(-0.3, 0.3), y: 3.1, z: -2.9 + rand(-0.1, 0.1),
            vx: rand(-0.3, 0.3), vy: rand(-2.2, -1.2), vz: rand(0.05, 0.4),
            grav: -5.5, drag: 1, life: 0.65, color: 0xe6faff, size: 0.15, alpha: 0.85, glow: false
          });
        }
        if (this.celebration > 0) {
          for (var cf = 0; cf < 2; cf++) {
            this.spawnParticle({
              x: rand(-6, 6), y: 8.2, z: rand(-4, 3),
              vx: rand(-1.2, 1.2), vy: rand(-2.2, -0.9), vz: rand(-0.6, 0.6),
              grav: -0.55, drag: 0.997, life: 4.5,
              color: pick([PAL.rose, PAL.gold, PAL.sky, PAL.mint, PAL.lavender, PAL.peach]),
              size: rand(0.32, 0.52), glow: false, sway: 0.4
            });
          }
        }
      }
      // 定时爆发
      for (var b = this.bursts.length - 1; b >= 0; b--) {
        var bu = this.bursts[b];
        bu.t += dt;
        while (bu.t >= bu.interval && bu.left > 0) {
          bu.t -= bu.interval;
          bu.left--;
          bu.spawn();
        }
        if (bu.left <= 0) this.bursts.splice(b, 1);
      }
      if (this.bursts.length > 45) this.bursts.splice(0, this.bursts.length - 45);
    }

    _ripple(x, z) {
      for (var i = 0; i < this.ripples.length; i++) {
        var r = this.ripples[i];
        if (!r.active) {
          r.active = true; r.t = 0;
          r.mesh.position.set(x, 0.70, z);
          r.mesh.visible = true;
          return;
        }
      }
    }

    _addBurst(count, interval, spawnFn) {
      this.bursts.push({ t: 0, interval: interval, left: count, spawn: spawnFn });
    }

    /* ----------------------------------------------------------------------
     * 2.11 魔法特效：49 种各不相同的世界变化
     * -------------------------------------------------------------------- */
    _spawnEffect(key, opts) {
      var zi = this.zoneIndex;
      var z = this.zones[zi];
      var sp = this._spot(zi);
      var cx = sp.x, cy = sp.y, cz = sp.z;
      var W = this.weather;
      this._castWizardAnim(true);

      switch (key) {
        case 'rain':
          W.rain = 7; W.mist = 1.5;
          this._burst(28, { x: 0, y: 5.2, z: -1, colors: [0x9bdcff, 0xd9f5ff], speed: 1.6, grav: -4, life: 1.2, glow: false, size: 0.15 });
          break;
        case 'snow':
          W.snow = 8; W.mist = 2;
          this._burst(40, { x: 0, y: 5.5, z: -1, colors: [0xffffff, 0xe4f6ff], speed: 1.8, grav: -0.8, life: 2.4, glow: false, size: 0.2, sway: 0.7 });
          break;
        case 'wind':
          W.wind = 7;
          this._addBurst(14, 0.16, function () {
            this.spawnParticle({ x: rand(-6, -4), y: rand(1.2, 4), z: rand(-4, 3), vx: rand(3, 6), vy: rand(-0.3, 0.9), vz: rand(-0.8, 0.8), grav: -0.3, life: 2.4, color: pick([PAL.peach, PAL.gold, PAL.leaf, PAL.coral]), size: 0.2, glow: false });
          }.bind(this));
          this._pulseRing(0, 1.2, -1, 0xd8f5ff, { dur: 1.1, from: 0.5, to: 5.5, flat: true });
          break;
        case 'sun':
          W.sunBoost = 9; W.night = 0; W.mist = 0;
          this._beam(-4.7, 5.5, -6.5, 0xffe28a, 1.8);
          this._flash(0xfff0b8, 3.2, 0.7);
          this._burst(38, { x: -4.7, y: 6.1, z: -6.5, colors: [PAL.gold, PAL.cream, PAL.yellow], speed: 2.8, grav: -0.4, life: 1.5, glow: true });
          this._pulseRing(-4.7, 6.1, -6.5, PAL.gold, { dur: 1.2, from: 0.8, to: 3.2 });
          break;
        case 'moon':
          W.night = 9; W.sunBoost = 0;
          this._flash(0xa9baff, 2.2, 0.6);
          this._burst(30, { x: 4.8, y: 6.2, z: -5.5, colors: [0xfff4cc, 0xcbd6ff, 0x9aa8f0], speed: 2.0, grav: -0.2, life: 2.2, glow: true });
          this._pulseRing(4.8, 6.0, -6.5, 0xcbd6ff, { dur: 1.4, from: 0.5, to: 2.6 });
          break;
        case 'star':
          this._burst(48, { x: 0, y: 3.2, z: -2, colors: [PAL.gold, PAL.white, PAL.yellow, PAL.lavender], speed: 3.6, grav: -1.0, life: 1.5, size: 0.24, glow: true });
          for (var st = 0; st < 3; st++) {
            var so = this._mesh(this.G.star, this.M.glowGold, cx + rand(-1.5, 1.5), 1.6 + st * 0.5, cz, 0.28, 0.28, 0.28, false);
            this._addDynamic(zi, so, so.position.x, so.position.y, so.position.z, { kind: 'float', scale: 1, spin: 1.4, life: 3.2, grow: 0.3 });
          }
          this._pulseRing(0, 2.2, -1.5, PAL.gold, { dur: 1.0, from: 0.2, to: 3.0 });
          break;
        case 'cloud':
          W.mist = 2.5;
          for (var c = 0; c < 3; c++) {
            var cp = this._cloudPuffDynamic(zi, rand(-4, 4), 2.4 + c * 0.6, rand(-5, -1), rand(0.55, 0.9));
          }
          this._burst(30, { x: 0, y: 3.5, z: -3, colors: [0xffffff, 0xfff4ec], speed: 1.8, grav: 0.2, life: 2.0, glow: false, size: 0.3 });
          break;
        case 'thunder':
          W.rain = 6; W.night = 2.5;
          this._strikeLightning();
          this._addBurst(3, 0.6, function () { this._strikeLightning(); }.bind(this));
          this._burst(26, { x: 0, y: 4.8, z: -2, colors: [0xfff7c4, 0xbcd8ff], speed: 2.5, life: 0.7, glow: true });
          break;
        case 'rainbow':
          W.rainbow = 14; W.mist = 1.2;
          this._burst(44, { x: 0, y: 2.5, z: -4, colors: [0xffa8a8, 0xffcc99, 0xffe999, 0xa8e6b8, 0x9bd7ff, 0xc9b3f2], speed: 3.0, grav: -0.5, life: 1.8, glow: true });
          this._pulseRing(0, 1.4, -4, 0xffd7a8, { dur: 1.4, from: 0.4, to: 4.0 });
          break;
        case 'mist':
          W.mist = 9;
          for (var m = 0; m < 4; m++) {
            var mo = this._mesh(this.G.sphere, new THREE.MeshBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.25, depthWrite: false }), rand(-4, 4), 1.0, rand(-3.5, 2), 1.5, 0.45, 1.2, false);
            this._addDynamic(zi, mo, mo.position.x, mo.position.y, mo.position.z, { kind: 'float', scale: 1, life: 7, grow: 1.2 });
          }
          this._burst(24, { x: 0, y: 1.2, z: -1, colors: [0xf0f8ff, 0xffffff], speed: 1.2, grav: 0.05, life: 3, glow: false, size: 0.35 });
          break;

        case 'tree':
          this._growTreeAt(zi, cx, cz);
          this._burst(24, { x: cx, y: cy + 0.3, z: cz, colors: [PAL.leaf, PAL.wood, PAL.gold], speed: 1.8, life: 1.1 });
          break;
        case 'forest':
          for (var f = 0; f < 5; f++) {
            var fp = this.zones[zi].spots[(f + Math.floor(Math.random() * 3)) % this.zones[zi].spots.length];
            (function (px, pz, delay) {
              this._addBurst(1, delay, function () {
                this._growTreeAt(zi, px + rand(-0.4, 0.4), pz + rand(-0.4, 0.4));
              }.bind(this));
            }).call(this, fp[0], fp[2], 0.01 + f * 0.17);
          }
          this._burst(34, { x: 0, y: 1, z: -1, colors: [PAL.leaf, PAL.mint, PAL.gold], speed: 2.4, life: 1.4 });
          break;
        case 'flower':
          for (var fl = 0; fl < 7; fl++) {
            var fa = fl * 0.9;
            var fo = this._buildFlowerObj();
            this._addDynamic(zi, fo, cx + Math.cos(fa) * rand(0.2, 1.1), cy, cz + Math.sin(fa) * rand(0.2, 1.1), { scale: rand(0.8, 1.15) });
          }
          this._burst(30, { x: cx, y: cy + 0.5, z: cz, colors: [PAL.rose, PAL.pink, PAL.yellow, PAL.lavender], speed: 1.8, life: 1.4, glow: false });
          break;
        case 'grass':
          for (var gr = 0; gr < 8; gr++) {
            var ga = gr * 0.8;
            this._addDynamic(zi, this._buildGrassObj(), cx + Math.cos(ga) * rand(0.2, 1.3), cy, cz + Math.sin(ga) * rand(0.2, 1.3), { scale: rand(0.7, 1.2) });
          }
          this._burst(22, { x: cx, y: cy + 0.2, z: cz, colors: [PAL.leaf, PAL.mint], speed: 1.4, life: 0.9, glow: false });
          break;
        case 'leaf':
          W.wind = 3.5;
          this._addBurst(18, 0.1, function () {
            this.spawnParticle({ x: rand(-4, 4), y: rand(3.5, 6), z: rand(-4, 2), vx: rand(0.3, 1.4), vy: rand(-0.9, -0.3), vz: rand(-0.4, 0.4), grav: -0.25, life: 3.0, color: pick([PAL.leaf, PAL.peach, PAL.gold, PAL.coral]), size: 0.22, glow: false, sway: 0.6 });
          }.bind(this));
          break;
        case 'fruit':
          var ft = this._growTreeAt(zi, cx, cz, true);
          this._burst(26, { x: cx, y: cy + 1.2, z: cz, colors: [PAL.apple, PAL.coral, PAL.gold], speed: 1.9, life: 1.3 });
          break;
        case 'bamboo':
          for (var bc = 0; bc < 3; bc++) {
            this._addDynamic(zi, this._buildBambooObj(), cx + (bc - 1) * 0.55, cy, cz + rand(-0.3, 0.3), { scale: rand(0.85, 1.15), grow: 1.0 });
          }
          this._burst(22, { x: cx, y: cy + 0.5, z: cz, colors: [0x8fdc8a, PAL.mint, PAL.gold], speed: 1.7, life: 1.0 });
          break;
        case 'mushroom':
          for (var mu = 0; mu < 5; mu++) {
            var ma = mu * 1.26;
            this._addDynamic(zi, this._buildMushroomObj(mu % 2 ? PAL.coral : PAL.peach), cx + Math.cos(ma) * rand(0.25, 1.1), cy, cz + Math.sin(ma) * rand(0.25, 1.1), { scale: rand(0.7, 1.1) });
          }
          this._burst(20, { x: cx, y: cy + 0.3, z: cz, colors: [PAL.coral, PAL.cream, PAL.peach], speed: 1.4, life: 1.0, glow: false });
          break;
        case 'mountain':
          for (var mt = 0; mt < 2; mt++) {
            var mg = new THREE.Group();
            mg.add(this._mesh(this.G.cone, new THREE.MeshStandardMaterial({ color: mt ? 0xa9c7e0 : 0x9fd6c4, roughness: 0.9, flatShading: true }), 0, 1.1, 0, 1.6, 2.2, 1.6));
            mg.add(this._mesh(this.G.cone, this.M.white, 0, 2.0, 0, 0.55, 0.5, 0.55, false));
            this._addDynamic(zi, mg, cx + (mt - 0.5) * 2.2, cy, cz - 2.2 - mt * 0.5, { scale: 1, grow: 1.1 });
          }
          this._burst(30, { x: cx, y: cy + 0.4, z: cz, colors: [0xb0c8c2, PAL.cream, PAL.gold], speed: 2.0, life: 1.2, glow: false });
          break;
        case 'water':
          this._burst(36, { x: cx, y: cy + 0.2, z: cz, colors: [0x8adcf3, 0xdff8ff, PAL.white], speed: 2.2, grav: -3.2, life: 1.2, glow: false });
          this._pulseRing(cx, cy + 0.05, cz, 0xa8ecff, { dur: 1.2, from: 0.1, to: 2.4, flat: true });
          var wd = this._mesh(this.G.disc, this.M.water, cx, cy + 0.03, cz, 1.15, 0.9, 1, false);
          wd.rotation.x = -Math.PI / 2;
          this._addDynamic(zi, wd, cx, cy + 0.03, cz, { scale: 1, grow: 0.7 });
          break;
        case 'river':
          if (this.zone2River) this.zone2River.visible = true;
          this._addBurst(18, 0.09, function () {
            this.spawnParticle({ x: rand(-2.6, 2.5), y: 0.72, z: rand(-4, 3), vx: rand(0.3, 1.2), vy: 0.05, vz: rand(0.4, 1.0), grav: 0, life: 1.4, color: 0xb4f0ff, size: 0.14, glow: false });
          }.bind(this));
          this._pulseRing(-2.4, 0.7, 0.5, 0x9be4ff, { dur: 1.4, from: 0.2, to: 3.0, flat: true });
          break;
        case 'lake':
          if (this.zone2Lake) this.zone2Lake.scale.set(2.9, 2.65, 1);
          this._pulseRing(0, 0.7, -1.0, 0x8adcf3, { dur: 1.4, from: 0.3, to: 3.2, flat: true });
          this._burst(32, { x: 0, y: 0.8, z: -1.0, colors: [0x8adcf3, 0xdff8ff], speed: 2.2, life: 1.2, glow: false });
          break;
        case 'sea':
          this._addBurst(20, 0.1, function () {
            this.spawnParticle({ x: rand(-6, 6), y: 0.7 + Math.sin(this.time * 3 + Math.random()) * 0.3, z: rand(-5, 3), vx: rand(-0.5, 0.5), vy: rand(0.3, 1.0), vz: rand(-0.5, 0.5), grav: -0.8, life: 1.3, color: 0xdaf8ff, size: 0.24, glow: false });
          }.bind(this));
          for (var sv = 0; sv < 3; sv++) {
            this._pulseRing(rand(-3, 3), 0.7, rand(-3, 2), 0xffffff, { dur: 1.6, from: 0.2, to: 2.6, flat: true });
          }
          break;
        case 'stone':
          for (var s2 = 0; s2 < 4; s2++) {
            this._addDynamic(zi, this._buildRockObj(s2 % 2 ? 0xc6d2dc : 0xa9bcc7), cx + (s2 - 1.5) * 0.45, cy + s2 * 0.12, cz + rand(-0.3, 0.3), { scale: 0.8 + s2 * 0.1 });
          }
          this._burst(22, { x: cx, y: cy + 0.3, z: cz, colors: [0xb9c9d4, PAL.cream], speed: 1.8, life: 1.0, glow: false });
          break;
        case 'earth':
          var mound = this._mesh(this.G.sphere, new THREE.MeshStandardMaterial({ color: 0xc99c6b, roughness: 0.95, flatShading: true }), cx, cy - 0.1, cz, 1.35, 0.42, 1.2, false);
          this._addDynamic(zi, mound, cx, cy - 0.1, cz, { scale: 1, grow: 0.8 });
          this._burst(28, { x: cx, y: cy + 0.2, z: cz, colors: [0xc99c6b, 0xe2be90, PAL.gold], speed: 2.0, life: 1.1, glow: false });
          break;
        case 'field':
          for (var row = 0; row < 4; row++) {
            var ridge = this._mesh(this.G.box, new THREE.MeshStandardMaterial({ color: row % 2 ? 0xd9b57e : 0xcba06c, roughness: 0.95 }), cx + (row - 1.5) * 0.75, cy + 0.05, cz, 0.55, 0.12, 2.4);
            this._addDynamic(zi, ridge, ridge.position.x, cy + 0.05, cz, { scale: 1, grow: 0.6 });
            for (var sp2 = -1; sp2 <= 1; sp2++) {
              var sprout = this._mesh(this.G.cone, this.M.leaf, ridge.position.x, cy + 0.22, cz + sp2 * 0.7, 0.1, 0.28, 0.1, false);
              this._addDynamic(zi, sprout, sprout.position.x, cy + 0.22, cz + sp2 * 0.7, { scale: 1, grow: 0.8 });
            }
          }
          this._burst(22, { x: cx, y: cy + 0.3, z: cz, colors: [0xe2be90, PAL.leaf, PAL.gold], speed: 1.5, life: 1.0, glow: false });
          break;
        case 'bridge':
          var br = new THREE.Group();
          var bmat = new THREE.MeshStandardMaterial({ color: 0xd9c9b8, roughness: 0.9, flatShading: true });
          br.add(this._mesh(this.G.box, bmat, 0, 0.22, 0, 2.4, 0.14, 0.9));
          for (var side = -1; side <= 1; side += 2) {
            br.add(this._mesh(this.G.box, bmat, 0, 0.42, side * 0.4, 2.4, 0.1, 0.08));
            for (var post = -1; post <= 1; post++) br.add(this._mesh(this.G.cyl, bmat, post * 0.9, 0.4, side * 0.4, 0.05, 0.4, 0.05));
          }
          this._addDynamic(zi, br, cx, cy + 0.05, cz, { scale: 1, grow: 0.9, ry: 0.3 });
          this._burst(22, { x: cx, y: cy + 0.4, z: cz, colors: [0xd9c9b8, PAL.gold], speed: 1.6, life: 1.0, glow: false });
          break;

        case 'bird':
          for (var bi = 0; bi < 2; bi++) {
            var bo = this._buildAnimal('bird', 0, { scale: 0.85 });
            this._addDynamic(zi, bo, -5 + bi * 1.2, 2.6 + bi * 0.5, -2 + bi, { scale: 1, kind: 'fly', vy: 0.12, life: 6.5, grow: 0.3 });
          }
          this._burst(18, { x: cx, y: 2.5, z: cz, colors: [PAL.sky, PAL.white, PAL.gold], speed: 1.8, life: 1.2 });
          break;
        case 'fish':
          for (var fi = 0; fi < 2; fi++) {
            var fo = this._buildAnimal('fish', 0, { scale: 0.85 });
            this._addDynamic(zi, fo, cx + fi * 0.7, cy + 1.0, cz, { scale: 1, kind: 'swim', life: 8, grow: 0.4 });
          }
          this._burst(26, { x: cx, y: cy + 0.4, z: cz, colors: [0x9ee8ff, PAL.white, PAL.peach], speed: 2.4, grav: -3.6, life: 1.1, glow: false });
          this._pulseRing(cx, cy + 0.05, cz, 0xb4f0ff, { dur: 1.1, from: 0.1, to: 1.8, flat: true });
          break;
        case 'butterfly':
          for (var bf2 = 0; bf2 < 3; bf2++) {
            var bfo = this._buildAnimal('butterfly', 0, { scale: 0.9 });
            this._addDynamic(zi, bfo, cx + bf2 * 0.5, 1.7 + bf2 * 0.3, cz, { scale: 1, kind: 'fly', vy: 0.02, life: 8, grow: 0.35 });
          }
          this._burst(22, { x: cx, y: 1.8, z: cz, colors: [PAL.pink, PAL.lavender, PAL.yellow, PAL.mint], speed: 1.5, life: 1.5, glow: false });
          break;
        case 'rabbit':
        case 'fox':
        case 'frog':
        case 'cat':
        case 'dog':
        case 'horse': {
          var an = this._buildAnimal(key, 0, { scale: key === 'horse' ? 1.0 : 0.95 });
          var motion = (key === 'rabbit' || key === 'frog') ? 'hop' : 'static';
          this._addDynamic(zi, an, cx, cy, cz, { scale: 1, kind: motion, ry: rand(-0.6, 0.6), grow: 0.55 });
          this._burst(24, { x: cx, y: cy + 0.5, z: cz, colors: [PAL.gold, PAL.cream, PAL.pink], speed: 1.7, life: 1.1 });
          this.setWizardMood('happy');
          break;
        }

        case 'fire':
          var camp = this._buildCampfireObj();
          this._addDynamic(zi, camp, cx, cy, cz, { scale: 1, kind: 'fire', grow: 0.5 });
          // 40 颗橙红火星，不触发白闪
          this._addBurst(40, 0.045, function () {
            this.spawnParticle({ x: cx + rand(-0.22, 0.22), y: cy + 0.45, z: cz + rand(-0.22, 0.22), vx: rand(-0.4, 0.4), vy: rand(0.9, 2.2), vz: rand(-0.4, 0.4), grav: 0.15, life: 0.95, color: pick([0xff6b35, PAL.orange, PAL.gold, PAL.coral]), size: 0.15, glow: true });
          }.bind(this));
          break;
        case 'light':
          this._beam(cx, 4.2, cz, 0xffe9a8, 2.0);
          this._flash(0xfff4cc, 4, 0.8);
          this._pulseRing(cx, cy + 0.1, cz, PAL.gold, { dur: 1.3, from: 0.2, to: 2.8, flat: true });
          this._burst(38, { x: cx, y: cy + 1.5, z: cz, colors: [PAL.gold, PAL.white, PAL.cream], speed: 2.2, grav: -0.4, life: 1.5, glow: true });
          break;
        case 'glow':
          for (var g2 = 0; g2 < 3; g2++) {
            this._pulseRing(cx, cy + 0.4 + g2 * 0.35, cz, g2 % 2 ? PAL.cyan : PAL.gold, { dur: 1.0 + g2 * 0.25, from: 0.3, to: 2.6 + g2 * 0.4, rise: 0.6 });
          }
          this._burst(28, { x: cx, y: cy + 0.8, z: cz, colors: [PAL.gold, PAL.aqua, PAL.cream], speed: 1.6, grav: 0.1, life: 1.4, glow: true });
          break;
        case 'dream':
          W.mist = 4;
          this._addBurst(14, 0.13, function () {
            this.spawnParticle({ x: cx + rand(-1.6, 1.6), y: cy + rand(0.2, 1.2), z: cz + rand(-1.4, 1.4), vx: rand(-0.2, 0.2), vy: rand(0.7, 1.6), vz: rand(-0.2, 0.2), grav: 0.05, life: 3.0, color: pick([PAL.lavender, PAL.pink, PAL.sky, PAL.cream]), size: rand(0.2, 0.42), alpha: 0.7, glow: false, sway: 0.3 });
          }.bind(this));
          this._pulseRing(cx, 1.4, cz, PAL.lavender, { dur: 1.5, from: 0.3, to: 2.5 });
          break;
        case 'heart':
          for (var h = 0; h < 4; h++) {
            var ho = this._mesh(this.G.heart, this.M.glowPink, cx + rand(-1, 1), cy + 0.6 + h * 0.3, cz + rand(-0.8, 0.8), 1.1, 1.1, 1.1, false);
            this._addDynamic(zi, ho, ho.position.x, ho.position.y, ho.position.z, { scale: 1, kind: 'float', spin: 0.8, life: 3.0, grow: 0.4 });
          }
          this._burst(30, { x: cx, y: cy + 0.9, z: cz, colors: [PAL.rose, PAL.pink, PAL.cream, PAL.gold], speed: 2.0, grav: 0.15, life: 1.6, glow: true });
          break;
        case 'magic':
          this._burst(60, { x: cx, y: cy + 1.0, z: cz, colors: [PAL.gold, PAL.rose, PAL.aqua, PAL.lavender, PAL.mint, PAL.peach], speed: 3.6, grav: -0.8, life: 1.7, size: 0.24, glow: true });
          this._pulseRing(cx, cy + 0.8, cz, PAL.gold, { dur: 1.0, from: 0.2, to: 3.2 });
          this._flash(0xffe5ff, 2.6, 0.45);
          break;
        case 'crystal':
          for (var cr = 0; cr < 3; cr++) {
            var co2 = this._buildCrystalObj(pick([PAL.cyan, PAL.lavender, PAL.pink]));
            this._addDynamic(zi, co2, cx + (cr - 1) * 0.65, cy, cz + rand(-0.4, 0.4), { scale: rand(0.85, 1.15), grow: 0.8, kind: 'float' });
          }
          this._burst(30, { x: cx, y: cy + 0.5, z: cz, colors: [PAL.cyan, PAL.lavender, PAL.white], speed: 2.0, life: 1.4, glow: true });
          break;
        case 'lantern':
          for (var ln = 0; ln < 3; ln++) {
            var lo = this._buildLanternObj();
            this._addDynamic(zi, lo, cx + (ln - 1) * 1.4, cy, cz - 0.6 + (ln % 2) * 0.6, { scale: 0.9, grow: 0.65 });
          }
          this._flash(0xffd08a, 2.2, 0.7);
          this._burst(24, { x: cx, y: cy + 1.4, z: cz, colors: [PAL.gold, PAL.cream, PAL.peach], speed: 1.7, life: 1.4 });
          break;
        case 'sparkle':
          this._addBurst(6, 0.12, function () {
            this._burst(12, { x: rand(-3.5, 3.5), y: rand(1.2, 4), z: rand(-3, 2), colors: [PAL.white, PAL.gold, PAL.aqua], speed: 1.4, grav: -0.6, life: 0.8, size: 0.2, glow: true });
          }.bind(this));
          this._flash(0xffffff, 2.0, 0.3);
          break;
        case 'bloom':
          for (var bl = 0; bl < 6; bl++) {
            this._addDynamic(zi, this._buildFlowerObj(pick([PAL.rose, PAL.pink, PAL.yellow, PAL.lavender])), cx + rand(-1.4, 1.4), cy, cz + rand(-1.2, 1.2), { scale: rand(0.7, 1.05) });
          }
          this._addBurst(16, 0.12, function () {
            this.spawnParticle({ x: rand(-5, 5), y: rand(4, 7), z: rand(-4, 3), vx: rand(-0.5, 0.5), vy: rand(-1.4, -0.6), vz: rand(-0.4, 0.4), grav: -0.2, life: 3.4, color: pick([PAL.rose, PAL.pink, PAL.cream]), size: 0.2, glow: false, sway: 0.5 });
          }.bind(this));
          break;
        case 'wave':
          for (var wv = 0; wv < 4; wv++) {
            (function (d) {
              this._addBurst(1, 0.01 + d * 0.22, function () {
                this._pulseRing(cx, cy + 0.06, cz, 0x9ee8ff, { dur: 1.4, from: 0.15, to: 3.6, flat: true });
              }.bind(this));
            }).call(this, wv);
          }
          this._burst(26, { x: cx, y: cy + 0.2, z: cz, colors: [0xb4f0ff, PAL.white], speed: 2.2, life: 1.1, glow: false });
          break;
        case 'grow':
          this._addDynamic(zi, this._buildGrassObj(), cx, cy, cz, { scale: 1.3, grow: 0.9 });
          this._addDynamic(zi, this._buildFlowerObj(PAL.yellow), cx + 0.4, cy, cz + 0.2, { scale: 1.0, grow: 1.1 });
          this._burst(26, { x: cx, y: cy + 0.2, z: cz, colors: [PAL.leaf, PAL.mint, PAL.gold], speed: 1.6, grav: 0.4, life: 1.4 });
          break;
        default:
          this._burst(42, { x: cx, y: cy + 0.9, z: cz, colors: [PAL.gold, PAL.cream, PAL.peach, PAL.lavender], speed: 2.8, life: 1.4, glow: true });
          this._pulseRing(cx, cy + 0.5, cz, PAL.gold, { dur: 1.0, from: 0.2, to: 2.4 });
          break;
      }
    }

    _growTreeAt(zi, x, z, fruit) {
      var t = this._buildTreeObj({ fruit: fruit });
      this._addDynamic(zi, t, x, this.zones[zi].spots[0][1], z, {
        scale: rand(0.9, 1.15), grow: 0.7, elastic: true, dust: true
      });
      return t;
    }

    _cloudPuffDynamic(zi, x, y, z, s) {
      var g = new THREE.Group();
      var m = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.92, flatShading: false });
      g.add(this._mesh(this.G.sphere, m, 0, 0, 0, 0.8, 0.55, 0.65, false));
      g.add(this._mesh(this.G.sphere, m, -0.55, -0.08, 0, 0.52, 0.42, 0.5, false));
      g.add(this._mesh(this.G.sphere, m, 0.55, -0.05, 0, 0.56, 0.44, 0.5, false));
      g.add(this._mesh(this.G.sphere, m, 0, 0.28, 0, 0.48, 0.42, 0.45, false));
      this._addDynamic(zi, g, x, y, z, { scale: s, kind: 'float', life: 10, grow: 0.7 });
      return g;
    }

    castEffect(effectKey, opts) {
      opts = opts || {};
      this._spawnEffect(effectKey || 'default', opts);
      if (opts.d) this.setWizardMood('happy');
    }

    /* ----------------------------------------------------------------------
     * 2.12 合字魔法仪式
     * -------------------------------------------------------------------- */
    _initComboStage() {
      var g = new THREE.Group();
      g.visible = false;
      var runeMat = new THREE.MeshBasicMaterial({ map: makeRuneCircleTexture(), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      var rune = this._mesh(this.G.plane, runeMat, 0, 0.7, -0.6, 4.2, 4.2, 1, false);
      rune.rotation.x = -Math.PI / 2;
      g.add(rune);
      this.scene.add(g);
      this.comboStage = { group: g, rune: rune, runeMat: runeMat };
      this.resultPlate = null;
    }

    _initGlobalRainbow() {
      var g = new THREE.Group();
      g.position.set(0.2, 0.55, -5.5);
      var cols = [0xffa8a8, 0xffcc99, 0xffe999, 0xa8e6b8, 0x9bd7ff, 0xc9b3f2];
      for (var i = 0; i < cols.length; i++) {
        var mat = new THREE.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: 0.72, depthWrite: false });
        var r = 4.55 - i * 0.17;
        g.add(this._mesh(this.G.arch, mat, 0, 0, -i * 0.012, r, r, r, false));
      }
      g.scale.setScalar(0.001);
      g.visible = false;
      this.scene.add(g);
      this.globalRainbow = { group: g, vis: 0 };
    }

    // 清理旧合字动画（临时牌 / resultPlate / 未 resolve 的 Promise）
    _finishCombo() {
      var c = this.combo;
      if (this.resultPlate) {
        this._disposeTile(this.resultPlate.tile);
        this.resultPlate = null;
      }
      if (this.comboStage) this.comboStage.group.visible = false;
      if (!c) return false;
      for (var i = 0; i < c.temp.length; i++) this._disposeTile(c.temp[i]);
      [c.t1, c.t2].forEach(function (t) {
        if (!t || !t.alive) return;
        t.group.visible = true;
        t.group.rotation.y = t.baseYaw || 0;
        if (t.basePos) t.group.position.copy(t.basePos);
        if (t.shadow) t.shadow.visible = true;
      }, this);
      this.combo = null;
      var done = c.resolve;
      if (done) done();
      return true;
    }

    cancelCombo() {
      return this._finishCombo();
    }

    playCombo(a, b, result, effectKey) {
      var self = this;
      this.cancelCombo();
      return new Promise(function (resolve) {
        var t1 = self._findTile(a), t2 = self._findTile(b);
        var temp = [];
        if (!t1) {
          t1 = self._makeTile({ c: a, p: '' }, {});
          t1.group.position.set(-1.4, 2.0, 2.5);
          if (t1.shadow) t1.shadow.visible = false;
          self.scene.add(t1.group);
          temp.push(t1);
        }
        if (!t2) {
          t2 = self._makeTile({ c: b, p: '' }, {});
          t2.group.position.set(1.4, 2.0, 2.5);
          if (t2.shadow) t2.shadow.visible = false;
          self.scene.add(t2.group);
          temp.push(t2);
        }
        if (t1 === t2) {
          t2 = self._makeTile({ c: b, p: '' }, {});
          t2.group.position.set(1.4, 2.0, 2.5);
          if (t2.shadow) t2.shadow.visible = false;
          self.scene.add(t2.group);
          temp.push(t2);
        }
        self.comboStage.group.visible = true;
        self.combo = {
          t: 0, startAt: (typeof performance !== 'undefined' ? performance.now() : Date.now()),
          t1: t1, t2: t2, result: result || '', effectKey: effectKey || 'default',
          resolve: resolve, temp: temp, merged: false,
          start1: t1.group.position.clone(), start2: t2.group.position.clone()
        };
        self._castWizardAnim(true);
        self.setWizardMood('cheer');
      });
    }

    _updateCombo(dt) {
      var c = this.combo;
      if (!c) return;
      // 使用真实时间计时，低帧率设备（含软件渲染）也能在 2.7 秒内完成仪式
      var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      c.t = Math.max(c.t + dt, (now - c.startAt) / 1000);
      var target1 = new THREE.Vector3(-0.42, 1.9, -0.6);
      var target2 = new THREE.Vector3(0.42, 1.9, -0.6);
      this.comboStage.rune.rotation.z += dt * 1.2;
      this.comboStage.runeMat.opacity = 0.55 + Math.sin(this.time * 5) * 0.25;

      if (c.t < 0.85) {
        var k = easeOutCubic(c.t / 0.85);
        c.t1.group.position.lerpVectors(c.start1, target1, k);
        c.t2.group.position.lerpVectors(c.start2, target2, k);
        c.t1.group.rotation.y += dt * 4.2;
        c.t2.group.rotation.y -= dt * 4.2;
        var sc = lerp(c.t1.baseScale || 1, 0.65, k);
        c.t1.group.scale.setScalar(sc);
        c.t2.group.scale.setScalar(sc);
      } else if (!c.merged) {
        c.merged = true;
        c.t1.group.visible = false;
        c.t2.group.visible = false;
        if (c.t1.shadow) c.t1.shadow.visible = false;
        if (c.t2.shadow) c.t2.shadow.visible = false;
        this._flash(0xffeab0, 5, 0.8);
        this._burst(64, {
          x: 0, y: 1.9, z: -0.6,
          colors: [PAL.gold, PAL.white, PAL.cream, PAL.peach, PAL.lavender],
          speed: 4.0, grav: -0.8, life: 1.7, size: 0.28, glow: true
        });
        this._pulseRing(0, 1.9, -0.6, PAL.gold, { dur: 1.1, from: 0.2, to: 3.6 });
        this._pulseRing(0, 1.9, -0.6, PAL.white, { dur: 1.3, from: 0.1, to: 2.6 });
        this.castEffect(c.effectKey, { char: c.result });
        // 结果大字符文牌
        var plate = this._makeTile({ c: c.result, p: '' }, { showPinyin: false, highlight: true, big: true });
        if (plate.shadow) plate.shadow.visible = false;
        plate.group.position.set(0, 1.4, -0.6);
        plate.group.scale.setScalar(0.001);
        this.scene.add(plate.group);
        this.resultPlate = { tile: plate, t: 0 };
      }
      if (this.resultPlate) {
        var rp = this.resultPlate;
        rp.t = Math.max(rp.t + dt, c.t - 0.85);
        var rise = easeOutBack(rp.t / 0.65);
        rp.tile.group.position.y = 1.4 + Math.min(1, rp.t / 0.65) * 1.35 + Math.sin(this.time * 2.5) * 0.06;
        rp.tile.group.rotation.y = Math.sin(this.time * 1.4) * 0.14;
        var s = 1.55 * clamp(rise, 0.001, 1.2);
        if (rp.t > 2.0) s *= Math.max(0.001, 1 - (rp.t - 2.0) / 0.55);
        rp.tile.group.scale.setScalar(s);
        if (rp.tile.faceMat) rp.tile.faceMat.emissiveIntensity = 1.6 + Math.sin(this.time * 7) * 0.2;
        if (rp.t > 2.55) {
          this._disposeTile(rp.tile);
          this.resultPlate = null;
        }
      }
      if (c.t >= 2.7) {
        this._finishCombo();
      }
    }

    /* ----------------------------------------------------------------------
     * 2.13 庆祝动画
     * -------------------------------------------------------------------- */
    showCelebration() {
      for (var i = 0; i < 5; i++) this.setAwakening(i, 1);
      this.setTotalAwakening(1);
      this.celebration = 20;
      this.weather.rainbow = 25;
      this.weather.sunBoost = 12;
      this.weather.rain = 0;
      this.weather.snow = 0;
      this.weather.wind = 0;
      this.weather.night = 0;
      this.weather.mist = 0;
      this.setWizardMood('cheer');
      this._flash(0xfff2c4, 4, 0.9);
      this._burst(70, {
        x: 0, y: 3.0, z: -1.5,
        colors: [PAL.gold, PAL.rose, PAL.sky, PAL.mint, PAL.lavender, PAL.peach, PAL.white],
        speed: 5.0, grav: -1.2, life: 2.2, size: 0.3, glow: true
      });
      this._addBurst(12, 0.8, function () {
        var fx = rand(-5, 5), fy = rand(3.5, 6.5), fz = rand(-5, -1);
        this._burst(34, {
          x: fx, y: fy, z: fz,
          colors: [PAL.gold, PAL.rose, PAL.aqua, PAL.lavender, PAL.mint],
          speed: 2.8, grav: -1.6, life: 1.4, size: 0.28, glow: true
        });
        this._addConfetti(6, fx, fy, fz);
        this._pulseRing(fx, fy, fz, pick([PAL.gold, PAL.rose, PAL.aqua]), { dur: 0.6, from: 0.1, to: 0.85 });
      }.bind(this));
      this._pulseRing(0, 1.4, -0.6, PAL.gold, { dur: 1.6, from: 0.3, to: 5.0, flat: true });
    }

    _addConfetti(count, x, y, z) {
      var mats = [this.M.rose, this.M.gold, this.M.sky, this.M.mint, this.M.lavender, this.M.peach, this.M.yellow];
      for (var i = 0; i < count; i++) {
        var m = new THREE.Mesh(this.G.box, mats[Math.floor(Math.random() * mats.length)]);
        m.scale.set(0.16, 0.42, 0.025);
        m.rotation.z = rand(0, Math.PI);
        this._addDynamic(this.zoneIndex, m, x + rand(-1.6, 1.6), y + rand(0, 1.5), z + rand(-1.2, 1.2), {
          scale: 1, kind: 'confetti', vy: rand(1.2, 2.4), life: 3.2, grow: 0.05
        });
      }
    }

    // 重置所有临时视觉状态，供游戏层重置进度调用
    resetVisuals() {
      this.cancelCombo();
      this._clearWeather();
      this.celebration = 0;
      this.wakeSweep = 0;
      this.rainbowSweep = 0;
      this.castTrailT = 0;
      this.flashT = 0;
      this.flashLight.intensity = 0;
      this.wizardMood = 'happy';
      this.wizard.castT = -1;
      this.wizard.cheerT = 0;
      this.wizard.thinkT = 0;
      this.pointer.down = false;
      this.pointer.dragged = false;
      this.yaw = 0;
      this.yawTarget = 0;
      for (var i = 0; i < this.zones.length; i++) {
        var dyn = this.zones[i].dynamic;
        for (var d = dyn.length - 1; d >= 0; d--) this._disposeDynamicEntry(dyn[d]);
        dyn.length = 0;
      }
    }

    /* ----------------------------------------------------------------------
     * 2.14 交互与自适应
     * -------------------------------------------------------------------- */
    _bindEvents() {
      var el = this.renderer.domElement;
      this._onPointerDown = function (e) {
        var p = this._localPointer(e);
        // 捕获指针，避免触摸抬手落在 HUD 上导致 pointer.down 卡住
        if (el.setPointerCapture) {
          try { el.setPointerCapture(e.pointerId); } catch (err) {}
        }
        this.pointer.down = true;
        this.pointer.dragged = false;
        this.pointer.x = p.x; this.pointer.y = p.y;
        this.pointer.sx = e.clientX; this.pointer.sy = e.clientY;
        this.pointer.st = performance.now();
      }.bind(this);
      this._onPointerMove = function (e) {
        var p = this._localPointer(e);
        this.parallaxX = clamp((p.x / this.width - 0.5) * 2, -1, 1);
        this.parallaxY = clamp((p.y / this.height - 0.5) * 2, -1, 1);
        if (this.pointer.down) {
          var dx = e.clientX - this.pointer.sx;
          var dy = e.clientY - this.pointer.sy;
          if (Math.abs(dx) + Math.abs(dy) > 8) this.pointer.dragged = true;
          if (this.pointer.dragged) {
            this.yawTarget = clamp(this.yawTarget + dx * 0.0022, -0.35, 0.35);
          }
          this.pointer.sx = e.clientX;
          this.pointer.sy = e.clientY;
        } else if (e.pointerType === 'mouse') {
          var hit = this._pick(e.clientX, e.clientY);
          for (var i = 0; i < this.choices.length; i++) this.choices[i].hover = false;
          if (hit) hit.hover = true;
          el.style.cursor = hit ? 'pointer' : 'grab';
        }
      }.bind(this);
      this._onPointerUp = function (e) {
        if (el.releasePointerCapture && e.pointerId !== undefined) {
          try { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
        }
        if (!this.pointer.down) return;
        var dt = performance.now() - this.pointer.st;
        var wasDrag = this.pointer.dragged;
        this.pointer.down = false;
        this.pointer.dragged = false;
        if (!wasDrag && dt < 800) {
          var hit = this._pick(e.clientX, e.clientY);
          if (hit) {
            var it = hit.item;
            this.pulseTile(hit.char);
            this.setWizardMood('happy');
            this._castWizardAnim(false);
            if (typeof this.onTileClick === 'function') this.onTileClick(it.c, it);
          }
        }
      }.bind(this);
      this._onPointerCancel = function () { this.pointer.down = false; this.pointer.dragged = false; }.bind(this);
      this._onLostCapture = function () { this.pointer.down = false; this.pointer.dragged = false; }.bind(this);
      this._onResize = this.resize.bind(this);

      el.addEventListener('pointerdown', this._onPointerDown, { passive: true });
      el.addEventListener('pointermove', this._onPointerMove, { passive: true });
      el.addEventListener('pointerup', this._onPointerUp, { passive: true });
      el.addEventListener('pointercancel', this._onPointerCancel, { passive: true });
      el.addEventListener('lostpointercapture', this._onLostCapture, { passive: true });
      window.addEventListener('resize', this._onResize);
      if (window.ResizeObserver) {
        this._ro = new window.ResizeObserver(this._onResize);
        this._ro.observe(this.container);
      }
    }

    _localPointer(e) {
      var rect = this.renderer.domElement.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height };
    }

    _pick(clientX, clientY) {
      if (!this.choices.length) return null;
      var rect = this.renderer.domElement.getBoundingClientRect();
      this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.ndc, this.camera);
      this.scene.updateMatrixWorld(true);
      var targets = [];
      for (var i = 0; i < this.choices.length; i++) targets.push(this.choices[i].hit);
      var hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length) return hits[0].object.userData.tile || null;
      return null;
    }

    resize() {
      if (this.disposed) return;
      var w = Math.max(1, this.container.clientWidth || window.innerWidth);
      var h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.width = w; this.height = h;
      var a = w / h;
      var fov = 45, dist = 13.4, hy = 6.5, ty = 1.4;
      if (a < 1.3) {
        // 竖屏：dist 15.2 / fov 54 / tileScale 0.95，避免上方空天与过小符文
        var k = clamp((1.3 - a) / 0.55, 0, 1);
        fov = lerp(45, 54, k);
        dist = lerp(13.4, 15.2, k);
        hy = lerp(6.5, 5.3, k);
        ty = lerp(1.4, 1.72, k);
      } else if (a > 1.85) {
        var k2 = clamp((a - 1.85) / 0.5, 0, 1);
        dist = 13.4 - k2 * 0.8;
        hy = 6.5 - k2 * 0.2;
      }
      this.camera.fov = fov;
      this.camera.aspect = a;
      this.camBase.set(0, hy, dist);
      this.camTarget.set(0, ty, -0.2);
      this.camera.updateProjectionMatrix();
      this.tileScale = a < 1.3 ? lerp(1.0, 0.95, clamp((1.3 - a) / 0.55, 0, 1)) : clamp(0.78 + a * 0.14, 0.82, 1.0);
      if (this.wizard) this.wizard.group.position.x = a < 1.15 ? -2.70 : -3.05;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      var pr = this.renderer.getPixelRatio();
      this.pools.soft.mat.uniforms.uPR.value = pr;
      this.pools.glow.mat.uniforms.uPR.value = pr;
      this._layoutTiles();
      this._updateCamera(1);
    }

    _updateCamera(dt) {
      this.yaw += (this.yawTarget - this.yaw) * Math.min(1, dt * 7);
      var yaw = clamp(this.yaw + this.parallaxX * 0.045, -0.38, 0.38);
      // 唤醒时相机轻微推近 0.6
      var dz = this.camBase.z - 0.6 * this.zones[this.zoneIndex].awake;
      var ox = Math.sin(yaw) * dz;
      var oz = Math.cos(yaw) * dz;
      this.camera.position.set(
        this.camTarget.x + ox + this.parallaxX * 0.1,
        this.camBase.y + this.parallaxY * 0.08,
        this.camTarget.z + oz
      );
      this.camera.lookAt(
        this.camTarget.x + this.parallaxX * 0.12,
        this.camTarget.y + this.parallaxY * 0.06,
        this.camTarget.z
      );
    }

    /* ----------------------------------------------------------------------
     * 2.15 主循环与释放
     * -------------------------------------------------------------------- */
    _loop(now) {
      if (this.disposed) return;
      this._raf = requestAnimationFrame(this._loopBound);
      var dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrame) / 1000));
      this._lastFrame = now;
      this.time += dt;

      this._updateCamera(dt);
      this._updateZones(dt);
      this._updateWeather(dt);
      this._updateAtmosphere(dt);
      this._updateWizard(dt);
      this._updateTiles(dt);
      this._updateDynamics(dt);
      this._updateRingsBeams(dt);
      this._updateCombo(dt);
      this._updateParticles(dt);

      this.renderer.render(this.scene, this.camera);
    }

    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      cancelAnimationFrame(this._raf);
      var el = this.renderer.domElement;
      el.removeEventListener('pointerdown', this._onPointerDown);
      el.removeEventListener('pointermove', this._onPointerMove);
      el.removeEventListener('pointerup', this._onPointerUp);
      el.removeEventListener('pointercancel', this._onPointerCancel);
      el.removeEventListener('lostpointercapture', this._onLostCapture);
      window.removeEventListener('resize', this._onResize);
      if (this._ro) this._ro.disconnect();
      this.cancelCombo();
      this.clearChoices();
      if (this.resultPlate) this._disposeTile(this.resultPlate.tile);
      var self = this;
      var sharedGeo = Object.keys(this.G).map(function (k) { return self.G[k]; });
      var sharedMat = Object.keys(this.M).map(function (k) { return self.M[k]; });
      this.scene.traverse(function (o) {
        if (o.geometry && sharedGeo.indexOf(o.geometry) < 0) o.geometry.dispose();
        if (o.material) {
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (m) {
            if (m.map) m.map.dispose();
            if (sharedMat.indexOf(m) < 0) m.dispose();
          });
        }
      });
      Object.keys(this.G).forEach(function (k) { this.G[k].dispose(); }, this);
      Object.keys(this.M).forEach(function (k) { this.M[k].dispose(); }, this);
      this.renderer.dispose();
      if (el.parentNode) el.parentNode.removeChild(el);
    }
  };
})();
