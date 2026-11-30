// The obstruction lights of high buildings and the tower cranes, from the official register of air navigation obstacles:
// Federal Office of Civil Aviation (BAZL), geodata "Luftfahrthindernisse"
// (ch.bazl.luftfahrthindernis) on map.geo.admin.ch, read through api3.geo.admin.ch, kept current
// there daily; downloaded once into data/bazl-obstacles.json (delete it to fetch it anew).
// Writes
// - tools/obstacles.json: every lit obstacle and every crane in the area as registered, also those
//   not shown and why, to look up what is what;
// - src/obstacles-data.js: the lights the viewer shows (src/beacons.js): of the lit buildings,
//   chimneys and poles (not cranes, which come and go) with a building of the model there as high
//   as registered (within TOLERANCE; shown in tools/obstacles.json);
// - src/cranes-data.js: the cranes (src/crane.js), but those not lit, whose mast would stand in a
//   building of the model, in a tree or on a road or track, or whose jibs are free of buildings and higher cranes' masts over
//   no arc of LEAST or more; each with the spots it works between. Where its jib points and what type and color it has is not registered.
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
import { backOf, footOf } from "../src/crane.js";
import { unpackPoints } from "../src/pack.js";
import { DATA, E_MAX, E_MIN, N_MAX, N_MIN, PUBLIC, TREE_GRID, toX, toZ } from "./area.mjs";
import { heightAt } from "./heights.mjs";

const AREA = E_MAX - E_MIN; // meters, as wide as long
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
    const lit = ["LIGHTED", "LOW"].includes(p.lighting);
    if (geometry.type !== "Point" || !(lit || p.obstacletype === "CRANE")) return false;
    const [e, n] = geometry.coordinates;
    return e >= E_MIN && e <= E_MAX && n >= N_MIN && n <= N_MAX;
  })
  .map(({ geometry, properties: p }) => ({
    registration: p.registrationnumber,
    type: p.obstacletype,
    lighting: p.lighting,
    marking: p.marking,
    radius: p.radius ?? undefined, // meters, a crane's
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
// The cranes: how far from buildings and ways their parts stay, the narrowest arc.
const [MAST, STRIP, OVER, WAY, STEP, LEAST] = [4.5, 10, 16, 5, 3, 60]; // meters, …, degrees, degrees
const LEVELS = 12; // meters, from jib to jib over another
const HOOK = [4, 22, 10]; // meters its rope is long, at least and at most, and over what is below
const ways = ["car", "tram", "train"].flatMap((kind) => {
  const { routes } = JSON.parse(readFileSync(join(PUBLIC, `${kind}s.json`), "utf8"));
  const packed = readFileSync(join(PUBLIC, `${kind}s.bin`));
  const end = packed.byteOffset + packed.length;
  const points = unpackPoints(packed.buffer.slice(packed.byteOffset, end));
  return routes.flatMap(({ start, count }) =>
    [...Array(count)].map((_, k) =>
      [3 * (start + k), 3 * (start + ((k + 1) % count))].map((i) => [points[i], points[i + 2]]),
    ),
  );
});
const toSegment = (x, z, [ax, az], [bx, bz]) => {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
// Points of a triangle, about a meter apart, its corners too.
function* pointsOf([a, b, c]) {
  const far = (p, q) => Math.hypot(...p.map((v, k) => v - q[k]));
  const n = Math.max(1, Math.ceil(Math.max(far(a, b), far(b, c), far(c, a))));
  for (let i = 0; i <= n; i++)
    for (let j = 0; i + j <= n; j++)
      yield a.map((v, k) => v + ((b[k] - v) * i + (c[k] - v) * j) / n);
}
const all = [...buildings.values()].flat();
const treesFile = readFileSync(join(PUBLIC, "trees.bin"));
const trees = [];
for (let i = 0; i < treesFile.length; i += 4)
  trees.push([0, 2].map((k) => treesFile.readUInt16LE(i + k) / TREE_GRID - AREA / 2));
// Where a crane puts its loads down: up to SITES spots ([radians from its arc's start, meters out]),
// as far apart as may be, on even ground (FLAT), this many meters from buildings, trees and ways.
const [SITES, ROOM, WET] = [3, { building: 5, tree: 5, way: 8, apart: 12 }, 246.2];
const FLAT = 0.8; // meters, 3 m around
function sitesOf({ x, z, radius, from, arc, ground }, points) {
  const reach = (list) => list.filter(([px, pz]) => Math.hypot(px - x, pz - z) < radius + 5);
  const walls = reach(points.map((p) => [p[0], p[2]]));
  const near = reach(trees);
  const roads = ways.filter(([a, b]) => toSegment(x, z, a, b) < radius + ROOM.way);
  const found = [];
  for (let turn = 0.05; turn < arc - 0.05; turn += 0.1)
    for (let out = 9; out < 0.92 * radius; out += 3) {
      const [px, pz] = [x + Math.sin(from + turn) * out, z + Math.cos(from + turn) * out];
      const free = (list, room) => list.every(([qx, qz]) => Math.hypot(qx - px, qz - pz) > room);
      const y = heightAt(px, pz);
      const even = [0, 1, 2, 3].every((k) => {
        const a = (k * Math.PI) / 2;
        return Math.abs(heightAt(px + 3 * Math.sin(a), pz + 3 * Math.cos(a)) - y) < FLAT;
      });
      if (y < WET || Math.abs(y - ground) > 12 || !even) continue;
      if (!free(walls, ROOM.building) || !free(near, ROOM.tree)) continue;
      if (roads.some(([a, b]) => toSegment(px, pz, a, b) < ROOM.way)) continue;
      found.push({ at: [+turn.toFixed(2), out], px, pz });
    }
  const picked = [];
  while (found.length && picked.length < SITES) {
    const far = (s) => Math.min(...picked.map((q) => Math.hypot(q.px - s.px, q.pz - s.pz)));
    const best = picked.length
      ? found.reduce((a, b) => (far(b) > far(a) ? b : a))
      : found.reduce((a, b) =>
          Math.abs(b.at[1] - radius / 2) < Math.abs(a.at[1] - radius / 2) ? b : a,
        );
    if (picked.length && far(best) < ROOM.apart) break;
    picked.push(best);
  }
  return picked.length > 1 ? picked.map(({ at }) => at) : [];
}
const cranes = lit
  .filter((o) => o.type === "CRANE" && o.radius)
  .map((o, k) => {
    const [x, z] = [toX(o.lv95[0]), toZ(o.lv95[1])];
    const type = k % 2 ? "flat" : "peak";
    const crane = { type, height: o.height, radius: o.radius };
    const ground = heightAt(x, z);
    return { o, x, z, ...crane, ground, foot: ground + footOf(crane), back: backOf(crane) };
  });
const shown = cranes.filter((c) => {
  const { o, x, z, radius, foot, back } = c;
  if (o.lighting === "NONE") return ((o.why = "not lit"), (o.shown = false));
  const near = all.filter((t) => {
    const reach = radius + STRIP;
    const [xs, zs] = [0, 2].map((k) => t.map((p) => p[k]));
    return (
      Math.min(...xs) < x + reach &&
      Math.max(...xs) > x - reach &&
      Math.min(...zs) < z + reach &&
      Math.max(...zs) > z - reach
    );
  });
  const points = near.flatMap((t) => [...pointsOf(t)]);
  o.shown = false;
  if (points.some((p) => Math.hypot(p[0] - x, p[2] - z) < MAST))
    return ((o.why = "mast in a building"), false);
  if (trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < MAST))
    return ((o.why = "mast in a tree"), false);
  if (ways.some(([a, b]) => toSegment(x, z, a, b) < WAY))
    return ((o.why = "mast on a road or track"), false);
  // What its jibs could meet: buildings as high, the masts of cranes as high.
  const high = points.filter((p) => p[1] > foot - OVER).map((p) => [p[0] - x, p[2] - z]);
  for (const other of cranes)
    if (other !== c && other.ground + other.height > foot - OVER)
      high.push([other.x - x, other.z - z]);
  // The whole reach of a crane before it in the list whose jib turns about as high.
  const turning = cranes
    .slice(0, cranes.indexOf(c))
    .filter(
      (q) => Math.abs(q.foot - foot) < LEVELS && Math.hypot(q.x - x, q.z - z) < q.radius + radius,
    );
  const free = [...Array(360 / STEP)].map((_, k) => {
    const a = (k * STEP * Math.PI) / 180;
    const [ux, uz] = [Math.sin(a), Math.cos(a)];
    const met = high.some(([dx, dz]) => {
      const along = dx * ux + dz * uz;
      return Math.abs(dx * uz - dz * ux) < STRIP && along < radius + STRIP && along > -back - STRIP;
    });
    const reaches = turning.some((q) => {
      const [dx, dz] = [q.x - x, q.z - z];
      const along = Math.max(-back, Math.min(radius, dx * ux + dz * uz));
      return Math.hypot(dx - ux * along, dz - uz * along) < q.radius + STRIP;
    });
    return !met && !reaches;
  });
  // The longest run of free ways.
  let [from, long] = [0, free.every(Boolean) ? free.length : 0];
  if (!long)
    for (let k = 0; k < free.length; k++) {
      let n = 0;
      while (n < free.length && free[(k + n) % free.length]) n++;
      if (n > long) [from, long] = [k, n];
    }
  o.free = Math.max(0, (long - (long < free.length ? 1 : 0)) * STEP); // degrees
  if (o.free < LEAST) return ((o.why = "jibs not free"), false);
  [c.from, c.arc] = [(from * STEP * Math.PI) / 180, (o.free * Math.PI) / 180];
  // Its hook over what is below, and over lower cranes it reaches.
  const lower = cranes
    .filter((q) => q !== c && Math.hypot(q.x - x, q.z - z) < q.radius + radius)
    .map((q) => q.ground + q.height);
  const below = [...points.map((p) => p[1]), ...lower].reduce(
    (y, p) => (p < foot - OVER ? Math.max(y, p) : y),
    c.ground,
  );
  c.rope = Math.max(HOOK[0], Math.min(HOOK[1], foot - below - HOOK[2]));
  c.sites = sitesOf(c, points);
  o.sites = c.sites.length;
  return (o.shown = true);
});
const data = shown.map(({ o, x, z, type, height, radius, from, arc, rope, sites }, k) => ({
  x: +x.toFixed(1),
  z: +z.toFixed(1),
  type,
  height,
  radius,
  from: +from.toFixed(3),
  arc: +arc.toFixed(3),
  rope: +rope.toFixed(1),
  sites,
  marked: o.marking !== "NONE",
  color: k,
}));
writeFileSync(
  new URL("../src/cranes-data.js", import.meta.url),
  `// Written by tools/obstacles.mjs from the official register (which is which: tools/obstacles.json):
// the cranes (src/crane.js), heights and lengths in meters; from, arc: radians from south towards
// east their jib is free from there on; rope: its length over all below; sites: where it puts loads
// down, [radians from from on, meters out].
export default ${JSON.stringify(data)};
`,
);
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
console.log(`${lights.length} lit buildings, ${shown.length} of ${cranes.length} cranes shown.`);
