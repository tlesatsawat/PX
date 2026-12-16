#!/usr/bin/env python3
"""
Slice tinyRPG_manaSoulGUI_v_1_0.zip into individual crisp Pixel-Art GUI assets
using Image.NEAREST only (zero blur), then permanently purge the archive & temp files.
"""
import os
import shutil
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
STAGE = "/tmp/manasoul_stage"

OUT_9SLICE = os.path.join(ROOT, "assets", "ui", "9slice")
OUT_BARS   = os.path.join(ROOT, "assets", "ui", "bars")
OUT_SLOTS  = os.path.join(ROOT, "assets", "ui", "slots")
OUT_ICONS  = os.path.join(ROOT, "assets", "ui", "icons")

for d in (OUT_9SLICE, OUT_BARS, OUT_SLOTS, OUT_ICONS):
    os.makedirs(d, exist_ok=True)

def open_src(name):
    return Image.open(os.path.join(STAGE, name)).convert("RGBA")

def slice_frame(name, n_cols, idx, scale=1):
    im = open_src(name)
    cw = im.width // n_cols
    fr = im.crop((idx * cw, 0, (idx + 1) * cw, im.height))
    if scale > 1:
        fr = fr.resize((fr.width * scale, fr.height * scale), Image.NEAREST)
    return fr

def fit_nearest_square(im, size=64):
    im = im.convert("RGBA")
    bb = im.getbbox()
    if not bb:
        return Image.new("RGBA", (size, size), (0, 0, 0, 0))
    crop = im.crop(bb)
    cw, ch = crop.size
    sc = min((size - 4) / cw, (size - 4) / ch)
    if sc >= 1:
        isc = max(1, int(sc))
        nw, nh = cw * isc, ch * isc
    else:
        nw, nh = max(1, int(round(cw * sc))), max(1, int(round(ch * sc)))
    res = crop.resize((nw, nh), Image.NEAREST)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(res, ((size - nw) // 2, (size - nh) // 2), res)
    return out

def main():
    saved = 0

    # 1. 9-Slice Panels (96x96 each -> crisp PNG)
    for src, dst in [
        ("20250420manaSoul9SlicesA-Sheet.png", "panel_primary.png"),
        ("20250420manaSoul9SlicesB-Sheet.png", "panel_dark.png"),
        ("20250420manaSoul9SlicesC-Sheet.png", "panel_gold.png"),
        ("20250420manaSoul9SlicesD-Sheet.png", "panel_card.png"),
    ]:
        open_src(src).save(os.path.join(OUT_9SLICE, dst), "PNG")
        saved += 1

    # 2. Header Banner & Tabs
    open_src("20250420manaSoulHeaderA-Sheet.png").save(os.path.join(OUT_9SLICE, "header_banner.png"), "PNG")
    slice_frame("20250420manaTabC-Sheet.png", 4, 0).save(os.path.join(OUT_9SLICE, "tab_normal.png"), "PNG")
    slice_frame("20250420manaTabC-Sheet.png", 4, 1).save(os.path.join(OUT_9SLICE, "tab_active.png"), "PNG")
    saved += 3

    # 3. 3-State Buttons (normal + pressed)
    for src, prefix in [
        ("20250421manaSoulButtonA-Sheet.png", "btn_gold"),
        ("20250421manaSoulButtonB-Sheet.png", "btn_blue"),
        ("20250421manaSoulButtonC-Sheet.png", "btn_dark"),
    ]:
        slice_frame(src, 4, 0, scale=2).save(os.path.join(OUT_9SLICE, f"{prefix}_normal.png"), "PNG")
        slice_frame(src, 4, 2, scale=2).save(os.path.join(OUT_9SLICE, f"{prefix}_pressed.png"), "PNG")
        saved += 2

    # 4. Power Bars (HP, MP, Energy, Rage)
    for src, dst in [
        ("20250421barA-Sheet.png", "bar_hp.png"),
        ("20250421barB-Sheet.png", "bar_mp.png"),
        ("20250421barC-Sheet.png", "bar_energy.png"),
        ("20250421barA-Sheet.png", "bar_rage.png"),
    ]:
        im = open_src(src)
        im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
        im.save(os.path.join(OUT_BARS, dst), "PNG")
        saved += 1

    # 5. 9 Equipment Slot Frames (32x32 -> 2x NEAREST = 64x64)
    for src, dst in [
        ("20250423emptyFrame-Sheet.png",  "slot_empty.png"),
        ("20250423weaponFrame-Sheet.png", "slot_weapon.png"),
        ("20250423shieldFrame-Sheet.png", "slot_shield.png"),
        ("20250423chestFrame-Sheet.png",  "slot_chest.png"),
        ("20250423helmetFrame-Sheet.png", "slot_helmet.png"),
        ("20250423bootsFrame-Sheet.png",  "slot_boots.png"),
        ("20250423neckFrame-Sheet.png",   "slot_neck.png"),
        ("20250423ringFrame-Sheet.png",   "slot_ring.png"),
        ("20250423ringPants-Sheet.png",   "slot_pants.png"),
    ]:
        slice_frame(src, 5, 0, scale=2).save(os.path.join(OUT_SLOTS, dst), "PNG")
        saved += 1

    # 6. Control Buttons, Arrows, Portrait Frame, Compass & Target Cursor
    for src, cols, dst, sz in [
        ("20250425closeButton-Sheet.png",   4, "ui_close.png",          64),
        ("20250425exitButton-Sheet.png",    4, "ui_exit.png",           64),
        ("20250425optionsButton-Sheet.png", 4, "ui_options.png",        64),
        ("20250425helpButton-Sheet.png",    4, "ui_help.png",           64),
        ("20250425leftArrow-Sheet.png",     4, "ui_arrow_left.png",     48),
        ("20250425rightArrow-Sheet.png",    4, "ui_arrow_right.png",    48),
        ("20250425upArrow-Sheet.png",       4, "ui_arrow_up.png",       48),
        ("20250425downArrow-Sheet.png",     4, "ui_arrow_down.png",     48),
        ("20250425moreButton-Sheet.png",    4, "ui_more.png",           48),
        ("20250425lessButton-Sheet.png",    4, "ui_less.png",           48),
        ("20250421cursorTarget-Sheet.png",  5, "ui_target_cursor.png",  64),
    ]:
        fr = slice_frame(src, cols, 0, scale=1)
        fit_nearest_square(fr, sz).save(os.path.join(OUT_ICONS, dst), "PNG")
        saved += 1

    # Portrait Frame & Compass (single sheets)
    pf = open_src("20250425portraitFrame-Sheet.png")
    pf.resize((pf.width * 2, pf.height * 2), Image.NEAREST).save(os.path.join(OUT_ICONS, "ui_portrait_frame.png"), "PNG")
    cp = open_src("20250425compass-Sheet.png")
    fit_nearest_square(cp, 64).save(os.path.join(OUT_ICONS, "ui_compass.png"), "PNG")
    saved += 2

    # 7. Permanently purge archive & temp stage
    zpath = os.path.join(ROOT, "tinyRPG_manaSoulGUI_v_1_0.zip")
    if os.path.exists(zpath):
        os.remove(zpath)
    if os.path.exists(STAGE):
        shutil.rmtree(STAGE, ignore_errors=True)

    print(f"MANASOUL_GUI_OK: saved={saved} crisp NEAREST PNG assets! Archive PURGED.")

if __name__ == "__main__":
    main()
