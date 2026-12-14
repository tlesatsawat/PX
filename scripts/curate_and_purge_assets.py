#!/usr/bin/env python3
"""
Pixel Legends Online — Full Asset Purge & Orphan Scanner
1. Permanently removes _unused_assets/, *.zip, *.rar, *.aseprite, *.psd, __MACOSX/
2. Permanently removes deprecated paper-doll folders (body, hair, head, weapons, equipment)
3. Permanently removes old unused boss PNGs & bonus hero_assassin_shadow*
4. Updates js/assetManifest.js to exact 5 heroes + 6 bosses + 4 monsters + icons + VFX
5. Scans assets/ & images/ for orphan unreferenced images and removes them permanently
6. Verifies exact pixel dimensions of all curated assets
"""
import json
import os
import re
import shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST_PATH = os.path.join(ROOT, 'js', 'assetManifest.js')

JUNK_EXTS = {'.zip', '.rar', '.aseprite', '.psd'}
IMG_EXTS = {'.png', '.jpg', '.jpeg', '.gif', '.webp'}
CODE_EXTS = {'.html', '.htm', '.css', '.js', '.php', '.json', '.sql'}

DEPRECATED_DIRS = [
    '_unused_assets',
    'assets/sprites/body',
    'assets/sprites/hair',
    'assets/sprites/head',
    'assets/sprites/weapons',
    'assets/sprites/equipment',
]

OLD_BOSS_FILES = [
    'assets/sprites/bosses/boss_queen_ant.png',
    'assets/sprites/bosses/boss_pirate_king.png',
    'assets/sprites/bosses/boss_forest_queen.png',
    'assets/sprites/bosses/boss_mecha_titan.png',
    'assets/sprites/bosses/boss_shadow_lord.png',
    'assets/sprites/bosses/boss_bahamut.png',
]

PROTECTED_PREFIXES = (
    'assets/sprites/heroes/',
    'assets/sprites/bosses/',
    'assets/sprites/monsters/',
    'assets/sprites/vfx/',
    'assets/sprites/pets/',
    'assets/sprites/items/',
    'assets/ui/items/',
    'assets/ui/skills/',
    'assets/ui/level_frames/',
    'assets/ui/arena/guild_emblem_',
    'assets/pve_stages/stage_',
)


def main():
    removed_files = 0
    removed_dirs = 0

    # 1. Remove deprecated directories & _unused_assets
    for rel in DEPRECATED_DIRS:
        full = os.path.join(ROOT, rel)
        if os.path.isdir(full):
            shutil.rmtree(full)
            removed_dirs += 1

    # 2. Remove all __MACOSX, *.zip, *.rar, *.aseprite, *.psd anywhere in repo
    for dirpath, dirnames, filenames in os.walk(ROOT, topdown=True):
        if '.git' in dirnames:
            dirnames.remove('.git')
        for d in list(dirnames):
            if d in ('__MACOSX', '_unused_assets'):
                shutil.rmtree(os.path.join(dirpath, d))
                dirnames.remove(d)
                removed_dirs += 1
        for f in filenames:
            ext = os.path.splitext(f)[1].lower()
            if ext in JUNK_EXTS or f.startswith('._'):
                os.remove(os.path.join(dirpath, f))
                removed_files += 1

    # 3. Remove old unused boss sprites & bonus hero_assassin_shadow*
    for rel in OLD_BOSS_FILES:
        full = os.path.join(ROOT, rel)
        if os.path.isfile(full):
            os.remove(full)
            removed_files += 1

    heroes_dir = os.path.join(ROOT, 'assets', 'sprites', 'heroes')
    if os.path.isdir(heroes_dir):
        for fn in os.listdir(heroes_dir):
            if fn.startswith('hero_assassin_shadow'):
                os.remove(os.path.join(heroes_dir, fn))
                removed_files += 1

    # 4. Clean js/assetManifest.js (exact 5 heroes + version = isekai_purged_v1)
    if os.path.isfile(MANIFEST_PATH):
        txt = open(MANIFEST_PATH, 'r', encoding='utf-8').read()
        m = re.search(r'global\.ASSET_MANIFEST\s*=\s*(\{.*\});', txt, re.S)
        if m:
            data = json.loads(m.group(1))
            data['version'] = 'isekai_purged_v1'
            data.get('heroes', {}).pop('hero_assassin_shadow', None)
            js_out = (
                "/**\n"
                " * Pixel Legends Online - Curated Isekai Pixel Art Manifest (Purged)\n"
                " */\n"
                "(function (global) {\n"
                "  'use strict';\n"
                "  global.ASSET_MANIFEST = " + json.dumps(data, indent=2, ensure_ascii=False) + ";\n"
                "})(typeof window !== 'undefined' ? window : globalThis);\n"
            )
            with open(MANIFEST_PATH, 'w', encoding='utf-8') as fp:
                fp.write(js_out)

    # 5. Orphan Asset Scanner across assets/ and images/
    corpus_parts = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        if '.git' in dirnames:
            dirnames.remove('.git')
        if 'scripts' in dirnames:
            dirnames.remove('scripts')
        for f in filenames:
            if os.path.splitext(f)[1].lower() in CODE_EXTS:
                try:
                    corpus_parts.append(open(os.path.join(dirpath, f), 'r', encoding='utf-8', errors='ignore').read())
                except Exception:
                    pass
    corpus = '\n'.join(corpus_parts)

    orphan_removed = 0
    for scan_root in ('assets', 'images'):
        sdir = os.path.join(ROOT, scan_root)
        if not os.path.isdir(sdir):
            continue
        for dirpath, dirnames, filenames in os.walk(sdir, topdown=False):
            for f in filenames:
                if os.path.splitext(f)[1].lower() not in IMG_EXTS:
                    continue
                full = os.path.join(dirpath, f)
                rel = os.path.relpath(full, ROOT).replace('\\', '/')
                if rel.startswith(PROTECTED_PREFIXES):
                    continue
                # Referenced by relative path or exact basename?
                if rel not in corpus and f not in corpus:
                    os.remove(full)
                    orphan_removed += 1
            if not os.listdir(dirpath) and dirpath != sdir:
                os.rmdir(dirpath)
                removed_dirs += 1

    # 6. Verify curated dimensions
    def verify_dir(rel_dir, expected_h, label):
        full = os.path.join(ROOT, rel_dir)
        ok, bad = 0, 0
        for fn in sorted(os.listdir(full)):
            if not fn.endswith('.png'):
                continue
            with Image.open(os.path.join(full, fn)) as im:
                w, h = im.size
                if h == expected_h and w % expected_h == 0:
                    ok += 1
                else:
                    bad += 1
        print(f"VERIFY {label:12s} ({expected_h}x{expected_h}): {ok} OK, {bad} mismatch")

    print("=== FULL PURGE REPORT ===")
    print(f"Deprecated/junk dirs removed:  {removed_dirs}")
    print(f"Archives/old sprites removed:  {removed_files}")
    print(f"Orphan images purged:          {orphan_removed}")
    verify_dir('assets/sprites/heroes', 96, 'Heroes')
    verify_dir('assets/sprites/monsters', 96, 'Monsters')
    verify_dir('assets/sprites/bosses', 192, 'Bosses')
    verify_dir('assets/ui/items', 64, 'Item Icons')
    verify_dir('assets/ui/skills', 64, 'Skill Icons')
    verify_dir('assets/sprites/vfx', 128, 'VFX')


if __name__ == '__main__':
    main()
