"""Pixel art for the page, drawn as plain SVG rectangles and packed into data URIs.
Everything here is original and generated from the grids and numbers below."""
import random
from urllib.parse import quote


class Canvas:
    def __init__(self, w, h):
        self.w, self.h, self.px = w, h, {}

    def dot(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h and c:
            self.px[(x, y)] = c

    def rect(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.dot(xx, yy, c)

    def grid(self, x, y, rows, pal):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in pal:
                    self.dot(x + i, y + j, pal[ch])

    def svg(self, bg=None):
        by = {}
        for y in range(self.h):
            x = 0
            while x < self.w:
                c = self.px.get((x, y))
                if not c:
                    x += 1
                    continue
                x0 = x
                while x < self.w and self.px.get((x, y)) == c:
                    x += 1
                by.setdefault(c, []).append('M%d %dh%dv1h-%dz' % (x0, y, x - x0, x - x0))
        out = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 %d %d' shape-rendering='crispEdges'>" % (self.w, self.h)
        if bg:
            out += "<path fill='%s' d='M0 0h%dv%dh-%dz'/>" % (bg, self.w, self.h, self.w)
        for c, parts in by.items():
            out += "<path fill='%s' d='%s'/>" % (c, ''.join(parts))
        return out + '</svg>'


def uri(svg):
    return 'url("data:image/svg+xml,' + quote(svg, safe="/:=' ") + '")'


def stars(seed, w, h, n_dim, n_mid, n_big, cols=('#4f3f86', '#8f7fd0', '#e9defc')):
    r = random.Random(seed)
    c = Canvas(w, h)
    for _ in range(n_dim):
        c.dot(r.randrange(w), r.randrange(h), cols[0])
    for _ in range(n_mid):
        c.dot(r.randrange(w), r.randrange(h), cols[1])
    for _ in range(n_big):
        x, y = r.randrange(2, w - 2), r.randrange(2, h - 2)
        c.dot(x, y, cols[2])
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            c.dot(x + dx, y + dy, cols[1])
    return c


def block(c, r, x, w, top, base, wall, lit, lit_p, roof=None):
    """One building: a wall with a grid of small windows, a few of them lit."""
    c.rect(x, top, w, base - top, wall)
    if roof:
        c.rect(x, top, w, 1, roof)
    for wy in range(top + 3, base - 2, 4):
        for wx in range(x + 2, x + w - 2, 3):
            if r.random() < lit_p:
                c.rect(wx, wy, 1, 2, r.choice(lit))


def skyline(seed, w, h):
    r = random.Random(seed)
    c = Canvas(w, h)
    x = 0
    while x < w:  # far row
        bw = min(r.choice((9, 12, 12, 15, 18)), w - x)
        top = h - r.randrange(26, 56)
        block(c, r, x, bw, top, h, '#24153f', ('#f6c85a', '#f6c85a', '#ff8fb5'), 0.10, '#2e1b50')
        if bw >= 12 and r.random() < 0.4:  # mast
            c.rect(x + bw // 2, top - 6, 1, 6, '#24153f')
            c.dot(x + bw // 2, top - 7, '#ff5c93')
        x += bw
    x = 0
    while x < w:  # near row
        bw = min(r.choice((12, 15, 18, 21, 24)), w - x)
        top = h - r.randrange(10, 30)
        block(c, r, x, bw, top, h, '#170d2b', ('#ffd447', '#ffd447', '#8ee3ff'), 0.07, '#20123a')
        if r.random() < 0.3:  # water tank
            tx = x + r.randrange(2, max(3, bw - 6))
            c.rect(tx, top - 4, 4, 3, '#170d2b')
            c.rect(tx, top - 1, 1, 1, '#170d2b')
            c.rect(tx + 3, top - 1, 1, 1, '#170d2b')
        x += bw
    return c


HEART = ['.XX.XX.', 'XhXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']


def hero(seed, w=184, h=72):
    r = random.Random(seed)
    c = Canvas(w, h)
    mid = w // 2
    base = h - 8
    # dusk: dark overhead, a magenta glow along the horizon
    bands = ((0, 15, '#150c2b'), (15, 28, '#1f1040'), (28, 38, '#2f1658'), (38, 45, '#4a1d6e'), (45, 51, '#6e2a80'), (51, 57, '#96387f'), (57, base, '#c0507f'))
    for y0, y1, col in bands:
        c.rect(0, y0, w, y1 - y0, col)
    # a little dither where the bands meet
    for y0, y1, col in bands[1:]:
        for x in range(0, w, 2):
            c.dot(x + (y0 % 2), y0 - 1, col)
            c.dot(x + 1 - (y0 % 2), y0, bands[[b[0] for b in bands].index(y0) - 1][2])
    s = stars(seed + 1, w, 40, 30, 14, 5)
    for (x, y), col in s.px.items():
        c.dot(x, y, col)
    # moon, tucked under the end of the title and clear of the pole
    mx, my, mr = mid + 50, 26, 7
    for y in range(-mr, mr + 1):
        for x in range(-mr, mr + 1):
            if x * x + y * y <= mr * mr + 2:
                c.dot(mx + x, my + y, '#ffe9ad')
    for dx, dy in ((-3, -2), (-2, -2), (2, 1), (3, 1), (2, 2), (-1, 3), (-4, 1)):
        c.dot(mx + dx, my + dy, '#eec873')
    # far city, silhouetted against the glow; one taller block behind the two of us
    x = 0
    while x < w:
        bw = min(r.choice((7, 9, 11, 13)), w - x)
        top = base - r.randrange(8, 21)
        block(c, r, x, bw, top, base, '#1c0f38', ('#f6c85a', '#f6c85a', '#ff8fb5'), 0.16, '#2b1a52')
        x += bw
    block(c, r, mid - 17, 34, base - 24, base, '#1c0f38', ('#f6c85a', '#f6c85a', '#ff8fb5'), 0.12, '#2b1a52')
    c.rect(mid - 15, base - 19, 30, 19, '#1c0f38')   # no lit windows behind our heads
    # the roof we are sitting on
    c.rect(0, base, w, 8, '#0d0719')
    c.rect(0, base, w, 1, '#4a2f80')
    c.rect(0, base + 1, w, 1, '#1d1136')
    # roof furniture, kept to the sides
    for bx in (mid - 72, mid + 62):
        c.rect(bx, base - 8, 10, 8, '#0d0719')
        c.rect(bx, base - 8, 10, 1, '#2a1a4a')
        c.rect(bx + 2, base - 6, 6, 1, '#2a1a4a')
        c.rect(bx + 2, base - 4, 6, 1, '#2a1a4a')
    ax = mid - 57
    c.rect(ax, base - 16, 1, 16, '#0d0719')
    c.rect(ax - 2, base - 16, 5, 1, '#0d0719')
    c.rect(ax - 3, base - 18, 1, 2, '#0d0719')
    c.rect(ax + 3, base - 18, 1, 2, '#0d0719')
    # a cat keeping watch
    cat = ['X...X....', 'XXXXX....', 'XeXeX....', 'XXXXX...X', '.XXXXX..X', '.XXXXXX.X', '.XXXXXXXX']
    c.grid(mid + 34, base - 7, cat, {'X': '#0d0719', 'e': '#ffd447'})
    # string lights between two poles
    p0, p1 = mid - 46, mid + 46
    c.rect(p0, 34, 1, base - 34, '#0d0719')
    c.rect(p1, 34, 1, base - 34, '#0d0719')
    cols = ('#ffd447', '#ff5c93', '#8ee3ff')
    for i, x in enumerate(range(p0 + 1, p1)):
        t = (x - p0) / float(p1 - p0)
        y = int(round(35 + 4.5 * (1 - (2 * t - 1) ** 2)))
        c.dot(x, y, '#0d0719')
        if i % 6 == 3:
            c.dot(x, y + 1, cols[(i // 6) % 3])
            c.dot(x, y + 2, cols[(i // 6) % 3])
    # the two of us, seen from behind
    a = ['...hhhhh...', '..hhhhhhh..', '..hhhhhhh..', '..hhhhhhh..', '...hhhhh...', '....sss....', '.jjjjjjjjj.',
         'jjjjjjjjjjj', 'jjjjjjjjjjj', 'jjjjjjjjjjj', 'jjjjjjjjjjj', 'jjjjjjjjjjj', 'jjjjjjjjjjj']
    b = ['...........', '..ggggg....', '.ggggggg...', '.ggggggg...', '.ggggggg...', '.gggggggg..', '..ggggggg..',
         '.kkgggggkk.', 'kkkkgggkkkk', 'kkkkkkkkkkk', 'kkkkkkkkkkk', 'kkkkkkkkkkk', 'kkkkkkkkkkk']
    c.grid(mid - 12, base - 13, a, {'h': '#1a0f1f', 's': '#d99a6c', 'j': '#3f8fe0'})
    c.grid(mid - 1, base - 13, b, {'g': '#f0a23c', 'k': '#ff5c93'})
    c.rect(mid - 3, base - 5, 10, 2, '#3f8fe0')     # an arm round the other
    c.rect(mid + 6, base - 5, 2, 2, '#d99a6c')      # a hand on a shoulder
    c.rect(mid - 12, base - 6, 1, 6, '#2f6fb8')     # shade
    c.rect(mid - 2, base - 3, 1, 3, '#2f6fb8')
    c.rect(mid + 9, base - 4, 1, 4, '#c83a6f')
    c.rect(mid + 2, base - 11, 1, 3, '#d98424')     # a strand of hair
    return c


def emit():
    out = {}
    out['STARS'] = uri(stars(7, 96, 96, 22, 9, 2).svg())
    out['TWINKLE'] = uri(stars(23, 96, 96, 0, 3, 3, ('#4f3f86', '#b8a8f0', '#ffffff')).svg())
    out['SKYLINE'] = uri(skyline(11, 240, 64).svg())
    out['HERO'] = uri(hero(5).svg())
    return out


if __name__ == '__main__':
    art = emit()
    for k, v in art.items():
        print(k, len(v))
    open('art-preview.html', 'w').write("""<!doctype html><meta charset=utf-8><style>
body{margin:0;background:#0f0a1c;color:#fff;font:14px system-ui}
.sky{height:420px;position:relative;background:linear-gradient(#0f0a1c 0 40%%,#170e2c 40%% 62%%,#21123f 62%% 80%%,#2e1654 80%%);}
.sky::before{content:"";position:absolute;inset:0;background:%s 0 0/288px 288px}
.sky::after{content:"";position:absolute;left:0;right:0;bottom:0;height:192px;background:%s 0 100%%/720px 192px repeat-x}
.hero{margin:20px;width:704px;height:288px;background:%s center bottom/736px 288px no-repeat}
.hero.s{width:343px;height:216px;background-size:552px 216px}
</style><div class=sky></div><div style="display:flex;align-items:flex-end"><div class=hero></div><div class="hero s"></div></div>""" % (art['STARS'], art['SKYLINE'], art['HERO']))
