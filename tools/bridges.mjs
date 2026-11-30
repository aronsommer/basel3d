// Writes the modelled bridges of Basel-Stadt (tools/bsbridges.mjs) inside the area into
// public/bridges.glb, compressed like the buildings and without normals. Crossings of the Rhine or
// the Birs that the canton models only in part or not at all (the Birsfelden weir on the cantonal
// border, the Dreiländerbrücke abroad) become one simple deck along their swissTLM3D line instead.
// Also writes all triangles to data/bridges.bin for tools/map.mjs, paths.mjs and ships.mjs.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { weld, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { E_MIN, E_MAX, N_MIN, N_MAX, PUBLIC, toX, toZ } from "./area.mjs";
import { bridgeTriangles, underBridges, BRIDGES_FILE } from "./bsbridges.mjs";
import { osmElements, riverLines, crossesAny } from "./osm.mjs";
import { tlmLayer, shpLinesZ, dbfRows } from "./swisstopo.mjs";

const THICKNESS = 1.2; // meters of deck below the road
const WALL = 1; // meters of side wall above the road
const TRACK_WIDTH = 5; // meters per railway track
// swissTLM3D KUNSTBAUTE values built as bridges.
const STRUCTURES = new Set([
  "Bruecke",
  "Gedeckte Bruecke",
  "Bruecke mit Treppe",
  "Bruecke mit Galerie",
  "Steg",
  "Staumauer, Wehr",
]);
// Road widths in meters per swissTLM3D OBJEKTART that does not start with its width ("6m Strasse").
const TLM_ROAD_WIDTH = { Autobahn: 12, Autostrasse: 10, Ausfahrt: 6, Einfahrt: 6, Verbindung: 6 };

const { triangles: all, bridges: allBridges, count } = await bridgeTriangles();
const inside = [];
const insideBridges = []; // per triangle of inside, the number of its bridge
for (let t = 0; t < all.length; t += 9) {
  const x = (all[t] + all[t + 3] + all[t + 6]) / 3;
  const z = (all[t + 2] + all[t + 5] + all[t + 8]) / 3;
  if (x >= toX(E_MIN) && x < toX(E_MAX) && z >= toZ(N_MAX) && z < toZ(N_MIN)) {
    inside.push(...all.subarray(t, t + 9));
    insideBridges.push(allBridges[t / 9]);
  }
}
console.log(`${inside.length / 9} of ${all.length / 9} triangles from Basel-Stadt`);

// --- swissTLM3D bridge lines in scene coordinates, joined where they share an end and a width.
async function tlmLines(layer, widthOf) {
  const base = await tlmLayer(layer);
  const row = dbfRows(`${base}.dbf`);
  const key = ([e, n]) => `${e.toFixed(2)} ${n.toFixed(2)}`;
  const lines = [];
  for (const { index, points } of shpLinesZ(`${base}.shp`, [E_MIN, N_MIN, E_MAX, N_MAX])) {
    const r = row(index);
    const width = STRUCTURES.has(r.KUNSTBAUTE) && widthOf(r);
    if (width)
      lines.push({
        points: points.map(([e, n, h]) => ({ x: toX(e), y: h, z: toZ(n) })),
        start: key(points[0]),
        end: key(points.at(-1)),
        width,
      });
  }
  return lines;
}
function joinLines(lines) {
  const byEnd = new Map();
  for (const line of lines)
    for (const key of [line.start, line.end]) byEnd.set(key, [...(byEnd.get(key) ?? []), line]);
  const used = new Set();
  const chains = [];
  for (const line of lines) {
    if (used.has(line)) continue;
    used.add(line);
    let points = line.points;
    let [first, last] = [line.start, line.end];
    for (const atEnd of [true, false])
      for (;;) {
        const key = atEnd ? last : first;
        const next = byEnd.get(key).find((o) => !used.has(o) && o.width === line.width);
        if (!next) break;
        used.add(next);
        const forward = next.start === key;
        const other = forward ? next.end : next.start;
        // Appended points must start at the shared end, prepended ones end there.
        const p = forward === atEnd ? next.points : next.points.toReversed();
        if (atEnd) [points, last] = [points.concat(p.slice(1)), other];
        else [points, first] = [p.slice(0, -1).concat(points), other];
      }
    chains.push({ points, width: line.width });
  }
  return chains;
}
const lines = [
  ...(await tlmLines(
    "TLM_STRASSEN/swissTLM3D_TLM_STRASSE",
    (r) => Number.parseFloat(r.OBJEKTART) || TLM_ROAD_WIDTH[r.OBJEKTART] || 0,
  )),
  ...(await tlmLines("TLM_OEV/swissTLM3D_TLM_EISENBAHN", (r) =>
    r.AUF_STRASS === "Wahr" ? 0 : TRACK_WIDTH * (Number(r.ANZAHL_SPU) || 1),
  )),
];
const rivers = riverLines(await osmElements());
const crossings = joinLines(lines).filter((c) => crossesAny(c.points, rivers));

// --- Crossings that Basel-Stadt models only in part (on the cantonal border) or not at all get one
// style along their whole length: a deck with side walls on the swissTLM3D line instead of the
// canton's model. Short ends on land beyond a modelled bridge do not count.
const RIVER_REACH = 20; // meters from the river's center line
const MODEL_MARGIN = 8; // meters beside the deck within which the canton's model is replaced
function distanceToSegment(p, a, b) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(
    Math.max(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0),
    1,
  );
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}
const distanceToLine = (p, line) =>
  Math.min(...line.slice(1).map((q, i) => distanceToSegment(p, line[i], q)));
// Points along a line every 2 m or less.
const samples = (line) =>
  line.slice(1).flatMap((b, i) => {
    const a = line[i];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
    return [...Array(steps)].map((_, k) => ({
      x: a.x + ((b.x - a.x) * k) / steps,
      z: a.z + ((b.z - a.z) * k) / steps,
    }));
  });
const underBridge = underBridges(all);
const simple = crossings.filter(({ points }) =>
  samples(points).some(
    (p) => !underBridge(p) && rivers.some((river) => distanceToLine(p, river) < RIVER_REACH),
  ),
);
const replaced = (x, z) =>
  simple.some(({ points, width }) => distanceToLine({ x, z }, points) < width / 2 + MODEL_MARGIN);

// Canton bridges left out: the Badischer Bahnhof's tracks over the Maulbeerstrasse and the
// Riehenstrasse, flush with the terrain. Each is the canton's bridges whose middle (of their
// triangles' middles) lies within 15 m of its line (LV95).
const HIDDEN = [
  [
    [2612610, 1268675],
    [2612771, 1268760],
  ],
  [
    [2612768, 1268385],
    [2612927, 1268465],
  ],
].map((line) => line.map(([e, n]) => ({ x: toX(e), z: toZ(n) })));
const middles = new Map(); // bridge number -> [sum x, sum z, triangles]
for (let t = 0; t < inside.length; t += 9) {
  const m = middles.get(insideBridges[t / 9]) ?? [0, 0, 0];
  m[0] += (inside[t] + inside[t + 3] + inside[t + 6]) / 3;
  m[1] += (inside[t + 2] + inside[t + 5] + inside[t + 8]) / 3;
  m[2]++;
  middles.set(insideBridges[t / 9], m);
}
const hidden = new Set(
  [...middles]
    .filter(([, [x, z, k]]) =>
      HIDDEN.some((line) => distanceToLine({ x: x / k, z: z / k }, line) < 15),
    )
    .map(([number]) => number),
);
console.log(`${hidden.size} bridges hidden: ${[...hidden].sort((a, b) => a - b).join(", ")}`);

const triangles = [];
const bridges = []; // per triangle, the number of its bridge
for (let t = 0; t < inside.length; t += 9) {
  const x = (inside[t] + inside[t + 3] + inside[t + 6]) / 3;
  const z = (inside[t + 2] + inside[t + 5] + inside[t + 8]) / 3;
  if (hidden.has(insideBridges[t / 9]) || replaced(x, z)) continue;
  triangles.push(...inside.slice(t, t + 9));
  bridges.push(insideBridges[t / 9]);
}
console.log(`${(inside.length - triangles.length) / 9} of them replaced`);

const quad = (a, b, c, d) => triangles.push(...a, ...b, ...c, ...a, ...c, ...d);
// Canton bridges ending short of the ground, over its slope, lengthened to it: each the corners of
// the piece added, the first two a little inside the bridge's end (LV95, counter-clockwise), its
// road's and its underside's height.
const LONGER = [
  // The Viaduktstrasse's, at its west end.
  {
    corners: [
      [2610838.34, 1266589.05],
      [2610847.5, 1266605.12],
      [2610836.46, 1266611.22],
      [2610827.51, 1266595.03],
    ],
    top: 279.1,
    low: 277.1,
  },
];
for (const { corners, top, low } of LONGER) {
  const at = ([e, n], y) => [toX(e), y, toZ(n)];
  const [a, b, c, d] = corners.map((p) => at(p, top));
  const [a0, b0, c0, d0] = corners.map((p) => at(p, low));
  // The bridge's with a corner nearest to its own.
  let [number, nearest] = [-1, Infinity];
  for (let k = 0; k < triangles.length; k += 3) {
    const away = Math.hypot(...a.map((v, i) => v - triangles[k + i]));
    if (away < nearest) [number, nearest] = [bridges[Math.floor(k / 9)], away];
  }
  quad(a, b, c, d);
  quad(d0, c0, b0, a0);
  quad(b, b0, c0, c);
  quad(c, c0, d0, d);
  quad(d, d0, a0, a);
  while (bridges.length < triangles.length / 9) bridges.push(number);
  console.log(`bridge ${number} lengthened, its corner ${nearest.toFixed(2)} m away`);
}

// Each crossing from swissTLM3D is one bridge, numbered after the canton's.
for (const [n, { points, width }] of simple.entries()) {
  const start = triangles.length;
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]];
    const scale = width / 2 / Math.hypot(q.x - p.x, q.z - p.z);
    const [dx, dz] = [(q.z - p.z) * scale, (p.x - q.x) * scale]; // to the right
    const at = (o, side, dy) => [o.x + side * dx, o.y + dy, o.z + side * dz];
    quad(at(p, -1, 0), at(q, -1, 0), at(q, 1, 0), at(p, 1, 0)); // road, counter-clockwise from above
    quad(at(p, 1, -THICKNESS), at(q, 1, -THICKNESS), at(q, -1, -THICKNESS), at(p, -1, -THICKNESS));
    for (const side of [1, -1])
      quad(at(p, side, -THICKNESS), at(q, side, -THICKNESS), at(q, side, WALL), at(p, side, WALL));
  }
  for (let t = start; t < triangles.length; t += 9) bridges.push(count + n);
}
console.log(`${simple.length} crossings from swissTLM3D, ${triangles.length / 9} triangles in all`);
// All triangles for tools/map.mjs, paths.mjs and ships.mjs.
writeFileSync(BRIDGES_FILE, new Float32Array(triangles));

// Each vertex's bridge number as _BUILDING, as in public/basel.glb, so the viewer treats both
// alike.
const doc = new Document();
const buffer = doc.createBuffer();
const accessor = (type, array) =>
  doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const primitive = doc
  .createPrimitive()
  .setAttribute("POSITION", accessor("VEC3", new Float32Array(triangles)))
  .setAttribute(
    "_BUILDING",
    accessor(
      "SCALAR",
      Uint16Array.from({ length: bridges.length * 3 }, (_, v) => bridges[Math.floor(v / 3)]),
    ),
  )
  .setMaterial(doc.createMaterial("bridge"));
const mesh = doc.createMesh("bridges").addPrimitive(primitive);
doc.createScene("Bridges").addChild(doc.createNode("bridges").setMesh(mesh));
await MeshoptEncoder.ready;
await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: "high" }));
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
writeFileSync(join(PUBLIC, "bridges.glb"), await io.writeBinary(doc));
