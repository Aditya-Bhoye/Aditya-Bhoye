"""Builds assets/banner-v2.svg: a sky banner with floating 3D shapes and app logos.

  python tools/hero/build.py PlusJakartaSans.ttf     (run from the repository root)

sprites.webp is a 4x3 sheet of 440 px renders made by scene.js (three.js),
with soft shadows added by shadow.py.
Text is drawn as outlines from Plus Jakarta Sans (SIL Open Font License), so it looks
the same on every device. CSS and SMIL only, so it plays in a README <img>.
"""
import sys, io, math, random, base64, os
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools.subset import Options, Subsetter
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, CX = 1200, 384, 600

def face(wght):
    font = TTFont(sys.argv[1])
    opt = Options(layout_features=[], notdef_outline=True)
    s = Subsetter(opt)  # only the letters used, or instancing takes half a minute
    s.populate(unicodes=range(32, 127))
    s.subset(font)
    return instantiateVariableFont(font, {"wght": wght}, optimize=False)

def line(font, text, size, cx, y, track=0):
    gs, cmap, k = font.getGlyphSet(), font.getBestCmap(), size / font["head"].unitsPerEm
    adv = [gs[cmap[ord(c)]].width * k + track for c in text]
    w = sum(adv) - track
    x, pen = cx - w / 2, SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    for c, a in zip(text, adv):
        gs[cmap[ord(c)]].draw(TransformPen(pen, (k, 0, 0, -k, x, y)))
        x += a
    return pen.getCommands(), w

bold, semi = face(800), face(600)
name, nw = line(bold, "Aditya Bhoye", 98, CX, 166, -3)
sub, _ = line(semi, "Full-stack and machine learning engineer", 23, CX, 215)

# Floating things: sheet index, centre x, centre y, size, seconds, delay, drift, tilt
ITEMS = [
    (4, 318, 28, 150, 6.5, 0, 9, 4),      # cursor
    (0, 118, 112, 138, 7.0, -2, 12, -4),  # Veron
    (5, 62, 322, 188, 8.0, -4, 9, 5),     # code coin
    (2, 262, 296, 132, 6.2, -1, 12, 5),   # Flox
    (8, 906, 28, 150, 7.4, -3, 9, -5),    # rocket
    (1, 1082, 104, 146, 6.8, -5, 12, 4),  # Homedex
    (3, 934, 292, 130, 7.2, -2.5, 12, -5),# Ecora
    (10, 1122, 306, 212, 8.4, -1.5, 8, 3),# laptop
    (6, 984, 196, 72, 5.6, -3.5, 10, 6),  # growth arrow
    (9, 216, 192, 74, 6.0, -4.5, 10, -6), # magnifier
    (11, 34, 208, 18, 5.0, -1, 14, 0),
    (11, 1172, 200, 16, 5.4, -3, 14, 0),
    (11, 770, 28, 14, 4.8, -2, 12, 0),
    (11, 430, 346, 15, 5.2, -4, 12, 0),
]
sheet = Image.open(f"{HERE}/sprites.webp").convert("RGBA")
defs, uses, css = [], [], []
for i in sorted({t[0] for t in ITEMS}):
    size = max(t[3] for t in ITEMS if t[0] == i)
    px = min(440, round(size * 2.2))
    im = sheet.crop((i % 4 * 440, i // 4 * 440, i % 4 * 440 + 440, i // 4 * 440 + 440)).resize((px, px), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "WEBP", quality=90, alpha_quality=90, method=3)
    defs.append(f'<image id="o{i}" width="100" height="100" href="data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}"/>')
for n, (i, x, y, s, dur, delay, dy, rot) in enumerate(ITEMS):
    css.append(f"@keyframes f{n}{{from{{transform:translateY({-dy}px) rotate({-rot}deg)}}to{{transform:translateY({dy}px) rotate({rot}deg)}}}}"
               f".f{n}{{animation:f{n} {dur / 2:g}s ease-in-out {delay}s infinite alternate}}")
    uses.append(f'<g transform="translate({x} {y})"><g class="f{n}"><use href="#o{i}" transform="scale({s / 100}) translate(-50 -50)"/></g></g>')

# Sparkles round the name and over the letters: a fixed seed keeps builds stable
rnd = random.Random(12)
spots = [(CX + math.cos(a) * (nw / 2 + 14), 132 + math.sin(a) * 60) for a in (j / 9 * math.tau + rnd.uniform(-.2, .2) for j in range(9))]
spots += [(CX - nw / 2 + nw * f, rnd.uniform(98, 150)) for f in (.12, .37, .6, .86)]
def star(r, w): return f"M0,{-r}C{w},{-w} {w},{-w} {r},0C{w},{w} {w},{w} 0,{r}C{-w},{w} {-w},{w} {-r},0C{-w},{-w} {-w},{-w} 0,{-r}Z"
glints = []
for x, y in spots:
    r, d, b = rnd.randint(12, 24), rnd.uniform(3.2, 5.2), -rnd.uniform(0, 5)
    t = f'dur="{d:.1f}s" begin="{b:.1f}s" repeatCount="indefinite" keyTimes="0;.2;.5;1"'
    glints.append(f'<g transform="translate({x:.0f} {y:.0f})"><g opacity="0"><animate attributeName="opacity" values="0;1;0;0" {t}/>'
                  f'<g><animateTransform attributeName="transform" type="scale" values=".1;1;.2;.1" {t}/>'
                  f'<circle r="{r * .7:.1f}" fill="url(#halo)"/><path d="{star(r, 2.2)}" fill="#fff"/></g></g></g>')

TITLES = ["Founder of Veron and Homedex", "Desktop, phone and web apps", "Rust, Flutter and PyTorch"]
L = 3.5 * len(TITLES)
pills = []
for n, s in enumerate(TITLES):
    d, _ = line(semi, s, 21, CX, 280)
    a, z = n / len(TITLES), (n + 1) / len(TITLES)
    e = .4 / L
    if n == 0: v, k = "1;1;0;0;1", f"0;{z - e:.4f};{z:.4f};{1 - e:.4f};1"
    else: v, k = "0;0;1;1;0;0", f"0;{a:.4f};{a + e:.4f};{z - e:.4f};{z - .0001:.4f};1"
    pills.append(f'<path d="{d}" fill="#fff" opacity="{int(n == 0)}"><animate attributeName="opacity" values="{v}" keyTimes="{k}" dur="{L}s" repeatCount="indefinite"/></path>')

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="Aditya Bhoye. Full-stack and machine learning engineer. {'. '.join(TITLES)}.">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a84ff"/><stop offset=".45" stop-color="#4aa5ff"/><stop offset="1" stop-color="#b9dcff"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="sweep" x1="0" y1="0" x2="260" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8fd0ff" stop-opacity="0"/><stop offset=".5" stop-color="#6fc0ff" stop-opacity=".9"/><stop offset="1" stop-color="#8fd0ff" stop-opacity="0"/><animateTransform attributeName="gradientTransform" type="translate" values="0 0;1200 0;1200 0" keyTimes="0;.45;1" dur="7s" repeatCount="indefinite"/></linearGradient>
<clipPath id="card"><rect width="{W}" height="{H}" rx="24"/></clipPath>
{"".join(defs)}
</defs>
<style>{"".join(css)}@media (prefers-reduced-motion:reduce){{g{{animation:none!important}}}}</style>
<g clip-path="url(#card)">
<rect width="{W}" height="{H}" fill="url(#sky)"/>
{"".join(uses)}
<path d="{name}" fill="#0a5fc4" opacity=".22" transform="translate(0 2.5)"/>
<path d="{name}" fill="#fff"/><path d="{name}" fill="url(#sweep)"/>
{"".join(glints)}
<path d="{sub}" fill="#fff"/>
<rect x="{CX - 200}" y="244" width="400" height="58" rx="29" fill="#0e0f12"/>
{"".join(pills)}
</g>
</svg>
'''
open(sys.argv[2] if len(sys.argv) > 2 else "assets/banner-v2.svg", "w", encoding="utf-8", newline="\n").write(svg)
print("name width", round(nw), "| svg KB", len(svg) // 1024)
