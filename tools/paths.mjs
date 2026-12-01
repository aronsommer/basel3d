// Closed loops from OpenStreetMap for what moves in the viewer: `node tools/paths.mjs <kind>`
// writes public/<kind>s.json, listing the loops (start, count of points, length, for round trips
// their share of the roads, for lines where each line runs), and public/<kind>s.bin, their points
// (x, y, z about STEP meters apart, to a tenth of a meter, packed by tools/pack.mjs), for these kinds:
// - tram: the lines of the route=tram relations, downloaded once into data/osm-trams.json, there
//   and back;
// - train: one loop out to every end of the railways in config.ends and back on the track beside
//   (network);
// - car: round trips through the roads of data/osm.json (tools/osm.mjs), on the right of the
//   way's middle;
// - bus: line 50's route=bus relations, downloaded once into data/osm-buses.json, there and back.
// Vehicles follow the network of the OSM ways and never turn back on it. Heights come from the terrain,
// from the 3D bridges where a deck lies at the vehicle's height (OSM does not mark every way on a
// bridge), run straight across OSM bridges that have no 3D model and go underground in tunnels of
// at least SHORT_TUNNEL, or too steep otherwise; then they are smoothed.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BBOX_WGS84, DATA, PUBLIC, E_MIN, E_MAX, N_MIN, N_MAX, toX, toZ } from "./area.mjs";
import { osmElements, overpass, toLV95, onBridge } from "./osm.mjs";
import { bridgeTop, BRIDGES_FILE } from "./bsbridges.mjs";
import { heightAt } from "./heights.mjs";
import { packPoints } from "./pack.mjs";

const osm = await osmElements();

const KIND = process.argv[2];
// Per kind: which OSM ways (railway=… or highway=…), the lane offset to the right of the way's
// middle, the distance between points, the sharpest turn from one segment to the next (radians;
// flat for the switches of tracks), how far a line may go to join its next stretch (meters), the
// pairs of lines whose vehicles run on as the other one at their shared end and the lines'
// colors where OSM's are not used.
const KINDS = {
  tram: {
    railway: ["tram"],
    lane: 0,
    step: 4,
    turn: Math.PI / 3,
    reach: 1500,
    through: [
      ["1", "14"], // at Dreirosenbrücke
      ["15", "16"], // at Bruderholz
    ],
    // From the TNW network map valid from 14.12.2025 (CMYK there, in RGB as macOS shows it).
    colors: {
      1: "#744C37",
      2: "#997A50",
      3: "#32468A",
      6: "#0067A5",
      8: "#E36C9F",
      10: "#F9C623",
      11: "#D8232A",
      12: "#81689C",
      14: "#E7792B",
      15: "#00994A",
      16: "#9EC83D",
      17: "#00A3DA",
      21: "#00A38F",
    },
  },
  train: {
    railway: ["rail", "light_rail", "narrow_gauge"],
    lane: 0,
    step: 4,
    turn: 0.35,
    reach: Infinity,
    // Where tracks cross the area's edge (scene x, z).
    ends: {
      strasbourg: [-2472.2, -4000],
      delemont: [2413.7, 4000],
      muttenz: [4000, 2236.2],
      freiburg: [1750.9, -4000],
      waldshut: [4000, -593.6],
    },
    // The tracks trains follow from end to end; back they run beside them (network).
    guides: {
      muttenz: ["strasbourg", "muttenz"],
      delemont: ["strasbourg", "delemont"],
      freiburg: ["strasbourg", "freiburg"],
      waldshut: ["waldshut", "freiburg"],
    },
    // Each loop: from the area's edge to its edge, along guides (-: back beside them), from one onto
    // the next where they fork, so the trains go out to every end once, round the whole network; and
    // how many trains, evenly spaced.
    loops: [
      {
        ref: "Trains",
        vehicles: 18,
        ways: [
          ["delemont"],
          ["-delemont", "muttenz"],
          ["-muttenz", "freiburg", "-waldshut"],
          ["waldshut"],
          ["-freiburg", "-muttenz"],
        ],
      },
    ],
  },
  // The double-articulated buses' line, on the right of the roads' middle.
  bus: {
    highway: [],
    refs: ["50"],
    lane: 1.8,
    step: 4,
    turn: (2 * Math.PI) / 3,
    reach: 400,
  },
  car: {
    highway: ["motorway", "trunk", "primary", "secondary", "tertiary"].flatMap((h) => [
      h,
      `${h}_link`,
    ]),
    lane: 1.8,
    step: 8,
    turn: (2 * Math.PI) / 3,
    reach: 0,
  },
};
const config = KINDS[KIND];
if (!config) throw new Error(`Usage: node tools/paths.mjs ${Object.keys(KINDS).join("|")}`);
const isWay = (tags = {}) =>
  config.railway ? config.railway.includes(tags.railway) : config.highway.includes(tags.highway);
const STEP = config.step; // meters between points
const FILES = KIND === "bus" ? "buses" : `${KIND}s`;
const ON_DECK = 3; // meters: a bridge deck this close to the vehicle's height carries it
const NEAR_BRIDGE = 5; // meters: a track this close to an OSM bridge track is on it (twin tracks)
const TUNNEL_DEPTH = 20; // meters below the terrain in tunnels, so the terrain hides the vehicles
const GRADE = 0.2; // rise of the ramps in tunnels, half that in short ones
const SHORT_TUNNEL = 100; // meters: tunnels shorter than this stay on the terrain, unless too steep
const SMOOTH = 3; // points averaged on each side, against jumps
const ISLAND = 200; // meters of a line cut off by the area's border that are left out, at most
const TERMINUS = 100; // meters: the widest gap between stretches of a line joined straight across
const SHORTEST_TRIP = 1500; // meters
const COVER = 0.9; // share of the roads (by length) the round trips should drive
const TRIES = 3000; // round trips tried at most

// Each way decides by its own OSM tags whether it is on a bridge or in a tunnel; through a
// building ("building_passage") it stays at street level. Route members come without tags.
const tagsOf = new Map(osm.filter((el) => el.type === "way").map((el) => [el.id, el.tags ?? {}]));
const inTunnel = (tags) => tags.tunnel && !["no", "building_passage"].includes(tags.tunnel);
// OSM railway bridges as scene segments, on a 20 m grid: OSM does not mark every track on a
// bridge, but its twin track beside it, so a track this near one counts as on a bridge too.
const bridgeCells = new Map();
for (const way of osm) {
  if (!config.railway || way.type !== "way" || !isWay(way.tags) || !onBridge(way.tags)) continue;
  const line = way.geometry.filter(Boolean).map((p) => {
    const [e, n] = toLV95(p);
    return { x: toX(e), z: toZ(n) };
  });
  for (let i = 1; i < line.length; i++)
    for (const q of [line[i - 1], line[i]]) {
      const key = `${Math.floor(q.x / 20)} ${Math.floor(q.z / 20)}`;
      bridgeCells.set(key, [...(bridgeCells.get(key) ?? []), [line[i - 1], line[i]]]);
    }
}
function distanceToSegment(p, a, b) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(
    Math.max(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0),
    1,
  );
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}
const near = (cells, p) => {
  const [cx, cz] = [Math.floor(p.x / 20), Math.floor(p.z / 20)];
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const [a, b] of cells.get(`${cx + i} ${cz + j}`) ?? [])
        if (distanceToSegment(p, a, b) < NEAR_BRIDGE) return true;
  return false;
};
const top = bridgeTop(new Float32Array(new Uint8Array(readFileSync(BRIDGES_FILE)).buffer));

// The network: the OSM nodes inside the area and the directed edges between them along the ways,
// one-way ways (and roundabouts) only forwards.
const inside = (p, beyond = 0) =>
  p.x >= toX(E_MIN) - beyond &&
  p.x <= toX(E_MAX) + beyond &&
  p.z >= toZ(N_MAX) - beyond &&
  p.z <= toZ(N_MIN) + beyond;
const BEYOND = config.ends ? 700 : 0; // meters outside the area the network goes on
const nodes = new Map(); // id -> { x, z }
const outside = new Map(); // the same of those not inside
const edges = new Map(); // id -> [{ from, to, tags, length }] leaving it
// For trams, trains and buses also every way of their relations, whatever its tags (a track under
// construction, one of another kind of railway).
const [west, south, east, north] = BBOX_WGS84.split(",");
const relations =
  !config.ends && (config.railway || config.refs)
    ? (
        await overpass(
          `[out:json][timeout:300][bbox:${south},${west},${north},${east}];relation[route=${KIND}]${config.refs ? `[ref~"^(${config.refs.join("|")})$"]` : ""};out geom;`,
          join(DATA, `osm-${FILES}.json`),
        )
      ).filter((el) => el.type === "relation" && el.tags.ref)
    : [];
const members = new Set(relations.flatMap((r) => r.members.map((m) => m.type === "way" && m.ref)));
const ways = osm.filter(
  (el) => el.type === "way" && ((isWay(el.tags) && el.tags.area !== "yes") || members.has(el.id)),
);
for (const way of ways) {
  way.nodes.forEach((id, i) => {
    if (!way.geometry[i]) return; // outside the query box
    const [e, n] = toLV95(way.geometry[i]);
    const p = { x: toX(e), z: toZ(n) };
    if (inside(p, BEYOND)) nodes.set(id, p);
    else outside.set(id, p);
  });
  const { oneway, junction } = way.tags; // trains go both ways
  const ahead = oneway !== "-1" || config.ends;
  const back =
    (!["yes", "1", "true", "-1"].includes(oneway) && junction !== "roundabout") || config.ends;
  const add = (from, to) => {
    const length = Math.hypot(
      nodes.get(to).x - nodes.get(from).x,
      nodes.get(to).z - nodes.get(from).z,
    );
    if (!edges.has(from)) edges.set(from, []);
    edges.get(from).push({ from, to, tags: way.tags, length });
  };
  for (let i = 1; i < way.nodes.length; i++) {
    const [a, b] = [way.nodes[i - 1], way.nodes[i]];
    if (a === b || !nodes.has(a) || !nodes.has(b)) continue;
    if (ahead) add(a, b);
    if (back) add(b, a);
  }
}
const HALF = (toX(E_MAX) - toX(E_MIN)) / 2; // meters from the area's middle to its border
// Where the line from a, inside the area, to b, outside, crosses its border: { at, ux, uz: the way
// outwards }.
function crossing(a, b) {
  const t = Math.min(
    ...["x", "z"].map((k) =>
      Math.abs(b[k]) > HALF ? (Math.sign(b[k]) * HALF - a[k]) / (b[k] - a[k]) : 1,
    ),
  );
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return {
    at: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t },
    ux: (b.x - a.x) / length,
    uz: (b.z - a.z) / length,
  };
}
let made = 0;
// A new node; its id.
function add(node) {
  const id = `made ${made++}`;
  nodes.set(id, node);
  return id;
}
const TURN = 8; // points of a turn
// New nodes of the turn at the border from a onto b, outwards (ux, uz): a half circle as wide as they
// are apart that just reaches it.
function halfTurn(a, b, ux, uz, tags) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const r = Math.hypot(dx, dz) / 2;
  return Array.from({ length: TURN + 1 }, (_, i) => {
    const angle = (i / TURN) * Math.PI;
    const [across, on] = [(1 - Math.cos(angle)) / 2, (Math.sin(angle) - 1) * r];
    return add({ x: a.x + dx * across + ux * on, z: a.z + dz * across + uz * on, tags });
  });
}
// The angle (radians) a vehicle turns going on from edge e to edge f.
function turn(e, f) {
  const [a, b, c] = [nodes.get(e.from), nodes.get(e.to), nodes.get(f.to)];
  const [ux, uz, vx, vz] = [b.x - a.x, b.z - a.z, c.x - b.x, c.z - b.z];
  const cos = (ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1);
  return Math.acos(Math.min(Math.max(cos, -1), 1));
}
// Where a vehicle may go on from edge e: never back, and turning by at most config.turn.
const onwards = (e) =>
  (edges.get(e.to) ?? []).filter((f) => f.to !== e.from && turn(e, f) <= config.turn);
const edge = (from, to) => edges.get(from)?.find((e) => e.to === to);
// The shortest way (node ids after e.to) from edge e to node target, arriving so that it may go
// on to node then; null if there is none within config.reach meters (by cost).
function route(e, target, then, cost = (f) => f.length) {
  const best = new Map([[e, 0]]);
  const before = new Map();
  const queue = [[0, e]];
  while (queue.length) {
    queue.sort((p, q) => q[0] - p[0]);
    const [length, f] = queue.pop();
    if (length > best.get(f)) continue;
    if (f !== e && f.to === target) {
      const next = edge(target, then);
      if (!next || (next.to !== f.from && turn(f, next) <= config.turn)) {
        const way = [];
        for (let g = f; g !== e; g = before.get(g)) way.unshift(g.to);
        return way;
      }
    }
    for (const g of onwards(f)) {
      const total = length + cost(g);
      if (total > config.reach || total >= (best.get(g) ?? Infinity)) continue;
      best.set(g, total);
      before.set(g, f);
      queue.push([total, g]);
    }
  }
  return null;
}
// Trams and trains: per line the longest pair of OSM relations there and back (from and to
// swapped) that closes a loop, each in the order of its track ways; for a pair of lines in
// config.through the longest such pairs of both in one loop, the number changing at their shared
// end. Each stretch inside the area joins the next one (at the end of the line, the way back,
// where it comes back into the area) along the network, by a turning loop, or where OSM has none,
// straight across a gap of at most TERMINUS. Lines without such a pair are left out. Each loop
// with its parts: from which node of the ring on each line runs.
function lines() {
  const byId = new Map(ways.map((way) => [way.id, way]));
  // Of a roundabout, a closed way, only from node `from` on to where the next way leaves it; null if
  // it is none or entered and left at the same node.
  const arc = (way, from, next) => {
    if (way[0] !== way.at(-1)) return null;
    const circle = way.slice(0, -1);
    const [i, j] = [from, [next[0], next.at(-1)].find((id) => circle.includes(id))].map((id) =>
      circle.indexOf(id),
    );
    if (i < 0 || j < 0 || i === j) return null;
    return [...circle.slice(i), ...circle.slice(0, i)].slice(
      0,
      ((j - i + circle.length) % circle.length) + 1,
    );
  };
  // The stretches inside the area of a relation: runs of node ids.
  const stretches = (relation) => {
    const members = relation.members
      .filter((m) => m.type === "way" && !m.role && byId.has(m.ref))
      .map((m) => byId.get(m.ref).nodes);
    const ids = [];
    members.forEach((way, i) => {
      const last = ids.at(-1);
      const next = members[i + 1] ?? [];
      const joinsNext = (id) => id === next[0] || id === next.at(-1);
      const turned =
        last === way.at(-1) || (last !== way[0] && !joinsNext(way.at(-1)) && joinsNext(way[0]));
      const ordered = arc(way, last, next) ?? (turned ? way.toReversed() : way);
      ids.push(...(ordered[0] === last ? ordered.slice(1) : ordered));
    });
    // Each run also with where it comes into the area (in) and leaves it (out).
    const runs = [[]];
    ids.forEach((id, i) => {
      const [before, p] = [ids[i - 1], nodes.get(id)];
      if (p) {
        if (!runs.at(-1).length && outside.has(before))
          runs.at(-1).in = crossing(p, outside.get(before));
        runs.at(-1).push(id);
      } else if (runs.at(-1).length) {
        if (outside.has(id)) runs.at(-1).out = crossing(nodes.get(before), outside.get(id));
        runs.push([]);
      }
    });
    const lengthOf = (run) =>
      run.slice(1).reduce((sum, id, i) => {
        const [a, b] = [nodes.get(run[i]), nodes.get(id)];
        return sum + Math.hypot(b.x - a.x, b.z - a.z);
      }, 0);
    const long = runs.filter((run) => run.length > 1 && lengthOf(run) > ISLAND);
    return long.length ? long : runs.filter((run) => run.length > 1);
  };
  // The node ids of the loop through the stretches in turn and the index in it where each stretch
  // starts, or null if one does not join the next.
  const close = (runs) => {
    const ring = [];
    const starts = [];
    for (const [i, run] of runs.entries()) {
      starts.push(ring.length);
      const next = runs[(i + 1) % runs.length];
      const [a, b] = run.slice(-2);
      ring.push(...run.slice(0, -1));
      if (b === next[0]) continue;
      ring.push(b);
      const way = route(edge(a, b) ?? { from: a, to: b }, next[0], next[1]);
      const [p, q] = [nodes.get(b), nodes.get(next[0])];
      if (way) ring.push(...way.slice(0, -1));
      else if (Math.hypot(p.x - q.x, p.z - q.z) > TERMINUS) return null;
      else if (run.out && next.in)
        ring.push(...halfTurn(run.out.at, next.in.at, run.out.ux, run.out.uz));
    }
    return { ring, starts };
  };
  // Every chain of relations with these refs in turn, each ending where the next (after the last:
  // the first) starts.
  const chains = (refs, chain = []) =>
    chain.length === refs.length
      ? chain.at(-1).tags.to === chain[0].tags.from
        ? [chain]
        : []
      : relations
          .filter(
            (r) =>
              r.tags.ref === refs[chain.length] &&
              r.tags.from &&
              !chain.includes(r) &&
              (!chain.length || r.tags.from === chain.at(-1).tags.to),
          )
          .flatMap((r) => chains(refs, [...chain, r]));
  // The loop of the longest chain with these refs that closes, or null.
  const loop = (refs) => {
    const options = chains(refs)
      .map((chain) => {
        const runs = chain.map(stretches);
        return { chain, runs, size: runs.flat(2).length };
      })
      .filter((o) => o.size)
      .sort((p, q) => q.size - p.size);
    for (const { chain, runs } of options) {
      const closed = close(runs.flat());
      if (!closed) continue;
      const parts = [];
      let k = 0; // index of the relation's first stretch
      chain.forEach(({ tags }, i) => {
        if (runs[i].length && tags.ref !== parts.at(-1)?.tags.ref)
          parts.push({ tags, at: closed.starts[k] });
        k += runs[i].length;
      });
      return { ring: closed.ring, parts };
    }
    return null;
  };
  const loops = [];
  const done = new Set(); // refs in a loop of two lines
  for (const pair of config.through ?? []) {
    const found = loop(pair.flatMap((ref) => [ref, ref]));
    if (!found) {
      console.log(`lines ${pair.join(" and ")} run on their own: no chain of both closes a loop`);
      continue;
    }
    loops.push(found);
    for (const ref of pair) done.add(ref);
  }
  for (const ref of new Set(relations.map((r) => r.tags.ref))) {
    if (done.has(ref)) continue;
    const found = loop([ref, ref]);
    if (found) loops.push(found);
    else console.log(`line ${ref} left out: no pair of relations there and back closes a loop`);
  }
  return loops;
}

// Trains: two tracks side by side to every end: the one config.guides follow, real tracks, and
// beside each the way back, on the track to its left where there is one. At the area's edge they
// turn from the one onto the other.
const SERVICE = 1.4; // times as long counts a service track,
const ALONE = 6; // one without another to its left,
const SHARED = 0.3; // one another guide follows
const BESIDE = [3.2, 8]; // meters the track to the left is off, least and most
const USUAL = 4; // meters where there is none
const EVEN = 8; // points (STEP apart) the distance is evened out over, each way
const FORK = 8; // meters apart two tracks are where a train goes from one onto the other
const MERGE = 15; // points
const ON = 0.8; // meters a track under a point is off at most
const REACH = 300; // meters on to where two tracks meet, at most
const BACK = 110; // points before a fork to look for tracks
const TIP = 2.4; // meters
const CLEAR = 3.2; // meters from the way back
function network() {
  // Each track's pieces by cell, to find the one to the left.
  const CELL = 40;
  const pieces = new Map();
  for (const e of [...edges.values()].flat()) {
    const [a, b] = [nodes.get(e.from), nodes.get(e.to)];
    const n = Math.ceil(e.length / CELL) || 1;
    for (let i = 0; i <= n; i++) {
      const key = `${Math.floor((a.x + ((b.x - a.x) * i) / n) / CELL)} ${Math.floor((a.z + ((b.z - a.z) * i) / n) / CELL)}`;
      if (!pieces.has(key)) pieces.set(key, new Set());
      pieces.get(key).add(e);
    }
  }
  // Meters from p, on the way (ux, uz), to the track beside it to the left, NaN if none.
  const leftOf = (p, ux, uz) => {
    let best = NaN;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const e of pieces.get(`${Math.floor(p.x / CELL) + i} ${Math.floor(p.z / CELL) + j}`) ??
          []) {
          const [a, b] = [nodes.get(e.from), nodes.get(e.to)];
          const [vx, vz] = [(b.x - a.x) / e.length, (b.z - a.z) / e.length];
          if (ux * vx + uz * vz < 0.985) continue; // each piece is there both ways
          const t = (p.x - a.x) * vx + (p.z - a.z) * vz;
          if (t < -1 || t > e.length + 1) continue;
          const left = (a.x + vx * t - p.x) * uz - (a.z + vz * t - p.z) * ux;
          if (left > BESIDE[0] && left < BESIDE[1] && !(left > best)) best = left;
        }
    return best;
  };
  const wayOf = (e) => {
    const [a, b] = [nodes.get(e.from), nodes.get(e.to)];
    return [(b.x - a.x) / e.length, (b.z - a.z) / e.length];
  };
  // The edge that crosses the area's border at p, out of it (or into it), and where (at).
  const border = (p, outwards) => {
    let best = { d: 1 };
    for (const e of [...edges.values()].flat()) {
      const [a, b] = [nodes.get(e.from), nodes.get(e.to)];
      if (inside(a) !== outwards || inside(b) === outwards) continue;
      const { at } = outwards ? crossing(a, b) : crossing(b, a);
      const d = Math.hypot(at.x - p[0], at.z - p[1]);
      if (d < best.d) best = { d, e, at };
    }
    if (!best.e) throw new Error(`no track crosses the border at ${p}`);
    return best;
  };
  const followed = new Set(); // "from>to" of the guides' edges
  const weights = new Map();
  const weight = (e) => {
    if (!weights.has(e)) {
      const [a, b] = [nodes.get(e.from), nodes.get(e.to)];
      const left = leftOf({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, ...wayOf(e));
      weights.set(e, (e.tags.service ? SERVICE : 1) * (Number.isNaN(left) ? ALONE : 1));
    }
    return weights.get(e);
  };
  const cost = (e) =>
    e.length *
    weight(e) *
    (followed.has(`${e.from}>${e.to}`) ? SHARED : 1) *
    (followed.has(`${e.to}>${e.from}`) ? 100 : 1);
  // Per guide its points, STEP apart at most on each edge (so the same where guides share it): the
  // nodes there and beside, in pairs.
  const apart = new Map(); // "from>to i" -> meters to the left
  const guides = {};
  for (const [name, [from, to]] of Object.entries(config.guides)) {
    const [start, end] = [border(config.ends[from], false), border(config.ends[to], true)];
    const way = route(start.e, end.e.from, end.e.to, cost);
    if (!way) throw new Error(`no way from ${from} to ${to}`);
    const ids = [start.e.from, start.e.to, ...way, end.e.to];
    const points = [];
    for (let i = 1; i < ids.length; i++) {
      followed.add(`${ids[i - 1]}>${ids[i]}`);
      const e = edge(ids[i - 1], ids[i]);
      const a = i === 1 ? start.at : nodes.get(e.from);
      const b = i === ids.length - 1 ? end.at : nodes.get(e.to);
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP));
      for (let k = 0; k < n; k++)
        points.push({
          key: `${ids[i - 1]}>${ids[i]} ${k}`,
          x: a.x + ((b.x - a.x) * k) / n,
          z: a.z + ((b.z - a.z) * k) / n,
          way: wayOf(e),
          tags: e.tags,
        });
      if (i === ids.length - 1) points.push({ ...points.at(-1), key: "end", ...b });
    }
    // How far the track to the left is, where there is none as before and after, evened out.
    const left = points.map((p) => leftOf(p, ...p.way));
    const known = left.flatMap((d, i) => (Number.isNaN(d) ? [] : [i]));
    const filled = left.map((d, i) => {
      if (!Number.isNaN(d)) return d;
      const [before, after] = [known.findLast((k) => k < i), known.find((k) => k > i)];
      if (before === undefined || after === undefined) return left[before ?? after] ?? USUAL;
      return left[before] + ((left[after] - left[before]) * (i - before)) / (after - before);
    });
    const median = filled.map((_, i) => {
      const near = filled.slice(Math.max(0, i - EVEN), i + EVEN + 1).sort((p, q) => p - q);
      return near[near.length >> 1];
    });
    points.forEach((p, i) => {
      const near = median.slice(Math.max(0, i - EVEN), i + EVEN + 1);
      const mean = near.reduce((sum, d) => sum + d, 0) / near.length;
      if (!apart.has(p.key) || p.key === "end") apart.set(p.key, mean);
    });
    guides[name] = points.map((p) => {
      const d = apart.get(p.key);
      const { x, z, tags } = p;
      const [ux, uz] = p.way;
      return [add({ x, z, tags }), add({ x: x + uz * d, z: z - ux * d, tags })];
    });
  }
  // The turn at the border from the end of one way onto the start of the next.
  const turnBack = (from, to) => {
    const [a, b, p] = [from.at(-1), to[0], from.at(-2)].map((id) => nodes.get(id));
    const length = Math.hypot(a.x - p.x, a.z - p.z);
    return halfTurn(a, b, (a.x - p.x) / length, (a.z - p.z) / length, a.tags);
  };
  const at = (id) => nodes.get(id);
  const lane = (way) =>
    way[0] === "-"
      ? guides[way.slice(1)].map(([, back]) => back).reverse()
      : guides[way].map(([there]) => there);
  const heading = (p, q) => {
    const length = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    return { x: (q.x - p.x) / length, z: (q.z - p.z) / length };
  };
  const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  // The track under p that runs the way u, null if none within ON meters.
  const under = (p, u) => {
    let best = [ON, null];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const e of pieces.get(`${Math.floor(p.x / CELL) + i} ${Math.floor(p.z / CELL) + j}`) ??
          []) {
          const [vx, vz] = wayOf(e);
          if (u.x * vx + u.z * vz < 0.985) continue;
          const a = nodes.get(e.from);
          const t = Math.min(Math.max((p.x - a.x) * vx + (p.z - a.z) * vz, 0), e.length);
          const d = Math.hypot(a.x + vx * t - p.x, a.z + vz * t - p.z);
          if (d < best[0]) best = [d, e];
        }
    return best[1];
  };
  // Points STEP apart at most from p along the nodes of a way.
  const spaced = (p, way) => {
    const points = [];
    let a = p;
    for (const b of way.map(at)) {
      const n = Math.max(1, Math.ceil(distance(a, b) / STEP));
      for (let k = 1; k <= n; k++)
        points.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
      a = b;
    }
    return points;
  };
  // The nodes ahead on the tracks from e on, clear of the points others: id -> [meters, the nodes
  // there].
  const ahead = (e, others) => {
    const clear = (g) =>
      spaced(at(g.from), [g.to]).every((p) => others.every((o) => distance(o, p) > CLEAR));
    const found = new Map([[e.to, [0, [e.to]]]]);
    const queue = [[0, e, [e.to]]];
    while (queue.length) {
      queue.sort((p, q) => q[0] - p[0]);
      const [length, f, way] = queue.pop();
      for (const g of onwards(f)) {
        const total = length + g.length;
        if (total > REACH || total >= (found.get(g.to)?.[0] ?? Infinity) || !clear(g)) continue;
        found.set(g.to, [total, [...way, g.to]]);
        queue.push([total, g, [...way, g.to]]);
      }
    }
    return found;
  };
  // The points of a curve from p, heading u, to q, heading v.
  const curve = (p, u, q, v, reach) =>
    Array.from({ length: TURN - 1 }, (_, k) => {
      const t = (k + 1) / TURN;
      const mix = (c) =>
        (1 - t) ** 3 * p[c] +
        3 * (1 - t) ** 2 * t * (p[c] + u[c] * reach) +
        3 * (1 - t) * t * t * (q[c] - v[c] * reach) +
        t ** 3 * q[c];
      return { x: mix("x"), z: mix("z") };
    });
  // The run a, up to where the run b comes within FORK meters of it, and there onto b: where b runs
  // the same way over MERGE points; else on along the tracks under both to where these meet, and
  // back: round a bend TIP meters wide just before.
  const onto = (a, b, others) => {
    const nearest = (p) => {
      const ds = b.map((id) => distance(at(id), p));
      const d = Math.min(...ds);
      return [d, ds.indexOf(d)];
    };
    const i = a.findIndex((id, k) => k && nearest(at(id))[0] < FORK);
    if (i < 1) throw new Error("no fork");
    const j = nearest(at(a[i]))[1];
    const u = heading(at(a[i - 1]), at(a[i]));
    const v = heading(at(b[j]), at(b[j + 1]));
    const { tags } = at(a[i]);
    const [p, q] = [at(a[i]), at(b[j])];
    if (u.x * v.x + u.z * v.z > 0) {
      const far = at(b[j + MERGE]);
      const points = curve(p, u, far, heading(far, at(b[j + MERGE + 1])), distance(p, far) / 3);
      return [
        ...a.slice(0, i + 1),
        ...points.map((point) => add({ ...point, tags })),
        ...b.slice(j + MERGE),
      ];
    }
    // From a point of both with a track under it, the shortest way to where these meet.
    const near = others.filter((o) => distance(o, p) < (BACK + 1) * STEP + REACH);
    const ways = new Map(); // edge -> ahead
    const from = (id, before) => {
      const e = under(at(id), heading(at(before), at(id)));
      if (e && !ways.has(e)) ways.set(e, ahead(e, near));
      return ways.get(e) ?? new Map();
    };
    const range = Array.from({ length: BACK }, (_, k) => k);
    const outs = range.map((k) => from(a[i - k], a[i - k - 1]));
    const homes = range.map((k) => from(b[j + k], b[j + k + 1]));
    let best = { total: Infinity };
    for (const m of range)
      for (const n of range)
        for (const [id, [d, way]] of outs[m]) {
          if (!homes[n].has(id)) continue;
          const [d2, way2] = homes[n].get(id);
          const total = d + d2 - (m + n) * STEP;
          if (total < best.total) best = { total, m: i - m, n: j + n, way, way2 };
        }
    if (!best.way) {
      const points = curve(p, u, q, v, (distance(p, q) * 2) / 3);
      return [
        ...a.slice(0, i + 1),
        ...points.map((point) => add({ ...point, tags })),
        ...b.slice(j),
      ];
    }
    const { m, n, way, way2 } = best;
    const [out, home] = [spaced(at(a[m]), way), spaced(at(b[n]), way2)];
    // Up to where they come within TIP meters of each other.
    const apartOf = (point) => Math.min(...home.map((h) => distance(h, point)));
    const k = out.findIndex((point) => apartOf(point) < TIP);
    const tip = out[k];
    const l = home.findIndex((h) => distance(h, tip) === apartOf(tip));
    const [there, back] = [out.slice(0, k + 1), home.slice(0, l + 1).reverse()];
    const points = curve(
      tip,
      heading(there.at(-2) ?? at(a[m]), tip),
      back[0],
      heading(back[0], back[1] ?? at(b[n])),
      TIP,
    );
    return [
      ...a.slice(0, m + 1),
      ...[...there, ...points, ...back].map((point) => add({ ...point, tags })),
      ...b.slice(n),
    ];
  };
  return config.loops.map(({ ref, vehicles, ways }) => {
    const runs = ways.map((way) =>
      way.map(lane).reduce((run, next, k) => {
        // Beside both, what trains run on the other way.
        const others = [way[k - 1], way[k]].map((w) => (w[0] === "-" ? w.slice(1) : `-${w}`));
        return onto(run, next, others.flatMap(lane).map(at));
      }),
    );
    const ring = runs.flatMap((run, k) => [
      ...run.slice(1, -1),
      ...turnBack(run, runs[(k + 1) % runs.length]),
    ]);
    return { tags: { ref }, ring, vehicles };
  });
}

// Cars: round trips through the road network, as many as cover most of it. Each starts on a road
// not driven yet and goes on at random, mostly straight on and preferring roads not driven yet,
// until it comes back onto a road it took before: the loop is the trip from there. Loops shorter
// than SHORTEST_TRIP are not taken.
function trips() {
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const all = [...edges.values()].flat();
  const total = all.reduce((sum, e) => sum + e.length, 0);
  const driven = new Set();
  let covered = 0;
  const loops = [];
  for (let attempt = 0; attempt < TRIES && covered < COVER * total; attempt++) {
    const open = all.filter((e) => !driven.has(e));
    const trip = [open[Math.floor(random() * open.length)]];
    const at = new Map([[trip[0], 0]]); // edge -> its index in the trip
    const along = [0]; // meters before each edge of the trip
    for (let step = 0; step < 5000; step++) {
      const e = trip.at(-1);
      const length = along.at(-1) + e.length;
      // Going on to an edge taken before closes the loop from there; only if it is long enough.
      const options = onwards(e).filter(
        (f) => !at.has(f) || length - along[at.get(f)] >= SHORTEST_TRIP,
      );
      if (!options.length) break;
      const weights = options.map(
        (f) => (driven.has(f) ? 1 : 5) * ((1 + Math.cos(turn(e, f))) ** 2 + 0.05),
      );
      let r = random() * weights.reduce((sum, w) => sum + w, 0);
      const f = options.find((_, i) => (r -= weights[i]) < 0) ?? options.at(-1);
      if (at.has(f)) {
        const loop = trip.slice(at.get(f));
        for (const g of loop)
          if (!driven.has(g)) {
            driven.add(g);
            covered += g.length;
          }
        loops.push({ tags: { ref: `Rundkurs ${loops.length + 1}` }, loop });
        break;
      }
      at.set(f, trip.length);
      trip.push(f);
      along.push(length);
    }
  }
  console.log(`${((100 * covered) / total).toFixed(0)} % of the roads driven`);
  // Each loop's share of the roads: those it shares with others count by their part.
  const times = new Map();
  for (const { loop } of loops) for (const e of loop) times.set(e, (times.get(e) ?? 0) + 1);
  return loops.map(({ tags, loop }) => ({
    tags,
    ring: loop.map((e) => e.from),
    share: loop.reduce((sum, e) => sum + e.length / times.get(e), 0),
  }));
}

// The points of a loop of node ids, about STEP apart: each direction on the right of the way's
// middle, by the way of the segment (that of its end point) on a bridge deck at about the height so
// far (not one passed under), otherwise on the terrain, or left open (NaN) in a tunnel and on an
// OSM bridge without a deck, then run straight across, in tunnels ramps down; smoothed. Null if no
// height is known anywhere.
function sample(ring) {
  const track = [...ring, ring[0]].map((id, i, all) => {
    const tags = (i && edge(all[i - 1], id)?.tags) || nodes.get(id).tags || {};
    return { ...nodes.get(id), bridge: onBridge(tags), tunnel: inTunnel(tags) };
  });
  // The right of (fx, fz) is (-fz, fx); the neighbors go round the loop.
  const n = track.length - 1;
  const shifted = track.map((p, i) => {
    const [a, b] = [track[(i - 1 + n) % n], track[(i + 1) % n]];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return {
      ...p,
      x: p.x - ((b.z - a.z) / length) * config.lane,
      z: p.z + ((b.x - a.x) / length) * config.lane,
    };
  });
  const points = [];
  let carry = 0; // distance into the current segment of the next point
  for (let i = 1; i < shifted.length; i++) {
    const [a, b] = [shifted[i - 1], shifted[i]];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    for (; carry < length; carry += STEP) {
      const t = carry / length;
      const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      const ground = heightAt(p.x, p.z);
      const deck = top(p);
      const last = points.findLast((q) => !Number.isNaN(q.y))?.y;
      const y = b.tunnel
        ? NaN
        : Math.abs(deck - (last ?? ground)) < ON_DECK
          ? Math.max(deck, ground)
          : b.bridge || near(bridgeCells, p)
            ? NaN
            : ground;
      points.push({ ...p, y, tunnel: b.tunnel });
    }
    carry -= length;
  }
  // The loop is closed, so the points left open at its start, before any height was known (on a
  // bridge, its deck compared with the terrain below), go by the height at its end.
  let end = points.findLast((q) => !Number.isNaN(q.y))?.y;
  for (const p of points) {
    if (!Number.isNaN(p.y) || end === undefined) break;
    const deck = top(p);
    if (Math.abs(deck - end) < ON_DECK) end = p.y = Math.max(deck, heightAt(p.x, p.z));
  }
  const known = points.findIndex((p) => !Number.isNaN(p.y));
  if (known < 0) return null;
  const round = [...points.slice(known), ...points.slice(0, known)]; // from a known height
  // How far into its tunnel each point is, from either end.
  const into = (all) => {
    let far = 0;
    return all.map((p) => (far = p.tunnel ? far + STEP : 0));
  };
  const behind = into(round);
  const ahead = into(round.toReversed()).reverse();
  for (let i = 0; i < round.length; i++) {
    if (!Number.isNaN(round[i].y)) continue;
    let j = i;
    while (j < round.length && Number.isNaN(round[j].y)) j++;
    const before = round[i - 1].y;
    const after = round[j % round.length].y;
    for (let k = i; k < j; k++)
      round[k].y = before + ((after - before) * (k - i + 1)) / (j - i + 1);
    i = j;
  }
  // Outside tunnels the way is never under the ground. Tunnels go down from both ends. Short ones
  // (underpasses, the terrain having the ground under bridges) stay on the terrain instead, so
  // nothing vanishes in them unless it is too steep.
  round.forEach((p, i) => {
    const ground = heightAt(p.x, p.z);
    if (!p.tunnel) {
      p.y = Math.max(p.y, ground);
      return;
    }
    const ramp = GRADE * Math.min(behind[i], ahead[i]);
    p.y =
      behind[i] + ahead[i] - STEP < SHORT_TUNNEL
        ? Math.min(ground, p.y + ramp / 2)
        : Math.max(Math.min(ground, p.y) - ramp, ground - TUNNEL_DEPTH);
  });
  const ys = points.map((p) => p.y);
  points.forEach((p, i) => {
    let sum = 0;
    for (let k = -SMOOTH; k <= SMOOTH; k++) sum += ys[(i + k + ys.length) % ys.length];
    p.y = sum / (2 * SMOOTH + 1);
  });
  return points;
}

// The share of the loop of node ids before its node i.
function shareBefore(ring, i) {
  let before = 0;
  let total = 0;
  ring.forEach((id, k) => {
    const [p, q] = [nodes.get(id), nodes.get(ring[(k + 1) % ring.length])];
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    total += d;
    if (k < i) before += d;
  });
  return before / total;
}

// Each loop with evenly spaced points, about STEP apart.
const out = [];
const routesOut = [];
const loops = { car: trips, train: network }[KIND] ?? lines;
for (const { tags, ring, share, parts, vehicles } of loops()) {
  const points = sample(ring);
  if (!points) continue;
  const closed = [...points, points[0]];
  const along = [0];
  for (let i = 1; i < closed.length; i++)
    along.push(
      along[i - 1] + Math.hypot(closed[i].x - closed[i - 1].x, closed[i].z - closed[i - 1].z),
    );
  const length = along.at(-1);
  const count = Math.max(3, Math.round(length / STEP));
  const start = out.length / 3;
  for (let k = 0, i = 0; k < count; k++) {
    const s = (k * length) / count;
    while (along[i + 1] < s) i++;
    const t = (s - along[i]) / (along[i + 1] - along[i] || 1);
    const [a, b] = [closed[i], closed[i + 1]];
    out.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  }
  const round = (meters) => Math.round(meters * 10) / 10;
  routesOut.push({
    ref: tags?.ref ?? parts.map((p) => p.tags.ref).join("/"),
    operator: parts?.[0].tags.operator,
    start,
    count,
    length: round(length),
    share: share && Math.round(share), // meters of roads that are its own (round trips)
    vehicles, // how many run on it, if not by its length
    // Lines: each one's color and from how many meters along the loop on it runs.
    parts: parts?.map(({ tags, at }) => ({
      ref: tags.ref,
      color: config.colors?.[tags.ref] ?? tags.colour,
      from: round(length * shareBefore(ring, at)),
    })),
  });
}
// Trams: the stretches of a track both directions use, at least SINGLE meters long, for each loop:
// single: [from, to, its number, its way on it (1 or -1)], meters along the loop; there one waits for
// those coming against it (src/movers.js).
const SINGLE = 30;
if (KIND === "tram") {
  const CELL = 8;
  const all = routesOut.flatMap((route, l) =>
    Array.from({ length: route.count }, (_, k) => {
      const [i, j] = [k, (k + 1) % route.count].map((n) => 3 * (route.start + n));
      const [x, y, z] = out.slice(i, i + 3);
      const length = Math.hypot(out[j] - x, out[j + 2] - z) || 1;
      return { l, k, x, y, z, ux: (out[j] - x) / length, uz: (out[j + 2] - z) / length };
    }),
  );
  const cells = new Map();
  const cellOf = (p, i = 0, j = 0) => `${Math.floor(p.x / CELL) + i} ${Math.floor(p.z / CELL) + j}`;
  for (const p of all) cells.set(cellOf(p), [...(cells.get(cellOf(p)) ?? []), p]);
  const against = (p) =>
    [-1, 0, 1].some((i) =>
      [-1, 0, 1].some((j) =>
        cells.get(cellOf(p, i, j))?.some((q) => {
          const [dx, dz] = [q.x - p.x, q.z - p.z];
          return (
            p.ux * q.ux + p.uz * q.uz < -0.95 &&
            Math.abs(q.y - p.y) < 3 &&
            Math.abs(dx * p.ux + dz * p.uz) < STEP &&
            Math.abs(dx * p.uz - dz * p.ux) < 1
          );
        }),
      ),
    );
  const found = []; // the stretches' middles, { x, z, ux, uz }, by number
  for (const [l, route] of routesOut.entries()) {
    const mine = all.filter((p) => p.l === l);
    const step = route.length / route.count;
    const on = mine.map(against);
    route.single = [];
    for (let k = 0; k < on.length; k++) {
      if (!on[k]) continue;
      let end = k;
      while (on[end + 1] || on[end + 2]) end++;
      if ((end - k) * step >= SINGLE) {
        const m = mine[(k + end) >> 1];
        let number = found.findIndex((f) => Math.hypot(f.x - m.x, f.z - m.z) < 2 * SINGLE);
        if (number < 0) number = found.push(m) - 1;
        const way = Math.sign(found[number].ux * m.ux + found[number].uz * m.uz);
        route.single.push([Math.round(k * step), Math.round((end + 1) * step), number, way]);
      }
      k = end;
    }
    if (!route.single.length) delete route.single;
  }
  for (const { x, z } of found) console.log(`single track at ${Math.round(x)}, ${Math.round(z)}`);
}
console.log(
  `${routesOut.length} loops, ${(routesOut.reduce((sum, r) => sum + r.length, 0) / 1000).toFixed(0)} km`,
);
writeFileSync(join(PUBLIC, `${FILES}.json`), JSON.stringify({ routes: routesOut }));
writeFileSync(join(PUBLIC, `${FILES}.bin`), packPoints(out));
