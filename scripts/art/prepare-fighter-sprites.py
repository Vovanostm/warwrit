#!/usr/bin/env python3
"""Pack approved transparent sprite sheets into runtime frames and geometry."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

PADDING = 4
ATTACK_COLUMNS = {
    "sword-shield": ("ready", "windup", "strike"),
    "spear": ("ready", "windup", "strike"),
    "bow": ("ready", "draw", "release"),
    "raider": ("ready", "windup", "strike"),
    "great-weapon": ("ready", "windup", "strike"),
    "fists": ("ready", "windup", "strike"),
}


def visible_mask(alpha):
    return alpha.point(lambda value: 255 if value > 24 else 0)


def grid_lines(size, count, interior):
    if interior is None:
        return [index * size // count for index in range(count + 1)]
    if len(interior) != count - 1 or sorted(set(interior)) != interior or not all(
        0 < line < size for line in interior
    ):
        raise ValueError("interior grid lines must be distinct, sorted, and inside the sheet")
    return [0, *interior, size]


def grid_draft(sheet, x_lines, y_lines, body_height, names=None):
    cells = {}
    columns = len(x_lines[0]) - 1
    for row, (top, bottom) in enumerate(zip(y_lines, y_lines[1:])):
        row_lines = x_lines[row]
        for column, (left, right) in enumerate(zip(row_lines, row_lines[1:])):
            name = names[row * columns + column] if names else f"row-{row + 1}-column-{column + 1}"
            if name == "-":
                continue
            region = (left, top, right, bottom)
            x, y, _, _ = region
            cell = sheet.crop(region)
            mask = visible_mask(cell.getchannel("A"))
            bounds = mask.getbbox()
            if not bounds:
                raise ValueError(f"{name}: expected one visible sprite")
            _, body_top, _, body_bottom = bounds
            boots = mask.crop((
                0, body_bottom - max(1, (body_bottom - body_top) // 8), cell.width, body_bottom,
            ))
            boot_left, _, boot_right, _ = boots.getbbox()
            pivot = (x + (boot_left + boot_right) // 2, y + body_bottom)
            try:
                prepare(sheet, region, pivot, body_height)
            except ValueError as error:
                raise ValueError(f"{name}: {error}; adjust its crop manually") from error
            cells[name] = [region, pivot, body_height]
    return cells


def transparent_sheet(path):
    with Image.open(path) as image:
        if "A" not in image.getbands() or image.getchannel("A").getextrema()[0] != 0:
            raise ValueError(f"{path.name}: source sheet needs transparent pixels")
        return image.convert("RGBA")


def prepare(sheet, region, pivot, body_height, foreground=None):
    cell = sheet.crop(region)
    alpha = cell.getchannel("A")
    if foreground:
        mask = visible_mask(alpha)
        point = (foreground[0] - region[0], foreground[1] - region[1])
        if mask.getpixel(point) != 255:
            raise ValueError("foreground sample must be on the main figure")
        ImageDraw.floodfill(mask, point, 128)
        selected = mask.point(lambda value: 255 if value == 128 else 0)
        alpha = ImageChops.multiply(alpha, selected.filter(ImageFilter.MaxFilter(3)))
        cell.putalpha(alpha)
    bounds = visible_mask(alpha).getbbox()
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
    # A landscape cutout of a fallen fighter can be shorter than its upright reference.
    if not (0 < body_height <= max(sheet.size)):
        raise ValueError("standing body height must be measured in source pixels")
    frame = Image.new("RGBA", (width + PADDING * 2, height + PADDING * 2))
    frame.paste(cell.crop(bounds), (PADDING, PADDING))
    geometry = dict(
        width=frame.width, height=frame.height, bodyHeight=body_height,
        footX=foot_x + PADDING, footY=foot_y + PADDING,
        visibleBounds=[PADDING, PADDING, width, height],
    )
    return frame, geometry


def matches_frame(expected, actual):
    if expected.size != actual.size:
        return False
    alpha = expected.getchannel("A")
    if ImageChops.difference(alpha, actual.getchannel("A")).getbbox():
        return False
    delta = ImageChops.difference(expected.convert("RGB"), actual.convert("RGB"))
    transparent = alpha.point(lambda value: 255 if value == 0 else 0)
    delta.paste(0, mask=transparent)
    return delta.getbbox() is None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="verify packed output without writing")
    mode.add_argument("--suggest-grid", nargs=4, metavar=("SHEET", "COLS", "ROWS", "BODY_HEIGHT"),
                      help="print draft manifest geometry for a regular source sheet")
    naming = parser.add_mutually_exclusive_group()
    naming.add_argument("--names", nargs="+", metavar="FRAME",
                        help="name grid cells in row order; use - to skip a cell")
    naming.add_argument("--loadout-rows", nargs="+", metavar="ID",
                        help="supply a skin ID, then one weapon per three-column attack row")
    naming.add_argument("--pose-row", nargs="+", action="append", metavar="ID",
                        help="repeat for each row: skin, weapon, then one pose or - per column")
    parser.add_argument("--x-lines", nargs="+", type=int, metavar="X",
                        help="interior column boundaries in source pixels")
    parser.add_argument("--row-x-lines", nargs="+", action="append", type=int,
                        metavar="N", help="row number (starting at 1), then its column boundaries")
    parser.add_argument("--y-lines", nargs="+", type=int, metavar="Y",
                        help="interior row boundaries in source pixels")
    options = parser.parse_args()
    if (options.names or options.loadout_rows or options.pose_row or options.x_lines
            or options.row_x_lines or options.y_lines) and not options.suggest_grid:
        parser.error("grid naming and boundary options require --suggest-grid")
    manifest = options.manifest
    output = manifest.parent
    frames_dir = output / "frames"
    if options.suggest_grid:
        filename, columns, rows, body_height = options.suggest_grid
        try:
            columns, rows, body_height = map(int, (columns, rows, body_height))
            sheet = transparent_sheet(output / "sources" / filename)
            if not (0 < columns <= sheet.width and 0 < rows <= sheet.height):
                raise ValueError("grid size must fit the source sheet")
            names = options.names
            if options.loadout_rows:
                skin, *weapons = options.loadout_rows
                if columns != 3 or len(weapons) != rows or any(
                    weapon not in ATTACK_COLUMNS for weapon in weapons
                ):
                    raise ValueError("--loadout-rows needs a skin and one known weapon per three-column row")
                names = [
                    f"{skin}-{weapon}-{pose}"
                    for weapon in weapons
                    for pose in ATTACK_COLUMNS[weapon]
                ]
            if options.pose_row:
                if len(options.pose_row) != rows or any(
                    len(row) != columns + 2 or row[1] not in ATTACK_COLUMNS
                    for row in options.pose_row
                ):
                    raise ValueError("--pose-row needs a skin, a known weapon and one pose per column, for every row")
                names = [
                    f"{skin}-{weapon}-{pose}" if pose != "-" else "-"
                    for skin, weapon, *poses in options.pose_row
                    for pose in poses
                ]
            if names:
                if len(names) != columns * rows:
                    raise ValueError("--names needs one entry per cell")
                frames = [name for name in names if name != "-"]
                if not frames or len(frames) != len(set(frames)):
                    raise ValueError("grid names must be distinct and include at least one frame")
                if not all(name.replace("-", "").isalnum() for name in frames):
                    raise ValueError("grid names accept only letters, digits and hyphens")
            default_x_lines = grid_lines(sheet.width, columns, options.x_lines)
            row_x_lines = {}
            for row, *boundaries in options.row_x_lines or []:
                if not 1 <= row <= rows or row in row_x_lines:
                    raise ValueError("--row-x-lines needs distinct row numbers within the sheet")
                row_x_lines[row] = grid_lines(sheet.width, columns, boundaries)
            draft = grid_draft(
                sheet,
                [row_x_lines.get(row, default_x_lines) for row in range(1, rows + 1)],
                grid_lines(sheet.height, rows, options.y_lines),
                body_height,
                names,
            )
        except (ValueError, OSError) as error:
            parser.error(str(error))
        print(json.dumps({filename: draft}, indent=2))
        return

    definitions = json.loads(manifest.read_text())
    packed = {}

    for filename, group in definitions.items():
        sheet = transparent_sheet(output / "sources" / filename)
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

    geometry = {name: packed[name][1] for name in sorted(packed)}
    geometry_path = output / "geometry.json"
    if options.check:
        if not geometry_path.is_file() or json.loads(geometry_path.read_text()) != geometry:
            parser.exit(1, "Packed geometry is out of date. Run the packer without --check.\n")
        expected = {f"{name}.webp" for name in packed}
        actual = {path.name for path in frames_dir.glob("*.webp")}
        if expected != actual:
            parser.exit(1, f"Missing frames: {sorted(expected - actual)}. "
                           f"Unexpected frames: {sorted(actual - expected)}.\n")
        for name, (frame, _) in packed.items():
            with Image.open(frames_dir / f"{name}.webp") as image:
                if not matches_frame(frame, image.convert("RGBA")):
                    parser.exit(1, f"{name}: packed frame is out of date.\n")
        print(f"Checked {len(geometry)} frames from {len(definitions)} sheets.")
        return

    frames_dir.mkdir(exist_ok=True)
    for name, (frame, _) in packed.items():
        path = frames_dir / f"{name}.webp"
        if path.is_file():
            try:
                with Image.open(path) as image:
                    if matches_frame(frame, image.convert("RGBA")):
                        continue
            except OSError:
                # Rebuild a damaged output from the validated source.
                pass
        frame.save(path, lossless=True, method=6)
    entries = [
        f"  {json.dumps(name)}: {{\n"
        + ",\n".join(f"    {json.dumps(key)}: {json.dumps(value)}" for key, value in frame.items())
        + "\n  }"
        for name, frame in geometry.items()
    ]
    geometry_path.write_text("{\n" + ",\n".join(entries) + "\n}\n")
    print(f"Packed {len(geometry)} frames from {len(definitions)} sheets.")


if __name__ == "__main__":
    main()
