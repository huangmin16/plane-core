import json
from pathlib import Path
import shutil
import tempfile
import unittest

from shapely.geometry import shape
from xiongan_overlay import apply_xiongan_overlay, read, COUNTIES


class XionganOverlayTest(unittest.TestCase):
    def test_geometry_and_repeated_refresh(self):
        source = Path(__file__).resolve().parents[1] / "assets"
        with tempfile.TemporaryDirectory() as temporary:
            assets = Path(temporary)
            root = assets / "maps"
            root.mkdir()
            for filename in ("100000.json", "130000.json", "130600.json", "manifest.json"):
                shutil.copyfile(source / "maps" / filename, root / filename)
            shutil.copytree(source / "overrides", assets / "overrides")
            manifest = read(root / "manifest.json")
            # Simulate a refreshed original Baoding download containing the three counties.
            baoding = read(root / "130600.json")
            baoding["features"].extend(read(assets / "overrides" / "xiongan-counties.json")["features"])
            (root / "130600.json").write_text(json.dumps(baoding), encoding="utf-8")
            apply_xiongan_overlay(root, manifest)
            first = {p.name: p.read_bytes() for p in root.glob("*.json")}
            apply_xiongan_overlay(root, manifest)
            self.assertEqual(first, {p.name: p.read_bytes() for p in root.glob("*.json")})
            hebei = read(root / "130000.json")
            features = {f["properties"]["adcode"]: f for f in hebei["features"]}
            xiongan = shape(features[133100]["geometry"])
            baoding = shape(features[130600]["geometry"])
            self.assertTrue(xiongan.is_valid)
            self.assertTrue(baoding.is_valid)
            self.assertGreater(xiongan.area, 0)
            self.assertLess(xiongan.intersection(baoding).area, 1e-10)
            self.assertEqual(len(hebei["features"]), 12)
            self.assertEqual({f["properties"]["adcode"] for f in read(root / "133100.json")["features"]}, COUNTIES)
            self.assertFalse(COUNTIES.intersection(f["properties"]["adcode"] for f in read(root / "130600.json")["features"]))


if __name__ == "__main__":
    unittest.main()
