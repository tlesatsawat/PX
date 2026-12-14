#!/usr/bin/env python3
"""
Extract all remaining cohesive characters from Pixel_Characters_64_Heroes_v1,
GAP_i v1.0.0 - Hobbit, and SHADOW Series into assets/sprites/skins/ (96x96 px,
feet at y=88 px, Image.NEAREST) and register them in js/assetManifest.js -> skins.
"""
import json
import os
import re
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNPACKED = '/tmp/pixel_art_stage/unpacked'
OUT_SKINS = os.path.join(ROOT, 'assets', 'sprites', 'skins')
MANIFEST_PATH = os.path.join(ROOT, 'js', 'assetManifest.js')

DEFAULT_HERO_FILES = {
    '583_adventurer_dark_haired_paladin_with_golden_cross_shield.png',
    '581_adventurer_knight_in_golden_armor_and_crested_helmet.png',
    '586_adventurer_blue_and_red_wizard_with_crystal_staff.png',
    '591_adventurer_green_hooded_mage_with_floating_emerald.png',
    '593_adventurer_hooded_assassin_with_curved_blade.png',
}

os.makedirs(OUT_SKINS, exist_ok=True)


def normalize_96(img: Image.Image) -> Image.Image:
    rgba = img.convert('RGBA')
    bbox = rgba.getbbox()
    canvas = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
    if not bbox:
        return canvas
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    scale_f = min(76 / max(1, cw), 76 / max(1, ch))
    if scale_f >= 1.0:
        s = max(1, int(scale_f))
        nw, nh = cw * s, ch * s
    else:
        nw, nh = max(1, int(round(cw * scale_f))), max(1, int(round(ch * scale_f)))
    resized = cropped.resize((nw, nh), Image.NEAREST)
    canvas.paste(resized, ((96 - nw) // 2, max(0, 88 - nh)), resized)
    return canvas


def nice_label(filename: str) -> str:
    stem = os.path.splitext(filename)[0]
    stem = re.sub(r'^\d+_adventurer_', '', stem)
    words = [w.capitalize() for w in stem.split('_') if w not in ('in', 'with', 'and', 'a', 'the', 'of')][:4]
    return ' '.join(words) or stem


def infer_rarity(idx: int, name: str) -> str:
    nl = name.lower()
    if any(k in nl for k in ('golden', 'paladin', 'shadow', 'king', 'queen', 'dragon', 'royal', 'crystal')):
        return 'legendary' if idx % 2 == 0 else 'epic'
    if any(k in nl for k in ('knight', 'wizard', 'sorceress', 'witch', 'assassin', 'hobbit')):
        return 'epic' if idx % 3 == 0 else 'rare'
    return 'rare' if idx % 2 == 0 else 'common'


def main():
    skins = {}
    idx = 0

    # 1. Special animated-pack skins: Hobbit & Blind Huntress
    hobbit_idle = os.path.join(UNPACKED, 'GAP_i v1.0.0 - Hobbit', '01 - Hobbit', 'pngs', 'Hobbit - Idle1.png')
    if os.path.isfile(hobbit_idle):
        idx += 1
        key = f'skin_{idx:02d}'
        normalize_96(Image.open(hobbit_idle)).save(os.path.join(OUT_SKINS, f'{key}.png'), optimize=True)
        skins[key] = {
            'id': key,
            'name': 'ฮอบบิทนักผจญภัย (Hobbit)',
            'rarity': 'epic',
            'frameWidth': 96,
            'frameHeight': 96,
            'footY': 88,
            'portrait': f'assets/sprites/skins/{key}.png',
            'src': f'assets/sprites/skins/{key}.png',
        }

    shadow_idle = os.path.join(UNPACKED, 'SHADOW Series - The Free Assets', 'SHADOW Series - The Blind Huntress', 'Sprite Sheet', '1 - Idle.png')
    if os.path.isfile(shadow_idle):
        idx += 1
        key = f'skin_{idx:02d}'
        im = Image.open(shadow_idle).convert('RGBA')
        first_frame = im.crop((0, 0, 240, im.size[1]))
        normalize_96(first_frame).save(os.path.join(OUT_SKINS, f'{key}.png'), optimize=True)
        skins[key] = {
            'id': key,
            'name': 'นักล่าเงาไร้นัยน์ตา (Blind Huntress)',
            'rarity': 'legendary',
            'frameWidth': 96,
            'frameHeight': 96,
            'footY': 88,
            'portrait': f'assets/sprites/skins/{key}.png',
            'src': f'assets/sprites/skins/{key}.png',
        }

    # 2. All remaining 59 cohesive heroes from Pixel_Characters_64_Heroes_v1
    h64_dir = os.path.join(UNPACKED, 'Pixel_Characters_64_Heroes_v1', 'Pixel_Characters_64_Heroes', 'characters')
    if os.path.isdir(h64_dir):
        for fn in sorted(os.listdir(h64_dir)):
            if not fn.lower().endswith('.png') or fn.startswith('._') or fn in DEFAULT_HERO_FILES:
                continue
            idx += 1
            key = f'skin_{idx:02d}'
            normalize_96(Image.open(os.path.join(h64_dir, fn))).save(os.path.join(OUT_SKINS, f'{key}.png'), optimize=True)
            label = nice_label(fn)
            skins[key] = {
                'id': key,
                'name': label,
                'rarity': infer_rarity(idx, label),
                'frameWidth': 96,
                'frameHeight': 96,
                'footY': 88,
                'portrait': f'assets/sprites/skins/{key}.png',
                'src': f'assets/sprites/skins/{key}.png',
            }

    # Update js/assetManifest.js
    txt = open(MANIFEST_PATH, 'r', encoding='utf-8').read()
    m = re.search(r'global\.ASSET_MANIFEST\s*=\s*(\{.*\});', txt, re.S)
    data = json.loads(m.group(1))
    data['version'] = 'isekai_skins_v1'
    data['skins'] = skins

    js_out = (
        "/**\n"
        " * Pixel Legends Online - Curated Isekai Pixel Art Manifest (+ Hero Skins)\n"
        " */\n"
        "(function (global) {\n"
        "  'use strict';\n"
        "  global.ASSET_MANIFEST = " + json.dumps(data, indent=2, ensure_ascii=False) + ";\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    with open(MANIFEST_PATH, 'w', encoding='utf-8') as fp:
        fp.write(js_out)

    # Verify all skin dimensions
    ok, bad = 0, 0
    for fn in sorted(os.listdir(OUT_SKINS)):
        if not fn.endswith('.png'):
            continue
        with Image.open(os.path.join(OUT_SKINS, fn)) as im:
            if im.size == (96, 96):
                ok += 1
            else:
                bad += 1
    print(f"HERO SKINS GENERATED: {len(skins)} ({ok} OK 96x96, {bad} mismatch)")


if __name__ == '__main__':
    main()
