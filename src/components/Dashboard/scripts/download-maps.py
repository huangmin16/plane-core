"""Refresh DataV boundaries and reapply the documented local display overlay."""

import concurrent.futures
import datetime
import json
from pathlib import Path
import time
import urllib.error
import urllib.request
from xiongan_overlay import apply_xiongan_overlay

ROOT = Path(__file__).resolve().parents[1] / "assets" / "maps"
SOURCE = "https://geo.datav.aliyun.com/areas_v3/bound/"


def download(code):
    target = ROOT / f"{code}.json"
    if target.exists():
        return json.loads(target.read_text(encoding="utf-8"))
    for suffix in ("_full", ""):
        for attempt in range(3):
            try:
                with urllib.request.urlopen(f"{SOURCE}{code}{suffix}.json", timeout=45) as response:
                    data = json.load(response)
                if data.get("type") != "FeatureCollection" or not data.get("features"):
                    raise ValueError(f"Invalid GeoJSON: {code}")
                target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                return data
            except urllib.error.HTTPError as error:
                if error.code == 404:
                    break
                if attempt == 2:
                    raise
                time.sleep(attempt + 1)
            except (OSError, ValueError):
                if attempt == 2:
                    raise
                time.sleep(attempt + 1)
    raise RuntimeError(f"No boundary available for {code}")


def children(data, level):
    return [f["properties"] for f in data["features"] if f["properties"].get("level") == level]


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    national = download(100000)
    provinces = children(national, "province")
    maps = {"100000": {"adcode": 100000, "name": "全国", "level": "china", "parent": None}}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        province_maps = list(pool.map(download, [p["adcode"] for p in provinces]))
        cities = []
        for province, data in zip(provinces, province_maps):
            code = province["adcode"]
            maps[str(code)] = {"adcode": code, "name": province["name"], "level": "province", "parent": 100000}
            for city in children(data, "city"):
                # Generated locally: DataV does not publish a 133100 boundary.
                if city["adcode"] == 133100:
                    continue
                cities.append(city)
                maps[str(city["adcode"])] = {"adcode": city["adcode"], "name": city["name"], "level": "city", "parent": code}
        for city, _data in zip(cities, pool.map(download, [c["adcode"] for c in cities])):
            print(f"Downloaded {city['adcode']}", flush=True)
    manifest = {"source": SOURCE, "downloadedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(), "maps": maps}
    apply_xiongan_overlay(ROOT, manifest)
    (ROOT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Complete: {len(maps)} local maps")


if __name__ == "__main__":
    main()
