// The obstruction lights of high buildings, from the official register of air navigation obstacles:
// Federal Office of Civil Aviation (BAZL), geodata "Luftfahrthindernisse"
// (ch.bazl.luftfahrthindernis) on map.geo.admin.ch, read through api3.geo.admin.ch, kept current
// there daily; downloaded once into data/bazl-obstacles.json (delete it to fetch it anew).
// Writes
// - tools/obstacles.json: every lit obstacle in the area as registered, also cranes and those
//   not in the model, to look up what is what;
// - src/obstacles-data.js: the lights the viewer shows (src/beacons.js): of the lit buildings,
//   chimneys and poles (not cranes, which come and go) with a building of the model there as high
//   as registered (within TOLERANCE; shown in tools/obstacles.json).
// The register gives one point each, its top's height and whether lit (LOW: low intensity, LIGHTED:
// its intensity not registered), not where its lights are (but a pole's, at its top) or whether they blink. That is as BAZL's
// guideline "Luftfahrthindernisse" AD I-006 D, version 2.2, has it: low intensity (NL) steady red,
// medium intensity (ML) red blinking 20 to 30 times a minute (annex B2, table 11);
// - A7 buildings: NL at the upper corners;
// - A6 chimneys, A3 masts (figures 34 and 18): up to 100 m NL at the top; from 100 m ML at the top,
//   NL at half the height; from 108 m ML at the top, NL at a third and two thirds. Of a pole on a
//   building only the one on top. One registered LOW has no ML.
// An old installation may differ.
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { createCity } from "../src/city.js";
import { DATA, E_MAX, E_MIN, N_MAX, N_MIN, PUBLIC, toX, toZ } from "./area.mjs";

const FILE = join(DATA, "bazl-obstacles.json");
const LAYER = "ch.bazl.luftfahrthindernis";
const API = "https://api3.geo.admin.ch/rest/services/ech/MapServer/identify";
const [TILE, PAGE] = [1000, 50]; // meters, results
const TOLERANCE = 15; // meters
const NEAR = { BUILDING: 40, STACK: 14, POLE: 14 }; // meters from its point its top reaches
const [MEDIUM, TALL] = [100, 108]; // meters high, from which
const DEPTH = 4; // meters below its highest point its top's corners are

if (!existsSync(FILE)) {
  const found = new Map();
  for (let e = E_MIN; e < E_MAX; e += TILE)
    for (let n = N_MIN; n < N_MAX; n += TILE)
      for (let offset = 0; ; offset += PAGE) {
        const box = [e, n, e + TILE, n + TILE].join();
        const query = new URLSearchParams({
          geometryType: "esriGeometryEnvelope",
          geometry: box,
          mapExtent: box,
          imageDisplay: "500,500,96",
          tolerance: 0,
          layers: `all:${LAYER}`,
          sr: 2056,
          lang: "de",
          returnGeometry: true,
          geometryFormat: "geojson",
          limit: PAGE,
          offset,
        });
        const res = await fetch(`${API}?${query}`);
        if (!res.ok) throw new Error(`geo.admin.ch: ${res.status}`);
        const { results } = await res.json();
        for (const feature of results) found.set(feature.featureId, feature);
        if (results.length < PAGE) break;
      }
  writeFileSync(FILE, JSON.stringify([...found.values()]));
}
const lit = JSON.parse(readFileSync(FILE, "utf8"))
  .filter(({ geometry, properties: p }) => {
    if (geometry.type !== "Point" || !["LIGHTED", "LOW"].includes(p.lighting)) return false;
    const [e, n] = geometry.coordinates;
    return e >= E_MIN && e <= E_MAX && n >= N_MIN && n <= N_MAX;
  })
  .map(({ geometry, properties: p }) => ({
    registration: p.registrationnumber,
    type: p.obstacletype,
    lighting: p.lighting,
    marking: p.marking,
    height: p.maxheightagl, // meters over the ground
    top: p.topelevationamsl, // meters above sea
    since: p.effectivedate,
    lv95: geometry.coordinates.slice(0, 2),
  }))
  .sort((a, b) => (a.registration < b.registration ? -1 : 1));

// Per building of the model its triangles ([x, y, z] each corner), in scene coordinates.
const bytes = readFileSync(join(PUBLIC, "basel.bin"));
const material = new THREE.Material();
const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
const city = createCity(buffer, { roof: material, wall: material });
city.updateMatrixWorld(true);
const buildings = new Map();
const corner = new THREE.Vector3();
city.traverse((o) => {
  if (!o.isMesh) return;
  const { index, attributes } = o.geometry;
  for (let t = 0; t < index.count; t += 3) {
    const n = attributes._building.getX(index.getX(t));
    if (!buildings.has(n)) buildings.set(n, []);
    buildings.get(n).push(
      [0, 1, 2].map((k) =>
        corner
          .fromBufferAttribute(attributes.position, index.getX(t + k))
          .applyMatrix4(o.matrixWorld)
          .toArray(),
      ),
    );
  }
});

// The corners of a building's top roof: of its levels (within LEVEL meters) in the top ROOF meters
// the one of the largest area, the corners of its outline (convex), but those turning less than
// TURN or within SHORT meters of the one before.
const [LEVEL, ROOF, TURN, SHORT] = [0.7, 12, 0.4, 3]; // meters, radians, meters
function roofCorners(triangles) {
  const highest = Math.max(...triangles.flat().map((p) => p[1]));
  const flat = triangles.filter((t) => {
    const heights = t.map((p) => p[1]);
    return Math.max(...heights) - Math.min(...heights) < LEVEL && heights[0] > highest - ROOF;
  });
  const area = ([a, b, c]) =>
    Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;
  const level = (y) => flat.filter((t) => Math.abs(t[0][1] - y) < LEVEL);
  const size = (list) => list.reduce((sum, t) => sum + area(t), 0);
  let roof = [];
  for (const t of flat) {
    const other = level(t[0][1]);
    if (size(other) > size(roof)) roof = other;
  }
  const points = roof.flat().sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const side = (a, b, c) => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
  const half = (list) => {
    const hull = [];
    for (const p of list) {
      while (hull.length > 1 && side(hull.at(-2), hull.at(-1), p) <= 0) hull.pop();
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  let hull = [...half(points), ...half(points.toReversed())];
  hull = hull.filter((p, k) => {
    const q = hull.at(k - 1);
    return Math.hypot(p[0] - q[0], p[2] - q[2]) >= SHORT;
  });
  const corners = hull.filter((p, k) => {
    const [q, r] = [hull.at(k - 1), hull[(k + 1) % hull.length]];
    const turn = Math.atan2(r[0] - p[0], r[2] - p[2]) - Math.atan2(p[0] - q[0], p[2] - q[2]);
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) >= TURN;
  });
  return corners.length > 2 ? corners : cornersOf(points); // a round one's
}
// The four corners of a top's points: the one furthest out, then those furthest out at right
// angles to it, each once.
function cornersOf(top) {
  const [cx, cz] = [0, 2].map((k) => {
    const all = top.map((p) => p[k]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  });
  const furthest = (out) => top.reduce((best, p) => (out(p) > out(best) ? p : best));
  const [fx, , fz] = furthest(([x, , z]) => Math.hypot(x - cx, z - cz));
  const [ux, uz] = [fx - cx, fz - cz];
  const corners = [
    [ux, uz],
    [-uz, ux],
    [-ux, -uz],
    [uz, -ux],
  ].map(([dx, dz]) => furthest(([x, , z]) => (x - cx) * dx + (z - cz) * dz));
  return corners.filter(
    (p, k) => !corners.slice(0, k).some((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < 1.5),
  );
}
// Four points evenly round a chimney's top of these points.
function around(top) {
  const [x0, x1, z0, z1] = [0, 2].flatMap((k) => {
    const all = top.map((p) => p[k]);
    return [Math.min(...all), Math.max(...all)];
  });
  const [cx, cz, r] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0 + z1 - z0) / 4];
  // As high as its rim: the widest of its levels.
  const rim = top.reduce((out, p) =>
    Math.hypot(p[0] - cx, p[2] - cz) > Math.hypot(out[0] - cx, out[2] - cz) + 0.05 ? p : out,
  );
  return [1, 3, 5, 7].map((k) => [
    cx + r * Math.cos((k * Math.PI) / 4),
    rim[1],
    cz + r * Math.sin((k * Math.PI) / 4),
  ]);
}
const lights = [];
for (const o of lit) {
  const near = NEAR[o.type];
  if (!near) continue;
  const [x, z] = [toX(o.lv95[0]), toZ(o.lv95[1])];
  let [best, highest, building] = [null, -Infinity, null];
  for (const triangles of buildings.values()) {
    const there = triangles.flat().filter((p) => Math.hypot(p[0] - x, p[2] - z) < near);
    const top = there.reduce((y, p) => Math.max(y, p[1]), -Infinity);
    if (Math.abs(top - o.top) < Math.abs(highest - o.top))
      [best, highest, building] = [there, top, triangles];
  }
  o.model = best ? +highest.toFixed(1) : null; // its top in the model, meters above sea
  o.shown = Math.abs(highest - o.top) <= TOLERANCE;
  if (!o.shown) continue;
  const round = (points) => points.map((p) => p.map((v) => +v.toFixed(1)));
  const corners =
    o.type === "BUILDING"
      ? roofCorners(building)
      : around(best.filter(([, y]) => y > highest - DEPTH));
  const top = o.type === "POLE" ? [[x, o.top, z]] : corners;
  const medium = o.type !== "BUILDING" && o.lighting !== "LOW" && o.height >= MEDIUM;
  // Its lights down its sides, a little out of them.
  const [cx, cz] = [0, 2].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length);
  const shares = o.type !== "STACK" || !medium ? [] : o.height < TALL ? [1 / 2] : [1 / 3, 2 / 3];
  const sides = shares.flatMap((share) =>
    corners.map(([x, , z]) => [
      x + 0.1 * (x - cx),
      highest - (1 - share) * o.height,
      z + 0.1 * (z - cz),
    ]),
  );
  o.blinking = medium;
  const light = {
    blinking: round(medium ? top : []),
    steady: round(medium ? sides : top),
  };
  // One registered twice.
  const same = JSON.stringify(light);
  if (!lights.some((other) => JSON.stringify(other) === same)) lights.push(light);
}
const source =
  "BAZL, Luftfahrthindernisse (ch.bazl.luftfahrthindernis), map.geo.admin.ch; lights as BAZL guideline AD I-006 D, version 2.2";
const fetched = statSync(FILE).mtime.toISOString().slice(0, 10);
writeFileSync(
  new URL("obstacles.json", import.meta.url),
  JSON.stringify({ source, fetched, obstacles: lit }, null, 2) + "\n",
);
writeFileSync(
  new URL("../src/obstacles-data.js", import.meta.url),
  `// Written by tools/obstacles.mjs from the official register (which is which: tools/obstacles.json):
// each lit obstacle's lights (scene x, y, z), blinking and steady.
export default ${JSON.stringify(lights)};
`,
);
console.log(`${lit.length} lit obstacles, ${lights.length} shown.`);
