// The street map ("Street map" in the menu, src/streetmap.js): a street map in openstreetmap.org's
// manner from data/osm.json (tools/osm.mjs), cut to the area, into public/streetmap.bin: as JSON
// the land's and the buildings' color and the styles ({ fill } or as lineStyles gives them, fixed
// at ZOOM); then, packed (tools/pack.mjs), the geometries (their rings, per ring its points in
// tenths of a meter from the area's north-west corner, each as the step from the point before)
// and the shapes in drawing order (style, whether closed, geometry).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { E_MIN, E_MAX, N_MIN, N_MAX, PUBLIC } from "./area.mjs";
import { osmElements, toLV95, roadWidth, onBridge, joinRings } from "./osm.mjs";
import { Bytes } from "./pack.mjs";

const LAND = "#f2efe9";
const BUILDING = "#d9d0c9"; // src/main.js draws the roofs of public/basel.bin in it
const WATER = "#aad3df";
const has = (value, ...values) => values.includes(value);

// An area's [order, color], or null: land use under green under water under paved squares.
function areaStyle(t) {
  if (t.natural === "water" || has(t.landuse, "basin", "reservoir") || t.waterway === "riverbank")
    return [3, WATER];
  if (t.leisure === "swimming_pool") return [3, WATER];
  if (t["area:highway"] || t.place === "square" || (t.highway && t.area === "yes"))
    return [4, "#dddde8"];
  if (t.amenity === "parking") return [2, "#eeeeee"];
  if (t.railway === "platform" || t.highway === "platform") return [2, "#bbbbbb"];
  if (has(t.amenity, "school", "university", "college", "kindergarten", "hospital"))
    return [2, "#ffffe5"];
  if (has(t.natural, "beach", "sand")) return [1, "#fff1ba"];
  if (t.leisure === "pitch") return [2, "#aae0cb"];
  if (has(t.leisure, "playground", "sports_centre", "stadium")) return [1, "#dffce2"];
  if (t.leisure === "golf_course") return [1, "#def6c0"];
  if (has(t.leisure, "park", "dog_park", "common")) return [1, "#c8facc"];
  if (t.leisure === "garden") return [1, "#cdebb0"];
  if (t.landuse === "forest" || t.natural === "wood") return [1, "#add19e"];
  if (t.natural === "scrub") return [1, "#c8d7ab"];
  if (has(t.natural, "heath", "wetland")) return [1, "#d6d99f"];
  if (t.natural === "grassland" || has(t.landuse, "grass", "meadow", "village_green"))
    return [1, "#cdebb0"];
  if (t.landuse === "recreation_ground") return [1, "#dffce2"];
  if (t.landuse === "cemetery") return [1, "#aacbaf"];
  if (t.landuse === "allotments") return [1, "#c9e1bf"];
  if (has(t.landuse, "orchard", "vineyard", "plant_nursery")) return [1, "#aedfa3"];
  if (t.landuse === "flowerbed") return [1, "#cdebb0"];
  if (t.landuse === "farmland") return [0, "#eef0d5"];
  if (t.landuse === "residential") return [0, "#e0dfdf"];
  if (t.landuse === "commercial") return [0, "#f2dad9"];
  if (t.landuse === "retail") return [0, "#ffd6d1"];
  if (has(t.landuse, "industrial", "railway")) return [0, "#ebdbe8"];
  if (has(t.landuse, "construction", "brownfield")) return [0, "#c7c7b4"];
  if (t.landuse === "garages") return [0, "#dfddce"];
  return null;
}

// Paths and railways as openstreetmap.org draws them (its style openstreetmap-carto:
// line-widths.yaml, roads.mss): widths in px at zooms 12 to 20, of which fixed takes ZOOM's.
const Z = (...px) => px; // zooms 12, 13, …, 20
const add = (a, k) => a.map((v) => (v ? v + k : 0));
// Roads by kind: [fill, casing], at their true width (roadWidth, as tools/map.mjs draws the
// ground) with the casing outside it, so the edges lie where the ground's curbs do.
const ROADS = {
  motorway: ["#e892a2", "#dc2a67"],
  trunk: ["#f9b29c", "#c84e2f"],
  primary: ["#fcd6a4", "#a06b00"],
  secondary: ["#f7fabf", "#707d05"],
  tertiary: ["#ffffff", "#8f8f8f"],
  unclassified: ["#ffffff", "#bbbbbb"],
  residential: ["#ffffff", "#bbbbbb"],
  living_street: ["#ededed", "#bbbbbb"],
  pedestrian: ["#dddde8", "#999999"],
  road: ["#dddddd", "#bbbbbb"],
  service: ["#ffffff", "#bbbbbb"],
};
const CASING = 0.8; // meters each side, openstreetmap.org's casing of 1 px at zoom 17
const RANK = Object.keys(ROADS);
// Paths: [color, widths, dash [on, off] px].
const PATHS = {
  footway: ["#fa8072", Z(0, 0, 0.7, 1, 1.3, 1.3, 1.3, 1.6, 1.6), [2, 3]],
  path: ["#fa8072", Z(0, 0, 0.7, 1, 1.3, 1.3, 1.3, 1.6, 1.6), [2, 3]],
  corridor: ["#fa8072", Z(0, 0, 0.7, 1, 1.3, 1.3, 1.3, 1.6, 1.6), [2, 3]],
  steps: ["#fa8072", Z(0, 0, 0.7, 3, 3, 3, 3, 3, 3), [2, 1]],
  cycleway: ["#0000ff", Z(0, 0.7, 0.7, 0.9, 0.9, 0.9, 1, 1.3, 1.3), [2, 3]],
  bridleway: ["#008000", Z(0, 0.3, 0.3, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2), [4, 2]],
  track: ["#996600", Z(0, 0.5, 0.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5), [5, 4]],
};
const RAIL = Z(2, 3, 3, 3, 3, 3, 4, 4, 4);
const RAIL_LIGHT = Z(0.75, 1, 1, 1, 1, 1, 2, 2, 2);
const SIDING = Z(0, 2, 2, 2, 2, 2, 3, 3, 3);
const SIDING_LIGHT = Z(0, 0.8, 0.8, 0.8, 0.8, 0.8, 1, 1, 1);
const TRAM = Z(0.75, 0.75, 1, 1.5, 1.5, 2, 2, 2, 2);
const BLACK = "#000000";
const WHITE = "#ffffff";

// A color halfway to white, for what is in a tunnel.
const pale = (hex) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round((parseInt(hex.slice(i, i + 2), 16) + 255) / 2)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

// A line's styles [order, { stroke, widths (px) or width (m), dash: [on, off] px, opacity, butt:
// square ends }], or none: casings under all roads, the wider kinds on top; a bridge's over
// everything with a black edge; a tunnel's pale with a dashed edge, over the areas but under the
// other lines.
function lineStyles(t) {
  const styles = lineKind(t);
  if (!(t.tunnel && t.tunnel !== "no")) return styles;
  return styles.map(([order, s]) => [
    4 + (order - 5) / 20,
    { ...s, stroke: pale(s.stroke), ...(s.casing ? { dash: [4, 2] } : {}) },
  ]);
}
function lineKind(t) {
  const bridge = onBridge(t) && !(t.tunnel && t.tunnel !== "no") ? 20 : 0;
  // On a bridge a line that is no road lies on a deck: white with a black edge.
  const deck = (order, black, white) =>
    bridge
      ? [
          [bridge + order - 0.2, { stroke: BLACK, widths: black, butt: 1 }],
          [bridge + order - 0.1, { stroke: WHITE, widths: white, butt: 1 }],
        ]
      : [];
  // Rivers and streams under the water's areas.
  if (has(t.waterway, "river", "canal")) return [[2.9, { stroke: WATER, width: 10 }]];
  if (has(t.waterway, "stream", "ditch", "drain")) return [[2.9, { stroke: WATER, width: 2 }]];
  if (t.railway === "rail") {
    const side = Boolean(t.service);
    const [dark, light] = side ? [SIDING, SIDING_LIGHT] : [RAIL, RAIL_LIGHT];
    return [
      ...deck(12, add(dark, side ? 2.7 : 3.5), add(dark, side ? 2 : 2)),
      [bridge + 12, { stroke: side ? "#aaaaaa" : "#707070", widths: dark }],
      [bridge + 12.1, { stroke: WHITE, widths: light, dash: [8, 8] }],
    ];
  }
  if (has(t.railway, "light_rail", "narrow_gauge"))
    return [
      ...deck(12, Z(0, 0, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5), Z(0, 0, 4, 4, 4, 4, 4, 4, 4)),
      [bridge + 12, { stroke: "#666666", widths: Z(1.25, 1.5, 2, 2, 2, 2, 2, 2, 2) }],
    ];
  if (t.railway === "tram")
    return [
      ...deck(13, Z(0, 4, 4, 5, 5, 5, 5, 5, 5), Z(0, 3, 3, 4, 4, 4, 4, 4, 4)),
      [bridge + 13, { stroke: "#6e6e6e", widths: TRAM }],
    ];
  if (t.railway === "platform" || t.highway === "platform")
    return [[bridge + 8, { stroke: "#bbbbbb", widths: Z(0, 0, 0, 0, 6, 6, 6, 6, 6) }]];
  const kind = t.highway?.replace(/_link$/, "");
  if (PATHS[kind]) {
    const [color, widths, dash] = PATHS[kind];
    return [
      ...deck(9, add(widths, 3), add(widths, 2)),
      [bridge + 8.9, { stroke: WHITE, widths: add(widths, 2), opacity: 0.4 }],
      [bridge + 9, { stroke: color, widths, dash }],
    ];
  }
  if (!ROADS[kind]) return [];
  const [fill, casing] = ROADS[kind];
  const width = roadWidth(t.highway);
  const top = bridge + 7 + (RANK.length - RANK.indexOf(kind)) / 100;
  // On a bridge its black edge stands for the casing, so none sticks out round at its ends.
  return [
    bridge
      ? [top - 0.5, { stroke: BLACK, width: width + 3 * CASING, butt: 1 }]
      : [6, { stroke: casing, width: width + 2 * CASING, casing: true }],
    [top, { stroke: fill, width }],
  ];
}

// Points in tenths of a meter from the area's north-west corner.
const SIDE = (E_MAX - E_MIN) * 10;
const DEPTH = (N_MAX - N_MIN) * 10;
const tenths = (points) =>
  points.filter(Boolean).map((p) => {
    const [e, n] = toLV95(p);
    return [Math.round((e - E_MIN) * 10), Math.round((N_MAX - n) * 10)];
  }); // nodes outside the query box are null

// A ring cut to the area (Sutherland–Hodgman), or null if nothing is left.
function cutRing(ring) {
  let points = ring;
  for (const [axis, limit, keep] of [
    [0, 0, (v) => v >= 0],
    [0, SIDE, (v) => v <= SIDE],
    [1, 0, (v) => v >= 0],
    [1, DEPTH, (v) => v <= DEPTH],
  ]) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const [a, b] = [points[i], points[(i + 1) % points.length]];
      if (keep(a[axis])) out.push(a);
      if (keep(a[axis]) !== keep(b[axis])) {
        const f = (limit - a[axis]) / (b[axis] - a[axis]);
        out.push([0, 1].map((k) => Math.round(a[k] + (b[k] - a[k]) * f)));
      }
    }
    points = out;
    if (points.length < 3) return null;
  }
  return points;
}

// A line cut to the area: its pieces inside (Liang–Barsky per segment).
function cutLine(line) {
  const pieces = [];
  let piece = null;
  for (let i = 1; i < line.length; i++) {
    let [t0, t1] = [0, 1];
    const [a, b] = [line[i - 1], line[i]];
    const d = [b[0] - a[0], b[1] - a[1]];
    const inside = [
      [-d[0], a[0]],
      [d[0], SIDE - a[0]],
      [-d[1], a[1]],
      [d[1], DEPTH - a[1]],
    ].every(([p, q]) => {
      if (p === 0) return q >= 0;
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
      return t0 <= t1;
    });
    if (!inside) {
      piece = null;
      continue;
    }
    const at = (t) => [0, 1].map((k) => Math.round(a[k] + d[k] * t));
    if (!piece || t0 > 0) pieces.push((piece = [at(t0)]));
    piece.push(at(t1));
    if (t1 < 1) piece = null;
  }
  return pieces.filter((p) => p.length > 1);
}

// The shapes: { order, style, closed, rings }.
const shapes = [];
for (const el of await osmElements()) {
  const tags = el.tags ?? {};
  if (el.type === "relation") {
    const area = areaStyle(tags);
    const ways = el.members.filter((m) => m.type === "way" && m.geometry).map((m) => m.geometry);
    const rings = joinRings(ways).map(tenths).map(cutRing).filter(Boolean);
    if (area && rings.length)
      shapes.push({ order: area[0], style: { fill: area[1] }, closed: true, rings });
    continue;
  }
  if (!el.geometry) continue;
  const points = tenths(el.geometry);
  const area = el.nodes[0] === el.nodes.at(-1) && areaStyle(tags);
  if (area) {
    const ring = cutRing(points);
    if (ring)
      shapes.push({ order: area[0], style: { fill: area[1] }, closed: true, rings: [ring] });
    continue;
  }
  const pieces = cutLine(points);
  if (pieces.length)
    for (const [order, style] of lineStyles(tags))
      shapes.push({ order, style, closed: false, rings: pieces });
}
shapes.sort((a, b) => a.order - b.order);

// The street map stays as openstreetmap.org draws zoom ZOOM, where its px are about true meters in
// Basel: widths and dashes in px become meters there.
const ZOOM = 17;
const METERS = (156543.034 * Math.cos((47.56 * Math.PI) / 180)) / 2 ** ZOOM; // a px at ZOOM
const meters = (px) => Math.round(px * METERS * 100) / 100;
const fixed = ({ widths, dash, casing, ...style }) => ({
  ...style,
  ...(widths && { width: meters(widths[ZOOM - 12]) }),
  ...(dash && { dash: dash.map(meters) }),
});
const styles = [];
const styleOf = new Map();
const geometries = new Map(); // rings -> number
for (const { rings } of shapes) if (!geometries.has(rings)) geometries.set(rings, geometries.size);
const bytes = new Bytes();
bytes.number(geometries.size);
let [x, y] = [0, 0];
for (const rings of geometries.keys()) {
  bytes.number(rings.length);
  for (const ring of rings) {
    bytes.number(ring.length);
    for (const [px, py] of ring) {
      bytes.signed(px - x);
      bytes.signed(py - y);
      [x, y] = [px, py];
    }
  }
}
bytes.number(shapes.length);
let last = 0;
for (const { order, style, closed, rings } of shapes) {
  const key = `${JSON.stringify(style)} ${order >= 20}`; // a bridge's drawn over all
  if (!styleOf.has(key)) styleOf.set(key, styles.push(fixed(style)) - 1);
  bytes.number(styleOf.get(key) * 2 + (closed ? 1 : 0));
  bytes.signed(geometries.get(rings) - last);
  last = geometries.get(rings);
}
const json = Buffer.from(JSON.stringify({ land: LAND, building: BUILDING, styles }));
writeFileSync(
  join(PUBLIC, "streetmap.bin"),
  Buffer.concat([
    Buffer.from(new Uint32Array([json.length]).buffer),
    json,
    Buffer.from(bytes.list),
  ]),
);
console.log(`streetmap.bin: ${shapes.length} shapes in ${styles.length} styles`);
