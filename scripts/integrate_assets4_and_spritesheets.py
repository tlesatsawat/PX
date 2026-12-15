#!/usr/bin/env python3
"""
Integrate Assets 4.zip (.7z, .zip, .rar) + Generate Animated Sprite Sheets
for all 5 Heroes (adding walk), 61 Skins (4x4 idle/walk/attack/hurt sheets),
and all Pets (4-frame 64x64 idle sheets), then update js/assetManifest.js
and permanently purge Assets 4.zip & temp files.
"""
import glob
import json
import os
import re
import shutil
from PIL import Image, ImageChops, ImageEnhance

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
STAGE = "/tmp/assets4_stage"

def ensure_dir(p):
    os.makedirs(p, exist_ok=True)

def fit_nearest(im, target_w, target_h, bottom_align=False, pad=2):
    im = im.convert("RGBA")
    bbox = im.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    crop = im.crop(bbox)
    cw, ch = crop.size
    avail_w = max(1, target_w - pad * 2)
    avail_h = max(1, target_h - pad * 2)
    scale = min(avail_w / cw, avail_h / ch)
    if scale >= 1:
        # Prefer integer scale when possible for crisp pixel art
        iscale = max(1, int(scale))
        nw, nh = cw * iscale, ch * iscale
        if nw <= avail_w and nh <= avail_h:
            resized = crop.resize((nw, nh), Image.NEAREST)
        else:
            resized = crop.resize((max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))), Image.NEAREST)
    else:
        resized = crop.resize((max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))), Image.NEAREST)
    out = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - resized.width) // 2
    oy = (target_h - resized.height - pad) if bottom_align else (target_h - resized.height) // 2
    out.paste(resized, (ox, oy), resized)
    return out

def process_vfx_strip(src_path, frame_w, frame_h, out_path, target_size=128):
    im = Image.open(src_path).convert("RGBA")
    n_frames = max(1, im.width // frame_w)
    strip = Image.new("RGBA", (target_size * n_frames, target_size), (0, 0, 0, 0))
    for i in range(n_frames):
        cell = im.crop((i * frame_w, 0, (i + 1) * frame_w, frame_h))
        # Scale full cell uniformly with NEAREST to preserve animation motion/position
        scale = min(target_size / frame_w, target_size / frame_h)
        nw = max(1, int(round(frame_w * scale)))
        nh = max(1, int(round(frame_h * scale)))
        resized = cell.resize((nw, nh), Image.NEAREST)
        ox = (target_size - nw) // 2
        oy = (target_size - nh) // 2
        strip.paste(resized, (i * target_size + ox, oy), resized)
    ensure_dir(os.path.dirname(out_path))
    strip.save(out_path, "PNG")
    return n_frames

def process_vfx_frames(frame_paths, out_path, target_size=128):
    n_frames = len(frame_paths)
    strip = Image.new("RGBA", (target_size * n_frames, target_size), (0, 0, 0, 0))
    for i, fp in enumerate(frame_paths):
        cell = Image.open(fp).convert("RGBA")
        resized = cell.resize((target_size, target_size), Image.NEAREST)
        strip.paste(resized, (i * target_size, 0), resized)
    ensure_dir(os.path.dirname(out_path))
    strip.save(out_path, "PNG")
    return n_frames

def make_pixel_walk_from_idle(idle_strip_path, out_path, fw=96, fh=96):
    im = Image.open(idle_strip_path).convert("RGBA")
    n = max(1, im.width // fw)
    frames = [im.crop((i * fw, 0, (i + 1) * fw, fh)) for i in range(n)]
    out_n = 4
    strip = Image.new("RGBA", (fw * out_n, fh), (0, 0, 0, 0))
    # Crisp pixel stride offsets (no blur, pure pixel translation)
    offsets = [(0, 0), (2, -3), (0, 0), (-2, -3)]
    for i in range(out_n):
        f = frames[i % len(frames)]
        dx, dy = offsets[i]
        cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        cell.paste(f, (dx, dy), f)
        strip.paste(cell, (i * fw, 0), cell)
    strip.save(out_path, "PNG")
    return out_n

def tint_white(im, mix=0.55):
    im = im.convert("RGBA")
    r, g, b, a = im.split()
    white = Image.new("RGBA", im.size, (255, 255, 255, 255))
    blended = Image.blend(im, white, mix)
    blended.putalpha(a)
    return blended

def make_skin_4x4_sheet(skin_png_path, out_sheet_path, fw=96, fh=96):
    """
    Create a 384x384 (4 cols x 4 rows) crisp pixel-art animated sprite sheet:
      Row 0: idle   (4 frames - gentle pixel breathing)
      Row 1: walk   (4 frames - crisp pixel stride bob)
      Row 2: attack (4 frames - windup, lunge forward, flash strike, recover)
      Row 3: hurt   (2 frames - recoil white flash, knockback)
    """
    base = Image.open(skin_png_path).convert("RGBA")
    if base.size != (fw, fh):
        base = fit_nearest(base, fw, fh, bottom_align=True, pad=4)

    sheet = Image.new("RGBA", (fw * 4, fh * 4), (0, 0, 0, 0))

    # Row 0: idle (breathing bob 0, -1, -2, -1)
    idle_dy = [0, -1, -2, -1]
    for c in range(4):
        cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        cell.paste(base, (0, idle_dy[c]), base)
        sheet.paste(cell, (c * fw, 0 * fh), cell)

    # Row 1: walk (stride bounce)
    walk_off = [(0, 0), (3, -4), (0, -1), (-2, -4)]
    for c in range(4):
        dx, dy = walk_off[c]
        cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        cell.paste(base, (dx, dy), base)
        sheet.paste(cell, (c * fw, 1 * fh), cell)

    # Row 2: attack (windup back -> dash forward -> bright strike -> settle)
    atk_off = [(-5, 0), (8, -3), (12, -2), (3, 0)]
    for c in range(4):
        dx, dy = atk_off[c]
        src = ImageEnhance.Brightness(base).enhance(1.25) if c == 2 else base
        cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        cell.paste(src, (dx, dy), src)
        sheet.paste(cell, (c * fw, 2 * fh), cell)

    # Row 3: hurt (flash + knockback)
    hurt_frames = [
        (tint_white(base, 0.6), -6, -2),
        (base, -3, 0),
        (tint_white(base, 0.35), -4, -1),
        (base, 0, 0),
    ]
    for c, (src, dx, dy) in enumerate(hurt_frames):
        cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        cell.paste(src, (dx, dy), src)
        sheet.paste(cell, (c * fw, 3 * fh), cell)

    sheet.save(out_sheet_path, "PNG")

def make_pet_idle_sheet(pet_png_path, out_sheet_path, fw=64, fh=64):
    base = Image.open(pet_png_path).convert("RGBA")
    base = fit_nearest(base, fw, fh, bottom_align=True, pad=4)
    sheet = Image.new("RGBA", (fw * 4, fh), (0, 0, 0, 0))
    offsets = [(0, 0), (0, -3), (1, -5), (0, -2)]
    for c, (dx, dy) in enumerate(offsets):
        cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        cell.paste(base, (dx, dy), base)
        sheet.paste(cell, (c * fw, 0), cell)
    sheet.save(out_sheet_path, "PNG")

def main():
    vfx_dir = os.path.join(ROOT, "assets", "sprites", "vfx")
    ui_icons_dir = os.path.join(ROOT, "assets", "ui", "icons")
    ui_9slice_dir = os.path.join(ROOT, "assets", "ui", "9slice")
    ui_pets_dir = os.path.join(ROOT, "assets", "ui", "pets")
    ui_items_dir = os.path.join(ROOT, "assets", "ui", "items")
    pets_sprite_dir = os.path.join(ROOT, "assets", "sprites", "pets")
    heroes_dir = os.path.join(ROOT, "assets", "sprites", "heroes")
    skins_dir = os.path.join(ROOT, "assets", "sprites", "skins")

    for d in [vfx_dir, ui_icons_dir, ui_9slice_dir, ui_pets_dir, ui_items_dir, pets_sprite_dir]:
        ensure_dir(d)

    # 1. Complete_UI_Essential_Pack_Free -> assets/ui/icons/ & assets/ui/9slice/
    ui_src = os.path.join(STAGE, "ui", "Complete_UI_Essential_Pack_Free", "01_Flat_Theme", "Sprites")
    ui_icon_map = {
        "UI_Flat_IconArrow01a.png": ("ui_arrow_right_32.png", 32),
        "UI_Flat_IconCross01a.png": ("ui_close_32.png", 32),
        "UI_Flat_IconCheck01a.png": ("ui_check_32.png", 32),
        "UI_Flat_IconPlay01a.png": ("ui_play_32.png", 32),
        "UI_Flat_ButtonPlus01a.png": ("ui_plus_32.png", 32),
        "UI_Flat_ButtonMinus01a.png": ("ui_minus_32.png", 32),
        "UI_Flat_IconDropdown01a.png": ("ui_dropdown_32.png", 32),
        "UI_Flat_IconPoint01a.png": ("ui_point_32.png", 32),
    }
    ui_count = 0
    for src_name, (dst_name, sz) in ui_icon_map.items():
        sp = os.path.join(ui_src, src_name)
        if os.path.exists(sp):
            im = fit_nearest(Image.open(sp), sz, sz, pad=2)
            im.save(os.path.join(ui_icons_dir, dst_name), "PNG")
            ui_count += 1
    # Also create left arrow flipped
    ar = os.path.join(ui_icons_dir, "ui_arrow_right_32.png")
    if os.path.exists(ar):
        Image.open(ar).transpose(Image.FLIP_LEFT_RIGHT).save(os.path.join(ui_icons_dir, "ui_arrow_left_32.png"), "PNG")
        ui_count += 1
    for frame_name, dst_name in [
        ("UI_Flat_Frame01a.png", "flat_frame_01.png"),
        ("UI_Flat_FrameSlot01a.png", "flat_slot_01.png"),
        ("UI_Flat_Bar01a.png", "flat_bar_01.png"),
        ("UI_Flat_Banner01a.png", "flat_banner_01.png"),
    ]:
        sp = os.path.join(ui_src, frame_name)
        if os.path.exists(sp):
            im = Image.open(sp).convert("RGBA")
            im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
            im.save(os.path.join(ui_9slice_dir, dst_name), "PNG")

    # 2. ShuPixel Mythical Creature Icons -> assets/ui/pets/, assets/ui/items/, assets/sprites/pets/
    myth_src = os.path.join(STAGE, "pets", "ShuPixel_MythicalCreatureIcons_Vol1_Free_v1.0", "icons", "64x64")
    myth_names = ["griffin", "kraken", "nine_tailed_fox", "phoenix", "unicorn_white"]
    myth_count = 0
    for name in myth_names:
        sp = os.path.join(myth_src, f"{name}.png")
        if os.path.exists(sp):
            im64 = fit_nearest(Image.open(sp), 64, 64, pad=2)
            im64.save(os.path.join(ui_pets_dir, f"mythical_{name}.png"), "PNG")
            im64.save(os.path.join(ui_items_dir, f"pet_egg_{name}.png"), "PNG")
            make_pet_idle_sheet(sp, os.path.join(pets_sprite_dir, f"mythical_{name}_idle.png"), 64, 64)
            myth_count += 1

    # 3. Assets 4 VFX (Lightning + Medieval) -> assets/sprites/vfx/ (128x128)
    new_vfx = {}
    lightning_base = os.path.join(STAGE, "lightning", "SoggySocks Lightning FX_Free", "PNG")
    vfx_strips = [
        ("vfx_lightning_strike", os.path.join(lightning_base, "Lightning Blue_Free", "impact_lightning 1 _B_sheet.png"), 100, 100, 14),
        ("vfx_thunder_aoe",      os.path.join(lightning_base, "Lightning Yellow_Free", "lightning_bolt_Y_sheet.png"), 100, 100, 16),
        ("vfx_lightning_orb",    os.path.join(lightning_base, "Lightning Blue_Free", "lightning_orb_loop_B_sheet.png"), 100, 100, 14),
        ("vfx_lightning_bolt",   os.path.join(lightning_base, "Lightning Blue_Free", "lightning_bolt__B_sheet.png"), 100, 100, 16),
    ]
    for key, sp, fw, fh, fps in vfx_strips:
        if os.path.exists(sp):
            outp = os.path.join(vfx_dir, f"{key}.png")
            frames = process_vfx_strip(sp, fw, fh, outp, 128)
            new_vfx[key] = {"src": f"assets/sprites/vfx/{key}.png", "frameWidth": 128, "frameHeight": 128, "frames": frames, "fps": fps}

    medieval_base = os.path.join(STAGE, "medieval", "vfx")
    vfx_folders = [
        ("vfx_holy_nova",      os.path.join(medieval_base, "healing-magic"), 10),
        ("vfx_medieval_fire",  os.path.join(medieval_base, "impact-spark"), 12),
        ("vfx_medieval_slash", os.path.join(medieval_base, "sword-slash"), 14),
    ]
    for key, folder, fps in vfx_folders:
        fps_list = sorted(glob.glob(os.path.join(folder, "frame_*.png")))
        if fps_list:
            outp = os.path.join(vfx_dir, f"{key}.png")
            frames = process_vfx_frames(fps_list, outp, 128)
            new_vfx[key] = {"src": f"assets/sprites/vfx/{key}.png", "frameWidth": 128, "frameHeight": 128, "frames": frames, "fps": fps}

    # 4. Generate walk sprite sheets for all 5 Heroes
    hero_walk_count = 0
    for cls in ["tank", "swordsman", "mage", "support", "assassin"]:
        idle_p = os.path.join(heroes_dir, f"hero_{cls}_idle.png")
        walk_p = os.path.join(heroes_dir, f"hero_{cls}_walk.png")
        if os.path.exists(idle_p):
            make_pixel_walk_from_idle(idle_p, walk_p, 96, 96)
            hero_walk_count += 1

    # 5. Generate 4x4 Animated Sprite Sheets (idle/walk/attack/hurt) for all 61 Skins
    skin_files = sorted(glob.glob(os.path.join(skins_dir, "skin_[0-9][0-9].png")))
    skin_sheet_count = 0
    for sf in skin_files:
        stem = os.path.splitext(os.path.basename(sf))[0]
        sheet_p = os.path.join(skins_dir, f"{stem}_sheet.png")
        make_skin_4x4_sheet(sf, sheet_p, 96, 96)
        skin_sheet_count += 1

    # 6. Generate 4-frame 64x64 idle sprite sheets for all existing Pets
    pet_files = sorted(glob.glob(os.path.join(pets_sprite_dir, "pet_*.png")))
    pet_sheet_count = 0
    pet_manifest = {}
    for pf in pet_files:
        bn = os.path.basename(pf)
        if bn.endswith("_idle.png"):
            continue
        stem = os.path.splitext(bn)[0]
        sheet_p = os.path.join(pets_sprite_dir, f"{stem}_idle.png")
        make_pet_idle_sheet(pf, sheet_p, 64, 64)
        pet_manifest[stem] = {
            "frameWidth": 64,
            "frameHeight": 64,
            "frames": 4,
            "fps": 6,
            "src": f"assets/sprites/pets/{stem}_idle.png",
            "portrait": f"assets/sprites/pets/{bn}",
        }
        pet_sheet_count += 1
    for name in myth_names:
        pet_manifest[f"mythical_{name}"] = {
            "frameWidth": 64,
            "frameHeight": 64,
            "frames": 4,
            "fps": 6,
            "src": f"assets/sprites/pets/mythical_{name}_idle.png",
            "portrait": f"assets/ui/pets/mythical_{name}.png",
        }

    # 7. Update js/assetManifest.js cleanly
    manifest_path = os.path.join(ROOT, "js", "assetManifest.js")
    with open(manifest_path, "r", encoding="utf-8") as f:
        raw = f.read()
    m = re.search(r"global\.ASSET_MANIFEST\s*=\s*(\{.*\});", raw, re.S)
    if not m:
        raise RuntimeError("Could not parse js/assetManifest.js")
    manifest = json.loads(m.group(1))
    manifest["version"] = "assets4_spritesheet_v1"

    # Add walk animation to all 5 heroes
    for hkey, hdata in manifest.get("heroes", {}).items():
        hdata.setdefault("animations", {})["walk"] = {
            "src": f"assets/sprites/heroes/{hkey}_walk.png",
            "frames": 4,
            "fps": 9,
        }

    # Add 4x4 sheet info to all skins
    for skey, sdata in manifest.get("skins", {}).items():
        sdata["sheet"] = f"assets/sprites/skins/{skey}_sheet.png"
        sdata["frameWidth"] = 96
        sdata["frameHeight"] = 96
        sdata["rows"] = {"idle": 0, "walk": 1, "attack": 2, "hurt": 3}
        sdata["framesPerRow"] = 4

    # Merge new VFX
    manifest.setdefault("vfx", {}).update(new_vfx)

    # Register pets & mythical icons
    manifest["pets"] = pet_manifest
    manifest["mythicalIcons"] = {n: f"assets/ui/pets/mythical_{n}.png" for n in myth_names}

    new_js = (
        "/**\n"
        " * Pixel Legends Online - Curated Isekai Pixel Art Manifest (Assets 4 + Full Animated Sprite Sheets)\n"
        " */\n"
        "(function (global) {\n"
        "  'use strict';\n"
        "  global.ASSET_MANIFEST = "
        + json.dumps(manifest, indent=2, ensure_ascii=False)
        + ";\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    with open(manifest_path, "w", encoding="utf-8") as f:
        f.write(new_js)

    # 8. Permanently purge Assets 4.zip & /tmp/assets4_stage
    z4 = os.path.join(ROOT, "Assets 4.zip")
    if os.path.exists(z4):
        os.remove(z4)
    if os.path.exists(STAGE):
        shutil.rmtree(STAGE, ignore_errors=True)

    print(
        f"ASSETS4_DONE: ui_icons={ui_count}, mythical={myth_count}, new_vfx={len(new_vfx)}, "
        f"hero_walks={hero_walk_count}, skin_sheets={skin_sheet_count}, pet_sheets={pet_sheet_count}"
    )

if __name__ == "__main__":
    main()
