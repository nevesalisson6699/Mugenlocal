"""
MUGEN: BATTLEWORLD — Construtor de Lutadores Animados Multi-Frame (v0.5.5-beta)

Gera 3 lutadores leves com animação real frame a frame:
  1. `assets/sprites/striker/`  <- templates 4x4 em `move_4x4/spritesheet/`
  2. `assets/sprites/brawler/`  <- `assets/sprites/Brawler-Girl/`
  3. `assets/sprites/punk/`     <- `assets/sprites/Enemy-Punk/` (espelhado p/ direita)

NÃO altera nenhum dos 17 lutadores existentes nem as camadas do Dr. Doom!
"""

import json
import re
from collections import deque
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SPRITES_ROOT = ROOT / "assets" / "sprites"
TEMPLATE_DIR = SPRITES_ROOT / "_templates" / "move_4x4" / "spritesheet"
BRAWLER_SRC = SPRITES_ROOT / "Brawler-Girl"
PUNK_SRC = SPRITES_ROOT / "Enemy-Punk"


def natural_key(path):
    parts = re.split(r"(\d+)", path.name.lower())
    return [int(p) if p.isdigit() else p for p in parts]


def remove_white_bg_flood_fill(arr, tol=34):
    h, w, _ = arr.shape
    corners = np.array([
        arr[0, 0, :3],
        arr[0, w - 1, :3],
        arr[h - 1, 0, :3],
        arr[h - 1, w - 1, :3],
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
        pr, pg, pb = float(arr[cy, cx, 0]), float(arr[cy, cx, 1]), float(arr[cy, cx, 2])
        if abs(pr - r0) <= tol and abs(pg - g0) <= tol and abs(pb - b0) <= tol:
            is_bg[cy, cx] = True
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    out = arr.copy()
    out[is_bg, 3] = 0
    out[is_bg, :3] = 0
    # Strict binary alpha for crisp pixel edges
    mask = out[:, :, 3] >= 128
    out[:, :, 3] = np.where(mask, 255, 0).astype(np.uint8)
    out[~mask, :3] = 0
    return out


def crop_and_fit_foot(im, fw, fh, anchor_y, target_char_h=None):
    bbox = im.getbbox()
    if not bbox:
        return Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    crop = im.crop(bbox)
    cw, ch = crop.size
    if target_char_h is None:
        scale = min((fw - 4) / max(1, cw), (anchor_y - 2) / max(1, ch))
    else:
        scale = min((fw - 4) / max(1, cw), target_char_h / max(1, ch))
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    resized = crop.resize((nw, nh), Image.Resampling.NEAREST)
    r_arr = np.array(resized)
    rm = r_arr[:, :, 3] >= 128
    r_arr[:, :, 3] = np.where(rm, 255, 0).astype(np.uint8)
    r_arr[~rm, :3] = 0
    resized = Image.fromarray(r_arr)

    cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    px = (fw - nw) // 2
    py = max(0, anchor_y - nh)
    cell.paste(resized, (px, py))
    return cell


def make_portrait(frame_im, crop_box=None):
    bbox = frame_im.getbbox()
    if not bbox:
        return Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    if crop_box is None:
        x0, y0, x1, y1 = bbox
        cw = x1 - x0
        ch = y1 - y0
        crop_box = (x0, y0, x1, y0 + max(12, int(ch * 0.48)))
    crop = frame_im.crop(crop_box)
    pw, ph = crop.size
    scale = 60.0 / max(pw, ph)
    nw = max(1, round(pw * scale))
    nh = max(1, round(ph * scale))
    res = crop.resize((nw, nh), Image.Resampling.NEAREST)
    canvas = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    canvas.paste(res, ((64 - nw) // 2, 64 - nh))
    arr = np.array(canvas)
    m = arr[:, :, 3] >= 128
    arr[:, :, 3] = np.where(m, 255, 0).astype(np.uint8)
    arr[~m, :3] = 0
    return Image.fromarray(arr)


def pack_sheet(out_dir, fw, fh, anchor_y, scale, anim_rows, portrait_im):
    out_dir.mkdir(parents=True, exist_ok=True)
    max_cols = max(len(frames) for _, frames, _, _ in anim_rows)
    n_rows = len(anim_rows)

    sheet = Image.new("RGBA", (max_cols * fw, n_rows * fh), (0, 0, 0, 0))
    animations = {}
    for row_idx, (name, frames, fps, loop) in enumerate(anim_rows):
        for col_idx, fr in enumerate(frames):
            sheet.paste(fr, (col_idx * fw, row_idx * fh))
        animations[name] = {
            "row": row_idx,
            "frames": len(frames),
            "fps": fps,
            "loop": loop,
        }

    # Quantize to crisp 128-color palette with alpha preserved? Keep RGBA optimized for lossless pixel fidelity!
    sheet_path = out_dir / "sheet.png"
    sheet.save(sheet_path, optimize=True)
    port_path = out_dir / "portrait.png"
    portrait_im.save(port_path, optimize=True)

    meta = {
        "frameW": fw,
        "frameH": fh,
        "anchorY": anchor_y,
        "scale": scale,
        "animations": animations,
    }
    meta_path = out_dir / "meta.json"
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    s_kb = sheet_path.stat().st_size / 1024.0
    p_kb = port_path.stat().st_size / 1024.0
    print(f"Built {out_dir.name}: sheet={sheet.size} ({s_kb:.1f} KB), portrait={p_kb:.1f} KB, rows={n_rows}")


def build_striker():
    spec = [
        ("idle", "sheet_01_idle_walk.png", [0, 1, 2, 3], 8, True),
        ("walk", "sheet_01_idle_walk.png", [8, 9, 10, 11, 12, 13], 12, True),
        ("walkBack", "sheet_01_idle_walk.png", [13, 12, 11, 10, 9, 8], 10, True),
        ("dash", "sheet_02_run_roll.png", [0, 1, 2, 3], 14, True),
        ("jump", "sheet_02_run_roll.png", [4, 5, 6, 7], 10, False),
        ("crouch", "sheet_10_hit_block.png", [8, 9], 6, True),
        ("light", "sheet_03_leftrighthook.png", [0, 2, 4, 5], 16, False),
        ("medium", "sheet_06_roundhousekick_illegalknee.png", [1, 4, 7, 10], 14, False),
        ("heavy", "sheet_07_kicking.png", [0, 3, 6, 9, 12], 13, False),
        ("special", "sheet_05_quadpunch.png", [0, 3, 6, 9, 12, 14], 15, False),
        ("super", "sheet_12_knees_to_uppercut.png", [0, 3, 6, 9, 12, 15], 14, False),
        ("block", "sheet_10_hit_block.png", [4, 5, 6], 10, True),
        ("hit", "sheet_10_hit_block.png", [0, 1, 2, 3], 14, False),
        ("ko", "sheet_08_fall_getup.png", [1, 4, 7, 10], 10, False),
    ]

    cache = {}
    fw, fh, anchor_y = 96, 96, 92
    # Consistent scale measured from idle cell 0 so Striker doesn't pop in size when crouching/falling
    idle_im = Image.open(TEMPLATE_DIR / "sheet_01_idle_walk.png").convert("RGBA")
    idle_arr = np.array(idle_im)
    cw, ch = idle_im.width // 4, idle_im.height // 4
    c0_arr = remove_white_bg_flood_fill(idle_arr[:ch, :cw])
    c0_im = Image.fromarray(c0_arr)
    c0_bbox = c0_im.getbbox()
    ref_h = max(1, c0_bbox[3] - c0_bbox[1])
    norm_scale = 82.0 / ref_h  # fits idle nicely at ~82px tall inside 96x96

    def get_cell(fname, idx):
        if fname not in cache:
            im = Image.open(TEMPLATE_DIR / fname).convert("RGBA")
            cache[fname] = (np.array(im), im.width // 4, im.height // 4)
        arr, cell_w, cell_h = cache[fname]
        r, c = idx // 4, idx % 4
        sub = arr[r * cell_h : (r + 1) * cell_h, c * cell_w : (c + 1) * cell_w]
        clean = remove_white_bg_flood_fill(sub)
        im_clean = Image.fromarray(clean)
        bbox = im_clean.getbbox()
        if not bbox:
            return Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        crop = im_clean.crop(bbox)
        nw = max(1, round(crop.width * norm_scale))
        nh = max(1, round(crop.height * norm_scale))
        # Clamp if wide kick/fall exceeds cell width
        if nw > fw - 4:
            k = (fw - 4) / nw
            nw = fw - 4
            nh = max(1, round(nh * k))
        if nh > anchor_y - 2:
            k = (anchor_y - 2) / nh
            nh = anchor_y - 2
            nw = max(1, round(nw * k))
        res = crop.resize((nw, nh), Image.Resampling.NEAREST)
        r_arr = np.array(res)
        rm = r_arr[:, :, 3] >= 128
        r_arr[:, :, 3] = np.where(rm, 255, 0).astype(np.uint8)
        r_arr[~rm, :3] = 0
        cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        cell.paste(Image.fromarray(r_arr), ((fw - nw) // 2, max(0, anchor_y - nh)))
        return cell

    anim_rows = []
    for name, fname, indices, fps, loop in spec:
        frames = [get_cell(fname, i) for i in indices]
        anim_rows.append((name, frames, fps, loop))

    # Portrait from idle frame 0 high-res crop for super crisp face/hair
    portrait_im = make_portrait(c0_im)
    pack_sheet(SPRITES_ROOT / "striker", fw, fh, anchor_y, 1.58, anim_rows, portrait_im)


def load_folder_frames(folder, flip_x=False):
    paths = sorted(folder.glob("*.png"), key=natural_key)
    frames = []
    for p in paths:
        im = Image.open(p).convert("RGBA")
        if flip_x:
            im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        arr = np.array(im)
        m = arr[:, :, 3] >= 128
        arr[:, :, 3] = np.where(m, 255, 0).astype(np.uint8)
        arr[~m, :3] = 0
        frames.append(Image.fromarray(arr))
    return frames


def build_brawler():
    fw, fh, anchor_y = 96, 63, 63
    idle = load_folder_frames(BRAWLER_SRC / "Idle")
    walk = load_folder_frames(BRAWLER_SRC / "Walk")
    jump = load_folder_frames(BRAWLER_SRC / "Jump")
    jump_kick = load_folder_frames(BRAWLER_SRC / "Jump_kick")
    jab = load_folder_frames(BRAWLER_SRC / "Jab")
    punch = load_folder_frames(BRAWLER_SRC / "Punch")
    kick = load_folder_frames(BRAWLER_SRC / "Kick")
    dive_kick = load_folder_frames(BRAWLER_SRC / "Dive_kick")
    hurt = load_folder_frames(BRAWLER_SRC / "Hurt")

    anim_rows = [
        ("idle", idle, 8, True),
        ("walk", walk, 13, True),
        ("walkBack", list(reversed(walk)), 11, True),
        ("jump", jump, 10, False),
        ("air", jump_kick, 12, False),
        ("crouch", [jump[0]], 6, True),
        ("light", jab, 14, False),
        ("medium", punch, 13, False),
        ("heavy", kick, 13, False),
        ("special", dive_kick, 14, False),
        ("super", kick[:3] + dive_kick[:3], 15, False),
        ("block", [hurt[0], idle[0]], 8, True),
        ("hit", hurt, 10, False),
        ("ko", hurt, 8, False),
    ]
    portrait_im = make_portrait(idle[0])
    pack_sheet(SPRITES_ROOT / "brawler", fw, fh, anchor_y, 2.75, anim_rows, portrait_im)


def build_punk():
    fw, fh, anchor_y = 96, 63, 63
    # Enemy-Punk faces LEFT in source PNGs -> flip horizontally so he faces RIGHT natively!
    idle = load_folder_frames(PUNK_SRC / "Idle", flip_x=True)
    walk = load_folder_frames(PUNK_SRC / "Walk", flip_x=True)
    punch = load_folder_frames(PUNK_SRC / "Punch", flip_x=True)
    hurt = load_folder_frames(PUNK_SRC / "Hurt", flip_x=True)

    anim_rows = [
        ("idle", idle, 8, True),
        ("walk", walk, 10, True),
        ("walkBack", list(reversed(walk)), 9, True),
        ("jump", walk[1:3], 8, False),
        ("crouch", [hurt[0]], 6, True),
        ("light", punch, 14, False),
        ("medium", punch, 12, False),
        ("heavy", punch, 10, False),
        ("special", punch, 14, False),
        ("super", punch, 15, False),
        ("block", hurt[:2], 8, True),
        ("hit", hurt, 11, False),
        ("ko", hurt, 8, False),
    ]
    portrait_im = make_portrait(idle[0])
    pack_sheet(SPRITES_ROOT / "punk", fw, fh, anchor_y, 2.68, anim_rows, portrait_im)


def main():
    build_striker()
    build_brawler()
    build_punk()


if __name__ == "__main__":
    main()
