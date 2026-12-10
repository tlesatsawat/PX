import math
import os
import random
from PIL import Image

OUT_DIR = "assets/pve_stages"
os.makedirs(OUT_DIR, exist_ok=True)


def make_grid(w, h):
    return [[None for _ in range(w)] for _ in range(h)]


def px(g, x, y, col):
    h, w = len(g), len(g[0])
    ix, iy = int(round(x)), int(round(y))
    if 0 <= ix < w and 0 <= iy < h:
        g[iy][ix] = col


def ellipse(g, cx, cy, rx, ry, fn):
    h, w = len(g), len(g[0])
    for y in range(max(0, int(cy - ry - 1)), min(h, int(cy + ry + 2))):
        for x in range(max(0, int(cx - rx - 1)), min(w, int(cx + rx + 2))):
            nx = (x - cx) / rx
            ny = (y - cy) / ry
            d = nx * nx + ny * ny
            if d <= 1.0:
                c = fn(x, y, nx, ny, d)
                if c is not None:
                    g[y][x] = c


def rect(g, x0, y0, x1, y1, fn):
    h, w = len(g), len(g[0])
    for y in range(max(0, int(y0)), min(h, int(y1))):
        for x in range(max(0, int(x0)), min(w, int(x1))):
            c = fn(x, y)
            if c is not None:
                g[y][x] = c


def outline(g, col=(18, 12, 18, 255)):
    h, w = len(g), len(g[0])
    out = [r[:] for r in g]
    for y in range(h):
        for x in range(w):
            if g[y][x] is None:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and g[ny][nx] is not None and g[ny][nx][3] >= 180:
                        out[y][x] = col
                        break
    return out


def save(g, name):
    h, w = len(g), len(g[0])
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    p = im.load()
    for y in range(h):
        for x in range(w):
            if g[y][x] is not None:
                p[x, y] = g[y][x]
    im.save(os.path.join(OUT_DIR, name), "PNG")


def shade_ramp(nx, ny, ramp):
    # ramp: [highlight, bright, mid, dark, shadow]
    l = -nx * 0.45 - ny * 0.6
    if l > 0.45:
        return ramp[0]
    if l > 0.15:
        return ramp[1]
    if l > -0.18:
        return ramp[2]
    if l > -0.45:
        return ramp[3]
    return ramp[4]


# =========================================================================
# 1. BOSSES (96x96 Transparent Pixel Art)
# =========================================================================
def gen_boss_crystal_golem():
    g = make_grid(96, 96)
    stone = [(148, 163, 184, 255), (100, 116, 139, 255), (71, 85, 105, 255), (51, 65, 85, 255), (30, 41, 59, 255)]
    crys = [(216, 180, 254, 255), (168, 85, 247, 255), (126, 34, 206, 255), (56, 189, 248, 255)]

    # Crystal clusters on shoulders & back
    for sx, sy, ang, len_c in [(26, 28, -0.5, 20), (34, 22, -0.2, 22), (66, 24, 0.35, 21), (74, 32, 0.6, 18)]:
        for t in range(len_c):
            w = max(1, int(4 - t * 0.16))
            cx = sx + t * math.sin(ang) * 0.5
            cy = sy - t * math.cos(ang) * 0.7
            for dx in range(-w, w + 1):
                px(g, cx + dx, cy, crys[0] if dx < 0 else (crys[1] if t < 12 else crys[3]))

    # Massive Stone Torso & Arms
    ellipse(g, 48, 54, 22, 22, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    ellipse(g, 22, 52, 11, 13, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    ellipse(g, 74, 52, 11, 13, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    ellipse(g, 19, 68, 9, 9, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    ellipse(g, 77, 68, 9, 9, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    # Legs
    ellipse(g, 37, 79, 8, 9, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    ellipse(g, 59, 79, 8, 9, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    # Head
    ellipse(g, 46, 32, 12, 10, lambda x, y, nx, ny, d: shade_ramp(nx, ny, stone))
    # Glowing Cyan/Purple Visor Eyes & Chest Core
    for ex in (40, 49):
        ellipse(g, ex, 32, 2.5, 1.8, lambda x, y, nx, ny, d: (103, 232, 249, 255))
    ellipse(g, 48, 52, 6, 7, lambda x, y, nx, ny, d: (232, 121, 249, 255) if d < 0.4 else (56, 189, 248, 255))
    save(outline(g), "boss_crystal_golem.png")


def gen_boss_pirate_captain():
    g = make_grid(96, 96)
    coat = [(220, 38, 38, 255), (185, 28, 28, 255), (127, 29, 29, 255), (69, 10, 10, 255), (38, 10, 10, 255)]
    bone = [(248, 250, 252, 255), (226, 232, 240, 255), (148, 163, 184, 255), (100, 116, 139, 255), (51, 65, 85, 255)]
    gold = [(254, 240, 138, 255), (250, 204, 21, 255), (217, 119, 6, 255)]

    # Pirate Tricorne Hat
    ellipse(g, 48, 26, 22, 8, lambda x, y, nx, ny, d: (30, 41, 59, 255) if ny > 0 else (51, 65, 85, 255))
    ellipse(g, 48, 21, 13, 8, lambda x, y, nx, ny, d: (30, 41, 59, 255))
    # Gold skull emblem on hat
    ellipse(g, 46, 22, 3, 3, lambda x, y, nx, ny, d: gold[1])
    # Red feather plume
    for t in range(16):
        px(g, 58 + t * 0.8, 18 - math.sin(t * 0.2) * 5, (239, 68, 68, 255))
        px(g, 58 + t * 0.8, 19 - math.sin(t * 0.2) * 5, (250, 204, 21, 255))

    # Skull Head & Red Beard
    ellipse(g, 46, 37, 10, 9, lambda x, y, nx, ny, d: shade_ramp(nx, ny, bone))
    ellipse(g, 42, 36, 2.2, 2.2, lambda x, y, nx, ny, d: (15, 23, 42, 255))  # Eyepatch
    ellipse(g, 49, 36, 2.2, 2.2, lambda x, y, nx, ny, d: (239, 68, 68, 255) if d < 0.4 else (15, 23, 42, 255))
    # Red Beard
    ellipse(g, 46, 46, 9, 6, lambda x, y, nx, ny, d: (239, 68, 68, 255) if nx < 0 else (185, 28, 28, 255))

    # Red Captain Coat & Gold Trim
    ellipse(g, 48, 61, 16, 17, lambda x, y, nx, ny, d: gold[1] if abs(nx) < 0.14 else shade_ramp(nx, ny, coat))
    # Peg leg & Boot
    rect(g, 38, 76, 44, 87, lambda x, y: (30, 41, 59, 255))
    rect(g, 53, 76, 57, 87, lambda x, y: (146, 64, 14, 255))

    # Hand Cannon held on left
    rect(g, 16, 52, 36, 61, lambda x, y: (71, 85, 105, 255) if y < 56 else (30, 41, 59, 255))
    ellipse(g, 16, 56, 3, 5, lambda x, y, nx, ny, d: gold[1])
    save(outline(g), "boss_pirate_captain.png")


def gen_boss_clockwork_knight():
    g = make_grid(96, 96)
    brass = [(254, 240, 138, 255), (245, 158, 11, 255), (180, 83, 9, 255), (120, 53, 15, 255), (69, 26, 3, 255)]
    steel = [(203, 213, 225, 255), (148, 163, 184, 255), (100, 116, 139, 255), (71, 85, 105, 255), (30, 41, 59, 255)]

    # Giant Spinning Gear Halo behind back
    for a in range(0, 360, 10):
        rad = math.radians(a)
        r_out = 33 if (a % 30 == 0) else 28
        for r in range(23, r_out):
            px(g, 48 + math.cos(rad) * r, 48 + math.sin(rad) * r, brass[1] if r > 27 else brass[2])

    # Steam Knight Body & Pauldrons
    ellipse(g, 48, 56, 17, 19, lambda x, y, nx, ny, d: shade_ramp(nx, ny, brass))
    ellipse(g, 28, 48, 9, 8, lambda x, y, nx, ny, d: shade_ramp(nx, ny, steel))
    ellipse(g, 68, 48, 9, 8, lambda x, y, nx, ny, d: shade_ramp(nx, ny, steel))
    # Clock Face Chest
    ellipse(g, 48, 56, 8, 8, lambda x, y, nx, ny, d: (254, 249, 195, 255) if d < 0.7 else brass[2])
    for t in range(6):
        px(g, 48, 56 - t, (30, 41, 59, 255))
        px(g, 48 + t * 0.7, 56, (30, 41, 59, 255))
    # Helmet
    ellipse(g, 48, 32, 11, 11, lambda x, y, nx, ny, d: shade_ramp(nx, ny, steel))
    rect(g, 40, 31, 54, 35, lambda x, y: (56, 189, 248, 255) if x % 3 != 0 else (15, 23, 42, 255))
    # Legs
    rect(g, 38, 73, 45, 86, lambda x, y: shade_ramp(-0.2, 0, steel))
    rect(g, 51, 73, 58, 86, lambda x, y: shade_ramp(0.2, 0, steel))
    save(outline(g), "boss_clockwork_knight.png")


def gen_boss_anubis_pharaoh():
    g = make_grid(96, 96)
    gold = [(254, 240, 138, 255), (250, 204, 21, 255), (217, 119, 6, 255), (146, 64, 14, 255), (69, 26, 3, 255)]
    wrap = [(245, 245, 220, 255), (214, 211, 209, 255), (168, 162, 158, 255), (120, 113, 108, 255), (68, 64, 60, 255)]

    # Tall Jackal Ears
    for ex in (41, 53):
        for t in range(18):
            w = max(1, int(3 - t * 0.14))
            for dx in range(-w, w + 1):
                px(g, ex + dx, 28 - t, (30, 41, 59, 255) if abs(dx) < w else gold[1])

    # Pharaoh Nemes Headdress (blue & gold stripes)
    ellipse(g, 48, 36, 16, 12, lambda x, y, nx, ny, d: gold[1] if (y // 2) % 2 == 0 else (37, 99, 235, 255))
    # Jackal Snout Head (facing left)
    ellipse(g, 46, 34, 9, 8, lambda x, y, nx, ny, d: (30, 41, 59, 255))
    ellipse(g, 35, 36, 7, 3.5, lambda x, y, nx, ny, d: (15, 23, 42, 255))
    px(g, 41, 33, (250, 204, 21, 255))
    px(g, 42, 33, (254, 240, 138, 255))

    # Mummy Body + Golden Collar
    ellipse(g, 48, 60, 14, 19, lambda x, y, nx, ny, d: gold[1] if ny < -0.4 else shade_ramp(nx, ny, wrap))
    # Glowing Sand Staff
    for y in range(22, 85):
        px(g, 24, y, gold[2])
        px(g, 25, y, gold[1])
    ellipse(g, 24, 20, 5, 5, lambda x, y, nx, ny, d: (56, 189, 248, 255) if d < 0.5 else gold[1])
    save(outline(g), "boss_anubis_pharaoh.png")


def gen_boss_night_witch():
    g = make_grid(96, 96)
    purple = [(216, 180, 254, 255), (168, 85, 247, 255), (126, 34, 206, 255), (88, 28, 135, 255), (59, 7, 100, 255)]
    # Broomstick (diagonal)
    for t in range(-28, 28):
        px(g, 48 + t, 68 - t * 0.15, (146, 64, 14, 255))
        px(g, 48 + t, 69 - t * 0.15, (120, 53, 15, 255))
    # Broom bristles
    for dy in range(-5, 6):
        for t in range(12):
            px(g, 74 + t, 64 + dy * 0.6, (217, 119, 6, 255) if t % 2 == 0 else (245, 158, 11, 255))

    # Witch Dress & Cape
    ellipse(g, 48, 56, 13, 16, lambda x, y, nx, ny, d: shade_ramp(nx, ny, purple))
    # Head
    ellipse(g, 46, 36, 8, 8, lambda x, y, nx, ny, d: (254, 215, 170, 255))
    px(g, 42, 36, (168, 85, 247, 255))
    px(g, 47, 36, (168, 85, 247, 255))
    # Pointed Witch Hat
    ellipse(g, 46, 30, 17, 4, lambda x, y, nx, ny, d: purple[3])
    for t in range(18):
        hw = max(1, int(9 - t * 0.5))
        for dx in range(-hw, hw + 1):
            px(g, 47 + dx + t * 0.25, 28 - t, purple[2] if dx < 0 else purple[3])
    # Poison Potion Orb in hand
    ellipse(g, 28, 48, 5, 5, lambda x, y, nx, ny, d: (163, 230, 53, 255) if d < 0.5 else (77, 124, 15, 255))
    save(outline(g), "boss_night_witch.png")


def gen_boss_frost_yeti():
    g = make_grid(96, 96)
    fur = [(248, 250, 252, 255), (224, 242, 254, 255), (147, 197, 253, 255), (96, 165, 250, 255), (59, 130, 246, 255)]
    ice = [(224, 242, 254, 255), (103, 232, 249, 255), (6, 182, 212, 255)]

    # Massive Yeti Fur Torso & Arms
    ellipse(g, 48, 54, 24, 22, lambda x, y, nx, ny, d: shade_ramp(nx, ny, fur))
    ellipse(g, 22, 56, 11, 14, lambda x, y, nx, ny, d: shade_ramp(nx, ny, fur))
    ellipse(g, 74, 56, 11, 14, lambda x, y, nx, ny, d: shade_ramp(nx, ny, fur))
    # Ice Shoulder Spikes
    for sx, dir_x in [(26, -1), (70, 1)]:
        for t in range(14):
            w = max(1, int(3 - t * 0.2))
            for dx in range(-w, w + 1):
                px(g, sx + dir_x * t * 0.5 + dx, 40 - t, ice[0] if dx < 0 else ice[1])
    # Yeti Head & Silver Fangs
    ellipse(g, 46, 33, 13, 11, lambda x, y, nx, ny, d: (96, 165, 250, 255) if d < 0.45 else shade_ramp(nx, ny, fur))
    for ex in (40, 49):
        px(g, ex, 31, (239, 68, 68, 255))
        px(g, ex + 1, 31, (254, 202, 202, 255))
    # Fangs
    for fx in (41, 49):
        px(g, fx, 38, (255, 255, 255, 255))
        px(g, fx, 39, (226, 232, 240, 255))
    # Legs
    ellipse(g, 37, 79, 9, 8, lambda x, y, nx, ny, d: shade_ramp(nx, ny, fur))
    ellipse(g, 59, 79, 9, 8, lambda x, y, nx, ny, d: shade_ramp(nx, ny, fur))
    save(outline(g), "boss_frost_yeti.png")


def gen_boss_ignis_dragon():
    g = make_grid(96, 96)
    scale = [(249, 115, 22, 255), (220, 38, 38, 255), (153, 27, 27, 255), (90, 15, 15, 255), (45, 10, 10, 255)]
    belly = [(254, 240, 138, 255), (250, 204, 21, 255), (217, 119, 6, 255)]

    # Bat-like Fire Dragon Wings
    for side in (-1, 1):
        for t in range(34):
            wy = 42 - math.sin(t / 34.0 * math.pi) * 24 + t * 0.2
            wx = 48 + side * (10 + t * 0.8)
            for dy in range(0, 16):
                px(g, wx, wy + dy, scale[1] if dy < 3 else (249, 115, 22, 255) if dy > 10 else scale[2])

    # Dragon Body & Tail
    ellipse(g, 52, 58, 17, 18, lambda x, y, nx, ny, d: belly[1] if nx < -0.25 else shade_ramp(nx, ny, scale))
    for t in range(22):
        px(g, 66 + t * 0.8, 70 - math.sin(t * 0.25) * 6, scale[2])
        px(g, 66 + t * 0.8, 71 - math.sin(t * 0.25) * 6, belly[1])

    # Horned Dragon Head (facing left)
    ellipse(g, 38, 34, 12, 10, lambda x, y, nx, ny, d: shade_ramp(nx, ny, scale))
    ellipse(g, 27, 36, 7, 5, lambda x, y, nx, ny, d: shade_ramp(nx, ny, scale))
    # Horns
    for t in range(12):
        px(g, 44 + t * 0.6, 25 - t * 0.7, belly[0])
        px(g, 48 + t * 0.6, 26 - t * 0.7, belly[1])
    px(g, 33, 32, (254, 240, 138, 255))
    # Flame breath spark
    ellipse(g, 16, 37, 4, 3, lambda x, y, nx, ny, d: (254, 240, 138, 255) if d < 0.5 else (249, 115, 22, 230))
    save(outline(g), "boss_ignis_dragon.png")


def gen_boss_elder_treant():
    g = make_grid(96, 96)
    bark = [(146, 64, 14, 255), (120, 53, 15, 255), (92, 40, 14, 255), (69, 26, 3, 255), (42, 16, 4, 255)]
    leaf = [(163, 230, 53, 255), (74, 222, 128, 255), (34, 197, 94, 255), (21, 128, 61, 255)]

    # Canopy Crown
    for cx0, cy0, rx, ry in [(34, 26, 15, 11), (50, 22, 18, 13), (64, 28, 14, 11)]:
        ellipse(g, cx0, cy0, rx, ry, lambda x, y, nx, ny, d: leaf[1] if ny < -0.2 else (leaf[2] if ny < 0.3 else leaf[3]))
    # Pink Magic Blossoms on Canopy
    for fx, fy in [(30, 24), (48, 17), (62, 25), (41, 30)]:
        ellipse(g, fx, fy, 3, 3, lambda x, y, nx, ny, d: (244, 114, 182, 255) if d < 0.6 else (253, 224, 71, 255))

    # Gnarled Trunk & Branch Arms
    ellipse(g, 48, 56, 16, 24, lambda x, y, nx, ny, d: shade_ramp(nx, ny, bark))
    for t in range(18):
        px(g, 32 - t * 0.8, 50 - t * 0.3, bark[1])
        px(g, 32 - t * 0.8, 51 - t * 0.3, bark[2])
        px(g, 64 + t * 0.8, 50 - t * 0.3, bark[1])
        px(g, 64 + t * 0.8, 51 - t * 0.3, bark[2])
    # Glowing Emerald Eyes
    for ex in (41, 52):
        ellipse(g, ex, 46, 2.5, 2, lambda x, y, nx, ny, d: (163, 230, 53, 255))
    save(outline(g), "boss_elder_treant.png")


def gen_boss_demon_lucifer():
    g = make_grid(96, 96)
    dark = [(100, 116, 139, 255), (71, 85, 105, 255), (30, 41, 59, 255), (15, 23, 42, 255), (9, 9, 11, 255)]
    crim = [(252, 165, 165, 255), (239, 68, 68, 255), (185, 28, 28, 255), (127, 29, 29, 255)]

    # 6 Fallen Angel Abyssal Wings
    for side in (-1, 1):
        for w_i in range(3):
            for t in range(28):
                wx = 48 + side * (10 + t * 0.95)
                wy = 36 + w_i * 11 - math.sin(t * 0.12) * 8
                for dy in range(-2, 3):
                    px(g, wx, wy + dy, crim[1] if t > 20 else dark[2])

    # Armored Body & Crimson Cape
    ellipse(g, 48, 56, 14, 19, lambda x, y, nx, ny, d: crim[2] if abs(nx) < 0.25 else shade_ramp(nx, ny, dark))
    # Head & Curved Demon Horns
    ellipse(g, 48, 32, 10, 10, lambda x, y, nx, ny, d: shade_ramp(nx, ny, dark))
    for side in (-1, 1):
        for t in range(14):
            px(g, 48 + side * (7 + t * 0.6), 24 - t * 0.7, crim[1] if t > 8 else dark[1])
    for ex in (44, 51):
        px(g, ex, 32, (239, 68, 68, 255))
    # Void Greatsword
    for t in range(34):
        px(g, 24, 24 + t * 1.5, crim[0] if t < 24 else (250, 204, 21, 255))
        px(g, 25, 24 + t * 1.5, crim[2])
    save(outline(g), "boss_demon_lucifer.png")


def gen_boss_god_chronos():
    g = make_grid(96, 96)
    gold = [(254, 249, 195, 255), (250, 204, 21, 255), (217, 119, 6, 255)]
    cosmos = [(232, 121, 249, 255), (168, 85, 247, 255), (79, 70, 229, 255), (30, 27, 75, 255), (15, 23, 42, 255)]

    # Astral Zodiac Ring Halo
    for a in range(0, 360, 4):
        rad = math.radians(a)
        px(g, 48 + math.cos(rad) * 34, 48 + math.sin(rad) * 34, gold[1] if a % 30 == 0 else (56, 189, 248, 255))
        px(g, 48 + math.cos(rad) * 28, 48 + math.sin(rad) * 28, cosmos[1])

    # Starlight Body & Robe
    ellipse(g, 48, 54, 15, 21, lambda x, y, nx, ny, d: gold[1] if abs(nx) < 0.15 else shade_ramp(nx, ny, cosmos))
    # Celestial Hood & Glowing Star Face
    ellipse(g, 48, 31, 11, 11, lambda x, y, nx, ny, d: shade_ramp(nx, ny, cosmos))
    ellipse(g, 47, 32, 6, 6, lambda x, y, nx, ny, d: (255, 255, 255, 255) if d < 0.35 else (56, 189, 248, 255))
    # Orbiting Black Hole & Star
    ellipse(g, 20, 44, 6, 6, lambda x, y, nx, ny, d: (15, 23, 42, 255) if d < 0.55 else (168, 85, 247, 255))
    ellipse(g, 76, 44, 5, 5, lambda x, y, nx, ny, d: (254, 240, 138, 255))
    save(outline(g), "boss_god_chronos.png")


# =========================================================================
# 2. MINIONS (48x48 Transparent Pixel Art)
# =========================================================================
def gen_minion(name, body_ramp, eye_col, style="slime"):
    g = make_grid(48, 48)
    if style == "fly":
        # Wings
        for s in (-1, 1):
            ellipse(g, 24 + s * 10, 20, 7, 4, lambda x, y, nx, ny, d: body_ramp[0])
        ellipse(g, 24, 24, 10, 9, lambda x, y, nx, ny, d: shade_ramp(nx, ny, body_ramp))
    elif style == "construct":
        rect(g, 14, 14, 34, 38, lambda x, y: shade_ramp((x - 24) / 10, (y - 26) / 12, body_ramp))
    else:
        ellipse(g, 24, 28, 12, 11, lambda x, y, nx, ny, d: shade_ramp(nx, ny, body_ramp))
        ellipse(g, 24, 17, 8, 7, lambda x, y, nx, ny, d: shade_ramp(nx, ny, body_ramp))
    px(g, 20, 20, eye_col)
    px(g, 26, 20, eye_col)
    save(outline(g), name)


# =========================================================================
# 3. STAGE BACKGROUND PREVIEW CARDS (160x96 Pixel Art) + RANDOM CARD
# =========================================================================
def gen_stage_bg(name, sky_top, sky_bot, hill_col, ground_top, ground_bot, accent_fn):
    g = make_grid(160, 96)
    for y in range(96):
        t = y / 95.0
        r = int(sky_top[0] * (1 - t) + sky_bot[0] * t)
        gr = int(sky_top[1] * (1 - t) + sky_bot[1] * t)
        b = int(sky_top[2] * (1 - t) + sky_bot[2] * t)
        for x in range(160):
            # Pixel dithering band
            band = ((y // 4) * 4) / 95.0
            r2 = int(sky_top[0] * (1 - band) + sky_bot[0] * band)
            g2 = int(sky_top[1] * (1 - band) + sky_bot[1] * band)
            b2 = int(sky_top[2] * (1 - band) + sky_bot[2] * band)
            g[y][x] = (r2, g2, b2, 255)

    # Hills
    for x in range(160):
        hy = int(58 + math.sin(x * 0.05) * 8 + math.cos(x * 0.11) * 4)
        for y in range(hy, 96):
            g[y][x] = hill_col

    # Foreground destructible terrain
    for x in range(160):
        gy = int(70 + math.sin(x * 0.07) * 5)
        for y in range(gy, 96):
            g[y][x] = ground_top if y < gy + 4 else ground_bot

    accent_fn(g)
    save(g, name)


def gen_random_card():
    g = make_grid(160, 96)
    for y in range(96):
        for x in range(160):
            g[y][x] = (30, 27, 75, 255) if ((x // 8 + y // 8) % 2 == 0) else (49, 46, 129, 255)
    # Glowing Gold Dice / Question Mark
    ellipse(g, 80, 48, 24, 24, lambda x, y, nx, ny, d: (250, 204, 21, 255) if d > 0.78 else (15, 23, 42, 255))
    # Pixel '?'
    for dx in range(-6, 7):
        px(g, 80 + dx, 36, (254, 240, 138, 255))
        px(g, 80 + dx, 37, (254, 240, 138, 255))
    for dy in range(38, 46):
        px(g, 85, dy, (254, 240, 138, 255))
        px(g, 86, dy, (254, 240, 138, 255))
    for dx in range(0, 7):
        px(g, 80 + dx, 46, (254, 240, 138, 255))
    for dy in range(47, 53):
        px(g, 80, dy, (254, 240, 138, 255))
        px(g, 81, dy, (254, 240, 138, 255))
    ellipse(g, 80, 58, 2.5, 2.5, lambda x, y, nx, ny, d: (254, 240, 138, 255))
    save(g, "random_stage.png")


if __name__ == "__main__":
    # 10 Bosses
    gen_boss_crystal_golem()
    gen_boss_pirate_captain()
    gen_boss_clockwork_knight()
    gen_boss_anubis_pharaoh()
    gen_boss_night_witch()
    gen_boss_frost_yeti()
    gen_boss_ignis_dragon()
    gen_boss_elder_treant()
    gen_boss_demon_lucifer()
    gen_boss_god_chronos()

    # 10 Minions
    gen_minion("minion_crystal_bat.png", [(216,180,254,255),(168,85,247,255),(126,34,206,255),(88,28,135,255),(59,7,100,255)], (56,189,248,255), "fly")
    gen_minion("minion_skeleton_pirate.png", [(248,250,252,255),(203,213,225,255),(148,163,184,255),(71,85,105,255),(30,41,59,255)], (239,68,68,255), "walk")
    gen_minion("minion_clock_drone.png", [(254,240,138,255),(245,158,11,255),(180,83,9,255),(120,53,15,255),(69,26,3,255)], (56,189,248,255), "fly")
    gen_minion("minion_desert_scarab.png", [(250,204,21,255),(217,119,6,255),(37,99,235,255),(30,58,138,255),(15,23,42,255)], (254,240,138,255), "walk")
    gen_minion("minion_cursed_pumpkin.png", [(251,146,60,255),(234,88,12,255),(154,52,18,255),(124,45,18,255),(67,20,7,255)], (163,230,53,255), "walk")
    gen_minion("minion_ice_wolf.png", [(224,242,254,255),(147,197,253,255),(96,165,250,255),(37,99,235,255),(30,58,138,255)], (239,68,68,255), "walk")
    gen_minion("minion_magma_imp.png", [(253,224,71,255),(249,115,22,255),(220,38,38,255),(127,29,29,255),(69,10,10,255)], (254,249,195,255), "fly")
    gen_minion("minion_forest_sprite.png", [(163,230,53,255),(74,222,128,255),(34,197,94,255),(21,128,61,255),(20,83,45,255)], (244,114,182,255), "fly")
    gen_minion("minion_void_imp.png", [(232,121,249,255),(168,85,247,255),(107,33,168,255),(59,7,100,255),(15,23,42,255)], (239,68,68,255), "fly")
    gen_minion("minion_star_wisp.png", [(255,255,255,255),(103,232,249,255),(56,189,248,255),(37,99,235,255),(30,58,138,255)], (250,204,21,255), "fly")

    # Stage Backgrounds (1-3 core + 4-13 new)
    gen_stage_bg("stage_1_bg.png", (15,39,68), (101,181,232), (35,79,68,255), (74,222,128,255), (107,66,38,255), lambda g: None)
    gen_stage_bg("stage_2_bg.png", (12,36,77), (125,211,252), (148,163,184,255), (254,243,199,255), (100,116,139,255), lambda g: None)
    gen_stage_bg("stage_3_bg.png", (4,18,36), (14,77,120), (9,39,61,255), (244,114,182,255), (21,94,117,255), lambda g: None)
    gen_stage_bg("stage_4_bg.png", (24,16,48), (76,29,149), (49,46,129,255), (168,85,247,255), (30,41,59,255), lambda g: [px(g, x, 20, (56,189,248,255)) for x in range(15,150,25)])
    gen_stage_bg("stage_5_bg.png", (15,23,42), (51,65,85), (30,41,59,255), (180,83,9,255), (120,53,15,255), lambda g: rect(g, 76, 15, 81, 70, lambda x,y:(146,64,14,255)))
    gen_stage_bg("stage_6_bg.png", (41,24,14), (120,53,15), (69,26,3,255), (245,158,11,255), (120,53,15,255), lambda g: ellipse(g, 36, 36, 14, 14, lambda x,y,nx,ny,d:(217,119,6,255) if d>0.6 else None))
    gen_stage_bg("stage_7_bg.png", (124,45,18), (251,146,60), (180,83,9,255), (250,204,21,255), (217,119,6,255), lambda g: [rect(g, 30+i, 62-i, 70-i, 63-i, lambda x,y:(217,119,6,255)) for i in range(20)])
    gen_stage_bg("stage_8_bg.png", (24,8,38), (88,28,135), (59,7,100,255), (126,34,206,255), (30,27,75,255), lambda g: ellipse(g, 125, 22, 10, 10, lambda x,y,nx,ny,d:(254,249,195,255)))
    gen_stage_bg("stage_9_bg.png", (12,36,77), (186,230,253), (96,165,250,255), (224,242,254,255), (56,189,248,255), lambda g: None)
    gen_stage_bg("stage_10_bg.png", (28,10,10), (153,27,27), (69,10,10,255), (249,115,22,255), (28,25,23,255), lambda g: rect(g, 0, 88, 160, 96, lambda x,y:(250,204,21,255)))
    gen_stage_bg("stage_11_bg.png", (14,116,144), (165,243,252), (34,197,94,255), (74,222,128,255), (146,64,14,255), lambda g: None)
    gen_stage_bg("stage_12_bg.png", (20,5,10), (127,29,29), (45,10,10,255), (220,38,38,255), (15,23,42,255), lambda g: None)
    gen_stage_bg("stage_13_bg.png", (9,9,24), (79,70,229), (49,46,129,255), (103,232,249,255), (30,27,75,255), lambda g: [px(g, (i*37)%160, (i*23)%60, (255,255,255,255)) for i in range(25)])
    gen_random_card()
    print("All PVE Stage assets generated successfully!")
