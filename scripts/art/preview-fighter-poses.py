#!/usr/bin/env python3
"""Render a common-scale contact sheet from packed fighter frames."""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


BODY_HEIGHT_PX = 192
MARGIN = 20
GAP = 12
LABEL_HEIGHT = 28
PREVIEW_COLUMNS = 4
ROW_GAP = 12
BACKGROUND = (242, 239, 232, 255)
INK = (45, 42, 38, 255)
BASELINE = (117, 104, 88, 255)


def load_font(size):
    for candidate in (
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ):
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def pose_order(name, prefix):
    pose = name[len(prefix):]
    if pose == "ready":
        return (0, pose)
    if pose in {"windup", "strike", "recover", "draw", "release"}:
        return (1, ["windup", "draw", "strike", "release", "recover"].index(pose), pose)
    if pose in {"stride-a", "stride-b"}:
        return (2, pose)
    if pose in {"guard", "hit", "evade"}:
        return (3, ["guard", "hit", "evade"].index(pose), pose)
    if pose == "rally":
        return (4, pose)
    if pose == "fall":
        return (6, pose)
    if pose.endswith("-windup"):
        return (5, pose[:-7], 0)
    if pose.endswith("-strike"):
        return (5, pose[:-7], 1)
    return (5, pose)


def main():
    if len(sys.argv) != 5:
        raise SystemExit(
            "usage: preview-fighter-poses.py GEOMETRY.json SKIN WEAPON OUTPUT.png"
        )

    geometry_path = Path(sys.argv[1])
    skin, weapon = sys.argv[2:4]
    output_path = Path(sys.argv[4])
    frames_dir = geometry_path.parent / "frames"
    prefix = f"{skin}-{weapon}-"

    geometry = json.loads(geometry_path.read_text())
    names = sorted(
        (name for name in geometry if name.startswith(prefix)),
        key=lambda name: pose_order(name, prefix),
    )
    if not names:
        raise SystemExit(f"no frames found for {skin}-{weapon}")

    sprites = []
    for name in names:
        metadata = geometry[name]
        frame_path = frames_dir / f"{name}.webp"
        if not frame_path.is_file():
            raise SystemExit(f"missing packed frame: {frame_path}")
        frame = Image.open(frame_path).convert("RGBA")
        if frame.size != (metadata["width"], metadata["height"]):
            raise SystemExit(
                f"{name}: frame size {frame.size} disagrees with geometry "
                f"{metadata['width']}x{metadata['height']}"
            )
        scale = BODY_HEIGHT_PX / metadata["bodyHeight"]
        size = (max(1, round(frame.width * scale)), max(1, round(frame.height * scale)))
        frame = frame.resize(size, Image.Resampling.LANCZOS)
        pivot = (
            round(metadata["footX"] * scale),
            round(metadata["footY"] * scale),
        )
        sprites.append((name, frame, pivot))

    # Reserve a common box around each pivot so wide weapons and fallen poses fit.
    common_left = max(pivot[0] for _, _, pivot in sprites)
    common_right = max(frame.width - pivot[0] for _, frame, pivot in sprites)
    common_above = max(pivot[1] for _, _, pivot in sprites)
    common_below = max(frame.height - pivot[1] for _, frame, pivot in sprites)
    cell_width = common_left + common_right
    columns = min(PREVIEW_COLUMNS, len(sprites))
    rows = (len(sprites) + columns - 1) // columns
    sheet_width = MARGIN * 2 + columns * cell_width + (columns - 1) * GAP
    row_height = LABEL_HEIGHT + common_above + common_below + MARGIN
    sheet_height = rows * row_height + (rows - 1) * ROW_GAP

    sheet = Image.new("RGBA", (sheet_width, sheet_height), BACKGROUND)
    draw = ImageDraw.Draw(sheet)
    label_font = load_font(13)
    for index, (name, frame, pivot) in enumerate(sprites):
        row, column = divmod(index, columns)
        row_y = row * (row_height + ROW_GAP)
        baseline_y = row_y + LABEL_HEIGHT + common_above
        cell_x = MARGIN + column * (cell_width + GAP)
        frame_x = cell_x + common_left - pivot[0]
        frame_y = baseline_y - pivot[1]
        sheet.alpha_composite(frame, (frame_x, frame_y))
        draw.text((cell_x, row_y + 7), name[len(prefix):], fill=INK, font=label_font)
    for row in range(rows):
        baseline_y = row * (row_height + ROW_GAP) + LABEL_HEIGHT + common_above
        draw.line((MARGIN, baseline_y, sheet_width - MARGIN, baseline_y), fill=BASELINE, width=1)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output_path)
    print(f"Wrote {output_path} ({sheet_width}x{sheet_height}, body height {BODY_HEIGHT_PX}px)")


if __name__ == "__main__":
    main()
