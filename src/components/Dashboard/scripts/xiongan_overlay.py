"""Build a documented three-county display region, not an official planning boundary."""

import copy
import datetime
import json
from pathlib import Path

from shapely import make_valid, union_all
from shapely.geometry import mapping, shape

COUNTIES = {130629, 130632, 130638}
CODE = 133100


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"),
                               indent=2 if path.name == "manifest.json" else None), encoding="utf-8")


def apply_xiongan_overlay(root, manifest):
    baoding = read(root / "130600.json")
    source_path = root.parent / "overrides" / "xiongan-counties.json"
    source_features = [f for f in baoding["features"] if f["properties"].get("adcode") in COUNTIES]
    if len(source_features) == 3:
        source = {"type": "FeatureCollection", "features": source_features}
    else:
        source = read(source_path)
    if {f["properties"]["adcode"] for f in source["features"]} != COUNTIES:
        raise ValueError("Xiongan overlay needs all three source county boundaries")

    xiongan = copy.deepcopy(source)
    for index, feature in enumerate(xiongan["features"]):
        feature["properties"].update(parent={"adcode": CODE}, acroutes=[100000, 130000, CODE], subFeatureIndex=index)
    remaining = [f for f in baoding["features"] if f["properties"].get("adcode") not in COUNTIES]
    if not remaining:
        raise ValueError("Baoding boundary must retain its other counties")
    xiongan_shape = union_all([make_valid(shape(f["geometry"])) for f in xiongan["features"]])
    baoding_shape = union_all([make_valid(shape(f["geometry"])) for f in remaining])
    if xiongan_shape.intersection(baoding_shape).area > 1e-10:
        raise ValueError("Source county boundaries overlap; inspect before generating an overlay")

    hebei = read(root / "130000.json")
    hebei["features"] = [f for f in hebei["features"] if f["properties"].get("adcode") != CODE]
    for feature in hebei["features"]:
        if feature["properties"].get("adcode") == 130600:
            feature["geometry"] = mapping(baoding_shape)
            point = baoding_shape.representative_point()
            feature["properties"].update(childrenNum=len(remaining), centroid=[point.x, point.y])
    point = xiongan_shape.representative_point()
    hebei["features"].append({
        "type": "Feature",
        "properties": {
            "adcode": CODE, "name": "雄安新区", "level": "city",
            "parent": {"adcode": 130000}, "acroutes": [100000, 130000],
            "childrenNum": 3, "center": [point.x, point.y], "centroid": [point.x, point.y],
            "subFeatureIndex": len(hebei["features"]),
            "boundaryScope": "three-county-display", "sourceAdcodes": sorted(COUNTIES)
        },
        "geometry": mapping(xiongan_shape)
    })
    baoding["features"] = remaining
    for index, feature in enumerate(remaining):
        feature["properties"]["subFeatureIndex"] = index
    national = read(root / "100000.json")
    for feature in national["features"]:
        if feature["properties"].get("adcode") == 130000:
            feature["properties"]["childrenNum"] = len(hebei["features"])

    manifest["maps"][str(CODE)] = {
        "adcode": CODE, "name": "雄安新区", "level": "city", "parent": 130000,
        "boundaryNote": "三县展示范围（非完整规划范围）"
    }
    manifest.setdefault("overlays", {})[str(CODE)] = {
        "name": "雄安新区", "scope": "three-county-display", "sourceAdcodes": sorted(COUNTIES),
        "description": "由本地容城、安新、雄县边界合并，仅为三县展示范围，不是完整规划范围；县代码沿用源快照。",
        "boundarySource": "https://geo.datav.aliyun.com/areas_v3/bound/130600_full.json",
        "codeSource": "https://www.xiongan.gov.cn/2023-11/01/c_1212295926.htm",
        "scopeSource": "https://www.xiongan.gov.cn/dmxa/"
    }
    # All geometry validation happens before writing any generated maps.
    write(source_path, source)
    write(root / "133100.json", xiongan)
    write(root / "130600.json", baoding)
    write(root / "130000.json", hebei)
    write(root / "100000.json", national)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "assets" / "maps"
    manifest = read(root / "manifest.json")
    apply_xiongan_overlay(root, manifest)
    manifest["overlayUpdatedAt"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    write(root / "manifest.json", manifest)
    print("Xiongan three-county display boundary generated; Baoding overlap removed")
