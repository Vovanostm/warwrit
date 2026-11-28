#!/usr/bin/env python3
"""Pack approved transparent sprite sheets into runtime frames and geometry."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

PADDING = 4


def prepare(sheet, region, pivot, body_height, foreground=None):
    cell = sheet.crop(region)
    alpha = cell.getchannel("A")
    if foreground:
        mask = alpha.point(lambda value: 255 if value > 24 else 0)
        point = (foreground[0] - region[0], foreground[1] - region[1])
        if mask.getpixel(point) != 255:
            raise ValueError("foreground sample must be on the main figure")
        ImageDraw.floodfill(mask, point, 128)
        selected = mask.point(lambda value: 255 if value == 128 else 0)
        alpha = ImageChops.multiply(alpha, selected.filter(ImageFilter.MaxFilter(3)))
        cell.putalpha(alpha)
    bounds = alpha.point(lambda value: 255 if value > 24 else 0).getbbox()
    if not bounds:
        raise ValueError("empty sprite cell")
    left, top, right, bottom = bounds
    if min(left, top, cell.width - right, cell.height - bottom) < 1:
        raise ValueError("sprite touches its cell boundary")
    foot_x = pivot[0] - region[0] - left
    foot_y = pivot[1] - region[1] - top
    width, height = right - left, bottom - top
    if not (0 <= foot_x <= width and height * 0.85 <= foot_y <= height + 2):
        raise ValueError("boot pivot must lie near the bottom of the sprite")
    if not (0 < body_height <= cell.height):
        raise ValueError("body height must be measured in source pixels")
    frame = Image.new("RGBA", (width + PADDING * 2, height + PADDING * 2))
    frame.paste(cell.crop(bounds), (PADDING, PADDING))
    geometry = dict(
        width=frame.width, height=frame.height, bodyHeight=body_height,
        footX=foot_x + PADDING, footY=foot_y + PADDING,
        visibleBounds=[PADDING, PADDING, width, height],
    )
    return frame, geometry


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    options = parser.parse_args()
    manifest = options.manifest
    output = manifest.parent
    frames_dir = output / "frames"
    definitions = json.loads(manifest.read_text())
    packed = {}

    for filename, group in definitions.items():
        with Image.open(output / "sources" / filename) as image:
            if "A" not in image.getbands() or image.getchannel("A").getextrema()[0] != 0:
                raise ValueError(f"{filename}: source sheet needs transparent pixels")
            sheet = image.convert("RGBA")
        for name, (region, pivot, body_height, *foreground) in group.items():
            if name in packed or not name.replace("-", "").isalnum():
                raise ValueError(f"invalid or repeated frame name: {name}")
            x0, y0, x1, y1 = region
            if not (0 <= x0 < x1 <= sheet.width and 0 <= y0 < y1 <= sheet.height):
                raise ValueError(f"{name}: cell outside source sheet")
            try:
                packed[name] = prepare(sheet, region, pivot, body_height, *foreground)
            except ValueError as error:
                raise ValueError(f"{name}: {error}") from error

    frames_dir.mkdir(exist_ok=True)
    geometry = {}
    for name, (frame, measurements) in sorted(packed.items()):
        frame.save(frames_dir / f"{name}.webp", lossless=True, method=6)
        geometry[name] = measurements
    (output / "geometry.json").write_text(json.dumps(geometry, indent=2) + "\n")
    print(f"Packed {len(geometry)} frames from {len(definitions)} sheets.")


if __name__ == "__main__":
    main()
