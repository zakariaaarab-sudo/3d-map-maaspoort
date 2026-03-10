# Public datasets for a high-detail 3D Maaspoort map

Below is a practical list of Dutch and open datasets relevant for a detailed 3D map of Maaspoort (Den Bosch).

## Already integrated in this repository
1. **OpenStreetMap (Overpass API)**
   - Buildings, roads, water, green areas.
   - URL: https://overpass-api.de/
   - License: ODbL

## Recommended additional datasets (public/open)
2. **3DBAG** (3D buildings for the Netherlands)
   - Detailed 3D BAG-derived building models (LOD variants).
   - URL: https://3dbag.nl/
   - API/docs: https://docs.3dbag.nl/

3. **BAG (Basisregistratie Adressen en Gebouwen)**
   - Official building footprints, building status, usage.
   - Via PDOK: https://www.pdok.nl/

4. **AHN (Actueel Hoogtebestand Nederland)**
   - High-resolution elevation (DSM/DTM), useful for terrain and height correction.
   - Via PDOK downloads/services.

5. **BGT (Basisregistratie Grootschalige Topografie)**
   - Very detailed topography: roads, water parts, terrain objects.
   - Useful for street-level precision geometry.

6. **CBS wijk- en buurtkaart**
   - Official neighborhood boundaries and statistics.
   - Useful to clip exact Maaspoort extent and attach demographics.

7. **BRO / geotechnical & subsurface sources**
   - Optional subsurface context layers.

8. **Open data gemeente 's-Hertogenbosch**
   - Municipal open datasets (planning, public space, trees, infrastructure if available).

## Suggested integration sequence for maximum detail
1. Use CBS boundary for exact wijk polygon.
2. Load BAG/3DBAG for building geometry + heights.
3. Add AHN terrain model and normalize heights.
4. Add BGT for accurate roads, water edges, and surface types.
5. Overlay OSM POIs and names for semantics.

## CRS guidance
Most Dutch base datasets are commonly available in **EPSG:28992 (RD New)**. For web rendering transform to **EPSG:4326** (GeoJSON) or **EPSG:3857** (tile rendering).
