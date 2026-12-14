#!/usr/bin/env python3
"""
Pixel Legends Online — Curated Pixel Art Normalizer (Nearest-Neighbor)
Unpacks Pixel Art.zip, skips __MACOSX / .aseprite / .psd, moves mismatched packs
to _unused_assets/, normalizes:
  - Heroes   -> assets/sprites/heroes/   (96x96 frames, feet at y=88)
  - Bosses   -> assets/sprites/bosses/   (192x192 frames, feet at y=180)
  - Monsters -> assets/sprites/monsters/ (96x96 frames, feet at y=88)
  - Items    -> assets/ui/items/         (64x64 transparent)
  - Skills   -> assets/ui/skills/        (64x64 transparent)
  - VFX      -> assets/sprites/vfx/      (128x128 frames horizontal strips)
and generates js/assetManifest.js with exact frame counts, sizes, and FPS.
"""
import json
import os
import re
import shutil
import subprocess
import zipfile
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIP_PATH = os.path.join(ROOT, 'Pixel Art.zip')
STAGE = '/tmp/pixel_art_stage'
UNPACKED = os.path.join(STAGE, 'unpacked')
UNUSED_DIR = os.path.join(ROOT, '_unused_assets')

OUT_HEROES = os.path.join(ROOT, 'assets', 'sprites', 'heroes')
OUT_BOSSES = os.path.join(ROOT, 'assets', 'sprites', 'bosses')
OUT_MONSTERS = os.path.join(ROOT, 'assets', 'sprites', 'monsters')
OUT_ITEMS = os.path.join(ROOT, 'assets', 'ui', 'items')
OUT_SKILLS = os.path.join(ROOT, 'assets', 'ui', 'skills')
OUT_VFX = os.path.join(ROOT, 'assets', 'sprites', 'vfx')
MANIFEST_PATH = os.path.join(ROOT, 'js', 'assetManifest.js')

UNUSED_ARCHIVES = {
    'FREE_Viking 2D Pixel Art.zip',
    '32 Free Weapon Icons.zip',
    '32_2 Free Weapon icons bonus.zip',
    '32_3 Free Weapon icons bonus 2.zip',
    'SnoopethDuckDuck Guns.zip',
    'SnoopethDuckDuck Swords and Staffs.zip',
}

for d in (UNUSED_DIR, OUT_HEROES, OUT_BOSSES, OUT_MONSTERS, OUT_ITEMS, OUT_SKILLS, OUT_VFX):
    os.makedirs(d, exist_ok=True)


def natural_key(s: str):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r'(\d+)', s)]


def ensure_unpacked():
    if os.path.exists(UNPACKED) and len(os.listdir(UNPACKED)) > 10:
        return
    if os.path.exists(STAGE):
        shutil.rmtree(STAGE)
    os.makedirs(UNPACKED, exist_ok=True)
    with zipfile.ZipFile(ZIP_PATH) as z:
        for info in z.infolist():
            if '__MACOSX' in info.filename or info.filename.endswith('/'):
                continue
            z.extract(info, STAGE)

    base = os.path.join(STAGE, 'Pixel Art')
    for name in sorted(os.listdir(base)):
        full = os.path.join(base, name)
        if name in UNUSED_ARCHIVES:
            shutil.copy2(full, os.path.join(UNUSED_DIR, name))
            continue
        if name.endswith('.aseprite') or name.endswith('.psd'):
            continue
        if name.endswith('.zip'):
            out = os.path.join(UNPACKED, name[:-4])
            os.makedirs(out, exist_ok=True)
            with zipfile.ZipFile(full) as iz:
                for m in iz.infolist():
                    if '__MACOSX' in m.filename or m.filename.endswith('/'):
                        continue
                    iz.extract(m, out)
        elif name.endswith('.rar'):
            out = os.path.join(UNPACKED, name[:-4])
            os.makedirs(out, exist_ok=True)
            subprocess.run(['bsdtar', '-xf', full, '-C', out], check=False, capture_output=True)


def copy_unused_archives():
    base = os.path.join(STAGE, 'Pixel Art')
    if not os.path.exists(base):
        return
    for name in UNUSED_ARCHIVES:
        src = os.path.join(base, name)
        dst = os.path.join(UNUSED_DIR, name)
        if os.path.exists(src) and not os.path.exists(dst):
            shutil.copy2(src, dst)


def normalize_frame(img: Image.Image, target_w: int, target_h: int, foot_y: int, max_content_h: int, max_content_w: int) -> Image.Image:
    """Crop alpha bbox, integer/nearest scale to fit, align bottom to foot_y, center X."""
    rgba = img.convert('RGBA')
    bbox = rgba.getbbox()
    canvas = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    if not bbox:
        return canvas
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    scale_f = min(max_content_w / max(1, cw), max_content_h / max(1, ch))
    # Prefer crisp integer upscaling when scaling up; nearest-neighbor always
    if scale_f >= 1.0:
        scale = max(1, int(scale_f))
        nw, nh = int(cw * scale), int(ch * scale)
    else:
        nw = max(1, int(round(cw * scale_f)))
        nh = max(1, int(round(ch * scale_f)))
    resized = cropped.resize((nw, nh), Image.NEAREST)
    dx = (target_w - nw) // 2
    dy = max(0, foot_y - nh)
    canvas.paste(resized, (dx, dy), resized)
    return canvas


def save_strip(frames, out_path: str, fw: int, fh: int):
    n = max(1, len(frames))
    strip = Image.new('RGBA', (fw * n, fh), (0, 0, 0, 0))
    for idx, fr in enumerate(frames):
        strip.paste(fr, (idx * fw, 0), fr)
    strip.save(out_path, optimize=True)
    return n


def slice_horizontal_strip(path: str, frame_w: int = 0, max_frames: int = 12):
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    if frame_w <= 0:
        frame_w = h
    count = max(1, w // frame_w)
    frames = []
    for i in range(count):
        frames.append(im.crop((i * frame_w, 0, (i + 1) * frame_w, h)))
    # Subsample evenly if strip is very long so web payload stays fast & crisp
    if len(frames) > max_frames:
        step = len(frames) / max_frames
        frames = [frames[int(i * step)] for i in range(max_frames)]
    return frames


def load_folder_frames(folder: str, max_frames: int = 12):
    if not os.path.isdir(folder):
        return []
    files = [f for f in os.listdir(folder) if f.lower().endswith('.png') and not f.startswith('._')]
    files.sort(key=natural_key)
    frames = [Image.open(os.path.join(folder, f)).convert('RGBA') for f in files]
    if len(frames) > max_frames:
        step = len(frames) / max_frames
        frames = [frames[int(i * step)] for i in range(max_frames)]
    return frames


def build_hero_from_static(src_png: str, key: str):
    """Build crisp 96x96 NEAREST idle/attack/hurt/death strips + portrait from a 32x32 hero sprite."""
    base = Image.open(src_png).convert('RGBA')
    # Save single 96x96 preview PNG (for portraits / cards)
    preview = normalize_frame(base, 96, 96, 88, 76, 76)
    preview.save(os.path.join(OUT_HEROES, f'{key}.png'), optimize=True)

    # Idle: 4 frames gentle 2px breathing bob
    idle_frames = []
    for dy in (0, -2, -3, -1):
        fr = normalize_frame(base, 96, 96, 88 + dy, 76, 76)
        idle_frames.append(fr)
    n_idle = save_strip(idle_frames, os.path.join(OUT_HEROES, f'{key}_idle.png'), 96, 96)

    # Attack: 4 frames wind-up -> forward lunge -> strike -> recover
    atk_frames = []
    for dx, dy in ((-4, 0), (10, -4), (14, -2), (4, 0)):
        fr = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
        norm = normalize_frame(base, 96, 96, 88 + dy, 76, 76)
        fr.paste(norm, (dx, 0), norm)
        atk_frames.append(fr)
    n_atk = save_strip(atk_frames, os.path.join(OUT_HEROES, f'{key}_attack.png'), 96, 96)

    # Hurt: 2 frames knockback + bright flash
    hurt_frames = []
    for idx, dx in enumerate((-6, -3)):
        fr = Image.new('RGBA', (96, 96), (0, 0, 0, 0))
        norm = normalize_frame(base, 96, 96, 88, 76, 76)
        if idx == 0:
            norm = ImageEnhance.Brightness(norm).enhance(1.6)
        fr.paste(norm, (dx, 0), norm)
        hurt_frames.append(fr)
    n_hurt = save_strip(hurt_frames, os.path.join(OUT_HEROES, f'{key}_hurt.png'), 96, 96)

    # Death: 3 frames sink & fade
    death_frames = []
    for step, alpha_m in enumerate((0.85, 0.55, 0.25)):
        norm = normalize_frame(base, 96, 96, 88 + step * 4, 76, 76)
        r, g, b, a = norm.split()
        a = a.point(lambda p: int(p * alpha_m))
        death_frames.append(Image.merge('RGBA', (r, g, b, a)))
    n_death = save_strip(death_frames, os.path.join(OUT_HEROES, f'{key}_death.png'), 96, 96)

    return {
        'frameWidth': 96,
        'frameHeight': 96,
        'footY': 88,
        'portrait': f'assets/sprites/heroes/{key}.png',
        'animations': {
            'idle':   {'src': f'assets/sprites/heroes/{key}_idle.png',   'frames': n_idle,  'fps': 6},
            'attack': {'src': f'assets/sprites/heroes/{key}_attack.png', 'frames': n_atk,   'fps': 10},
            'hurt':   {'src': f'assets/sprites/heroes/{key}_hurt.png',   'frames': n_hurt,  'fps': 8},
            'death':  {'src': f'assets/sprites/heroes/{key}_death.png',  'frames': n_death, 'fps': 5},
        },
    }


def build_animated_entity(out_dir: str, rel_prefix: str, key: str, anim_sources: dict, fw: int, fh: int, foot_y: int, max_content: int):
    anims = {}
    preview_saved = False
    for anim_name, (src_type, src_path, src_fw, fps) in anim_sources.items():
        if src_type == 'folder':
            raw = load_folder_frames(src_path, max_frames=10)
        else:
            if not os.path.exists(src_path):
                parent = os.path.dirname(src_path)
                for cand in ('Flight.png', 'Walk.png', 'Run.png', 'Attack1.png', 'Attack.png', 'Take Hit.png', 'Hurt.png', 'Death.png'):
                    cp = os.path.join(parent, cand)
                    if os.path.exists(cp):
                        src_path = cp
                        break
            if not os.path.exists(src_path):
                continue
            raw = slice_horizontal_strip(src_path, frame_w=src_fw, max_frames=10)
        if not raw:
            continue
        norm = [normalize_frame(fr, fw, fh, foot_y, max_content, max_content) for fr in raw]
        if anim_name == 'idle' and not preview_saved:
            norm[0].save(os.path.join(out_dir, f'{key}.png'), optimize=True)
            preview_saved = True
        out_file = f'{key}_{anim_name}.png'
        n = save_strip(norm, os.path.join(out_dir, out_file), fw, fh)
        anims[anim_name] = {'src': f'{rel_prefix}/{out_file}', 'frames': n, 'fps': fps}
    return {
        'frameWidth': fw,
        'frameHeight': fh,
        'footY': foot_y,
        'portrait': f'{rel_prefix}/{key}.png',
        'animations': anims,
    }


def normalize_icon(src_png: str, dst_png: str, size: int = 64):
    im = Image.open(src_png).convert('RGBA')
    bbox = im.getbbox()
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    if bbox:
        cropped = im.crop(bbox)
        cw, ch = cropped.size
        pad = 6
        max_dim = size - pad * 2
        scale_f = min(max_dim / max(1, cw), max_dim / max(1, ch))
        if scale_f >= 1.0:
            s = max(1, int(scale_f))
            nw, nh = cw * s, ch * s
        else:
            nw, nh = max(1, int(round(cw * scale_f))), max(1, int(round(ch * scale_f)))
        resized = cropped.resize((nw, nh), Image.NEAREST)
        canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    canvas.save(dst_png, optimize=True)


def main():
    ensure_unpacked()
    copy_unused_archives()

    manifest = {
        'version': 'isekai_curated_v1',
        'heroes': {},
        'bosses': {},
        'monsters': {},
        'items': {},
        'skills': {},
        'vfx': {},
    }

    # 1. HEROES (5 Classes — 96x96, feet at y=88)
    h64 = os.path.join(UNPACKED, 'Pixel_Characters_64_Heroes_v1', 'Pixel_Characters_64_Heroes', 'characters')
    hero_picks = {
        'hero_tank':      os.path.join(h64, '583_adventurer_dark_haired_paladin_with_golden_cross_shield.png'),
        'hero_swordsman': os.path.join(h64, '581_adventurer_knight_in_golden_armor_and_crested_helmet.png'),
        'hero_mage':      os.path.join(h64, '586_adventurer_blue_and_red_wizard_with_crystal_staff.png'),
        'hero_support':   os.path.join(h64, '591_adventurer_green_hooded_mage_with_floating_emerald.png'),
        'hero_assassin':  os.path.join(h64, '593_adventurer_hooded_assassin_with_curved_blade.png'),
    }
    for key, src in hero_picks.items():
        if os.path.exists(src):
            manifest['heroes'][key] = build_hero_from_static(src, key)

    # Bonus animated assassin skin from SHADOW Series (normalized to 96x96, feet y=88)
    shadow_dir = os.path.join(UNPACKED, 'SHADOW Series - The Free Assets', 'SHADOW Series - The Blind Huntress', 'Sprite Sheet')
    if os.path.isdir(shadow_dir):
        manifest['heroes']['hero_assassin_shadow'] = build_animated_entity(
            OUT_HEROES, 'assets/sprites/heroes', 'hero_assassin_shadow',
            {
                'idle':   ('strip', os.path.join(shadow_dir, '1 - Idle.png'), 240, 8),
                'attack': ('strip', os.path.join(shadow_dir, '10 - attack 1.png'), 240, 12),
                'hurt':   ('strip', os.path.join(shadow_dir, '14 - hit.png'), 240, 8),
                'death':  ('strip', os.path.join(shadow_dir, '15 - death.png'), 240, 8),
            },
            96, 96, 88, 78,
        )

    # 2. BOSSES (6 Chapters — 192x192, feet at y=180)
    boss_specs = {
        'boss_demon_slime': {
            'idle':   ('folder', os.path.join(UNPACKED, 'boss_demon_slime_FREE_v1.0', 'boss_demon_slime_FREE_v1.0', 'individual sprites', '01_demon_idle'), 0, 8),
            'attack': ('folder', os.path.join(UNPACKED, 'boss_demon_slime_FREE_v1.0', 'boss_demon_slime_FREE_v1.0', 'individual sprites', '03_demon_cleave'), 0, 12),
            'hurt':   ('folder', os.path.join(UNPACKED, 'boss_demon_slime_FREE_v1.0', 'boss_demon_slime_FREE_v1.0', 'individual sprites', '04_demon_take_hit'), 0, 10),
            'death':  ('folder', os.path.join(UNPACKED, 'boss_demon_slime_FREE_v1.0', 'boss_demon_slime_FREE_v1.0', 'individual sprites', '05_demon_death'), 0, 8),
        },
        'boss_minotaur': {
            'idle':   ('folder', os.path.join(UNPACKED, 'mino_v1.1_free', 'mino_v1.1_free', 'animations', 'idle'), 0, 8),
            'attack': ('folder', os.path.join(UNPACKED, 'mino_v1.1_free', 'mino_v1.1_free', 'animations', 'atk_1'), 0, 12),
            'hurt':   ('folder', os.path.join(UNPACKED, 'mino_v1.1_free', 'mino_v1.1_free', 'animations', 'take_hit'), 0, 10),
            'death':  ('folder', os.path.join(UNPACKED, 'mino_v1.1_free', 'mino_v1.1_free', 'animations', 'death'), 0, 8),
        },
        'boss_gorgon': {
            'idle':   ('strip', os.path.join(UNPACKED, 'free-gorgon-pixel-art-character-sprite-sheets', 'Gorgon_1', 'Idle.png'), 128, 8),
            'attack': ('strip', os.path.join(UNPACKED, 'free-gorgon-pixel-art-character-sprite-sheets', 'Gorgon_1', 'Attack_1.png'), 128, 12),
            'hurt':   ('strip', os.path.join(UNPACKED, 'free-gorgon-pixel-art-character-sprite-sheets', 'Gorgon_1', 'Hurt.png'), 128, 8),
            'death':  ('strip', os.path.join(UNPACKED, 'free-gorgon-pixel-art-character-sprite-sheets', 'Gorgon_1', 'Dead.png'), 128, 8),
        },
        'boss_frost_guardian': {
            'idle':   ('folder', os.path.join(UNPACKED, 'Frost_Guardian_FREE_v1.0', 'Frost_Guardian_FREE_v1.0', 'PNG files', 'idle'), 0, 8),
            'attack': ('folder', os.path.join(UNPACKED, 'Frost_Guardian_FREE_v1.0', 'Frost_Guardian_FREE_v1.0', 'PNG files', '1_atk'), 0, 12),
            'hurt':   ('folder', os.path.join(UNPACKED, 'Frost_Guardian_FREE_v1.0', 'Frost_Guardian_FREE_v1.0', 'PNG files', 'take_hit'), 0, 10),
            'death':  ('folder', os.path.join(UNPACKED, 'Frost_Guardian_FREE_v1.0', 'Frost_Guardian_FREE_v1.0', 'PNG files', 'death'), 0, 8),
        },
        'boss_evil_wizard': {
            'idle':   ('strip', os.path.join(UNPACKED, 'EVil Wizard 2', 'EVil Wizard 2', 'Sprites', 'Idle.png'), 250, 8),
            'attack': ('strip', os.path.join(UNPACKED, 'EVil Wizard 2', 'EVil Wizard 2', 'Sprites', 'Attack1.png'), 250, 12),
            'hurt':   ('strip', os.path.join(UNPACKED, 'EVil Wizard 2', 'EVil Wizard 2', 'Sprites', 'Take hit.png'), 250, 8),
            'death':  ('strip', os.path.join(UNPACKED, 'EVil Wizard 2', 'EVil Wizard 2', 'Sprites', 'Death.png'), 250, 8),
        },
        'boss_cthulhu': {
            'idle':   ('folder', os.path.join(UNPACKED, 'free_cthulu_v1', 'free_cthulu', 'animations', 'PNG', 'idle'), 0, 8),
            'attack': ('folder', os.path.join(UNPACKED, 'free_cthulu_v1', 'free_cthulu', 'animations', 'PNG', '1_atk'), 0, 12),
            'hurt':   ('folder', os.path.join(UNPACKED, 'free_cthulu_v1', 'free_cthulu', 'animations', 'PNG', 'hurt'), 0, 10),
            'death':  ('folder', os.path.join(UNPACKED, 'free_cthulu_v1', 'free_cthulu', 'animations', 'PNG', 'death'), 0, 8),
        },
    }
    # Auto-detect fallback subfolder names for minotaur/cthulhu if slightly different
    for bkey, spec in boss_specs.items():
        fixed = {}
        for aname, (st, sp, sfw, fps) in spec.items():
            if st == 'folder' and not os.path.isdir(sp):
                parent = os.path.dirname(sp)
                if os.path.isdir(parent):
                    subs = sorted(os.listdir(parent))
                    for sub in subs:
                        sl = sub.lower()
                        if (aname == 'attack' and ('atk' in sl or 'attack' in sl or 'cleave' in sl)) or \
                           (aname == 'hurt' and ('hit' in sl or 'hurt' in sl)) or \
                           (aname == 'death' and ('death' in sl or 'dead' in sl)):
                            sp = os.path.join(parent, sub)
                            break
            fixed[aname] = (st, sp, sfw, fps)
        manifest['bosses'][bkey] = build_animated_entity(
            OUT_BOSSES, 'assets/sprites/bosses', bkey, fixed, 192, 192, 180, 162
        )

    # 3. MONSTERS (4 Cohesive Creatures — 96x96, feet at y=88)
    mbase = os.path.join(UNPACKED, 'Monsters_Creatures_Fantasy', 'Monsters_Creatures_Fantasy')
    for mkey, folder in [
        ('monster_goblin', 'Goblin'),
        ('monster_mushroom', 'Mushroom'),
        ('monster_skeleton', 'Skeleton'),
        ('monster_flying_eye', 'Flying eye'),
    ]:
        mdir = os.path.join(mbase, folder)
        if os.path.isdir(mdir):
            manifest['monsters'][mkey] = build_animated_entity(
                OUT_MONSTERS, 'assets/sprites/monsters', mkey,
                {
                    'idle':   ('strip', os.path.join(mdir, 'Idle.png'), 150, 8),
                    'attack': ('strip', os.path.join(mdir, 'Attack.png'), 150, 12),
                    'hurt':   ('strip', os.path.join(mdir, 'Take Hit.png'), 150, 8),
                    'death':  ('strip', os.path.join(mdir, 'Death.png'), 150, 8),
                },
                96, 96, 88, 76,
            )

    # 4. CURATED ITEM ICONS (64x64 transparent)
    icon_sources = [
        ('weapon', os.path.join(UNPACKED, 'Raven Fantasy HD - Pixel Art Icons -Weapons', 'Icons', 'Separated Files'), 20),
        ('shield', os.path.join(UNPACKED, 'free-shield-and-amulet-rpg-icons', 'PNG', 'Transperent'), 12),
        ('bow',    os.path.join(UNPACKED, 'Free Bow and Crossbow Icons', 'PNG', 'Transperent'), 10),
        ('relic',  os.path.join(UNPACKED, 'free-pirate-stuff-pixel-art-icons', 'PNG', 'Transperent'), 8),
    ]
    for prefix, folder, limit in icon_sources:
        if not os.path.isdir(folder):
            continue
        files = [f for f in os.listdir(folder) if f.lower().endswith('.png') and 'no_effect' not in f.lower() and not f.startswith('._')]
        files.sort(key=natural_key)
        for idx, fn in enumerate(files[:limit], start=1):
            key = f'{prefix}_{idx:02d}'
            dst = os.path.join(OUT_ITEMS, f'{key}.png')
            normalize_icon(os.path.join(folder, fn), dst, 64)
            manifest['items'][key] = f'assets/ui/items/{key}.png'

    # 5. CURATED SKILL ICONS (64x64 transparent) — 5 classes x 5 skills = 25 icons
    pal_dir = os.path.join(UNPACKED, 'free-paladin-pixel-art-skill-icons', 'PNG')
    qui_dir = os.path.join(UNPACKED, 'skill_icons_by_quintino_pixels', '96x96')
    skill_pool = []
    for folder in (pal_dir, qui_dir):
        if os.path.isdir(folder):
            fs = [os.path.join(folder, f) for f in sorted(os.listdir(folder), key=natural_key) if f.lower().endswith('.png') and not f.startswith('._')]
            skill_pool.extend(fs[:20])
    skill_names = [
        'tank_basic', 'tank_s1', 'tank_s2', 'tank_s3', 'tank_ult',
        'swordsman_basic', 'swordsman_s1', 'swordsman_s2', 'swordsman_s3', 'swordsman_ult',
        'mage_basic', 'mage_s1', 'mage_s2', 'mage_s3', 'mage_ult',
        'support_basic', 'support_s1', 'support_s2', 'support_s3', 'support_ult',
        'assassin_basic', 'assassin_s1', 'assassin_s2', 'assassin_s3', 'assassin_ult',
    ]
    for idx, sname in enumerate(skill_names):
        if idx < len(skill_pool):
            dst = os.path.join(OUT_SKILLS, f'{sname}.png')
            normalize_icon(skill_pool[idx], dst, 64)
            manifest['skills'][sname] = f'assets/ui/skills/{sname}.png'

    # 6. CURATED VFX (128x128 frames horizontal strips)
    gfx_dir = os.path.join(UNPACKED, 'GameFXexport', 'GameFXexport', 'SPRITESHEET_Files')
    vfx20_dir = os.path.join(UNPACKED, 'FREE_20+_VFX_Pixel_Art_Asset_Pack', 'FREE_20+_VFX_Pixel_Art_Asset_Pack')
    vfx_specs = [
        ('vfx_slash_fire',  os.path.join(gfx_dir, 'FireBurst_64x64.png'), 64, 14),
        ('vfx_holy_ult',    os.path.join(gfx_dir, 'HolyExplosion_96x96.png'), 96, 14),
        ('vfx_ice_aoe',     os.path.join(gfx_dir, 'IceShatter_96x96.png'), 96, 14),
        ('vfx_shield_buff', os.path.join(gfx_dir, 'MagicBarrier_64x64.png'), 64, 12),
        ('vfx_shadow_crit', os.path.join(gfx_dir, 'PoisonCast_96x96.png'), 96, 14),
        ('vfx_explosion',   os.path.join(gfx_dir, 'Explosion_96x96.png'), 96, 14),
        ('vfx_heal_aura',   os.path.join(vfx20_dir, '32x32 Unit Auras, Casts & Status', 'Heal', '32x32 Side Scroller TD Unit Auras, Casts & Status-Heal_Effect.png'), 32, 10),
        ('vfx_lightning',   os.path.join(vfx20_dir, '32x48 Pillars & Skyfalls', '32x48 Side Scroller TD Pillars & Skyfalls-Blue_Lightning_Effect.png'), 32, 12),
    ]
    for vkey, vpath, vfw, fps in vfx_specs:
        if os.path.exists(vpath):
            raw = slice_horizontal_strip(vpath, frame_w=vfw, max_frames=10)
            norm = [normalize_frame(fr, 128, 128, 116, 112, 112) for fr in raw]
            n = save_strip(norm, os.path.join(OUT_VFX, f'{vkey}.png'), 128, 128)
            manifest['vfx'][vkey] = {
                'src': f'assets/sprites/vfx/{vkey}.png',
                'frameWidth': 128,
                'frameHeight': 128,
                'frames': n,
                'fps': fps,
            }

    # Write js/assetManifest.js
    js_out = (
        "/**\n"
        " * Pixel Legends Online - Curated Isekai Pixel Art Manifest (Auto-generated)\n"
        " * All frames normalized with Nearest-Neighbor scaling for unified crisp style.\n"
        " */\n"
        "(function (global) {\n"
        "  'use strict';\n"
        "  global.ASSET_MANIFEST = " + json.dumps(manifest, indent=2, ensure_ascii=False) + ";\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    with open(MANIFEST_PATH, 'w', encoding='utf-8') as fp:
        fp.write(js_out)

    print("=== CURATION SUMMARY ===")
    print(f"Heroes   (96x96,  footY=88):  {len(manifest['heroes'])} -> {list(manifest['heroes'].keys())}")
    print(f"Bosses   (192x192,footY=180): {len(manifest['bosses'])} -> {list(manifest['bosses'].keys())}")
    print(f"Monsters (96x96,  footY=88):  {len(manifest['monsters'])} -> {list(manifest['monsters'].keys())}")
    print(f"Items    (64x64):             {len(manifest['items'])}")
    print(f"Skills   (64x64):             {len(manifest['skills'])}")
    print(f"VFX      (128x128):           {len(manifest['vfx'])} -> {list(manifest['vfx'].keys())}")
    print(f"Unused archives moved to _unused_assets/: {len(os.listdir(UNUSED_DIR))}")


if __name__ == '__main__':
    main()
