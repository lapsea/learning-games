/**
 * Little Valley Builders — offline audio playback.
 * Uses embedded MP3 data URIs from audio-data.js; no network requests.
 * Safe to load from file:// on iPad Safari and desktop browsers.
 */
(function () {
  "use strict";

  var DATA = window.VALLEY_AUDIO_DATA || {};
  var SFX_KEYS = {
    correct: 1, wrong: 1, engine: 1, dig: 1, scoop: 1, dump: 1, lift: 1,
    pour: 1, hammer: 1, saw: 1, splash: 1, plant: 1, pop: 1, celebrate: 1
  };
  var VOLUMES = {
    correct: 0.65, wrong: 0.55, engine: 0.45, dig: 0.5, scoop: 0.5,
    dump: 0.5, lift: 0.48, pour: 0.48, hammer: 0.58, saw: 0.46,
    splash: 0.52, plant: 0.55, pop: 0.6, celebrate: 0.6
  };
  var WORD_VOLUME = 0.95;
  var PHRASE_VOLUME = 0.92;

  // Word / label normalization used by choice cards and the game loop.
  var WORD_ALIASES = {
    "dump truck": "word_dumptruck",
    "dumptruck": "word_dumptruck",
    "dump-truck": "word_dumptruck",
    "dump_truck": "word_dumptruck",
    "watering can": "word_wateringcan",
    "wateringcan": "word_wateringcan",
    "watering-can": "word_wateringcan",
    "watering_can": "word_wateringcan",
    "seed": "word_seed",
    "seeds": "word_seed",
    "concrete mixer": "word_mixer",
    "cement mixer": "word_mixer",
    "bulldozer": "word_bulldozer",
    "dozer": "word_bulldozer",
    "excavator": "word_excavator",
    "crane": "word_crane",
    "mixer": "word_mixer",
    "hammer": "word_hammer",
    "saw": "word_saw",
    "ladder": "word_ladder",
    "roof": "word_roof",
    "paint": "word_paint",
    "bridge": "word_bridge",
    "dam": "word_dam",
    "river": "word_river",
    "tractor": "word_tractor",
    "tree": "word_tree",
    "fence": "word_fence",
    "windmill": "word_windmill",
    "valley": "word_valley"
  };

  var pool = Object.create(null);
  var tokenSeq = 0;
  var audioCtx = null;
  var primer = null;
  var primed = false;
  var muted = false;
  var speechVoice = null;

  /* ---------- procedural wooden toy marimba & cozy ambience (WebAudio) ---------- */
  var musicGain = null;
  var ambientTimer = null;
  var ambientOn = false;
  var wordBusyUntil = 0;
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];

  function initMusic() {
    if (!audioCtx || musicGain) return;
    try {
      musicGain = audioCtx.createGain();
      musicGain.gain.value = muted ? 0 : 0.55;
      musicGain.connect(audioCtx.destination);
    } catch (e) {
      musicGain = null;
    }
  }

  // Soft mallet-struck marimba tone: fundamental + woody 2nd/4th partials.
  function marimba(freq, when, dur, amp) {
    if (!audioCtx || !musicGain || muted) return;
    try {
      var t = Math.max(audioCtx.currentTime + 0.01, when);
      var env = audioCtx.createGain();
      var lp = audioCtx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = Math.min(9000, freq * 7);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(amp, t + 0.008);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp * 0.32), t + dur * 0.28);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      env.connect(lp);
      lp.connect(musicGain);

      var partials = [[1, 1], [2, 0.16], [3.98, 0.05]];
      for (var i = 0; i < partials.length; i++) {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq * partials[i][0], t);
        g.gain.value = partials[i][1];
        osc.connect(g);
        g.connect(env);
        osc.start(t);
        osc.stop(t + dur + 0.06);
      }
    } catch (e) {}
  }

  function ambientTick() {
    ambientTimer = null;
    if (!ambientOn || muted || !audioCtx || !musicGain) return;
    var now = Date.now();
    if (now < wordBusyUntil) {
      // Keep the room quiet while a word is spoken so it is crystal clear.
      ambientTimer = setTimeout(ambientTick, 1500);
      return;
    }
    try {
      var t = audioCtx.currentTime + 0.03;
      var a = PENTA[Math.floor(Math.random() * 5)];
      var b = PENTA[Math.floor(Math.random() * 5)];
      marimba(a, t, 0.95, 0.022 + Math.random() * 0.008);
      if (Math.random() < 0.72) marimba(b, t + 0.24, 0.85, 0.016);
    } catch (e) {}
    ambientTimer = setTimeout(ambientTick, 3400 + Math.random() * 2600);
  }

  function startAmbient() {
    initMusic();
    if (!musicGain || ambientOn || muted) return;
    ambientOn = true;
    ambientTimer = setTimeout(ambientTick, 2200);
  }

  function stopAmbient() {
    ambientOn = false;
    if (ambientTimer !== null) {
      clearTimeout(ambientTimer);
      ambientTimer = null;
    }
  }

  function stageChime() {
    initMusic();
    if (!musicGain || muted || !audioCtx) return;
    var t = audioCtx.currentTime + 0.02;
    marimba(523.25, t, 0.55, 0.09);
    marimba(659.25, t + 0.09, 0.55, 0.09);
    marimba(783.99, t + 0.18, 0.72, 0.10);
    marimba(1046.50, t + 0.30, 0.85, 0.06);
  }

  function celebrateJingle() {
    initMusic();
    if (!musicGain || muted || !audioCtx) return;
    // Let the spoken "You built the valley!" phrase lead, then join with a toy marimba tune.
    var base = audioCtx.currentTime + 0.72;
    var notes = [523.25, 659.25, 783.99, 880.00, 783.99, 659.25, 783.99, 1046.50, 1318.51];
    var times = [0, 0.15, 0.30, 0.46, 0.62, 0.78, 0.94, 1.12, 1.36];
    for (var i = 0; i < notes.length; i++) {
      marimba(notes[i], base + times[i], i === notes.length - 1 ? 1.5 : 0.62, 0.095);
    }
    var chordEnd = base + 1.36;
    marimba(523.25, chordEnd, 2.2, 0.038);
    marimba(659.25, chordEnd, 2.2, 0.032);
    marimba(783.99, chordEnd, 2.2, 0.032);
  }

  function resolvedPromise() {
    return Promise.resolve();
  }

  function volumeFor(key) {
    if (SFX_KEYS[key]) return VOLUMES[key] || 0.55;
    return key.indexOf("word_") === 0 ? WORD_VOLUME : PHRASE_VOLUME;
  }

  function poolSizeFor(key) {
    return SFX_KEYS[key] ? 3 : 2;
  }
  var lastPlayAt = Object.create(null);

  function makeElement(src) {
    var el = new Audio();
    el.src = src;
    el.preload = "auto";
    el.volume = volumeFor("");
    el.setAttribute("playsinline", "");
    el.setAttribute("webkit-playsinline", "");
    // Avoid iOS Safari hanging on metadata for data URIs.
    try { el.load(); } catch (e) {}
    return el;
  }

  function getSlot(key) {
    var src = DATA[key];
    if (!src) return null;
    var arr = pool[key];
    if (!arr) {
      arr = pool[key] = [];
      var n = poolSizeFor(key);
      for (var i = 0; i < n; i++) {
        var el = makeElement(src);
        el.volume = volumeFor(key);
        arr.push({ el: el, resolve: null, token: 0, timer: null, playing: false });
      }
    }
    // Prefer an idle element; otherwise interrupt the oldest one cleanly.
    var slot = null;
    for (var j = 0; j < arr.length; j++) {
      if (!arr[j].playing) { slot = arr[j]; break; }
    }
    if (!slot) {
      slot = arr[0];
      for (var k = 1; k < arr.length; k++) {
        if (arr[k].token < slot.token) slot = arr[k];
      }
      finishSlot(slot);
    }
    return slot;
  }

  function finishSlot(slot) {
    var done = slot.resolve;
    slot.resolve = null;
    slot.playing = false;
    if (slot.timer !== null) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }
    try {
      slot.el.pause();
    } catch (e) {}
    if (done) done();
  }

  function prepareSlot(slot, key) {
    var el = slot.el;
    el.onended = null;
    el.onerror = null;
    try {
      el.pause();
      el.currentTime = 0;
    } catch (e) {}
    el.volume = muted ? 0 : volumeFor(key);
    slot.token = ++tokenSeq;
    slot.playing = true;
    var myToken = slot.token;
    return myToken;
  }

  function play(key) {
    if (!key || muted || !DATA[key]) return resolvedPromise();
    // Throttle identical spoken clips so rapid replay taps don't cut words off.
    if (!SFX_KEYS[key]) {
      var now = Date.now();
      if (lastPlayAt[key] && now - lastPlayAt[key] < 120) return resolvedPromise();
      lastPlayAt[key] = now;
    }
    if (!SFX_KEYS[key]) wordBusyUntil = Date.now() + 1500;
    var slot;
    try {
      slot = getSlot(key);
    } catch (e) {
      return resolvedPromise();
    }
    if (!slot) {
      // No embedded clip: spoken keys still have a voice fallback.
      if (!SFX_KEYS[key]) return speakFallback(labelForKey(key));
      return resolvedPromise();
    }
    var myToken = prepareSlot(slot, key);
    var el = slot.el;
    return new Promise(function (resolve) {
      slot.resolve = resolve;
      var done = function () {
        if (slot.token !== myToken || !slot.playing) return;
        finishSlot(slot);
      };
      el.onended = done;
      el.onerror = done;
      // Safety net in case iOS Safari never fires ended.
      slot.timer = setTimeout(done, 9000);
      try {
        var p = el.play();
        if (p && typeof p["catch"] === "function") {
          p["catch"](function () {
            done();
            // Autoplay may be blocked before a gesture; try TTS for spoken clips.
            if (!SFX_KEYS[key] && !primed) speakFallback(labelForKey(key));
          });
        }
      } catch (e) {
        done();
      }
    });
  }

  function labelForKey(key) {
    if (key.indexOf("word_") === 0) {
      var id = key.slice(5);
      if (id === "dumptruck") return "Dump truck";
      if (id === "wateringcan") return "Watering can";
      if (id === "seed") return "Seeds";
      return id.charAt(0).toUpperCase() + id.slice(1);
    }
    return "";
  }

  function sfx(key) {
    if (!key || !SFX_KEYS[key] || muted || !DATA[key]) return resolvedPromise();
    return play(key);
  }

  function mapWord(raw) {
    if (typeof raw !== "string") return "";
    var s = raw.toLowerCase().trim();
    s = s.replace(/[!?.,'"\-_]+/g, " ").replace(/\s+/g, " ").trim();
    if (!s) return "";
    if (WORD_ALIASES[s]) return WORD_ALIASES[s];
    var compact = s.replace(/\s+/g, "");
    if (WORD_ALIASES[compact]) return WORD_ALIASES[compact];
    if (DATA["word_" + compact]) return "word_" + compact;
    return "";
  }

  function playWord(word) {
    var key = mapWord(word);
    if (key && DATA[key]) return play(key);
    var text = typeof word === "string" ? word.trim() : "";
    if (!text) return resolvedPromise();
    wordBusyUntil = Date.now() + 1500;
    return speakFallback(text);
  }

  function pickVoice() {
    if (!window.speechSynthesis || typeof window.speechSynthesis.getVoices !== "function") return null;
    var voices = window.speechSynthesis.getVoices() || [];
    var i;
    for (i = 0; i < voices.length; i++) {
      if (/samantha/i.test(voices[i].name)) return voices[i];
    }
    for (i = 0; i < voices.length; i++) {
      if (/^en[-_]us/i.test(voices[i].lang || "")) return voices[i];
    }
    for (i = 0; i < voices.length; i++) {
      if (/^en/i.test(voices[i].lang || "")) return voices[i];
    }
    return null;
  }

  function speakFallback(text) {
    if (!text || muted || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      return resolvedPromise();
    }
    return new Promise(function (resolve) {
      var settled = false;
      var timer = null;
      var finish = function () {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        resolve();
      };
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(String(text));
        u.lang = "en-US";
        u.rate = 0.92;
        u.pitch = 1.08;
        u.volume = 1;
        speechVoice = speechVoice || pickVoice();
        if (speechVoice) u.voice = speechVoice;
        u.onend = finish;
        u.onerror = finish;
        window.speechSynthesis.speak(u);
        timer = setTimeout(finish, 8000);
      } catch (e) {
        finish();
      }
    });
  }

  function unlock() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === "suspended" && audioCtx.resume) {
          var r = audioCtx.resume();
          if (r && typeof r["catch"] === "function") r["catch"](function () {});
        }
        // Play a single zero sample so WebAudio is unlocked on iOS Safari.
        var buf = audioCtx.createBuffer(1, 1, 22050);
        var src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.connect(audioCtx.destination);
        src.start(0);
        startAmbient();
      }
    } catch (e) {}

    try {
      if (!primed && DATA.yes) {
        primed = true;
        if (!primer) {
          primer = new Audio();
          primer.src = DATA.yes;
          primer.volume = 0;
          primer.preload = "auto";
          primer.setAttribute("playsinline", "");
          try { primer.load(); } catch (e) {}
        }
        var p = primer.play();
        if (p && typeof p.then === "function") {
          p.then(function () {
            try { primer.pause(); primer.currentTime = 0; } catch (e) {}
          })["catch"](function () {
            primed = false; // allow a later gesture to try again
          });
        } else {
          try { primer.pause(); primer.currentTime = 0; } catch (e) {}
        }
        // Warm all 20 spoken word clips + core SFX so first playback is instant on iPad.
        try {
          for (var k in DATA) {
            if (k.indexOf("word_") === 0) getSlot(k);
          }
          getSlot("correct"); getSlot("celebrate");
        } catch (e) {}
      }
    } catch (e) {}
    return undefined;
  }

  function clip(key) {
    if (!key || !DATA[key]) return null;
    try {
      var slot = getSlot(key);
      return slot ? slot.el : null;
    } catch (e) {
      return null;
    }
  }

  function setMuted(value) {
    muted = !!value;
    Object.keys(pool).forEach(function (key) {
      pool[key].forEach(function (slot) {
        slot.el.volume = muted ? 0 : volumeFor(key);
      });
    });
    if (muted) {
      stopAmbient();
      if (musicGain && audioCtx) {
        try {
          musicGain.gain.cancelScheduledValues(audioCtx.currentTime);
          musicGain.gain.setValueAtTime(0, audioCtx.currentTime);
        } catch (e) {}
      }
      if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
    } else if (musicGain && audioCtx) {
      try {
        musicGain.gain.cancelScheduledValues(audioCtx.currentTime);
        musicGain.gain.setValueAtTime(0.55, audioCtx.currentTime);
      } catch (e) {}
      startAmbient();
    }
  }

  // Populate speechSynthesis voice list asynchronously when available.
  if (window.speechSynthesis && window.speechSynthesis.addEventListener) {
    try {
      window.speechSynthesis.addEventListener("voiceschanged", function () {
        speechVoice = pickVoice();
      });
    } catch (e) {}
  }

  window.VALLEY_AUDIO = {
    clip: clip,
    play: play,
    playWord: playWord,
    unlock: unlock,
    sfx: sfx,
    speakFallback: speakFallback,
    setMuted: setMuted,
    stageChime: stageChime,
    celebrateJingle: celebrateJingle,
    startAmbient: startAmbient,
    stopAmbient: stopAmbient,
    isMuted: function () { return muted; },
    has: function (key) { return !!(key && DATA[key]); }
  };
})();
