#!/usr/bin/env python3
"""Build GeoJSON layers for a 3D map of Maaspoort (Den Bosch) from public OSM data."""

from __future__ import annotations

import argparse
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Dict, Iterable, List, Tuple
from urllib.error import URLError

# Approximate bbox of De Maaspoort, 's-Hertogenbosch (lon/lat)
# south, west, north, east
BBOX = (51.7250, 5.2710, 51.7585, 5.3330)
OVERPASS_URL = "https://overpass-api.de/api/interpreter"
OUT_DIR = Path("web/data")


def overpass_query() -> str:
    s, w, n, e = BBOX
    return f"""
[out:json][timeout:180];
(
  way["building"]({s},{w},{n},{e});
  relation["building"]({s},{w},{n},{e});

  way["highway"]({s},{w},{n},{e});

  way["natural"="water"]({s},{w},{n},{e});
  way["waterway"]({s},{w},{n},{e});
  way["landuse"="reservoir"]({s},{w},{n},{e});

  way["landuse"~"grass|meadow|forest|recreation_ground|village_green"]({s},{w},{n},{e});
  way["leisure"~"park|pitch|playground|sports_centre|garden"]({s},{w},{n},{e});
  way["natural"~"wood|grassland|scrub"]({s},{w},{n},{e});
);
(._;>;);
out body;
"""


def fetch_overpass_data() -> Dict:
    payload = urllib.parse.urlencode({"data": overpass_query()}).encode("utf-8")
    req = urllib.request.Request(OVERPASS_URL, data=payload, method="POST")
    with urllib.request.urlopen(req, timeout=240) as response:
        return json.loads(response.read().decode("utf-8"))


def parse_height(tags: Dict[str, str]) -> float:
    if not tags:
        return 8.0
    h = tags.get("height")
    if h:
        m = re.search(r"([0-9]+(?:\.[0-9]+)?)", h)
        if m:
            return float(m.group(1))
    lv = tags.get("building:levels") or tags.get("levels")
    if lv:
        m = re.search(r"([0-9]+(?:\.[0-9]+)?)", lv)
        if m:
            return float(m.group(1)) * 3.1
    return {
        "house": 8.5,
        "residential": 10.0,
        "apartments": 16.0,
        "garage": 4.0,
        "retail": 7.0,
        "industrial": 11.0,
        "school": 12.0,
        "yes": 9.0,
    }.get(tags.get("building", ""), 9.0)


def build_indexes(elements: Iterable[Dict]) -> Tuple[Dict[int, Tuple[float, float]], Dict[int, Dict], Dict[int, Dict]]:
    nodes: Dict[int, Tuple[float, float]] = {}
    ways: Dict[int, Dict] = {}
    relations: Dict[int, Dict] = {}
    for el in elements:
        if el["type"] == "node":
            nodes[el["id"]] = (el["lon"], el["lat"])
        elif el["type"] == "way":
            ways[el["id"]] = el
        elif el["type"] == "relation":
            relations[el["id"]] = el
    return nodes, ways, relations


def way_coords(way: Dict, nodes: Dict[int, Tuple[float, float]]) -> List[List[float]]:
    return [[nodes[n][0], nodes[n][1]] for n in way.get("nodes", []) if n in nodes]


def is_closed(coords: List[List[float]]) -> bool:
    return len(coords) >= 4 and coords[0] == coords[-1]


def relation_outer_polygons(relation: Dict, ways: Dict[int, Dict], nodes: Dict[int, Tuple[float, float]]) -> List[List[List[float]]]:
    polygons = []
    for m in relation.get("members", []):
        if m.get("type") == "way" and m.get("role") in ("outer", "") and m.get("ref") in ways:
            ring = way_coords(ways[m["ref"]], nodes)
            if is_closed(ring):
                polygons.append(ring)
    return polygons


def feature(geom_type: str, coords, properties: Dict) -> Dict:
    return {"type": "Feature", "geometry": {"type": geom_type, "coordinates": coords}, "properties": properties}


def build_geojson_layers(raw: Dict) -> Dict[str, Dict]:
    nodes, ways, relations = build_indexes(raw.get("elements", []))
    buildings, roads, water, green = [], [], [], []

    for way in ways.values():
        tags, coords = way.get("tags", {}), way_coords(way, nodes)
        if len(coords) < 2:
            continue
        if "building" in tags and is_closed(coords):
            buildings.append(feature("Polygon", [coords], {"id": way["id"], "building": tags.get("building"), "name": tags.get("name"), "height": parse_height(tags), "levels": tags.get("building:levels"), "source": "OpenStreetMap"}))
        elif "highway" in tags:
            roads.append(feature("LineString", coords, {"id": way["id"], "highway": tags.get("highway"), "name": tags.get("name"), "source": "OpenStreetMap"}))
        elif tags.get("natural") == "water" or "waterway" in tags or tags.get("landuse") == "reservoir":
            if is_closed(coords):
                water.append(feature("Polygon", [coords], {"id": way["id"], "kind": tags.get("waterway") or tags.get("natural") or tags.get("landuse"), "name": tags.get("name"), "source": "OpenStreetMap"}))
            else:
                water.append(feature("LineString", coords, {"id": way["id"], "kind": tags.get("waterway") or tags.get("natural"), "name": tags.get("name"), "source": "OpenStreetMap"}))
        elif (tags.get("landuse") in {"grass", "meadow", "forest", "recreation_ground", "village_green"} or tags.get("leisure") in {"park", "pitch", "playground", "sports_centre", "garden"} or tags.get("natural") in {"wood", "grassland", "scrub"}) and is_closed(coords):
            green.append(feature("Polygon", [coords], {"id": way["id"], "kind": tags.get("landuse") or tags.get("leisure") or tags.get("natural"), "name": tags.get("name"), "source": "OpenStreetMap"}))

    for rel in relations.values():
        tags = rel.get("tags", {})
        if "building" in tags:
            for ring in relation_outer_polygons(rel, ways, nodes):
                buildings.append(feature("Polygon", [ring], {"id": rel["id"], "building": tags.get("building"), "name": tags.get("name"), "height": parse_height(tags), "levels": tags.get("building:levels"), "source": "OpenStreetMap"}))

    return {k: {"type": "FeatureCollection", "features": v} for k, v in {"buildings": buildings, "roads": roads, "water": water, "green": green}.items()}


def write_geojson(name: str, payload: Dict):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / f"{name}.geojson").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def write_metadata(layers: Dict[str, Dict], warning: str | None = None):
    s, w, n, e = BBOX
    md = {
        "area": "Maaspoort, 's-Hertogenbosch",
        "bbox": {"south": s, "west": w, "north": n, "east": e},
        "sources": [{"name": "OpenStreetMap via Overpass API", "url": "https://overpass-api.de/", "license": "ODbL"}],
        "feature_counts": {k: len(v["features"]) for k, v in layers.items()},
    }
    if warning:
        md["warning"] = warning
    (OUT_DIR / "metadata.json").write_text(json.dumps(md, indent=2, ensure_ascii=False), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", help="Path to a saved Overpass JSON response for offline builds")
    args = parser.parse_args()

    warning = None
    try:
        if args.input:
            raw = json.loads(Path(args.input).read_text(encoding="utf-8"))
        else:
            raw = fetch_overpass_data()
        layers = build_geojson_layers(raw)
    except (URLError, TimeoutError, OSError) as exc:
        warning = f"Could not fetch live OSM data in this environment: {exc}"
        layers = {k: {"type": "FeatureCollection", "features": []} for k in ["buildings", "roads", "water", "green"]}

    for name, payload in layers.items():
        write_geojson(name, payload)
    write_metadata(layers, warning)

    print("Generated layers:")
    for name, layer in layers.items():
        print(f"- {name}: {len(layer['features'])}")
    if warning:
        print(f"WARNING: {warning}")
    print(f"Output directory: {OUT_DIR.resolve()}")


if __name__ == "__main__":
    main()
