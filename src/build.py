"""Build index.html from the files in this folder.

    python3 src/build.py

head.html is the page head and stylesheet, app.js is the script, art.py draws the pixel art
and fonts/ holds the typefaces. Everything is embedded, so index.html stays a single file.
"""
import base64
import os
import sys
from urllib.parse import quote

sys.dont_write_bytecode = True
import art  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(HERE, 'fonts', '')
LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'
FONTS = [
    ('Press Start 2P', 'press-start-2p-latin-400-normal.woff2', LATIN),
    ('Silkscreen', 'silkscreen-latin-400-normal.woff2', LATIN),
    ('Jersey 10', 'jersey-10-latin-400-normal.woff2', LATIN),
    ('Jersey 10', 'jersey-10-latin-ext-400-normal.woff2', LATIN_EXT),
]


def uri(svg):
    return 'url("data:image/svg+xml,' + quote(svg, safe="/:=' ") + '")'


def frame(colour):
    return uri("<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' shape-rendering='crispEdges'>"
               "<path fill='%s' d='M4 0h4v4h-4zM0 4h4v4h-4zM8 4h4v4h-4zM4 8h4v4h-4z'/></svg>" % colour)


def icon(colour, d, box=16):
    return uri("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 %d %d' shape-rendering='crispEdges'><path fill='%s' d='%s'/></svg>" % (box, box, colour, d))


fonts = '\n'.join(
    "@font-face { font-family: \"%s\"; font-style: normal; font-weight: 400; font-display: block; "
    "src: url(data:font/woff2;base64,%s) format(\"woff2\"); unicode-range: %s; }"
    % (name, base64.b64encode(open(F + path, 'rb').read()).decode(), rng) for name, path, rng in FONTS)

frames = {'edge': '#46307a', 'edge2': '#7254b8', 'black': '#07040d', 'gold': '#ffd447', 'red': '#ff6b6b', 'mint': '#5ef2c0'}
vars_ = ' '.join('--f-%s: %s;' % (k, frame(v)) for k, v in frames.items())
vars_ += ' --i-chev: %s;' % icon('#bcabdf', 'M3 5h2v2h-2zM5 7h2v2h-2zM7 9h2v2h-2zM9 7h2v2h-2zM11 5h2v2h-2z')
vars_ += ' --i-play: %s;' % icon('#8ee3ff', 'M2 0h2v12h-2zM4 2h2v8h-2zM6 4h2v4h-2z', 12)

heart = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='-1 -1 9 8' shape-rendering='crispEdges'>"
         "<path fill='#ff5c93' d='M1 0h2v1h-2zM4 0h2v1h-2zM0 1h7v2h-7zM1 3h5v1h-5zM2 4h3v1h-3zM3 5h1v1h-1z'/><path fill='#fff' d='M1 1h1v1h-1z'/></svg>")

pieces = art.emit()
head = open(os.path.join(HERE, 'head.html'), encoding='utf-8').read()
head = head.replace('/*@@FONTS@@*/', fonts).replace('/*@@VARS@@*/', vars_)
head = head.replace('@@ICON@@', 'data:image/svg+xml,' + quote(heart, safe="/:=' "))
for k, v in pieces.items():
    head = head.replace('@@' + k + '@@', v)
assert '@@' not in head, head[head.index('@@') - 40: head.index('@@') + 40]
app = open(os.path.join(HERE, 'app.js'), encoding='utf-8').read()
assert '@@' not in app and '</script' not in app.lower()
out = head.rstrip('\n') + '\n' + app.rstrip('\n') + '\n</script>\n</body>\n</html>\n'
with open(os.path.join(HERE, os.pardir, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(out)
print(len(out.split('\n')), 'lines', len(out), 'bytes')
