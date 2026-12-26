/* ==========================================================================
   怪兽餐厅 v2 — WebAudio 合成音效 + 离线中文语音（音效/语音分开开关）
   ========================================================================== */
const VOL = 0.40;
const N = { C4:261.63, E4:329.63, G4:392, A4:440, C5:523.25, D5:587.33,
  E5:659.25, G5:783.99, A5:880, C6:1046.5, E6:1318.51, G6:1567.98 };

function synth() {
  if (typeof window === 'undefined') return null;
  const s = window.speechSynthesis;
  return s && typeof s.speak === 'function' && typeof s.cancel === 'function' && typeof window.SpeechSynthesisUtterance === 'function' ? s : null;
}
function zhVoice(s) {
  try {
    const vs = typeof s.getVoices === 'function' ? s.getVoices() : [];
    if (!vs || !vs.length) return { known:false, voice:null };
    let fb = null;
    for (const v of vs) {
      const l = String(v.lang || '');
      if (!/^zh(?:[-_]|$)/i.test(l)) continue;
      if (/^zh[-_]?cn/i.test(l)) return { known:true, voice:v };
      if (!fb) fb = v;
    }
    return { known:true, voice:fb };
  } catch (_) { return { known:false, voice:null }; }
}

export function createAudio(initial = {}) {
  let ctx = null, master = null, noiseBuf = null;
  let sfxOn = initial.sfx === undefined ? true : Boolean(initial.sfx);
  let voiceOn = initial.voice === undefined ? true : Boolean(initial.voice);
  let gestureOn = false, speechListener = false, token = 0, speechTimer = null;

  function ensure() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = sfxOn ? VOL : 0;
      master.connect(ctx.destination);
    }
    return ctx;
  }
  function onGesture() { unlock(); if (ctx && ctx.state === 'running') detach(); }
  function detach() {
    if (!gestureOn || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('touchstart', onGesture, true);
    window.removeEventListener('keydown', onGesture, true);
    gestureOn = false;
  }
  function warm() {
    const s = synth(); if (!s) return;
    try {
      if (typeof s.getVoices === 'function') s.getVoices();
      if (!speechListener && typeof s.addEventListener === 'function') {
        speechListener = true;
        s.addEventListener('voiceschanged', () => { try { s.getVoices(); } catch(_){} });
      }
    } catch (_) {}
  }
  function cancelSpeech() {
    token += 1;
    if (speechTimer !== null) { clearTimeout(speechTimer); speechTimer = null; }
    const s = synth(); if (s) { try { s.cancel(); } catch(_){} }
  }
  function speak(text) {
    if (!voiceOn) return false;
    const content = String(text == null ? '' : text).replace(/\s+/g,' ').trim();
    if (!content) return false;
    const s = synth(); if (!s) return false;
    const v = zhVoice(s);
    if (v.known && !v.voice) return false;
    cancelSpeech();
    const tk = token;
    speechTimer = setTimeout(() => {
      speechTimer = null;
      if (!voiceOn || tk !== token) return;
      try {
        const u = new window.SpeechSynthesisUtterance(content);
        u.lang = 'zh-CN'; u.rate = 0.92; u.pitch = 1.05;
        if (v.voice) u.voice = v.voice;
        s.speak(u);
      } catch (_) {}
    }, 25);
    return true;
  }
  function unlock() {
    warm();
    const c = ensure(); if (!c) return;
    if (!gestureOn && typeof window !== 'undefined') {
      gestureOn = true;
      window.addEventListener('pointerdown', onGesture, { capture:true, passive:true });
      window.addEventListener('touchstart', onGesture, { capture:true, passive:true });
      window.addEventListener('keydown', onGesture, { capture:true, passive:true });
    }
    if (c.state === 'running') { detach(); return; }
    try {
      const p = c.resume();
      if (p && p.then) p.then(() => { if (c.state === 'running') detach(); }).catch(()=>{});
    } catch (_) {}
  }
  function tone(o) {
    if (!ctx || !master) return;
    const { freq=N.C5, at=0, dur=0.26, gain=0.15, type='sine', glideTo=null, overtone=0.18, attack=0.008 } = o || {};
    const t0 = ctx.currentTime + Math.max(0, at), end = t0 + Math.max(0.03, dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(master);
    const osc = ctx.createOscillator();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, glideTo), t0 + dur * 0.85);
    osc.connect(env); osc.start(t0); osc.stop(end + 0.02);
    if (overtone > 0) {
      const o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'sine'; o2.frequency.setValueAtTime(freq*2, t0);
      if (glideTo) o2.frequency.exponentialRampToValueAtTime(Math.max(80, glideTo*2), t0 + dur*0.85);
      g2.gain.setValueAtTime(Math.max(0.0003, gain*overtone), t0);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur*0.65);
      o2.connect(g2); g2.connect(master); o2.start(t0); o2.stop(end + 0.02);
    }
  }
  function noiseBurst(at, dur, gain, freq) {
    if (!ctx || !master) return;
    if (!noiseBuf) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.7));
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i=0;i<len;i++) d[i] = (Math.random()*2-1)*0.6;
    }
    const t0 = ctx.currentTime + Math.max(0, at);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq||2400; f.Q.value=1.1;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001,t0); env.gain.linearRampToValueAtTime(gain,t0+0.04);
    env.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    src.connect(f); f.connect(env); env.connect(master); src.start(t0); src.stop(t0+dur+0.02);
  }
  function dispatch(name) {
    switch (name) {
      case 'tap': tone({freq:620,glideTo:470,dur:0.075,gain:0.18,overtone:0.1}); break;
      case 'step': tone({freq:N.A4,glideTo:N.G4,dur:0.06,gain:0.1,overtone:0.04}); break;
      case 'pop': tone({freq:310,glideTo:840,dur:0.16,gain:0.16,overtone:0.08,attack:0.012}); break;
      case 'correct':
        tone({freq:N.C5,at:0,dur:0.34,gain:0.15,overtone:0.22});
        tone({freq:N.E5,at:0.07,dur:0.34,gain:0.14,overtone:0.22});
        tone({freq:N.G5,at:0.14,dur:0.42,gain:0.15,overtone:0.26}); break;
      case 'wrong':
        tone({freq:N.E4,at:0,dur:0.22,gain:0.12,overtone:0.03,attack:0.02});
        tone({freq:N.C4,at:0.17,dur:0.3,gain:0.1,overtone:0.02,attack:0.02}); break;
      case 'unlock':
        [N.C5,N.E5,N.G5,N.C6,N.E6].forEach((f,i)=>tone({freq:f,at:i*0.06,dur:0.4,gain:0.12,overtone:0.28})); break;
      case 'win':
        [[N.C5,0,0.22],[N.E5,0.11,0.22],[N.G5,0.22,0.24],[N.C6,0.34,0.36],[N.G5,0.5,0.2],[N.C6,0.61,0.24],[N.E6,0.74,0.55]]
          .forEach(([f,at,dur])=>tone({freq:f,at,dur,gain:0.14,overtone:0.24})); break;
      case 'cook':
        noiseBurst(0,0.4,0.06,2500); noiseBurst(0.1,0.28,0.04,1700);
        tone({freq:N.E6,at:0.4,dur:0.46,gain:0.14,overtone:0.3}); break;
      case 'celebrate':
        [N.C5,N.E5,N.G5,N.C6].forEach((f,i)=>tone({freq:f,at:i*0.045,dur:0.85,gain:0.1,overtone:0.2})); break;
      case 'coin':
        tone({freq:N.G5,at:0,dur:0.14,gain:0.13,overtone:0.3});
        tone({freq:N.C6,at:0.08,dur:0.24,gain:0.13,overtone:0.3}); break;
      case 'slice':
        noiseBurst(0,0.14,0.045,1500); tone({freq:840,glideTo:520,dur:0.12,gain:0.09,overtone:0.1}); break;
      case 'tick': tone({freq:900,dur:0.05,gain:0.08,overtone:0.05}); break;
      default: tone({freq:N.C5,dur:0.12,gain:0.08,overtone:0.1});
    }
  }
  function play(name) {
    if (!sfxOn) return;
    const c = ensure(); if (!c) return;
    if (c.state !== 'running') {
      unlock();
      try { const p=c.resume(); if(p&&p.then) p.then(()=>{if(c.state==='running'&&sfxOn)dispatch(name);}).catch(()=>{}); } catch(_){}
      return;
    }
    dispatch(name);
  }
  warm();
  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', onGesture, { capture:true, passive:true });
    window.addEventListener('touchstart', onGesture, { capture:true, passive:true });
    window.addEventListener('keydown', onGesture, { capture:true, passive:true });
    gestureOn = true;
  }
  return {
    unlock, play, speak, cancelSpeech,
    setEnabled(v) {
      sfxOn = Boolean(v);
      if (ctx && master) master.gain.setTargetAtTime(sfxOn ? VOL : 0, ctx.currentTime, 0.015);
      return sfxOn;
    },
    isEnabled() { return sfxOn; },
    setVoiceEnabled(v) { voiceOn = Boolean(v); if (!voiceOn) cancelSpeech(); return voiceOn; },
    isVoiceEnabled() { return voiceOn; },
  };
}
