/* 汉字魔法森林 · 游戏主逻辑
 * 模块：AudioManager / State / Quiz / Combo / Collection / UI / bootstrap
 * 仅向 window 暴露 __GAME__ 调试对象（其余依赖由外部脚本提供）
 */
(function () {
  'use strict';

  const DATA = Array.isArray(window.HANZI_DATA) ? window.HANZI_DATA : [];
  const RECIPES = Array.isArray(window.HANZI_RECIPES) ? window.HANZI_RECIPES : [];
  const CHAR_AUDIO = window.HANZI_AUDIO || {};
  const VOICE_AUDIO = window.HANZI_VOICE || {};
  // 仅提供自然中文音色，不包含趣味/卡通音色
  const VOICE_INFO = [
    { key: 'tingting', name: '婷婷', region: '普通话 · 中国大陆', lang: 'zh-CN', tag: '默认', initial: '婷' },
    { key: 'meijia', name: '美佳', region: '国语 · 中国台湾', lang: 'zh-TW', tag: '自然', initial: '美' },
    { key: 'sinji', name: '善怡', region: '粤语 · 中国香港', lang: 'zh-HK', tag: '自然', initial: '善' }
  ];
  const VOICE_SET_MAP = window.HANZI_AUDIO_SETS || {};
  const VOICE_PREVIEW_MAP = window.HANZI_VOICE_PREVIEWS || {};
  const DEFAULT_VOICE = 'tingting';
  const BY_CHAR = new Map();
  const ZONE_CHARS = [[], [], [], [], []];
  DATA.forEach(function (item) {
    BY_CHAR.set(item.c, item);
    if (item.t >= 0 && item.t <= 4) ZONE_CHARS[item.t].push(item);
  });

  const ZONES = [
    { name: '云朵天空城', short: '天空城', icon: 'ico-cloud', color: '#63c5ff' },
    { name: '精灵树木林', short: '树木林', icon: 'ico-tree', color: '#5bd6a0' },
    { name: '清泉山水谷', short: '山水谷', icon: 'ico-drop', color: '#54d0e6' },
    { name: '奇趣动物村', short: '动物村', icon: 'ico-bunny', color: '#ffa878' },
    { name: '星月魔法殿', short: '魔法殿', icon: 'ico-sparkle', color: '#b497ff' }
  ];
  // 每区需认识 20 个本区唯一汉字才完全苏醒（5 区共 100 字 ≈ 100% 苏醒）
  const ZONE_TARGET = 20;
  const AUDIO_CACHE_LIMIT = 32;
  const SAVE_KEY = 'hanzi-magic-forest-v1';
  const VOICE_FALLBACK = {
    welcome: '欢迎来到汉字魔法森林',
    listen: '听一听，找一找',
    great: '太棒了',
    try: '再听一次，试试看',
    combo: '合字魔法成功啦',
    zone: '来到新的魔法区域',
    victory: '森林苏醒啦，你真棒',
    hint: '小提示来啦'
  };
  const PREVIEW_FALLBACK_TEXT = '雨，下雨。木，木头。林，树林。';
  const GUIDE_STEPS = [
    {
      title: '听一听，找汉字',
      text: '仔细听读音，点出发光的汉字石，就能唤醒森林！',
      art: '<span class="g-speaker"><svg class="ico"><use href="#ico-speaker"/></svg></span>' +
           '<span class="g-stone">云</span><span class="g-stone true">雨</span><span class="g-stone">雪</span>',
      next: '下一步', skip: '跳过'
    },
    {
      title: '答错也没关系',
      text: '点「再听一次」可以重听，点「提示」会给你小线索，慢慢来～',
      art: '<span class="g-speaker"><svg class="ico"><use href="#ico-hint"/></svg></span>' +
           '<span class="g-stone">风</span><span class="g-stone true">雨</span><span class="g-stone">雷</span>',
      next: '下一步', skip: '跳过'
    },
    {
      title: '试试合字魔法',
      text: '两个汉字抱在一起会变出新字！先试试 木 + 木 = 林 吧',
      art: '<span class="g-stone">木</span><span class="g-plus">+</span>' +
           '<span class="g-stone">木</span><span class="g-eq">=</span>' +
           '<span class="g-stone true g-result">林</span>',
      next: '马上试试', skip: '知道啦'
    }
  ];

  function $(id) { return document.getElementById(id); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function svgIcon(id, cls) {
    return '<svg class="ico ' + (cls || '') + '"><use href="#' + id + '"/></svg>';
  }
  function safeCall(fn) {
    try { return fn(); } catch (e) { if (window.console) console.warn('[汉字魔法森林]', e); }
    return undefined;
  }
  function normalizeAudioUri(src) {
    return typeof src === 'string' ? src.replace(/^data:audio\/mp3;/i, 'data:audio/mpeg;') : src;
  }
  function firstInitial(pinyin) {
    return pinyin ? pinyin.trim().charAt(0) : '';
  }

  /* ==================== AudioManager ==================== */
  const AudioManager = {
    ctx: null,
    unlocked: false,
    cache: new Map(),          // 统一 LRU 缓存，上限 32（单字 + 语音共用）
    active: null,              // 当前正在发声的 Audio 元素（互斥）
    serial: 0,                 // 互斥令牌，避免旧 onended 串台
    playTimer: null,
    voice: DEFAULT_VOICE,      // 当前朗读音色（仅自然中文音色）
    previewKey: null,          // 正在试听的音色 key

    getCharSrc: function (char) {
      const set = VOICE_SET_MAP[this.voice];
      return (set && set.chars && set.chars[char]) || CHAR_AUDIO[char];
    },
    getVoiceSrc: function (key) {
      const set = VOICE_SET_MAP[this.voice];
      return (set && set.voices && set.voices[key]) || VOICE_AUDIO[key];
    },
    currentVoiceInfo: function () {
      return VOICE_INFO.find(function (v) { return v.key === AudioManager.voice; }) || VOICE_INFO[0];
    },
    setVoice: function (key) {
      const valid = VOICE_INFO.some(function (v) { return v.key === key; });
      this.voice = valid ? key : DEFAULT_VOICE;
      this.stopActive(true);
      this.previewKey = null;
      // 切换音色后清空缓存，避免旧音色残留
      this.cache.forEach(function (audio) {
        safeCall(function () {
          audio.onended = null;
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        });
      });
      this.cache.clear();
    },
    playPreview: function (key, onDone) {
      const src = VOICE_PREVIEW_MAP[key];
      if (!src) { if (typeof onDone === 'function') onDone(); return null; }
      this.previewKey = key;
      const self = this;
      return this._play(src, 'preview:' + key, PREVIEW_FALLBACK_TEXT, function () {
        if (self.previewKey === key) self.previewKey = null;
        if (typeof onDone === 'function') onDone();
      });
    },
    stopPreview: function () {
      if (!this.previewKey) return;
      this.previewKey = null;
      this.stopActive(true);
    },
    silentUri: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAIAQB8AAAB9AAAcABAAZGF0YQAAAAA=',

    ensureCtx: function () {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) { try { this.ctx = new AC(); } catch (e) { this.ctx = null; } }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        const p = safeCall(function () { return this.ctx.resume(); }.bind(this));
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      return this.ctx;
    },

    /** 必须在用户手势（开始冒险按钮）里调用，解锁 iOS Safari 音频 */
    unlock: function () {
      this.ensureCtx();
      if (this.unlocked) return;
      const silent = new Audio(this.silentUri);
      silent.volume = 0.001;
      const p = safeCall(function () { return silent.play(); });
      if (p && typeof p.catch === 'function') p.catch(function () {});
      if (this.ctx) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        gain.gain.value = 0.0001;
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(); osc.stop(this.ctx.currentTime + 0.02);
      }
      this.unlocked = true;
    },

    getAudio: function (src, key) {
      src = normalizeAudioUri(src);
      if (!src || src.indexOf('data:audio/') !== 0) return null;
      let audio = this.cache.get(key);
      if (audio) {
        // LRU 命中：移到队尾
        this.cache.delete(key);
        this.cache.set(key, audio);
        return audio;
      }
      audio = new Audio();
      audio.preload = 'auto';
      audio.src = src;
      audio.setAttribute('playsinline', '');
      this.cache.set(key, audio);
      while (this.cache.size > AUDIO_CACHE_LIMIT) {
        const oldest = this.cache.keys().next().value;
        const old = this.cache.get(oldest);
        safeCall(function () {
          old.pause();
          old.onended = null;
          old.removeAttribute('src');
          old.load();
        });
        this.cache.delete(oldest);
      }
      return audio;
    },

    stopActive: function (bump) {
      if (bump !== false) this.serial++;
      clearTimeout(this.playTimer);
      this.playTimer = null;
      if (this.active) {
        safeCall(function () { this.active.onended = null; this.active.pause(); }.bind(this));
        this.active = null;
      }
      safeCall(function () {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
      });
    },

    /** 互斥播放：playChar / playVoice 共用同一条发声通道；读完回调 onDone */
    _play: function (src, key, fallbackText, onDone) {
      this.stopActive(true);
      const serial = this.serial;
      let audio = null;
      const finish = function () {
        if (serial !== AudioManager.serial) return;
        clearTimeout(AudioManager.playTimer);
        AudioManager.playTimer = null;
        AudioManager.active = null;
        if (typeof onDone === 'function') onDone();
      };
      audio = this.getAudio(src, key);
      if (audio && !State.muted) {
        this.active = audio;
        try { audio.currentTime = 0; } catch (e) { /* Safari metadata 未就绪时忽略 */ }
        audio.volume = 1;
        audio.onended = finish;
        const p = safeCall(function () { return audio.play(); });
        if (p && typeof p.catch === 'function') {
          p.catch(function () {
            if (serial !== AudioManager.serial) return;
            AudioManager.speakFallback(fallbackText);
            AudioManager.playTimer = setTimeout(finish, 700);
          });
        }
        // onended 异常时的兜底，避免顺序链卡死
        this.playTimer = setTimeout(finish, 8000);
      } else {
        this.speakFallback(fallbackText);
        this.playTimer = setTimeout(finish, State.muted ? 0 : 700);
      }
      return serial;
    },

    playChar: function (char, onDone) {
      const item = BY_CHAR.get(char);
      if (!item) { if (typeof onDone === 'function') onDone(); return null; }
      this.previewKey = null;
      return this._play(this.getCharSrc(char), 'c:' + this.voice + ':' + char, item.c, onDone);
    },

    playVoice: function (key, onDone) {
      this.previewKey = null;
      return this._play(this.getVoiceSrc(key), 'v:' + this.voice + ':' + key, VOICE_FALLBACK[key] || '', onDone);
    },

    speakFallback: function (text) {
      if (!text || State.muted || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = this.currentVoiceInfo().lang;
        u.rate = 0.92;
        u.pitch = 1.12;
        window.speechSynthesis.speak(u);
      } catch (e) { /* 忽略不支持语音合成的环境 */ }
    },

    tone: function (freq, dur, opts) {
      if (State.muted) return;
      const ctx = this.ensureCtx();
      if (!ctx) return;
      opts = opts || {};
      const t0 = ctx.currentTime + (opts.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
      const peak = opts.gain == null ? 0.11 : opts.gain;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    },

    noise: function (dur, opts) {
      if (State.muted) return;
      const ctx = this.ensureCtx();
      if (!ctx) return;
      opts = opts || {};
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = opts.type || 'bandpass';
      filter.frequency.value = opts.freq || 1400;
      filter.Q.value = opts.q || 0.8;
      const gain = ctx.createGain();
      const t0 = ctx.currentTime + (opts.delay || 0);
      const peak = opts.gain == null ? 0.05 : opts.gain;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.06, dur / 3));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start(t0); src.stop(t0 + dur + 0.02);
    },

    playEffect: function (name) {
      if (State.muted) return;
      switch (name) {
        case 'click':
          this.tone(620, 0.08, { gain: 0.07, slideTo: 820 });
          break;
        case 'ding':
          this.tone(880, 0.18, { gain: 0.09 });
          this.tone(1318, 0.26, { gain: 0.08, delay: 0.09 });
          break;
        case 'success':
          [523, 659, 784, 1046].forEach(function (f, i) {
            AudioManager.tone(f, 0.24, { gain: 0.1, delay: i * 0.075, type: 'triangle' });
          });
          [1568, 2093].forEach(function (f, i) {
            AudioManager.tone(f, 0.3, { gain: 0.045, delay: 0.22 + i * 0.08, type: 'sine' });
          });
          break;
        case 'sparkle':
          [1175, 1568, 2093].forEach(function (f, i) {
            AudioManager.tone(f, 0.2, { gain: 0.05, delay: i * 0.06 });
          });
          break;
        case 'page':
          this.noise(0.16, { freq: 1800, gain: 0.045, type: 'highpass' });
          this.tone(520, 0.09, { gain: 0.04, slideTo: 660 });
          break;
        case 'wrong':
          this.tone(330, 0.16, { gain: 0.055, slideTo: 262, type: 'sine' });
          this.tone(262, 0.18, { gain: 0.045, delay: 0.13, type: 'sine' });
          break;
        case 'rain':
          this.noise(1.1, { freq: 2200, gain: 0.032, type: 'bandpass' });
          this.tone(1046, 0.32, { gain: 0.04, delay: 0.05 });
          break;
        case 'combo':
          [440, 554, 659, 880, 1108, 1318, 1760].forEach(function (f, i) {
            AudioManager.tone(f, 0.32, { gain: 0.085, delay: i * 0.065, type: 'triangle' });
          });
          this.noise(0.6, { freq: 2600, gain: 0.035, delay: 0.15, type: 'highpass' });
          break;
        case 'victory':
          [523, 659, 784, 1046, 1318, 1568].forEach(function (f, i) {
            AudioManager.tone(f, 0.5, { gain: 0.1, delay: i * 0.1, type: 'triangle' });
          });
          break;
        default:
          break;
      }
    }
  };

  /* ==================== State ==================== */
  // 启动时探测 localStorage（iPad Safari file:// 等场景可能禁用）
  const STORAGE_OK = (function () {
    try {
      const k = '__hanzi_forest_probe__';
      window.localStorage.setItem(k, '1');
      const ok = window.localStorage.getItem(k) === '1';
      window.localStorage.removeItem(k);
      return ok;
    } catch (e) { return false; }
  })();

  const State = {
    learned: [],
    stars: 0,
    zone: 0,
    zoneRounds: [0, 0, 0, 0, 0], // 由 learned 派生（兼容调试接口），不再作为进度源
    combos: [],
    muted: false,
    voice: DEFAULT_VOICE,   // 朗读音色偏好（与学习进度独立保存）
    guideSeen: false,
    taskWoodCombo: false,
    celebrated: false,
    victoryShownOnce: false,
    started: false,
    storageOk: STORAGE_OK,

    load: function () {
      if (!this.storageOk) return;
      try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (!raw) return;
        const d = JSON.parse(raw);
        if (!d || typeof d !== 'object') return;
        if (Array.isArray(d.learned)) {
          const set = new Set();
          d.learned.forEach(function (c) { if (BY_CHAR.has(c)) set.add(c); });
          this.learned = Array.from(set);
        }
        this.stars = Math.max(0, Number(d.stars) || 0);
        this.zone = clamp(Number(d.zone) || 0, 0, 4);
        if (Array.isArray(d.combos)) this.combos = d.combos.slice(0, 200);
        this.muted = !!d.muted;
        this.voice = VOICE_INFO.some(function (v) { return v.key === d.voice; }) ? d.voice : DEFAULT_VOICE;
        this.guideSeen = !!d.guideSeen;
        this.taskWoodCombo = !!d.taskWoodCombo;
        this.celebrated = !!d.celebrated;
        this.victoryShownOnce = !!d.victoryShownOnce || !!d.celebrated;
        this.recomputeZoneRounds();
      } catch (e) { /* 存档损坏则使用默认值 */ }
    },

    save: function () {
      this.recomputeZoneRounds();
      if (!this.storageOk) return;
      try {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify({
          learned: this.learned,
          stars: this.stars,
          zone: this.zone,
          zoneRounds: this.zoneRounds,
          combos: this.combos,
          muted: this.muted,
          voice: this.voice,
          guideSeen: this.guideSeen,
          taskWoodCombo: this.taskWoodCombo,
          celebrated: this.celebrated,
          victoryShownOnce: this.victoryShownOnce
        }));
      } catch (e) { /* 存储不可用时降级为内存态 */ }
    },

    reset: function () {
      this.learned = [];
      this.stars = 0;
      this.zone = 0;
      this.zoneRounds = [0, 0, 0, 0, 0];
      this.combos = [];
      this.taskWoodCombo = false;
      this.celebrated = false;
      this.victoryShownOnce = false;
      this.started = true;
      this.save();
    },

    learnedSet: function () { return new Set(this.learned); },

    addLearned: function (chars) {
      const set = this.learnedSet();
      let added = 0;
      (Array.isArray(chars) ? chars : [chars]).forEach(function (c) {
        if (BY_CHAR.has(c) && !set.has(c)) { set.add(c); added++; }
      });
      this.learned = Array.from(set);
      if (added) this.recomputeZoneRounds();
      return added;
    },

    /** 统计某主题区已认识的唯一字数 */
    zoneLearnedCount: function (z) {
      const count = [0, 0, 0, 0, 0];
      for (let i = 0; i < this.learned.length; i++) {
        const item = BY_CHAR.get(this.learned[i]);
        if (item && item.t >= 0 && item.t <= 4) count[item.t]++;
      }
      return z == null ? count : count[clamp(z, 0, 4)];
    },

    recomputeZoneRounds: function () {
      const counts = this.zoneLearnedCount();
      for (let z = 0; z < 5; z++) this.zoneRounds[z] = Math.min(ZONE_TARGET, counts[z]);
    },

    /** 唤醒度严格按「本区唯一已认识字数 / 20」计算，重复答题/合字不再推进 */
    zoneRatio: function (z) {
      return clamp(this.zoneLearnedCount(z) / ZONE_TARGET, 0, 1);
    },

    zoneStars: function (z) {
      const r = this.zoneRatio(z);
      return r <= 0 ? 0 : clamp(Math.ceil(r * 3), 1, 3);
    },

    totalRatio: function () {
      let sum = 0;
      for (let z = 0; z < 5; z++) sum += this.zoneRatio(z);
      return sum / 5;
    },

    /** 同步 MagicWorld 的唤醒度；返回是否达到 100%（不负责弹窗，弹窗由 Game.checkVictory 一次性控制） */
    syncWorld: function (world) {
      if (!world) return false;
      for (let z = 0; z < 5; z++) {
        safeCall(function () { world.setAwakening(z, State.zoneRatio(z)); });
      }
      const total = this.totalRatio();
      safeCall(function () { world.setTotalAwakening(total); });
      return total >= 1;
    }
  };

  /* ==================== Game 侧世界动画取消/视觉重置兜底 ==================== */
  function cancelWorldCombo(world) {
    if (!world) return;
    if (typeof world.cancelCombo === 'function') {
      safeCall(function () { world.cancelCombo(); });
      return;
    }
    // 世界模块未提供 cancelCombo 时的安全清理（兼容当前 world.js）
    if (world.combo) {
      const c = world.combo;
      world.combo = null;
      if (typeof c.resolve === 'function') safeCall(c.resolve);
      if (Array.isArray(c.temp)) {
        c.temp.forEach(function (t) { safeCall(function () { world._disposeTile(t); }); });
      }
      [c.t1, c.t2].forEach(function (t, i) {
        if (!t) return;
        if (world.choices && world.choices.indexOf(t) >= 0) {
          t.group.visible = true;
          t.group.rotation.y = 0;
          const start = i === 0 ? c.start1 : c.start2;
          if (start) t.group.position.copy(start);
        } else {
          safeCall(function () { world._disposeTile(t); });
        }
      });
      if (world.comboStage && world.comboStage.group) world.comboStage.group.visible = false;
    }
    if (world.resultPlate) {
      safeCall(function () { world._disposeTile(world.resultPlate.tile); });
      world.resultPlate = null;
    }
  }

  function resetWorldVisuals(world) {
    if (!world) return;
    if (typeof world.resetVisuals === 'function') {
      safeCall(function () { world.resetVisuals(); });
      return;
    }
    cancelWorldCombo(world);
    safeCall(function () { world.clearChoices(); });
    world.celebration = 0;
    if (world.weather) {
      world.weather.rain = 0;
      world.weather.snow = 0;
      world.weather.wind = 0;
      world.weather.sunBoost = 0;
      world.weather.night = 0;
      world.weather.rainbow = 0;
      world.weather.mist = 0;
    }
    if (world.globalRainbow && world.globalRainbow.group) world.globalRainbow.group.visible = false;
    for (let z = 0; z < 5; z++) safeCall(function () { world.setAwakening(z, 0); });
    safeCall(function () { world.setTotalAwakening(0); });
    safeCall(function () { world.setWizardMood && world.setWizardMood('happy'); });
  }

  /* ==================== UI ==================== */
  const UI = {
    feedbackTimer: null,
    toastTimer: null,
    wrongBannerTimer: null,
    speakingTimer: null,
    guideStep: 0,
    collectionTab: 0,
    world: null,
    lastFeedbackChar: null,
    lastComboChar: null,
    MODALS: [
      'welcome-overlay', 'guide-overlay', 'combo-overlay', 'recipe-overlay',
      'collection-overlay', 'voice-overlay', 'confirm-overlay', 'victory-overlay'
    ],

    init: function (world) {
      this.world = world;
      this.buildZoneBar();
      this.buildCollectionTabs();
      this.bindEvents();
      this.refreshAll();
    },

    buildZoneBar: function () {
      const bar = $('zone-bar');
      bar.innerHTML = '';
      ZONES.forEach(function (zone, z) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'zone-badge';
        btn.dataset.zone = String(z);
        btn.title = zone.name;
        btn.setAttribute('aria-label', zone.name);
        btn.innerHTML =
          '<span class="badge-icon" style="background:' + zone.color + '">' + svgIcon(zone.icon) + '</span>' +
          '<span class="badge-name">' + zone.short + '</span>' +
          '<span class="badge-stars"></span>';
        btn.addEventListener('click', function () { Game.switchZone(z); });
        bar.appendChild(btn);
      });
    },

    buildCollectionTabs: function () {
      const tabs = $('collection-tabs');
      tabs.innerHTML = '';
      ZONES.forEach(function (zone, z) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'collection-tab';
        btn.dataset.tab = String(z);
        btn.textContent = zone.short;
        btn.addEventListener('click', function () {
          UI.collectionTab = z;
          UI.renderCollection();
          $('collection-grid').scrollTop = 0;
          AudioManager.playEffect('click');
        });
        tabs.appendChild(btn);
      });
    },

    refreshAll: function () {
      const z = State.zone;
      $('app').className = 'theme-' + z + (this.anyModalOpen() ? ' has-overlay' : '');
      $('zone-name-chip').textContent = ZONES[z].name;
      $('star-count').textContent = String(State.stars);
      const pct = Math.round(State.totalRatio() * 100);
      $('forest-percent').textContent = pct + '%';
      $('forest-progress-fill').style.width = (State.totalRatio() * 100).toFixed(1) + '%';
      $('btn-mute').classList.toggle('is-muted', State.muted);
      $('btn-mute').setAttribute('aria-pressed', String(State.muted));
      $('btn-mute').title = State.muted ? '打开声音' : '安静模式';
      $('btn-mute').innerHTML = svgIcon(State.muted ? 'ico-mute' : 'ico-speaker');
      const activeVoice = AudioManager.currentVoiceInfo();
      $('btn-voice').classList.toggle('has-custom-voice', State.voice !== DEFAULT_VOICE);
      $('btn-voice').setAttribute('aria-label', '选择朗读音色，当前：' + activeVoice.name);
      $('btn-voice').title = '朗读音色：' + activeVoice.name + '（' + activeVoice.region + '）';
      const welcomeLabel = $('welcome-voice-label');
      if (welcomeLabel) welcomeLabel.textContent = '朗读音色：' + activeVoice.name + ' · 试听 / 更换';

      const badges = $('zone-bar').children;
      for (let i = 0; i < badges.length; i++) {
        const badge = badges[i];
        const stars = State.zoneStars(i);
        badge.classList.toggle('active', i === z);
        badge.classList.toggle('complete', State.zoneRatio(i) >= 1);
        let html = '';
        for (let s = 0; s < 3; s++) html += svgIcon('ico-star', s < stars ? 'lit' : '');
        badge.querySelector('.badge-stars').innerHTML = html;
      }
      const tabs = $('collection-tabs').children;
      for (let i = 0; i < tabs.length; i++) tabs[i].classList.toggle('active', i === UI.collectionTab);
      this.syncOverlayState();
    },

    /** 新手任务横幅在完成首次合字或首次答对后自动收起，不常驻 */
    showNewbieTask: function () {
      return State.started && !State.taskWoodCombo && State.learned.length === 0;
    },

    /** 统一同步遮罩状态：任何遮罩开关都走这里 */
    syncOverlayState: function () {
      const open = this.anyModalOpen();
      $('app').classList.toggle('has-overlay', open);
      $('newbie-task').hidden = !(this.showNewbieTask() && !open);
      const a11y = $('a11y-choices');
      if (a11y) a11y.hidden = open;
      // 遮罩关闭后再补上被暂停的出题
      if (!open && Quiz && Quiz.pendingStart) {
        Quiz.pendingStart = false;
        setTimeout(function () {
          if (!UI.anyModalOpen() && State.started) Quiz.start();
        }, 0);
      }
    },

    setOverlayHidden: function (id, hidden) {
      if (!hidden) {
        Quiz.cancelPending();
        Combo.cancelPending();
      }
      $(id).hidden = !!hidden;
      this.syncOverlayState();
    },

    /** 所有打开弹窗的入口都先取消答题/合字的待执行回调 */
    showOverlay: function (id) {
      Quiz.cancelPending();
      Combo.cancelPending();
      this.MODALS.forEach(function (k) { $(k).hidden = (k !== id); });
      this.syncOverlayState();
    },

    /** 关闭所有弹窗（不取消待执行回调，由调用方显式管理） */
    hideOverlay: function (id) {
      if (id) $(id).hidden = true;
      else this.MODALS.forEach(function (k) { $(k).hidden = true; });
      this.syncOverlayState();
    },

    anyModalOpen: function () {
      return this.MODALS.some(function (k) { return !$(k).hidden; });
    },

    setHintReveal: function (text) {
      const el = $('hint-reveal');
      el.hidden = !text;
      if (text) el.textContent = text;
    },

    setPrompt: function (text) { $('quiz-prompt').textContent = text; },

    /** 「再听一次」按钮上的可见声波动画 */
    pulseReplayWave: function (ms) {
      const btn = $('btn-replay');
      if (!btn) return;
      clearTimeout(this.speakingTimer);
      btn.classList.remove('is-speaking');
      void btn.offsetWidth;
      btn.classList.add('is-speaking');
      this.speakingTimer = setTimeout(function () {
        btn.classList.remove('is-speaking');
        UI.speakingTimer = null;
      }, ms || 900);
    },

    shake: function (id) {
      const el = $(id);
      if (!el) return;
      el.classList.remove('gentle-shake');
      void el.offsetWidth;
      el.classList.add('gentle-shake');
      setTimeout(function () { el.classList.remove('gentle-shake'); }, 450);
    },

    spawnParticles: function (container) {
      container.innerHTML = '';
      const colors = ['#ffd166', '#ff9a76', '#7be5b3', '#7bc8ff', '#c49bff'];
      for (let i = 0; i < 14; i++) {
        const p = document.createElement('span');
        p.className = 'particle-star';
        p.innerHTML = svgIcon('ico-star');
        const angle = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
        const dist = 95 + Math.random() * 120;
        p.style.setProperty('--tx', Math.round(Math.cos(angle) * dist) + 'px');
        p.style.setProperty('--ty', Math.round(Math.sin(angle) * dist) + 'px');
        p.style.setProperty('--sz', (16 + Math.round(Math.random() * 18)) + 'px');
        p.style.setProperty('--col', colors[i % colors.length]);
        p.style.setProperty('--delay', (Math.random() * 0.14).toFixed(2) + 's');
        p.style.setProperty('--dur', (0.85 + Math.random() * 0.45).toFixed(2) + 's');
        p.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 320) + 'deg');
        container.appendChild(p);
      }
    },

    showFeedback: function (item, duration, withStars) {
      clearTimeout(this.feedbackTimer);
      clearTimeout(this.feedbackDismissTimer);
      this.feedbackTimer = null;
      this.feedbackDismissTimer = null;
      $('center-feedback').classList.remove('is-leaving');
      this.lastFeedbackChar = item.c;
      $('fb-char').textContent = item.c;
      $('fb-pinyin').textContent = item.p || '';
      $('fb-word').textContent = item.w || '';
      $('fb-desc').textContent = item.d || '';
      $('fb-stars').textContent = withStars === false ? '' : '★ ★ ★';
      this.spawnParticles($('star-particles'));
      const card = $('center-feedback');
      card.hidden = false;
      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';
      const self = this;
      this.feedbackTimer = setTimeout(function () { self.hideFeedback(); }, duration || 1600);
    },

    hideFeedback: function () {
      clearTimeout(this.feedbackTimer);
      clearTimeout(this.feedbackDismissTimer);
      this.feedbackTimer = null;
      this.feedbackDismissTimer = null;
      const card = $('center-feedback');
      card.classList.remove('is-leaving');
      card.hidden = true;
    },

    /** 反馈卡先播放退场动画并彻底隐藏，再回调；用于保证下一题读音晚于题卡消失 */
    dismissFeedback: function (onDone) {
      const card = $('center-feedback');
      if (card.hidden) { if (typeof onDone === 'function') onDone(); return; }
      clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
      clearTimeout(this.feedbackDismissTimer);
      card.classList.add('is-leaving');
      const self = this;
      this.feedbackDismissTimer = setTimeout(function () {
        self.feedbackDismissTimer = null;
        self.hideFeedback();
        if (typeof onDone === 'function') onDone();
      }, 320);
    },

    /** 合字庆祝卡片：显示与隐藏由 world.playCombo 的 Promise 驱动 */
    showComboCelebration: function (a, b, result, desc, info) {
      this.lastComboChar = result;
      $('combo-equation').textContent = a + ' + ' + b + ' = ' + result;
      $('combo-pinyin').textContent = (info && info.p) ? info.p : '';
      $('combo-word').textContent = (info && info.w) ? ('组词：' + info.w) : '';
      $('combo-result-desc').textContent = desc || (info && info.d) || '两个汉字抱在一起，变出魔法啦！';
      this.spawnParticles($('star-particles-combo'));
      const el = $('combo-celebration');
      const card = el.querySelector('.combo-result-card');
      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';
      el.hidden = false;
      $('app').classList.add('celebrating');
      this.syncOverlayState();
    },

    hideComboCelebration: function () {
      $('combo-celebration').hidden = true;
      $('app').classList.remove('celebrating');
      this.syncOverlayState();
    },

    /** 答错时暂时收起新手横幅，让温和提示独占顶部 */
    suppressNewbie: function (ms) {
      clearTimeout(this.wrongBannerTimer);
      $('app').classList.add('wrong-feedback');
      const self = this;
      this.wrongBannerTimer = setTimeout(function () {
        $('app').classList.remove('wrong-feedback');
        self.wrongBannerTimer = null;
      }, ms || 1800);
    },

    clearNewbieSuppression: function () {
      clearTimeout(this.wrongBannerTimer);
      this.wrongBannerTimer = null;
      $('app').classList.remove('wrong-feedback');
    },

    toast: function (text, duration) {
      clearTimeout(this.toastTimer);
      const el = $('toast');
      el.textContent = text;
      el.hidden = false;
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
      const self = this;
      this.toastTimer = setTimeout(function () { el.hidden = true; self.toastTimer = null; }, duration || 2300);
    },

    showGuide: function (step) {
      this.guideStep = clamp(step || 0, 0, GUIDE_STEPS.length - 1);
      const s = GUIDE_STEPS[this.guideStep];
      $('guide-illustration').innerHTML = s.art;
      $('guide-title').textContent = s.title;
      $('guide-text').textContent = s.text;
      $('guide-next').textContent = s.next;
      $('guide-skip').textContent = s.skip;
      let dots = '';
      for (let i = 0; i < GUIDE_STEPS.length; i++) dots += '<span class="guide-dot' + (i === this.guideStep ? ' on' : '') + '"></span>';
      $('guide-dots').innerHTML = dots;
      this.showOverlay('guide-overlay');
    },

    showVictory: function () {
      $('victory-stats').textContent = '认识 ' + State.learned.length + ' 字 · 收集 ' + State.stars + ' 颗星星';
      this.showOverlay('victory-overlay');
    },

    renderCollection: function () {
      $('learned-count').textContent = '已认识 ' + State.learned.length + ' / ' + DATA.length + ' 字';
      $('combo-count').textContent = '合字 ' + State.combos.length + ' 次';
      const set = State.learnedSet();
      const zone = clamp(UI.collectionTab, 0, 4);
      const info = ZONES[zone];
      const list = ZONE_CHARS[zone];
      const grid = $('collection-grid');
      grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      list.forEach(function (item) {
        const known = set.has(item.c);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hanzi-card' + (known ? '' : ' unknown');
        btn.dataset.char = item.c;
        btn.style.setProperty('--card-soft', info.color + '26');
        btn.style.setProperty('--card-deep', info.color);
        btn.innerHTML = known
          ? '<span class="h-char">' + item.c + '</span><span class="h-pinyin">' + item.p + '</span><span class="h-word">' + item.w + '</span>'
          : '<span class="h-char">?</span>';
        btn.addEventListener('click', function () { Collection.tapChar(item.c); });
        frag.appendChild(btn);
      });
      grid.appendChild(frag);
      UI.refreshAll();
    },

    bindEvents: function () {
      $('btn-start').addEventListener('click', function () { Game.startAdventure(); });
      $('btn-replay').addEventListener('click', function () { Quiz.replay(); });
      $('btn-hint').addEventListener('click', function () { Quiz.hint(); });
      $('btn-skip').addEventListener('click', function () { Quiz.skip(); });
      $('btn-combo').addEventListener('click', function () { Combo.open(); });
      $('btn-collection').addEventListener('click', function () { Collection.open(); });
      $('btn-help').addEventListener('click', function () { Game.showGuide(0, true); });
      $('btn-voice').addEventListener('click', function () { VoiceSettings.open(); });
      $('btn-welcome-voice').addEventListener('click', function () { VoiceSettings.open(); });
      $('btn-voice-close').addEventListener('click', function () { VoiceSettings.close(); });
      $('btn-voice-done').addEventListener('click', function () { VoiceSettings.close(); });
      $('btn-voice-default').addEventListener('click', function () { VoiceSettings.resetDefault(); });
      $('btn-mute').addEventListener('click', function () {
        State.muted = !State.muted;
        if (State.muted) AudioManager.stopActive(true);
        else { AudioManager.unlock(); AudioManager.playEffect('ding'); }
        State.save();
        UI.refreshAll();
        UI.toast(State.muted ? '安静模式开启' : '声音打开啦');
      });
      $('btn-task-go').addEventListener('click', function () { Combo.open({ suggest: ['木', '木'] }); });

      // 奖励卡词语支持点击重读
      $('fb-word').addEventListener('click', function () {
        if (UI.lastFeedbackChar) {
          AudioManager.playChar(UI.lastFeedbackChar);
          UI.pulseReplayWave(900);
        }
      });
      $('combo-word').addEventListener('click', function () {
        if (UI.lastComboChar) {
          AudioManager.playChar(UI.lastComboChar);
          UI.pulseReplayWave(900);
        }
      });

      $('guide-next').addEventListener('click', function () {
        if (UI.guideStep < GUIDE_STEPS.length - 1) {
          AudioManager.playEffect('click');
          UI.showGuide(UI.guideStep + 1);
        } else {
          Game.finishGuide(true);
        }
      });
      $('guide-skip').addEventListener('click', function () { Game.finishGuide(false); });

      $('btn-combo-close').addEventListener('click', function () { Combo.close(); });
      $('btn-combo-clear').addEventListener('click', function () { Combo.clearSlots(); });
      $('btn-recipe-hint').addEventListener('click', function () { Combo.openRecipes(); });
      $('btn-recipe-close').addEventListener('click', function () { UI.hideOverlay('recipe-overlay'); });
      $('combo-slot-0').addEventListener('click', function () { Combo.clearSlot(0); });
      $('combo-slot-1').addEventListener('click', function () { Combo.clearSlot(1); });

      $('btn-collection-close').addEventListener('click', function () { Collection.close(); });
      $('btn-reset').addEventListener('click', function () {
        AudioManager.playEffect('click');
        UI.setOverlayHidden('confirm-overlay', false);
      });
      $('btn-confirm-no').addEventListener('click', function () { UI.hideOverlay('confirm-overlay'); });
      $('btn-confirm-yes').addEventListener('click', function () { Game.resetProgress(); });
      $('btn-victory-close').addEventListener('click', function () { UI.hideOverlay('victory-overlay'); });
      $('btn-storage-close').addEventListener('click', function () { $('storage-notice').hidden = true; });

      window.addEventListener('resize', function () { safeCall(function () { UI.world && UI.world.resize(); }); });
      window.addEventListener('orientationchange', function () {
        setTimeout(function () { safeCall(function () { UI.world && UI.world.resize(); }); }, 220);
      });
    }
  };

  /* ==================== Quiz ==================== */
  const Quiz = {
    current: null,
    recent: [],
    timer: null,
    wrongTimer: null,
    speechSafety: null,
    gen: 0,
    askedCount: 0,
    pendingStart: false,

    cancelPending: function () {
      clearTimeout(this.timer);
      clearTimeout(this.wrongTimer);
      clearTimeout(this.speechSafety);
      this.timer = null;
      this.wrongTimer = null;
      this.speechSafety = null;
      this.pendingStart = false;
      this.gen++;
      UI.clearNewbieSuppression();
    },

    unlockedPoolSize: function () {
      return Math.min(100, 16 + Math.floor(State.learned.length * 2.4));
    },

    pickTarget: function (zone) {
      const pool = ZONE_CHARS[zone].slice(0, this.unlockedPoolSize());
      if (!pool.length) return ZONE_CHARS[zone][0];
      const learnedSet = State.learnedSet();
      const fresh = pool.filter(function (x) { return !learnedSet.has(x.c) && Quiz.recent.indexOf(x.c) < 0; });
      const nonRecent = pool.filter(function (x) { return Quiz.recent.indexOf(x.c) < 0; });
      return pick(fresh.length ? fresh : (nonRecent.length ? nonRecent : pool));
    },

    buildChoices: function (zone, target) {
      const size = this.askedCount < 2 ? 3 : 4;
      const pool = ZONE_CHARS[zone].slice(0, Math.max(this.unlockedPoolSize(), 22))
        .filter(function (x) { return x.c !== target.c && x.p !== target.p; });
      const distractors = shuffle(pool).slice(0, size - 1);
      return shuffle([target].concat(distractors)).map(function (x) {
        return { c: x.c, p: x.p, w: x.w };
      });
    },

    /** 与 3D 符文石同步的隐藏可聚焦按钮列表（键盘/读屏等价路径） */
    renderA11yChoices: function () {
      const box = $('a11y-choices');
      if (!box) return;
      box.innerHTML = '';
      const c = this.current;
      if (!c) return;
      c.items.forEach(function (it) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = it.c;
        btn.dataset.char = it.c;
        const excluded = c.excludedChar === it.c;
        btn.setAttribute('aria-label', '选择汉字石 ' + it.c + (excluded ? '（提示已排除）' : ''));
        if (excluded) btn.classList.add('dimmed');
        btn.disabled = !!c.locked;
        btn.addEventListener('click', function () { Quiz.answer(it.c); });
        box.appendChild(btn);
      });
      box.hidden = UI.anyModalOpen();
    },

    /** 第 1 级提示：视觉淡化 1 个错误干扰项（绝不高亮正确答案） */
    applyHintFade: function (char) {
      const world = UI.world;
      if (!world || !char) return;
      const tile = typeof world._findTile === 'function' ? world._findTile(char) : null;
      if (!tile) return;
      safeCall(function () {
        tile.bodyMat.color.setHex(0xd6d0e2);
        tile.bodyMat.transparent = true;
        tile.bodyMat.opacity = 0.42;
        tile.bodyMat.needsUpdate = true;
        tile.rimMat.color.setHex(0xc4bdd4);
        tile.rimMat.emissive.setHex(0x000000);
        tile.face.material.transparent = true;
        tile.face.material.opacity = 0.32;
        tile.face.material.needsUpdate = true;
      });
    },

    start: function (opts) {
      this.cancelPending();
      UI.hideFeedback();
      UI.setHintReveal('');
      UI.setPrompt('听一听，点出正确的汉字石');
      const zone = clamp(State.zone, 0, 4);
      let target;
      if (opts && opts.target && BY_CHAR.has(opts.target)) {
        target = BY_CHAR.get(opts.target);
      } else {
        target = this.pickTarget(zone);
      }
      const items = this.buildChoices(zone, target);
      this.current = {
        target: target, items: items, hintLevel: 0, excludedChar: null,
        wrongCount: 0, locked: false, zone: zone, gen: this.gen
      };
      this.askedCount++;
      this.recent.push(target.c);
      if (this.recent.length > 14) this.recent.shift();

      safeCall(function () { UI.world.clearChoices(); });
      // 答题时只显示汉字，不泄露拼音
      safeCall(function () {
        UI.world.presentChoices(items, { showPinyin: false, highlightChar: null, revealChar: false });
      });
      safeCall(function () { UI.world.setWizardMood('happy'); });
      this.renderA11yChoices();
      AudioManager.playChar(target.c);
      return this.current;
    },

    presentWithHint: function () {
      const c = this.current;
      if (!c) return;
      // level1：无拼音、无高亮；level2：显示拼音，仍无高亮
      safeCall(function () {
        UI.world.presentChoices(c.items, {
          showPinyin: c.hintLevel >= 2,
          highlightChar: null,
          revealChar: null
        });
      });
      if (c.hintLevel >= 1 && c.excludedChar) this.applyHintFade(c.excludedChar);
      this.renderA11yChoices();
    },

    replay: function () {
      if (!this.current || this.current.locked || UI.anyModalOpen()) return;
      AudioManager.playEffect('click');
      AudioManager.playChar(this.current.target.c);
      UI.pulseReplayWave(950);
    },

    hint: function () {
      const c = this.current;
      if (!c || c.locked || UI.anyModalOpen()) return;
      if (c.hintLevel >= 2) {
        AudioManager.playChar(c.target.c);
        UI.pulseReplayWave(950);
        return c.hintLevel;
      }
      c.hintLevel++;
      if (c.hintLevel === 1) {
        // 排除 1 个错误干扰项，给组词语境 + 首音线索
        const distractors = c.items.filter(function (x) { return x.c !== c.target.c; });
        c.excludedChar = distractors.length ? pick(distractors).c : null;
        this.presentWithHint();
        UI.setHintReveal('听一听：' + firstInitial(c.target.p) + '… 已帮你排除一块干扰石');
        UI.setPrompt('排除了一个干扰石，再听一次吧');
        UI.toast('小提示来啦，先排除一块石头～', 1800);
      } else {
        // 第 2 级：显示拼音，不直接报答案、不高亮正确石
        this.presentWithHint();
        UI.setHintReveal('看看石头上的拼音，再听一次吧');
        UI.setPrompt('拼音出现啦，仔细听音找一找');
        UI.toast('拼音已经亮出来啦～', 1800);
      }
      AudioManager.playChar(c.target.c);
      UI.pulseReplayWave(950);
      safeCall(function () { UI.world.setWizardMood('think'); });
      return c.hintLevel;
    },

    skip: function () {
      if (!this.current || UI.anyModalOpen()) return;
      this.cancelPending();
      AudioManager.playEffect('page');
      UI.toast('换一个新字来听吧～', 1400);
      this.start();
    },

    answer: function (charOrItem) {
      const c = this.current;
      if (!c || c.locked || UI.anyModalOpen()) return { correct: false, ignored: true };
      const char = typeof charOrItem === 'string' ? charOrItem : (charOrItem && charOrItem.c);
      const target = c.target;
      if (char === target.c) {
        c.locked = true;
        UI.clearNewbieSuppression();
        this.pendingStart = false;
        clearTimeout(this.wrongTimer);
        this.wrongTimer = null;
        const gen = ++this.gen;
        clearTimeout(this.timer);
        clearTimeout(this.speechSafety);
        this.timer = null;
        this.speechSafety = null;
        const self = this;

        // 语音链：先读目标字，再播「太棒了」；奖励语播完且反馈展示够了才出下一题，
        // 避免下一题读音打断 / 重叠奖励语音
        let speechDone = false;
        let minShown = false;
        let advancing = false;
        const advance = function () {
          if (advancing || !speechDone || !minShown || gen !== self.gen) return;
          advancing = true;
          clearTimeout(self.speechSafety);
          self.speechSafety = null;
          self.timer = setTimeout(function () {
            if (gen !== self.gen) return;
            self.timer = null;
            // 先等题卡退场动画播完并彻底隐藏，再留出安静间隔才读下一个字
            UI.dismissFeedback(function () {
              if (gen !== self.gen) return;
              safeCall(function () { UI.world.clearChoices(); });
              Game.checkVictory();
              if (UI.anyModalOpen()) { self.pendingStart = true; return; }
              self.timer = setTimeout(function () {
                if (gen !== self.gen) return;
                self.timer = null;
                self.start();
              }, 420);
            });
          }, 120);
        };
        const markSpeechDone = function () {
          speechDone = true;
          advance();
        };
        AudioManager.playChar(target.c, function () {
          if (gen !== self.gen || UI.anyModalOpen()) { markSpeechDone(); return; }
          AudioManager.playVoice('great', markSpeechDone);
        });
        // 兜底：音频 onended 异常时也不会卡住出题
        this.speechSafety = setTimeout(markSpeechDone, 3600);
        AudioManager.playEffect('success');
        safeCall(function () { UI.world.pulseTile(target.c); });
        safeCall(function () { UI.world.castEffect(target.e, { char: target.c, d: target.d }); });
        safeCall(function () { UI.world.setWizardMood('cheer'); });
        this.renderA11yChoices();

        const isNew = State.addLearned(target.c) > 0;
        State.stars += isNew ? 3 : 1;
        if (isNew) State.syncWorld(UI.world);
        State.save();
        UI.showFeedback(target, 4200, true);
        UI.refreshAll();
        Collection.refreshCountOnly();

        this.timer = setTimeout(function () {
          if (gen !== self.gen) return;
          self.timer = null;
          minShown = true;
          advance();
        }, 1400);
        return { correct: true, char: target.c, isNew: isNew };
      }

      // 答错：立刻（≤150ms）重读目标字，加可见声波动画；提示最多升到第 2 级（拼音）
      c.wrongCount++;
      AudioManager.playEffect('wrong');
      AudioManager.playChar(target.c);
      UI.pulseReplayWave(1000);
      UI.setPrompt('没关系，再听一次～');
      if (c.hintLevel === 0) UI.setHintReveal('');
      UI.suppressNewbie(1800);
      UI.shake('quiz-hint-bar');
      safeCall(function () { UI.world.setWizardMood('think'); });
      if (c.wrongCount >= 2 && c.hintLevel < 2) {
        c.hintLevel = 2;
        this.presentWithHint();
        UI.setHintReveal('看看石头上的拼音，再听一次吧');
        UI.toast('拼音已经亮出来啦～', 1800);
      }
      return { correct: false, wrongCount: c.wrongCount };
    }
  };

  /* ==================== Combo ==================== */
  const Combo = {
    slots: [null, null],
    candidates: [],
    locked: false,
    evalTimer: null,
    evalToken: 0,

    cancelPending: function () {
      clearTimeout(this.evalTimer);
      clearTimeout(this.evalSpeechSafety);
      this.evalTimer = null;
      this.evalSpeechSafety = null;
      this.evalToken++;
      this.locked = false;
      cancelWorldCombo(UI.world);
    },

    buildCandidates: function () {
      // 仅「已认识的字」+ 1 个新手引导字「木」；随识字增长自然解锁配方
      const set = new Set(State.learned);
      set.add('木');
      const arr = Array.from(set).map(function (c) { return BY_CHAR.get(c) || { c: c }; });
      if (!State.taskWoodCombo) {
        arr.sort(function (a, b) {
          if (a.c === '木') return -1;
          if (b.c === '木') return 1;
          return 0;
        });
      }
      return arr;
    },

    findRecipe: function (a, b) {
      return RECIPES.find(function (r) { return r.a === a && r.b === b; }) ||
             RECIPES.find(function (r) { return r.a === b && r.b === a; }) || null;
    },

    doableRecipes: function () {
      const chars = new Set(this.candidates.map(function (x) { return x.c; }));
      return RECIPES.filter(function (r) { return chars.has(r.a) && chars.has(r.b); });
    },

    open: function (opts) {
      opts = opts || {};
      this.cancelPending();
      Quiz.cancelPending();
      safeCall(function () { UI.world.clearChoices(); });
      UI.hideComboCelebration();
      UI.hideOverlay();
      this.candidates = this.buildCandidates();
      this.slots = [null, null];
      this.renderSlots();
      UI.showOverlay('combo-overlay');
      AudioManager.playEffect('page');
      if (opts.suggest && opts.suggest.length) {
        this.highlightSuggestion(opts.suggest[0], opts.suggest[1]);
      } else if (!State.taskWoodCombo) {
        this.highlightSuggestion('木', '木');
      }
    },

    close: function () {
      this.cancelPending();
      Quiz.cancelPending();
      UI.hideOverlay();
      UI.hideComboCelebration();
      AudioManager.playEffect('click');
      Game.checkVictory();
      if (State.started && !UI.anyModalOpen() && Quiz.current && Quiz.current.locked) {
        Quiz.start();
      }
    },

    highlightSuggestion: function (a, b) {
      const tiles = $('combo-candidates').querySelectorAll('.candidate-tile');
      for (let i = 0; i < tiles.length; i++) {
        if (tiles[i].dataset.char === a || tiles[i].dataset.char === b) tiles[i].classList.add('suggest');
      }
    },

    renderCandidates: function (usedChars) {
      const grid = $('combo-candidates');
      grid.innerHTML = '';
      const used = new Set(usedChars.filter(Boolean));
      const frag = document.createDocumentFragment();
      this.candidates.forEach(function (item) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'candidate-tile' + (used.has(item.c) ? ' used' : '');
        btn.dataset.char = item.c;
        btn.textContent = item.c;
        btn.setAttribute('aria-label', '选择 ' + item.c);
        btn.addEventListener('click', function () { Combo.choose(item.c); });
        frag.appendChild(btn);
      });
      grid.appendChild(frag);
    },

    renderSlots: function () {
      for (let i = 0; i < 2; i++) {
        const el = $('combo-slot-' + i);
        const ch = this.slots[i];
        el.classList.toggle('filled', !!ch);
        el.innerHTML = ch ? ch : '<span class="slot-placeholder">?</span>';
      }
      const preview = $('combo-preview');
      if (this.slots[0] && this.slots[1]) {
        const r = this.findRecipe(this.slots[0], this.slots[1]);
        preview.textContent = r ? r.r : '?';
        preview.classList.toggle('ready', !!r);
      } else {
        preview.textContent = '?';
        preview.classList.remove('ready');
      }
      this.renderCandidates(this.slots);
    },

    clearSlot: function (i) {
      if (this.locked) return;
      this.slots[i] = null;
      AudioManager.playEffect('click');
      this.renderSlots();
    },

    clearSlots: function () {
      if (this.locked) return;
      this.slots = [null, null];
      this.renderSlots();
    },

    choose: function (char) {
      if (this.locked) return this.slots;
      AudioManager.playEffect('click');
      if (!this.slots[0]) this.slots[0] = char;
      else if (!this.slots[1]) this.slots[1] = char;
      else this.slots = [char, null];
      this.renderSlots();
      if (this.slots[0] && this.slots[1]) this.evaluate();
      return this.slots.slice();
    },

    setPair: function (a, b) {
      if (this.locked) return { matched: false, ignored: true };
      this.slots = [a, b];
      this.renderSlots();
      return this.evaluate();
    },

    evaluate: function () {
      if (this.locked) return { matched: false, ignored: true };
      const a = this.slots[0], b = this.slots[1];
      const recipe = this.findRecipe(a, b);
      clearTimeout(this.evalTimer);
      clearTimeout(this.evalSpeechSafety);
      this.evalTimer = null;
      this.evalSpeechSafety = null;
      if (!recipe) {
        AudioManager.playEffect('wrong');
        AudioManager.playChar(a);
        UI.shake('combo-slots-row');
        const doable = this.doableRecipes();
        const sug = doable.find(function (r) { return r.a === '木' && r.b === '木'; }) || pick(doable);
        if (sug) {
          UI.toast('这两个字合不出新字哦，试试 ' + sug.a + ' + ' + sug.b + '？', 2800);
          this.highlightSuggestion(sug.a, sug.b);
        } else {
          UI.toast('先认识更多汉字，再试试合字吧～', 2400);
        }
        const self = this;
        const token = ++this.evalToken;
        this.evalTimer = setTimeout(function () {
          if (token !== self.evalToken || self.locked) return;
          self.clearSlots();
        }, 800);
        return { matched: false, suggestion: sug };
      }

      this.locked = true;
      // 取消答题与旧动画，保证合字期间无答题石遮挡、无竞态回调
      Quiz.cancelPending();
      safeCall(function () { UI.world.clearChoices(); });
      UI.hideFeedback();
      const token = ++this.evalToken;
      const r = recipe.r;
      const resultInfo = BY_CHAR.get(r) || { c: r, p: '', w: '', e: recipe.e, d: recipe.d };

      // 仅当结果字 r 是新认识的字，才推进其所属主题区唤醒度与奖励星
      const isResultNew = !State.learnedSet().has(r);
      const key = a + '+' + b + '=' + r;
      const isFirstRecipe = State.combos.indexOf(key) < 0;
      if (isFirstRecipe) State.combos.push(key);
      State.addLearned([r, a, b]);
      State.stars += isResultNew ? 5 : (isFirstRecipe ? 2 : 0);
      State.save();
      if (isResultNew) State.syncWorld(UI.world);
      if (a === '木' && b === '木' && r === '林') State.taskWoodCombo = true;
      State.save();
      UI.refreshAll();
      Collection.refreshCountOnly();

      // 立即隐藏祭坛遮罩，完整展示 3D 合字动画与庆祝卡片
      UI.hideOverlay();
      UI.hideComboCelebration();
      const p = safeCall(function () { return UI.world.playCombo(a, b, r, recipe.e); });
      AudioManager.playEffect('combo');
      const self = this;
      let speechDone = false;
      let animDone = false;
      const proceed = function () {
        if (token !== self.evalToken || !speechDone || !animDone) return;
        clearTimeout(self.evalTimer);
        clearTimeout(self.evalSpeechSafety);
        self.evalTimer = null;
        self.evalSpeechSafety = null;
        UI.hideComboCelebration();
        self.locked = false;
        self.slots = [null, null];
        self.renderSlots();
        UI.toast('合字成功！再试试别的组合吧', 1900);
        Game.checkVictory();
        if (!State.started || UI.anyModalOpen()) { Quiz.pendingStart = true; return; }
        Quiz.start();
      };
      AudioManager.playChar(r, function () {
        if (token !== self.evalToken) return;
        AudioManager.playVoice('combo', function () {
          speechDone = true;
          proceed();
        });
      });
      // 兜底：朗读事件异常时不阻塞合字结束
      this.evalSpeechSafety = setTimeout(function () {
        if (token !== self.evalToken) return;
        speechDone = true;
        proceed();
      }, 4600);
      UI.showComboCelebration(a, b, r, recipe.d, resultInfo);

      const finish = function () {
        if (token !== self.evalToken) return;
        animDone = true;
        proceed();
      };
      if (p && typeof p.then === 'function') {
        // 动画与庆祝语都结束后才恢复出题，防止语音互相掐断
        Promise.resolve(p).then(finish, finish);
      } else {
        // 兜底：世界模块未返回 Promise 时等待 2600ms
        this.evalTimer = setTimeout(finish, 2600);
      }
      return { matched: true, result: r, recipe: recipe };
    },

    openRecipes: function () {
      const list = $('recipe-list');
      list.innerHTML = '';
      const candidateChars = new Set(this.candidates.map(function (x) { return x.c; }));
      const doable = new Set(this.doableRecipes().map(function (r) { return r.a + '+' + r.b; }));
      const sorted = RECIPES.slice().sort(function (x, y) {
        const dx = doable.has(x.a + '+' + x.b) ? 0 : 1;
        const dy = doable.has(y.a + '+' + y.b) ? 0 : 1;
        return dx - dy;
      });
      sorted.forEach(function (r) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const ok = doable.has(r.a + '+' + r.b);
        btn.className = 'recipe-item' + (ok ? ' doable' : ' locked-recipe');
        btn.innerHTML = '<span>' + r.a + ' + ' + r.b + '</span><span>=</span><span class="r-res">' + r.r + '</span>' +
          (ok ? '' : '<span class="r-lock">未解锁</span>');
        btn.setAttribute('aria-label', ok
          ? ('可做的配方：' + r.a + ' 加 ' + r.b + ' 等于 ' + r.r)
          : ('未解锁的配方：先找到 ' + r.a + ' 和 ' + r.b));
        btn.addEventListener('click', function () {
          // 返回祭坛并保留已选槽；不可做配方仅提示缺少的字，绝不自动执行
          UI.hideOverlay('recipe-overlay');
          if ($('combo-overlay').hidden || Combo.locked) Combo.open();
          Combo.renderSlots();
          Combo.highlightSuggestion(r.a, r.b);
          if (ok) UI.toast('把 ' + r.a + ' 和 ' + r.b + ' 放进符文槽吧', 2200);
          else UI.toast('先找到 ' + r.a + ' 和 ' + r.b + '，再合出「' + r.r + '」', 2600);
          AudioManager.playEffect('click');
        });
        list.appendChild(btn);
      });
      UI.showOverlay('recipe-overlay');
      AudioManager.playEffect('page');
    }
  };

  /* ==================== Collection ==================== */
  const Collection = {
    open: function () {
      UI.collectionTab = State.zone;
      UI.renderCollection();
      UI.showOverlay('collection-overlay');
      AudioManager.playEffect('page');
    },

    close: function () {
      UI.hideOverlay('collection-overlay');
      UI.hideOverlay('confirm-overlay');
      AudioManager.playEffect('click');
    },

    refreshCountOnly: function () {
      if (!$('collection-overlay').hidden) UI.renderCollection();
    },

    tapChar: function (char) {
      const item = BY_CHAR.get(char);
      if (!item) return;
      if (!State.learnedSet().has(char)) {
        AudioManager.playEffect('wrong');
        const z = clamp(item.t || 0, 0, 4);
        UI.toast('还没认识「' + char + '」哦，它住在' + ZONES[z].name + '～', 2600);
        return;
      }
      UI.hideOverlay();
      AudioManager.playEffect('sparkle');
      AudioManager.playChar(char);
      safeCall(function () { UI.world.castEffect(item.e, { char: item.c, d: item.d }); });
      safeCall(function () { UI.world.setWizardMood('happy'); });
      UI.showFeedback(item, 1500, false);
    }
  };

  /* ==================== 朗读音色设置 ==================== */
  const VoiceSettings = {
    returnOverlay: null,

    open: function () {
      AudioManager.unlock();
      Quiz.cancelPending();
      Combo.cancelPending();
      AudioManager.stopPreview();
      // 从未开始冒险时由欢迎页进入，关闭后要回到欢迎页
      this.returnOverlay = (!State.started || !$('welcome-overlay').hidden) ? 'welcome-overlay' : null;
      this.render();
      UI.showOverlay('voice-overlay');
      AudioManager.playEffect('page');
    },

    close: function () {
      AudioManager.stopPreview();
      const back = this.returnOverlay;
      this.returnOverlay = null;
      if (back) UI.showOverlay(back);
      else UI.hideOverlay('voice-overlay');
      AudioManager.playEffect('click');
    },

    render: function () {
      const list = $('voice-list');
      if (!list) return;
      list.innerHTML = '';
      VOICE_INFO.forEach(function (info) {
        const selected = State.voice === info.key;
        const card = document.createElement('div');
        card.className = 'voice-card' + (selected ? ' selected' : '');
        card.dataset.voice = info.key;
        card.setAttribute('role', 'radio');
        card.setAttribute('aria-checked', String(selected));
        card.innerHTML =
          '<div class="voice-avatar">' + info.initial + '</div>' +
          '<div class="voice-info">' +
            '<div class="voice-name-row"><span class="voice-name">' + info.name + '</span>' +
              '<span class="voice-tag">' + (selected ? '正在使用' : info.tag) + '</span></div>' +
            '<div class="voice-region">' + info.region + '</div>' +
          '</div>' +
          '<div class="voice-actions">' +
            '<button class="voice-preview-btn" type="button" data-preview="' + info.key + '" aria-label="试听' + info.name + '的音色">试听</button>' +
            '<button class="voice-pick-btn" type="button" aria-label="使用' + info.name + '">' +
              (selected ? svgIcon('ico-check') : '选用') +
            '</button>' +
          '</div>';
        card.querySelector('.voice-preview-btn').addEventListener('click', function (e) {
          e.stopPropagation();
          VoiceSettings.preview(info.key);
        });
        card.querySelector('.voice-pick-btn').addEventListener('click', function (e) {
          e.stopPropagation();
          VoiceSettings.select(info.key);
        });
        card.addEventListener('click', function () { VoiceSettings.select(info.key); });
        list.appendChild(card);
      });
      this.syncPlaying();
    },

    syncPlaying: function () {
      const list = $('voice-list');
      if (!list) return;
      const pk = AudioManager.previewKey;
      list.querySelectorAll('.voice-preview-btn').forEach(function (btn) {
        const on = pk === btn.dataset.preview;
        btn.classList.toggle('playing', on);
        btn.textContent = on ? '停止' : '试听';
      });
    },

    preview: function (key) {
      AudioManager.unlock();
      if (AudioManager.previewKey === key) {
        AudioManager.stopPreview();
        this.syncPlaying();
        return;
      }
      AudioManager.playPreview(key, function () { VoiceSettings.syncPlaying(); });
      this.syncPlaying();
    },

    select: function (key) {
      AudioManager.stopPreview();
      AudioManager.setVoice(key);
      State.voice = AudioManager.voice;
      State.save();
      UI.refreshAll();
      this.render();
      const info = AudioManager.currentVoiceInfo();
      AudioManager.playEffect('ding');
      UI.toast('已切换：' + info.name + '（' + info.region + '）', 1800);
      if (State.started && Quiz.current && !UI.anyModalOpen()) {
        AudioManager.playChar(Quiz.current.target.c);
      } else if (!State.started) {
        // 欢迎页选音色时立刻用所选音色读一句，方便家长确认
        AudioManager.playPreview(key, function () { VoiceSettings.syncPlaying(); });
        this.syncPlaying();
      }
    },

    resetDefault: function () {
      this.select(DEFAULT_VOICE);
      UI.toast('已恢复默认音色：婷婷', 1800);
    }
  };

  /* ==================== Game / bootstrap ==================== */
  const Game = {
    world: null,
    zoneSwitchGen: 0,

    init: function () {
      State.load();
      AudioManager.setVoice(State.voice);
      let world = null;
      if (typeof window.MagicWorld === 'function') {
        world = new window.MagicWorld({
          container: $('world-container'),
          onTileClick: function (char, item) { Quiz.answer(char, item); }
        });
      }
      this.world = world;
      UI.world = world;

      safeCall(function () { world && world.setZone(State.zone); });
      State.syncWorld(world);
      UI.init(world);
      if (!State.storageOk && $('storage-notice')) $('storage-notice').hidden = false;
      UI.showOverlay('welcome-overlay');
      window.addEventListener('resize', function () {
        safeCall(function () { world && world.resize(); });
      });
    },

    startAdventure: function () {
      AudioManager.unlock();
      State.started = true;
      State.save();
      UI.hideOverlay();
      AudioManager.playEffect('ding');
      AudioManager.playVoice('welcome', function () {
        if (State.started && !UI.anyModalOpen() && !Quiz.current) Quiz.start();
      });
      if (!State.guideSeen) {
        UI.showGuide(0);
      } else {
        // 等欢迎语读完再出题，兜底 timers 防止音频事件异常时卡住
        const gen = ++this.zoneSwitchGen;
        setTimeout(function () {
          if (gen === Game.zoneSwitchGen && State.started && !UI.anyModalOpen() && !Quiz.current) Quiz.start();
        }, 2600);
      }
      UI.refreshAll();
    },

    showGuide: function (step, manual) {
      AudioManager.unlock();
      Combo.cancelPending();
      UI.hideComboCelebration();
      Quiz.cancelPending();
      UI.showGuide(step || 0);
      if (manual) AudioManager.playEffect('click');
    },

    finishGuide: function (tryCombo) {
      State.guideSeen = true;
      State.save();
      UI.hideOverlay();
      if (State.started) Quiz.start();
      UI.refreshAll();
      if (tryCombo) {
        Combo.open({ suggest: ['木', '木'] });
      } else {
        AudioManager.playEffect('ding');
      }
    },

    switchZone: function (z) {
      z = clamp(Number(z) || 0, 0, 4);
      if (z === State.zone && State.started) return;
      Combo.cancelPending();
      UI.hideComboCelebration();
      Quiz.cancelPending();
      UI.hideFeedback();
      safeCall(function () { UI.world.clearChoices(); });
      State.zone = z;
      State.save();
      safeCall(function () { UI.world.setZone(z); });
      AudioManager.unlock();
      AudioManager.playEffect('page');
      UI.setHintReveal('');
      UI.refreshAll();
      // 先播区语音，播完再出题；兜底等待时间须长于提示语音
      const gen = ++this.zoneSwitchGen;
      let started = false;
      const startOnce = function () {
        if (started || gen !== Game.zoneSwitchGen) return;
        started = true;
        if (State.started && !UI.anyModalOpen() && !UI.world.combo) Quiz.start();
      };
      AudioManager.playVoice('zone', startOnce);
      setTimeout(startOnce, 3000);
      UI.toast('来到' + ZONES[z].name, 1600);
    },

    /** 一次性胜利守卫：总苏醒度达到 100% 后只弹一次 */
    checkVictory: function () {
      if (State.victoryShownOnce) return false;
      if (State.totalRatio() < 1) return false;
      State.victoryShownOnce = true;
      State.celebrated = true;
      State.save();
      AudioManager.playEffect('victory');
      AudioManager.playVoice('victory');
      safeCall(function () { UI.world && UI.world.showCelebration(); });
      UI.showVictory();
      return true;
    },

    resetProgress: function () {
      Quiz.cancelPending();
      Combo.cancelPending();
      UI.hideComboCelebration();
      UI.hideOverlay();
      State.reset();
      safeCall(function () { UI.world.setZone(0); });
      resetWorldVisuals(UI.world);
      State.syncWorld(UI.world);
      UI.refreshAll();
      Quiz.start();
      UI.toast('进度已重置，重新开始吧！', 1800);
    },

    /** 供自动化测试与调试使用 */
    debugApi: function () {
      const api = {
        state: State,
        audio: AudioManager,
        voiceSettings: VoiceSettings,
        voiceList: VOICE_INFO,
        setVoice: function (key) { return VoiceSettings.select(key); },
        getVoice: function () { return State.voice; },
        data: DATA,
        recipes: RECIPES,
        zones: ZONES,
        startQuiz: function (opts) {
          AudioManager.unlock();
          State.started = true;
          UI.hideOverlay();
          UI.refreshAll();
          return Quiz.start(opts);
        },
        answer: function (char) { return Quiz.answer(char); },
        openCombo: function (opts) { return Combo.open(opts); },
        switchZone: function (z) { return Game.switchZone(z); },
        replay: function () { return Quiz.replay(); },
        hint: function () { return Quiz.hint(); },
        skip: function () { return Quiz.skip(); },
        chooseCombo: function (char) { return Combo.choose(char); },
        setComboPair: function (a, b) { return Combo.setPair(a, b); },
        openCollection: function () { return Collection.open(); },
        startAdventure: function () { return Game.startAdventure(); },
        showGuide: function (step) { return Game.showGuide(step, true); },
        reset: function () { return Game.resetProgress(); },
        save: function () { return State.save(); },
        checkVictory: function () { return Game.checkVictory(); },
        getCurrent: function () { return Quiz.current; },
        getComboSlots: function () { return Combo.slots.slice(); },
        syncWorld: function () { return State.syncWorld(UI.world); }
      };
      Object.defineProperty(api, 'world', {
        enumerable: true,
        get: function () { return Game.world; }
      });
      return api;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { Game.init(); });
  } else {
    Game.init();
  }
  window.__GAME__ = Game.debugApi();
})();
