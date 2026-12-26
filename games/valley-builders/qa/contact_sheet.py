#!/usr/bin/env python3
"""Build a labeled contact sheet of key QA screenshots for rapid visual review."""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'src', 'qa', 'shots')
DEFAULT = [
    'concept', '21-complete',
    'story-01-action', 'story-09-action',
    'story-11-action', 'story-13-action',
    'story-14-action', 'story-16-action',
    'story-20-action', 'ipad-land-valley', 'ipad-port-valley', '00-start',
]
CELL_W, CELL_H = 600, 390
COLS = 3


def main():
    names = sys.argv[1:] or DEFAULT
    rows = (len(names) + COLS - 1) // COLS
    sheet = Image.new('RGB', (COLS * CELL_W, rows * CELL_H), (38, 30, 24))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 17)
    except Exception:
        font = ImageFont.load_default()
    for i, name in enumerate(names):
        p = os.path.join(SHOTS, name + '.png')
        if not os.path.exists(p):
            p = os.path.join(SHOTS, name + '.jpg')
        if not os.path.exists(p):
            continue
        im = Image.open(p).convert('RGB')
        im.thumbnail((CELL_W - 12, CELL_H - 34), Image.Resampling.LANCZOS)
        x = (i % COLS) * CELL_W + (CELL_W - im.width) // 2
        y = (i // COLS) * CELL_H + 28 + (CELL_H - 34 - im.height) // 2
        sheet.paste(im, (x, y))
        draw.text(((i % COLS) * CELL_W + 10, (i // COLS) * CELL_H + 6), name,
                  fill=(255, 244, 220), font=font)
    out = os.path.join(SHOTS, 'contact-sheet.jpg')
    sheet.save(out, quality=85)
    print('Wrote', out)


if __name__ == '__main__':
    main()
