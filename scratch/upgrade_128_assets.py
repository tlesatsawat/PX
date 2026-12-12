from collections import deque
import glob
import math
import os
from PIL import Image

BRAIN = '/Users/chind/.gemini/antigravity/brain/1a5befb9-6918-4d70-92dc-ff0a421e9563/'


def remove_white_bg(im, thr=238):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    vis = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
    for y in range(h):
        q.append((0, y))
        q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or vis[y][x]:
            continue
        vis[y][x] = True
        r, g, b, a = px[x, y]
        if r >= thr and g >= thr and b >= thr:
            px[x, y] = (0, 0, 0, 0)
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and not vis[ny][nx]:
                    q.append((nx, ny))
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a > 0 and r > 225 and g > 225 and b > 225:
                if any(px[x + dx, y + dy][3] == 0 for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))):
                    px[x, y] = (0, 0, 0, 0)
    return im


def fit_hi_bit(src_name, dst_path, canvas_size, box):
    src_path = BRAIN + src_name
    if not os.path.exists(src_path):
        print('Missing source:', src_path)
        return
    im = remove_white_bg(Image.open(src_path))
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    tx0, ty0, tw, th = box
    sc = min(tw / im.width, th / im.height)
    nw, nh = max(1, int(round(im.width * sc))), max(1, int(round(im.height * sc)))
    im = im.resize((nw, nh), Image.NEAREST)
    out = Image.new('RGBA', (canvas_size, canvas_size), (0, 0, 0, 0))
    out.paste(im, (tx0 + (tw - nw) // 2, ty0 + (th - nh) // 2), im)
    out.save(dst_path, 'PNG')
    print(f'Saved {dst_path} ({canvas_size}x{canvas_size})')


# 1. Category A (128x128 px) from Nano Banana 3 originals
fit_hi_bit('chibi_male_hero_head_1796955638488.jpg', 'assets/sprites/head/head_legend_boy.png', 128, (24, 8, 80, 72))
fit_hi_bit('chibi_valkyrie_head_pink_red_1796955674848.jpg', 'assets/sprites/head/head_legend_girl.png', 128, (20, 8, 88, 76))
fit_hi_bit('royal_knight_helmet_sprite_1796955674443.jpg', 'assets/sprites/head/head_knight.png', 128, (24, 8, 80, 72))
fit_hi_bit('wizard_head_sprite_1796955678531.jpg', 'assets/sprites/head/head_wizard.png', 128, (20, 4, 88, 76))

fit_hi_bit('chibi_crimson_armor_headless_1796955681184.jpg', 'assets/sprites/body/body_legend_boy.png', 128, (28, 56, 72, 68))
fit_hi_bit('chibi_battlemage_body_headless_1796955685188.jpg', 'assets/sprites/body/body_legend_girl.png', 128, (28, 56, 72, 68))
fit_hi_bit('chibi_royal_knight_body_headless_1796955680050.jpg', 'assets/sprites/body/body_knight.png', 128, (28, 56, 72, 68))
fit_hi_bit('headless_chibi_arcane_wizard_robe_body_34right_1796955704600.jpg', 'assets/sprites/body/body_wizard.png', 128, (28, 56, 72, 68))

# Blink frames at 128x128
for name in ('head_legend_boy', 'head_legend_girl'):
    im = Image.open(f'assets/sprites/head/{name}.png').convert('RGBA')
    px = im.load()
    for y in range(46, 62):
        for x in range(44, 88):
            r, g, b, a = px[x, y]
            if a > 0 and ((b > r + 20 and b > 90) or (r > 220 and g > 220 and b > 220) or (r < 60 and g < 60 and b < 70)):
                px[x, y] = (22, 17, 29, 255) if y in (54, 55) else (252, 214, 178, 255)
    im.save(f'assets/sprites/head/{name}_blink.png', 'PNG')
    print(f'Saved blink {name}_blink.png (128x128)')

# Ensure remaining base 64x64 layers match 128x128 grid cleanly
for folder in ('assets/sprites/body/*.png', 'assets/sprites/head/*.png', 'assets/sprites/hair/*.png'):
    for p in sorted(glob.glob(folder)):
        im = Image.open(p)
        if im.size != (128, 128):
            im.resize((128, 128), Image.NEAREST).save(p, 'PNG')
            print(f'Normalized {p} -> 128x128')

# 2. Category B: Weapons (128x128) & Bullets (64x64)
fit_hi_bit('royal_dragon_heavy_hand_cannon_1796955723592.jpg', 'assets/sprites/weapons/cannon_hand.png', 128, (48, 36, 76, 72))
fit_hi_bit('sapphire_wing_staff_1796955724145.jpg', 'assets/sprites/weapons/staff_hand.png', 128, (56, 12, 64, 96))
fit_hi_bit('spinning_crimson_battle_axe_sprite_1796955727489.jpg', 'assets/sprites/weapons/axe_hand.png', 128, (52, 20, 68, 84))

fit_hi_bit('molten_fireball_projectile_1796955725880.jpg', 'assets/sprites/weapons/cannon_bullet.png', 64, (4, 4, 56, 56))
fit_hi_bit('spinning_crimson_battle_axe_sprite_1796955727489.jpg', 'assets/sprites/weapons/axe_bullet.png', 64, (4, 4, 56, 56))
staff_b = Image.open('assets/sprites/weapons/staff_bullet.png')
if staff_b.size != (64, 64):
    staff_b.resize((64, 64), Image.NEAREST).save('assets/sprites/weapons/staff_bullet.png', 'PNG')
    print('Normalized staff_bullet.png -> 64x64')

# 3. Category C: Upgrade Magic Rings to 256x256, Auras to 128x128, Boss Bullets to 64x64
for p in sorted(glob.glob('assets/effects/ring_*.png')):
    im = Image.open(p)
    if im.size[0] < 256:
        im.resize((256, 256), Image.NEAREST).save(p, 'PNG')
        print(f'Upgraded {p} -> 256x256')

for p in sorted(glob.glob('assets/effects/aura_*.png')):
    im = Image.open(p)
    if im.size[0] < 128:
        im.resize((128, 128), Image.NEAREST).save(p, 'PNG')
        print(f'Upgraded {p} -> 128x128')

for p in sorted(glob.glob('assets/effects/boss_bullet_*.png')):
    im = Image.open(p)
    if im.size[0] < 64:
        im.resize((64, 64), Image.NEAREST).save(p, 'PNG')
        print(f'Upgraded {p} -> 64x64')

# 4. Category D: Bosses -> 192x192, Minions -> 128x128
for p in sorted(glob.glob('assets/sprites/dungeons/boss_*.png')) + sorted(glob.glob('assets/pve_stages/boss_*.png')):
    im = Image.open(p)
    if im.size[0] < 192:
        im.resize((192, 192), Image.NEAREST).save(p, 'PNG')
        print(f'Upgraded {p} -> 192x192')

for p in sorted(glob.glob('assets/sprites/dungeons/*.png')) + sorted(glob.glob('assets/pve_stages/minion_*.png')):
    if 'boss_' in os.path.basename(p):
        continue
    im = Image.open(p)
    if im.size[0] < 128:
        im.resize((128, 128), Image.NEAREST).save(p, 'PNG')
        print(f'Upgraded {p} -> 128x128')

print('ALL ASSETS UPGRADED TO HI-BIT RESOLUTION TARGETS!')
