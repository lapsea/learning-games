#!/usr/bin/env python3
"""Bundle Little Valley Builders into one offline HTML file."""
import os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(ROOT, 'dist', 'valley-builders.html')

def read(name):
    with open(os.path.join(SRC, name), 'r', encoding='utf-8') as f:
        return f.read()

html = read('index.html')
css = read('styles.css')
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>')

js_files = ['stories.js', 'audio-data.js', 'audio.js', 'vehicles.js', 'world.js', 'game.js']
for jsf in js_files:
    tag = '<script src="%s"></script>' % jsf
    p = os.path.join(SRC, jsf)
    if not os.path.exists(p):
        print('  (pending) %s' % jsf)
        html = html.replace(tag, '')
        continue
    with open(p, 'r', encoding='utf-8') as f:
        code = f.read()
    # Prevent accidental </script> inside string literals
    code = code.replace('</script>', '<\\/script>')
    html = html.replace(tag, '<script>\n' + code + '\n</script>')

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    f.write(html)

# Also expose an unbundled dev copy for live server testing
with open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8') as f:
    src_html = read('index.html').replace('src/', 'src/')
    f.write(src_html)

size = os.path.getsize(OUT)
print('Built %s (%.1f KB)' % (OUT, size / 1024))
missing = [j for j in js_files if ('<script src="%s">' % j) in html]
if missing:
    print('WARNING: unresolved script tags:', missing)
    sys.exit(1)
