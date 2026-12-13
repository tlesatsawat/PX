#!/usr/bin/env python3
"""
High-Craft 128-Bit Pixel Art Generator for Pixel Legends Online:
- 6 New Boss Sprites (transparent RGBA PNGs at exact required sizes: 160/180/200px)
  * Sylphina Forest Queen extracted cleanly from Nano Banana 128-bit artwork
  * Queen Ant Carmin, Ironbeard Pirate King, Omega Mecha Titan, Shadow Lord Malakor,
    Primordial Dragon Bahamut + Commander Lyra NPC portrait crafted on crisp pixel-art
    grids with 5-tone shading, rim lighting, Bayer dithering, and clean dark outlines.
- 6 New Widescreen 1280x720 Dungeon Stage Backgrounds (authored on crisp 320x180
  pixel-art canvases with parallax horizons, architecture, volumetric lighting,
  clouds/nebula/reflections, and upscaled 4x NEAREST to razor-sharp 1280x720 PNGs).
"""
import collections
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path('/Users/chind/Desktop/pixel-legends-online')
ARTIFACT_DIR = Path('/Users/chind/.gemini/antigravity/brain/1a5befb9-6918-4d70-92dc-ff0a421e9563')
BOSS_DIR = ROOT / 'assets/sprites/bosses'
STAGE_DIR = ROOT / 'assets/pve_stages'
PREVIEW_DIR = ARTIFACT_DIR / 'scratch'

BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
]


def lerp(a, b, t):
    return a + (b - a) * t


def lerp_rgb(c1, c2, t):
    t = max(0.0, min(1.0, t))
    return (
        int(round(lerp(c1[0], c2[0], t))),
        int(round(lerp(c1[1], c2[1], t))),
        int(round(lerp(c1[2], c2[2], t))),
    )


def dither_rgb(x, y, c1, c2, t):
    t = max(0.0, min(1.0, t))
    b = (BAYER4[y & 3][x & 3] + 0.5) / 16.0
    # Quantize to 6 steps with Bayer dithering for authentic Hi-Bit pixel art
    steps = 6
    scaled = t * steps
    idx = int(scaled)
    frac = scaled - idx
    if frac > b:
        idx = min(steps, idx + 1)
    return lerp_rgb(c1, c2, idx / steps)


def add_pixel_outline(img: Image.Image, outline_col=(20, 12, 26, 255)) -> Image.Image:
    w, h = img.size
    out = img.copy()
    src = img.load()
    dst = out.load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if src[x, y][3] == 0:
                if (src[x - 1, y][3] > 160 or src[x + 1, y][3] > 160 or
                        src[x, y - 1][3] > 160 or src[x, y + 1][3] > 160):
                    dst[x, y] = outline_col
    return out


def shade_ellipse(im: Image.Image, bbox, ramp, light_dir=(-0.45, -0.55)):
    """Draw a rich 5-tone pixel-shaded ellipse with specular & rim highlight."""
    x0, y0, x1, y1 = [int(round(v)) for v in bbox]
    cx = (x0 + x1) * 0.5
    cy = (y0 + y1) * 0.5
    rx = max(1.0, (x1 - x0) * 0.5)
    ry = max(1.0, (y1 - y0) * 0.5)
    px = im.load()
    w, h = im.size
    lx, ly = light_dir
    for y in range(max(0, y0), min(h, y1 + 1)):
        for x in range(max(0, x0), min(w, x1 + 1)):
            nx = (x - cx) / rx
            ny = (y - cy) / ry
            d2 = nx * nx + ny * ny
            if d2 <= 1.0:
                nz = math.sqrt(max(0.0, 1.0 - d2))
                dot = nx * lx + ny * ly + nz * 0.72
                # Specular peak + subtle back-rim light
                rim = 0.22 if (d2 > 0.72 and nx > 0.35) else 0.0
                val = max(0.0, min(1.0, (dot + 0.35) * 0.65 + rim))
                # Bayer-quantized ramp lookup
                n_ramp = len(ramp) - 1
                s = val * n_ramp
                i = int(s)
                if i < n_ramp and (s - i) > (BAYER4[y & 3][x & 3] + 0.5) / 16.0:
                    i += 1
                col = ramp[max(0, min(n_ramp, i))]
                px[x, y] = (*col, 255)


def shade_poly(im: Image.Image, pts, ramp, light_dir=(-0.4, -0.6)):
    """Draw a pixel-shaded polygon with directional ramp + dither."""
    if len(pts) < 3:
        return
    w, h = im.size
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    min_x, max_x = max(0, int(min(xs))), min(w - 1, int(max(xs)))
    min_y, max_y = max(0, int(min(ys))), min(h - 1, int(max(ys)))
    span_x = max(1.0, max_x - min_x)
    span_y = max(1.0, max_y - min_y)
    mpx = mask.load()
    px = im.load()
    lx, ly = light_dir
    n_ramp = len(ramp) - 1
    for y in range(min_y, max_y + 1):
        for x in range(min_x, max_x + 1):
            if mpx[x, y]:
                ux = (x - min_x) / span_x - 0.5
                uy = (y - min_y) / span_y - 0.5
                val = max(0.0, min(1.0, 0.55 + ux * lx + uy * ly))
                s = val * n_ramp
                i = int(s)
                if i < n_ramp and (s - i) > (BAYER4[y & 3][x & 3] + 0.5) / 16.0:
                    i += 1
                px[x, y] = (*ramp[max(0, min(n_ramp, i))], 255)


def draw_glow_orb(im: Image.Image, cx, cy, r, core_col, mid_col, outer_col):
    px = im.load()
    w, h = im.size
    for y in range(max(0, int(cy - r)), min(h, int(cy + r) + 1)):
        for x in range(max(0, int(cx - r)), min(w, int(cx + r) + 1)):
            d = math.hypot(x - cx, y - cy) / max(1.0, r)
            if d <= 1.0:
                if d < 0.38:
                    col, a = core_col, 255
                elif d < 0.70:
                    col, a = lerp_rgb(core_col, mid_col, (d - 0.38) / 0.32), 235
                else:
                    col, a = outer_col, int(200 * (1.0 - (d - 0.70) / 0.30))
                if a > 25:
                    br, bg, bb, ba = px[x, y]
                    fa = a / 255.0
                    nr = int(min(255, br * (1 - fa) + col[0] * fa))
                    ng = int(min(255, bg * (1 - fa) + col[1] * fa))
                    nb = int(min(255, bb * (1 - fa) + col[2] * fa))
                    px[x, y] = (nr, ng, nb, max(ba, a))


# =============================================================================
# 1. EXTRACT SYLPHINA FOREST QUEEN (NANO BANANA ARTWORK -> 160x160 TRANSPARENT)
# =============================================================================
def extract_sylphina(out_path: Path):
    src_path = ARTIFACT_DIR / 'sylphina_forest_queen_boss_1797137211079.jpg'
    raw = Image.open(src_path).convert('RGBA')
    w, h = raw.size
    px = raw.load()

    def is_mag(r, g, b):
        return r > 125 and b > 125 and (min(r, b) - g) > 42

    vis = bytearray(w * h)
    bg = bytearray(w * h)
    q = collections.deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_mag(*px[x, y][:3]):
                idx = y * w + x
                if not vis[idx]:
                    vis[idx] = bg[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if is_mag(*px[x, y][:3]):
                idx = y * w + x
                if not vis[idx]:
                    vis[idx] = bg[idx] = 1
                    q.append((x, y))
    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not vis[idx] and is_mag(*px[nx, ny][:3]):
                    vis[idx] = bg[idx] = 1
                    q.append((nx, ny))

    # Enclosed pure magenta pockets (between antlers, vines, staff, wings)
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if vis[idx]:
                continue
            r, g, b, _ = px[x, y]
            if r > 215 and b > 215 and g < 85:
                pq = collections.deque([(x, y)])
                vis[idx] = bg[idx] = 1
                while pq:
                    cx, cy = pq.popleft()
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if not vis[nidx] and is_mag(*px[nx, ny][:3]):
                                vis[nidx] = bg[nidx] = 1
                                pq.append((nx, ny))

    for y in range(h):
        ro = y * w
        for x in range(w):
            if bg[ro + x]:
                px[x, y] = (0, 0, 0, 0)

    # 3-pass boundary magenta despill
    for _ in range(3):
        clr, dsp = [], []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                if any(px[x + dx, y + dy][3] == 0 for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy):
                    ex = min(r, b) - g
                    if ex > 24:
                        clr.append((x, y))
                    elif ex > 5:
                        cap = int(g + ex * 0.15)
                        dsp.append((x, y, min(r, cap), g, min(b, cap), a))
        for x, y in clr:
            px[x, y] = (0, 0, 0, 0)
        for x, y, r, g, b, a in dsp:
            px[x, y] = (r, g, b, a)

    bbox = raw.getbbox()
    cropped = raw.crop(bbox)
    target = 160
    scale = min((target - 8) / cropped.width, (target - 8) / cropped.height)
    nw, nh = int(round(cropped.width * scale)), int(round(cropped.height * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    rpx = resized.load()
    for y in range(nh):
        for x in range(nw):
            r, g, b, a = rpx[x, y]
            if a < 90:
                rpx[x, y] = (0, 0, 0, 0)
            elif a > 205:
                rpx[x, y] = (r, g, b, 255)
    canvas = Image.new('RGBA', (target, target), (0, 0, 0, 0))
    canvas.alpha_composite(resized, ((target - nw) // 2, (target - nh) // 2))
    canvas.save(out_path, 'PNG', optimize=True)


# =============================================================================
# 2. HAND-CRAFTED 128-BIT PIXEL ART BOSSES (drawn at 80/90/100 base -> 2x crisp)
# =============================================================================
def build_queen_ant(out_path: Path):
    """Boss 1: Queen Ant Carmin (160x160) — Crimson armored fire ant queen."""
    im = Image.new('RGBA', (80, 80), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)

    CRIMSON = [(68, 12, 20), (118, 22, 30), (176, 38, 36), (226, 72, 48), (255, 146, 86)]
    OBSIDIAN = [(28, 18, 32), (50, 34, 56), (78, 56, 86), (112, 86, 122), (160, 134, 174)]
    GOLD = [(110, 62, 16), (168, 108, 24), (222, 162, 38), (252, 212, 74), (255, 246, 176)]
    ACID = [(110, 185, 20), (168, 232, 34), (228, 255, 110)]
    WING = [(160, 58, 24), (218, 104, 38), (255, 176, 82), (255, 226, 152)]

    # Back fiery translucent chitin wings
    shade_poly(im, [(38, 32), (56, 8), (74, 14), (68, 30), (48, 36)], WING, (-0.3, -0.7))
    shade_poly(im, [(42, 35), (66, 18), (77, 27), (64, 38), (48, 40)], WING, (-0.2, -0.6))
    # Wing veins
    dr.line([(42, 31), (67, 15)], fill=(120, 34, 16, 255), width=1)
    dr.line([(46, 35), (72, 25)], fill=(120, 34, 16, 255), width=1)

    # Back legs
    for lx, midx, fx in [(28, 22, 18), (38, 36, 34), (50, 54, 58)]:
        dr.line([(lx, 46), (midx, 56), (fx, 68)], fill=(68, 16, 24, 255), width=3)
        dr.line([(lx, 46), (midx, 56), (fx, 68)], fill=(168, 42, 38, 255), width=1)

    # Massive segmented glowing abdomen (right side)
    shade_ellipse(im, (42, 32, 75, 62), CRIMSON)
    # Dark chitin bands + molten acid veins
    for rx in (52, 60, 68):
        dr.arc([rx - 8, 34, rx + 8, 60], 280, 80, fill=(44, 10, 18, 255), width=2)
        dr.arc([rx - 7, 36, rx + 7, 58], 295, 65, fill=(210, 245, 58, 255), width=1)
    # Stinger tip
    shade_poly(im, [(72, 52), (79, 57), (71, 59)], OBSIDIAN)
    draw_glow_orb(im, 77, 57, 4, (240, 255, 160), (168, 232, 34), (90, 170, 20))

    # Thorax armor with golden ridge plates
    shade_ellipse(im, (24, 32, 48, 52), CRIMSON)
    shade_poly(im, [(28, 32), (38, 27), (46, 33), (38, 39)], GOLD)

    # Front armored legs (foreground)
    for lx, midx, fx in [(25, 16, 12), (34, 30, 26), (45, 48, 52)]:
        dr.line([(lx, 48), (midx, 59), (fx, 72)], fill=(48, 12, 20, 255), width=3)
        dr.line([(lx, 48), (midx, 59), (fx, 72)], fill=(215, 68, 46, 255), width=1)
        dr.rectangle([fx - 1, 71, fx + 1, 73], fill=(252, 212, 74, 255))

    # Fierce Queen Head (facing LEFT)
    shade_ellipse(im, (10, 24, 32, 46), CRIMSON)
    # Royal golden jagged crown + horns
    shade_poly(im, [(15, 25), (12, 13), (20, 21), (24, 10), (27, 21), (33, 15), (30, 26)], GOLD)
    # Sweeping antennae
    dr.line([(16, 24), (8, 14), (4, 18)], fill=(42, 12, 20, 255), width=2)
    dr.line([(16, 24), (8, 14), (4, 18)], fill=(240, 110, 52, 255), width=1)
    # Glowing eyes
    draw_glow_orb(im, 16, 33, 4, (255, 255, 200), (255, 195, 40), (220, 80, 16))
    dr.rectangle([14, 32, 17, 34], fill=(255, 250, 180, 255))
    # Menacing mandibles dripping neon acid
    shade_poly(im, [(12, 39), (4, 43), (8, 47), (16, 44)], OBSIDIAN)
    shade_poly(im, [(14, 42), (7, 48), (12, 51), (19, 45)], OBSIDIAN)
    draw_glow_orb(im, 6, 48, 5, (230, 255, 150), (160, 238, 36), (60, 150, 16))
    # Floating venom orb beside queen
    draw_glow_orb(im, 8, 58, 3, (235, 255, 150), (150, 230, 34), (60, 140, 16))

    im = add_pixel_outline(im, (24, 8, 14, 255))
    im.resize((160, 160), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_pirate_king(out_path: Path):
    """Boss 2: Ironbeard Pirate King (160x160) — Steel-skeleton pirate captain."""
    im = Image.new('RGBA', (80, 80), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)

    NAVY = [(18, 26, 48), (30, 44, 78), (48, 68, 114), (76, 102, 154), (118, 146, 196)]
    CRIMSON = [(76, 14, 24), (132, 24, 38), (192, 38, 50), (236, 74, 72), (255, 146, 128)]
    STEEL = [(48, 56, 70), (82, 94, 112), (128, 142, 164), (178, 192, 212), (232, 242, 252)]
    GOLD = [(110, 62, 16), (168, 108, 24), (222, 162, 38), (252, 212, 74), (255, 246, 176)]
    WOOD = [(56, 30, 16), (92, 52, 26), (134, 80, 40), (172, 112, 60)]

    # Flowing tattered captain cape behind
    shade_poly(im, [(46, 26), (72, 34), (76, 62), (66, 58), (62, 68), (52, 60), (44, 52)], CRIMSON)

    # Heavy pirate boots & armored legs
    shade_poly(im, [(32, 56), (40, 56), (39, 74), (28, 74)], STEEL)
    shade_poly(im, [(44, 56), (52, 56), (56, 74), (45, 74)], STEEL)
    dr.rectangle([28, 70, 39, 75], fill=(42, 24, 18, 255))
    dr.rectangle([45, 70, 56, 75], fill=(42, 24, 18, 255))

    # Captain armored coat & gold sash
    shade_poly(im, [(28, 32), (56, 32), (60, 62), (24, 62)], NAVY)
    # Ribcage steel armor chest
    shade_ellipse(im, (34, 34, 48, 49), STEEL)
    for ry in (37, 41, 45):
        dr.line([(36, ry), (46, ry)], fill=(28, 32, 44, 255), width=1)
    # Gold belt + buckle + powder keg at waist
    dr.rectangle([27, 49, 57, 54], fill=(168, 108, 24, 255))
    dr.rectangle([38, 48, 45, 55], fill=(252, 212, 74, 255))
    shade_ellipse(im, (52, 46, 64, 59), WOOD)
    dr.line([(53, 50), (63, 50)], fill=(70, 78, 92, 255), width=1)
    dr.line([(53, 55), (63, 55)], fill=(70, 78, 92, 255), width=1)
    draw_glow_orb(im, 60, 44, 4, (255, 250, 180), (255, 130, 24), (210, 44, 16))

    # Gold shoulder epaulets
    shade_ellipse(im, (24, 30, 36, 39), GOLD)
    shade_ellipse(im, (48, 30, 60, 39), GOLD)

    # Skull Head (facing LEFT) + flaming iron-chain beard
    shade_ellipse(im, (30, 16, 50, 35), STEEL)
    # Glowing cyan eye sockets
    draw_glow_orb(im, 35, 24, 3, (230, 255, 255), (56, 216, 255), (16, 110, 180))
    draw_glow_orb(im, 42, 24, 3, (230, 255, 255), (56, 216, 255), (16, 110, 180))
    # Iron-braided beard with glowing ember tips
    shade_poly(im, [(31, 30), (47, 30), (45, 43), (39, 46), (33, 42)], STEEL)
    draw_glow_orb(im, 34, 42, 3, (255, 235, 140), (255, 110, 24), (190, 36, 12))
    draw_glow_orb(im, 40, 45, 3, (255, 235, 140), (255, 110, 24), (190, 36, 12))

    # Grand Tricorn Captain Hat with Gold Trim & Skull Crest
    shade_poly(im, [(18, 18), (34, 5), (52, 6), (62, 18), (48, 22), (28, 21)], CRIMSON)
    dr.line([(19, 18), (34, 6), (52, 7), (61, 18)], fill=(252, 212, 74, 255), width=2)
    shade_ellipse(im, (36, 10, 44, 18), GOLD)

    # Floating Triple-Barrel Hand Cannon beside him on LEFT (ready to fire left!)
    shade_poly(im, [(4, 34), (24, 32), (26, 48), (6, 47)], STEEL)
    dr.rectangle([4, 34, 23, 38], fill=(128, 142, 164, 255))
    dr.rectangle([4, 39, 24, 43], fill=(92, 104, 124, 255))
    dr.rectangle([5, 44, 23, 47], fill=(70, 80, 96, 255))
    dr.rectangle([16, 32, 22, 48], fill=(222, 162, 38, 255))
    draw_glow_orb(im, 5, 40, 5, (255, 250, 200), (255, 145, 36), (220, 48, 16))

    im = add_pixel_outline(im, (16, 12, 24, 255))
    im.resize((160, 160), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_mecha_titan(out_path: Path):
    """Boss 4: Omega Mecha Titan (180x180) — Arcane sky-citadel mecha colossus."""
    im = Image.new('RGBA', (90, 90), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)

    WHITE_STEEL = [(68, 78, 98), (110, 124, 148), (164, 178, 202), (212, 224, 242), (246, 250, 255)]
    GUNMETAL = [(28, 34, 48), (48, 58, 76), (76, 88, 112), (112, 126, 152)]
    GOLD = [(118, 72, 18), (178, 118, 28), (232, 174, 46), (255, 222, 88), (255, 248, 184)]

    # Twin Shoulder Missile Pods
    shade_poly(im, [(20, 10), (34, 10), (36, 26), (18, 26)], GUNMETAL)
    shade_poly(im, [(56, 10), (70, 10), (72, 26), (54, 26)], GUNMETAL)
    for mx in (23, 29, 59, 65):
        for my in (14, 20):
            dr.rectangle([mx, my, mx + 3, my + 3], fill=(238, 56, 62, 255))
            dr.point((mx + 1, my + 1), fill=(255, 220, 160, 255))

    # Heavy Mechanical Legs & Thrusters
    shade_poly(im, [(26, 56), (40, 56), (38, 84), (20, 84)], WHITE_STEEL)
    shade_poly(im, [(50, 56), (64, 56), (70, 84), (52, 84)], WHITE_STEEL)
    shade_poly(im, [(22, 68), (38, 68), (37, 74), (21, 74)], GOLD)
    shade_poly(im, [(52, 68), (68, 68), (69, 74), (53, 74)], GOLD)
    dr.rectangle([18, 80, 39, 85], fill=(48, 58, 76, 255))
    dr.rectangle([51, 80, 72, 85], fill=(48, 58, 76, 255))

    # Colossal Armored Torso & Shoulder Pauldrons
    shade_poly(im, [(24, 24), (66, 24), (60, 58), (30, 58)], WHITE_STEEL)
    shade_poly(im, [(14, 22), (32, 22), (30, 40), (14, 36)], GOLD)
    shade_poly(im, [(58, 22), (76, 22), (76, 36), (60, 40)], GOLD)

    # Glowing Cyan Plasma Reactor Core in Chest
    shade_ellipse(im, (36, 33, 54, 51), GUNMETAL)
    draw_glow_orb(im, 45, 42, 8, (235, 255, 255), (56, 226, 255), (14, 118, 198))

    # Mecha Head & Crimson Optic Visor + V-Fin Crest
    shade_poly(im, [(34, 12), (56, 12), (54, 26), (36, 26)], WHITE_STEEL)
    shade_poly(im, [(45, 13), (32, 4), (42, 14), (45, 5), (48, 14), (58, 4)], GOLD)
    dr.rectangle([37, 17, 51, 21], fill=(24, 14, 26, 255))
    dr.rectangle([38, 18, 48, 20], fill=(255, 46, 68, 255))
    dr.rectangle([39, 18, 43, 19], fill=(255, 220, 180, 255))

    # Floating Rail-Laser Cannon on Left Forearm
    shade_poly(im, [(3, 38), (24, 36), (26, 52), (4, 50)], GUNMETAL)
    shade_poly(im, [(5, 40), (22, 39), (22, 43), (5, 43)], GOLD)
    draw_glow_orb(im, 5, 44, 6, (240, 255, 255), (52, 232, 255), (20, 120, 220))

    # Right Hexagonal Energy Shield Emitter
    shade_poly(im, [(68, 38), (82, 42), (84, 56), (72, 62), (64, 52)], GUNMETAL)
    draw_glow_orb(im, 75, 50, 7, (220, 255, 255), (60, 200, 255), (32, 96, 200))

    im = add_pixel_outline(im, (16, 20, 34, 255))
    im.resize((180, 180), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_shadow_lord(out_path: Path):
    """Boss 5: Shadow Lord Malakor (180x180) — Blood-moon dark sorcerer demon lord."""
    im = Image.new('RGBA', (90, 90), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)

    OBSIDIAN = [(22, 16, 36), (40, 28, 62), (66, 48, 96), (98, 76, 134), (146, 122, 186)]
    CLOAK = [(34, 12, 32), (68, 18, 44), (112, 26, 54), (162, 38, 62), (214, 72, 86)]
    GOLD = [(110, 62, 18), (172, 112, 28), (228, 170, 48), (255, 220, 96)]

    # Orbiting Blood-Moon Crescent Sigil behind shoulders
    draw_glow_orb(im, 48, 28, 22, (255, 92, 92), (195, 22, 48), (92, 8, 28))
    # Cut inner crescent to make dramatic moon ring
    dr.ellipse([36, 16, 62, 42], fill=(22, 12, 34, 255))
    dr.arc([28, 8, 68, 48], 0, 360, fill=(240, 62, 74, 255), width=2)

    # Floating tattered dark-crimson royal cloak (levitating)
    shade_poly(im, [(28, 30), (66, 30), (76, 78), (64, 70), (56, 84), (46, 72), (36, 84), (24, 72)], CLOAK)
    # Obsidian chest plate + crimson rune core
    shade_poly(im, [(34, 30), (58, 30), (54, 58), (38, 58)], OBSIDIAN)
    shade_poly(im, [(24, 28), (38, 28), (36, 40), (22, 38)], OBSIDIAN)
    shade_poly(im, [(54, 28), (68, 28), (70, 38), (56, 40)], OBSIDIAN)
    dr.line([(36, 32), (56, 32)], fill=(228, 170, 48, 255), width=2)
    draw_glow_orb(im, 46, 42, 6, (255, 200, 200), (236, 34, 68), (110, 12, 42))

    # Hooded Demon Head + Curved Crimson-Tipped Horns
    shade_poly(im, [(35, 14), (57, 14), (60, 31), (32, 31)], OBSIDIAN)
    dr.ellipse([38, 19, 54, 30], fill=(14, 8, 22, 255))
    # Sweeping horns
    shade_poly(im, [(36, 16), (22, 4), (28, 14), (34, 20)], CLOAK)
    shade_poly(im, [(56, 16), (70, 4), (64, 14), (58, 20)], CLOAK)
    # Glowing blood-red eyes
    draw_glow_orb(im, 42, 24, 3, (255, 230, 220), (255, 36, 56), (160, 10, 28))
    draw_glow_orb(im, 49, 24, 3, (255, 230, 220), (255, 36, 56), (160, 10, 28))

    # Floating Wicked Shadow-Crystal Staff on Left
    dr.line([(16, 16), (14, 78)], fill=(38, 24, 58, 255), width=3)
    dr.line([(16, 16), (14, 78)], fill=(128, 96, 168, 255), width=1)
    shade_poly(im, [(10, 18), (16, 6), (22, 18), (16, 26)], GOLD)
    draw_glow_orb(im, 16, 15, 7, (255, 210, 235), (220, 44, 120), (110, 18, 96))

    im = add_pixel_outline(im, (14, 6, 24, 255))
    im.resize((180, 180), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_bahamut(out_path: Path):
    """Boss 6: Primordial Dragon Bahamut (200x200) — Ultimate golden celestial dragon."""
    im = Image.new('RGBA', (100, 100), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)

    GOLD = [(108, 60, 12), (168, 102, 20), (224, 158, 36), (254, 212, 74), (255, 248, 178)]
    SAPPHIRE = [(18, 32, 76), (32, 58, 126), (54, 98, 184), (96, 156, 236), (176, 220, 255)]
    SOLAR = [(210, 88, 16), (246, 152, 28), (255, 216, 82), (255, 252, 210)]

    # Massive spread celestial wings (left & right behind torso)
    shade_poly(im, [(46, 44), (8, 8), (6, 36), (16, 48), (26, 40), (34, 54)], GOLD, (-0.5, -0.5))
    shade_poly(im, [(12, 16), (10, 34), (22, 42), (38, 44)], SAPPHIRE)
    shade_poly(im, [(56, 44), (94, 8), (96, 38), (86, 52), (76, 42), (66, 56)], GOLD, (0.4, -0.5))
    shade_poly(im, [(88, 16), (90, 36), (78, 44), (62, 44)], SAPPHIRE)
    # Wing bone spines
    for pts in [[(46, 42), (10, 10)], [(46, 44), (10, 35)], [(56, 42), (92, 10)], [(56, 44), (92, 36)]]:
        dr.line(pts, fill=(255, 244, 168, 255), width=2)

    # Sweeping armored tail curving right-bottom
    shade_poly(im, [(58, 74), (82, 72), (94, 60), (90, 78), (74, 88), (56, 84)], GOLD)
    shade_poly(im, [(90, 60), (98, 52), (95, 68)], SAPPHIRE)

    # Powerful Dragon Legs & Claws
    shade_poly(im, [(32, 66), (46, 66), (42, 92), (26, 92)], SAPPHIRE)
    shade_poly(im, [(54, 66), (68, 66), (74, 92), (58, 92)], SAPPHIRE)
    for cx in (26, 32, 38, 60, 66, 72):
        dr.polygon([(cx, 91), (cx - 2, 96), (cx + 2, 95)], fill=(255, 244, 176, 255))

    # Armored Draconic Chest & Solar Core
    shade_ellipse(im, (34, 38, 68, 76), SAPPHIRE)
    shade_poly(im, [(42, 42), (60, 42), (57, 72), (45, 72)], GOLD)
    for gy in (48, 55, 62, 68):
        dr.line([(44, gy), (58, gy)], fill=(120, 68, 16, 255), width=1)
    draw_glow_orb(im, 51, 52, 8, (255, 255, 230), (255, 212, 74), (230, 120, 20))

    # Fierce Crowned Dragon Neck & Head (facing LEFT!)
    shade_poly(im, [(38, 26), (56, 28), (58, 46), (40, 44)], SAPPHIRE)
    shade_poly(im, [(20, 20), (48, 18), (54, 34), (24, 36)], GOLD)
    # Roaring jaw
    shade_poly(im, [(22, 33), (42, 32), (40, 40), (24, 39)], GOLD)
    # Crown horns & blazing mane
    shade_poly(im, [(42, 18), (56, 4), (50, 18), (62, 10), (54, 24)], SOLAR)
    shade_poly(im, [(34, 18), (38, 6), (44, 18)], GOLD)
    # Solar-white piercing eye
    draw_glow_orb(im, 34, 25, 4, (255, 255, 255), (255, 236, 120), (240, 140, 24))
    # Floating Lightning-Solar Orb near roaring jaws!
    draw_glow_orb(im, 14, 33, 8, (255, 255, 255), (120, 224, 255), (255, 204, 60))

    im = add_pixel_outline(im, (20, 12, 28, 255))
    im.resize((200, 200), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_npc_commander(out_path: Path):
    """NPC Guide Portrait: Commander Lyra (128x128) for Story Cutscene Overlay."""
    im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    ARMOR = [(46, 56, 84), (82, 100, 142), (138, 160, 204), (198, 214, 242), (242, 248, 255)]
    GOLD = [(120, 70, 18), (186, 124, 30), (238, 184, 54), (255, 232, 118)]
    HAIR = [(128, 34, 52), (184, 52, 72), (232, 92, 104), (255, 164, 158)]
    SKIN = [(186, 132, 104), (228, 178, 144), (252, 216, 186), (255, 238, 218)]

    # Cape & flowing hair back
    shade_poly(im, [(14, 22), (50, 22), (54, 60), (10, 60)], HAIR)
    # Knight armor shoulders & breastplate
    shade_poly(im, [(10, 42), (54, 42), (58, 62), (6, 62)], ARMOR)
    shade_poly(im, [(10, 40), (24, 40), (22, 50), (8, 48)], GOLD)
    shade_poly(im, [(40, 40), (54, 40), (56, 48), (42, 50)], GOLD)
    draw_glow_orb(im, 32, 50, 4, (220, 255, 255), (56, 198, 255), (24, 96, 188))
    # Face
    shade_ellipse(im, (20, 18, 44, 42), SKIN)
    # Bangs & Golden Circlet
    shade_poly(im, [(18, 18), (32, 8), (46, 18), (44, 25), (36, 20), (28, 24), (20, 24)], HAIR)
    shade_poly(im, [(20, 17), (32, 12), (44, 17), (32, 19)], GOLD)
    # Expressive anime-pixel eyes
    for ex in (25, 36):
        dr.rectangle([ex, 27, ex + 3, 31], fill=(24, 36, 78, 255))
        dr.rectangle([ex + 1, 28, ex + 2, 30], fill=(74, 178, 255, 255))
        dr.point((ex + 1, 28), fill=(255, 255, 255, 255))
    dr.line([(29, 36), (35, 36)], fill=(184, 98, 92, 255), width=1)

    im = add_pixel_outline(im, (22, 14, 32, 255))
    im.resize((128, 128), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


# =============================================================================
# 3. 6 WIDESCREEN 1280x720 PIXEL-ART DUNGEON STAGE BACKGROUNDS (320x180 -> 4x)
# =============================================================================
def fill_sky_gradient(im: Image.Image, stops):
    w, h = im.size
    px = im.load()
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]
            t1, c1 = stops[i + 1]
            if t0 <= t <= t1:
                lt = (t - t0) / max(1e-5, t1 - t0)
                for x in range(w):
                    px[x, y] = (*dither_rgb(x, y, c0, c1, lt), 255)
                break


def draw_mountain_ridge(im, y_base, amp, freq, phase, col_top, col_bot, seed=1):
    w, h = im.size
    rng = random.Random(seed)
    pts = []
    for x in range(0, w + 8, 6):
        y = y_base - int(abs(math.sin(x * freq + phase)) * amp + rng.randint(-5, 5))
        pts.append((x, y))
    poly = [(0, h)] + pts + [(w, h)]
    shade_poly(im, poly, [col_bot, lerp_rgb(col_bot, col_top, 0.5), col_top], (0.0, -1.0))


def build_stage_ant_nest(out_path: Path):
    """Stage 1: Subterranean Ant Nest (1280x720)."""
    im = Image.new('RGBA', (320, 180), (0, 0, 0, 255))
    fill_sky_gradient(im, [(0.0, (24, 10, 14)), (0.45, (64, 22, 18)), (0.78, (118, 42, 20)), (1.0, (44, 16, 12))])
    dr = ImageDraw.Draw(im)
    # Dramatic diagonal shafts of warm cavern light
    for sx in (55, 160, 255):
        overlay = Image.new('RGBA', (320, 180), (0, 0, 0, 0))
        ImageDraw.Draw(overlay).polygon([(sx, 0), (sx + 26, 0), (sx - 24, 150), (sx - 56, 150)], fill=(255, 196, 86, 36))
        im.alpha_composite(overlay)
    # Distant crimson cavern arches & honeycomb tunnels
    draw_mountain_ridge(im, 126, 38, 0.025, 0.5, (92, 34, 24), (42, 14, 16), seed=11)
    for hx, hy, hr in [(44, 96, 14), (92, 104, 18), (168, 92, 22), (242, 100, 16), (288, 108, 12)]:
        dr.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=(22, 8, 12, 255), outline=(146, 56, 28, 255))
        draw_glow_orb(im, hx, hy + 4, int(hr * 0.65), (235, 255, 120), (168, 220, 32), (82, 120, 18))
    # Stalactites hanging from ceiling
    for x in range(0, 320, 16):
        sh = 14 + (x * 7) % 24
        shade_poly(im, [(x, 0), (x + 14, 0), (x + 7, sh)], [(36, 12, 16), (78, 28, 22), (118, 48, 28)])
    # Glowing acid-amber subterranean river in lower cavern
    dr.rectangle([0, 142, 320, 180], fill=(42, 16, 14, 255))
    for rx in range(20, 300, 28):
        draw_glow_orb(im, rx, 156, 16, (230, 255, 120), (175, 224, 34), (80, 118, 20))
    # Foreground crystal clusters
    for cx, cy in [(22, 148), (126, 152), (286, 146)]:
        shade_poly(im, [(cx - 6, cy + 12), (cx, cy - 14), (cx + 7, cy + 12)], [(140, 72, 16), (232, 156, 36), (255, 232, 120)])
        shade_poly(im, [(cx + 4, cy + 12), (cx + 11, cy - 6), (cx + 14, cy + 12)], [(120, 62, 14), (212, 134, 30), (255, 214, 96)])
    im.resize((1280, 720), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_stage_sunken_bay(out_path: Path):
    """Stage 2: Sunken Shipwreck Bay (1280x720)."""
    im = Image.new('RGBA', (320, 180), (0, 0, 0, 255))
    fill_sky_gradient(im, [(0.0, (14, 18, 42)), (0.38, (46, 36, 74)), (0.64, (132, 62, 68)), (0.76, (204, 116, 62)), (1.0, (14, 30, 48))])
    dr = ImageDraw.Draw(im)
    # Storm clouds & pale moon
    draw_glow_orb(im, 252, 34, 18, (255, 246, 212), (218, 188, 146), (112, 82, 108))
    for cx, cy, rw, rh in [(56, 34, 48, 14), (144, 44, 58, 16), (224, 52, 46, 12)]:
        shade_ellipse(im, (cx - rw, cy - rh, cx + rw, cy + rh), [(26, 22, 48), (52, 42, 76), (92, 62, 92)])
    # Jagged sea cliffs left & right
    draw_mountain_ridge(im, 122, 42, 0.032, 1.2, (48, 46, 72), (18, 22, 38), seed=22)
    # Sunken Pirate Galleon silhouette + tattered sails + glowing lantern
    shade_poly(im, [(186, 122), (274, 108), (262, 136), (192, 136)], [(24, 16, 24), (58, 36, 32), (96, 58, 40)])
    dr.line([(228, 116), (222, 54)], fill=(42, 26, 24, 255), width=3)
    dr.line([(206, 72), (244, 68)], fill=(42, 26, 24, 255), width=2)
    shade_poly(im, [(208, 73), (242, 69), (236, 98), (224, 92), (212, 100)], [(54, 56, 74), (96, 102, 122), (144, 152, 174)])
    draw_glow_orb(im, 262, 110, 9, (220, 255, 220), (54, 232, 174), (16, 110, 92))
    # Ocean waves with sunset shimmer
    for y in range(126, 180):
        t = (y - 126) / 54.0
        col = lerp_rgb((28, 72, 98), (10, 22, 38), t)
        dr.line([(0, y), (320, y)], fill=(*col, 255))
        if y % 5 == 0:
            for wx in range((y * 7) % 24, 320, 28):
                dr.line([(wx, y), (wx + 12, y)], fill=(86, 164, 190, 255))
    im.resize((1280, 720), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_stage_elder_forest(out_path: Path):
    """Stage 3: Forbidden Elder Forest (1280x720)."""
    im = Image.new('RGBA', (320, 180), (0, 0, 0, 255))
    fill_sky_gradient(im, [(0.0, (8, 22, 26)), (0.42, (16, 52, 48)), (0.76, (28, 86, 66)), (1.0, (10, 28, 24))])
    dr = ImageDraw.Draw(im)
    # Enchanted moonlight rays piercing canopy
    for sx in (78, 168, 250):
        ov = Image.new('RGBA', (320, 180), (0, 0, 0, 0))
        ImageDraw.Draw(ov).polygon([(sx, 0), (sx + 28, 0), (sx - 34, 168), (sx - 68, 168)], fill=(120, 255, 192, 34))
        im.alpha_composite(ov)
    # Colossal ancient tree trunks in depth layers
    for tx, tw, col in [(28, 34, (14, 38, 34)), (112, 26, (18, 46, 40)), (204, 32, (14, 38, 34)), (284, 38, (12, 30, 28))]:
        shade_poly(im, [(tx, 0), (tx + tw, 0), (tx + tw + 12, 180), (tx - 12, 180)], [col, lerp_rgb(col, (48, 108, 78), 0.5), (68, 134, 92)])
        # Glowing emerald runes carved on bark
        for ry in (62, 84, 106):
            draw_glow_orb(im, tx + tw // 2, ry, 5, (210, 255, 230), (54, 236, 152), (18, 118, 78))
    # Canopy foliage clusters at top
    for fx, fy, fr in [(36, 16, 44), (118, 10, 50), (210, 14, 48), (294, 12, 46)]:
        shade_ellipse(im, (fx - fr, fy - 24, fx + fr, fy + 24), [(10, 32, 26), (22, 72, 48), (46, 124, 72), (96, 182, 102)])
    # Hanging bioluminescent vines & floating fireflies
    rng = random.Random(33)
    for vx in range(18, 310, 26):
        vh = rng.randint(24, 62)
        dr.line([(vx, 0), (vx + rng.randint(-4, 4), vh)], fill=(48, 148, 86, 255), width=1)
        draw_glow_orb(im, vx, vh, 3, (235, 255, 180), (110, 245, 148), (30, 140, 74))
    for _ in range(36):
        fx, fy = rng.randint(8, 312), rng.randint(36, 164)
        draw_glow_orb(im, fx, fy, 3, (255, 255, 200), (162, 255, 128), (52, 178, 92))
    im.resize((1280, 720), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_stage_sky_citadel(out_path: Path):
    """Stage 4: Floating Sky Citadel (1280x720)."""
    im = Image.new('RGBA', (320, 180), (0, 0, 0, 255))
    fill_sky_gradient(im, [(0.0, (14, 38, 86)), (0.45, (34, 92, 164)), (0.76, (108, 164, 214)), (1.0, (26, 44, 78))])
    dr = ImageDraw.Draw(im)
    # Sunlit golden cloud sea at bottom horizon
    for cx, cy, rw, rh in [(32, 152, 64, 26), (116, 160, 74, 28), (212, 154, 78, 28), (294, 158, 62, 26)]:
        shade_ellipse(im, (cx - rw, cy - rh, cx + rw, cy + rh), [(64, 86, 124), (138, 156, 188), (222, 212, 192), (255, 240, 204)])
    # Giant interlocking brass clockwork gears in the sky towers
    BRASS = [(86, 52, 18), (146, 98, 30), (206, 152, 48), (248, 206, 94)]
    for gx, gy, gr in [(68, 72, 34), (248, 68, 38), (160, 98, 28)]:
        shade_ellipse(im, (gx - gr, gy - gr, gx + gr, gy + gr), BRASS)
        dr.ellipse([gx - int(gr * 0.65), gy - int(gr * 0.65), gx + int(gr * 0.65), gy + int(gr * 0.65)], fill=(26, 62, 122, 255))
        for ang in range(0, 360, 30):
            rad = math.radians(ang)
            x1, y1 = gx + int(math.cos(rad) * (gr - 2)), gy + int(math.sin(rad) * (gr - 2))
            x2, y2 = gx + int(math.cos(rad) * (gr + 6)), gy + int(math.sin(rad) * (gr + 6))
            dr.line([(x1, y1), (x2, y2)], fill=(224, 174, 62, 255), width=3)
    # Citadel sky towers & glowing cyan plasma conduits
    for tx, tw, th in [(16, 36, 118), (136, 48, 134), (268, 36, 122)]:
        shade_poly(im, [(tx, 180 - th), (tx + tw, 180 - th), (tx + tw + 4, 180), (tx - 4, 180)], [(38, 48, 72), (76, 92, 122), (132, 150, 182)])
        dr.line([(tx + tw // 2, 180 - th + 8), (tx + tw // 2, 172)], fill=(56, 224, 255, 255), width=2)
        draw_glow_orb(im, tx + tw // 2, 180 - th, 7, (230, 255, 255), (56, 224, 255), (20, 116, 204))
    im.resize((1280, 720), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_stage_blood_temple(out_path: Path):
    """Stage 5: Blood Moon Temple (1280x720)."""
    im = Image.new('RGBA', (320, 180), (0, 0, 0, 255))
    fill_sky_gradient(im, [(0.0, (10, 6, 22)), (0.42, (34, 12, 42)), (0.75, (86, 18, 42)), (1.0, (22, 8, 22))])
    dr = ImageDraw.Draw(im)
    # Starfield
    rng = random.Random(55)
    for _ in range(70):
        dr.point((rng.randint(2, 318), rng.randint(2, 90)), fill=(228, 210, 255, 255))
    # Enormous Crimson Blood Moon
    draw_glow_orb(im, 160, 56, 46, (255, 168, 148), (222, 32, 54), (110, 10, 32))
    shade_ellipse(im, (124, 20, 196, 92), [(126, 16, 36), (186, 28, 48), (232, 62, 72), (255, 128, 112)])
    # Obsidian mountain peaks & gothic temple ruins
    draw_mountain_ridge(im, 134, 40, 0.028, 0.4, (44, 20, 54), (16, 8, 24), seed=56)
    # Gothic arches & floating rune obelisks
    for px in (38, 92, 228, 282):
        shade_poly(im, [(px - 8, 66), (px + 8, 66), (px + 10, 178), (px - 10, 178)], [(20, 12, 32), (46, 28, 66), (76, 48, 102)])
        draw_glow_orb(im, px, 64, 8, (255, 210, 245), (196, 56, 255), (96, 18, 148))
    # Floating rune shards
    for ox, oy in [(116, 78), (204, 74)]:
        shade_poly(im, [(ox, oy - 14), (ox + 6, oy), (ox, oy + 14), (ox - 6, oy)], [(32, 18, 48), (74, 42, 104), (138, 86, 176)])
        draw_glow_orb(im, ox, oy, 5, (255, 200, 220), (236, 44, 96), (120, 16, 62))
    im.resize((1280, 720), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def build_stage_celestial_throne(out_path: Path):
    """Stage 6: Fallen Celestial Throne (1280x720)."""
    im = Image.new('RGBA', (320, 180), (0, 0, 0, 255))
    fill_sky_gradient(im, [(0.0, (12, 14, 46)), (0.35, (32, 36, 98)), (0.68, (112, 74, 128)), (0.86, (214, 152, 66)), (1.0, (24, 18, 44))])
    dr = ImageDraw.Draw(im)
    # Cosmic nebula stars & solar-gold aurora bands
    rng = random.Random(66)
    for _ in range(90):
        dr.point((rng.randint(2, 318), rng.randint(2, 120)), fill=(255, 244, 204, 255))
    draw_glow_orb(im, 160, 74, 58, (255, 252, 224), (255, 204, 76), (186, 96, 36))
    # Ancient Radiant Draconic Solar Arch in center distance
    dr.arc([102, 24, 218, 140], 180, 360, fill=(254, 212, 74, 255), width=5)
    dr.arc([108, 30, 212, 134], 180, 360, fill=(255, 248, 192, 255), width=2)
    # Shattered marble & gold celestial pillars
    MARBLE = [(72, 68, 96), (128, 122, 154), (192, 186, 212), (242, 238, 250)]
    for px, ph in [(34, 124), (82, 98), (238, 102), (286, 128)]:
        shade_poly(im, [(px - 9, 180 - ph), (px + 9, 180 - ph), (px + 11, 180), (px - 11, 180)], MARBLE)
        dr.rectangle([px - 12, 180 - ph, px + 12, 180 - ph + 5], fill=(232, 178, 52, 255))
    # Crackling golden lightning bolts in celestial clouds
    for lx in (56, 264):
        pts = [(lx, 0), (lx - 8, 26), (lx + 6, 48), (lx - 10, 78)]
        dr.line(pts, fill=(255, 236, 138, 255), width=2)
        dr.line(pts, fill=(255, 255, 240, 255), width=1)
    # Floating ruined golden terrace below
    shade_poly(im, [(0, 152), (320, 152), (320, 180), (0, 180)], [(32, 24, 52), (66, 48, 84), (118, 86, 62)])
    im.resize((1280, 720), Image.Resampling.NEAREST).save(out_path, 'PNG', optimize=True)


def main():
    BOSS_DIR.mkdir(parents=True, exist_ok=True)
    STAGE_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

    boss_tasks = [
        ('boss_queen_ant.png', build_queen_ant),
        ('boss_pirate_king.png', build_pirate_king),
        ('boss_forest_queen.png', extract_sylphina),
        ('boss_mecha_titan.png', build_mecha_titan),
        ('boss_shadow_lord.png', build_shadow_lord),
        ('boss_bahamut.png', build_bahamut),
        ('npc_commander_lyra.png', build_npc_commander),
    ]
    for fname, fn in boss_tasks:
        p = BOSS_DIR / fname
        fn(p)
        im = Image.open(p)
        assert im.mode == 'RGBA' and im.getpixel((0, 0))[3] == 0
        print(f'BOSS_OK: {fname} {im.size} {p.stat().st_size}B')

    stage_tasks = [
        ('stage_ant_nest.png', build_stage_ant_nest),
        ('stage_sunken_bay.png', build_stage_sunken_bay),
        ('stage_elder_forest.png', build_stage_elder_forest),
        ('stage_sky_citadel.png', build_stage_sky_citadel),
        ('stage_blood_temple.png', build_stage_blood_temple),
        ('stage_celestial_throne.png', build_stage_celestial_throne),
    ]
    for fname, fn in stage_tasks:
        p = STAGE_DIR / fname
        fn(p)
        im = Image.open(p)
        assert im.size == (1280, 720)
        print(f'STAGE_OK: {fname} {im.size} {p.stat().st_size}B')

    # Contact sheet preview for visual inspection
    sheet = Image.new('RGBA', (1180, 460), (16, 12, 28, 255))
    dr = ImageDraw.Draw(sheet)
    for i, (fname, _) in enumerate(boss_tasks[:6]):
        im = Image.open(BOSS_DIR / fname).resize((160, 160), Image.Resampling.NEAREST)
        x = 20 + i * 190
        dr.rectangle([x - 2, 18, x + 162, 182], fill=(28, 20, 48, 255), outline=(212, 175, 55, 255))
        sheet.alpha_composite(im, (x, 20))
        dr.text((x + 4, 186), fname.replace('boss_', '').replace('.png', ''), fill=(255, 224, 120, 255))
    for i, (fname, _) in enumerate(stage_tasks):
        im = Image.open(STAGE_DIR / fname).resize((180, 102), Image.Resampling.NEAREST)
        x = 16 + i * 192
        sheet.alpha_composite(im, (x, 225))
        dr.text((x + 4, 334), fname.replace('.png', ''), fill=(180, 224, 255, 255))
    npc = Image.open(BOSS_DIR / 'npc_commander_lyra.png').resize((88, 88), Image.Resampling.NEAREST)
    sheet.alpha_composite(npc, (20, 360))
    dr.text((116, 396), 'NPC Commander Lyra Portrait (Story Guide)', fill=(255, 232, 140, 255))
    sheet.save(PREVIEW_DIR / 'bosses_stages_preview.png', 'PNG')
    print('PREVIEW_SAVED:', PREVIEW_DIR / 'bosses_stages_preview.png')


if __name__ == '__main__':
    main()
