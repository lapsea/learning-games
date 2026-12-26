#!/usr/bin/env python3
"""Generate fully offline Mandarin pronunciation assets for the Hanzi 3D magic game.

Reads data/characters.json, synthesizes each character with macOS `say -v Tingting`,
encodes to low-bitrate mono MP3 with `lame`, and embeds all 500 characters plus
8 child-friendly voice prompts as base64 data URIs in data/audio.js.
"""

import base64
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHARS_JSON = ROOT / "data" / "characters.json"
AUDIO_DIR = ROOT / "audio"
AUDIO_JS = ROOT / "data" / "audio.js"

VOICE = "Tingting"
WORKERS = 8
RETRIES = 2  # retries after the first attempt => up to 3 attempts
MIN_MP3_BYTES = 500
DATA_PREFIX = "data:audio/mp3;base64,"

VOICE_TEXT = {
    "welcome": "欢迎来到魔法森林！",
    "listen": "听一听，这是哪个字？",
    "great": "太棒了！",
    "try": "再听一次，慢慢找哦！",
    "combo": "合字成功！",
    "zone": "新的魔法区域唤醒啦！",
    "victory": "哇！整座魔法森林都醒过来啦！",
    "hint": "仔细听发音，再试一次吧！",
}


def synthesize(text, out_mp3):
    """Synthesize text to a mono 32kbps MP3, retrying on failure.

    Every attempt uses its own TemporaryDirectory, so parallel workers never
    share temporary files.
    """
    out_mp3 = Path(out_mp3)
    last_err = ""
    for attempt in range(RETRIES + 1):
        try:
            with tempfile.TemporaryDirectory(prefix="hanzi_tts_") as td:
                aiff = os.path.join(td, "clip.aiff")
                mp3 = os.path.join(td, "clip.mp3")
                subprocess.run(
                    ["/usr/bin/say", "-v", VOICE, "-o", aiff, text],
                    check=True,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    timeout=60,
                )
                subprocess.run(
                    ["lame", "-b", "32", "--silent", aiff, mp3],
                    check=True,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    timeout=60,
                )
                size = os.path.getsize(mp3)
                if size <= MIN_MP3_BYTES:
                    raise RuntimeError(f"mp3 too small ({size} bytes)")
                out_mp3.parent.mkdir(parents=True, exist_ok=True)
                os.replace(mp3, out_mp3)
                return size
        except Exception as exc:  # noqa: BLE001 - report any TTS/encode failure
            last_err = f"{type(exc).__name__}: {exc}"
            if attempt < RETRIES:
                time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(f"failed to synthesize {text!r}: {last_err}")


def generate():
    chars = [item["c"] for item in json.loads(CHARS_JSON.read_text(encoding="utf-8"))]
    assert len(chars) == 500 and len(set(chars)) == 500, "expected 500 unique characters"

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    tasks = [(ch, ch, AUDIO_DIR / f"{ch}.mp3") for ch in chars]
    tasks += [(f"voice_{key}", text, AUDIO_DIR / f"voice_{key}.mp3")
              for key, text in VOICE_TEXT.items()]

    results = {}
    failures = []
    done = 0
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = {pool.submit(synthesize, text, out): (label, text)
                   for label, text, out in tasks}
        for fut in as_completed(futures):
            label, text = futures[fut]
            try:
                results[label] = fut.result()
            except Exception as exc:  # noqa: BLE001
                failures.append((label, text, str(exc)))
            done += 1
            if done % 100 == 0 or done == len(tasks):
                print(f"progress: {done}/{len(tasks)}", flush=True)

    if failures:
        for label, text, err in failures:
            print(f"ERROR {label} ({text}): {err}", file=sys.stderr)
        raise SystemExit(f"{len(failures)} synthesis failures")

    missing = [ch for ch in chars
               if not (AUDIO_DIR / f"{ch}.mp3").is_file()
               or (AUDIO_DIR / f"{ch}.mp3").stat().st_size <= MIN_MP3_BYTES]
    if missing:
        raise SystemExit(f"{len(missing)} character mp3s missing or too small: {missing[:10]}")
    print(f"verified {len(chars)} character mp3s + {len(VOICE_TEXT)} prompt mp3s")

    def uri(path):
        return DATA_PREFIX + base64.b64encode(path.read_bytes()).decode("ascii")

    hanzi_audio = {ch: uri(AUDIO_DIR / f"{ch}.mp3") for ch in chars}
    hanzi_voice = {key: uri(AUDIO_DIR / f"voice_{key}.mp3") for key in VOICE_TEXT}

    # Single-shot write: avoid slow character-by-character string concatenation.
    content = (
        "window.HANZI_AUDIO = " + json.dumps(hanzi_audio, ensure_ascii=False, separators=(",", ":")) + ";\n"
        + "window.HANZI_VOICE = " + json.dumps(hanzi_voice, ensure_ascii=False, separators=(",", ":")) + ";\n"
    )
    AUDIO_JS.write_text(content, encoding="utf-8")
    print(f"wrote {AUDIO_JS} ({AUDIO_JS.stat().st_size} bytes)")
    return chars


def probe_duration(path):
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(path)],
        text=True,
    ).strip()
    return float(out)


def validate(chars):
    text = AUDIO_JS.read_text(encoding="utf-8")
    m1 = re.search(r"^window\.HANZI_AUDIO = (.+);$", text, re.M)
    m2 = re.search(r"^window\.HANZI_VOICE = (.+);$", text, re.M)
    assert m1 and m2, "missing HANZI_AUDIO or HANZI_VOICE assignment"

    hanzi_audio = json.loads(m1.group(1))
    hanzi_voice = json.loads(m2.group(1))
    assert len(hanzi_audio) == 500, f"HANZI_AUDIO has {len(hanzi_audio)} keys"
    assert len(hanzi_voice) == 8, f"HANZI_VOICE has {len(hanzi_voice)} keys"
    assert set(hanzi_audio) == set(chars), "character keys do not match characters.json"
    assert set(hanzi_voice) == set(VOICE_TEXT), "voice keys do not match prompt spec"

    total_bytes = 0
    for name, mapping in (("HANZI_AUDIO", hanzi_audio), ("HANZI_VOICE", hanzi_voice)):
        for key, val in mapping.items():
            assert isinstance(val, str) and val.startswith(DATA_PREFIX), f"bad prefix: {name}[{key}]"
            raw = base64.b64decode(val[len(DATA_PREFIX):], validate=True)
            assert len(raw) > MIN_MP3_BYTES, f"small payload: {name}[{key}]"
            assert raw[:3] == b"ID3" or raw[:2] in (b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"), \
                f"not an mp3: {name}[{key}]"
            total_bytes += len(raw)

    mp3_files = [AUDIO_DIR / f"{ch}.mp3" for ch in chars]
    mp3_files += [AUDIO_DIR / f"voice_{k}.mp3" for k in VOICE_TEXT]
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        durations = list(pool.map(probe_duration, mp3_files))

    print("=== VALIDATION OK ===")
    print(f"keys: 500 characters + {len(VOICE_TEXT)} voice prompts = 508")
    print(f"audio.js size: {AUDIO_JS.stat().st_size:,} bytes ({AUDIO_JS.stat().st_size / 1024 / 1024:.2f} MB)")
    print(f"decoded mp3 total: {total_bytes:,} bytes ({total_bytes / 1024 / 1024:.2f} MB)")
    print(f"total audio duration: {sum(durations):.1f} s ({sum(durations) / 60:.1f} min)")
    print("sample durations:")
    for idx in (0, 1, 100, 250, 499):
        print(f"  {chars[idx]}: {durations[idx]:.3f} s")
    for i, key in enumerate(VOICE_TEXT):
        print(f"  voice_{key}: {durations[500 + i]:.3f} s")


if __name__ == "__main__":
    validate(generate())
