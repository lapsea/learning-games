// 儿童英语 TTS 句库 + 程序化音效；可选 Fish Audio 在线朗读。
// 英语词条直接取自 config.js 的 ITEM_DEFS.en，保证与 3D 物品完全一致。
import { ITEM_DEFS } from './config.js';
import { createFishPlayer } from './fish-speech.js';

// ---------------------------------------------------------------------------
// 常量与句库
// ---------------------------------------------------------------------------
const DEFAULT_RATE = 0.82;
const DEFAULT_PITCH = 1.08;
const ITEM_RATE = 0.72;
const SEQUENCE_RATE = 0.74;
const SEQUENCE_GAP_MS = 900;
const START_WATCHDOG_MS = 2500;
const TTS_TIMEOUT_MS = 15000;

const PHRASES = {
  welcome: 'Welcome to the Forest Onsen!',
  hello: 'Hello! What can I get for you?',
  oneMore: 'One more, please.',
  goodbye: 'Bye bye! See you next time!',
  yay: 'Yay! Thank you so much!',
};

const ITEM_EN = Object.create(null);
for (const def of ITEM_DEFS) {
  if (def && def.id) ITEM_EN[def.id] = def.en;
}

// 准确的冠词 / 可数性表：
// green tea / black tea / miso soup 为不可数（不加冠词）；
// yuzu 发 /ˈjuːzu/，开头是辅音 /j/，故用 "a yuzu"；
// wooden bucket 开头 /w/，故用 "a wooden bucket"。
export const ARTICLE_TABLE = Object.freeze({
  greenTea: '',
  blackTea: '',
  misoSoup: '',
  riceBall: 'a',
  bigTowel: 'a',
  smallTowel: 'a',
  bathBucket: 'a',
  yuzu: 'a',
});

const UNCOUNTABLE_WORDS = /(?:^|\s)(tea|soup|water|milk|juice)$/i;

/** 返回 ''（不可数）、'a' 或 'an'。 */
export function articleFor(id) {
  if (Object.prototype.hasOwnProperty.call(ARTICLE_TABLE, id)) return ARTICLE_TABLE[id];
  const en = ITEM_EN[id];
  if (!en) return '';
  if (UNCOUNTABLE_WORDS.test(en)) return '';
  return /^[aeiou]/i.test(en) ? 'an' : 'a';
}

function nounPhrase(id) {
  const en = ITEM_EN[id];
  if (!en) return '';
  const art = articleFor(id);
  return art ? `${art} ${en}` : en;
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function sanitizeIds(itemIds) {
  if (!Array.isArray(itemIds)) return [];
  const seen = new Set();
  const out = [];
  for (const id of itemIds) {
    if (typeof id === 'string' && ITEM_EN[id] && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** 拼出自然、儿童友好的整单英文句（与 ITEM_DEFS.en 完全一致）。 */
export function buildOrderText(itemIds, opts = {}) {
  const ids = sanitizeIds(itemIds);
  if (!ids.length) return PHRASES.hello;

  const parts = ids.map((id, idx) => {
    const phrase = nounPhrase(id);
    return idx === 0 ? capitalize(phrase) : phrase;
  });

  let list;
  if (parts.length === 1) {
    list = parts[0];
  } else if (parts.length === 2) {
    list = `${parts[0]} and ${parts[1]}`;
  } else {
    list = `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
  }

  const sentence = `${list}, please.`;
  return opts.greeting === false ? sentence : `Hello! ${sentence}`;
}

// ---------------------------------------------------------------------------
// 声线挑选（优先 en-GB / en-US 的柔和、儿童友好声线）
// ---------------------------------------------------------------------------
const VOICE_BONUS = [
  ['google uk english female', 7], ['samantha', 6], ['karen', 6],
  ['moira', 6], ['serena', 6], ['tessa', 6], ['google us english', 6],
  ['aria', 7], ['jenny', 7], ['libby', 7], ['zira', 5], ['hazel', 5],
  ['kate', 5], ['victoria', 5], ['allison', 5], ['ava', 5], ['susan', 5],
  ['female', 3], ['natural', 3], ['neural', 3], ['enhanced', 2],
  ['premium', 2], ['soft', 2], ['warm', 2], ['child', 2],
];
const VOICE_BLOCK = /whisper|shout|bark|bahh|bell|boing|bubble|cello|deranged|hysterical|trinoid|wobble|zarvox|squeaky|novelty|alarm|bad news|good news|organ|superstar/i;
const VOICE_MASCULINE = /\b(male|daniel|alex|fred|george|ryan|gordon|oliver|david|mark|tom)\b/i;

function scoreVoice(voice, lang) {
  const vl = String(voice.lang || '').toLowerCase();
  const name = String(voice.name || '').toLowerCase();
  if (VOICE_BLOCK.test(name)) return -1;

  const want = lang ? lang.toLowerCase() : '';
  let base;
  if (want) {
    if (vl === want) base = 10;
    else if (vl.startsWith(want.split('-')[0])) base = 6;
    else return -1;
  } else if (vl === 'en-gb') {
    base = 9;
  } else if (vl === 'en-us') {
    base = 8;
  } else if (vl.startsWith('en')) {
    base = 5;
  } else {
    return -1;
  }

  let score = base;
  for (const [keyword, bonus] of VOICE_BONUS) {
    if (name.includes(keyword)) score += bonus;
  }
  if (VOICE_MASCULINE.test(name)) score -= 2;
  return score;
}

function clamp(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

// ---------------------------------------------------------------------------
// createAudio
// ---------------------------------------------------------------------------
export function createAudio(onFishError = () => {}) {
  const fish = createFishPlayer();
  let fishConfig = null;
  const win = typeof window !== 'undefined'
    ? window
    : (typeof globalThis !== 'undefined' ? globalThis : null);

  const getSynth = () => (win && win.speechSynthesis) || null;
  const hasUtteranceCtor = () => !!(win && win.SpeechSynthesisUtterance);

  let muted = false;
  let lastText = '';
  let voiceCache = [];
  let utteranceToken = 0;   // 每次发声递增，用于丢弃过期事件
  let flowId = 0;           // 每次顶层朗读/取消递增，用于中断多步序列
  let activeFinish = null;  // 当前发声的收尾函数，cancel 时立即调用
  const gapWaiters = new Set();
  const captionCallbacks = new Set();

  // Web Audio（首次用户交互后再初始化）
  let ctx = null;
  let master = null;
  let gestureSeen = false;
  const gestureEvents = ['pointerdown', 'mousedown', 'touchstart', 'keydown'];

  function refreshVoices() {
    const synth = getSynth();
    if (!synth || typeof synth.getVoices !== 'function') return;
    try {
      const list = synth.getVoices();
      if (list && list.length) voiceCache = Array.from(list);
    } catch { /* ignore */ }
  }

  const synth = getSynth();
  if (synth) {
    refreshVoices();
    try {
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', refreshVoices);
      } else {
        synth.onvoiceschanged = refreshVoices;
      }
    } catch { /* ignore */ }
  }

  function pickVoice(lang) {
    const live = (() => {
      const s = getSynth();
      if (!s || typeof s.getVoices !== 'function') return [];
      try { return Array.from(s.getVoices() || []); } catch { return []; }
    })();
    const voices = live.length ? live : voiceCache;
    if (!voices.length) return null;

    let best = null;
    let bestScore = -1;
    for (const v of voices) {
      const s = scoreVoice(v, lang);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return bestScore > 0 ? best : null;
  }

  function emitCaption(text) {
    for (const cb of captionCallbacks) {
      try { cb(text); } catch { /* UI 回调异常不得阻塞游戏 */ }
    }
  }

  function stopUtteranceOnly() {
    utteranceToken++;
    fish.stop();
    const finish = activeFinish;
    activeFinish = null;
    const s = getSynth();
    if (s) {
      try { s.cancel(); } catch { /* ignore */ }
      try { s.resume(); } catch { /* Chrome cancel 后恢复兜底 */ }
    }
    if (finish) finish();
  }

  function cancelAll() {
    flowId++;
    for (const waiter of Array.from(gapWaiters)) {
      gapWaiters.delete(waiter);
      clearTimeout(waiter.timer);
      waiter.resolve(false);
    }
    stopUtteranceOnly();
  }

  function waitGap(ms, myFlow) {
    return new Promise((resolve) => {
      const waiter = {
        timer: null,
        resolve: (ok) => {
          gapWaiters.delete(waiter);
          resolve(ok);
        },
      };
      waiter.timer = setTimeout(() => resolve(flowId === myFlow), Math.max(0, ms));
      gapWaiters.add(waiter);
    });
  }

  async function speakInternal(text, opts = {}) {
    const sentence = String(text || '').trim();
    if (!sentence) return;
    lastText = sentence;
    emitCaption(sentence);
    stopUtteranceOnly();
    const token = utteranceToken;
    if (fishConfig && !muted) {
      try {
        const speed = clamp(opts.rate, 0.5, 1.6, DEFAULT_RATE);
        const played = await fish.play(ensureAudioContext(), fishConfig, sentence, speed, opts.onStart);
        if (token !== utteranceToken) return;
        if (played) {
          opts.onEnd?.();
          return;
        }
      } catch (error) {
        if (token !== utteranceToken) return;
        onFishError(error.message);
      }
    }
    return speakLocal(sentence, opts, token);
  }

  function speakLocal(sentence, opts, token) {
    return new Promise((resolve) => {
      if (token !== utteranceToken) {
        resolve();
        return;
      }

      const onStart = typeof opts.onStart === 'function' ? opts.onStart : null;
      const onEnd = typeof opts.onEnd === 'function' ? opts.onEnd : null;
      const s = getSynth();
      const canSpeak = !muted && !!s && hasUtteranceCtor();

      if (!canSpeak) {
        try { if (onStart) onStart(); } catch { /* ignore */ }
        if (!muted) opts.onUnavailable?.();
        try { if (onEnd) onEnd(); } catch { /* ignore */ }
        resolve();
        return;
      }

      const voice = pickVoice(opts.lang);
      const utt = new win.SpeechSynthesisUtterance(sentence);
      if (voice) {
        utt.voice = voice;
        utt.lang = opts.lang || voice.lang || 'en-GB';
      } else {
        utt.lang = opts.lang || 'en';
      }
      utt.rate = clamp(opts.rate, 0.5, 1.6, DEFAULT_RATE);
      utt.pitch = clamp(opts.pitch, 0.6, 1.5, DEFAULT_PITCH);
      utt.volume = 1.0;

      let settled = false;
      let started = false;
      let safetyTimer = null;
      let watchdogTimer = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        clearTimeout(watchdogTimer);
        if (activeFinish === finish) activeFinish = null;
        try { if (onEnd) onEnd(); } catch { /* ignore */ }
        resolve();
      };
      activeFinish = finish;

      utt.onstart = () => {
        if (settled || token !== utteranceToken) return;
        started = true;
        clearTimeout(watchdogTimer);
        try { if (onStart) onStart(); } catch { /* ignore */ }
      };
      utt.onend = () => {
        if (!settled && token === utteranceToken) finish();
      };
      utt.onerror = () => {
        if (!settled && token === utteranceToken) {
          opts.onUnavailable?.();
          finish();
        }
      };

      // Chrome 偶发 onstart 不触发：短看门狗尝试 resume 并避免永久挂起
      watchdogTimer = setTimeout(() => {
        if (settled || token !== utteranceToken || started) return;
        try { s.resume(); } catch { /* ignore */ }
        setTimeout(() => {
          if (settled || token !== utteranceToken || started) return;
          opts.onUnavailable?.();
          if (!s.speaking && !s.pending) finish();
        }, 350);
      }, START_WATCHDOG_MS);

      // 15 秒安全超时：长文本卡住时 pause/resume/cancel 兜底并放行主循环
      safetyTimer = setTimeout(() => {
        if (settled || token !== utteranceToken) return;
        try { s.pause(); } catch { /* ignore */ }
        try { s.resume(); } catch { /* ignore */ }
        try { s.cancel(); } catch { /* ignore */ }
        finish();
      }, TTS_TIMEOUT_MS);

      try {
        s.speak(utt);
        // 某些浏览器在 speak 后立刻进入 pending 但从不派发事件，补一次 resume
        if (!s.speaking && !s.pending) {
          try { s.resume(); } catch { /* ignore */ }
        }
      } catch {
        opts.onUnavailable?.();
        finish();
      }
    });
  }

  // -------------------------------------------------------------------------
  // 柔和音效：Web Audio 程序化合成
  // -------------------------------------------------------------------------
  function removeGestureListeners() {
    if (!win || !win.removeEventListener) return;
    for (const ev of gestureEvents) {
      try { win.removeEventListener(ev, onGesture, true); } catch { /* ignore */ }
    }
  }

  function onGesture() {
    gestureSeen = true;
    if (!muted) ensureAudioContext();
    removeGestureListeners();
  }

  function installGestureListeners() {
    if (!win || !win.addEventListener) return;
    for (const ev of gestureEvents) {
      try { win.addEventListener(ev, onGesture, true); } catch { /* ignore */ }
    }
  }
  installGestureListeners();

  function ensureAudioContext() {
    if (!win || muted) return null;
    const AC = win.AudioContext || win.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ctx) {
        ctx = new AC();
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3800;
        lp.Q.value = 0.4;
        lp.connect(ctx.destination);

        master = ctx.createGain();
        master.gain.value = 0.2; // 低而舒适的总音量
        master.connect(lp);

        // 轻微混响感：短延迟 + 低反馈
        const delay = ctx.createDelay(0.4);
        delay.delayTime.value = 0.085;
        const fb = ctx.createGain();
        fb.gain.value = 0.15;
        const damp = ctx.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.value = 1700;
        const wet = ctx.createGain();
        wet.gain.value = 0.14;
        master.connect(delay);
        delay.connect(damp);
        damp.connect(fb);
        fb.connect(delay);
        damp.connect(wet);
        wet.connect(lp);
      }
      if (ctx.state === 'suspended') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return ctx;
    } catch {
      ctx = null;
      master = null;
      return null;
    }
  }

  function tone(freq, delaySec, dur, opts = {}) {
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + Math.max(0, delaySec || 0);
    const length = Math.max(0.03, dur || 0.2);
    const peak = opts.gain ?? 0.1;
    const attack = Math.min(opts.attack ?? 0.008, length * 0.4);

    const make = (hz, amp, type, sweep) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, t0);
      if (sweep && opts.to) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t0 + length * 0.85);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(amp, t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + length + 0.02);
    };

    make(freq, peak, opts.type || 'sine', true);
    if (opts.harmonic) {
      make(freq * 2, peak * opts.harmonic, 'sine', false);
    }
  }

  function noiseBurst(delaySec, dur, centerFreq, peak) {
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + Math.max(0, delaySec || 0);
    const length = Math.max(0.02, dur || 0.1);
    const frames = Math.max(1, Math.floor(ctx.sampleRate * length));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = centerFreq;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + length + 0.01);
  }

  function playSfx(name) {
    if (muted || !gestureSeen) return; // 首次用户交互后再初始化 AudioContext
    const c = ensureAudioContext();
    if (!c || !master) return;
    try {
      switch (name) {
        case 'pick': // 清脆木琴上行两音
          tone(523.25, 0, 0.19, { type: 'triangle', gain: 0.11, harmonic: 0.32 });
          tone(659.25, 0.075, 0.24, { type: 'triangle', gain: 0.11, harmonic: 0.28 });
          break;
        case 'drop': // 轻柔木托轻叩
          tone(220, 0, 0.13, { type: 'triangle', gain: 0.1, to: 150 });
          tone(440, 0, 0.07, { type: 'sine', gain: 0.032 });
          break;
        case 'serve': // 温暖三和弦琶音
          tone(349.23, 0, 0.5, { type: 'sine', gain: 0.085, harmonic: 0.14 });
          tone(440.0, 0.085, 0.5, { type: 'sine', gain: 0.085, harmonic: 0.14 });
          tone(523.25, 0.17, 0.56, { type: 'sine', gain: 0.09, harmonic: 0.14 });
          break;
        case 'coin': // 叮咚双高音
          tone(987.77, 0, 0.28, { type: 'sine', gain: 0.08, harmonic: 0.22 });
          tone(1318.51, 0.11, 0.38, { type: 'sine', gain: 0.075, harmonic: 0.18 });
          break;
        case 'sticker': // 轻快纸页翻动 + 小铃
          noiseBurst(0, 0.13, 2600, 0.045);
          noiseBurst(0.06, 0.1, 3400, 0.028);
          tone(1174.66, 0.05, 0.28, { type: 'sine', gain: 0.065, harmonic: 0.22 });
          tone(1567.98, 0.13, 0.32, { type: 'sine', gain: 0.055, harmonic: 0.18 });
          break;
        case 'button': // 极轻圆润点击
          tone(640, 0, 0.065, { type: 'sine', gain: 0.05, to: 480, attack: 0.004 });
          break;
        case 'wave': // 柔和下行双音
          tone(659.25, 0, 0.28, { type: 'sine', gain: 0.075, harmonic: 0.12 });
          tone(523.25, 0.15, 0.36, { type: 'triangle', gain: 0.07 });
          break;
        default:
          break;
      }
    } catch { /* 音效异常绝不影响玩法 */ }
  }

  function speak(text, opts = {}) {
    cancelAll();
    return speakInternal(text, opts);
  }

  return {
    speak,

    setFishVoice(config) {
      cancelAll();
      fish.reset();
      fishConfig = config;
    },

    async previewFish(config, onStart) {
      if (muted) throw new Error('请先在游戏中打开声音');
      cancelAll();
      return fish.play(ensureAudioContext(), config, 'Hello! A rice ball and green tea, please.', DEFAULT_RATE, onStart, true);
    },

    speakOrder(itemIds, opts = {}) {
      cancelAll();
      return speakInternal(buildOrderText(itemIds, opts), opts);
    },

    speakItem(itemId, opts = {}) {
      cancelAll();
      const phrase = capitalize(nounPhrase(itemId));
      if (!phrase) return Promise.resolve();
      return speakInternal(phrase, { rate: ITEM_RATE, pitch: DEFAULT_PITCH, ...opts });
    },

    async speakSequence(itemIds, opts = {}) {
      cancelAll();
      const myFlow = flowId;
      const ids = sanitizeIds(itemIds);
      const gapMs = clamp(opts.gapMs, 100, 3000, SEQUENCE_GAP_MS);
      for (let i = 0; i < ids.length; i++) {
        if (flowId !== myFlow) return;
        const id = ids[i];
        try { if (typeof opts.onItem === 'function') opts.onItem(id); } catch { /* ignore */ }
        await speakInternal(capitalize(nounPhrase(id)), {
          rate: opts.rate ?? SEQUENCE_RATE,
          pitch: opts.pitch ?? DEFAULT_PITCH,
          lang: opts.lang,
          onStart: opts.onStart,
          onEnd: opts.onEnd,
        });
        if (flowId !== myFlow) return;
        if (i < ids.length - 1) {
          const stillActive = await waitGap(gapMs, myFlow);
          if (!stillActive) return;
        }
      }
    },

    speakPhrase(key) {
      const text = PHRASES[key];
      if (!text) return Promise.resolve();
      return speak(text, { rate: 0.84 });
    },

    playSfx,

    cancel() {
      cancelAll();
    },

    setMuted(bool) {
      muted = !!bool;
      if (muted) cancelAll();
      else if (gestureSeen) ensureAudioContext();
    },

    isSupported() {
      return !!fishConfig || (!!getSynth() && hasUtteranceCtor());
    },

    onCaption(cb) {
      if (typeof cb === 'function') captionCallbacks.add(cb);
      return () => captionCallbacks.delete(cb);
    },

    getLastText() {
      return lastText;
    },
  };
}
