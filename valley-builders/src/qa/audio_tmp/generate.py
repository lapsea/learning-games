#!/usr/bin/env python3
"""Offline audio generator for Little Valley Builders.

Produces real spoken English with macOS `say -v Samantha` and procedural SFX
with numpy, encodes everything to compact mono 24kHz 48kbps MP3 and writes
src/audio-data.js as window.VALLEY_AUDIO_DATA.
"""
import base64
import json
import math
import os
import subprocess
import wave

import numpy as np

ROOT = "/Users/harvey/AI Agent/WorkBuddy/spaces/2026_12_25_22-14-56"
TMP = os.path.join(ROOT, "src", "qa", "audio_tmp")
OUT = os.path.join(ROOT, "src", "audio-data.js")
SR = 24000
RNG = np.random.default_rng(20261225)

WORDS = {
    "bulldozer": "Bulldozer!",
    "excavator": "Excavator!",
    "dumptruck": "Dump truck!",
    "crane": "Crane!",
    "mixer": "Mixer!",
    "hammer": "Hammer!",
    "saw": "Saw!",
    "ladder": "Ladder!",
    "roof": "Roof!",
    "paint": "Paint!",
    "bridge": "Bridge!",
    "dam": "Dam!",
    "river": "River!",
    "tractor": "Tractor!",
    "seed": "Seeds!",
    "wateringcan": "Watering can!",
    "tree": "Tree!",
    "fence": "Fence!",
    "windmill": "Windmill!",
    "valley": "Valley!",
}

PHRASES = {
    "yes": "Yes!",
    "try_again": "Try again!",
    "listen": "Listen!",
    "hooray": "Hooray!",
    "story_done": "Great job!",
    "valley_complete": "You built the valley!",
    "lets_build": "Let's build!",
}


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"command failed: {cmd}\n{r.stderr}")


def encode_mp3(infile, outfile):
    """Trim silence, keep a tiny lead-in, resample cleanly, encode mono mp3."""
    af = (
        "aresample=24000,"
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB:"
        "stop_periods=1:stop_duration=0.12:stop_threshold=-45dB,"
        "adelay=35:all=1,apad=pad_dur=0.05"
    )
    run([
        "ffmpeg", "-y", "-v", "error", "-i", infile,
        "-af", af, "-ac", "1", "-ar", "24000",
        "-c:a", "libmp3lame", "-b:a", "48k", outfile,
    ])


def speech_clip(text, key):
    aiff = os.path.join(TMP, f"sp_{key}.aiff")
    mp3 = os.path.join(TMP, f"{key}.mp3")
    run(["say", "-v", "Samantha", "-r", "155", "-o", aiff, text])
    encode_mp3(aiff, mp3)
    return mp3


# ---------- DSP helpers ----------
def t_axis(n):
    return np.arange(n, dtype=np.float64) / SR


def env_ad(n, attack=0.005, decay=0.15, curve=2.0):
    t = t_axis(n)
    a = np.clip(t / max(attack, 1e-4), 0.0, 1.0)
    d = np.clip(1.0 - t / max(decay, 1e-4), 0.0, 1.0) ** curve
    return a * d


def fade(n, fi=0.008, fo=0.04):
    t = t_axis(n)
    dur = n / SR
    return np.clip(t / max(fi, 1e-4), 0, 1) * np.clip((dur - t) / max(fo, 1e-4), 0, 1)


def noise(n, color="white"):
    w = RNG.standard_normal(n)
    if color == "white":
        return w
    # FFT-shaped noise
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    freqs[0] = 1.0
    if color == "pink":
        spec /= np.sqrt(freqs)
    elif color == "brown":
        spec /= freqs
    elif color == "low":
        spec /= (1.0 + (freqs / 400.0) ** 2)
    out = np.fft.irfft(spec, n=n)
    return out / (np.std(out) + 1e-9)


def band_noise(n, lo, hi):
    w = RNG.standard_normal(n)
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    mask = ((freqs >= lo) & (freqs <= hi)).astype(np.float64)
    # gentle skirts
    mask += 0.25 * ((freqs >= lo * 0.7) & (freqs < lo))
    mask += 0.25 * ((freqs > hi) & (freqs <= hi * 1.4))
    out = np.fft.irfft(spec * mask, n=n)
    return out / (np.std(out) + 1e-9)


def lowpass(x, cutoff):
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
    spec /= (1.0 + (freqs / cutoff) ** 3)
    return np.fft.irfft(spec, n=len(x))


def add(buf, sig, at):
    i = int(at * SR)
    if i < 0:
        sig = sig[-i:]
        i = 0
    j = min(len(buf), i + len(sig))
    if j > i:
        buf[i:j] += sig[: j - i]


def marimba(freq, dur=0.42, amp=0.55):
    n = int(dur * SR)
    t = t_axis(n)
    e = env_ad(n, 0.003, dur, 2.2)
    sig = (
        np.sin(2 * np.pi * freq * t)
        + 0.28 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 14)
        + 0.10 * np.sin(2 * np.pi * freq * 3.98 * t) * np.exp(-t * 26)
    )
    click = band_noise(n, 900, 3200) * np.exp(-t * 140) * 0.12
    return amp * e * (sig + click)


def write_wav(path, sig):
    x = np.asarray(sig, dtype=np.float64)
    peak = np.max(np.abs(x)) + 1e-9
    if peak > 0.9:
        x = x * (0.9 / peak)
    pcm = np.clip(x * 32767.0, -32768, 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def make_sfx():
    sfx = {}

    # correct: bright two-note marimba chime (C6 -> E6)
    n = int(0.7 * SR)
    b = np.zeros(n)
    add(b, marimba(1046.5, 0.38, 0.62), 0.0)
    add(b, marimba(1318.5, 0.46, 0.68), 0.115)
    sfx["correct"] = b * fade(n, 0.001, 0.05)

    # wrong: soft gentle low boop, non-punishing
    dur = 0.38
    n = int(dur * SR)
    t = t_axis(n)
    freq = 235.0 - 45.0 * (t / dur)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    b = (np.sin(phase) + 0.18 * np.sin(2 * phase)) * env_ad(n, 0.018, dur, 1.8)
    b = lowpass(b, 900) * 0.55
    sfx["wrong"] = b * fade(n, 0.005, 0.03)

    # engine: warm diesel rumble ~1.2s
    dur = 1.2
    n = int(dur * SR)
    t = t_axis(n)
    f = 48.0 + 3.5 * np.sin(2 * np.pi * 1.7 * t) + 1.2 * np.sin(2 * np.pi * 7.0 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    rumble = 0.55 * np.sin(ph) + 0.28 * np.sin(2 * ph) + 0.14 * np.sin(3 * ph)
    rattle = band_noise(n, 120, 620) * (0.5 + 0.5 * np.sin(2 * np.pi * 11.0 * t))
    chug = 0.72 + 0.28 * np.sin(2 * np.pi * 11.0 * t)
    e = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.22, 0, 1)
    sfx["engine"] = (rumble * 0.75 + rattle * 0.22) * chug * e * 0.72

    # dig: gravel scrape + thud
    dur = 0.72
    n = int(dur * SR)
    t = t_axis(n)
    scrape = band_noise(n, 550, 3800) * env_ad(n, 0.02, 0.55, 1.5) * 0.34
    grit = noise(n, "white") * (RNG.random(n) > 0.985) * np.exp(-t * 3) * 0.18
    thud_n = int(0.32 * SR)
    tt = t_axis(thud_n)
    thud = (np.sin(2 * np.pi * (88 - 28 * tt / 0.32) * tt) + 0.25 * band_noise(thud_n, 80, 350))
    thud *= np.exp(-tt * 13) * 0.7
    b = scrape + grit
    add(b, thud, 0.30)
    sfx["dig"] = b * fade(n, 0.005, 0.04)

    # scoop: hydraulic whirr + dirt rustle
    dur = 0.88
    n = int(dur * SR)
    t = t_axis(n)
    f = 170 + 145 * (t / dur) + 8 * np.sin(2 * np.pi * 6 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    whirr = (np.sin(ph) + 0.22 * np.sin(2 * ph)) * 0.28
    rustle = band_noise(n, 400, 2600) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5 * 0.30
    sfx["scoop"] = (whirr + rustle) * fade(n, 0.03, 0.09) * 0.85

    # dump: rumbling gravel cascade
    dur = 1.08
    n = int(dur * SR)
    t = t_axis(n)
    rumble = lowpass(noise(n, "brown"), 320) * env_ad(n, 0.03, dur, 1.3) * 0.22
    gravel = band_noise(n, 700, 4200) * env_ad(n, 0.02, 0.95, 1.6) * 0.26
    ticks = np.zeros(n)
    for _ in range(75):
        at = float(RNG.uniform(0.03, 0.92))
        ln = int(0.012 * SR)
        tn = t_axis(ln)
        tick = band_noise(ln, 1000, 5000) * np.exp(-tn * 260) * float(RNG.uniform(0.06, 0.22))
        add(ticks, tick, at)
    sfx["dump"] = (rumble + gravel + ticks) * fade(n, 0.005, 0.06)

    # lift: pulley/creak rising
    dur = 0.95
    n = int(dur * SR)
    t = t_axis(n)
    f = 240 + 240 * (t / dur) ** 1.2 + 18 * np.sin(2 * np.pi * 9.5 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    creak = (np.sin(ph) + 0.30 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph))
    fric = band_noise(n, 900, 2800) * (0.5 + 0.5 * np.sin(2 * np.pi * 9.5 * t)) * 0.12
    sfx["lift"] = (creak * 0.32 + fric) * fade(n, 0.04, 0.10) * 0.9

    # pour: wet concrete whoosh + gloop bubbles
    dur = 1.02
    n = int(dur * SR)
    t = t_axis(n)
    whoosh = band_noise(n, 220, 1500) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.8 * 0.36
    low = lowpass(noise(n, "brown"), 260) * 0.16
    gloop = np.zeros(n)
    for _ in range(18):
        at = float(RNG.uniform(0.05, 0.9))
        ln = int(0.055 * SR)
        tt = t_axis(ln)
        f0 = float(RNG.uniform(140, 340))
        f1 = f0 * float(RNG.uniform(1.3, 2.0))
        ph = 2 * np.pi * np.cumsum(f0 + (f1 - f0) * tt / (ln / SR)) / SR
        b = np.sin(ph) * env_ad(ln, 0.004, 0.05, 2.0) * float(RNG.uniform(0.05, 0.13))
        add(gloop, b, at)
    sfx["pour"] = (whoosh + low + gloop) * fade(n, 0.03, 0.08)

    # hammer: wood tap x2
    dur = 0.7
    n = int(dur * SR)
    b = np.zeros(n)
    for at in (0.0, 0.30):
        ln = int(0.19 * SR)
        tt = t_axis(ln)
        modes = (
            0.65 * np.sin(2 * np.pi * 390 * tt) * np.exp(-tt * 24)
            + 0.35 * np.sin(2 * np.pi * 760 * tt) * np.exp(-tt * 38)
            + 0.18 * np.sin(2 * np.pi * 1210 * tt) * np.exp(-tt * 55)
        )
        knock = band_noise(ln, 300, 2600) * np.exp(-tt * 120) * 0.45
        add(b, (modes + knock) * 0.7, at)
    sfx["hammer"] = b * fade(n, 0.002, 0.03)

    # saw: short wood buzz
    dur = 0.78
    n = int(dur * SR)
    t = t_axis(n)
    rasp = (np.sin(2 * np.pi * 88 * t) > 0).astype(np.float64) * 2 - 1
    body = band_noise(n, 500, 3400) * (0.6 + 0.4 * rasp)
    wood = np.sin(2 * np.pi * 560 * t) * 0.10 * (0.5 + 0.5 * rasp)
    e = np.clip(t / 0.04, 0, 1) * np.clip((dur - t) / 0.12, 0, 1)
    sfx["saw"] = (body * 0.28 + wood) * lowpass(e * np.ones(n), 6000) * 0.9

    # splash: water splash
    dur = 0.82
    n = int(dur * SR)
    t = t_axis(n)
    burst = band_noise(n, 800, 6000) * env_ad(n, 0.006, 0.55, 2.2) * 0.36
    body = band_noise(n, 200, 900) * np.exp(-t * 6) * 0.16
    bubbles = np.zeros(n)
    for _ in range(14):
        at = float(RNG.uniform(0.04, 0.55))
        ln = int(0.05 * SR)
        tt = t_axis(ln)
        f0 = float(RNG.uniform(350, 900))
        ph = 2 * np.pi * np.cumsum(f0 * (1 + 1.4 * tt / (ln / SR))) / SR
        add(bubbles, np.sin(ph) * env_ad(ln, 0.003, 0.045, 2.0) * 0.09, at)
    sfx["splash"] = (burst + body + bubbles) * fade(n, 0.002, 0.04)

    # plant: soft pop + soil rustle
    dur = 0.34
    n = int(dur * SR)
    t = t_axis(n)
    f = 280 + 420 * np.clip(t / 0.11, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    pop = np.sin(ph) * env_ad(n, 0.004, 0.14, 2.2) * 0.45
    soil = band_noise(n, 600, 2800) * env_ad(n, 0.01, 0.25, 1.6) * 0.16
    sfx["plant"] = (pop + soil) * fade(n, 0.002, 0.03)

    # pop: cheerful bubble pop
    dur = 0.24
    n = int(dur * SR)
    t = t_axis(n)
    f = 420 + 620 * np.clip(t / 0.075, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    b = np.sin(ph) * env_ad(n, 0.002, 0.16, 2.6) * 0.55
    click = band_noise(n, 1500, 4500) * np.exp(-t * 170) * 0.16
    sfx["pop"] = (b + click) * fade(n, 0.001, 0.02)

    # celebrate: short major arpeggio + sparkle
    dur = 1.25
    n = int(dur * SR)
    b = np.zeros(n)
    for i, freq in enumerate((523.25, 659.25, 783.99, 1046.5)):
        add(b, marimba(freq, 0.45, 0.44), 0.0 + i * 0.115)
    for i, freq in enumerate((1567.98, 2093.0, 2637.02)):
        add(b, marimba(freq, 0.34, 0.20), 0.50 + i * 0.075)
    sfx["celebrate"] = b * fade(n, 0.002, 0.06)

    paths = {}
    for key, sig in sfx.items():
        wav = os.path.join(TMP, f"sfx_{key}.wav")
        mp3 = os.path.join(TMP, f"{key}.mp3")
        write_wav(wav, sig)
        # SFX need instant start, so no silenceremove (would clip quiet attack)
        run([
            "ffmpeg", "-y", "-v", "error", "-i", wav,
            "-af", "aresample=24000,apad=pad_dur=0.02",
            "-ac", "1", "-ar", "24000",
            "-c:a", "libmp3lame", "-b:a", "48k", mp3,
        ])
        paths[key] = mp3
    return paths


def main():
    os.makedirs(TMP, exist_ok=True)
    clips = {}
    for key, text in WORDS.items():
        clips[f"word_{key}"] = speech_clip(text, f"word_{key}")
    for key, text in PHRASES.items():
        clips[key] = speech_clip(text, key)
    clips.update(make_sfx())

    data = {}
    for key, path in sorted(clips.items()):
        with open(path, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("ascii")
        data[key] = "data:audio/mp3;base64," + b64

    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// Auto-generated offline audio assets (Samantha TTS + procedural SFX).\n")
        f.write("// Mono 24kHz 48kbps MP3 data URIs, safe for file:// playback on iOS Safari.\n")
        f.write("window.VALLEY_AUDIO_DATA = ")
        json.dump(data, f, separators=(",", ":"), ensure_ascii=True)
        f.write(";\n")

    print(f"assets: {len(data)}  bytes: {os.path.getsize(OUT)}")
    for k in ("word_bulldozer", "word_dumptruck", "valley_complete", "correct", "celebrate"):
        print(" ", k, os.path.getsize(clips[k]))


if __name__ == "__main__":
    main()
