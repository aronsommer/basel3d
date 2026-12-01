// The museum on two empty industrial sites in Klybeck, by Novartis, and round them: every kind
// placed in the city (INVENTORY.md), built by the same code there, each with its id on a plate on
// the ground (createLabels): all one can drive or fly oneself (AT) on a parking east of
// the people's site, the dinosaur among them, the unicorn and the cargo bike north of it; on the southern site the catalog's other kinds
// (exhibitsOf); east of it an airliner and beyond it the
// Rega's helicopters on their pads, the attack helicopter circling high over them; north of it
// the jet and the UFO; on the Rhine east of it the boats, the serpent, a ferry, the ships and
// whales passing and the swimmers' round, cyclists on its bank; on the northern site pedestrians
// walking round (MUSEUM), a track round them for a train (TRACK), a small one for a tram (TRAM),
// west of them a road the generated cars drive (ROAD); north of all a flock of birds.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { fromWGS84 } from "./geo.js";
import { part } from "./parts.js";
import { applyMoves } from "./placed.js";
import PLACEMENTS from "./placement-data.js";

// Whether the museum is open in this browser: all of it is there only then (none of its exhibits,
// courses, pedestrians). Its secret switch, a push button (createButton, src/main.js), opens or
// closes it (toggle), which takes the page loading again.
const KEY = "basel3d.museum"; // "1" (open) or "0"
export const OPEN = (() => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false; // storage blocked
  }
})();
export function toggle() {
  try {
    localStorage.setItem(KEY, OPEN ? "0" : "1");
  } catch {} // storage blocked: it stays as it is
  location.reload();
}
// All of it seen from above when it opens (src/main.js): its middle (WGS84) and the meters it
// spans north to south and west to east, the switch and the ferry's landings too, with some room.
export const OVERVIEW = [47.581011, 7.580992, 900, 800];
// The switch: a big push button, red while the museum is closed and a lighter green while it is
// open, on a low gray base on the ground, 1.5 m across and 0.375 m high, among trees west of the
// museum (ground(x, z): the height there).
export function createButton(ground) {
  const [x, z] = fromWGS84(47.582628, 7.576146);
  const cylinder = (r, h) => new THREE.CylinderGeometry(r, r, h, 24);
  const mesh = new THREE.Mesh(
    mergeGeometries([
      part(cylinder(0.5, 0.15), 0x8c9196, [0, 0.075, 0]), // base
      part(cylinder(0.32, 0.1), OPEN ? 0x3ee05a : 0xd8231f, [0, 0.2, 0]), // the button
    ]).scale(1.5, 1.5, 1.5),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  mesh.position.set(x, ground(x, z), z);
  return mesh;
}

// A site by its corners (WGS84) and the heading (radians) of its sides' way south: at(lx, lz), the
// scene x, z of a point lx meters west and lz meters south of its middle, along its sides.
function site(corners, heading) {
  const points = corners.map(([lat, lon]) => fromWGS84(lat, lon));
  const [cx, cz] = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / 4);
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  return {
    heading,
    at: (lx, lz) => ({ x: cx - lx * cos + lz * sin, z: cz + lx * sin + lz * cos }),
  };
}
const VEHICLES = site(
  [
    [47.580022, 7.578949],
    [47.578988, 7.57889],
    [47.578669, 7.581104],
    [47.579793, 7.581357],
  ],
  -0.093,
);
const PEOPLE = site(
  [
    [47.583132, 7.579474],
    [47.582172, 7.579416],
    [47.582065, 7.580813],
    [47.583071, 7.580952],
  ],
  -0.065,
);
const place = (lx, lz, more) => ({ ...VEHICLES.at(lx, lz), heading: VEHICLES.heading, ...more });
// A point (WGS84) as scene { x, z }.
const point = (lat, lon) => {
  const [x, z] = fromWGS84(lat, lon);
  return { x, z };
};
// A place midway between two points (WGS84), facing from the first towards the second.
function between(from, to) {
  const [[ax, az], [bx, bz]] = [from, to].map(([lat, lon]) => fromWGS84(lat, lon));
  return { x: (ax + bx) / 2, z: (az + bz) / 2, heading: Math.atan2(bx - ax, bz - az) };
}

// The boats on the Rhine, one behind the other, from the first point (WGS84) towards the second,
// upstream (south).
const BOATS = [
  [47.580409, 7.583519],
  [47.579976, 7.583419],
];
const UPSTREAM = between(...BOATS).heading;

// By kind: the vehicles on the parking east of the people's site (spot); the jet and the UFO
// north of the site; the airliner at its east side, facing south; east of it, towards the Rhine,
// the Rega's helicopters on their pads side by side at PADS, facing south (on one height,
// src/catalog.js), the helicopter circling round their middle, as wide and high as the city's
// (clear of the serpent); the boats on the Rhine.
const PADS = [
  [47.580309, 7.582345],
  [47.580295, 7.582648],
].map(([lat, lon]) => fromWGS84(lat, lon));
// The parking: bays from the first point of each pair (WGS84) towards the second, lined up (one
// heading, their mean; their middles evenly from the first's to the last's), each with two spots
// a quarter of BAY meters from its middle either way along it (the first ahead, west): spot(k),
// the k-th, the bays from the south.
const BAY = 27;
const SPOTS = (() => {
  const bays = [
    [47.581119, 7.581579, 47.581145, 7.581224],
    [47.581279, 7.581605, 47.581309, 7.581234],
    [47.581438, 7.581658, 47.581472, 7.581254],
    [47.581601, 7.581683, 47.581632, 7.581267],
    [47.581764, 7.581674, 47.581793, 7.581315],
    [47.58193, 7.581621, 47.581952, 7.581325],
  ].map(([lat, lon, toLat, toLon]) => between([lat, lon], [toLat, toLon]));
  const heading = Math.atan2(
    bays.reduce((sum, b) => sum + Math.sin(b.heading), 0),
    bays.reduce((sum, b) => sum + Math.cos(b.heading), 0),
  );
  const [first, last] = [bays[0], bays.at(-1)];
  const [ux, uz] = [(Math.sin(heading) * BAY) / 4, (Math.cos(heading) * BAY) / 4];
  return bays.flatMap((_, k) => {
    const t = k / (bays.length - 1);
    const [x, z] = [first.x + (last.x - first.x) * t, first.z + (last.z - first.z) * t];
    return [1, -1].map((side) => ({ x: x + ux * side, z: z + uz * side, heading }));
  });
})();
const taken = new Set();
const spot = (k, more) => (taken.add(k), { ...SPOTS[k], ...more });
// Spot k's x, z moved meters back (east).
const back = (k, meters) => {
  const { x, z, heading } = SPOTS[k];
  return { x: x - Math.sin(heading) * meters, z: z - Math.cos(heading) * meters };
};
// A ferry across the Rhine south of the serpent, as src/ferries.js's LANDINGS (the left bank's
// landing first), without a name, so not among the city's names.
export const FERRY = [null, [47.578275, 7.583038], [47.578248, 7.585838]];
// The catalog's (src/catalog.js), by id, a place per variant in order; any other the next free spot.
const AT = {
  T5: [between(FERRY[1], FERRY[2])], // midway between its landings, as the city's
  V1: [spot(0), spot(1)],
  V2: [spot(2)],
  V3: [spot(3)],
  V4: [spot(4), spot(5)],
  V5: [spot(6)],
  V6: [spot(7)],
  V7: [spot(8, back(8, 2))],
  V8: [spot(9, back(9, 2))],
  V9: [spot(11, point(47.581938, 7.581535))],
  // North of the parking, side by side, facing west.
  V19: [{ ...point(47.582206, 7.581128), heading: -1.684 }],
  V20: [{ ...point(47.582194, 7.5813), heading: -1.684 }],
  ...(() => {
    const at = ([lat, lon]) => [{ ...point(lat, lon), heading: UPSTREAM }];
    return { V15: at(BOATS[0]), V16: at(BOATS[1]) };
  })(),
  V10: PADS.map(([x, z]) => ({ x, z, heading: VEHICLES.heading })),
  V11: [between([47.580465, 7.581135], [47.580211, 7.581102])],
  V12: [between([47.58032, 7.580003], [47.580766, 7.580079])],
  V13: [between([47.579729, 7.58164], [47.579173, 7.5815])],
  V14: [{ x: (PADS[0][0] + PADS[1][0]) / 2, z: (PADS[0][1] + PADS[1][1]) / 2, heading: 0 }],
  // The cranes side by side south of the scenes, each turning over its own half (src/catalog.js).
  L3: [
    { ...point(47.57713, 7.578295), heading: 0 },
    { ...point(47.57713, 7.578894), heading: 0 },
  ],
  // The sea serpent in the Rhine south of the boats, looking at the scenes; a flock of birds north
  // of the trains' round.
  A3: (() => {
    const at = point(47.579101, 7.583587);
    const to = point(47.579701, 7.580487);
    return [{ ...at, look: [to.x - at.x, to.z - at.z] }];
  })(),
  A4: [point(47.584734, 7.580784)],
  // The basilisk west of the scenes, facing south (moved since, src/placement-data.js).
  A5: [{ ...point(47.579001, 7.576787), heading: 0 }],
};
// Kinds the museum shows where they are in the city, by id: meters ahead of each its label lies.
const IN_PLACE = { V17: 12, L2: 70 };
// The catalog's kinds (src/catalog.js) in the museum: where it shows the kind with this id and
// name, placed in the city at places: one of each variant (places differing but in x, z and
// heading; one if it keeps to no place), each marked museum (for makers laying it out otherwise
// there), if one drives or flies it (V) at its place in AT, else on the next free spot; else on
// the site of the scenes (SCENES; LAYOUT, the animals' groups ZOO: meters west and south of its
// middle, its label's meters south of it; or at ZOO_AT) or, not there, in a row SCENES_ROW meters south of the
// vehicles' site's middle, from SCENE_FROM meters west (east negative) on east, SCENE meters apart;
// in the order asked, all facing south. Each one's label in LABELS (label): "id name", of a kind with more
// variants "id-k name" (k from 1, in the order of its places), a group's name (animals) instead of
// its own; its city, the variant's places, if any.
const SCENES = site(
  [
    [47.579973, 7.578849],
    [47.577565, 7.578273],
    [47.577288, 7.580751],
    [47.579796, 7.581095],
  ],
  -0.125,
);
// Bands from north to south, numbered as read from above (north to south, west to east), sized to
// what stands there: the small scenes in a row, apart by their widths; the bike's way (123 m); the
// football pitch (about 100 by 80 m, as in the city) in the west and the clique's loop (30 by 63 m)
// in the east; then the animals (ZOO).
const LAYOUT = {
  L1: [79, -125, 4],
  S1: [65, -125, 5],
  S2: [49, -125, 6],
  S3: [18, -125, 4], // 35 m wide, a row
  S4: [-15, -125, 4], // 19 m
  S5: [-48, -125, 5], // and the second tower's friends 18 m east of the first's
  S6: [0, -95, 20],
  S7: [35, -35, 45],
  S8: [-60, -35, 37],
};
// The animals' groups in rows by size, each meters south of the middle and centered meters west of
// it, west to east in the catalog's order (so numbered as read): per group how far it goes from its
// place while it moves, all round and south (meters, measured), its neighbors GAP more apart, at
// least PLATE meters for its label, which lies beyond what it reaches south (LABEL_BEYOND more); and
// meters east it is set, for one lying to one side of its place.
const ZOO_ROWS = [
  [
    40,
    0,
    [
      ["elephants", 16.5, 8.9],
      ["rhinos", 15.2, 8.9],
      ["giraffes", 13, 8.8],
      ["hippos", 13.3, 4.9],
      ["zebras", 11.9, 9.6],
      ["seals", 11.5, 9.2],
    ],
  ],
  [
    78,
    0,
    [
      ["deer", 8.3, 5.7],
      ["flamingos", 15.5, 4.6, 6.1],
      ["boars", 7, 5.2],
      ["donkeys", 7.1, 5],
      ["chamois", 4.8, 3.4],
      ["goats", 5.7, 3.9],
      ["foxes", 4.2, 2.7],
      ["crocodile", 4.8, 3],
      ["monkeys", 3.1, 1.7],
    ],
  ],
  [
    76,
    117,
    [
      ["lions", 5.5, 6.5],
      ["bison", 7.9, 3.8],
      ["reindeer", 5.8, 6.8],
      ["sable antelopes", 5.8, 6.8],
    ],
  ],
  [
    96,
    117,
    [
      ["wild asses", 5.2, 5.9],
      ["pelicans", 6.1, 6.1],
      ["okapis", 5.2, 3.0],
      ["llamas", 4.6, 5.3],
      ["kangaroos", 5.1, 6.2],
    ],
  ],
  [
    114,
    117,
    [
      ["peacocks", 7.1, 3.1],
      ["lesser kudus", 4.6, 5.4],
      ["ponies", 5.0, 2.6],
      ["zebus", 4.0, 2.4],
      ["cheetahs", 4.7, 5.8],
    ],
  ],
  [
    129,
    117,
    [
      ["ostriches", 4.3, 1.7],
      ["mouflons", 4.1, 2.0],
      ["peacock goats", 3.9, 4.4],
      ["striped goats", 3.9, 4.4],
      ["heath sheep", 3.8, 4.4],
      ["storks", 3.8, 5.0],
    ],
  ],
  [
    144,
    117,
    [
      ["woolly pigs", 4.5, 5.3],
      ["gorillas", 3.5, 4.4],
      ["wild dogs", 3.7, 4.1],
      ["pygmy hippos", 5.1, 2.5],
      ["snow leopards", 5.0, 2.5],
      ["king penguins", 3.7, 3.7],
      ["jays", 1.4, 0.4],
    ],
  ],
  [
    142,
    -18,
    [
      ["chimpanzees", 3.0, 3.7],
      ["pheasants", 3.6, 1.4],
      ["ruffed lemurs", 3.4, 1.3],
      ["orang-utans", 3.1, 1.4],
      ["macaques", 3.6, 4.2],
      ["bald ibises", 2.8, 3.5],
      ["woolly monkeys", 2.9, 1.2],
      ["otters", 3.1, 1.3],
    ],
  ],
  [
    154.5,
    -18,
    [
      ["minipigs", 2.6, 3.3],
      ["nutrias", 2.8, 3.3],
      ["squirrel monkeys", 2.6, 3.3],
      ["ground hornbills", 3.3, 1.4],
      ["ring-tailed lemurs", 2.2, 0.8],
      ["muntjacs", 2.8, 1.3],
      ["chickens", 1.9, 2.7],
      ["keas", 1.9, 0.7],
    ],
  ],
  [
    167,
    -18,
    [
      ["porcupines", 2.6, 1.1],
      ["ursons", 2.4, 0.9],
      ["rabbits", 1.7, 2.0],
      ["meerkats", 1.4, 2.1],
      ["guinea pigs", 1.4, 1.7],
      ["frogs", 1.1, 0.2],
      ["lizards", 2.2, 0.9],
      ["eagle owl", 0.6, 0.6],
    ],
  ],
];
// The other groups in a third row, where the Transform tool put them (WGS84).
const ZOO_AT = {
  penguins: [47.577717, 7.578728],
  swans: [47.577718, 7.579025],
  ducks: [47.577703, 7.579294],
  geese: [47.577691, 7.579535],
  wildcat: [47.577675, 7.579731],
  lynx: [47.577671, 7.579849],
  "howling wolf": [47.577668, 7.579968],
  wolf: [47.577664, 7.580099],
  wisents: [47.577673, 7.580283],
  "gray herons": [47.577693, 7.580477],
  "great egrets": [47.577698, 7.580624],
  cormorants: [47.577697, 7.58073],
  "albino roe deer": [47.5777, 7.580852],
};
const [GAP, LABEL_BEYOND, PLATE] = [3, 3.5, 7];
const ZOO = Object.fromEntries(
  ZOO_ROWS.flatMap(([from, middle, row]) => {
    const half = ([, out]) => Math.max(out, PLATE / 2);
    const width = row.reduce((sum, g) => sum + 2 * half(g), 0) + GAP * (row.length - 1);
    let west = middle + width / 2; // from the west end eastwards
    return row.map((g) => {
      const [group, , south, east = 0] = g;
      const at = west - half(g);
      west -= 2 * half(g) + GAP;
      return [group, [at - east, from, south + LABEL_BEYOND]];
    });
  }),
);
const [SCENES_ROW, SCENE_FROM, SCENE] = [40, -20, -8];
let scenes = 0;
// Where the labels lie, by number (WGS84), as the Transform tool put them
// (src/placement-data.js); any other where it is laid out below.
const LABEL_AT = Object.fromEntries(
  PLACEMENTS.filter(({ label }) => label).map(({ label, at }) => [label, at]),
);
// Each label's city: its kind's or variant's places in the city, for pins (src/main.js);
// none for what keeps to no place.
export const LABELS = [];
function label(text, x, z, more) {
  const at = LABEL_AT[text.split(" ")[0]];
  const [lx, lz] = at ? fromWGS84(...at) : [x, z];
  LABELS.push({ text, x: lx, z: lz, ...more });
}
// Places in the city, but none within APART meters of one kept before, so a group gets one pin.
const APART = 30;
export const apart = (places) =>
  places.reduce(
    (kept, p) =>
      p.x === undefined || kept.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < APART)
        ? kept
        : [...kept, p],
    [],
  );
// [x, z] d meters ahead of a place ({ x, z, heading }).
const ahead = ({ x, z, heading = 0 }, d) => [x + Math.sin(heading) * d, z + Math.cos(heading) * d];
// Meters ahead of the middle of what one drives or flies its label lies, where LABEL_AT does not
// place it: 3 m beyond the nose of one up to 2.5 m long.
const AHEAD = 5;
// The plates alone of a kind of the catalog without make, which src/main.js shows in the museum
// itself: one for each of its names (one, or a list for what takes its turn there), placed in
// LABEL_AT, each with its places in the city as its city, if any.
export function platesOf(id, name, places) {
  if (!OPEN) return;
  const names = [name].flat();
  const city = apart(places);
  names.forEach((n, k) =>
    label(`${names.length > 1 ? `${id}-${k + 1}` : id} ${n}`, 0, 0, city.length ? { city } : {}),
  );
}
// A place's variant: what it has but where it is, its plate's -number among its kind's.
export const variantOf = ({ x, z, heading, turn, scale, ...rest }) => JSON.stringify(rest);
export function exhibitsOf(id, name, places, how = {}) {
  if (!OPEN) return [];
  if (id in IN_PLACE) {
    for (const p of places) label(`${id} ${name}`, ...ahead(p, IN_PLACE[id]));
    return [];
  }
  const keyed = places.map((place) => {
    const { x, z, heading, turn, scale, ...rest } = place;
    return [variantOf(place), rest];
  });
  const variants = new Map(places.length ? keyed : [["{}", {}]]); // one, keeping to no place
  return [...variants].map(([key, rest], k) => {
    const city = apart(places.filter((_, i) => keyed[i][0] === key));
    const more = city.length ? { city } : {}; // no pins without places
    const number = variants.size > 1 ? `${id}-${k + 1}` : id;
    const named = rest.group ? rest.group[0].toUpperCase() + rest.group.slice(1) : name;
    const text = `${number} ${named}`;
    const museum = { ...rest, museum: true };
    const fixed = AT[id]?.[k];
    const settled = (at) => applyMoves(id, at, number, how);
    if (fixed || id.startsWith("V")) {
      const at = { ...museum, ...(fixed ?? spot(SPOTS.findIndex((_, s) => !taken.has(s)))) };
      label(text, ...ahead(at, AHEAD), more);
      return settled(at);
    }
    if (rest.group in ZOO_AT) {
      const at = { ...point(...ZOO_AT[rest.group]), heading: SCENES.heading, ...museum };
      label(text, at.x, at.z, more); // where LABEL_AT has it
      return settled(at);
    }
    const layout = LAYOUT[id] ?? ZOO[rest.group];
    if (!layout) {
      const at = place(SCENE_FROM + scenes++ * SCENE, SCENES_ROW, museum);
      label(text, at.x, at.z, more);
      return settled(at);
    }
    const [west, south, below] = layout;
    const across = rest.group ? west : west - k * 18; // a kind's variants on eastwards
    const { x, z } = SCENES.at(across, south + below);
    label(text, x, z, more);
    return settled({ ...SCENES.at(across, south), heading: SCENES.heading, ...museum });
  });
}
// A course through these scene [x, z] points round, back to the first, its corners rounded:
// arcs of radius meters (less where the sides are too short: each arc takes at most half of
// either side), a point every ARC meters along them.
const ARC = 2;
function rounded(points, radius) {
  const course = [];
  points.forEach(([x, z], k) => {
    const [[px, pz], [nx, nz]] = [-1, 1].map(
      (d) => points[(k + d + points.length) % points.length],
    );
    const [inLength, outLength] = [Math.hypot(x - px, z - pz), Math.hypot(nx - x, nz - z)];
    const [ux, uz, vx, vz] = [
      (x - px) / inLength,
      (z - pz) / inLength,
      (nx - x) / outLength,
      (nz - z) / outLength,
    ];
    const turn = Math.acos(Math.min(1, Math.max(-1, ux * vx + uz * vz))); // radians
    const half = Math.tan(turn / 2);
    if (half < 1e-6) return course.push([x, z]); // straight on
    const t = Math.min(radius * half, inLength / 2, outLength / 2); // meters from the corner
    const r = t / half;
    const side = Math.sign(ux * vz - uz * vx); // which way it turns
    // The arc's middle, r to the inside of where it starts, and its start's angle about it.
    const [sx, sz] = [x - ux * t, z - uz * t];
    const [cx, cz] = [sx - uz * r * side, sz + ux * r * side];
    const start = Math.atan2(sx - cx, sz - cz);
    const steps = Math.max(1, Math.ceil((r * turn) / ARC));
    for (let s = 0; s <= steps; s++) {
      const a = start - (side * turn * s) / steps;
      course.push([cx + r * Math.sin(a), cz + r * Math.cos(a)]);
    }
  });
  return course;
}
// The museum's courses (src/movers.js): its track round the people's site, the train's, corners
// rounded TRAIN meters; a small one for the tram, rounded TRAM meters; and its road west of the
// sites, the generated cars', all their kinds in turn.
const [TRAIN, TRAM_RADIUS] = [40, 20];
const ll = (list) => list.map(([lat, lon]) => fromWGS84(lat, lon));
export const TRAM = rounded(
  ll([
    [47.58095, 7.579237],
    [47.580274, 7.579134],
    [47.580126, 7.580706],
    [47.580825, 7.580789],
  ]),
  TRAM_RADIUS,
);
export const TRACK = rounded(
  ll([
    [47.582069, 7.579417],
    [47.581978, 7.580938],
    [47.58314, 7.58109],
    [47.583224, 7.580021],
    [47.583206, 7.579647],
    [47.58321, 7.579287],
    [47.58309, 7.579361],
    [47.582962, 7.57937],
    [47.582239, 7.579255],
    [47.582146, 7.579294],
  ]),
  TRAIN,
);
// Meters the trains look ahead on the track, so all find room.
export const TRACK_LOOK = 15;
// On the road: meters along it where each vehicle of a kind starts, a kind's variants in turn, and
// how fast all go (meters per second), so the buses stay one behind the other: the one in one part,
// the articulated, the double-articulated.
export const ROAD_STARTS = { car: [0, 70, 140, 210, 280, 350, 520], bus: [448, 485] };
export const ROAD_SPEED = 11;
export const ROAD = [
  [47.58037, 7.579026],
  [47.580923, 7.579106],
  [47.581496, 7.579191],
  [47.581962, 7.57926],
  [47.582083, 7.579128],
  [47.582182, 7.577708],
  [47.58208, 7.577593],
  [47.581943, 7.57751],
  [47.581734, 7.577432],
  [47.581478, 7.577424],
  [47.581338, 7.577456],
  [47.581232, 7.577496],
  [47.58119, 7.577564],
  [47.581159, 7.577689],
  [47.581131, 7.577867],
  [47.581125, 7.578017],
  [47.581129, 7.578185],
  [47.581036, 7.578183],
  [47.580844, 7.578137],
  [47.580644, 7.578101],
  [47.58058, 7.578131],
  [47.580508, 7.578229],
  [47.580427, 7.57848],
  [47.580373, 7.578655],
  [47.580317, 7.578831],
  [47.580319, 7.578957],
].map(([lat, lon]) => fromWGS84(lat, lon));
// Whether x, z is at the museum's vehicles, within REACH meters of their site's middle (the boats
// and the circling helicopter too: up to 360 m away).
const REACH = 400;
const MIDDLE = VEHICLES.at(0, 0);
export const atMuseum = (x, z) => Math.hypot(x - MIDDLE.x, z - MIDDLE.z) < REACH;
// The people's site: generated pedestrians (src/walkers.js) of each kind in turn walking round
// rectangles about its middle (WALKS: meters from it west and east, north and south), their
// loops as public/walks.bin has them: buffer, x0, z0 (whence its points count, in eighths of a
// meter); x, z: its middle.
const WALKS = [
  [45, 45],
  [35, 35],
  [25, 25],
  [15, 15],
];
export const MUSEUM = (() => {
  const center = PEOPLE.at(0, 0);
  const [x0, z0] = [center.x - 100, center.z - 100];
  const data = WALKS.flatMap(([a, b]) => [
    4,
    ...[
      [a, -b],
      [-a, -b],
      [-a, b],
      [a, b],
    ].flatMap(([lx, lz]) => {
      const { x, z } = PEOPLE.at(lx, lz);
      return [Math.round((x - x0) * 8), Math.round((z - z0) * 8)];
    }),
  ]);
  return { buffer: Uint16Array.from(data).buffer, x0, z0, ...center };
})();
// The Rhine swimmers' round (src/swimmers.js), scene [x, z]: up the bank, into the Rhine, down it,
// out at its edge (the last, the first not swum from) and round back.
export const SWIM = [
  [47.582435, 7.583378],
  [47.582355, 7.583254],
  [47.582377, 7.583011],
  [47.582025, 7.582942],
  [47.581728, 7.583258],
  [47.580829, 7.58302],
  [47.580775, 7.583375],
  [47.580729, 7.58371],
  [47.582333, 7.584173],
  [47.582382, 7.583773],
].map(([lat, lon]) => fromWGS84(lat, lon));

// The plates to its overview (src/main.js), for all labels' pins and for the graffiti test.
if (OPEN) {
  label("Museum", 0, 0, { size: 9, home: true });
  label("Pins All on / off", 0, 0, { all: true, size: 6 });
  label("Graffiti Test", 0, 0, { graffiti: true, size: 6 });
}

// The labels (LABELS) as plates flat over the ground (ground(x, z): the height there; settle),
// drawn before it, square to north (unturned): on dark, in white, the id (all up to the first
// space) in letters LETTER meters high (size times, if it has one), below it the rest, if any,
// half as high; readable from the south, sharp also seen aslant (anisotropy: the renderer's most).
const [LETTER, LIFT, STEP] = [1.6, 0.3, 1];
// Lays a label along the ground under it (looked at every STEP meters across it; the plane
// fitting it best), LIFT meters over where the ground rises highest above that plane, so no bump
// or slope hides any of it.
export function settle(mesh, ground) {
  const { width, height } = mesh.geometry.parameters;
  const [cos, sin] = [Math.cos(mesh.rotation.y), Math.sin(mesh.rotation.y)];
  const [n, m] = [Math.ceil(width / STEP), Math.ceil(height / STEP)];
  const points = []; // [meters across, meters along, height]
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const [a, b] = [(i / n - 0.5) * width, (j / m - 0.5) * height];
      const [x, z] = [mesh.position.x + a * cos + b * sin, mesh.position.z - a * sin + b * cos];
      points.push([a, b, ground(x, z)]);
    }
  // On the symmetric grid the best plane's slopes and middle height fall out one by one.
  const sum = (f) => points.reduce((total, p) => total + f(p), 0);
  const [across, along] = [0, 1].map((k) => sum((p) => p[k] * p[2]) / sum((p) => p[k] ** 2));
  const middle = sum((p) => p[2]) / points.length;
  const above = Math.max(...points.map(([a, b, y]) => y - middle - across * a - along * b));
  mesh.position.y = middle + above + LIFT;
  mesh.rotation.set(-Math.atan(along), mesh.rotation.y, Math.atan(across), "YXZ");
}
// Canvas px of the id's letters, the name's and the margin: two thirds of 96, 48, 32, so less than
// half the memory (all labels about 13 MB, not 29), their size in meters the same (LETTER).
const [BIG, SMALL, PAD] = [64, 32, 21];
export function createLabels(ground, anisotropy) {
  const group = new THREE.Group();
  for (const { text, x, z, city, all, home, graffiti, size = 1 } of LABELS) {
    const [id, name = ""] = text.split(/ (.*)/); // the rest, if any
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const fonts = [`700 ${BIG}px Inter, sans-serif`, `500 ${SMALL}px Inter, sans-serif`];
    const widths = [id, name].map((line, k) => {
      context.font = fonts[k];
      return context.measureText(line).width;
    });
    [canvas.width, canvas.height] = [
      Math.ceil(Math.max(...widths)) + 2 * PAD,
      BIG + (name ? SMALL : 0) + 2 * PAD,
    ];
    context.fillStyle = "#1d242b";
    context.beginPath();
    context.roundRect(0, 0, canvas.width, canvas.height, PAD);
    context.fill();
    context.fillStyle = "#fff";
    context.textAlign = "center";
    context.textBaseline = "top";
    context.font = fonts[0];
    context.fillText(id, canvas.width / 2, name ? PAD * 0.75 : PAD); // alone, in the middle
    context.font = fonts[1];
    context.fillText(name, canvas.width / 2, PAD * 0.75 + BIG);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    const meter = (LETTER / BIG) * size; // per canvas px
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(canvas.width * meter, canvas.height * meter).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    mesh.position.set(x, 0, z);
    settle(mesh, ground);
    mesh.userData = { text, city, all, home, graffiti };
    group.add(mesh);
  }
  return group;
}
