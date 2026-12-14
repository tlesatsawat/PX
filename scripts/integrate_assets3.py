#!/usr/bin/env python3
"""
Integrate Assets 3.zip (pixel-effects-png-v1.2.0, FantasyCoins, Weapon Asset Pack):
  - 9 curated 128x128 VFX sheets -> assets/sprites/vfx/
  - Curated 32x32 & 64x64 FantasyCoins -> images/icon_coin.png, images/icon_gem.png, assets/ui/icons/
  - 16 curated 64x64 elemental weapons -> assets/ui/items/elem_01..16.png
  - Updates js/assetManifest.js -> version = assets3_ddtank_skill_v1
  - Permanently deletes Assets 3.zip and temporary staging directory
"""
import json
import os
import re
import shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAGE = '/tmp/assets3_stage'
UNPACKED = os.path.join(STAGE, 'unpacked')
PE_ROOT = os.path.join(UNPACKED, 'pixel-effects-png-v1.2.0', 'pixel-effects')
COINS_SHEET = os.path.join(UNPACKED, 'FantasyCoins', 'FantasyCoins', 'FantasyCoinsSpritesheet.png')
WPNS_DIR = os.path.join(UNPACKED, 'Weapon Asset Pack', 'Weapon Asset Pack', 'PNG')

OUT_VFX = os.path.join(ROOT, 'assets', 'sprites', 'vfx')
OUT_ICONS = os.path.join(ROOT, 'assets', 'ui', 'icons')
OUT_ITEMS = os.path.join(ROOT, 'assets', 'ui', 'items')
OUT_IMAGES = os.path.join(ROOT, 'images')
MANIFEST_PATH = os.path.join(ROOT, 'js', 'assetManifest.js')

for d in (OUT_VFX, OUT_ICONS, OUT_ITEMS, OUT_IMAGES):
    os.makedirs(d, exist_ok=True)


def normalize_square(img: Image.Image, size: int, pad: int = 4) -> Image.Image:
    rgba = img.convert('RGBA')
    bbox = rgba.getbbox()
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    if not bbox:
        return canvas
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    max_d = size - pad * 2
    sf = min(max_d / max(1, cw), max_d / max(1, ch))
    if sf >= 1.0:
        s = max(1, int(sf))
        nw, nh = cw * s, ch * s
    else:
        nw, nh = max(1, int(round(cw * sf))), max(1, int(round(ch * sf)))
    resized = cropped.resize((nw, nh), Image.NEAREST)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    return canvas


def build_vfx_128(sheet_path: str, out_path: str, max_frames: int = 12) -> int:
    im = Image.open(sheet_path).convert('RGBA')
    w, h = im.size
    fw = h
    total = max(1, w // fw)
    frames = [im.crop((i * fw, 0, (i + 1) * fw, h)) for i in range(total)]
    if len(frames) > max_frames:
        step = len(frames) / max_frames
        frames = [frames[int(i * step)] for i in range(max_frames)]
    norm = [normalize_square(fr, 128, pad=6) for fr in frames]
    strip = Image.new('RGBA', (128 * len(norm), 128), (0, 0, 0, 0))
    for i, fr in enumerate(norm):
        strip.paste(fr, (i * 128, 0), fr)
    strip.save(out_path, optimize=True)
    return len(norm)


def find_sheet_128(rel_candidates):
    for rel in rel_candidates:
        p = os.path.join(PE_ROOT, rel, 'sheet-128.png')
        if os.path.isfile(p):
            return p
        p64 = os.path.join(PE_ROOT, rel, 'sheet-64.png')
        if os.path.isfile(p64):
            return p64
    return None


def main():
    txt = open(MANIFEST_PATH, 'r', encoding='utf-8').read()
    m = re.search(r'global\.ASSET_MANIFEST\s*=\s*(\{.*\});', txt, re.S)
    manifest = json.loads(m.group(1))
    manifest['version'] = 'assets3_ddtank_skill_v1'
    manifest.setdefault('vfx', {})
    manifest.setdefault('items', {})
    manifest.setdefault('coins', {})

    # 1. Curate 9 elemental & combat VFX (128x128) from pixel-effects-png-v1.2.0
    vfx_map = {
        'vfx_slash':         ['sprites/fire-slash', 'sprites/light-slash', 'sprites/blood-slash'],
        'vfx_heavy_hit':     ['big-spells/earth-quake', 'sprites/fire-explosion', 'sprites/blood-hit'],
        'vfx_fire_aoe':      ['big-spells/fire-meteor', 'sprites/fire-nova'],
        'vfx_ice_burst':     ['big-spells/ice-glacier', 'sprites/ice-burst', 'sprites/crystal-burst'],
        'vfx_lightning':     ['big-spells/lightning-thunderstorm', 'sprites/lightning-bolt'],
        'vfx_holy_heal':     ['big-spells/light-judgment', 'sprites/light-aura', 'sprites/forest-aura'],
        'vfx_shield_buff':   ['sprites/light-shield', 'sprites/crystal-shield', 'sprites/blood-shield'],
        'vfx_shadow_strike': ['big-spells/dark-blackhole', 'sprites/dark-strike', 'sprites/blood-strike'],
        'vfx_crit_slash':    ['sprites/blood-slash', 'sprites/dark-slash', 'sprites/crystal-cut'],
    }
    vfx_ok = 0
    for vkey, cands in vfx_map.items():
        sp = find_sheet_128(cands)
        if not sp:
            continue
        dst = os.path.join(OUT_VFX, f'{vkey}.png')
        n = build_vfx_128(sp, dst, max_frames=12)
        manifest['vfx'][vkey] = {
            'src': f'assets/sprites/vfx/{vkey}.png',
            'frameWidth': 128,
            'frameHeight': 128,
            'frames': n,
            'fps': 14,
        }
        vfx_ok += 1

    # 2. Slice FantasyCoinsSpritesheet.png (192x160 = 6x5 grid of 32x32 coins/gems)
    coins_ok = 0
    if os.path.isfile(COINS_SHEET):
        cs = Image.open(COINS_SHEET).convert('RGBA')
        # Pick 4 distinct non-empty 32x32 cells: Gold (0,0), Silver/Guild (1,0), Ruby/Token (2,0), Diamond/Blue (3,0)
        coin_cells = [
            ('gold',    0, 0, ['images/icon_coin.png', 'assets/ui/icons/ic_gold.png'], 'assets/ui/icons/coin_gold_64.png'),
            ('diamond', 3, 0, ['images/icon_gem.png', 'assets/ui/icons/ic_diamond.png'], 'assets/ui/icons/coin_diamond_64.png'),
            ('guild',   1, 0, ['assets/ui/icons/coin_guild_32.png'], 'assets/ui/icons/coin_guild_64.png'),
            ('token',   2, 0, ['assets/ui/icons/coin_token_32.png'], 'assets/ui/icons/coin_token_64.png'),
        ]
        for cname, col, row, dst32_list, dst64_rel in coin_cells:
            cell = cs.crop((col * 32, row * 32, (col + 1) * 32, (row + 1) * 32))
            if not cell.getbbox():
                # Fallback scan row 0..4
                for rr in range(5):
                    alt = cs.crop((col * 32, rr * 32, (col + 1) * 32, (rr + 1) * 32))
                    if alt.getbbox():
                        cell = alt
                        break
            c32 = normalize_square(cell, 32, pad=2)
            c64 = normalize_square(cell, 64, pad=4)
            for rel32 in dst32_list:
                c32.save(os.path.join(ROOT, rel32), optimize=True)
            c64.save(os.path.join(ROOT, dst64_rel), optimize=True)
            manifest['coins'][cname] = {'icon32': dst32_list[0], 'icon64': dst64_rel}
            coins_ok += 1

    # 3. Curate 16 elemental weapons from Weapon Asset Pack (64x64 transparent)
    wpns_ok = 0
    if os.path.isdir(WPNS_DIR):
        wfiles = sorted(f for f in os.listdir(WPNS_DIR) if f.lower().endswith('.png') and 'weapon asset pack' not in f.lower() and not f.startswith('._'))
        for idx, fn in enumerate(wfiles, start=1):
            key = f'elem_{idx:02d}'
            dst = os.path.join(OUT_ITEMS, f'{key}.png')
            normalize_square(Image.open(os.path.join(WPNS_DIR, fn)), 64, pad=6).save(dst, optimize=True)
            manifest['items'][key] = f'assets/ui/items/{key}.png'
            wpns_ok += 1

    # Write updated js/assetManifest.js
    js_out = (
        "/**\n"
        " * Pixel Legends Online - Curated Isekai Pixel Art Manifest (Assets 3 Integrated)\n"
        " */\n"
        "(function (global) {\n"
        "  'use strict';\n"
        "  global.ASSET_MANIFEST = " + json.dumps(manifest, indent=2, ensure_ascii=False) + ";\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    with open(MANIFEST_PATH, 'w', encoding='utf-8') as fp:
        fp.write(js_out)

    # 4. Permanently delete Assets 3.zip and temporary staging directory
    a3_zip = os.path.join(ROOT, 'Assets 3.zip')
    if os.path.isfile(a3_zip):
        os.remove(a3_zip)
    if os.path.isdir(STAGE):
        shutil.rmtree(STAGE)

    print(f"ASSETS 3 INTEGRATED: {vfx_ok} VFX (128x128), {coins_ok} FantasyCoins (32x32 & 64x64), {wpns_ok} Elemental Weapons (64x64)")
    print("PURGED: Assets 3.zip & /tmp/assets3_stage")


if __name__ == '__main__':
    main()
