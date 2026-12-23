"""
MUGEN: BATTLEWORLD — Extrator de Perfil de Movimento 4x4 (v0.5.4-beta)

Lê os spritesheets 4x4 (1024x1024) em `assets/sprites/_templates/move_4x4/spritesheet/`,
remove o fundo sólido por flood fill nas bordas, calcula bbox, centro de massa relativo
à base dos pés (`anchorY`), squash/stretch e inclinação (`lean`) de cada célula, e gera
o arquivo leve `assets/sprites/_templates/motion_profile.json`.

NÃO modifica nenhum sprite dos 17 lutadores atuais!
"""

import json
from collections import deque
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SHEET_DIR = ROOT / "assets" / "sprites" / "_templates" / "move_4x4" / "spritesheet"
OUT_PATH = ROOT / "assets" / "sprites" / "_templates" / "motion_profile.json"

PREFERRED_SHEETS = {
    "idle_walk": "sheet_01_idle_walk.png",
    "run_roll": "sheet_02_run_roll.png",
    "hook": "sheet_03_leftrighthook.png",
    "quadpunch": "sheet_05_quadpunch.png",
    "roundhouse": "sheet_06_roundhousekick_illegalknee.png",
    "kicking": "sheet_07_kicking.png",
    "fall_getup": "sheet_08_fall_getup.png",
    "hit_block": "sheet_10_hit_block.png",
    "uppercut": "sheet_12_knees_to_uppercut.png",
}


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def remove_bg_flood_fill(cell_arr, tol=34):
    h, w, _ = cell_arr.shape
    corners = np.array([
        cell_arr[0, 0, :3],
        cell_arr[0, w - 1, :3],
        cell_arr[h - 1, 0, :3],
        cell_arr[h - 1, w - 1, :3],
    ], dtype=np.float32)
    bg = np.median(corners, axis=0)

    r0, g0, b0 = float(bg[0]), float(bg[1]), float(bg[2])
    visited = np.zeros((h, w), dtype=bool)
    is_bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        for y in (0, h - 1):
            if not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        pr, pg, pb = float(cell_arr[cy, cx, 0]), float(cell_arr[cy, cx, 1]), float(cell_arr[cy, cx, 2])
        if abs(pr - r0) <= tol and abs(pg - g0) <= tol and abs(pb - b0) <= tol:
            is_bg[cy, cx] = True
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    return (~is_bg) & (cell_arr[:, :, 3] > 20)


def analyze_cell(cell_arr, cell_w, cell_h):
    fg = remove_bg_flood_fill(cell_arr)
    ys, xs = np.where(fg)
    if len(xs) < 60:
        return None

    x0, x1 = int(xs.min()), int(xs.max())
    y0, y1 = int(ys.min()), int(ys.max())
    bw = max(1, x1 - x0 + 1)
    bh = max(1, y1 - y0 + 1)
    cx = float(xs.mean())
    cy = float(ys.mean())

    # Upper 40% centroid vs lower 40% centroid gives real torso lean/tilt
    upper_cut = y0 + bh * 0.40
    lower_cut = y0 + bh * 0.60
    upper_xs = xs[ys <= upper_cut]
    lower_xs = xs[ys >= lower_cut]
    upper_cx = float(upper_xs.mean()) if len(upper_xs) > 0 else cx
    lower_cx = float(lower_xs.mean()) if len(lower_xs) > 0 else cx

    lean = (upper_cx - lower_cx) / float(bh)
    return {
        "bbox": [x0, y0, x1, y1],
        "bw": bw,
        "bh": bh,
        "cx": cx,
        "cy": cy,
        "anchorY": y1,
        "lean": lean,
        "cellW": cell_w,
        "cellH": cell_h,
    }


def extract_sheet_4x4(path):
    im = Image.open(path).convert("RGBA")
    arr = np.array(im)
    h, w, _ = arr.shape
    cw, ch = w // 4, h // 4
    cells = []
    for r in range(4):
        for c in range(4):
            sub = arr[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw]
            info = analyze_cell(sub, cw, ch)
            cells.append(info)
    return cells


def to_motion_frame(info, ref, duration, flip_x=False, gain_x=1.0, gain_y=1.0):
    if not info:
        return {"offsetX": 0.0, "offsetY": 0.0, "scaleX": 1.0, "scaleY": 1.0, "lean": 0.0, "duration": duration}

    ref_h = max(1.0, float(ref["bh"]))
    ref_w = max(1.0, float(ref["bw"]))
    scale_factor = 110.0 / ref_h  # normalize to fighter sprite display height

    dx = (info["cx"] - ref["cx"]) * scale_factor * gain_x
    dy = (info["anchorY"] - ref["anchorY"]) * scale_factor * gain_y
    if flip_x:
        dx = -dx

    sx = clamp(info["bw"] / ref_w, 0.84, 1.28)
    sy = clamp(info["bh"] / ref_h, 0.64, 1.22)
    lean = clamp((info["lean"] - ref["lean"]) * (-1.0 if flip_x else 1.0) * 1.4, -0.42, 0.42)

    return {
        "offsetX": round(clamp(dx, -28.0, 38.0), 2),
        "offsetY": round(clamp(dy, -32.0, 24.0), 2),
        "scaleX": round(sx, 3),
        "scaleY": round(sy, 3),
        "lean": round(lean, 3),
        "duration": int(duration),
    }


def main():
    if not SHEET_DIR.exists():
        raise FileNotFoundError(f"Template directory not found: {SHEET_DIR}")

    available = {p.name: p for p in sorted(SHEET_DIR.glob("*.png"))}
    if not available:
        raise FileNotFoundError(f"No PNG templates found in {SHEET_DIR}")

    # Pick preferred fighting templates (fallback cleanly to first available 4x4 sheet)
    fallback_path = next(iter(available.values()))
    selected = {}
    for key, fname in PREFERRED_SHEETS.items():
        if fname in available:
            selected[key] = available[fname]
        else:
            selected[key] = fallback_path

    # Extract all selected sheets
    extracted = {}
    for key, path in selected.items():
        cells = extract_sheet_4x4(path)
        valid = sum(1 for c in cells if c is not None)
        extracted[key] = cells
        print(f"Extracted {key:12s} <- {path.name}: {valid}/16 valid cells")

    # Neutral standing reference from sheet_01_idle_walk cell 0 (fallback to first valid cell)
    idle_cells = extracted["idle_walk"]
    ref = idle_cells[0] or next((c for c in idle_cells if c), None)
    if ref is None:
        raise RuntimeError("Could not find a valid reference standing pose!")

    # Helper to grab slice of cells and convert to lightweight motion frames
    def build_track(sheet_key, indices, durations, flip_x=False, gain_x=1.0, gain_y=1.0):
        cells = extracted[sheet_key]
        frames = []
        for idx, dur in zip(indices, durations):
            c = cells[idx] if 0 <= idx < len(cells) else ref
            frames.append(to_motion_frame(c, ref, dur, flip_x=flip_x, gain_x=gain_x, gain_y=gain_y))
        return frames

    # Map real 4x4 fighting template poses to all 13 combat animation tracks
    animations = {
        "idle": {
            "loop": True,
            "frames": build_track("idle_walk", [0, 1, 2, 3], [12, 12, 12, 12], gain_x=0.55, gain_y=0.65),
        },
        "walk": {
            "loop": True,
            "frames": build_track("idle_walk", [8, 9, 10, 11, 12, 13], [7, 6, 7, 7, 6, 7], gain_x=0.85, gain_y=0.75),
        },
        "walkBack": {
            "loop": True,
            "frames": build_track("idle_walk", [13, 12, 11, 10, 9, 8], [8, 7, 8, 8, 7, 8], flip_x=True, gain_x=0.65, gain_y=0.6),
        },
        "crouch": {
            "loop": True,
            "frames": build_track("hit_block", [8, 9], [10, 10], gain_x=0.35, gain_y=0.85),
        },
        "light": {
            "loop": False,
            "frames": build_track("hook", [0, 2, 4, 5], [3, 3, 4, 6], gain_x=1.0, gain_y=0.45),
        },
        "medium": {
            "loop": False,
            "frames": build_track("kicking", [1, 4, 6, 9], [4, 4, 5, 7], gain_x=1.1, gain_y=0.75),
        },
        "heavy": {
            "loop": False,
            "frames": build_track("roundhouse", [0, 3, 7, 11, 14], [5, 4, 5, 6, 9], gain_x=1.2, gain_y=0.8),
        },
        "special": {
            "loop": False,
            "frames": build_track("uppercut", [1, 5, 8, 12], [6, 5, 9, 10], gain_x=1.15, gain_y=0.9),
        },
        "super": {
            "loop": False,
            "frames": build_track("quadpunch", [0, 3, 6, 9, 12, 15], [6, 5, 6, 6, 8, 12], gain_x=1.25, gain_y=0.9),
        },
        "block": {
            "loop": True,
            "frames": build_track("hit_block", [4, 5, 6], [6, 8, 8], flip_x=True, gain_x=0.55, gain_y=0.4),
        },
        "hit": {
            "loop": False,
            "frames": build_track("hit_block", [0, 1, 2, 3], [4, 5, 5, 6], flip_x=True, gain_x=0.8, gain_y=0.5),
        },
        "jump": {
            "loop": False,
            "frames": build_track("run_roll", [4, 5, 6, 7], [6, 8, 8, 6], gain_x=0.6, gain_y=1.0),
        },
        "ko": {
            "loop": False,
            "frames": build_track("fall_getup", [1, 4, 7, 10], [6, 7, 9, 14], flip_x=True, gain_x=0.95, gain_y=1.0),
        },
    }

    profile = {
        "version": 1,
        "fps": 60,
        "grid": [4, 4],
        "reference": {
            "sheet": selected["idle_walk"].name,
            "width": ref["bw"],
            "height": ref["bh"],
            "anchorY": ref["anchorY"],
        },
        "sourceSheets": {k: v.name for k, v in selected.items()},
        "animations": animations,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(profile, indent=2), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024.0
    print(f"\nSaved {OUT_PATH} ({size_kb:.1f} KB, {len(animations)} tracks)")


if __name__ == "__main__":
    main()
