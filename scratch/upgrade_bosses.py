import math
import os
from PIL import Image

OUT_DIR = "assets/sprites/dungeons"
os.makedirs(OUT_DIR, exist_ok=True)


def make_canvas(w=96, h=96):
    return [[None for _ in range(w)] for _ in range(h)]


def set_px(grid, x, y, col):
    h = len(grid)
    w = len(grid[0])
    ix, iy = int(round(x)), int(round(y))
    if 0 <= ix < w and 0 <= iy < h:
        grid[iy][ix] = col


def fill_ellipse(grid, cx, cy, rx, ry, col_fn):
    h = len(grid)
    w = len(grid[0])
    for y in range(max(0, int(cy - ry - 1)), min(h, int(cy + ry + 2))):
        for x in range(max(0, int(cx - rx - 1)), min(w, int(cx + rx + 2))):
            nx = (x - cx) / rx
            ny = (y - cy) / ry
            d = nx * nx + ny * ny
            if d <= 1.0:
                c = col_fn(x, y, nx, ny, d)
                if c is not None:
                    grid[y][x] = c


def add_outline(grid, outline_col=(20, 14, 18, 255)):
    h = len(grid)
    w = len(grid[0])
    out = [row[:] for row in grid]
    for y in range(h):
        for x in range(w):
            if grid[y][x] is None:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and grid[ny][nx] is not None:
                        if grid[ny][nx][3] >= 180:
                            out[y][x] = outline_col
                            break
    return out


def save_grid(grid, filename):
    h = len(grid)
    w = len(grid[0])
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    for y in range(h):
        for x in range(w):
            if grid[y][x] is not None:
                px[x, y] = grid[y][x]
    path = os.path.join(OUT_DIR, filename)
    img.save(path, "PNG")
    print(f"Saved {path} ({w}x{h})")


def build_king_slime():
    g = make_canvas(96, 96)
    cx, cy = 48, 59

    # 1. Translucent Emerald-Cyan Jelly Body with layered wave skirt
    def slime_col(x, y, nx, ny, d):
        # Wavy bottom skirt
        wave = math.sin(x * 0.35) * 0.08
        if ny > 0.72 + wave:
            return None
        # Top-left light source
        light = (-nx * 0.55 - ny * 0.65)
        if light > 0.58:
            return (153, 246, 228, 235)
        elif light > 0.25:
            return (45, 212, 191, 225)
        elif light > -0.15:
            return (20, 184, 166, 225)
        elif light > -0.48:
            return (13, 148, 136, 235)
        else:
            return (17, 94, 89, 245)

    fill_ellipse(g, cx, cy, 34, 27, slime_col)

    # Bottom puddle lobes
    for lx, ly, rx, ry in [(22, 79, 8, 5), (34, 82, 9, 5), (48, 83, 10, 5), (62, 82, 9, 5), (74, 79, 7, 4)]:
        fill_ellipse(g, lx, ly, rx, ry, lambda x, y, nx, ny, d: (13, 148, 136, 240) if ny > 0 else (45, 212, 191, 230))

    # 2. Floating Knight Skull & Crossed Sword inside jelly
    # Sword blade (diagonal)
    for t in range(-12, 14):
        sx = int(53 + t * 0.8)
        sy = int(63 - t * 0.7)
        set_px(g, sx, sy, (203, 213, 225, 210))
        set_px(g, sx + 1, sy, (148, 163, 184, 210))
    # Crossguard
    for k in range(-4, 5):
        set_px(g, 45 + k, 70 + k // 2, (217, 119, 6, 220))
    # Skull inside
    fill_ellipse(g, 44, 58, 6, 5, lambda x, y, nx, ny, d: (226, 232, 240, 200) if ny < 0.2 else (148, 163, 184, 200))
    set_px(g, 42, 58, (30, 41, 59, 210))
    set_px(g, 45, 58, (30, 41, 59, 210))
    set_px(g, 43, 62, (203, 213, 225, 200))
    set_px(g, 45, 62, (203, 213, 225, 200))

    # 3. Glossy Specular Highlights & Bubbles
    fill_ellipse(g, 30, 44, 6, 3.5, lambda x, y, nx, ny, d: (240, 253, 250, 250))
    fill_ellipse(g, 24, 51, 2.5, 2, lambda x, y, nx, ny, d: (204, 251, 241, 240))
    fill_ellipse(g, 65, 55, 3, 3, lambda x, y, nx, ny, d: (153, 246, 228, 200))

    # 4. Fierce Eyes (facing left slightly)
    for ex in (33, 47):
        fill_ellipse(g, ex, 50, 3.2, 4.2, lambda x, y, nx, ny, d: (15, 23, 42, 255))
        set_px(g, ex - 1, 48, (255, 255, 255, 255))
        set_px(g, ex, 51, (250, 204, 21, 255))
    # Brow scowl
    for bx in range(30, 37):
        set_px(g, bx, 45 + (bx - 30) // 3, (15, 23, 42, 255))
    for bx in range(44, 51):
        set_px(g, bx, 47 - (bx - 44) // 3, (15, 23, 42, 255))

    # 5. Ornate Golden Crown with Crimson Ruby
    for y in range(24, 35):
        for x in range(31, 65):
            # Crown base band
            if y >= 29:
                c = (253, 224, 71, 255) if y == 30 else ((245, 158, 11, 255) if y < 33 else (180, 83, 9, 255))
                set_px(g, x, y, c)
    # 5 Crown spikes
    spikes = [(33, 20), (40, 18), (48, 15), (56, 18), (63, 20)]
    for sx, top_y in spikes:
        for y in range(top_y, 30):
            hw = max(1, int((y - top_y) * 0.45) + 1)
            for dx in range(-hw, hw + 1):
                c = (254, 240, 138, 255) if dx < 0 else (217, 119, 6, 255)
                set_px(g, sx + dx, y, c)
        set_px(g, sx, top_y - 1, (254, 249, 195, 255))

    # Center Ruby & side Sapphires
    fill_ellipse(g, 48, 31, 3.2, 2.5, lambda x, y, nx, ny, d: (252, 165, 165, 255) if nx < -0.2 else ((239, 68, 68, 255) if d < 0.6 else (153, 27, 27, 255)))
    fill_ellipse(g, 37, 31, 2, 2, lambda x, y, nx, ny, d: (56, 189, 248, 255))
    fill_ellipse(g, 59, 31, 2, 2, lambda x, y, nx, ny, d: (56, 189, 248, 255))

    # Floating slime droplets
    for dx, dy in [(13, 62), (16, 48), (82, 58), (79, 44)]:
        fill_ellipse(g, dx, dy, 2.2, 2.2, lambda x, y, nx, ny, d: (94, 234, 212, 230))

    g = add_outline(g, (12, 24, 32, 255))
    save_grid(g, "boss_king_slime.png")


def build_phoenix_griffin():
    g = make_canvas(96, 96)

    # 1. Blazing Wings (spread wide, layered feathers)
    for side in (-1, 1):
        for layer in range(7):
            ang = -0.55 + layer * 0.22
            length = 34 - abs(layer - 3) * 3
            for t in range(6, length):
                wx = 48 + side * (t * math.cos(ang))
                wy = 46 + t * math.sin(ang) - (t * 0.15)
                # Feather thickness
                for dy in range(-2, 3):
                    ratio = t / length
                    if ratio > 0.78:
                        col = (239, 68, 68, 255) if dy >= 0 else (249, 115, 22, 255)
                    elif ratio > 0.45:
                        col = (245, 158, 11, 255) if dy >= 0 else (250, 204, 21, 255)
                    else:
                        col = (254, 240, 138, 255) if dy <= 0 else (234, 88, 12, 255)
                    set_px(g, wx, wy + dy, col)

    # 2. Majestic Tail Plumes
    for i in range(-2, 3):
        for t in range(10, 32):
            tx = 52 + t * 0.45 + i * 2.2
            ty = 64 + t * 0.75
            col = (220, 38, 38, 255) if t > 22 else ((249, 115, 22, 255) if t > 15 else (250, 204, 21, 255))
            set_px(g, tx, ty, col)
            set_px(g, tx + 1, ty, col)

    # 3. Armored Golden Torso & Chest
    fill_ellipse(g, 46, 54, 14, 17, lambda x, y, nx, ny, d: (254, 240, 138, 255) if nx < -0.2 and ny < 0.2 else ((245, 158, 11, 255) if d < 0.65 else (180, 83, 9, 255)))
    # Chest flame crest
    fill_ellipse(g, 43, 52, 6, 8, lambda x, y, nx, ny, d: (255, 255, 255, 255) if d < 0.35 else (253, 224, 71, 255))

    # 4. Eagle Head & Golden Crest (facing left)
    fill_ellipse(g, 41, 32, 11, 10, lambda x, y, nx, ny, d: (254, 240, 138, 255) if ny < 0 else (245, 158, 11, 255))
    # Fiery 3-plume crown crest
    for c_i, (cx0, cy0, ang) in enumerate([(44, 22, -0.3), (48, 21, 0.1), (52, 23, 0.45)]):
        for t in range(0, 13):
            set_px(g, cx0 + t * math.sin(ang) + 2, cy0 - t * math.cos(ang), (239, 68, 68, 255) if t > 7 else (250, 204, 21, 255))
            set_px(g, cx0 + t * math.sin(ang) + 3, cy0 - t * math.cos(ang), (249, 115, 22, 255))

    # Sharp Hooked Beak (pointing left)
    for bx in range(23, 33):
        bh = max(1, int((bx - 23) * 0.45))
        for dy in range(-bh, bh + 1):
            col = (254, 249, 195, 255) if dy < 0 else (217, 119, 6, 255)
            set_px(g, bx, 33 + dy + (1 if bx < 26 else 0), col)

    # Glowing Cyan-Blue Eye
    fill_ellipse(g, 37, 30, 2.6, 2.2, lambda x, y, nx, ny, d: (224, 242, 254, 255) if d < 0.4 else (56, 189, 248, 255))

    # 5. Golden Talons
    for tx in (39, 51):
        for dy in range(0, 8):
            set_px(g, tx, 70 + dy, (217, 119, 6, 255))
            set_px(g, tx + 1, 70 + dy, (250, 204, 21, 255))
        for claw in (-2, 0, 2):
            set_px(g, tx + claw, 78, (254, 249, 195, 255))
            set_px(g, tx + claw - 1, 79, (226, 232, 240, 255))

    # 6. Rising Fire Embers
    for ex, ey in [(14, 26), (18, 18), (78, 24), (82, 34), (26, 14), (70, 15)]:
        fill_ellipse(g, ex, ey, 1.8, 1.8, lambda x, y, nx, ny, d: (253, 224, 71, 255) if d < 0.4 else (239, 68, 68, 230))

    g = add_outline(g, (28, 14, 12, 255))
    save_grid(g, "boss_phoenix_griffin.png")


def build_leviathan_fish():
    g = make_canvas(96, 96)

    # 1. Flowing Bioluminescent Dorsal & Tail Fins
    for t in range(18, 42):
        # Sweeping tail
        spread = (t - 15) * 0.55
        for s in (-1, 1):
            fx = 56 + t * 0.75
            fy = 52 + s * spread * 0.7
            for w in range(-2, 3):
                col = (168, 85, 247, 235) if abs(w) == 2 else (34, 211, 238, 255)
                set_px(g, fx, fy + w, col)

    # Spiky glowing dorsal fin
    for dx in range(36, 68, 5):
        for h in range(0, 16 - (dx - 36) // 4):
            set_px(g, dx + h // 2, 32 - h, (34, 211, 238, 255) if h > 8 else (59, 130, 246, 255))
            set_px(g, dx + h // 2 + 1, 32 - h, (168, 85, 247, 235))

    # 2. Armored Sapphire-Indigo Body
    def body_col(x, y, nx, ny, d):
        # Scale pattern
        scale = ((x // 4 + y // 4) % 2) * 0.15
        light = -nx * 0.4 - ny * 0.6 + scale
        if ny > 0.35:
            return (56, 189, 248, 255) if d < 0.75 else (14, 116, 144, 255)
        if light > 0.3:
            return (59, 130, 246, 255)
        elif light > -0.1:
            return (37, 99, 235, 255)
        elif light > -0.45:
            return (30, 58, 138, 255)
        else:
            return (15, 23, 42, 255)

    fill_ellipse(g, 50, 52, 26, 20, body_col)
    # Head plate
    fill_ellipse(g, 33, 50, 16, 16, body_col)

    # 3. Menacing Jaw & Sharp Ivory Fangs (facing left)
    fill_ellipse(g, 26, 58, 11, 5, lambda x, y, nx, ny, d: (15, 23, 42, 255))
    for fx in range(18, 34, 4):
        set_px(g, fx, 54, (248, 250, 252, 255))
        set_px(g, fx, 55, (226, 232, 240, 255))
        set_px(g, fx + 2, 61, (248, 250, 252, 255))
        set_px(g, fx + 2, 60, (226, 232, 240, 255))

    # 4. Glowing Abyssal Eye
    fill_ellipse(g, 29, 44, 3.5, 3.0, lambda x, y, nx, ny, d: (254, 240, 138, 255) if d < 0.45 else (239, 68, 68, 255))
    set_px(g, 28, 44, (15, 23, 42, 255))

    # 5. Side Pectoral Fin
    fill_ellipse(g, 50, 62, 10, 5, lambda x, y, nx, ny, d: (34, 211, 238, 240) if nx < 0 else (168, 85, 247, 230))

    # 6. Angler Spirit-Orb Lantern Stalk
    for t in range(0, 28):
        ang = t / 28.0 * math.pi * 0.95
        lx = 34 - math.sin(ang) * 18 - t * 0.25
        ly = 35 - math.sin(ang * 1.1) * 16 + t * 0.15
        set_px(g, lx, ly, (96, 165, 250, 255))
        set_px(g, lx + 1, ly, (30, 58, 138, 255))
    # Glowing Orb
    fill_ellipse(g, 14, 33, 5, 5, lambda x, y, nx, ny, d: (255, 255, 255, 255) if d < 0.25 else ((103, 232, 249, 255) if d < 0.65 else (6, 182, 212, 230)))

    g = add_outline(g, (10, 15, 28, 255))
    save_grid(g, "boss_leviathan_fish.png")


def build_lava_demon():
    g = make_canvas(96, 96)

    # 1. Huge Curved Fiery Horns
    for side in (-1, 1):
        for t in range(0, 24):
            hx = 48 + side * (11 + t * 0.85)
            hy = 28 - math.sin(t / 24.0 * math.pi * 0.75) * 18 - t * 0.15
            rad = max(1, int(4 - t * 0.12))
            for dy in range(-rad, rad + 1):
                for dx in range(-rad, rad + 1):
                    col = (250, 204, 21, 255) if t > 17 else ((239, 68, 68, 255) if t > 11 else (68, 64, 60, 255))
                    set_px(g, hx + dx, hy + dy, col)

    # 2. Broad Obsidian Armored Shoulders & Torso
    def armor_col(x, y, nx, ny, d):
        # Molten lava cracks
        crack = abs(math.sin(x * 0.28 + y * 0.18) + math.cos(y * 0.35 - x * 0.15))
        if crack < 0.22 and d < 0.72:
            return (253, 224, 71, 255) if crack < 0.09 else (249, 115, 22, 255)
        light = -nx * 0.45 - ny * 0.55
        if light > 0.3:
            return (87, 83, 78, 255)
        elif light > -0.1:
            return (68, 64, 60, 255)
        else:
            return (28, 25, 23, 255)

    fill_ellipse(g, 48, 56, 23, 22, armor_col)
    # Spiked Pauldrons
    fill_ellipse(g, 24, 48, 10, 9, armor_col)
    fill_ellipse(g, 72, 48, 10, 9, armor_col)

    # 3. Molten Core Chest Emblem
    fill_ellipse(g, 48, 55, 7, 7, lambda x, y, nx, ny, d: (254, 249, 195, 255) if d < 0.3 else ((250, 204, 21, 255) if d < 0.65 else (220, 38, 38, 255)))

    # 4. Demon Head & Blazing Eyes
    fill_ellipse(g, 48, 34, 13, 12, armor_col)
    for ex in (42, 52):
        fill_ellipse(g, ex, 34, 2.8, 2.0, lambda x, y, nx, ny, d: (254, 249, 195, 255) if d < 0.5 else (249, 115, 22, 255))

    # 5. Heavy Armored Fists
    fill_ellipse(g, 20, 65, 8, 8, armor_col)
    fill_ellipse(g, 76, 65, 8, 8, armor_col)

    # 6. Volcanic Embers
    for ex, ey in [(14, 34), (82, 32), (16, 78), (80, 78), (48, 12)]:
        fill_ellipse(g, ex, ey, 2, 2, lambda x, y, nx, ny, d: (250, 204, 21, 255) if d < 0.5 else (239, 68, 68, 230))

    g = add_outline(g, (16, 10, 10, 255))
    save_grid(g, "boss_lava_demon.png")


if __name__ == "__main__":
    build_king_slime()
    build_phoenix_griffin()
    build_leviathan_fish()
    build_lava_demon()
