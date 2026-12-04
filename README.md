<div align="center">

# Basel 3D

**[www.basel3d.com](https://www.basel3d.com/)**

</div>

The whole city of Basel in 3D in your browser. Walk, drive or fly through the streets, over the rooftops and along the Rhine.

## How it is made

The converters in `tools/` turn open geodata into compact files in `public/`; everything else, from trams to animals, is built in code with three.js.

## Data

The converters download their raw data once into `data/` (not in git) and then use only that, so the same `data/` gives the same city. `tools/data.json` lists the raw files.

| What                                            | Source                                                                              | Converter                                        |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------ |
| Terrain                                         | swisstopo swissALTI3D                                                               | `terrain.mjs`                                    |
| Aerial photo, and from it lawns and tree crowns | swisstopo SWISSIMAGE                                                                | `terrain.mjs`, `map.mjs`                         |
| Buildings                                       | swisstopo swissBUILDINGS3D 3.0                                                      | `buildings.mjs`                                  |
| Building colors                                 | `tools/colors.json`, by the gml:id Transform shows                                  | `buildings.mjs`                                  |
| Single trees                                    | swisstopo swissTLM3D                                                                | `trees.mjs`                                      |
| Bridges                                         | Kanton Basel-Stadt, 3D bridges of the Amtliche Vermessung; the rest from swissTLM3D | `bsbridges.mjs`, `bridges.mjs`                   |
| Map, routes                                     | OpenStreetMap, via the Overpass API                                                 | `map.mjs`, `paths.mjs`, `walks.mjs`, `ships.mjs` |
| Names                                           | OpenStreetMap, via the Overpass API; landmarks' names by hand                       | `names.mjs`                                      |
| Street map (layers)                             | OpenStreetMap, via the Overpass API                                                 | `streetmap.mjs`                                  |
| Basiliskbrunnen                                 | IWB, list of fountains (data.bs.ch, dataset 100008)                                 | `sites.mjs`                                      |
| Ferries                                         | OpenStreetMap, via the Overpass API                                                 | `sites.mjs`                                      |

All OpenStreetMap data is as of `OSM_DATE` in `tools/osm.mjs`.

## Important

- Every kind of thing placed in the city gets a number in `src/catalog.js`, is shown in the showroom and gets its lines in `INVENTORY.md`; `npm run inventory` checks them.
- The viewer loads each file in `public/` with its hash from `public/size.json`: after changing one by hand, run `node tools/size.mjs`.
- The deploy (`.github/workflows/deploy.yml`) bundles `src/main.js` and the two workers; a new worker needs its own line there.
- The converters read each other's output: terrain first, then buildings, bridges and trees, then the rest.
- Sounds: `npm run sounds` (needs ffmpeg) turns `data/sounds/<name>.flac` into `public/sounds/<name>.opus`; how loud each one plays is set in `src/sound.js`.

## License

Copyright (C) 2026 Aron Sommer.

This project is licensed under the GNU Affero General Public License v3.0 or later. See the [LICENSE](LICENSE) file for full details. The fonts' licenses are in [FONT-LICENSES.txt](FONT-LICENSES.txt).
