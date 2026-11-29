// The sites the viewer places things at, from open data, into src/sites-data.js: the Basiliskbrunnen
// (the fountains named "Basilisk" in the canton's list, data.bs.ch dataset 100008 of Industrielle
// Werke Basel, downloaded once into data/iwb-brunnen.json) and the ferries' landings (the ends of
// their OSM ways, downloaded once into data/osm-sites.json).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA } from "./area.mjs";
import { overpass } from "./osm.mjs";

const IWB_FILE = join(DATA, "iwb-brunnen.json");
const IWB = "https://data.bs.ch/api/explore/v2.1/catalog/datasets/100008/exports/json";
// Fountains moved by hand, by their description in the list: [latitude, longitude].
const MOVED = { "Schaffhauserrheinweg / Fischerweg": [47.557029, 7.602363] }; // off the road
const FERRIES = [24519494, 24872915, 170862718, 25400030]; // OSM ways, downstream first

const round = (v) => Math.round(v * 1e6) / 1e6;
const point = ({ lat, lon }) => [round(lat), round(lon)];

if (!existsSync(IWB_FILE)) {
  const res = await fetch(IWB);
  if (!res.ok) throw new Error(`data.bs.ch: ${res.status}`);
  mkdirSync(DATA, { recursive: true });
  writeFileSync(IWB_FILE, Buffer.from(await res.arrayBuffer()));
}
const fountains = JSON.parse(readFileSync(IWB_FILE, "utf8"))
  .filter((row) => row.name === "Basilisk")
  .map((row) => {
    const place = row.desc
      .replace(/\(Foto.*$/, "")
      .replace(/\s+/g, " ")
      .trim();
    return [MOVED[place] ?? point(row.geo_point_2d), place];
  });

const osm = await overpass(
  `[out:json][timeout:60];(${FERRIES.map((id) => `way(${id});`).join("")});out geom tags;`,
  join(DATA, "osm-sites.json"),
);
// [name, Grossbasel landing, Kleinbasel landing]: each way runs from Kleinbasel to Grossbasel.
const ferries = FERRIES.map((id) => {
  const way = osm.find((el) => el.id === id);
  return [way.tags.name.replace(" / ", " "), point(way.geometry.at(-1)), point(way.geometry[0])];
});

const line = (value, note) =>
  `  ${JSON.stringify(value).replaceAll(",", ", ")},${note ? ` // ${note}` : ""}`;
writeFileSync(
  new URL("../src/sites-data.js", import.meta.url),
  `// Written by tools/sites.mjs. The Basiliskbrunnen: [latitude, longitude].
export const FOUNTAINS = [
${fountains.map(([at, place]) => line(at, place)).join("\n")}
];
// The ferries: [name, Grossbasel landing, Kleinbasel landing] as [latitude, longitude].
export const FERRIES = [
${ferries.map((ferry) => line(ferry)).join("\n")}
];
`,
);
console.log(`${fountains.length} fountains, ${ferries.length} ferries`);
