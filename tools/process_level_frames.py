#!/usr/bin/env python3
"""
Process Nano Banana high-res 128-bit level frame artworks into razor-sharp,
halo-free, 100% transparent-background 128x128 (and 96x96) PNGs with
mathematically aligned inner circles and crisp pixel-art 'LV' labels.
"""
import os
import collections
from pathlib import Path
from PIL import Image, ImageDraw

ARTIFACT_DIR = Path('/Users/chind/.gemini/antigravity/brain/1a5befb9-6918-4d70-92dc-ff0a421e9563')
OUT_DIR = Path('/Users/chind/Desktop/pixel-legends-online/assets/ui/level_frames')
OUT_96_DIR = OUT_DIR / '96'
PREVIEW_PATH = ARTIFACT_DIR / 'scratch' / 'level_frames_preview.png'

SOURCES = [
    (1, 'raw_tier_1_1797136191616.jpg', 'green'),
    (2, 'raw_tier_2_1797136183289.jpg', 'green'),
    (3, 'raw_tier_3_v2_1797136204151.jpg', 'green'),
    (4, 'raw_tier_4_v2_1797136210646.jpg', 'green'),
    (5, 'raw_tier_5_v2_1797136220848.jpg', 'magenta'),
    (6, 'raw_tier_6_v2_1797136207939.jpg', 'green'),
    (7, 'raw_tier_7_v2_1797136215975.jpg', 'green'),
]

# Crisp pixel-art 'LV' with unmistakable pointed V apex (13x8 px)
LV_BITMAP = [
    "1100000110011",
    "1100000110011",
    "1100000110011",
    "1100000110011",
    "1100000011110",
    "1100000011110",
    "1111110001100",
    "1111110001100",
]

TIER_LV_PALETTE = {
    1: ((248, 212, 168), (218, 162, 108), (44, 24, 14)),   # Bronze-gold
    2: ((244, 248, 255), (186, 204, 224), (24, 30, 44)),   # Knight silver
    3: ((255, 240, 162), (236, 184, 62),  (48, 24, 8)),    # Royal gold
    4: ((255, 244, 184), (242, 192, 76),  (48, 20, 12)),   # Platinum-gold
    5: ((255, 244, 174), (235, 190, 68),  (32, 22, 10)),   # Imperial gold
    6: ((255, 240, 188), (232, 182, 92),  (42, 16, 56)),   # Mythic gold
    7: ((255, 248, 196), (250, 202, 72),  (54, 22, 6)),    # Eternal gold
}


def is_bg_pixel(r: int, g: int, b: int, key: str, strict: bool = False) -> bool:
    if key == 'green':
        # Pure chroma green (#00FF00) + JPEG compression variants near green
        if strict:
            return g > 175 and (g - max(r, b)) > 70
        return g > 120 and (g - max(r, b)) > 42
    else:
        # Pure chroma magenta (#FF00FF) + JPEG compression variants near magenta
        if strict:
            return r > 175 and b > 175 and (min(r, b) - g) > 70
        return r > 120 and b > 120 and (min(r, b) - g) > 42


def remove_chroma_bg(img: Image.Image, key: str) -> Image.Image:
    rgba = img.convert('RGBA')
    w, h = rgba.size
    px = rgba.load()

    # 1. Identify obvious chroma background pixels globally (including pockets between leaves/wings)
    #    Wait: for Tier 1 (tiny jade studs inside bronze ring) and Tier 7 (rainbow gems inside gold bezel),
    #    we must NOT remove small interior greenish pixels!
    #    So: flood-fill from image border with relaxed threshold, PLUS flood-fill enclosed pockets
    #    that are clearly vivid pure chroma (strict threshold) and outside the central medallion.
    visited = bytearray(w * h)
    bg_mask = bytearray(w * h)
    q = collections.deque()

    # Seed all border pixels that match chroma
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_bg_pixel(r, g, b, key, strict=False):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    bg_mask[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_bg_pixel(r, g, b, key, strict=False):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    bg_mask[idx] = 1
                    q.append((x, y))

    # Flood fill outer background
    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, _ = px[nx, ny]
                    if is_bg_pixel(r, g, b, key, strict=False):
                        visited[idx] = 1
                        bg_mask[idx] = 1
                        q.append((nx, ny))

    # Also detect enclosed pockets of pure bright chroma (e.g. between crown spikes, leaves, wings)
    # Only consider connected components of strict chroma pixels (pure #00FF00 / #FF00FF)
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if visited[idx]:
                continue
            r, g, b, _ = px[x, y]
            # Very strict pure chroma test (never matches jade studs or rainbow gems!)
            is_pure = (g > 215 and r < 85 and b < 85) if key == 'green' else (r > 215 and b > 215 and g < 85)
            if is_pure:
                # Flood fill this enclosed pocket with relaxed chroma threshold
                pq = collections.deque([(x, y)])
                visited[idx] = 1
                bg_mask[idx] = 1
                while pq:
                    px0, py0 = pq.popleft()
                    for nx, ny in ((px0 - 1, py0), (px0 + 1, py0), (px0, py0 - 1), (px0, py0 + 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if not visited[nidx]:
                                nr, ng, nb, _ = px[nx, ny]
                                if is_bg_pixel(nr, ng, nb, key, strict=False):
                                    visited[nidx] = 1
                                    bg_mask[nidx] = 1
                                    pq.append((nx, ny))

    # Apply alpha = 0 for all bg_mask pixels
    for y in range(h):
        row_off = y * w
        for x in range(w):
            if bg_mask[row_off + x]:
                px[x, y] = (0, 0, 0, 0)

    # 2. Boundary cleanup (2 passes): remove 1-2px anti-aliased JPEG chroma fringe touching alpha=0
    for pass_idx in range(3):
        to_clear = []
        to_despill = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                # Check if touching any transparent pixel (8-neighborhood)
                touches_bg = False
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dx == 0 and dy == 0:
                            continue
                        if px[x + dx, y + dy][3] == 0:
                            touches_bg = True
                            break
                    if touches_bg:
                        break
                if not touches_bg:
                    continue
                if key == 'green':
                    excess = g - max(r, b)
                    if excess > 22:
                        to_clear.append((x, y))
                    elif excess > 4:
                        new_g = max(r, b)
                        # Darken slightly toward dark outline if very bright spill
                        to_despill.append((x, y, r, min(g, new_g), b, a))
                else:
                    excess = min(r, b) - g
                    if excess > 22:
                        to_clear.append((x, y))
                    elif excess > 4:
                        # Despill magenta fringe
                        new_rb = int(g + (min(r, b) - g) * 0.15)
                        to_despill.append((x, y, min(r, new_rb), g, min(b, new_rb), a))
        for x, y in to_clear:
            px[x, y] = (0, 0, 0, 0)
        for x, y, nr, ng, nb, na in to_despill:
            px[x, y] = (nr, ng, nb, na)

    return rgba


def find_inner_circle(rgba: Image.Image):
    """Find centroid & radius of the dark purple (#19112b) inner medallion circle."""
    w, h = rgba.size
    px = rgba.load()
    # Seed from geometric center of the opaque bbox
    bbox = rgba.getbbox()
    bx0, by0, bx1, by1 = bbox
    # Search near center for dark purple pixels (low luminance, subtle blue/purple tint)
    seed_x = (bx0 + bx1) // 2
    seed_y = int(by0 + (by1 - by0) * 0.56)

    def is_inner(r, g, b, a):
        return a > 200 and r < 58 and g < 46 and b < 78 and max(r, g, b) < 78

    # Find closest dark pixel to seed
    found = None
    for rad in range(0, 120, 4):
        for dy in (-rad, 0, rad):
            for dx in (-rad, 0, rad):
                tx, ty = seed_x + dx, seed_y + dy
                if 0 <= tx < w and 0 <= ty < h and is_inner(*px[tx, ty]):
                    found = (tx, ty)
                    break
            if found:
                break
        if found:
            break

    if not found:
        return (seed_x, seed_y, (bx1 - bx0) * 0.25)

    # Flood fill dark purple interior
    vis = bytearray(w * h)
    q = collections.deque([found])
    vis[found[1] * w + found[0]] = 1
    xs, ys = [], []
    while q:
        cx, cy = q.popleft()
        xs.append(cx)
        ys.append(cy)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not vis[idx] and is_inner(*px[nx, ny]):
                    vis[idx] = 1
                    q.append((nx, ny))

    icx = sum(xs) / len(xs)
    icy = sum(ys) / len(ys)
    ir = ((max(xs) - min(xs)) + (max(ys) - min(ys))) / 4.0
    return (icx, icy, ir)


def draw_crisp_lv(img: Image.Image, cx: int, y_top: int, tier: int):
    """Draw crisp pixel-art embossed 'LV' centered at (cx, y_top)."""
    hi, mid, out = TIER_LV_PALETTE[tier]
    px = img.load()
    w, h = img.size
    bw = len(LV_BITMAP[0])
    bh = len(LV_BITMAP)
    ox = cx - (bw // 2)
    oy = y_top

    # 1px dark outline
    for r in range(bh):
        for c in range(bw):
            if LV_BITMAP[r][c] == '1':
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = ox + c + dx, oy + r + dy
                        if 0 <= nx < w and 0 <= ny < h:
                            px[nx, ny] = (*out, 255)
    # 2-tone vertical metallic bevel fill
    for r in range(bh):
        col = hi if r <= 2 else mid
        for c in range(bw):
            if LV_BITMAP[r][c] == '1':
                nx, ny = ox + c, oy + r
                if 0 <= nx < w and 0 <= ny < h:
                    px[nx, ny] = (*col, 255)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    OUT_96_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_PATH.parent.mkdir(parents=True, exist_ok=True)

    # All 7 tiers share the exact same inner-circle center on the 128x128 canvas
    # so HTML dynamic level numbers land dead-center on EVERY tier!
    TARGET_SIZE = 128
    TARGET_CX = 64.0
    TARGET_CY = 70.0  # leaves 70px above center for crowns & 58px below for bottom gems/laurels

    # Progressive target inner-circle radii so Tier 1 feels crisp & compact while Tier 5-7 look grand & imposing
    # Wait: keeping inner circle radius nearly uniform (~27-29px) guarantees the level number looks identical in size
    # across all tiers while the outer ornaments (crowns, wings, dragons, flames) grow grander from Tier 1 to 7!
    TARGET_INNER_R = {
        1: 31.0,
        2: 30.0,
        3: 29.0,
        4: 28.5,
        5: 27.5,
        6: 27.5,
        7: 27.0,
    }

    finals = []
    for tier, fname, key in SOURCES:
        src_path = ARTIFACT_DIR / fname
        raw = Image.open(src_path)
        clean = remove_chroma_bg(raw, key)
        bbox = clean.getbbox()
        icx, icy, ir = find_inner_circle(clean)

        # Compute scale from desired inner circle radius, clamped so outer bbox fits inside 124x124 safely
        desired_scale = TARGET_INNER_R[tier] / max(1.0, ir)

        # Check outer bounds at desired_scale around (TARGET_CX, TARGET_CY)
        bx0, by0, bx1, by1 = bbox
        dist_left = icx - bx0
        dist_right = bx1 - icx
        dist_top = icy - by0
        dist_bot = by1 - icy

        margin = 2.0
        max_scale = min(
            (TARGET_CX - margin) / max(1.0, dist_left),
            (TARGET_SIZE - margin - TARGET_CX) / max(1.0, dist_right),
            (TARGET_CY - margin) / max(1.0, dist_top),
            (TARGET_SIZE - margin - TARGET_CY) / max(1.0, dist_bot),
        )
        scale = min(desired_scale, max_scale)

        # Crop to bbox and resize with LANCZOS for ultra-detailed downsampling, then harden alpha cleanly
        cropped = clean.crop(bbox)
        new_w = max(1, int(round(cropped.width * scale)))
        new_h = max(1, int(round(cropped.height * scale)))
        resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

        # Clean semi-transparent outer alpha halo (keep crisp silhouette with clean edges)
        rpx = resized.load()
        for y in range(new_h):
            for x in range(new_w):
                r, g, b, a = rpx[x, y]
                if a < 85:
                    rpx[x, y] = (0, 0, 0, 0)
                elif a > 200:
                    rpx[x, y] = (r, g, b, 255)
                else:
                    # Slight clean anti-aliased edge, despill any stray chroma
                    if key == 'green' and g > max(r, b):
                        g = max(r, b)
                    elif key == 'magenta' and min(r, b) > g:
                        r = min(r, g + 10)
                        b = min(b, g + 10)
                    rpx[x, y] = (r, g, b, a)

        canvas = Image.new('RGBA', (TARGET_SIZE, TARGET_SIZE), (0, 0, 0, 0))
        paste_x = int(round(TARGET_CX - dist_left * scale))
        paste_y = int(round(TARGET_CY - dist_top * scale))
        canvas.alpha_composite(resized, (paste_x, paste_y))

        # Crisp pixel 'LV' centered cleanly in the upper half of the dark purple medallion
        eff_r = ir * scale
        draw_crisp_lv(canvas, int(round(TARGET_CX)), int(round(TARGET_CY - eff_r * 0.62)), tier)

        # Verify corners are 100% transparent (RGBA Alpha = 0)
        cpx = canvas.load()
        assert cpx[0, 0][3] == 0 and cpx[127, 0][3] == 0 and cpx[0, 127][3] == 0 and cpx[127, 127][3] == 0

        out_128 = OUT_DIR / f'lv_frame_tier_{tier}.png'
        canvas.save(out_128, 'PNG', optimize=True)

        # Also save 96x96 crisp version
        img96 = canvas.resize((96, 96), Image.Resampling.LANCZOS)
        out_96 = OUT_96_DIR / f'lv_frame_tier_{tier}.png'
        img96.save(out_96, 'PNG', optimize=True)

        finals.append((tier, canvas, eff_r))
        print(f'Tier {tier}: raw={raw.size} inner=({icx:.1f},{icy:.1f},r={ir:.1f}) scale={scale:.4f} eff_r={eff_r:.1f} -> {out_128.name} ({out_128.stat().st_size} B)')

    # Build a visual verification contact sheet:
    # Row 1: Checkerboard background (proves 100% clean alpha transparency!)
    # Row 2: Dark Royal Purple background (#140d26) like in-game HUD
    pad = 16
    cell = 128
    sheet_w = pad + 7 * (cell + pad)
    sheet_h = pad + 2 * (cell + pad) + 28
    sheet = Image.new('RGBA', (sheet_w, sheet_h), (18, 12, 34, 255))
    dr = ImageDraw.Draw(sheet)

    for i, (tier, im, _) in enumerate(finals):
        x = pad + i * (cell + pad)
        # Row 1: checkerboard
        y1 = pad
        for cy in range(0, cell, 8):
            for cx in range(0, cell, 8):
                c = (210, 214, 224, 255) if ((cx // 8 + cy // 8) % 2 == 0) else (160, 166, 178, 255)
                dr.rectangle([x + cx, y1 + cy, x + cx + 7, y1 + cy + 7], fill=c)
        sheet.alpha_composite(im, (x, y1))

        # Row 2: Dark UI background
        y2 = pad + cell + pad
        dr.rectangle([x, y2, x + cell - 1, y2 + cell - 1], fill=(22, 15, 42, 255), outline=(92, 72, 130, 255))
        sheet.alpha_composite(im, (x, y2))

        # Label
        dr.text((x + 36, y2 + cell + 6), f'TIER {tier}', fill=(255, 224, 120, 255))

    sheet.save(PREVIEW_PATH, 'PNG')
    print('PREVIEW_SAVED:', PREVIEW_PATH)


if __name__ == '__main__':
    main()
