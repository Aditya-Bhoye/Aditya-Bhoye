"""Adds a soft shadow under each sprite: python shadow.py sheet.png sprites.webp"""
import sys
from PIL import Image, ImageFilter
i = Image.open(sys.argv[1]).convert("RGBA")
out = Image.new("RGBA", i.size)
for n in range(12):
    x, y = n % 4 * 440, n // 4 * 440
    c = i.crop((x, y, x + 440, y + 440))
    m = Image.new("L", (440, 440))
    m.paste(c.getchannel("A").point(lambda v: v * .42), (8, 16))
    s = Image.new("RGBA", (440, 440), (8, 50, 140, 0))
    s.putalpha(m.filter(ImageFilter.GaussianBlur(11)))
    s.alpha_composite(c)
    out.paste(s, (x, y))
out.save(sys.argv[2], lossless=True)
