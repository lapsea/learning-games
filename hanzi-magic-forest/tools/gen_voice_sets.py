#!/usr/bin/env python3
"""Generate offline natural-Chinese voice sets for the Hanzi 3D magic game.

Only standard/natural Chinese voices are included (no novelty voices):
  - Tingting (zh_CN, default) — already in data/audio.js, preview generated here
  - Meijia   (zh_TW) — Taiwan Mandarin
  - Sinji    (zh_HK) — Cantonese, Hong Kong, China

Outputs data/audio_extra.js with window.HANZI_AUDIO_SETS and
window.HANZI_VOICE_PREVIEWS, plus audio/<voice>/*.mp3 source clips.
"""

import base64
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHARS_JSON = ROOT / "data" / "characters.json"
AUDIO_DIR = ROOT / "audio"
AUDIO_EXTRA_JS = ROOT / "data" / "audio_extra.js"
WORKERS = 8
RETRIES = 2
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
PREVIEW_TEXT = "雨，下雨。木，木头。林，树林。"

SETS = [
    ("tingting", "Tingting"),
    ("meijia", "Meijia"),
    ("sinji", "Sinji"),
]


def synthesize(voice, text, out_mp3):
    out_mp3 = Path(out_mp3)
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    last_err = ""
    for attempt in range(RETRIES + 1):
        try:
            with tempfile.TemporaryDirectory(prefix="hanzi_voice_") as td:
                aiff = os.path.join(td, "clip.aiff")
                mp3 = os.path.join(td, "clip.mp3")
                subprocess.run(
                    ["/usr/bin/say", "-v", voice, "-o", aiff, text],
                    check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60,
                )
                subprocess.run(
                    ["lame", "-b", "32", "--silent", aiff, mp3],
                    check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60,
                )
                size = os.path.getsize(mp3)
                if size < MIN_MP3_BYTES:
                    raise RuntimeError("mp3 too small: %d bytes" % size)
                out_mp3.write_bytes(Path(mp3).read_bytes())
                return size
        except Exception as exc:  # noqa: BLE001
            last_err = str(exc)
    raise RuntimeError("synthesize failed for %r/%r: %s" % (voice, text, last_err))


def data_uri(mp3_path):
    return DATA_PREFIX + base64.b64encode(Path(mp3_path).read_bytes()).decode("ascii")


def main():
    chars = [item["c"] for item in json.loads(CHARS_JSON.read_text(encoding="utf-8"))]
    assert len(chars) == 500 and len(set(chars)) == 500, "character table must have 500 unique chars"

    tasks = []
    # Previews for all 3 voices
    for key, voice in SETS:
        tasks.append((voice, PREVIEW_TEXT, AUDIO_DIR / key / "_preview.mp3"))
    # Full sets for the two additional natural voices
    for key, voice in SETS:
        if key == "tingting":
            continue
        vdir = AUDIO_DIR / key
        for c in chars:
            tasks.append((voice, c, vdir / (c + ".mp3")))
        for k, text in VOICE_TEXT.items():
            tasks.append((voice, text, vdir / ("voice_" + k + ".mp3")))

    print("Synthesizing %d clips with natural Chinese voices..." % len(tasks), flush=True)
    done = 0
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futs = {pool.submit(synthesize, v, t, p): (v, t, p) for v, t, p in tasks}
        for fut in as_completed(futs):
            fut.result()
            done += 1
            if done % 100 == 0 or done == len(tasks):
                print("  %d / %d" % (done, len(tasks)), flush=True)

    previews = {key: data_uri(AUDIO_DIR / key / "_preview.mp3") for key, _ in SETS}
    extra = {}
    for key, _ in SETS:
        if key == "tingting":
            continue
        vdir = AUDIO_DIR / key
        char_map = {c: data_uri(vdir / (c + ".mp3")) for c in chars}
        voice_map = {k: data_uri(vdir / ("voice_" + k + ".mp3")) for k in VOICE_TEXT}
        extra[key] = {"chars": char_map, "voices": voice_map}

    js = (
        "// Natural Chinese voice sets generated offline (no novelty voices)\n"
        "window.HANZI_AUDIO_SETS = " + json.dumps(extra, ensure_ascii=False, separators=(",", ":")) + ";\n"
        "window.HANZI_VOICE_PREVIEWS = " + json.dumps(previews, ensure_ascii=False, separators=(",", ":")) + ";\n"
    )
    AUDIO_EXTRA_JS.write_text(js, encoding="utf-8")
    print("Wrote %s (%.2f MB)" % (AUDIO_EXTRA_JS, AUDIO_EXTRA_JS.stat().st_size / 1024 / 1024))
    print("Voices: tingting(zh_CN, default), meijia(zh_TW), sinji(zh_HK)")
    print("Previews: %d | Extra char clips: %d | Extra prompt clips: %d" %
          (len(previews), len(extra) * 500, len(extra) * len(VOICE_TEXT)))


if __name__ == "__main__":
    main()
