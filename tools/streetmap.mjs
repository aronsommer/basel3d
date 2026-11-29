// The street map (the button "Street map", src/streetmap.js): a street map in openstreetmap.org's
// manner from data/osm.json (tools/osm.mjs) and data/osm-streetmap.json, styled as
// tools/streetmap-style.mjs says, cut to the area, into public/streetmap.bin: as JSON the land's
// and the buildings' color, the single trees' style, the styles (as areaStyles, lineStyles and
// extraStyles give them, fixed at ZOOM; patterns from public/patterns/), the names' styles and
// the names; then, packed (tools/pack.mjs), the geometries (their rings, per ring its points in
// tenths of a meter from the area's north-west corner, each as the step from the point before),
// the shapes in drawing order (style, whether closed, geometry) and the names along their lines
// (style, name, the line's points as the geometries').
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BBOX_WGS84, DATA, E_MIN, E_MAX, N_MIN, N_MAX, PUBLIC } from "./area.mjs";
import { osmElements, overpass, toLV95, onBridge, joinRings } from "./osm.mjs";
import { Bytes } from "./pack.mjs";
import { COLORS as C, POIS, RULES, WIDTHS } from "./streetmap-style.mjs";

const LAND = C["land-color"];
const BUILDING = C["building-fill"]; // src/main.js draws the roofs of public/basel.bin in it
const WATER = C["water-color"];
const PATTERNS = join(PUBLIC, "patterns");
const has = (value, ...values) => values.includes(value);

// The street map stays as openstreetmap.org draws zoom ZOOM, where its px are about true meters in
// Basel: widths and dashes in px become meters there.
const ZOOM = 17;
const METERS = (156543.034 * Math.cos((47.56 * Math.PI) / 180)) / 2 ** ZOOM; // a px at ZOOM
const meters = (px) => Math.round(px * METERS * 100) / 100;

// Whether a part of a selector (#layer[key='value'][zoom>=13]::attachment) holds for tags at
// ZOOM, tags.layer being the layer and tags.attachment, if given, the attachment; an area is
// as large as tags.way_pixels says, else as large as any.
function matches(part, tags) {
  const id = /^#([\w-]+)/.exec(part);
  const attachment = /::([\w-]+)/.exec(part)?.[1];
  if ((id && id[1] !== tags.layer) || part.startsWith(".")) return false;
  if (tags.attachment && attachment && attachment !== tags.attachment) return false;
  for (const [, key, op, raw] of part.matchAll(/\["?([\w:-]+)"?(>=|<=|!=|=|>|<)([^\]]+)\]/g)) {
    const have =
      key === "zoom"
        ? ZOOM
        : key === "way_pixels"
          ? (tags.way_pixels ?? Infinity)
          : (tags[key] ?? null);
    const want = raw === "null" ? null : raw.startsWith("'") ? raw.slice(1, -1) : +raw;
    if (op === "=" ? have !== want : op === "!=" ? have === want : !compare[op](have, want))
      return false;
  }
  return true;
}
const compare = {
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
};
// The declarations of RULES' sheet that apply to tags, a nested rule's over its parent's.
function declarations(sheet, tags, out = {}) {
  const nested = [];
  for (const [key, value] of Object.entries(sheet))
    if (value?.constructor === Object) nested.push([key, value]);
    else out[key] = value;
  for (const [key, value] of nested)
    if (key.split(",").some((part) => part.trim() && matches(part.trim(), tags)))
      declarations(value, tags, out);
  return out;
}

// Single trees and rows of trees.
const TREE = declarations(RULES["amenity-points"], { layer: "trees", natural: "tree" });
const TREE_ROW = declarations(RULES["amenity-points"], { layer: "trees", natural: "tree_row" });

// An area's feature as the style names it (key_value), or null.
const FEATURES = [
  ["aeroway", "apron aerodrome"],
  ["golf", "rough fairway driving_range water_hazard green bunker tee"],
  [
    "amenity",
    "bicycle_parking motorcycle_parking university college school taxi hospital kindergarten grave_yard prison place_of_worship clinic ferry_terminal marketplace community_centre social_facility arts_centre parking_space bus_station fire_station police",
  ],
  ["wetland"],
  ["power", "plant substation generator"],
  [
    "landuse",
    "quarry vineyard orchard cemetery residential garages meadow grass allotments forest farmyard farmland greenhouse_horticulture recreation_ground village_green retail industrial railway commercial brownfield landfill salt_pond construction plant_nursery religious flowerbed",
  ],
  [
    "leisure",
    "swimming_pool playground park garden golf_course miniature_golf sports_centre stadium pitch ice_rink track dog_park fitness_station water_park",
  ],
  ["man_made", "works wastewater_plant water_works"],
  ["natural", "beach shoal heath grassland wood sand scree shingle bare_rock scrub"],
  ["shop"],
  ["tourism", "camp_site caravan_site picnic_site"],
  ["highway", "services rest_area"],
  ["railway", "station"],
].map(([key, values]) => [key, values?.split(" ")]);
function featureOf(t) {
  for (const [key, values] of FEATURES) {
    if (key === "wetland") {
      const value = t.natural === "mud" ? "mud" : t.natural === "wetland" ? t.wetland : null;
      if (value) return `wetland_${value}`;
    } else if (key === "shop") {
      if (t.shop === "mall" && t.location !== "underground") return "shop_mall";
    } else if (values.includes(t[key])) return `${key}_${t[key]}`;
    else if (key === "amenity" && t.amenity === "parking" && t.parking !== "underground")
      return "amenity_parking";
  }
  return null;
}
// Built-up land use under the other land cover, under parking, schools and pitches.
const LOW = new Set(
  "farmland farmyard greenhouse_horticulture residential commercial retail industrial railway construction brownfield landfill garages religious"
    .split(" ")
    .map((v) => `landuse_${v}`),
);

// A pattern file's style keys: its name and its tile's size in meters (read once per file).
const tiles = new Map();
function pattern(url, opacity = 1) {
  const name = url.match(/([\w-]+\.(svg|png))/)[1];
  if (!tiles.has(name)) {
    const file = readFileSync(join(PATTERNS, name));
    const size = name.endsWith(".png")
      ? [file.readUInt32BE(16), file.readUInt32BE(20)]
      : ["width", "height"].map((k) => +file.toString().match(new RegExp(`\\b${k}="([\\d.]+)`))[1]);
    tiles.set(name, size.map(meters));
  }
  return { pattern: name, tile: tiles.get(name), ...(opacity < 1 && { opacity }) };
}

// An area's styles [order, style]: { fill, opacity } or { pattern, tile, opacity } for the area,
// { stroke, width or px, opacity, loop } along its rings. Water over the land cover, the land
// cover's patterns over the water.
function areaStyles(t) {
  if (t.natural === "water" || has(t.landuse, "basin", "reservoir") || t.waterway === "riverbank")
    return [[3, { fill: WATER }]];
  // Squares and platforms: their edge under the roads' casings, their fill over them.
  const tunnel = has(t.tunnel, "yes", "building_passage", "avalanche_protector");
  const highway =
    (t.area === "yes" && has(t.highway, "pedestrian", "footway", "service", "living_street")) ||
    t.highway === "platform"
      ? `highway_${t.highway}`
      : t.railway === "platform" && t.location !== "underground" && !tunnel
        ? "railway_platform"
        : null;
  if (highway) {
    const edge = declarations(RULES.roads, { layer: "highway-area-casing", feature: highway });
    const fill = declarations(RULES.roads, { layer: "highway-area-fill", feature: highway });
    return [
      ...(edge["line-color"]
        ? [[5.9, { stroke: edge["line-color"], px: edge["line-width"], loop: 1 }]]
        : []),
      ...(fill["polygon-fill"] ? [[6.5, { fill: fill["polygon-fill"] }]] : []),
    ];
  }
  const feature = featureOf(t);
  const religion = has(t.religion, "christian", "jewish", "muslim") ? t.religion : "INT-generic";
  const sheet = RULES.landcover;
  const cover = feature ? declarations(sheet, { layer: "landcover", feature, religion }) : {};
  const symbols = declarations(sheet, {
    layer: "landcover-area-symbols",
    ...t,
    natural: t.landuse === "forest" ? "wood" : t.natural,
    int_wetland:
      t.natural === "mud" ? "mud" : t.natural === "wetland" ? (t.wetland ?? "wetland") : null,
  });
  const overlay = declarations(sheet, { layer: "landuse-overlay", ...t });
  const order =
    feature === "leisure_swimming_pool"
      ? 3
      : LOW.has(feature)
        ? 0
        : feature?.startsWith("amenity_") || has(feature, "leisure_pitch", "leisure_track")
          ? 2
          : 1;
  const styles = [];
  const add = (at, d) => {
    if (d["polygon-fill"])
      styles.push([
        at,
        { fill: d["polygon-fill"], ...(d["polygon-opacity"] && { opacity: d["polygon-opacity"] }) },
      ]);
    if (d["polygon-pattern-file"])
      styles.push([
        at + 0.001,
        pattern(d["polygon-pattern-file"], (d["polygon-pattern-opacity"] ?? 1) * (d.opacity ?? 1)),
      ]);
    if (d["line-color"] && d["line-width"])
      styles.push([
        at + 0.002,
        {
          stroke: d["line-color"],
          width: meters(d["line-width"]),
          ...(d["line-opacity"] && { opacity: d["line-opacity"] }),
          loop: 1,
        },
      ]);
  };
  add(order, cover);
  add(3.5, symbols);
  add(4.6, overlay);
  return styles;
}

const UNPAVED =
  "unpaved compacted dirt earth fine_gravel grass grass_paver gravel ground mud pebblestone salt sand woodchips clay ice snow".split(
    " ",
  );
const PAVED =
  "paved asphalt cobblestone cobblestone:flattened sett concrete concrete:lanes concrete:plates paving_stones metal wood unhewn_cobblestone".split(
    " ",
  );
const MOTOR_ROADS =
  "motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link tertiary tertiary_link residential unclassified living_street service road".split(
    " ",
  );
// The z_order of roads and railways: the higher, the later drawn in a layer.
const Z_ORDER = {
  highway: {
    motorway: 380,
    trunk: 370,
    primary: 360,
    secondary: 350,
    tertiary: 340,
    residential: 330,
    unclassified: 330,
    road: 330,
    living_street: 320,
    pedestrian: 310,
    raceway: 300,
    motorway_link: 240,
    trunk_link: 230,
    primary_link: 220,
    secondary_link: 210,
    tertiary_link: 200,
    busway: 190,
    bus_guideway: 180,
    service: 150,
    track: 110,
    path: 100,
    footway: 100,
    bridleway: 100,
    cycleway: 100,
    steps: 90,
    platform: 90,
  },
  railway: {
    rail: 440,
    subway: 420,
    narrow_gauge: 420,
    light_rail: 420,
    funicular: 420,
    preserved: 420,
    monorail: 420,
    miniature: 420,
    turntable: 420,
    tram: 410,
    disused: 400,
  },
};
const SERVICE_RAILWAYS = "rail tram light_rail subway funicular narrow_gauge monorail".split(" ");
// An access value as yes, restricted, no or unrecognised, or null.
function intAccess(value, restricted) {
  if (value == null) return null;
  if (has(value, "yes", "designated", "permissive")) return "yes";
  if (has(value, "destination", "delivery", "customers")) return restricted ? "restricted" : "yes";
  if (has(value, "no", "permit", "private", "agricultural", "forestry", "agricultural;forestry"))
    return "no";
  return "unrecognised";
}
// A path's type: a path for bicycles or horses as a cycleway or bridleway.
const pathType = (t) =>
  t.bicycle === "designated" ? "cycleway" : t.horse === "designated" ? "bridleway" : "path";
// A road's access for those it is for.
function roadAccess(t) {
  const known = (v) => (v === "unknown" ? null : v);
  if (MOTOR_ROADS.includes(t.highway))
    return intAccess(
      known(t.motorcar) ?? known(t.motor_vehicle) ?? known(t.vehicle) ?? t.access,
      true,
    );
  if (t.highway === "path") {
    const type = pathType(t);
    if (type === "cycleway") return intAccess(t.bicycle, false);
    if (type === "bridleway") return intAccess(t.horse, false);
    return intAccess(known(t.foot) ?? t.access, false);
  }
  if (t.highway === "pedestrian") return intAccess(known(t.foot) ?? t.access, true);
  if (has(t.highway, "footway", "steps")) return intAccess(known(t.foot) ?? t.access, false);
  if (t.highway === "cycleway") return intAccess(known(t.bicycle) ?? t.access, false);
  if (t.highway === "bridleway") return intAccess(known(t.horse) ?? t.access, false);
  return intAccess(t.access, true);
}
// A road's or railway's tags as the style's road layers see them, its widths at ZOOM, z_order
// and score (rail over roads, accessible and paved over the rest).
function roadTags(t) {
  if (t.highway) {
    const kind = t.highway === "path" ? pathType(t) : t.highway;
    const minor =
      has(t.service, "parking_aisle", "drive-through", "driveway") || t.leisure === "slipway";
    const surface = UNPAVED.includes(t.surface)
      ? "unpaved"
      : PAVED.includes(t.surface)
        ? "paved"
        : null;
    const access = roadAccess(t);
    const widths = WIDTHS[`highway_${t.highway === "service" && minor ? "service_minor" : kind}`];
    return {
      feature: `highway_${kind.replace(/_link$/, "")}`,
      link: kind.endsWith("_link") ? "yes" : "no",
      service: minor ? "INT-minor" : "INT-normal",
      tracktype: t.tracktype ?? null,
      int_surface: surface,
      int_access: access,
      z: Z_ORDER.highway[t.highway] ?? 0,
      score: 1100 + ({ no: 0, restricted: 10 }[access] ?? 20) + (surface === "unpaved" ? 0 : 1),
      widths: Object.fromEntries(
        Object.entries(widths ?? {}).map(([k, v]) => [
          k,
          Object.entries(v).findLast(([z]) => z <= ZOOM)?.[1],
        ]),
      ),
    };
  }
  const minor = SERVICE_RAILWAYS.includes(t.railway) && has(t.service, "spur", "siding", "yard");
  return {
    feature: minor ? `railway_INT-${t.railway}-service` : `railway_${t.railway}`,
    preserved: t["railway:preserved"] === "yes" ? "yes" : "no",
    z: Z_ORDER.railway[t.railway] ?? 0,
    score: 2021 + (minor ? 0 : 100),
    widths: {},
  };
}
// A width in px: a number or an expression of the road's widths ([line_width] - 2 * [casing_width]).
function pxOf(value, widths) {
  if (typeof value === "number") return value;
  return Function(`return ${value.replace(/\[(\w+)\]/g, (_, k) => widths[k] ?? NaN)}`)();
}
// An attachment's symbolizers in drawing order, and the attachments in theirs.
const PARTS = ["background/", "", "line/", "dark/", "b/", "light/", "dashes/", "access/"];
const ATTACHMENTS = ["halo", "casing", "bridges_and_tunnels_background", "fill"];

// A line's styles [order, { stroke, px or width (m), dash px, opacity, butt: square ends }, band
// (a road's or railway's layer, layer tag and attachment)], or
// none: a waterway's, a row of trees', or a road's or railway's as the style's road layers draw
// it, each by its layer tag and z_order: tunnels under the land use overlay, casings under the
// squares under the fills, bridges over all.
function lineStyles(t) {
  if (has(t.waterway, "river", "canal", "stream", "ditch", "drain")) return waterStyles(t);
  if (t.natural === "tree_row")
    return [
      [
        40,
        { stroke: TREE_ROW["line-color"], px: TREE_ROW["line-width"], opacity: TREE_ROW.opacity },
      ],
    ];
  if (!t.highway && !t.railway) return [];
  const tunnel =
    has(t.tunnel, "yes", "building_passage", "avalanche_protector") || t.covered === "yes";
  const road = roadTags(t);
  const level = Math.max(-5, Math.min(5, parseInt(t.layer) || 0)) + 5; // 0 to 10
  const later = road.z / 1e5 + road.score / 1e9;
  const layers = tunnel
    ? [["tunnels", (a) => 4 + (level * 4 + a) / 100]]
    : onBridge(t)
      ? [["bridges", (a) => 20 + (level * 4 + a) / 10]]
      : [
          ["roads-casing", () => 6 + level / 100],
          ["roads-fill", () => 7 + level / 100],
        ];
  const styles = [];
  for (const [layer, orderOf] of layers)
    ATTACHMENTS.forEach((attachment, a) => {
      const tags = { layer, attachment, ...road };
      let d = declarations(RULES.roads, tags);
      // An unpaved road's pattern is left out: its fill as if paved.
      if (d["line-pattern-file"] && !d["line-color"])
        d = declarations(RULES.roads, { ...tags, int_surface: "paved" });
      PARTS.forEach((part, k) => {
        const color = d[`${part}line-color`];
        const width = d[`${part}line-width`];
        const px = width == null ? NaN : pxOf(width, road.widths);
        if (!color || !(px > 0)) return;
        const dash = d[`${part}line-dasharray`];
        styles.push([
          orderOf(a) + k / 1e3 + later,
          {
            stroke: color,
            px,
            ...(Array.isArray(dash) && { dash }),
            ...(d[`${part}line-opacity`] != null && { opacity: d[`${part}line-opacity`] }),
            ...(!has(d[`${part}line-cap`], "round", "square") && { butt: 1 }),
          },
          `${layer} ${level} ${attachment}`,
        ]);
      });
    });
  return styles;
}

// A waterway's styles under the water's areas: its glow, background, water and fill in a tunnel.
function waterStyles(t) {
  const d = declarations(RULES.water, {
    layer: "water-lines",
    feature: `waterway_${t.waterway}`,
    int_bridge_tunnel: t.tunnel && t.tunnel !== "no" ? "tunnel" : onBridge(t) ? "bridge" : "no",
    int_intermittent: t.intermittent === "yes" ? "yes" : "no",
  });
  return ["", "background/", "water/", "tunnelfill/"].flatMap((part, i) =>
    d[`${part}line-width`] && d[`${part}line-color`]
      ? [
          [
            2.86 + i / 100,
            {
              stroke: d[`${part}line-color`],
              px: d[`${part}line-width`],
              ...(d[`${part}line-dasharray`] && { dash: d[`${part}line-dasharray`] }),
              ...(d[`${part}line-opacity`] && { opacity: d[`${part}line-opacity`] }),
            },
          ],
        ]
      : [],
  );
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

// Barriers, power lines, piers, bridges' areas, ferries and administrative boundaries (their
// lines only inside the query's box), which data/osm.json leaves out: once into
// data/osm-streetmap.json.
const [w, s, e, n] = BBOX_WGS84.split(",");
const extra = await overpass(
  `[out:json][timeout:300][bbox:${s},${w},${n},${e}];(way[barrier];way[historic=citywalls];way[power~"^(line|minor_line)$"];way[man_made~"^(pier|breakwater|groyne|bridge)$"];relation[man_made=bridge];way[route=ferry];relation[boundary=administrative][admin_level~"^([2-9]|10)$"];);out geom(${s},${w},${n},${e});`,
  join(DATA, "osm-streetmap.json"),
);
const BARRIERS = "chain city_wall ditch fence guard_rail handrail hedge retaining_wall wall".split(
  " ",
);
// A pier's or bridge's area styles: over the water, under the tunnels.
function pierStyles(t, closed) {
  if (t.man_made === "bridge")
    return closed
      ? [[3.8, { fill: RULES.buildings["#bridge"]["[zoom>=12]"]["polygon-fill"] }]]
      : [];
  if (!has(t.man_made, "pier", "breakwater", "groyne")) return [];
  const d = declarations(RULES["water-features"], {
    layer: closed ? "piers-poly" : "piers-line",
    ...t,
  });
  return closed
    ? [[3.7, { fill: d["polygon-fill"] }]]
    : [
        [
          3.7,
          {
            stroke: d["line-color"],
            px: d["line-width"],
            ...(d["line-cap"] !== "square" && { butt: 1 }),
          },
        ],
      ];
}
// A barrier's, ferry's or power line's styles [order, style, band], or none: barriers over the land
// cover and tunnels, ferries over them, power lines over all but the trees.
function extraStyles(t) {
  if (t.route === "ferry") {
    const d = declarations(RULES["ferry-routes"], { layer: "ferry-routes" });
    return ["background/", ""].map((part, i) => [
      5 + i / 100,
      {
        stroke: d[`${part}line-color`],
        px: d[`${part}line-width`],
        ...(d[`${part}line-dasharray`] && { dash: d[`${part}line-dasharray`] }),
        butt: 1,
      },
    ]);
  }
  const feature =
    t.historic === "citywalls"
      ? "historic_citywalls"
      : BARRIERS.includes(t.barrier)
        ? `barrier_${t.barrier}`
        : null;
  if (feature) {
    const d = declarations(RULES.landcover, { layer: "barriers", feature });
    return [
      [4.8, { stroke: d["line-color"], px: d["line-width"] }, "barriers"],
      ...(d["barrier/line-width"]
        ? [[4.81, { stroke: d["barrier/line-color"], px: d["barrier/line-width"] }, "barriers top"]]
        : []),
    ];
  }
  const layer = { line: "power-line", minor_line: "power-minorline" }[t.power];
  if (!layer) return [];
  const d = declarations(RULES.power, { layer });
  return [[39, { stroke: d["line-color"], px: d["line-width"] }]];
}

// The shapes: { order, style, closed, rings }.
const shapes = [];
for (const el of extra) {
  const tags = el.tags ?? {};
  if (el.type === "relation" ? tags.man_made === "bridge" : el.nodes[0] === el.nodes.at(-1)) {
    const lines =
      el.type === "relation"
        ? el.members.filter((m) => m.geometry?.length).map((m) => m.geometry)
        : [el.geometry];
    const rings = joinRings(lines).map(tenths).map(cutRing).filter(Boolean);
    const styles = pierStyles(tags, true);
    if (rings.length)
      for (const [order, style] of styles) shapes.push({ order, style, closed: true, rings });
    if (styles.length) continue;
  }
  if (el.type === "relation") continue; // the boundaries' below
  const pieces = el.geometry && cutLine(tenths(el.geometry));
  if (pieces?.length)
    for (const [order, style, band] of [...pierStyles(tags, false), ...extraStyles(tags)])
      shapes.push({ order, style, closed: false, rings: pieces, band });
}
// Which side of each boundary way its areas lie on: per way, the administrative areas holding the
// point ASIDE meters to the right of its middle, as OSM's areas say now; once into
// data/osm-sides.json.
const ASIDE = 2; // meters
const boundaryWays = new Map(); // way id -> its points [lat, lon] in the query's box
for (const el of extra)
  if (el.type === "relation" && el.tags?.boundary === "administrative")
    for (const m of el.members)
      if (m.type === "way" && m.geometry?.filter(Boolean).length > 1)
        boundaryWays.set(m.ref, m.geometry.filter(Boolean));
const rightOf = (points) => {
  const k = (points.length - 2) >> 1;
  const [a, b] = [points[k], points[k + 1]];
  const [lat, lon] = [(a.lat + b.lat) / 2, (a.lon + b.lon) / 2];
  const east = 111320 * Math.cos((lat * Math.PI) / 180); // meters a degree of longitude
  const [x, y] = [(b.lon - a.lon) * east, (b.lat - a.lat) * 110574];
  const length = Math.hypot(x, y) || 1;
  return [lat - ((x / length) * ASIDE) / 110574, lon + ((y / length) * ASIDE) / east];
};
const sideAnswers = await overpass(
  `[out:json][timeout:600];${[...boundaryWays]
    .map(([id, points]) => {
      const [lat, lon] = rightOf(points);
      return `is_in(${lat.toFixed(7)},${lon.toFixed(7)})->.a;area.a[boundary=administrative];out ids;make side way=${id};out;`;
    })
    .join("")}`,
  join(DATA, "osm-sides.json"),
  false,
);
const insides = new Map(); // way id -> the relations to its right
let areas = new Set();
for (const el of sideAnswers)
  if (el.type === "area") areas.add(el.id - 3600000000);
  else {
    insides.set(+el.tags.way, areas);
    areas = new Set();
  }

// Administrative boundaries as the style draws them at ZOOM: each way once, at the lowest admin
// level of the relations it bounds (the style's white lines hide the others), its attachments'
// lines darkening what lies below (comp-op darken), in their color mixed with white by the
// attachment's opacity; over all but the power lines and trees.
const levels = new Map(); // way id -> [admin level, geometry]
for (const el of extra)
  if (el.type === "relation" && el.tags?.boundary === "administrative")
    for (const m of el.members)
      if (m.type === "way" && m.geometry && !(levels.get(m.ref)?.[0] <= +el.tags.admin_level))
        levels.set(m.ref, [+el.tags.admin_level, m.geometry]);
// A color #rrggbb mixed with white, opacity of it kept.
const paled = (hex, opacity) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * opacity)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
for (const [level, geometry] of levels.values()) {
  const pieces = cutLine(tenths(geometry));
  if (!pieces.length) continue;
  ["firstline", "wideline", "narrowline"].forEach((attachment, a) => {
    const d = declarations(RULES.admin, {
      layer: "admin-high-zoom",
      attachment,
      admin_level: String(level),
    });
    ["", "thin/"].forEach((part) => {
      if (!d[`${part}line-color`] || !d[`${part}line-width`]) return;
      const dash = d[`${part}line-dasharray`];
      shapes.push({
        order: 38 + a / 10,
        style: {
          stroke: paled(d[`${part}line-color`], d.opacity ?? 1),
          px: d[`${part}line-width`],
          ...(Array.isArray(dash) && { dash }),
          darken: 1,
        },
        closed: false,
        rings: pieces,
        band: `admin ${attachment}`,
      });
    });
  });
}

const elements = await osmElements();
for (const el of elements) {
  const tags = el.tags ?? {};
  // An area's fill and pattern as closed shapes, its outline as lines round its rings.
  const area = (styles, rings) => {
    for (const [order, style] of styles)
      shapes.push({ order, style, closed: !style.stroke, rings });
  };
  if (el.type === "relation") {
    const ways = el.members.filter((m) => m.type === "way" && m.geometry).map((m) => m.geometry);
    const rings = joinRings(ways).map(tenths).map(cutRing).filter(Boolean);
    if (rings.length) area(areaStyles(tags), rings);
    continue;
  }
  if (!el.geometry) continue;
  const points = tenths(el.geometry);
  const styles = el.nodes[0] === el.nodes.at(-1) ? areaStyles(tags) : [];
  if (styles.length) {
    const ring = cutRing(points);
    if (ring) area(styles, [ring]);
    continue;
  }
  const pieces = cutLine(points);
  if (pieces.length)
    for (const [order, style, band] of lineStyles(tags))
      shapes.push({ order, style, closed: false, rings: pieces, band });
}
shapes.sort((a, b) => a.order - b.order);

// An area's point on its surface: on the line halfway between its north and south (or, if that
// meets none of it, halfway between a ring's), the middle of the widest piece inside, or null if
// none; its size in px at ZOOM (its rings' together). Rings in tenths of a meter.
function surface(rings) {
  let twice = 0;
  for (const ring of rings) {
    let sum = 0;
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++)
      sum += ring[k][0] * ring[i][1] - ring[i][0] * ring[k][1];
    twice += Math.abs(sum);
  }
  const middle = (points) => {
    const ys = points.map(([, y]) => y);
    return (Math.min(...ys) + Math.max(...ys)) / 2;
  };
  let best = null; // [x0, x1, y]
  for (const y of [middle(rings.flat()), ...rings.map(middle)]) {
    const xs = [];
    for (const ring of rings)
      for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const [a, b] = [ring[i], ring[k]];
        if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      if (!best || xs[i + 1] - xs[i] > best[1] - best[0]) best = [xs[i], xs[i + 1], y];
    if (best) break; // the line halfway down the whole meets it
  }
  const pixels = twice / 2 / 100 / METERS ** 2;
  return { at: best && [Math.round((best[0] + best[1]) / 2), Math.round(best[2])], pixels };
}

// The feature of the style's point layers (amenity-points, text-point) as they name it, or null.
const listed = (key, values) => (t) =>
  values.split(" ").includes(t[key]) ? `${key}_${t[key]}` : null;
const RESTRICTED = ["private", "no", "customers", "permit", "delivery"];
function pointFeature(t, area) {
  const pick = [
    listed("aeroway", "gate apron helipad aerodrome"),
    listed(
      "tourism",
      "alpine_hut apartment artwork camp_site caravan_site chalet gallery guest_house hostel hotel motel museum picnic_site theme_park wilderness_hut zoo",
    ),
    listed(
      "amenity",
      "arts_centre atm bank bar bbq bicycle_rental bicycle_repair_station biergarten boat_rental bureau_de_change bus_station cafe car_rental car_wash casino charging_station childcare cinema clinic college community_centre courthouse dentist doctors drinking_water driving_school fast_food ferry_terminal fire_station food_court fountain fuel grave_yard hospital hunting_stand ice_cream internet_cafe kindergarten library marketplace nightclub nursing_home pharmacy place_of_worship police post_box post_office prison pub public_bath public_bookcase recycling restaurant school shelter shower social_facility taxi telephone theatre toilets townhall university vehicle_inspection veterinary",
    ),
    (t) => (t.amenity === "waste_disposal" && area ? "amenity_waste_disposal" : null),
    (t) =>
      t.amenity === "vending_machine" &&
      has(t.vending, "excrement_bags", "parking_tickets", "public_transport_tickets")
        ? "amenity_vending_machine"
        : null,
    listed("amenity", "parcel_locker"),
    (t) =>
      t.office === "diplomatic" && has(t.diplomatic, "embassy", "consulate")
        ? `diplomatic_${t.diplomatic}`
        : null,
    (t) => (t.advertising === "column" ? "advertising_column" : null),
    (t) => (t.emergency === "phone" && !area ? "emergency_phone" : null),
    (t) => (POIS.shop.includes(t.shop) ? "shop" : null),
    listed(
      "leisure",
      "amusement_arcade beach_resort bird_hide bowling_alley dance dog_park firepit fishing fitness_centre fitness_station garden golf_course ice_rink marina miniature_golf outdoor_seating park picnic_table pitch playground sauna slipway sports_centre stadium swimming_area swimming_pool track water_park",
    ),
    listed("power", "plant generator substation"),
    (t) =>
      has(
        t.man_made,
        ..."ceremonial_gate chimney communications_tower crane lighthouse mast obelisk silo storage_tank telescope tower wastewater_plant water_tower water_works windmill works".split(
          " ",
        ),
      ) && !has(t.location, "roof", "rooftop")
        ? `man_made_${t.man_made}`
        : null,
    listed(
      "landuse",
      "reservoir basin recreation_ground village_green quarry vineyard orchard cemetery residential garages meadow grass allotments forest farmyard farmland greenhouse_horticulture retail industrial railway commercial brownfield landfill construction salt_pond military plant_nursery",
    ),
    (t) =>
      has(t.natural, "peak", "volcano", "saddle", "cave_entrance") && !area
        ? `natural_${t.natural}`
        : null,
    listed(
      "natural",
      "wood water mud wetland bay spring scree shingle bare_rock sand heath grassland scrub beach glacier tree strait cape reef peninsula",
    ),
    (t) => (t.mountain_pass === "yes" ? "mountain_pass" : null),
    (t) => (t.waterway === "waterfall" && !area ? "waterway_waterfall" : null),
    listed("place", "island islet square"),
    listed("historic", "memorial monument archaeological_site fort castle manor city_gate"),
    listed("military", "danger_area bunker"),
    listed("highway", "services rest_area bus_stop elevator traffic_signals"),
    (t) => (has(t.ford, "yes", "stepping_stones") && !area ? "highway_ford" : null),
    (t) =>
      has(t.boundary, "aboriginal_lands", "national_park") ||
      (t.boundary === "protected_area" &&
        has(t.protect_class, "1", "1a", "1b", "2", "3", "4", "5", "6"))
        ? `boundary_${t.boundary}`
        : null,
    listed("leisure", "nature_reserve"),
    (t) =>
      t.tourism === "information" &&
      has(
        t.information,
        "audioguide",
        "board",
        "guidepost",
        "office",
        "map",
        "tactile_map",
        "terminal",
      )
        ? "tourism_information"
        : null,
    (t) => (POIS.office.includes(t.office) ? "office" : null),
    (t) => (t.barrier === "toll_booth" && !area ? "barrier_toll_booth" : null),
    listed("waterway", "dam dock"),
    (t) => (t.waterway === "weir" && !area ? "waterway_weir" : null),
    listed("amenity", "bicycle_parking motorcycle_parking"),
    (t) => (t.amenity === "parking" && t.parking !== "underground" ? "amenity_parking" : null),
    (t) =>
      t.amenity === "parking_entrance" &&
      has(t.parking, "multi-storey", "underground") &&
      !RESTRICTED.includes(t.access) &&
      !area
        ? "amenity_parking_entrance"
        : null,
    listed("tourism", "viewpoint attraction"),
    (t) => (t.place === "locality" && !area ? "place_locality" : null),
    (t) => (t.golf === "pin" && !area ? "golf_pin" : null),
  ];
  for (const f of pick) {
    const feature = f(t);
    if (feature) return feature;
  }
  return null;
}
// The feature of the low priority icon layer, or null.
function lowFeature(t, area) {
  if (has(t.amenity, "bench", "waste_basket", "waste_disposal") && !area)
    return `amenity_${t.amenity}`;
  if (has(t.historic, "wayside_cross", "wayside_shrine") && !area) return `historic_${t.historic}`;
  if (t.man_made === "cross" && !area) return "man_made_cross";
  const barriers =
    "bollard gate lift_gate swing_gate block log cattle_grid stile motorcycle_barrier cycle_barrier full-height_turnstile turnstile kissing_gate";
  if (barriers.split(" ").includes(t.barrier)) return `barrier_${t.barrier}`;
  return null;
}
const SHOPS =
  "supermarket bag bakery beauty bed bookmaker books butcher carpet clothes computer confectionery fashion convenience department_store doityourself hardware fabric florist garden_centre hairdresser hifi car car_repair motorcycle_repair bicycle mall pet photo photo_studio seafood shoes alcohol gift furniture kiosk mobile_phone motorcycle musical_instrument newsagent optician jewelry electronics chemist toys travel_agency car_parts greengrocer farm stationery laundry dry_cleaning beverages perfumery cosmetics variety_store wine outdoor copyshop sports deli tobacco art tea coffee tyres pastry chocolate music medical_supply dairy video_games houseware ticket charity second_hand interior_decoration video paint massage trade wholesale hearing_aids".split(
    " ",
  );
// A point's or area's tags as the style's point layers see them.
function pointTags(t, area, pixels) {
  const height = /^\d{1,3}(\.\d+)?( m)?$/.test(t.height ?? "") ? parseFloat(t.height) : null;
  const ele = /^-?\d{1,4}(\.\d+)?$/.test(t.ele ?? "") ? +t.ele : null;
  return {
    ...t,
    way_pixels: area ? pixels : 0,
    int_access: RESTRICTED.includes(t.access) ? "restricted" : "yes",
    shop: SHOPS.includes(t.shop) ? t.shop : "other",
    is_building: !t.building || t.building === "no" ? "no" : "yes",
    height:
      has(t.man_made, "mast", "tower", "chimney", "crane") || t.waterway === "waterfall"
        ? height
        : null,
    score:
      has(t.natural, "peak", "volcano", "saddle") || t.mountain_pass === "yes"
        ? ele
        : t.waterway === "waterfall"
          ? height
          : null,
  };
}

// Names along roads, paths, waterways and ferries, in the order their layers place them:
// { style, name, line } with the line in tenths of a meter; their styles { weight, italic, size,
// fill, halo, haloFill, spacing, repeat, dy; with point: wrap }, sizes in meters (from the text's
// px at ZOOM); a name at a point has its point as its line.
const FACES = {
  "Noto Sans Regular": [400],
  "Noto Sans Bold": [700],
  "Noto Sans Italic": [400, 1],
};
const labelStyles = [];
const labelStyleOf = new Map();
const names = [];
const nameOf = new Map();
const labels = [];
function textStyle(d, point) {
  if (d["text-name"] !== "[name]") return null;
  const [weight, italic] = FACES[d["text-face-name"]];
  return {
    weight,
    ...(italic && { italic }),
    size: meters(d["text-size"] ?? 10), // the style's default
    fill: d["text-fill"] ?? "#000000", // the style's default
    ...(d["text-halo-radius"] && {
      halo: meters(d["text-halo-radius"]),
      haloFill: d["text-halo-fill"],
    }),
    spacing: meters(d["text-spacing"] ?? 0),
    repeat: meters(d["text-repeat-distance"] ?? 0),
    ...(d["text-dy"] && { dy: meters(d["text-dy"]) }),
    ...(point && { point, wrap: meters(d["text-wrap-width"] ?? Infinity) }),
  };
}
// The declarations of a text layer (tags.layer) from every sheet, in the style's order.
function textDeclarations(tags) {
  const out = {};
  for (const sheet of Object.values(RULES)) declarations(sheet, tags, out);
  return out;
}
// A name for the page: its style (with point, at one point) and its line or point.
function addLabel(style, name, line) {
  const key = JSON.stringify(style);
  if (!labelStyleOf.has(key)) labelStyleOf.set(key, labelStyles.push(style) - 1);
  if (!nameOf.has(name)) nameOf.set(name, names.push(name) - 1);
  labels.push({ style: labelStyleOf.get(key), name: nameOf.get(name), line });
}
// A closed way's or multipolygon's point on its surface and size in px, or null outside the area.
function areaPoint(el) {
  const lines =
    el.type === "relation"
      ? el.members.filter((m) => m.type === "way" && m.geometry).map((m) => m.geometry)
      : el.geometry && el.nodes[0] === el.nodes.at(-1)
        ? [el.geometry]
        : null;
  if (!lines || el.tags.area === "no") return null;
  const rings = joinRings(lines)
    .map(tenths)
    .filter((r) => r.length > 2);
  if (!rings.length) return null;
  const { at, pixels } = surface(rings);
  return at && at[0] >= 0 && at[1] >= 0 && at[0] <= SIDE && at[1] <= DEPTH ? { at, pixels } : null;
}
const tunnelled = (t) =>
  has(t.tunnel, "yes", "building_passage", "avalanche_protector") || t.covered === "yes";
// Lines by z_order, layer tag, the longer names first, then name and id, as the style sorts.
const byImportance = (kind) => (a, b) =>
  (Z_ORDER[kind][b.tags[kind]] ?? 0) - (Z_ORDER[kind][a.tags[kind]] ?? 0) ||
  (parseInt(a.tags.layer) || 0) - (parseInt(b.tags.layer) || 0) ||
  b.tags.name.length - a.tags.name.length ||
  (a.tags.name < b.tags.name) - (a.tags.name > b.tags.name) ||
  b.id - a.id;
const ROAD_NAMES =
  "motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link tertiary tertiary_link residential unclassified road service pedestrian raceway living_street construction bus_guideway".split(
    " ",
  );
const PATH_NAMES = "bridleway footway cycleway path track steps construction".split(" ");
const RAILWAY_NAMES =
  "rail subway narrow_gauge light_rail funicular monorail miniature tram disused construction".split(
    " ",
  );
const AERIALWAYS =
  "cable_car gondola mixed_lift goods chair_lift drag_lift t-bar j-bar platter rope_tow zip_line".split(
    " ",
  );
const named = [...elements, ...extra].filter(
  (el) => el.type === "way" && el.tags?.name && el.geometry,
);
const open = (el) => el.nodes[0] !== el.nodes.at(-1);
// Each line's name on its pieces in the area.
const alongLines = (layer, list, tagsOf) => {
  for (const el of list) {
    const style = textStyle(textDeclarations({ layer, ...tagsOf(el.tags) }));
    if (style) for (const line of cutLine(tenths(el.geometry))) addLabel(style, el.tags.name, line);
  }
};
// Each area's name at its point, the larger first, as the style sorts.
const atPoints = (layer, list) => {
  for (const { tags, at } of list.sort(
    (a, b) =>
      (b.tags.score ?? -Infinity) - (a.tags.score ?? -Infinity) ||
      b.tags.way_pixels - a.tags.way_pixels ||
      a.id - b.id,
  )) {
    const style = textStyle(textDeclarations({ layer, ...tags }), 1);
    if (style) addLabel(style, tags.name, [at]);
  }
};
// A road's or path's tags as its names' layer sees them.
const roadText = (layer) => (t) => {
  const highway = layer === "paths-text-name" && t.highway === "path" ? pathType(t) : t.highway;
  return { ...t, highway: highway.replace(/_link$/, ""), tunnel: tunnelled(t) ? "yes" : "no" };
};

// In the style's order of its text layers: bridges', roads', paths', railways', lines' (piers,
// dams, cliffs …), areas', waterways' and ferries' names.
atPoints(
  "bridge-text",
  extra
    .filter((el) => el.tags?.man_made === "bridge" && el.tags.name)
    .map((el) => ({ el, place: areaPoint(el) }))
    .filter(({ place }) => place && place.pixels > 125 && place.pixels < 768000)
    .map(({ el, place }) => ({
      tags: { name: el.tags.name, way_pixels: place.pixels },
      at: place.at,
      id: el.id,
    })),
);
alongLines(
  "roads-text-name",
  named.filter((el) => ROAD_NAMES.includes(el.tags.highway)).sort(byImportance("highway")),
  roadText("roads-text-name"),
);
alongLines(
  "paths-text-name",
  named.filter((el) => PATH_NAMES.includes(el.tags.highway)),
  roadText("paths-text-name"),
);
alongLines(
  "railways-text-name",
  named
    .filter(
      (el) => RAILWAY_NAMES.includes(el.tags.railway) && !tunnelled(el.tags) && !el.tags.highway,
    )
    .sort(byImportance("railway")),
  (t) => ({
    ...t,
    railway:
      has(t.railway, "rail", "tram") && has(t.service, "spur", "siding", "yard")
        ? `INT-${t.railway}-service`
        : t.railway,
    preserved: t["railway:preserved"] === "yes" ? "yes" : "no",
  }),
);
alongLines(
  "text-line",
  named.filter((el) => {
    const t = el.tags;
    return (
      open(el) &&
      (has(t.man_made, "pier", "breakwater", "groyne", "embankment", "ceremonial_gate") ||
        AERIALWAYS.includes(t.aerialway) ||
        t.attraction === "water_slide" ||
        has(t.leisure, "slipway", "track") ||
        has(t.waterway, "dam", "weir") ||
        has(t.natural, "arete", "cliff", "ridge"))
    );
  }),
  (t) => {
    const [key] = ["aerialway", "leisure", "man_made", "waterway", "natural"].filter((k) => t[k]);
    return {
      ...t,
      feature:
        t.attraction === "water_slide" && !t.aerialway
          ? "attraction_water_slide"
          : `${key}_${t[key]}`,
    };
  },
);
atPoints(
  "text-point",
  elements
    .filter((el) => el.tags?.name)
    .map((el) => ({ el, feature: pointFeature(el.tags, true) }))
    .filter(({ feature }) => feature)
    .map(({ el, feature }) => ({ el, feature, place: areaPoint(el) }))
    .filter(({ place }) => place && place.pixels < 768000)
    .map(({ el, feature, place }) => ({
      tags: { ...pointTags(el.tags, true, place.pixels), feature },
      at: place.at,
      id: el.id,
    })),
);
alongLines(
  "water-lines-text",
  named.filter(
    (el) =>
      has(el.tags.waterway, "river", "canal", "stream", "drain", "ditch") &&
      el.tags.tunnel !== "culvert",
  ),
  (t) => ({
    ...t,
    int_intermittent: t.intermittent === "yes" || t.seasonal ? "yes" : "no",
    int_tunnel: has(t.tunnel, "yes", "culvert") ? "yes" : "no",
  }),
);
alongLines(
  "ferry-routes-text",
  named.filter((el) => el.tags.route === "ferry"),
  (t) => t,
);
// The boundaries' names along each of their ways, dy inside their area (inside: the way turned so
// its area lies to its right), the lowest admin level first; only of areas (as the style's
// polygons), not of relations that are a border's line only.
const areaIds = new Set([...insides.values()].flatMap((ids) => [...ids]));
for (const el of extra
  .filter((el) => el.type === "relation" && areaIds.has(el.id) && el.tags.name)
  .sort((a, b) => a.tags.admin_level - b.tags.admin_level || a.id - b.id)) {
  const text = textStyle(textDeclarations({ layer: "admin-text", ...el.tags }));
  if (!text) continue;
  const style = { ...text, dy: Math.abs(text.dy ?? 0), inside: 1 };
  for (const m of el.members) {
    const sides = insides.get(m.ref);
    if (m.type !== "way" || !sides) continue;
    const way = sides.has(el.id) ? m.geometry : [...m.geometry].reverse();
    for (const line of cutLine(tenths(way))) addLabel(style, el.tags.name, line);
  }
}

// A style for the page: sizes in meters, a see-through color (#rrggbbaa) as color and opacity.
const fixed = ({ px, dash, ...style }) => ({
  ...style,
  ...Object.fromEntries(
    ["fill", "stroke"]
      .filter((k) => style[k]?.length === 9)
      .flatMap((k) => [
        [k, style[k].slice(0, 7)],
        ["opacity", (style.opacity ?? 1) * (parseInt(style[k].slice(7), 16) / 255)],
      ]),
  ),
  ...(px && { width: meters(px) }),
  ...(dash && { dash: dash.map(meters) }),
});
const styles = [];
const styleOf = new Map();
const firstOrders = []; // per style the order of its first shape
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
for (const { order, style, closed, rings, band } of shapes) {
  // Alike styles share a mesh, drawn where its first shape is, only within a band (lineStyles',
  // extraStyles'), else within the order's whole part.
  const key = `${JSON.stringify(style)} ${band ?? Math.floor(order)}`;
  if (!styleOf.has(key)) {
    styleOf.set(key, styles.push(fixed(style)) - 1);
    firstOrders.push(order);
  }
  bytes.number(styleOf.get(key) * 2 + (closed ? 1 : 0));
  bytes.signed(geometries.get(rings) - last);
  last = geometries.get(rings);
}
bytes.number(labels.length);
[x, y] = [0, 0];
for (const { style, name, line } of labels) {
  bytes.number(style);
  bytes.number(name);
  bytes.number(line.length);
  for (const [px, py] of line) {
    bytes.signed(px - x);
    bytes.signed(py - y);
    [x, y] = [px, py];
  }
}
// How many styles' meshes come before something drawn by order: the roofs as the buildings
// (over the piers and bridges' areas, under the tunnels), the single trees with the rows.
const after = (order) => firstOrders.filter((o) => o < order).length;
const building = { fill: BUILDING, after: after(3.9) };
const tree = {
  fill: TREE["marker-fill"],
  width: meters(TREE["marker-width"]),
  opacity: TREE.opacity,
  after: after(40.5),
};
const json = Buffer.from(
  JSON.stringify({
    land: LAND,
    building,
    tree,
    styles,
    labels: labelStyles,
    names,
  }),
);
writeFileSync(
  join(PUBLIC, "streetmap.bin"),
  Buffer.concat([
    Buffer.from(new Uint32Array([json.length]).buffer),
    json,
    Buffer.from(bytes.list),
  ]),
);
console.log(
  `streetmap.bin: ${shapes.length} shapes in ${styles.length} styles, ${labels.length} names in ${labelStyles.length} styles`,
);
