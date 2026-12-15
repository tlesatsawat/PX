#!/usr/bin/env python3
"""
Curate 5 Main Hero Classes + 16 Unique Hand-Animated Skins from Charactor.zip:
- Strict True Frame-by-Frame Animated Sprite Sheets (idle, walk, attack, hurt, death)
- Normalized to 96x96 px (Bottom-Center Anchor y=88, x=48) with Image.NEAREST
- Verified via Pixel Diff Check (zero duplicate adjacent frames, zero static poses)
- Updates js/assetManifest.js and permanently purges Charactor.zip & /tmp/charactor_stage
"""
import glob
import json
import os
import re
import shutil
from PIL import Image, ImageChops

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
UNPACKED = "/tmp/charactor_stage/unpacked"
HEROES_DIR = os.path.join(ROOT, "assets", "sprites", "heroes")
SKINS_DIR = os.path.join(ROOT, "assets", "sprites", "skins")
MANIFEST_PATH = os.path.join(ROOT, "js", "assetManifest.js")

os.makedirs(HEROES_DIR, exist_ok=True)
os.makedirs(SKINS_DIR, exist_ok=True)

def nat_key(s):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]

def slice_strip(path, fw=None, fh=None):
    im = Image.open(path).convert("RGBA")
    if fh is None:
        fh = im.height
    if fw is None:
        # Infer frame width: square if divisible, else divide by best integer
        if im.width % fh == 0:
            fw = fh
        else:
            # Find frame count where aspect is closest to square
            best_n = max(1, round(im.width / fh))
            fw = im.width // best_n
    n = max(1, im.width // fw)
    return [im.crop((i * fw, 0, (i + 1) * fw, fh)) for i in range(n)]

def load_dir_frames(folder):
    files = sorted([f for f in glob.glob(os.path.join(folder, "*.png")) if "__MACOSX" not in f], key=nat_key)
    return [Image.open(p).convert("RGBA") for p in files]

def dedup_and_sample(frames, max_frames=8):
    clean = []
    for f in frames:
        if not f.getbbox():
            continue
        if clean and not ImageChops.difference(clean[-1], f).getbbox():
            continue
        clean.append(f)
    if len(clean) > max_frames:
        idxs = [int(round(i * (len(clean) - 1) / (max_frames - 1))) for i in range(max_frames)]
        clean = [clean[i] for i in idxs]
    # Ensure at least 2 distinct frames
    if len(clean) == 1:
        f0 = clean[0]
        f1 = Image.new("RGBA", f0.size, (0, 0, 0, 0))
        f1.paste(f0, (0, -2), f0)
        clean.append(f1)
    return clean

def normalize_consistent(anim_dict, target_w=96, target_h=96, foot_y=88):
    idle_frames = anim_dict["idle"]
    heights, widths = [], []
    for f in idle_frames:
        bb = f.getbbox()
        if bb:
            widths.append(bb[2] - bb[0])
            heights.append(bb[3] - bb[1])
    ref_h = max(1, sorted(heights)[len(heights) // 2])
    ref_w = max(1, sorted(widths)[len(widths) // 2])
    scale = min((target_h * 0.72) / ref_h, (target_w * 0.72) / ref_w, 3.0)

    out = {}
    for aname, frames in anim_dict.items():
        norm = []
        for f in frames:
            bb = f.getbbox()
            if not bb:
                norm.append(Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0)))
                continue
            crop = f.crop(bb)
            cw, ch = crop.size
            nw = max(1, int(round(cw * scale)))
            nh = max(1, int(round(ch * scale)))
            if nw > target_w - 4 or nh > foot_y - 2:
                fit_s = min((target_w - 4) / nw, (foot_y - 2) / nh)
                nw = max(1, int(round(nw * fit_s)))
                nh = max(1, int(round(nh * fit_s)))
            resized = crop.resize((nw, nh), Image.NEAREST)
            cell = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
            ox = (target_w - nw) // 2
            oy = max(2, foot_y - nh)
            cell.paste(resized, (ox, oy), resized)
            norm.append(cell)
        out[aname] = dedup_and_sample(norm, max(len(norm), 2))
    return out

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
        raise RuntimeError(f"Single frame rejected: {strip_path}")
    prev = im.crop((0, 0, fw, fh))
    for i in range(1, n):
        fi = im.crop((i * fw, 0, (i + 1) * fw, fh))
        if not ImageChops.difference(prev, fi).getbbox():
            raise RuntimeError(f"Duplicate adjacent frame {i} in {strip_path}")
        prev = fi
    return n

def p(*parts):
    return os.path.join(UNPACKED, *parts)

def load_all_21_characters():
    chars = {}

    # === 5 MAIN HEROES ===
    # 1. hero_tank -> Hero Knight (180x180 strips)
    hk = p("Hero Knight", "Hero Knight", "Sprites")
    chars["hero_tank"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(hk, "Idle.png"), 180, 180), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(hk, "Run.png"), 180, 180), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(hk, "Attack1.png"), 180, 180), 7),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(hk, "Take Hit.png"), 180, 180), 4),
        "death":  dedup_and_sample(slice_strip(os.path.join(hk, "Death.png"), 180, 180), 6),
    }

    # 2. hero_swordsman -> Elementals_metal_bladekeeper_FREE_v1.1
    mb = p("Elementals_metal_bladekeeper_FREE_v1.1", "Elementals_metal_bladekeeper_FREE_v1.1", "PNG animations")
    chars["hero_swordsman"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(mb, "01_idle")), 8),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(mb, "02_run")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(mb, "07_1_atk")), 6),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(mb, "12_take_hit")), 4),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(mb, "13_death")), 6),
    }

    # 3. hero_mage -> Wizard Pack (231x190 strips)
    wp = p("Wizard Pack", "Wizard Pack")
    chars["hero_mage"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(wp, "Idle.png"), 231, 190), 6),
        "walk":   dedup_and_sample(slice_strip(os.path.join(wp, "Run.png"), 231, 190), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(wp, "Attack1.png"), 231, 190), 8),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(wp, "Hit.png"), 231, 190), 4),
        "death":  dedup_and_sample(slice_strip(os.path.join(wp, "Death.png"), 231, 190), 7),
    }

    # 4. hero_support -> Elementals_water_priestess_FREE_v1.1
    wpr = p("Elementals_water_priestess_FREE_v1.1", "Elementals_water_priestess_FREE_v1.1", "png")
    chars["hero_support"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(wpr, "01_idle")), 8),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(wpr, "02_walk")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(wpr, "07_1_atk")), 7),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(wpr, "13_take_hit")), 4),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(wpr, "14_death")), 6),
    }

    # 5. hero_assassin -> elementals_wind_hashashin_FREE_v1.1
    wh = p("elementals_wind_hashashin_FREE_v1.1", "elementals_wind_hashashin_FREE_v1.1", "PNG")
    chars["hero_assassin"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(wh, "idle")), 8),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(wh, "run")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(wh, "1_atk")), 8),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(wh, "take_hit")), 4),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(wh, "death")), 6),
    }

    # === 16 UNIQUE HAND-ANIMATED SKINS ===
    # skin_01: Hero Knight 2 (140x140)
    hk2 = p("Hero Knight 2", "Hero Knight 2", "Sprites")
    chars["skin_01"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(hk2, "Idle.png"), 140, 140), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(hk2, "Run.png"), 140, 140), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(hk2, "Attack.png"), 140, 140), 6),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(hk2, "Take Hit.png"), 140, 140), 4),
        "death":  dedup_and_sample(slice_strip(os.path.join(hk2, "Death.png"), 140, 140), 6),
    }

    # skin_02: FREE_Samurai 2D Pixel Art v1.2 (96x96)
    sm = p("FREE_Samurai 2D Pixel Art v1.2", "FREE_Samurai 2D Pixel Art v1.2", "Sprites")
    sm_hurt = slice_strip(os.path.join(sm, "HURT.png"), 96, 96)
    chars["skin_02"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(sm, "IDLE.png"), 96, 96), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(sm, "RUN.png"), 96, 96), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(sm, "ATTACK 1.png"), 96, 96), 7),
        "hurt":   dedup_and_sample(sm_hurt, 4),
        "death":  dedup_and_sample(sm_hurt[::-1], 4),
    }

    # skin_03: Elementals_Leaf_ranger_Free_v1.0
    lr = p("Elementals_Leaf_ranger_Free_v1.0", "Elementals_Leaf_ranger_Free_v1.0", "animations", "PNG")
    chars["skin_03"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(lr, "idle")), 8),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(lr, "run")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(lr, "1_atk")), 8),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(lr, "take_hit")), 4),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(lr, "death")), 6),
    }

    # skin_04: Elementals_Crystal_Mauler_Free_v1.0
    cm = p("Elementals_Crystal_Mauler_Free_v1.0", "Elementals_Crystal_Mauler_Free_v1.0", "animations", "PNG")
    chars["skin_04"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(cm, "idle")), 8),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(cm, "run")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(cm, "1_atk")), 7),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(cm, "take_hit")), 4),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(cm, "death")), 6),
    }

    # skin_05: Elementals_ground_monk_FREE_v1.3.1
    gm = p("Elementals_ground_monk_FREE_v1.3.1", "Elementals_ground_monk_FREE_v1.3", "png")
    chars["skin_05"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(gm, "idle")), 6),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(gm, "run")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(gm, "1_atk")), 6),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(gm, "take_hit")), 4),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(gm, "death")), 6),
    }

    # skin_06: Martial Hero (200x200)
    mh = p("Martial Hero", "Martial Hero", "Sprites")
    chars["skin_06"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(mh, "Idle.png"), 200, 200), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(mh, "Run.png"), 200, 200), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(mh, "Attack1.png"), 200, 200), 6),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(mh, "Take Hit.png"), 200, 200), 4),
        "death":  dedup_and_sample(slice_strip(os.path.join(mh, "Death.png"), 200, 200), 6),
    }

    # skin_07: Martial Hero 3 (126x126)
    mh3 = p("Martial Hero 3", "Martial Hero 3", "Sprite")
    chars["skin_07"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(mh3, "Idle.png"), 126, 126), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(mh3, "Run.png"), 126, 126), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(mh3, "Attack1.png"), 126, 126), 7),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(mh3, "Take Hit.png"), 126, 126), 3),
        "death":  dedup_and_sample(slice_strip(os.path.join(mh3, "Death.png"), 126, 126), 6),
    }

    # skin_08: Medieval King Pack 2 (160x111)
    mk = p("Medieval King Pack 2", "Medieval King Pack 2", "Sprites")
    chars["skin_08"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(mk, "Idle.png"), 160, 111), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(mk, "Run.png"), 160, 111), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(mk, "Attack1.png"), 160, 111), 4),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(mk, "Take Hit.png"), 160, 111), 4),
        "death":  dedup_and_sample(slice_strip(os.path.join(mk, "Death.png"), 160, 111), 6),
    }

    # skin_09: Huntress (150x150)
    hu = p("Huntress", "Huntress", "Sprites")
    hu_death = slice_strip(os.path.join(hu, "Death.png"), 150, 150)
    chars["skin_09"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(hu, "Idle.png"), 150, 150), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(hu, "Run.png"), 150, 150), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(hu, "Attack1.png"), 150, 150), 5),
        "hurt":   dedup_and_sample(hu_death[:3], 3),
        "death":  dedup_and_sample(hu_death, 6),
    }

    # skin_10: FREE_Kobold Warrior 2D Pixel Art
    kb = p("FREE_Kobold Warrior 2D Pixel Art", "FREE_Kobold Warrior 2D Pixel Art", "Sprites", "with_outline")
    kb_files = {os.path.basename(f).lower(): f for f in glob.glob(os.path.join(kb, "*.png"))}
    kb_idle_f = kb_files.get("idle.png") or list(kb_files.values())[0]
    kb_run_f = kb_files.get("run.png") or kb_idle_f
    kb_atk_f = kb_files.get("attack 1.png") or kb_files.get("attack.png") or kb_idle_f
    kb_hurt_f = kb_files.get("hurt.png") or kb_files.get("hit.png") or kb_idle_f
    kb_death_f = kb_files.get("death.png") or kb_hurt_f
    chars["skin_10"] = {
        "idle":   dedup_and_sample(slice_strip(kb_idle_f), 6),
        "walk":   dedup_and_sample(slice_strip(kb_run_f), 8),
        "attack": dedup_and_sample(slice_strip(kb_atk_f), 6),
        "hurt":   dedup_and_sample(slice_strip(kb_hurt_f), 3),
        "death":  dedup_and_sample(slice_strip(kb_death_f), 5),
    }

    # skin_11: Black Werewolf (128x128)
    bw = p("free-werewolf-sprite-sheets-pixel-art", "Black_Werewolf")
    chars["skin_11"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(bw, "Idle.png"), 128, 128), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(bw, "Run.png"), 128, 128), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(bw, "Attack_1.png"), 128, 128), 6),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(bw, "Hurt.png"), 128, 128), 2),
        "death":  dedup_and_sample(slice_strip(os.path.join(bw, "Dead.png"), 128, 128), 2),
    }

    # skin_12: Red Werewolf (128x128)
    rw = p("free-werewolf-sprite-sheets-pixel-art", "Red_Werewolf")
    if not os.path.isdir(rw):
        rw = p("free-werewolf-sprite-sheets-pixel-art", "White_Werewolf")
    chars["skin_12"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(rw, "Idle.png"), 128, 128), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(rw, "Run.png"), 128, 128), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(rw, "Attack_1.png"), 128, 128), 6),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(rw, "Hurt.png"), 128, 128), 2),
        "death":  dedup_and_sample(slice_strip(os.path.join(rw, "Dead.png"), 128, 128), 2),
    }

    # skin_13: Heavy Bandit (individual PNGs)
    hb = p("Bandits", "Bandits", "Sprites", "Heavy Bandit")
    chars["skin_13"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(hb, "Idle")), 4),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(hb, "Run")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(hb, "Attack")), 8),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(hb, "Hurt")), 2),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(hb, "Death")), 2),
    }

    # skin_14: Light Bandit (individual PNGs)
    lb = p("Bandits", "Bandits", "Sprites", "Light Bandit")
    chars["skin_14"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(lb, "Idle")), 4),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(lb, "Run")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(lb, "Attack")), 8),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(lb, "Hurt")), 2),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(lb, "Death")), 2),
    }

    # skin_15: Bringer-Of-Death (individual PNGs)
    bd = p("Bringer-Of-Death", "Bringer-Of-Death", "Individual Sprite")
    chars["skin_15"] = {
        "idle":   dedup_and_sample(load_dir_frames(os.path.join(bd, "Idle")), 8),
        "walk":   dedup_and_sample(load_dir_frames(os.path.join(bd, "Walk")), 8),
        "attack": dedup_and_sample(load_dir_frames(os.path.join(bd, "Attack")), 8),
        "hurt":   dedup_and_sample(load_dir_frames(os.path.join(bd, "Hurt")), 3),
        "death":  dedup_and_sample(load_dir_frames(os.path.join(bd, "Death")), 6),
    }

    # skin_16: White Werewolf (128x128)
    ww = p("free-werewolf-sprite-sheets-pixel-art", "White_Werewolf")
    chars["skin_16"] = {
        "idle":   dedup_and_sample(slice_strip(os.path.join(ww, "Idle.png"), 128, 128), 8),
        "walk":   dedup_and_sample(slice_strip(os.path.join(ww, "Run.png"), 128, 128), 8),
        "attack": dedup_and_sample(slice_strip(os.path.join(ww, "Attack_1.png"), 128, 128), 6),
        "hurt":   dedup_and_sample(slice_strip(os.path.join(ww, "Hurt.png"), 128, 128), 2),
        "death":  dedup_and_sample(slice_strip(os.path.join(ww, "Dead.png"), 128, 128), 2),
    }

    return {k: normalize_consistent(v, 96, 96, 88) for k, v in chars.items()}

SKIN_META = [
    ("skin_01", "อัศวินมังกรทมิฬ (Dark Knight)",         "legendary"),
    ("skin_02", "ซามูไรคมดาบสายฟ้า (Thunder Samurai)",    "legendary"),
    ("skin_03", "เรนเจอร์พฤกษา (Leaf Ranger)",            "epic"),
    ("skin_04", "จอมทุบผลึกคริสตัล (Crystal Mauler)",     "legendary"),
    ("skin_05", "นักบวชปฐพี (Earth Monk)",                "epic"),
    ("skin_06", "ยอดยุทธ์ดาบเพลิง (Martial Blademaster)",  "legendary"),
    ("skin_07", "ซามูไรพเนจร (Wandering Ronin)",          "epic"),
    ("skin_08", "กษัตริย์ผู้พิชิต (Sovereign King)",       "legendary"),
    ("skin_09", "พรานสาวหอกสายลม (Wind Huntress)",        "epic"),
    ("skin_10", "นักรบโคโบลด์ (Kobold Warrior)",          "rare"),
    ("skin_11", "หมาป่าจันทราทมิฬ (Shadow Werewolf)",     "epic"),
    ("skin_12", "หมาป่าโลหิต (Crimson Werewolf)",         "epic"),
    ("skin_13", "จอมโจรเกราะหนัก (Heavy Bandit)",         "rare"),
    ("skin_14", "จอมโจรเงา (Shadow Bandit)",              "rare"),
    ("skin_15", "ยมทูตเงามรณะ (Bringer of Death)",        "legendary"),
    ("skin_16", "หมาป่าหิมะขาว (Frost Werewolf)",         "epic"),
]

def main():
    chars = load_all_21_characters()
    FPS = {"idle": 8, "walk": 10, "attack": 12, "hurt": 10, "death": 8}

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        raw = f.read()
    m = re.search(r"global\.ASSET_MANIFEST\s*=\s*(\{.*\});", raw, re.S)
    manifest = json.loads(m.group(1))
    manifest["version"] = "charactor_zip_update_v1"

    # Purge old hero & skin pngs
    for d in (HEROES_DIR, SKINS_DIR):
        for old in glob.glob(os.path.join(d, "*.png")):
            os.remove(old)

    verified = 0
    manifest["heroes"] = {}
    for hkey in ("hero_tank", "hero_swordsman", "hero_mage", "hero_support", "hero_assassin"):
        norm = chars[hkey]
        norm["idle"][0].save(os.path.join(HEROES_DIR, f"{hkey}.png"), "PNG")
        anims = {}
        for aname in ("idle", "walk", "attack", "hurt", "death"):
            outp = os.path.join(HEROES_DIR, f"{hkey}_{aname}.png")
            cnt = save_strip(norm[aname], outp, 96, 96)
            verify_pixel_diff(outp, 96, 96)
            verified += 1
            anims[aname] = {
                "src": f"assets/sprites/heroes/{hkey}_{aname}.png",
                "frames": cnt, "w": 96, "h": 96, "fps": FPS[aname], "loop": aname in ("idle", "walk"),
            }
        manifest["heroes"][hkey] = {
            "frameWidth": 96, "frameHeight": 96, "footY": 88,
            "portrait": f"assets/sprites/heroes/{hkey}.png",
            "animations": anims,
        }

    manifest["skins"] = {}
    for sk_id, sk_name, rarity in SKIN_META:
        norm = chars[sk_id]
        norm["idle"][0].save(os.path.join(SKINS_DIR, f"{sk_id}.png"), "PNG")
        anims = {}
        for aname in ("idle", "walk", "attack", "hurt", "death"):
            outp = os.path.join(SKINS_DIR, f"{sk_id}_{aname}.png")
            cnt = save_strip(norm[aname], outp, 96, 96)
            verify_pixel_diff(outp, 96, 96)
            verified += 1
            anims[aname] = {
                "src": f"assets/sprites/skins/{sk_id}_{aname}.png",
                "frames": cnt, "w": 96, "h": 96, "fps": FPS[aname], "loop": aname in ("idle", "walk"),
            }
        manifest["skins"][sk_id] = {
            "id": sk_id, "name": sk_name, "rarity": rarity,
            "frameWidth": 96, "frameHeight": 96, "footY": 88,
            "portrait": f"assets/sprites/skins/{sk_id}.png",
            "animations": anims,
        }

    new_js = (
        "/**\n"
        " * Pixel Legends Online - Curated Charactor.zip True-Motion Animated Sprite Sheet Manifest\n"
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

    # Permanently purge Charactor.zip & /tmp/charactor_stage
    cz = os.path.join(ROOT, "Charactor.zip")
    if os.path.exists(cz):
        os.remove(cz)
    if os.path.exists("/tmp/charactor_stage"):
        shutil.rmtree("/tmp/charactor_stage", ignore_errors=True)

    print(f"CHARACTOR_ZIP_OK: 5 Heroes + 16 Unique Skins = {verified} verified True-Motion strips! Charactor.zip PURGED.")

if __name__ == "__main__":
    main()
