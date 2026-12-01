// Where the pedestrians walk (src/walkers.js): `node tools/walks.mjs` writes public/walks.bin,
// closed loops in BOX and PARKS from the streets of data/osm.json (tools/osm.mjs), traced through a
// grid of GRID meters (marching squares), so they never cross themselves or a street:
// - around each block, along the middle of its sidewalks: where the distance to the nearest
//   street is half its width plus half a sidewalk, as the map draws them (tools/map.mjs), on a
//   bridge INSET less, so they stay on its deck;
// - along footways, paths (not sidewalks or crossings, which the loops above cover), pedestrian
//   streets and squares on the ground or a bridge, AISLE meters either side of their middle, but not into the streets'
//   sidewalks; those mostly along pedestrian streets and squares are busy. In PARKS only these.
// No aisle reaches into water (OSM water areas but bridges) or beside the passage under the
// Mittlere Brücke (src/passage.js); lines running off the grid (MARGIN beyond BOX) and loops
// enclosing less than SMALLEST or more than WETTEST of them on water, or more than HOUSED of them
// in buildings (under their roofs in public/basel.bin, tools/compact.mjs: mapped through a
// building, they would walk unseen in its walls), or shorter than SHORTEST round (where they would
// walk in circles, mostly in yards closed by houses), are left out. Each is simplified to within
// SIMPLIFY meters, left out if it then crosses itself, and written as a Uint16 count of points
// (plus BUSY for a busy one, QUIET in a park) and the points as Uint16 pairs (east, south) in 1/TREE_GRID m from the
// area's north-west corner; the last point leads back to the first.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { E_MIN, N_MAX, PUBLIC, TREE_GRID } from "./area.mjs";
import { onBridge, osmElements, roadWidth, SIDEWALK_WIDTH, toLV95 } from "./osm.mjs";
import { readCity } from "../src/cityfile.js";
import { LV95 } from "../src/geo.js";
import { PASSAGE } from "../src/passage.js";
import { inPassage, passageEnds, passageLength, passageLocal } from "./passage.mjs";

// The inner city in LV95: Grossbasel, Kleinbasel up to the Messe, the Bahnhof SBB.
const BOX = { e0: 2610200, e1: 2612600, n0: 1266400, n1: 1268800 };
const MARGIN = 200; // meters
// The Zoo Basel and the Tierpark Lange Erlen, their edges (WGS84).
const PARKS = [
  [
    [47.54944, 7.58099],
    [47.54933, 7.5819],
    [47.54905, 7.58222],
    [47.54869, 7.58272],
    [47.54843, 7.58241],
    [47.54789, 7.58145],
    [47.54736, 7.58052],
    [47.5468, 7.57966],
    [47.54645, 7.57905],
    [47.54598, 7.57833],
    [47.54581, 7.5782],
    [47.54541, 7.5779],
    [47.54543, 7.57816],
    [47.54463, 7.57794],
    [47.54432, 7.57765],
    [47.54428, 7.57707],
    [47.54438, 7.57636],
    [47.54513, 7.57649],
    [47.54527, 7.57665],
    [47.5454, 7.57777],
    [47.54556, 7.5777],
    [47.54542, 7.57678],
    [47.54553, 7.57658],
    [47.54601, 7.57635],
    [47.54605, 7.57565],
    [47.54644, 7.57571],
    [47.54743, 7.57646],
    [47.54767, 7.57682],
    [47.54805, 7.57786],
    [47.54819, 7.57821],
    [47.54844, 7.57891],
    [47.54877, 7.58018],
    [47.549, 7.58056],
    [47.54934, 7.58088],
  ],
  [
    [47.57323, 7.60543],
    [47.57334, 7.60505],
    [47.5735, 7.60507],
    [47.57367, 7.60547],
    [47.57395, 7.60593],
    [47.57408, 7.60587],
    [47.57454, 7.60631],
    [47.5747, 7.60707],
    [47.5749, 7.60699],
    [47.575, 7.60801],
    [47.57516, 7.60983],
    [47.57536, 7.61162],
    [47.57498, 7.61153],
    [47.57439, 7.61114],
    [47.57389, 7.61059],
    [47.57356, 7.61],
    [47.5732, 7.60879],
    [47.57305, 7.60786],
    [47.57303, 7.60691],
  ],
].map((edge) => edge.map(([lat, lon]) => toLV95({ lat, lon })));
const PARK_MARGIN = 10; // meters
const GRID = 2; // meters
const AISLE = 1.5; // meters
const INSET = 2; // meters
const SMALLEST = 50; // m²
const SIMPLIFY = 0.5; // meters
const WETTEST = 0.02; // share of a loop on water at most
const HOUSED = 0.5; // share of a loop in buildings at most
const SHORTEST = 100; // meters round
const [BUSY, QUIET] = [0x8000, 0x4000];
const STREETS = [
  "motorway",
  "trunk",
  "primary",
  "secondary",
  "tertiary",
  "unclassified",
  "residential",
  "living_street",
].flatMap((h) => [h, `${h}_link`]);
const BIN = 25; // meters per bin of the segments, to find the near ones
// Ways not walked: at the Dreirosenbrücke in Kleinbasel, a path at the water's edge and a private
// footway along the bank.
const OFF = [839982561, 549615587];

// The segments of the streets, the pedestrian streets and the other ways, each [a, b, offset],
// binned.
const [streets, pedestrian, ways] = [new Map(), new Map(), new Map()];
const bridges = new Map(); // all on bridges, as far out as their sidewalks or aisles reach
function binsOf({ highway, footway }) {
  if (STREETS.includes(highway)) return streets;
  if (highway === "pedestrian") return pedestrian;
  if (["footway", "path"].includes(highway) && !["sidewalk", "crossing"].includes(footway))
    return ways;
}
function bin(bins, a, b, offset) {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / BIN) + 1;
  const keys = new Set();
  for (let s = 0; s <= steps; s++) {
    const [e, n] = [a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps];
    keys.add(`${Math.floor(e / BIN)},${Math.floor(n / BIN)}`);
  }
  for (const key of keys) (bins.get(key) ?? bins.set(key, []).get(key)).push([a, b, offset]);
}
const osm = await osmElements();
for (const way of osm) {
  const { type, tags = {}, geometry } = way;
  // The passage under the Mittlere Brücke is a street along its middle, its sidewalks a meter
  // inside its walls.
  const open = inPassage(way);
  if (type !== "way" || OFF.includes(way.id) || (tags.tunnel && tags.tunnel !== "no" && !open))
    continue;
  const bins = open ? streets : binsOf(tags);
  if (!bins) continue;
  // Footways and squares off the ground (on another layer but a bridge's, or covered) have none in
  // the model to walk on.
  const off = tags.covered === "yes" || (Number(tags.layer ?? 0) !== 0 && !onBridge(tags));
  if (bins !== streets && off) continue;
  const offset = open
    ? PASSAGE.width / 2 - 1
    : bins === streets
      ? roadWidth(tags.highway) / 2 + SIDEWALK_WIDTH / 2 - (onBridge(tags) ? INSET : 0)
      : AISLE;
  const points = (open ? passageEnds : geometry).map((p) => p && toLV95(p));
  for (let i = 1; i < points.length; i++) {
    if (!points[i - 1] || !points[i]) continue;
    bin(bins, points[i - 1], points[i], offset);
    if (onBridge(tags)) bin(bridges, points[i - 1], points[i], offset + SIDEWALK_WIDTH / 2);
  }
}
// The least distance from a point to the segments near it, less their offsets (Infinity if none).
const REACH = 1; // bins around, enough for the widest offset
function nearest(bins, e, n) {
  const [be, bn] = [Math.floor(e / BIN), Math.floor(n / BIN)];
  let near = Infinity;
  for (let i = be - REACH; i <= be + REACH; i++)
    for (let j = bn - REACH; j <= bn + REACH; j++)
      for (const [[ae, an], [ce, cn], offset] of bins.get(`${i},${j}`) ?? []) {
        const [de, dn] = [ce - ae, cn - an];
        const t = Math.max(0, Math.min(1, ((e - ae) * de + (n - an) * dn) / (de * de + dn * dn)));
        near = Math.min(near, Math.hypot(e - ae - t * de, n - an - t * dn) - offset);
      }
  return near;
}

// Whether a point lies within an edge.
const within = (edge, [e, n]) =>
  edge.reduce((inside, [ae, an], i) => {
    const [be, bn] = edge.at(i - 1);
    return an > n !== bn > n && e < ae + ((n - an) / (bn - an)) * (be - ae) ? !inside : inside;
  }, false);
// The kept loops round the blocks and along the ways of a box with a margin round it, or of a park.
function traced(BOX, margin, park) {
  const [e0, n0] = [BOX.e0 - margin, BOX.n0 - margin];
  const w = Math.ceil((BOX.e1 - BOX.e0 + 2 * margin) / GRID) + 1;
  const h = Math.ceil((BOX.n1 - BOX.n0 + 2 * margin) / GRID) + 1;
  // Per grid point, whether it is on water (OSM water areas, each filled even-odd by rows) and not
  // on a bridge.
  const wet = new Uint8Array(w * h);
  for (const { type, tags = {}, geometry, members } of osm) {
    if (tags.natural !== "water" && tags.waterway !== "riverbank") continue;
    const lines = type === "relation" ? members.map((m) => m.geometry ?? []) : [geometry ?? []];
    const rows = new Map(); // row → where the rings cross it, in grid steps east
    for (const line of lines) {
      const points = line.filter(Boolean).map(toLV95);
      for (let k = 1; k < points.length; k++) {
        const [[ae, an], [be, bn]] = [points[k - 1], points[k]];
        const [ja, jb] = [(an - n0) / GRID, (bn - n0) / GRID];
        for (
          let j = Math.max(0, Math.ceil(Math.min(ja, jb)));
          j < Math.min(h, Math.max(ja, jb));
          j++
        )
          (rows.get(j) ?? rows.set(j, []).get(j)).push(
            (ae + ((j - ja) / (jb - ja)) * (be - ae) - e0) / GRID,
          );
      }
    }
    for (const [j, xs] of rows) {
      xs.sort((a, b) => a - b);
      for (let k = 1; k < xs.length; k += 2)
        for (let i = Math.max(0, Math.ceil(xs[k - 1])); i <= Math.min(w - 1, xs[k]); i++)
          wet[j * w + i] = 1;
    }
  }
  // Beside the passage under the Mittlere Brücke (src/passage.js), towards the Rhine, as water: below
  // the bridge only the passage is walked there.
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [t, river] = passageLocal(e0 + i * GRID, n0 + j * GRID);
      if (t >= 0 && t <= passageLength && river > PASSAGE.width / 2 && river <= PASSAGE.reach)
        wet[j * w + i] = 1;
    }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if (wet[j * w + i] && nearest(bridges, e0 + i * GRID, n0 + j * GRID) < 0) wet[j * w + i] = 0;

  // The grid: per point how far it is off the streets' sidewalk middles (positive in the blocks) and
  // how far inside an aisle on land (positive there, but only in the blocks).
  const blocks = new Float32Array(w * h);
  const aisle = new Float32Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [e, n] = [e0 + i * GRID, n0 + j * GRID];
      const off = Math.min(nearest(streets, e, n), BIN);
      blocks[j * w + i] = off;
      const inside = -Math.min(nearest(pedestrian, e, n), nearest(ways, e, n));
      const there = park ? within(park, [e, n]) : !PARKS.some((edge) => within(edge, [e, n]));
      aisle[j * w + i] = wet[j * w + i] || !there ? -1 : Math.min(inside, off);
    }

  // The loops where a field is 0, anticlockwise around where it is positive: in each cell, from
  // where it is left to where it is entered next, anticlockwise, so saddles part. Lines running off
  // the grid are left out.
  const CORNERS = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  function contours(field) {
    const value = (i, j) => field[j * w + i];
    // The key and point of the cell's edge from corner k to k + 1.
    const edge = (i, j, k) => {
      const [[ai, aj], [bi, bj]] = [CORNERS[k], CORNERS[(k + 1) % 4]];
      const [si, sj] = [i + Math.min(ai, bi), j + Math.min(aj, bj)];
      const [di, dj] = [+(ai !== bi), +(aj !== bj)];
      const [a, b] = [value(si, sj), value(si + di, sj + dj)];
      const t = a / (a - b);
      return {
        key: `${si},${sj},${di}`,
        at: [e0 + (si + t * di) * GRID, n0 + (sj + t * dj) * GRID],
      };
    };
    const after = new Map(); // edge key → the next one's along the loop
    const points = new Map(); // edge key → point
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const inside = CORNERS.map(([di, dj]) => value(i + di, j + dj) > 0);
        for (let k = 0; k < 4; k++) {
          if (!inside[k] || inside[(k + 1) % 4]) continue; // not left here
          let m = (k + 1) % 4;
          while (inside[m] || !inside[(m + 1) % 4]) m = (m + 1) % 4; // entered here
          const [out, back] = [edge(i, j, k), edge(i, j, m)];
          after.set(out.key, back.key);
          points.set(out.key, out.at).set(back.key, back.at);
        }
      }
    const loops = [];
    for (const start of after.keys()) {
      if (!points.has(start)) continue;
      const loop = [];
      let key = start;
      do {
        loop.push(points.get(key));
        points.delete(key);
        key = after.get(key);
      } while (points.has(key));
      if (key === start) loops.push(loop); // else a piece of a line running off the grid
    }
    return loops;
  }

  // Its share of points on water (sidewalks of streets along a bank), checked at the grid point
  // nearest each.
  const onWater = (points) =>
    points.filter(([e, n]) => wet[Math.round((n - n0) / GRID) * w + Math.round((e - e0) / GRID)])
      .length / points.length;
  const kept = (loops) =>
    loops.filter(
      (points) =>
        Math.abs(area(points)) > SMALLEST &&
        onWater(points) < WETTEST &&
        length(points) >= SHORTEST &&
        housed(points) <= HOUSED,
    );
  return park ? [[], kept(contours(aisle))] : [kept(contours(blocks)), kept(contours(aisle))];
}

const area = (points) =>
  points.reduce((sum, [e, n], i) => {
    const [pe, pn] = points.at(i - 1);
    return sum + (pe * n - e * pn) / 2;
  }, 0);
// Douglas–Peucker; a closed line keeps at least its point furthest from the start.
function simplified(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let [far, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const [e, n] = points[i];
    const d = length
      ? Math.abs((b[0] - a[0]) * (a[1] - n) - (a[0] - e) * (b[1] - a[1])) / length
      : Math.hypot(e - a[0], n - a[1]);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= SIMPLIFY) return [a, b];
  return [...simplified(points.slice(0, at + 1)).slice(0, -1), ...simplified(points.slice(at))];
}
// Whether a closed line crosses itself.
const ccw = (a, b, c) => (c[1] - a[1]) * (b[0] - a[0]) > (b[1] - a[1]) * (c[0] - a[0]);
const crosses = (a, b, c, d) => ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
const tangled = (points) =>
  points.some((a, i) =>
    points.some(
      (c, j) =>
        j > i + 1 &&
        (j + 1) % points.length !== i &&
        crosses(a, points[i + 1], c, points[(j + 1) % points.length]),
    ),
  );
// A loop as written: in steps of the area's grid, without repeated points; at least three.
function written(points, kind = 0) {
  const steps = simplified([...points, points[0]])
    .slice(0, -1)
    .map(([e, n]) => [Math.round((e - E_MIN) * TREE_GRID), Math.round((N_MAX - n) * TREE_GRID)])
    .filter(([x, z], i, all) => x !== all.at(i - 1)[0] || z !== all.at(i - 1)[1]);
  if (steps.length < 3 || tangled(steps)) return [];
  return [steps.length + kind, ...steps.flat()];
}
// The buildings' roofs, each triangle seen from above ([e, n] thrice) under the keys of the ROOF
// meter squares it reaches into; a loop's share of points under one.
const ROOF = 20;
const roofKey = (e, n) => Math.floor(e / ROOF) * 100000 + Math.floor(n / ROOF);
const roofs = new Map();
{
  const city = readFileSync(join(PUBLIC, "basel.bin"));
  let mesh;
  readCity(
    city.buffer.slice(city.byteOffset, city.byteOffset + city.length),
    (scale, x, y, z, normalized) => (mesh = { s: normalized ? scale / 32767 : scale, x, z }),
    (number, pos, roof) => {
      const at = (v) => [
        pos[3 * v] * mesh.s + mesh.x + LV95[0],
        LV95[1] - pos[3 * v + 2] * mesh.s - mesh.z,
      ];
      for (let i = 0; i < roof.length; i += 3) {
        const t = [at(roof[i]), at(roof[i + 1]), at(roof[i + 2])];
        const [es, ns] = [t.map(([e]) => e), t.map(([, n]) => n)];
        for (let e = Math.min(...es); e < Math.max(...es) + ROOF; e += ROOF)
          for (let n = Math.min(...ns); n < Math.max(...ns) + ROOF; n += ROOF) {
            const key = roofKey(e, n);
            if (!roofs.has(key)) roofs.set(key, []);
            if (roofs.get(key).at(-1) !== t) roofs.get(key).push(t);
          }
      }
    },
  );
}
const side = ([ae, an], [be, bn], e, n) => (be - ae) * (n - an) - (bn - an) * (e - ae);
const housed = (points) =>
  points.filter(([e, n]) =>
    (roofs.get(roofKey(e, n)) ?? []).some(([a, b, c]) => {
      const [d1, d2, d3] = [side(a, b, e, n), side(b, c, e, n), side(c, a, e, n)];
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    }),
  ).length / points.length;
const length = (points) =>
  points.reduce(
    (sum, [e, n], i) => sum + Math.hypot(e - points.at(i - 1)[0], n - points.at(i - 1)[1]),
    0,
  );
// Busy: most of its points nearer pedestrian streets than other ways.
const busy = (points) =>
  points.filter(([e, n]) => nearest(pedestrian, e, n) < nearest(ways, e, n)).length >
  points.length / 2;
// At the passage under the Mittlere Brücke only its corridors are walked (src/passage.js): below,
// the passage; above, the bridge's sidewalks, CORRIDOR meters either side. A loop is cut where it
// leaves them there or goes from one level to the other where they cross, each piece walked
// there and back.
const CORRIDOR = 1.5;
const corridors = PASSAGE.sidewalks.map((line) => line.map(([lat, lon]) => toLV95({ lat, lon })));
// A point's place: "" outside, "below", "above", "both" where they cross, or null elsewhere.
function place([e, n]) {
  const [t, river] = passageLocal(e, n);
  if (t < 0 || t > passageLength || river < -PASSAGE.street || river > PASSAGE.reach) return "";
  const below = Math.abs(river) <= PASSAGE.width / 2;
  const above = corridors.some(([[ae, an], [be, bn]]) => {
    const [de, dn] = [be - ae, bn - an];
    const f = Math.min(Math.max(((e - ae) * de + (n - an) * dn) / (de * de + dn * dn), 0), 1);
    return Math.hypot(ae + f * de - e, an + f * dn - n) <= CORRIDOR;
  });
  return below && above ? "both" : below ? "below" : above ? "above" : null;
}
function cut(points) {
  const dense = points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / GRID);
    return Array.from({ length: steps }, (_, k) => [
      a[0] + ((b[0] - a[0]) * k) / steps,
      a[1] + ((b[1] - a[1]) * k) / steps,
    ]);
  });
  const places = dense.map(place);
  const start = places.indexOf(null);
  if (start < 0 && !(places.includes("below") && places.includes("above"))) return [points];
  const pieces = [[]];
  let level = ""; // of the piece, once known
  for (let k = 1; k <= dense.length; k++) {
    const i = (start + k) % dense.length; // from a cut, if any
    const at = places[i];
    if (at === null || (level && at !== "both" && at && at !== level)) {
      if (pieces.at(-1).length) pieces.push([]);
      level = at === null ? "" : at;
      if (at === null) continue;
    }
    if (at === "") level = "";
    else if (at !== "both") level = at;
    pieces.at(-1).push(dense[i]);
  }
  return pieces
    .filter((piece) => piece.length > 2)
    .map((piece) => [...piece, ...piece.slice(1, -1).reverse()]);
}
const areas = [
  traced(BOX, MARGIN),
  ...PARKS.map((park) => {
    const [es, ns] = [0, 1].map((k) => park.map((p) => p[k]));
    const box = {
      e0: Math.min(...es),
      e1: Math.max(...es),
      n0: Math.min(...ns),
      n1: Math.max(...ns),
    };
    return traced(box, PARK_MARGIN, park);
  }),
];
const [sidewalks, aisles] = areas[0].map((loops) => loops.flatMap(cut));
const parks = areas.slice(1).flat(2);
const data = [
  ...sidewalks.flatMap((points) => written(points)),
  ...aisles.flatMap((points) => written(points, busy(points) ? BUSY : 0)),
  ...parks.flatMap((points) => written(points, QUIET)),
];
writeFileSync(join(PUBLIC, "walks.bin"), new Uint16Array(data));
console.log(
  `${sidewalks.length} + ${aisles.length} + ${parks.length} loops, ${data.length * 2} bytes`,
);
