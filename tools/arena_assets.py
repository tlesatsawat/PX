#!/usr/bin/env python3
"""Build Arena / Guild-War UI assets from generated art.

Steps per asset: key the flat background out, crop to the target aspect ratio,
downscale with LANCZOS, then upscale with NEAREST to keep crisp pixel edges.
"""
import os
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from classic_item_sheet import key_background, add_outline  # type: ignore # noqa: E402
except ImportError:
    def key_background(img: Image.Image, tol: int = 28) -> Image.Image:
        """Remove flat corner background color by making near-matching pixels transparent."""
        rgba = img.convert("RGBA")
        px = rgba.load()
        w, h = rgba.size
        bg = px[0, 0][:3]
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if abs(r - bg[0]) <= tol and abs(g - bg[1]) <= tol and abs(b - bg[2]) <= tol:
                    px[x, y] = (r, g, b, 0)
        return rgba

    def add_outline(img: Image.Image, color=(22, 17, 29, 255)) -> Image.Image:
        """Add a 1px dark pixel outline around non-transparent pixels."""
        rgba = img.convert("RGBA")
        w, h = rgba.size
        src = rgba.load()
        out = rgba.copy()
        dst = out.load()
        for y in range(h):
            for x in range(w):
                if src[x, y][3] == 0:
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 0:
                            dst[x, y] = color
                            break
        return out

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scratch', 'gen_arena')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ui', 'arena')

JOBS = [
    # (source, output, target size, pixel-block size, trim)
    ('pvp.jpg', 'arena_banner_pvp.png', (512, 128), 4, False),
    ('gvg.jpg', 'arena_banner_gvg.png', (512, 128), 4, False),
    ('flag_red.jpg', 'team_flag_red.png', (64, 128), 2, True),
    ('flag_blue.jpg', 'team_flag_blue.png', (64, 128), 2, True),
    ('em1.jpg', 'guild_emblem_1.png', (128, 128), 2, True),
    ('em2.jpg', 'guild_emblem_2.png', (128, 128), 2, True),
    ('em3.jpg', 'guild_emblem_3.png', (128, 128), 2, True),
    ('em4.jpg', 'guild_emblem_4.png', (128, 128), 2, True),
    ('em5.jpg', 'guild_emblem_5.png', (128, 128), 2, True),
    ('em6.jpg', 'guild_emblem_6.png', (128, 128), 2, True),
    ('em7.jpg', 'guild_emblem_7.png', (128, 128), 2, True),
    ('em8.jpg', 'guild_emblem_8.png', (128, 128), 2, True),
    ('ready.jpg', 'ic_ready.png', (64, 64), 2, True),
    ('crown.jpg', 'ic_leader_crown.png', (64, 64), 2, True),
]


def crop_box(im, aspect):
    w, h = im.size
    if w / h > aspect:
        nw = int(h * aspect)
        x = (w - nw) // 2
        return (x, 0, x + nw, h)
    nh = int(w / aspect)
    y = (h - nh) // 2
    return (0, y, w, y + nh)


def trim(im):
    box = im.getbbox()
    return im.crop(box) if box else im


def build(src, dst, size, block, do_trim):
    im = Image.open(os.path.join(SRC, src)).convert('RGBA')
    im = key_background(im, tol=58)
    if do_trim:
        im = trim(im)
    w, h = size
    im = im.crop(crop_box(im, w / h))
    if do_trim:
        # fit inside target, keep alpha padding
        pad = Image.new('RGBA', size, (0, 0, 0, 0))
        im.thumbnail((w - 2, h - 2), Image.LANCZOS)
        pad.paste(im, ((w - im.width) // 2, (h - im.height) // 2), im)
        im = pad
    small = im.resize((max(1, w // block), max(1, h // block)), Image.LANCZOS)
    alpha = small.getchannel('A').point(lambda a: 255 if a > 110 else 0)
    rgb = small.convert('RGB').quantize(colors=96, method=Image.MEDIANCUT).convert('RGB')
    small = rgb.convert('RGBA')
    small.putalpha(alpha)
    out = small.resize(size, Image.NEAREST)
    out = add_outline(out, (22, 17, 29, 255))
    out.save(os.path.join(OUT, dst))
    print('wrote', dst, out.size)


def main():
    os.makedirs(OUT, exist_ok=True)
    for job in JOBS:
        build(*job)


if __name__ == '__main__':
    main()
