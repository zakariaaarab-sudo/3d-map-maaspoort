# 3D map – Maaspoort (Den Bosch)

This project builds a **detailed 3D map** of the Maaspoort district in Den Bosch using publicly available geodata.

## What this includes
- Automated data collection from OpenStreetMap (Overpass API) for the Maaspoort bounding box.
- Feature extraction into separate GeoJSON datasets:
  - buildings (with estimated heights)
  - roads
  - water
  - green/landuse
- A browser-based 3D viewer (`deck.gl`) with OpenStreetMap raster basemap, extruded buildings, and layered thematic data.
- A catalogue of additional Dutch public datasets you can plug in for even more detail.

## Quick start

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python scripts/build_maaspoort_3d_map.py
python -m http.server 8000
```

Then open: `http://localhost:8000/web/`

## Notes on map detail
Building heights are derived in this order:
1. `height` tag in meters (if present),
2. `building:levels * 3.1m`,
3. fallback default by building type.

For a highly accurate production-grade model, enrich this with BAG/3DBAG + AHN (see `docs/public_data_sources.md`).


If network restrictions block Overpass in your environment, the app automatically loads bundled demo layers so you can still see roads, water, green areas and extruded buildings in 3D.
