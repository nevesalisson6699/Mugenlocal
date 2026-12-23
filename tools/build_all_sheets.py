"""
MUGEN: BATTLEWORLD — Batch Multi-Frame Sprite Sheet Extractor (v0.6.0-beta)

Processes all 16 fighter raw sheets + Deadpool Easter Egg host sprite:
  - Safe 4-edge BFS flood-fill background removal (preserves existing alpha & outlines)
  - Row-band + connected-component clustering (ignores text labels, credits & divider lines)
  - Saves temporary inspection contact sheet to assets/sprites/_incoming/<id>/contact_sheet.png
  - Packs lightweight uniform-cell sheet.png (NEAREST, feet aligned to anchorY, facing right)
  - Generates meta.json compatible with engine/spriteLoader.js
  - Generates 64x64 transparent portrait.png for new fighters (or missing portraits)
  - With --move-raw: moves raw downloaded sheets into assets/sprites/_incoming/<id>/ (gitignored)

Usage:
  python tools/build_all_sheets.py
  python tools/build_all_sheets.py --move-raw
"""

import argparse
import collections
import json
import math
import os
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SPRITES_ROOT = ROOT / "assets" / "sprites"
INCOMING_ROOT = SPRITES_ROOT / "_incoming"

FIGHTERS = [
    "goku", "naruto", "luffy", "hulk", "superman", "kratos", "sonic", "mario",
    "vegeta", "kakashi", "sasuke", "frieza", "saitama", "spiderman", "batman", "doom",
]

# Balanced target heights in world units (arena 512x288 / world height ~108..148)
TARGET_HEIGHT = {
    "mario": 106,
    "sonic": 106,
    "spiderman": 122,
    "naruto": 124,
    "luffy": 124,
    "frieza": 124,
    "sasuke": 126,
    "kakashi": 128,
    "vegeta": 124,
    "goku": 128,
    "saitama": 128,
    "batman": 134,
    "superman": 134,
    "kratos": 144,
    "hulk": 152,
    "doom": 144,
}

# Sheets where sprites face left by default (auto-verified or flagged)
FORCE_FLIP_IDS = set()

IGNORE_NAMES = {
    "idle.png", "portrait.png", "sheet.png", "host.png", "meta.json",
    "cutscene.png", "cutscene_cast.png",
    "doom_body.png", "doom_cape.png", "doom_head.png",
    "doom_cutscene_ref.png", "doom_fighter_ref.png",
}

IMAGE_EXTS = {".png", ".gif", ".jpg", ".jpeg", ".webp", ".bmp"}


def find_raw_file(fighter_id):
    folder = SPRITES_ROOT / fighter_id
    if not folder.exists():
        return None
    candidates = []
    for p in sorted(folder.iterdir()):
        if not p.is_file():
            continue
        if p.name.lower() in IGNORE_NAMES:
            continue
        if p.suffix.lower() in IMAGE_EXTS:
            candidates.append(p)
    if not candidates:
        # Check _incoming/<id>/ if already moved in a previous run
        inc = INCOMING_ROOT / fighter_id
        if inc.exists():
            for p in sorted(inc.iterdir()):
                if p.is_file() and p.name != "contact_sheet.png" and p.name.lower() not in IGNORE_NAMES and p.suffix.lower() in IMAGE_EXTS:
                    candidates.append(p)
    if not candidates:
        return None
    # Pick largest image file as main sheet
    candidates.sort(key=lambda x: x.stat().st_size, reverse=True)
    return candidates[0]


def estimate_bg_colors(arr):
    """Sample corner & border pixels to find dominant opaque background color(s)."""
    h, w, _ = arr.shape
    border_pts = []
    step_x = max(1, w // 40)
    step_y = max(1, h // 40)
    for x in range(0, w, step_x):
        border_pts.append(arr[0, x])
        border_pts.append(arr[h - 1, x])
    for y in range(0, h, step_y):
        border_pts.append(arr[y, 0])
        border_pts.append(arr[y, w - 1])
    # Include exact corners with extra weight
    for _ in range(6):
        border_pts.extend([arr[0, 0], arr[0, w - 1], arr[h - 1, 0], arr[h - 1, w - 1]])

    opaque = [tuple((int(c[0]) // 4 * 4, int(c[1]) // 4 * 4, int(c[2]) // 4 * 4)) for c in border_pts if c[3] > 200]
    if not opaque:
        return []
    cnt = collections.Counter(opaque)
    bg = []
    for col, n in cnt.most_common(4):
        if n >= max(3, len(opaque) * 0.08):
            # Avoid adding nearly identical colors
            if all(sum((col[i] - b[i]) ** 2 for i in range(3)) > 20 ** 2 for b in bg):
                bg.append(col)
    return bg


def remove_background_floodfill(im, tol=24):
    """
    Preserve existing alpha if present; otherwise perform safe 4-edge BFS flood fill
    from image borders to remove only connected background pixels matching border color(s).
    """
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w, _ = arr.shape

    # Check if already substantially transparent
    transparent_ratio = float(np.mean(arr[:, :, 3] < 20))
    if transparent_ratio > 0.25:
        # Also clean any stray opaque corner blocks (e.g., superman mixed corner!)
        bg_cols = estimate_bg_colors(arr)
        if not bg_cols:
            return rgba, "alpha-preserved"
    else:
        bg_cols = estimate_bg_colors(arr)
        if not bg_cols:
            return rgba, "no-bg-detected"

    # Build boolean mask of pixels matching any dominant border color within strict tolerance
    rgb = arr[:, :, :3].astype(np.int16)
    alpha = arr[:, :, 3]
    cand = alpha < 20
    tol_sq = tol * tol
    for b in bg_cols:
        diff = rgb - np.array(b, dtype=np.int16)
        dist_sq = (diff[:, :, 0] ** 2 + diff[:, :, 1] ** 2 + diff[:, :, 2] ** 2)
        cand = cand | (dist_sq <= tol_sq)

    # Also allow flood-fill across pure uniform divider lines connected to border?
    # Keep strict so interior colors (blue, green, red clothes) are NEVER touched!
    visited = np.zeros((h, w), dtype=bool)
    q = collections.deque()

    for x in range(w):
        if cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    # Fast 4-neighbor BFS using numpy candidate array
    while q:
        cy, cx = q.popleft()
        if cy > 0 and not visited[cy - 1, cx] and cand[cy - 1, cx]:
            visited[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and not visited[cy + 1, cx] and cand[cy + 1, cx]:
            visited[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and not visited[cy, cx - 1] and cand[cy, cx - 1]:
            visited[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and not visited[cy, cx + 1] and cand[cy, cx + 1]:
            visited[cy, cx + 1] = True
            q.append((cy, cx + 1))

    # Clear ONLY flood-filled background connected to image borders
    out = arr.copy()
    out[visited, 3] = 0
    # Zero RGB on transparent pixels for cleaner compression
    out[out[:, :, 3] == 0] = 0

    mode = "alpha+floodfill" if transparent_ratio > 0.25 else f"floodfill({bg_cols[0]},tol={tol})"
    return Image.fromarray(out, "RGBA"), mode


def clear_divider_lines(arr):
    """Zero out solid horizontal/vertical divider bars spanning >75% of the sheet."""
    h, w, _ = arr.shape
    a = arr[:, :, 3] > 20
    # Horizontal bars that are nearly continuous across width (thin lines 1..6px)
    row_fill = a.mean(axis=1)
    bar_rows = np.where(row_fill > 0.78)[0]
    if len(bar_rows) > 0:
        arr[bar_rows, :, 3] = 0
        arr[bar_rows, :, :3] = 0
    return arr


def find_sprite_rows_and_boxes(rgba, min_w=12, min_h=18):
    """Segment horizontal sprite bands and column-clustered bounding boxes."""
    arr = clear_divider_lines(np.array(rgba, dtype=np.uint8).copy())
    h, w, _ = arr.shape
    mask = arr[:, :, 3] > 25

    row_counts = mask.sum(axis=1)
    # A valid sprite row has >= 6 opaque pixels
    active_rows = row_counts >= 6

    bands = []
    in_band = False
    y0 = 0
    gap = 0
    for y in range(h):
        if active_rows[y]:
            if not in_band:
                in_band = True
                y0 = y
            gap = 0
        elif in_band:
            gap += 1
            if gap >= 3:
                bands.append((y0, y - gap + 1))
                in_band = False
    if in_band:
        bands.append((y0, h))

    # Extract column clusters per band
    raw_boxes = []
    for by0, by1 in bands:
        bh = by1 - by0
        if bh < min_h:
            continue
        sub = mask[by0:by1, :]
        col_counts = sub.sum(axis=0)
        # Allow merging small horizontal gaps <= 3px so limbs/weapons stay attached
        active_cols = col_counts >= 1
        cx = 0
        row_boxes = []
        while cx < w:
            if not active_cols[cx]:
                cx += 1
                continue
            x0 = cx
            last_on = cx
            cx += 1
            while cx < w:
                if active_cols[cx]:
                    last_on = cx
                    cx += 1
                elif cx - last_on <= 3:
                    cx += 1
                else:
                    break
            x1 = last_on + 1
            bw = x1 - x0
            # Trim vertical bbox tightly inside this column cluster
            csub = mask[by0:by1, x0:x1]
            ys = np.where(csub.any(axis=1))[0]
            if len(ys) == 0:
                continue
            ty0 = by0 + int(ys[0])
            ty1 = by0 + int(ys[-1]) + 1
            th = ty1 - ty0
            area = int(csub.sum())
            if bw < min_w or th < min_h or area < 120:
                continue
            # Reject wide text header banners / full-row backgrounds
            if bw > w * 0.55 and th < 40:
                continue
            if bw > w * 0.85:
                continue
            row_boxes.append((x0, ty0, x1, ty1))
        if len(row_boxes) >= 2 or (len(row_boxes) == 1 and bh >= 32):
            raw_boxes.append((by0, by1, row_boxes))

    # Filter outlier tiny rows (e.g. text caption rows) using median sprite height
    all_heights = [b[3] - b[1] for _, _, rbs in raw_boxes for b in rbs]
    if not all_heights:
        return [], arr
    med_h = float(np.median(all_heights))

    # Re-filter boxes keeping cohesive character poses
    rows = []
    for by0, by1, rbs in raw_boxes:
        kept = []
        for (x0, y0, x1, y1) in rbs:
            bw, bh = x1 - x0, y1 - y0
            # Skip tiny FX/text fragments & giant background blocks
            if bh < max(min_h, med_h * 0.45) or bh > max(med_h * 2.15, 220):
                continue
            if bw > med_h * 3.0:
                continue
            kept.append((x0, y0, x1, y1))
        if kept:
            rows.append(kept)

    return rows, arr


def pick_base_frames_and_anims(rows, arr, max_frames=36):
    """
    Pick up to ~36 clean, well-proportioned frames prioritizing top/middle base-form rows,
    and map them cleanly to every engine animation key.
    """
    flat = []
    row_indices = []
    for ri, rbs in enumerate(rows):
        start_idx = len(flat)
        for box in rbs:
            flat.append(box)
        row_indices.append((ri, start_idx, len(flat)))

    if not flat:
        return [], {}, 0, 0

    # Keep total sheet compact by selecting representative rows if sheet is huge
    selected_rows = []
    total_available = len(flat)
    if total_available <= max_frames:
        selected_rows = rows
    else:
        # Prioritize row 0 (idle/stance), row 1 (walk/run), row 2 (jumps/blocks/crouch),
        # and evenly sampled attack/special/hit rows from the top 65% (base form!)
        cap_rows = max(4, min(len(rows), int(math.ceil(len(rows) * 0.72))))
        pool = rows[:cap_rows]
        chosen = []
        budget = max_frames
        # Always include first 3 rows trimmed to <= 6 frames each
        for ri, rbs in enumerate(pool):
            if budget <= 0:
                break
            limit = 5 if ri == 0 else 6 if ri <= 2 else 4
            if len(rbs) > limit:
                idxs = np.linspace(0, len(rbs) - 1, limit, dtype=int)
                sub = [rbs[i] for i in idxs]
            else:
                sub = rbs
            if len(sub) <= budget:
                chosen.append(sub)
                budget -= len(sub)
            elif budget >= 2:
                chosen.append(sub[:budget])
                budget = 0
        selected_rows = chosen

    # Flatten selected frames preserving row boundaries
    frames = []
    row_spans = []
    for rbs in selected_rows:
        s = len(frames)
        for b in rbs:
            frames.append(b)
        row_spans.append((s, len(frames)))

    n = len(frames)
    if n < 2:
        return frames, {}, len(rows), total_available

    def span_list(row_idx, max_k=6, fallback=None):
        if row_idx < len(row_spans):
            s, e = row_spans[row_idx]
            lst = list(range(s, e))
            if len(lst) > max_k:
                picks = np.linspace(0, len(lst) - 1, max_k, dtype=int)
                lst = [lst[i] for i in picks]
            return lst
        return fallback if fallback is not None else [0]

    # Heuristic animation mapping across extracted rows
    idle_f = span_list(0, 4, [0])
    walk_f = span_list(1, 6, idle_f)
    walk_back_f = list(reversed(walk_f)) if len(walk_f) > 1 else walk_f
    r2 = span_list(2, 5, walk_f)
    r3 = span_list(3, 5, r2)
    r4 = span_list(4, 5, r3)
    r5 = span_list(5, 5, r4)
    r6 = span_list(6, 5, r5)

    # Distribute distinct slices even if sheet has only 2-3 rows
    all_idx = list(range(n))
    def slice_or(lst, a, b, fb):
        if len(all_idx) >= b:
            return lst if lst != idle_f or a == 0 else all_idx[a:b]
        return fb

    if len(row_spans) >= 6:
        anims = {
            "idle":     {"frames": idle_f, "fps": 6, "loop": True},
            "walk":     {"frames": walk_f, "fps": 9, "loop": True},
            "walkBack": {"frames": walk_back_f, "fps": 8, "loop": True},
            "dash":     {"frames": walk_f[:3] or idle_f[:2], "fps": 12, "loop": True},
            "jump":     {"frames": r2[:3] or idle_f[:2], "fps": 8, "loop": False},
            "air":      {"frames": r2[:3] or idle_f[:2], "fps": 8, "loop": False},
            "crouch":   {"frames": r2[-1:] or idle_f[:1], "fps": 4, "loop": True},
            "charge":   {"frames": idle_f[:2], "fps": 8, "loop": True},
            "light":    {"frames": r3[:4], "fps": 14, "loop": False},
            "medium":   {"frames": r4[:4], "fps": 12, "loop": False},
            "heavy":    {"frames": r4[:5], "fps": 12, "loop": False},
            "special":  {"frames": r5[:5], "fps": 12, "loop": False},
            "super":    {"frames": r6[:5] if len(row_spans) >= 7 else r5[:5], "fps": 12, "loop": False},
            "block":    {"frames": [r2[-1]] if r2 else [idle_f[0]], "fps": 4, "loop": True},
            "hit":      {"frames": all_idx[-3:-1] if n >= 5 else [all_idx[-1]], "fps": 10, "loop": False},
            "ko":       {"frames": [all_idx[-1]], "fps": 6, "loop": False},
        }
    else:
        chunk = max(1, n // 4)
        p0 = all_idx[:min(n, max(2, chunk))]
        p1 = all_idx[chunk:min(n, chunk * 2)] or p0
        p2 = all_idx[chunk * 2:min(n, chunk * 3)] or p1
        p3 = all_idx[chunk * 3:] or p2
        anims = {
            "idle":     {"frames": p0[:4], "fps": 6, "loop": True},
            "walk":     {"frames": p1[:5], "fps": 9, "loop": True},
            "walkBack": {"frames": list(reversed(p1[:4])), "fps": 8, "loop": True},
            "dash":     {"frames": p1[:3], "fps": 12, "loop": True},
            "jump":     {"frames": p1[-2:], "fps": 8, "loop": False},
            "air":      {"frames": p2[:2], "fps": 8, "loop": False},
            "crouch":   {"frames": [p0[-1]], "fps": 4, "loop": True},
            "charge":   {"frames": p0[:2], "fps": 8, "loop": True},
            "light":    {"frames": p2[:4], "fps": 14, "loop": False},
            "medium":   {"frames": p2[-3:], "fps": 12, "loop": False},
            "heavy":    {"frames": p3[:4], "fps": 12, "loop": False},
            "special":  {"frames": p3[:5], "fps": 12, "loop": False},
            "super":    {"frames": p3[:5], "fps": 12, "loop": False},
            "block":    {"frames": [p0[0]], "fps": 4, "loop": True},
            "hit":      {"frames": [all_idx[-2]] if n >= 3 else [all_idx[-1]], "fps": 10, "loop": False},
            "ko":       {"frames": [all_idx[-1]], "fps": 6, "loop": False},
        }

    return frames, anims, len(rows), total_available


def pack_sheet(arr, frames, fighter_id, max_cell_h=92, max_cell_w=108):
    """Crop each frame tightly, align feet to bottom (anchorY = cellH - 2), pack into compact grid."""
    crops = []
    for (x0, y0, x1, y1) in frames:
        sub = Image.fromarray(arr[y0:y1, x0:x1], "RGBA")
        if fighter_id in FORCE_FLIP_IDS:
            sub = sub.transpose(Image.FLIP_LEFT_RIGHT)
        crops.append(sub)

    if not crops:
        return None, 0, 0, 0

    # Determine uniform cell size using 95th percentile (clamp oversized wide/tall swings cleanly)
    hs = [c.height for c in crops]
    ws = [c.width for c in crops]
    nat_h = int(np.percentile(hs, 90))
    nat_w = int(np.percentile(ws, 90))

    scale_down = 1.0
    if nat_h > max_cell_h:
        scale_down = min(scale_down, max_cell_h / nat_h)
    if nat_w > max_cell_w:
        scale_down = min(scale_down, max_cell_w / nat_w)

    cell_h = max(32, min(max_cell_h, int(round(nat_h * scale_down)) + 4))
    cell_w = max(32, min(max_cell_w, int(round(max(nat_w, nat_h * 0.65) * scale_down)) + 4))
    anchor_y = cell_h - 2

    cols = min(8, max(4, math.ceil(math.sqrt(len(crops)))))
    rows = math.ceil(len(crops) / cols)
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (0, 0, 0, 0))

    for idx, c in enumerate(crops):
        fit = min(scale_down, (cell_w - 4) / max(1, c.width), (cell_h - 4) / max(1, c.height))
        if fit < 0.999:
            nw = max(1, int(round(c.width * fit)))
            nh = max(1, int(round(c.height * fit)))
            c = c.resize((nw, nh), Image.NEAREST)
        gx = (idx % cols) * cell_w
        gy = (idx // cols) * cell_h
        px = gx + (cell_w - c.width) // 2
        py = gy + anchor_y - c.height
        sheet.paste(c, (px, py), c)

    return sheet, cols, rows, (cell_w, cell_h, anchor_y)


def save_contact_sheet(sheet, cols, rows, cell_w, cell_h, out_path):
    """Save numbered contact sheet on dark checkerboard for easy visual inspection."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bg = Image.new("RGBA", sheet.size, (20, 26, 36, 255))
    draw = ImageDraw.Draw(bg)
    for r in range(rows):
        for c in range(cols):
            col = (28, 36, 50, 255) if (r + c) % 2 == 0 else (40, 50, 68, 255)
            draw.rectangle([c * cell_w, r * cell_h, (c + 1) * cell_w - 1, (r + 1) * cell_h - 1], fill=col)
    bg.alpha_composite(sheet)
    for r in range(rows):
        for c in range(cols):
            idx = r * cols + c
            draw.text((c * cell_w + 3, r * cell_h + 2), str(idx), fill=(250, 204, 21, 255))
    bg.save(out_path)


def save_portrait_from_frame(arr, box, out_path):
    """Generate crisp 64x64 transparent upper-body portrait from best idle frame."""
    x0, y0, x1, y1 = box
    sub = Image.fromarray(arr[y0:y1, x0:x1], "RGBA")
    # Crop upper 62% focusing on head/shoulders
    crop_h = max(16, int(sub.height * 0.62))
    head = sub.crop((0, 0, sub.width, crop_h))
    side = max(head.width, head.height)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(head, ((side - head.width) // 2, (side - head.height) // 2), head)
    port = sq.resize((64, 64), Image.NEAREST)
    port.save(out_path, optimize=True)


def save_idle_from_frame(arr, box, out_path, max_h=88):
    x0, y0, x1, y1 = box
    sub = Image.fromarray(arr[y0:y1, x0:x1], "RGBA")
    if sub.height > max_h:
        r = max_h / sub.height
        sub = sub.resize((max(1, int(round(sub.width * r))), max_h), Image.NEAREST)
    sub.save(out_path, optimize=True)


def process_fighter(fighter_id, move_raw=False):
    raw_path = find_raw_file(fighter_id)
    out_dir = SPRITES_ROOT / fighter_id
    out_dir.mkdir(parents=True, exist_ok=True)
    inc_dir = INCOMING_ROOT / fighter_id
    inc_dir.mkdir(parents=True, exist_ok=True)

    if raw_path is None:
        return {"id": fighter_id, "status": "MISSING_RAW"}

    im = Image.open(raw_path)
    rgba, bg_mode = remove_background_floodfill(im, tol=24)
    rows, arr = find_sprite_rows_and_boxes(rgba)
    frames, anims, total_rows, total_boxes = pick_base_frames_and_anims(rows, arr, max_frames=32)

    if len(frames) < 6:
        # Safety: do NOT write broken sheet.png
        if frames:
            if not (out_dir / "idle.png").exists():
                save_idle_from_frame(arr, frames[0], out_dir / "idle.png")
            if not (out_dir / "portrait.png").exists():
                save_portrait_from_frame(arr, frames[0], out_dir / "portrait.png")
        return {
            "id": fighter_id,
            "status": "FALLBACK_IDLE",
            "bgMode": bg_mode,
            "totalRows": total_rows,
            "totalBoxes": total_boxes,
            "frames": len(frames),
            "raw": raw_path.name,
        }

    sheet, cols, srows, (cell_w, cell_h, anchor_y) = pack_sheet(arr, frames, fighter_id)
    if sheet is None:
        return {"id": fighter_id, "status": "PACK_FAIL"}

    # Contact sheet for visual inspection
    save_contact_sheet(sheet, cols, srows, cell_w, cell_h, inc_dir / "contact_sheet.png")

    # Quantize to 128 colors only if PNG exceeds 240 KB to keep Cloudflare/Git light
    sheet_path = out_dir / "sheet.png"
    sheet.save(sheet_path, optimize=True)
    size_kb = sheet_path.stat().st_size / 1024
    if size_kb > 240:
        q = sheet.quantize(colors=128, method=Image.FASTOCTREE, dither=Image.NONE)
        q.save(sheet_path, optimize=True)
        size_kb = sheet_path.stat().st_size / 1024

    # Compute balanced scale for engine/spriteLoader.js (drawHeight ≈ targetH)
    target_h = TARGET_HEIGHT.get(fighter_id, 128)
    scale = round(target_h / max(1, cell_h - 4), 2)

    meta = {
        "frameW": cell_w,
        "frameH": cell_h,
        "anchorY": anchor_y,
        "scale": scale,
        "grid": [cols, srows],
        "animations": anims,
    }
    (out_dir / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    # Ensure portrait.png & idle.png exist (generate for new fighters or if missing)
    need_portrait = fighter_id in ("frieza", "batman", "superman", "kratos") or not (out_dir / "portrait.png").exists()
    if need_portrait:
        save_portrait_from_frame(arr, frames[0], out_dir / "portrait.png")
    if not (out_dir / "idle.png").exists():
        save_idle_from_frame(arr, frames[0], out_dir / "idle.png")

    # Archive raw files when --move-raw is passed
    if move_raw:
        if raw_path.parent == out_dir:
            shutil.move(str(raw_path), str(inc_dir / raw_path.name))
        if fighter_id == "doom":
            for extra in ("doom_cutscene_ref.png", "doom_fighter_ref.png"):
                ep = out_dir / extra
                if ep.exists():
                    shutil.move(str(ep), str(inc_dir / extra))

    return {
        "id": fighter_id,
        "status": "ANIM_OK",
        "bgMode": bg_mode,
        "totalRows": total_rows,
        "totalBoxes": total_boxes,
        "frames": len(frames),
        "grid": f"{cols}x{srows}",
        "cell": f"{cell_w}x{cell_h}",
        "scale": scale,
        "sheetKB": round(size_kb, 1),
        "extraRowsNote": f"{total_rows} rows/{total_boxes} poses" if total_boxes > len(frames) else "",
    }


def process_deadpool_easter_egg(move_raw=False):
    out_dir = SPRITES_ROOT / "deadpool"
    inc_dir = INCOMING_ROOT / "deadpool"
    out_dir.mkdir(parents=True, exist_ok=True)
    inc_dir.mkdir(parents=True, exist_ok=True)
    raw_path = find_raw_file("deadpool")
    host_path = out_dir / "host.png"

    if raw_path is not None:
        im = Image.open(raw_path)
        rgba, bg_mode = remove_background_floodfill(im, tol=24)
        rows, arr = find_sprite_rows_and_boxes(rgba)
        # Pick tallest/widest clean expressive pose from top 2 rows for Deadpool host
        best_box = None
        for rbs in rows[:3]:
            for b in rbs:
                if best_box is None or (b[3] - b[1]) > (best_box[3] - best_box[1]):
                    best_box = b
        if best_box is not None:
            x0, y0, x1, y1 = best_box
            pose = Image.fromarray(arr[y0:y1, x0:x1], "RGBA")
            if pose.height > 96:
                r = 96 / pose.height
                pose = pose.resize((max(1, int(round(pose.width * r))), 96), Image.NEAREST)
            pose.save(host_path, optimize=True)
            print(f"DEADPOOL host.png saved: {pose.size}, {host_path.stat().st_size/1024:.1f}KB (bg={bg_mode})")
        elif (out_dir / "idle.png").exists():
            shutil.copyfile(out_dir / "idle.png", host_path)
            print("DEADPOOL host.png copied from idle.png")
        if move_raw and raw_path.parent == out_dir:
            shutil.move(str(raw_path), str(inc_dir / raw_path.name))
    elif (out_dir / "idle.png").exists() and not host_path.exists():
        shutil.copyfile(out_dir / "idle.png", host_path)
        print("DEADPOOL host.png copied from idle.png")


def update_manifest(results):
    manifest_path = SPRITES_ROOT / "manifest.json"
    old = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    planets = old.get("planets", {})

    order = [
        "goku", "naruto", "luffy", "hulk", "superman",
        "kratos", "sonic", "mario", "vegeta", "kakashi",
        "sasuke", "frieza", "saitama", "spiderman", "batman",
        "striker", "brawler", "punk", "doom",
    ]
    res_map = {r["id"]: r for r in results}
    fighters = {}
    for fid in order:
        folder = SPRITES_ROOT / fid
        has_sheet = (folder / "sheet.png").exists() and (folder / "meta.json").exists()
        has_idle = (folder / "idle.png").exists()
        has_port = (folder / "portrait.png").exists()
        entry = {
            "idle": has_idle,
            "portrait": has_port,
            "sheet": has_sheet,
            "meta": has_sheet,
        }
        if fid == "doom":
            entry["cutscene"] = True
            entry["cutsceneLayers"] = {
                "cape": "doom_cape.png",
                "body": "doom_body.png",
                "head": "doom_head.png",
                "cast": "cutscene_cast.png",
            }
        fighters[fid] = entry

    new_manifest = {
        "version": 2,
        "fighters": fighters,
        "easterEggs": {
            "deadpool": {
                "host": "host.png",
                "portrait": "portrait.png",
            }
        },
        "planets": planets,
    }
    manifest_path.write_text(json.dumps(new_manifest, indent=2) + "\n", encoding="utf-8")
    print(f"UPDATED manifest.json with {len(fighters)} fighters + deadpool easterEgg")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--move-raw", action="store_true", help="Move raw sheets to assets/sprites/_incoming/")
    args = ap.parse_args()

    results = []
    print(f"{'ID':11s} {'STATUS':14s} {'FRAMES':7s} {'GRID':6s} {'CELL':8s} {'SCALE':6s} {'KB':6s} {'NOTE'}")
    print("-" * 88)
    for fid in FIGHTERS:
        r = process_fighter(fid, move_raw=args.move_raw)
        results.append(r)
        print(
            f"{r['id']:11s} {r['status']:14s} {str(r.get('frames','-')):7s} "
            f"{r.get('grid','-'):6s} {r.get('cell','-'):8s} {str(r.get('scale','-')):6s} "
            f"{str(r.get('sheetKB','-')):6s} {r.get('bgMode','')} {r.get('extraRowsNote','')}"
        )

    process_deadpool_easter_egg(move_raw=args.move_raw)
    update_manifest(results)


if __name__ == "__main__":
    main()
