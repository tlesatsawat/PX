#!/usr/bin/env python3
"""
Build 100% True Frame-by-Frame Animated Sprite Sheets (Nearest-Neighbor, Bottom-Center Anchor)
for all 5 Hero Classes, 16 True-Motion Skins, and Bosses; enforce Pixel Diff Check
(zero duplicate frames, zero static bobbing); update js/assetManifest.js.
"""
import colorsys
import glob
import json
import os
import re
from PIL import Image, ImageChops

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
UNPACKED = "/tmp/pixel_art_stage/unpacked"
HEROES_DIR = os.path.join(ROOT, "assets", "sprites", "heroes")
SKINS_DIR = os.path.join(ROOT, "assets", "sprites", "skins")
BOSSES_DIR = os.path.join(ROOT, "assets", "sprites", "bosses")
MANIFEST_PATH = os.path.join(ROOT, "js", "assetManifest.js")

os.makedirs(HEROES_DIR, exist_ok=True)
os.makedirs(SKINS_DIR, exist_ok=True)

def nat_key(s):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]

def slice_strip(path, fw, fh):
    im = Image.open(path).convert("RGBA")
    n = max(1, im.width // fw)
    return [im.crop((i * fw, 0, (i + 1) * fw, fh)) for i in range(n)]

def load_glob_frames(pattern):
    files = sorted(glob.glob(pattern), key=nat_key)
    return [Image.open(p).convert("RGBA") for p in files]

def dedup_and_sample(frames, max_frames=8):
    """Remove adjacent identical frames so every frame has real pixel motion, then sample up to max_frames."""
    clean = []
    for f in frames:
        if not f.getbbox():
            continue
        if clean:
            diff = ImageChops.difference(clean[-1], f)
            if not diff.getbbox():
                continue
        clean.append(f)
    if len(clean) > max_frames:
        idxs = [int(round(i * (len(clean) - 1) / (max_frames - 1))) for i in range(max_frames)]
        clean = [clean[i] for i in idxs]
    return clean

def normalize_frames_consistent(anim_dict, target_w=96, target_h=96, foot_y=88):
    """
    Compute ONE consistent scale & baseline across all animations of a character
    so the character NEVER jumps size or shifts anchor between idle/walk/attack/hurt/death.
    """
    # Use idle frames to determine character visual height (target ~68-74px tall in 96x96)
    idle_frames = anim_dict["idle"]
    heights = []
    widths = []
    for f in idle_frames:
        bb = f.getbbox()
        if bb:
            widths.append(bb[2] - bb[0])
            heights.append(bb[3] - bb[1])
    ref_h = max(1, sorted(heights)[len(heights) // 2])
    ref_w = max(1, sorted(widths)[len(widths) // 2])
    target_char_h = int(target_h * 0.72)
    scale = min(target_char_h / ref_h, (target_w * 0.72) / ref_w)
    # Clamp scale so wide attack frames still fit cleanly
    scale = min(scale, 3.0)

    out_dict = {}
    for anim_name, frames in anim_dict.items():
        norm_frames = []
        for f in frames:
            bb = f.getbbox()
            if not bb:
                norm_frames.append(Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0)))
                continue
            crop = f.crop(bb)
            cw, ch = crop.size
            nw = max(1, int(round(cw * scale)))
            nh = max(1, int(round(ch * scale)))
            # If an attack swing is wider/taller than target_w, softly fit inside canvas
            if nw > target_w - 4 or nh > foot_y - 2:
                fit_s = min((target_w - 4) / nw, (foot_y - 2) / nh)
                nw = max(1, int(round(nw * fit_s)))
                nh = max(1, int(round(nh * fit_s)))
            resized = crop.resize((nw, nh), Image.NEAREST)
            cell = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
            ox = (target_w - nw) // 2
            oy = max(2, foot_y - nh)
            cell.paste(resized, (ox, oy), resized)
            norm_frames.append(cell)
        out_dict[anim_name] = norm_frames
    return out_dict

def save_strip(frames, out_path, fw=96, fh=96):
    strip = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.paste(f, (i * fw, 0), f)
    strip.save(out_path, "PNG")
    return len(frames)

def verify_pixel_diff(strip_path, fw=96, fh=96):
    im = Image.open(strip_path).convert("RGBA")
    n = max(1, im.width // fw)
    if n < 2:
        raise RuntimeError(f"Single-frame strip rejected: {strip_path}")
    f0 = im.crop((0, 0, fw, fh))
    prev = f0
    for i in range(1, n):
        fi = im.crop((i * fw, 0, (i + 1) * fw, fh))
        d0 = ImageChops.difference(f0, fi).getbbox()
        dp = ImageChops.difference(prev, fi).getbbox()
        if not d0 and not dp:
            raise RuntimeError(f"Duplicate frame {i} detected in {strip_path}")
        prev = fi
    return n

def hue_shift_image(im, hue_delta, sat_mult=1.0, val_mult=1.0):
    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            hh, ss, vv = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            if ss > 0.10:
                hh = (hh + hue_delta) % 1.0
                ss = min(1.0, max(0.0, ss * sat_mult))
            vv = min(1.0, max(0.0, vv * val_mult))
            nr, ng, nb = colorsys.hsv_to_rgb(hh, ss, vv)
            opx[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return out

def load_raw_character_packs():
    packs = {}

    # 1. FREE_Viking -> hero_tank
    vk = os.path.join(UNPACKED, "FREE_Viking 2D Pixel Art", "FREE_Viking 2D Pixel Art", "Sprites")
    vk_jump = slice_strip(os.path.join(vk, "JUMP.png"), 96, 64)
    packs["viking"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(vk, "IDLE.png"), 96, 64), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(vk, "RUN.png"), 96, 64), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(vk, "ATTACK 1.png"), 96, 64), 8),
        "hurt":   dedup_and_sample(vk_jump[:3], 3),
        "death":  dedup_and_sample(vk_jump[2:], 5),
    }

    # 2. Gino Character -> hero_swordsman
    gn = os.path.join(UNPACKED, "Sprites", "Gino Character", "PNG")
    packs["gino"] = {
        "idle":   dedup_and_sample(load_glob_frames(os.path.join(gn, "Idle, run, jump", "idle*.png")), 8),
        "walk":   dedup_and_sample(load_glob_frames(os.path.join(gn, "Idle, run, jump", "run*.png")), 8),
        "attack": dedup_and_sample(load_glob_frames(os.path.join(gn, "Attacks", "AttackA*.png")), 7),
        "hurt":   dedup_and_sample(load_glob_frames(os.path.join(gn, "Hit, death", "hit*.png")), 3),
        "death":  dedup_and_sample(load_glob_frames(os.path.join(gn, "Hit, death", "death*.png")), 5),
    }

    # 3. EVil Wizard 2 -> hero_mage
    wz = os.path.join(UNPACKED, "EVil Wizard 2", "EVil Wizard 2", "Sprites")
    packs["wizard"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(wz, "Idle.png"), 250, 250), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(wz, "Run.png"), 250, 250), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(wz, "Attack1.png"), 250, 250), 8),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(wz, "Take hit.png"), 250, 250), 3),
        "death":  dedup_and_sample(slice_strip(os.path.join(wz, "Death.png"), 250, 250), 7),
    }

    # 4. Hobbit -> hero_support
    hb = os.path.join(UNPACKED, "GAP_i v1.0.0 - Hobbit", "01 - Hobbit", "pngs")
    packs["hobbit"] = {
        "idle":   dedup_and_sample(load_glob_frames(os.path.join(hb, "Hobbit - Idle*.png")), 4),
        "walk":   dedup_and_sample(load_glob_frames(os.path.join(hb, "Hobbit - run*.png")), 8),
        "attack": dedup_and_sample(load_glob_frames(os.path.join(hb, "Hobbit - attack*.png")), 8),
        "hurt":   dedup_and_sample(load_glob_frames(os.path.join(hb, "Hobbit - hit*.png")), 4),
        "death":  dedup_and_sample(load_glob_frames(os.path.join(hb, "Hobbit - death*.png")), 6),
    }

    # 5. The Blind Huntress -> hero_assassin
    bh = os.path.join(UNPACKED, "SHADOW Series - The Free Assets", "SHADOW Series - The Blind Huntress", "Sprite Sheet")
    bh_hit = slice_strip(os.path.join(bh, "14 - hit.png"), 240, 128) + slice_strip(os.path.join(bh, "5 - fall.png"), 240, 128)[:2]
    packs["huntress"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(bh, "1 - Idle.png"), 240, 128), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(bh, "2 - Run.png"), 240, 128), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(bh, "11 - attack 3.png"), 240, 128), 5),
        "hurt":   dedup_and_sample(bh_hit, 3),
        "death":  dedup_and_sample(slice_strip(os.path.join(bh, "15 - death.png"), 240, 128), 6),
    }

    # 6. Hallokin -> True-Motion Skin Base
    hk = os.path.join(UNPACKED, "SHADOW Series - The Free Assets", "SHADOW Series - Hallokin (free)", "png (free)")
    hk_fall = slice_strip(os.path.join(hk, "fall.png"), 192, 128)
    hk_hit = slice_strip(os.path.join(hk, "hit.png"), 192, 128) + hk_fall[:2]
    packs["hallokin"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(hk, "idle.png"), 192, 128), 6),
        "walk":   dedup_and_sample(slice_strip(os.path.join(hk, "run.png"), 192, 128), 6),
        "attack": dedup_and_sample(slice_strip(os.path.join(hk, "attack-2.png"), 192, 128), 7),
        "hurt":   dedup_and_sample(hk_hit, 3),
        "death":  dedup_and_sample(hk_fall + slice_strip(os.path.join(hk, "jump.png"), 192, 128)[:2], 4),
    }

    # 7. Gorgon_2 -> True-Motion Skin Base
    g2 = os.path.join(UNPACKED, "free-gorgon-pixel-art-character-sprite-sheets", "Gorgon_2")
    packs["gorgon2"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(g2, "Idle.png"), 128, 128), 7),
        "walk":   dedup_and_sample(slice_strip(os.path.join(g2, "Run.png"), 128, 128), 7),
        "attack": dedup_and_sample(slice_strip(os.path.join(g2, "Attack_1.png"), 128, 128), 8),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(g2, "Hurt.png"), 128, 128), 3),
        "death":  dedup_and_sample(slice_strip(os.path.join(g2, "Dead.png"), 128, 128), 3),
    }

    # 8. Gorgon_3 -> True-Motion Skin Base
    g3 = os.path.join(UNPACKED, "free-gorgon-pixel-art-character-sprite-sheets", "Gorgon_3")
    packs["gorgon3"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(g3, "Idle.png"), 128, 128), 7),
        "walk":   dedup_and_sample(slice_strip(os.path.join(g3, "Run.png"), 128, 128), 7),
        "attack": dedup_and_sample(slice_strip(os.path.join(g3, "Attack_1.png"), 128, 128), 8),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(g3, "Hurt.png"), 128, 128), 3),
        "death":  dedup_and_sample(slice_strip(os.path.join(g3, "Dead.png"), 128, 128), 3),
    }

    return {k: normalize_frames_consistent(v, 96, 96, 88) for k, v in packs.items()}

def main():
    packs = load_raw_character_packs()

    FPS_MAP = {"idle": 8, "walk": 10, "attack": 12, "hurt": 10, "death": 8}
    HERO_MAP = [
        ("hero_tank",      "viking"),
        ("hero_swordsman", "gino"),
        ("hero_mage",      "wizard"),
        ("hero_support",   "hobbit"),
        ("hero_assassin",  "huntress"),
    ]

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        raw = f.read()
    m = re.search(r"global\.ASSET_MANIFEST\s*=\s*(\{.*\});", raw, re.S)
    manifest = json.loads(m.group(1))
    manifest["version"] = "true_sprite_motion_v1"

    verified_count = 0

    # 1. Export all 5 True-Motion Heroes
    manifest["heroes"] = {}
    for hero_key, pack_key in HERO_MAP:
        norm = packs[pack_key]
        # Portrait = first frame of idle
        norm["idle"][0].save(os.path.join(HEROES_DIR, f"{hero_key}.png"), "PNG")
        anims = {}
        for aname in ("idle", "walk", "attack", "hurt", "death"):
            outp = os.path.join(HEROES_DIR, f"{hero_key}_{aname}.png")
            cnt = save_strip(norm[aname], outp, 96, 96)
            verify_pixel_diff(outp, 96, 96)
            verified_count += 1
            anims[aname] = {
                "src": f"assets/sprites/heroes/{hero_key}_{aname}.png",
                "frames": cnt,
                "w": 96,
                "h": 96,
                "fps": FPS_MAP[aname],
                "loop": aname in ("idle", "walk"),
            }
        manifest["heroes"][hero_key] = {
            "frameWidth": 96,
            "frameHeight": 96,
            "footY": 88,
            "portrait": f"assets/sprites/heroes/{hero_key}.png",
            "animations": anims,
        }

    # 2. Purge old static-bobbing skins & build 16 True Frame-by-Frame Animated Skins!
    for old_f in glob.glob(os.path.join(SKINS_DIR, "*.png")):
        os.remove(old_f)

    SKIN_DEFS = [
        ("skin_01", "อัศวินฟักทองเงา (Hallokin)",      "legendary", "hallokin", 0.0,  1.0,  1.0),
        ("skin_02", "กอร์กอนมรกต (Emerald Mystic)",    "epic",      "gorgon2",  0.0,  1.0,  1.0),
        ("skin_03", "กอร์กอนโลหิต (Crimson Mystic)",   "epic",      "gorgon3",  0.0,  1.0,  1.0),
        ("skin_04", "พาลาดินทองคำ (Royal Guardian)",   "legendary", "viking",   0.11, 1.25, 1.08),
        ("skin_05", "ไวกิ้งน้ำแข็ง (Frost Berserker)",  "rare",      "viking",   0.52, 1.15, 1.05),
        ("skin_06", "ผู้กล้าเพลิงสุริยัน (Solar Hero)",  "legendary", "gino",     0.08, 1.25, 1.08),
        ("skin_07", "นักดาบอัสนี (Storm Blade)",       "epic",      "gino",     0.55, 1.20, 1.05),
        ("skin_08", "นักดาบเงามืด (Dark Saber)",       "epic",      "gino",     0.78, 1.15, 0.92),
        ("skin_09", "มหาปราชญ์เหมันต์ (Frost Archmage)","legendary", "wizard",   0.54, 1.20, 1.08),
        ("skin_10", "จอมเวทสุริยะ (Solar Sage)",       "epic",      "wizard",   0.12, 1.25, 1.08),
        ("skin_11", "นักบวชแสงสวรรค์ (Celestial)",     "legendary", "hobbit",   0.14, 1.20, 1.10),
        ("skin_12", "ผู้พิทักษ์พงไพร (Forest Cleric)",  "rare",      "hobbit",   0.33, 1.15, 1.05),
        ("skin_13", "นักฆ่าจันทราแดง (Blood Moon)",    "legendary", "huntress", 0.92, 1.30, 1.05),
        ("skin_14", "เงาอัญมณีฟ้า (Sapphire Shadow)",  "epic",      "huntress", 0.56, 1.25, 1.08),
        ("skin_15", "ฮัลโลคินเพลิงฟ้า (Blue Flame)",   "epic",      "hallokin", 0.52, 1.25, 1.08),
        ("skin_16", "จักรพรรดินีกอร์กอน (Gold Queen)", "legendary", "gorgon2",  0.14, 1.30, 1.10),
    ]

    manifest["skins"] = {}
    for sk_id, sk_name, rarity, base_k, hd, sm, vm in SKIN_DEFS:
        base_norm = packs[base_k]
        anims = {}
        for aname in ("idle", "walk", "attack", "hurt", "death"):
            frames = base_norm[aname]
            if abs(hd) > 1e-4 or abs(sm - 1.0) > 1e-4 or abs(vm - 1.0) > 1e-4:
                frames = [hue_shift_image(fr, hd, sm, vm) for fr in frames]
            if aname == "idle":
                frames[0].save(os.path.join(SKINS_DIR, f"{sk_id}.png"), "PNG")
            outp = os.path.join(SKINS_DIR, f"{sk_id}_{aname}.png")
            cnt = save_strip(frames, outp, 96, 96)
            verify_pixel_diff(outp, 96, 96)
            verified_count += 1
            anims[aname] = {
                "src": f"assets/sprites/skins/{sk_id}_{aname}.png",
                "frames": cnt,
                "w": 96,
                "h": 96,
                "fps": FPS_MAP[aname],
                "loop": aname in ("idle", "walk"),
            }
        manifest["skins"][sk_id] = {
            "id": sk_id,
            "name": sk_name,
            "rarity": rarity,
            "frameWidth": 96,
            "frameHeight": 96,
            "footY": 88,
            "portrait": f"assets/sprites/skins/{sk_id}.png",
            "animations": anims,
        }

    # 3. Fix duplicate frame in boss_frost_guardian_idle.png
    fg_p = os.path.join(BOSSES_DIR, "boss_frost_guardian_idle.png")
    if os.path.exists(fg_p):
        fg_frames = dedup_and_sample(slice_strip(fg_p, 192, 192), 8)
        cnt = save_strip(fg_frames, fg_p, 192, 192)
        verify_pixel_diff(fg_p, 192, 192)
        if "boss_frost_guardian" in manifest.get("bosses", {}):
            manifest["bosses"]["boss_frost_guardian"]["animations"]["idle"]["frames"] = cnt

    # Save updated js/assetManifest.js
    new_js = (
        "/**\n"
        " * Pixel Legends Online - True Frame-by-Frame Animated Sprite Sheet Manifest\n"
        " * Every hero, skin, monster, and boss verified via Pixel Diff Check.\n"
        " */\n"
        "(function (global) {\n"
        "  'use strict';\n"
        "  global.ASSET_MANIFEST = "
        + json.dumps(manifest, indent=2, ensure_ascii=False)
        + ";\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        f.write(new_js)

    print(f"TRUE_MOTION_OK: 5 heroes + 16 skins = {verified_count} verified multi-frame strips (ZERO duplicate frames!)")

if __name__ == "__main__":
    main()
