#!/usr/bin/env python3
"""Pack approved transparent sprite sheets into runtime frames and geometry."""
import argparse
import json
import os
from pathlib import Path
import tempfile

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


def draft_pivot(mask):
    """Estimate two boot centres even when the far sole is higher in perspective."""
    bounds = mask.getbbox()
    if not bounds:
        raise ValueError("expected one visible sprite")
    _, top, _, bottom = bounds
    band_top = bottom - max(1, (bottom - top) // 4)
    band = mask.crop((0, band_top, mask.width, bottom))
    columns, _ = band.getprojection()
    spans = []
    start = None
    for x, occupied in enumerate([*columns, 0]):
        if occupied and start is None:
            start = x
        elif not occupied and start is not None:
            span = band.crop((start, 0, x, band.height))
            area = span.histogram()[255]
            spans.append((area, (start + x) // 2, span.getbbox()[3]))
            start = None
    # Ignore tiny detached marks. Overlapping feet form one support.
    spans.sort(reverse=True)
    supports = [s for s in spans[:2] if s[0] * 10 >= spans[0][0]]
    return (sum(s[1] for s in supports) // len(supports),
            band_top + max(s[2] for s in supports))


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
            try:
                px, py = draft_pivot(mask)
                pivot = (x + px, y + py)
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


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def load_json(path):
    return json.loads(path.read_text(), object_pairs_hook=unique_object)


def validate_definitions(definitions, output):
    if not isinstance(definitions, dict):
        raise ValueError("manifest must be a JSON object")
    packed = {}
    for filename, group in definitions.items():
        if (not isinstance(filename, str) or Path(filename).name != filename
                or not isinstance(group, dict)):
            raise ValueError("each sheet must map a filename to a frame object")
        sheet = transparent_sheet(output / "sources" / filename)
        for name, definition in group.items():
            if (not isinstance(name, str) or name in packed
                    or not name.replace("-", "").isalnum()):
                raise ValueError(f"invalid or repeated frame name: {name}")
            try:
                region, pivot, body_height, *foreground = definition
                if (len(region) != 4 or len(pivot) != 2
                        or any(type(value) is not int for value in (*region, *pivot))
                        or type(body_height) is not int
                        or len(foreground) > 1
                        or (foreground and (len(foreground[0]) != 2
                                            or any(type(value) is not int for value in foreground[0])))):
                    raise ValueError("crop, pivot, body height and foreground coordinates must be integers")
                x0, y0, x1, y1 = region
                if not (0 <= x0 < x1 <= sheet.width and 0 <= y0 < y1 <= sheet.height):
                    raise ValueError(f"{name}: cell outside source sheet")
                packed[name] = prepare(sheet, region, pivot, body_height, *foreground)
            except (ValueError, TypeError, IndexError) as error:
                if str(error).startswith(f"{name}:"):
                    raise
                raise ValueError(f"{name}: {error}") from error
    return packed


def render_manifest(definitions):
    sheets = []
    for filename, group in definitions.items():
        frames = [
            f"    {json.dumps(name)}: {json.dumps(definition)}"
            for name, definition in group.items()
        ]
        sheets.append(f"  {json.dumps(filename)}: {{\n" + ",\n".join(frames) + "\n  }")
    return "{\n" + ",\n".join(sheets) + "\n}\n"


def import_drafts(manifest, draft_paths, output):
    definitions = load_json(manifest)
    if not isinstance(definitions, dict):
        raise ValueError("manifest must be a JSON object")
    if any(not isinstance(group, dict) for group in definitions.values()):
        raise ValueError("each manifest sheet must contain a frame object")
    merged = {filename: dict(group) for filename, group in definitions.items()}
    imported_sheets = set()
    for path in draft_paths:
        draft = load_json(path)
        if not isinstance(draft, dict) or not draft:
            raise ValueError(f"{path}: draft must contain at least one sheet")
        for filename, group in draft.items():
            if not isinstance(filename, str) or not isinstance(group, dict) or not group:
                raise ValueError(f"{path}: each draft sheet must contain frames")
            if filename in imported_sheets:
                raise ValueError(f"{path}: duplicate draft sheet: {filename}")
            imported_sheets.add(filename)
            existing = merged.setdefault(filename, {})
            for name, definition in group.items():
                if name in existing:
                    if existing[name] != definition:
                        raise ValueError(f"{name}: conflicts with existing frame definition")
                    continue
                existing[name] = definition

    # Validate every crop, including existing entries and every imported draft,
    # before publishing the manifest. This also catches repeated frame IDs.
    validate_definitions(merged, output)
    if merged == definitions:
        print(f"Imported drafts into {manifest}; manifest already matches.")
        return
    updated = render_manifest(merged)

    temporary = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=manifest.parent,
            prefix=f".{manifest.name}.", suffix=".tmp", delete=False,
        ) as handle:
            temporary = Path(handle.name)
            handle.write(updated)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, manifest)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
    print(f"Imported drafts into {manifest}.")


def queue_slots(queue, skin, weapon):
    if not isinstance(queue, dict) or queue.get("schemaVersion") != 1:
        raise ValueError("pose queue must be an object with schemaVersion 1")
    groups = queue.get("groups")
    if not isinstance(groups, list):
        raise ValueError("pose queue schemaVersion 1 needs a groups array")
    matches = []
    seen = set()
    for group in groups:
        if not isinstance(group, dict):
            raise ValueError("each pose queue group must be an object")
        fighter = group.get("fighter")
        equipment = group.get("weapon")
        if (not isinstance(fighter, dict) or not isinstance(fighter.get("id"), str)
                or not isinstance(fighter.get("name"), str)
                or not isinstance(equipment, dict) or not isinstance(equipment.get("id"), str)
                or not isinstance(equipment.get("name"), str)):
            raise ValueError("each pose queue group needs fighter and weapon IDs and names")
        frames = group.get("missingFrames")
        if not isinstance(frames, list):
            raise ValueError("each pose queue group needs a missingFrames array")
        group_key = fighter["id"], equipment["id"]
        if group_key in seen:
            raise ValueError(f"duplicate queue group for skin {fighter['id']} and weapon {equipment['id']}")
        seen.add(group_key)
        frame_ids = set()
        for frame in frames:
            if (not isinstance(frame, dict) or not isinstance(frame.get("id"), str)
                    or not isinstance(frame.get("fileName"), str)
                    or not isinstance(frame.get("uses"), list) or not frame["uses"]):
                raise ValueError("each missing frame needs id, fileName and non-empty uses")
            if not frame["id"].replace("-", "").isalnum():
                raise ValueError(f"unsafe runtime frame ID in queue: {frame['id']!r}")
            if frame["id"] in frame_ids:
                raise ValueError(f"duplicate frame ID in queue group: {frame['id']}")
            if frame["fileName"] != f"{frame['id']}.webp":
                raise ValueError(f"{frame['id']}: fileName must be the runtime ID with a .webp suffix")
            frame_ids.add(frame["id"])
            uses = frame["uses"]
            if any(not isinstance(use, dict) or not isinstance(use.get("action"), str)
                   or not isinstance(use.get("pose"), str)
                   or ("technique" in use and not isinstance(use["technique"], str)) for use in uses):
                raise ValueError(f"{frame['id']}: each use needs action, pose and optional technique")
        if group_key == (skin, weapon):
            matches.append(group)

    if len(matches) == 1:
        return matches[0]

    known_skins = sorted({group["fighter"]["id"] for group in groups
                          if isinstance(group, dict) and isinstance(group.get("fighter"), dict)
                          and isinstance(group["fighter"].get("id"), str)})
    known_weapons = sorted({group["weapon"]["id"] for group in groups
                            if isinstance(group, dict) and isinstance(group.get("weapon"), dict)
                            and isinstance(group["weapon"].get("id"), str)})
    if skin not in known_skins:
        raise ValueError(f"skin ID {skin!r} is not present in this queue; queued skin IDs: {known_skins}")
    if weapon not in known_weapons:
        raise ValueError(f"weapon ID {weapon!r} is not present in this queue; queued weapon IDs: {known_weapons}")
    raise ValueError(
        f"no queued frames for skin {skin!r} with weapon {weapon!r}; the kit may be complete, "
        "or that pair may not be present in this queue"
    )


def use_description(use):
    action = use["action"].replace("-", " ")
    pose = use["pose"].replace("-", " ")
    description = f"{action}: {pose} phase"
    if "technique" in use:
        description += f"; dedicated {use['technique'].replace('-', ' ')} technique"
    return description


def resolve_pose_reference(manifest, skin, weapon, *, ready_only=False):
    definitions = load_json(manifest)
    if not isinstance(definitions, dict):
        raise ValueError("frame manifest must be a JSON object")
    frames = {}
    for sheet in definitions.values():
        if isinstance(sheet, dict):
            frames.update(sheet)

    prefixes = [f"{skin}-{weapon}-"]
    if skin.startswith("B"):
        prefixes.append(f"{skin}-natural-")
    candidates = [f"{prefixes[0]}ready"]
    candidates.extend(f"{prefix}ready" for prefix in prefixes[1:])
    candidates.extend(
        f"{prefix}{pose}"
        for prefix in prefixes
        for pose in ("windup", "strike", "recover")
    )
    frames_dir = manifest.parent / "frames"
    for frame_id in candidates:
        path = frames_dir / f"{frame_id}.webp"
        if frame_id in frames and path.is_file():
            return {
                "status": "resolved",
                "frameId": frame_id,
                "referenced_image_paths": [str(path.resolve())],
                "instruction": "Attach this existing same-kit packed frame as the identity and style reference.",
            }

    if ready_only:
        for frame_id in sorted(frames):
            if not frame_id.startswith(f"{skin}-") or not frame_id.endswith("-ready"):
                continue
            path = frames_dir / f"{frame_id}.webp"
            if path.is_file():
                return {
                    "status": "resolved",
                    "frameId": frame_id,
                    "referenced_image_paths": [str(path.resolve())],
                    "instruction": (
                        "Attach this same-fighter ready stance as an identity-only reference. "
                        "Supply an approved manual reference for the target equipment if needed. "
                        "Draw the fighter in a standing ready stance with the target equipment."
                    ),
                }

    return {
        "status": "manual-reference-required",
        "frameId": None,
        "referenced_image_paths": [],
        "instruction": (
            "No same-kit ready or base attack frame is both listed in this manifest and present in frames/. "
            "Attach an approved original fighter reference manually; do not substitute another kit's body-height value."
        ),
    }


def pose_batches(group, skin, weapon, reference, batch_size=6):
    reference_id = reference["frameId"]
    other_kit = (reference_id and reference_id.endswith("-ready")
                 and not reference_id.startswith(f"{skin}-{weapon}-") and not skin.startswith("B"))
    batches = []
    ordinary = []

    def append_batch(slots, is_fall=False):
        if not slots:
            return
        count = len(slots)
        columns = 1 if is_fall else (count if count <= 3 else (2 if count == 4 else 3))
        rows = 1 if is_fall else (2 if count in (4, 5, 6) else 1)
        names = [slot["id"] for slot in slots]
        grid_names = [*names, *("-" for _ in range(columns * rows - count))]
        sheet = "SHEET.webp"
        names_arg = " ".join(grid_names)
        command = (
            "python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json "
            f"--suggest-grid {sheet} {columns} {rows} BODY_HEIGHT --names {names_arg}"
        )
        cell_lines = [
            f"{index}. {slot['id']} — " + "; ".join(use_description(use) for use in slot["uses"])
            for index, slot in enumerate(slots, 1)
        ]
        fall_note = (
            "One separate, wide horizontal full-body fall drawing; retain the measured standing-body scale."
            if is_fall else ""
        )
        prompt = "\n".join(filter(None, [
            f"Draw {count} isolated Warwrit fighter sprite{'s' if count != 1 else ''} for "
            f"{group['fighter']['name']} ({skin}); "
            f"keep the exact supplied fighter identity and {group['weapon']['name']} equipment in every cell.",
            "Use the attached ready drawing for identity only. Draw the specified new kit."
            if other_kit else "Match the attached fighter reference and equipment.",
            f"Grid dimensions (columns × rows): {columns} × {rows}. "
            "Leave any unused final cell transparent. Give every silhouette a clear alpha gutter "
            "of at least 4% on each side, including boots and held items. No floor shadows, "
            "labels, grid lines, scenery or checkerboard. True transparent background.",
            "Match the supplied identity, face, hair, cloth colours and silhouette in restrained "
            "graphic-novel ink with broad matte washes and soft upper-left light. "
            "Keep the same three-quarter camera and head size in all cells. "
            "Use one standing scale from head top to boot sole. Never enlarge a crouch to fill a cell.",
            "Match the reference creature's native facing." if skin.startswith("B")
            else "Adult human proportions. Face screen right, with a clear brow and jaw at icon size.",
            "Draw the cells in this exact left-to-right, top-to-bottom order:\n" + "\n".join(cell_lines),
            fall_note,
        ]))
        batches.append({
            "index": len(batches) + 1,
            "slotCount": count,
            "layout": {"columns": columns, "rows": rows, "bodyHeight": "measure standing body in source pixels"},
            "names": names,
            "gridNames": grid_names,
            "slots": [
                {"index": index, **slot, "description": "; ".join(
                    use_description(use) for use in slot["uses"]
                )}
                for index, slot in enumerate(slots, 1)
            ],
            "prompt": prompt,
            "suggestGridCommand": command,
        })

    for frame in group["missingFrames"]:
        slot = {"id": frame["id"], "fileName": frame["fileName"], "uses": frame["uses"]}
        if any(use["pose"] == "fall" for use in frame["uses"]):
            append_batch(ordinary)
            ordinary = []
            append_batch([slot], is_fall=True)
        else:
            ordinary.append(slot)
            if len(ordinary) == batch_size:
                append_batch(ordinary)
                ordinary = []
    append_batch(ordinary)
    return batches


def plan_poses(manifest, queue_path, skin, weapon):
    group = queue_slots(load_json(queue_path), skin, weapon)
    ready_only = [frame["id"] for frame in group["missingFrames"]] == [f"{skin}-{weapon}-ready"]
    reference = resolve_pose_reference(manifest, skin, weapon, ready_only=ready_only)
    batches = pose_batches(group, skin, weapon, reference)
    result = {
        "schemaVersion": 1,
        "selection": {"fighter": group["fighter"], "weapon": group["weapon"]},
        "reference": reference,
        "batchLimit": 6,
        "batches": batches,
        "message": (None if batches else
                    f"No missing poses for skin {skin!r} with weapon {weapon!r} in this queue."),
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="verify packed output without writing")
    mode.add_argument("--import-drafts", nargs="+", type=Path, metavar="DRAFT.json",
                      help="validate and merge reviewed --suggest-grid JSON drafts")
    mode.add_argument("--plan-poses", nargs=3, metavar=("QUEUE.json", "SKIN", "WEAPON"),
                      help="print ordered art batches for one missing-frame queue group")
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
    if options.plan_poses:
        if (options.suggest_grid or options.names or options.loadout_rows or options.pose_row
                or options.x_lines or options.row_x_lines or options.y_lines):
            parser.error("--plan-poses cannot be combined with grid options")
        queue_path, skin, weapon = options.plan_poses
        try:
            plan_poses(manifest, Path(queue_path), skin, weapon)
        except (ValueError, OSError, json.JSONDecodeError) as error:
            parser.error(str(error))
        return
    if options.import_drafts:
        if options.suggest_grid or options.names or options.loadout_rows or options.pose_row:
            parser.error("--import-drafts cannot be combined with grid options")
        try:
            import_drafts(manifest, options.import_drafts, output)
        except (ValueError, OSError, json.JSONDecodeError) as error:
            parser.error(str(error))
        return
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

    definitions = load_json(manifest)
    packed = validate_definitions(definitions, output)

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
