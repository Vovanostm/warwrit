"""Focused regressions for reviewed sprite draft import."""
import importlib.util
import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest

from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
PACKER_PATH = Path(__file__).with_name("prepare-fighter-sprites.py")
SPEC = importlib.util.spec_from_file_location("prepare_fighter_sprites", PACKER_PATH)
PACKER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PACKER)


class GridDraftTests(unittest.TestCase):
    def test_pivot_uses_both_boot_centres_and_ignores_a_detached_mark(self):
        sheet = Image.new("RGBA", (200, 120))
        draw = ImageDraw.Draw(sheet)
        draw.rectangle((125, 10, 164, 75), fill="white")
        draw.rectangle((125, 75, 134, 109), fill="white")
        draw.rectangle((155, 75, 174, 94), fill="white")
        draw.point((190, 112), fill="white")
        cells = PACKER.grid_draft(sheet, [[0, 100, 200]], [0, 120], 100, ["-", "ready"])
        self.assertEqual(cells["ready"][1], (147, 110))

    def test_single_support_and_clipped_or_empty_cells(self):
        sheet = Image.new("RGBA", (100, 120))
        with self.assertRaisesRegex(ValueError, "empty: expected one visible sprite"):
            PACKER.grid_draft(sheet, [[0, 100]], [0, 120], 100, ["empty"])
        draw = ImageDraw.Draw(sheet)
        draw.rectangle((30, 10, 69, 109), fill="white")
        cells = PACKER.grid_draft(sheet, [[0, 100]], [0, 120], 100, ["guard"])
        self.assertEqual(cells["guard"][1], (50, 110))
        draw.point((0, 40), fill="white")
        with self.assertRaisesRegex(ValueError, "guard: sprite touches"):
            PACKER.grid_draft(sheet, [[0, 100]], [0, 120], 100, ["guard"])


class ImportDraftsTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="fighter-draft-import-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.sources = self.root / "sources"
        self.sources.mkdir()
        self.frames = self.root / "frames"
        self.frames.mkdir()
        for filename in ("one.webp", "two.webp"):
            sheet = Image.new("RGBA", (100, 80), (0, 0, 0, 0))
            ImageDraw.Draw(sheet).rectangle((30, 10, 60, 70), fill=(180, 30, 20, 255))
            sheet.save(self.sources / filename)
        self.manifest = self.root / "sheets.json"
        self.manifest.write_text("{}\n")

    def draft(self, filename, frames, name="draft.json"):
        path = self.root / name
        path.write_text(json.dumps({filename: frames}))
        return path

    @staticmethod
    def frame(name, pivot=(45, 70)):
        return {name: [[0, 0, 100, 80], list(pivot), 60]}

    def test_invalid_batch_preserves_manifest_and_outputs(self):
        valid = self.draft("one.webp", self.frame("fighter-one-ready"), "valid.json")
        invalid = self.draft("two.webp", self.frame("fighter-two-ready", (45, 5)), "invalid.json")
        geometry = self.root / "geometry.json"
        geometry.write_bytes(b"existing geometry")
        frame = self.frames / "sentinel.webp"
        frame.write_bytes(b"existing frame")
        before = self.manifest.read_bytes()

        with self.assertRaises(ValueError):
            PACKER.import_drafts(self.manifest, [valid, invalid], self.root)

        self.assertEqual(self.manifest.read_bytes(), before)
        self.assertEqual(geometry.read_bytes(), b"existing geometry")
        self.assertEqual(frame.read_bytes(), b"existing frame")

    def test_duplicate_frame_ids_across_sheets_are_rejected(self):
        first = self.draft("one.webp", self.frame("shared-frame"), "first.json")
        second = self.draft("two.webp", self.frame("shared-frame"), "second.json")
        before = self.manifest.read_bytes()

        with self.assertRaisesRegex(ValueError, "repeated frame name"):
            PACKER.import_drafts(self.manifest, [first, second], self.root)

        self.assertEqual(self.manifest.read_bytes(), before)

    def test_duplicate_sheet_ids_in_batch_are_rejected(self):
        first = self.draft("one.webp", self.frame("fighter-one-ready"), "first.json")
        second = self.draft("one.webp", self.frame("fighter-one-strike"), "second.json")
        before = self.manifest.read_bytes()

        with self.assertRaisesRegex(ValueError, "duplicate draft sheet"):
            PACKER.import_drafts(self.manifest, [first, second], self.root)

        self.assertEqual(self.manifest.read_bytes(), before)

    def test_identical_retry_preserves_differently_formatted_manifest_bytes(self):
        definitions = {"one.webp": self.frame("fighter-one-ready")}
        original = json.dumps(definitions, indent=4).encode("utf-8") + b"\n"
        self.manifest.write_bytes(original)
        draft = self.draft("one.webp", self.frame("fighter-one-ready"))

        PACKER.import_drafts(self.manifest, [draft], self.root)

        self.assertEqual(self.manifest.read_bytes(), original)

    def test_existing_sheet_can_be_extended(self):
        definitions = {"one.webp": self.frame("fighter-one-ready")}
        self.manifest.write_text(json.dumps(definitions) + "\n")
        draft = self.draft("one.webp", self.frame("fighter-one-strike"))

        PACKER.import_drafts(self.manifest, [draft], self.root)

        merged = json.loads(self.manifest.read_text())
        self.assertEqual(set(merged["one.webp"]), {"fighter-one-ready", "fighter-one-strike"})

    def test_plan_poses_round_trips_queue_ids_and_separates_wide_fall(self):
        queue = {
            "schemaVersion": 1,
            "groups": [{
                "fighter": {"id": "W01", "name": "Боец в охристом кафтане"},
                "weapon": {"id": "sword-shield", "name": "Меч и щит"},
                "missingFrames": [
                    {"id": "W01-sword-shield-recover", "fileName": "W01-sword-shield-recover.webp",
                     "uses": [{"action": "attack", "pose": "recover"}]},
                    {"id": "W01-sword-shield-guard", "fileName": "W01-sword-shield-guard.webp",
                     "uses": [{"action": "defend", "pose": "guard"}]},
                    {"id": "W01-sword-shield-fall", "fileName": "W01-sword-shield-fall.webp",
                     "uses": [{"action": "fall", "pose": "fall"}]},
                    {"id": "W01-sword-shield-armor-pressure-windup",
                     "fileName": "W01-sword-shield-armor-pressure-windup.webp",
                     "uses": [{"action": "armor-pressure", "pose": "windup",
                               "technique": "armor-pressure"}]},
                ],
            }],
        }
        queue_path = self.root / "queue.json"
        queue_path.write_text(json.dumps(queue))
        printed = io.StringIO()

        with contextlib.redirect_stdout(printed):
            PACKER.plan_poses(self.manifest, queue_path, "W01", "sword-shield")

        result = json.loads(printed.getvalue())
        generated_ids = [frame["id"] for frame in queue["groups"][0]["missingFrames"]]
        planned_ids = [name for batch in result["batches"] for name in batch["names"]]
        self.assertEqual(planned_ids, generated_ids)
        self.assertEqual(result["batches"][1]["slotCount"], 1)
        self.assertEqual(result["batches"][1]["layout"]["columns"], 1)
        self.assertIn("Меч и щит", result["batches"][0]["prompt"])
        self.assertIn("dedicated armor pressure technique", result["batches"][2]["slots"][0]["description"])
        self.assertTrue(all(batch["slotCount"] <= 6 for batch in result["batches"]))
        self.assertTrue(all(
            len(batch["gridNames"]) == batch["layout"]["columns"] * batch["layout"]["rows"]
            and batch["gridNames"][:batch["slotCount"]] == batch["names"]
            for batch in result["batches"]
        ))
        self.assertEqual(result["reference"]["status"], "manual-reference-required")
        self.assertIn("head top to boot sole", result["batches"][0]["prompt"])
        self.assertIn("2 × 1", result["batches"][0]["prompt"])
        self.assertIn("screen right", result["batches"][0]["prompt"])
        self.assertNotIn("assets/art/", result["batches"][0]["prompt"])

    def test_plan_resolves_existing_ready_then_attack_reference_or_flags_absent(self):
        ready_id = "W07-great-weapon-ready"
        windup_id = "W07-great-weapon-windup"
        self.manifest.write_text(json.dumps({"source.webp": {
            ready_id: [[0, 0, 100, 80], [45, 70], 497],
            windup_id: [[0, 0, 100, 80], [45, 70], 497],
        }}))
        for frame_id in (ready_id, windup_id):
            Image.new("RGBA", (24, 48), (0, 0, 0, 255)).save(self.frames / f"{frame_id}.webp")

        reference = PACKER.resolve_pose_reference(self.manifest, "W07", "great-weapon")
        self.assertEqual(reference["frameId"], ready_id)
        self.assertEqual(reference["referenced_image_paths"], [str((self.frames / f"{ready_id}.webp").resolve())])

        self.manifest.write_text(json.dumps({"source.webp": {
            windup_id: [[0, 0, 100, 80], [45, 70], 497],
        }}))
        (self.frames / f"{ready_id}.webp").unlink()
        reference = PACKER.resolve_pose_reference(self.manifest, "W07", "great-weapon")
        self.assertEqual(reference["frameId"], windup_id)

        self.manifest.write_text("{}\n")
        (self.frames / f"{windup_id}.webp").unlink()
        reference = PACKER.resolve_pose_reference(self.manifest, "W07", "great-weapon")
        self.assertEqual(reference["status"], "manual-reference-required")
        self.assertEqual(reference["referenced_image_paths"], [])

    def test_new_ready_stance_uses_same_fighter_as_identity_reference(self):
        same_fighter = "W13-spear-ready"
        different_fighter = "W01-bow-ready"
        self.manifest.write_text(json.dumps({"source.webp": {
            frame_id: [[0, 0, 100, 80], [45, 70], 497]
            for frame_id in (same_fighter, different_fighter)
        }}))
        for frame_id in (same_fighter, different_fighter):
            Image.new("RGBA", (24, 48), (0, 0, 0, 255)).save(self.frames / f"{frame_id}.webp")

        reference = PACKER.resolve_pose_reference(self.manifest, "W13", "bow", ready_only=True)
        self.assertEqual(reference["frameId"], same_fighter)
        self.assertIn("identity-only", reference["instruction"])
        self.assertIn("manual reference for the target equipment", reference["instruction"])
        group = {"fighter": {"name": "W13"}, "weapon": {"name": "Bow"},
                 "missingFrames": [{"id": "W13-bow-ready", "fileName": "W13-bow-ready.webp",
                                    "uses": [{"action": "ready", "pose": "ready"}]}]}
        batch, = PACKER.pose_batches(group, "W13", "bow", reference)
        self.assertIn("identity only", batch["prompt"])
        self.assertNotIn("reference and equipment", batch["prompt"])

        action_reference = PACKER.resolve_pose_reference(self.manifest, "W13", "bow")
        self.assertEqual(action_reference["status"], "manual-reference-required")
        (self.frames / f"{same_fighter}.webp").unlink()
        reference = PACKER.resolve_pose_reference(self.manifest, "W13", "bow", ready_only=True)
        self.assertEqual(reference["status"], "manual-reference-required")

    def test_plan_poses_handles_no_missing_frames_and_unknown_ids(self):
        queue_path = self.root / "queue.json"
        queue_path.write_text(json.dumps({
            "schemaVersion": 1,
            "groups": [{"fighter": {"id": "W01", "name": "Fighter"},
                        "weapon": {"id": "spear", "name": "Копьё"},
                        "missingFrames": []}],
        }))
        printed = io.StringIO()
        with contextlib.redirect_stdout(printed):
            PACKER.plan_poses(self.manifest, queue_path, "W01", "spear")
        self.assertEqual(json.loads(printed.getvalue())["batches"], [])
        with self.assertRaisesRegex(ValueError, "skin ID.*not present"):
            PACKER.plan_poses(self.manifest, queue_path, "W99", "spear")
        queue_path.write_text(json.dumps({"schemaVersion": 2, "groups": []}))
        with self.assertRaisesRegex(ValueError, "schemaVersion 1"):
            PACKER.plan_poses(self.manifest, queue_path, "W01", "spear")


if __name__ == "__main__":
    unittest.main()
