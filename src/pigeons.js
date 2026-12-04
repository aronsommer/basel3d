// Pigeons: one bird in the colors of city pigeons, each a little bigger or smaller, living at
// HOMES, on the ground or a roof. At loading spread over them at random; now and then part of a
// home flies to another, the emptier and nearer the likelier, so they keep changing places. On
// the ground they step aside from passers. Startled, by oneself coming near in any way, traffic
// coming or the mouse, they fly round above their home until all that is gone, then
// land again; startled once more when back after being gone, those still up fly to another.
// Now and then a passing child or dog chases them, or a passer feeds them bread they peck up.
// All in one draw call; a home's in the showroom by view.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { part } from "./parts.js";
import { FEED_HAND, TOSS, peopleTime } from "./people.js";
import { ARC, BREAD, FLY } from "./zoo.js";
import { box, eyes } from "./zooparts.js";

// Where they live, each [latitude, longitude, meters above sea]: on a roof where above the ground.
export const HOMES = [
  [47.561808, 7.59338, 254.3],
  [47.563169, 7.59204, 253.9],
  [47.564202, 7.591571, 254.2],
  [47.554695, 7.589466, 258.1],
  [47.553772, 7.590058, 261.0],
  [47.547794, 7.589897, 278.5],
  [47.556152, 7.591786, 269.9],
  [47.566929, 7.581331, 257.5],
  [47.568536, 7.586325, 247.9],
  [47.560836, 7.590575, 253.3],
  [47.560501, 7.59095, 253.2],
  [47.561992, 7.594313, 255.1],
  [47.569385, 7.5905, 253.6],
  [47.573094, 7.593878, 253.4],
  [47.574274, 7.604849, 253.9],
];
const COUNT = 300;
const SIZE = 1.8; // times life size, to be seen
const [SMALL, BIG] = [0.9, 1.1]; // times SIZE, each one's
const [DIM, BRIGHT] = [0.88, 1.12]; // times its colors, each one's
const WAIT = [60, 180]; // seconds a home stays before part of it flies off
const KEEP = 3; // pigeons a home keeps when part of it flies off
const ROOF = 1.5; // meters a home is above the ground to be on a roof
const APART = 0.2; // meters at life size each keeps its middle from another's, times its size
// Meters beyond a passer within which a pigeon walks away (at RUN meters a second, AWAY meters at
// most at once) and flutters off.
const [SHY, HOP, RUN, AWAY] = [1.8, 0.9, 1.4, 1.5];
// Meters from oneself, walking, driving or flying, within which a home is startled, or will be
// within LEAD seconds going on so, at most FASTEST meters a second; seconds within which a
// startled one flies up.
const [BURST, LEAD, FASTEST, BOLT] = [4, 1.5, 30, 0.5];
const [SPEED, ABOVE] = [13, 6]; // meters per second flying, meters at least above the roofs
// Seconds to reach SPEED and to stop, at most to climb and to come down.
const [RAMP, CLIMB, DESCENT] = [0.8, 4, 3];
// Startled, a home's flies round above it: seconds to fly up into the round and down out of it;
// meters a second, meters round (each a little more or less).
const [UP, DOWN, ROUND_SPEED, ROUND_WIDE] = [3, 3, 10, [20, 35]];
const GONE = 10; // meters beyond a home's edge oneself is gone, and they come down
// Now and then, EVERY seconds apart, one passing within NOTICE meters of a home on the ground does
// something there: a child or dog chases its pigeons, or one feeds them FEED seconds, the food
// FOOD meters ahead of it, where they gather, flying there from beyond WALK meters.
const [EVERY, NOTICE, FEED, FOOD, WALK] = [[45, 120], 15, [30, 60], 2.5, 4];
// Fed, pieces of bread (as the swans', src/zoo.js) tossed at once, at most lying or flying in all,
// seconds one lies at most; meters from one a pigeon goes for it.
const [TOSSED, CRUMBS, LIES, SEEK] = [3, 60, 60, 8];
// Meters ahead, times its size, a pigeon's beak is pecking down; meters off a bread it still bites.
const [BEAK, BITE] = [0.146, 0.1];
// Meters a second walking, radians of a nod per meter walked, radians a second turning.
const [PACE, STRIDE, TURN] = [0.5, 40, 5];
const [NODS, BENDS] = [20, 10]; // radians a second at most of the nodding, of the head bending
// Radians the head bends down pecking, meters a wingtip beats, radians a second of its beat.
const [PECK, FLAP, BEAT] = [1.6, 0.1, 32];

// The kinds, each [share, colors of body, head, neck (shimmering), wing, its bars, its tip, tail,
// the tail's band]: blue bar, checker, dark, black, ash red, red checker, white, pied, grizzle.
const MORPHS = [
  [35, [0x8d97a6, 0x7a8392, 0x5d8a6e, 0xa3adba, 0x2a2b30, 0x4a4f5a, 0x7d8796, 0x2e3036]],
  [22, [0x7d8796, 0x6c7483, 0x587f69, 0x5e6675, 0x2a2b30, 0x3d424c, 0x6f7888, 0x2a2c32]],
  [12, [0x4b4f59, 0x3f434c, 0x4f6f5e, 0x3a3d45, 0x26272c, 0x2c2e34, 0x41444d, 0x222328]],
  [5, [0x2c2d32, 0x26272c, 0x3d5a4c, 0x2a2b30, 0x1e1f23, 0x232428, 0x2a2b30, 0x1e1f23]],
  [5, [0xc2a69c, 0xb39890, 0x9a7a8a, 0xd2b8ac, 0x8a4230, 0xb8a49c, 0xbfa79d, 0xa58c84]],
  [6, [0x8c6252, 0x7d5547, 0x7a6a5a, 0x7a4e3e, 0x5a3226, 0x6a4a3e, 0x86604f, 0x5a3a2e]],
  [4, [0xf0efea, 0xf0efea, 0xf0efea, 0xf0efea, 0xe6e5e0, 0xe8e7e2, 0xf0efea, 0xe8e7e2]],
  [7, [0x8d97a6, 0xf0efea, 0xf0efea, 0xf0efea, 0xf0efea, 0x4a4f5a, 0x7d8796, 0x2e3036]],
  [4, [0xc3c8cf, 0xaab0b9, 0x8fa69a, 0xd2d6dc, 0x7a7f88, 0x9aa0a8, 0xbcc1c8, 0x6a6f78]],
];
const [BODY, HEAD, NECK, WING, BARS, TIPS, TAIL, BAND] = [0, 1, 2, 3, 4, 5, 6, 7];
const REGIONS = 8;
const OWN = -1; // a part keeping its own color
const COLORS = new Float32Array(
  MORPHS.flatMap(([, colors]) => colors.flatMap((c) => new THREE.Color(c).toArray())),
);
const SHARES = MORPHS.reduce((sum, [share]) => sum + share, 0);
const between = ([a, b]) => a + (b - a) * Math.random();
function morph() {
  let r = Math.random() * SHARES;
  return MORPHS.findIndex(([share]) => (r -= share) < 0);
}

// A pigeon on its feet at 0 facing +z: standing as position, flying as fly; tip: 0 to 1 out along a
// wing; region: its colors' (OWN: its own); head: 1 on what bends to peck and nods walking.
const posed = (g, region, head = 0, fly = g.attributes.position.clone(), tip) => {
  const n = fly.count;
  const filled = (v) => new THREE.BufferAttribute(new Float32Array(n).fill(v), 1);
  return g
    .setAttribute("fly", fly)
    .setAttribute("tip", tip ? new THREE.BufferAttribute(tip, 1) : filled(0))
    .setAttribute("region", filled(region))
    .setAttribute("head", filled(head));
};
const TUCK = new THREE.Matrix4().makeTranslation(0, 0.08, 0); // a leg into the body, flying
function leg(side) {
  const g = part(box(0.012, 0.07, 0.012), 0xc8463c, [side * 0.028, 0.035, 0.01]);
  return posed(g, OWN, 0, g.attributes.position.clone().applyMatrix4(TUCK));
}
// A wing: strips from shoulder (s 0) to tip (1), across from its front edge (c 0) to its back,
// seen from both sides; folded along the body's side, slanting into it (never parallel: no
// z-fighting), spread out to the side.
const STRIPS = [[0, WING], [0.29, BARS], [0.42, WING], [0.54, BARS], [0.67, TIPS], [1]];
function wing(side) {
  const folded = (s, c) => {
    const t = Math.max(0, (s - 0.67) / 0.33); // the tip narrows
    const [top, bottom] = [0.175 - 0.015 * t, 0.1 + 0.035 * t];
    return [side * (0.072 - 0.014 * c), top + (bottom - top) * c, 0.07 - 0.24 * s];
  };
  const spread = (s, c) => [
    side * (0.06 + 0.3 * s),
    0.165 + 0.02 * s,
    0.06 - 0.04 * s - c * (0.13 - 0.05 * s),
  ];
  return STRIPS.slice(0, -1).map(([s0, region], k) => {
    const s1 = STRIPS[k + 1][0];
    const corners = [
      [s0, 0],
      [s0, 1],
      [s1, 0],
      [s1, 1],
    ];
    const order = [0, 1, 2, 2, 1, 3, 0, 2, 1, 2, 3, 1]; // either side
    const at = (pose) => order.flatMap((i) => pose(...corners[i]));
    const g = new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(at(folded), 3),
    );
    const fly = new THREE.Float32BufferAttribute(at(spread), 3);
    const tip = new Float32Array(order.map((i) => corners[i][0]));
    return posed(part(g, 0xffffff, [0, 0, 0]), region, 0, fly, tip);
  });
}
const PIGEON = mergeGeometries([
  posed(part(box(0.13, 0.12, 0.22), 0xffffff, [0, 0.12, 0.01]), BODY),
  posed(part(box(0.075, 0.07, 0.07), 0xffffff, [0, 0.185, 0.1]), NECK, 1),
  posed(part(box(0.06, 0.06, 0.07), 0xffffff, [0, 0.245, 0.12]), HEAD, 1),
  posed(part(box(0.014, 0.014, 0.035), 0x2f2f33, [0, 0.24, 0.17]), OWN, 1), // beak
  ...eyes(0.016, 0.016, 0.031, 0.252, 0.135, 0xe0701a).map((g) => posed(g, OWN, 1)),
  posed(part(box(0.08, 0.02, 0.07), 0xffffff, [0, 0.12, -0.13]), TAIL),
  posed(part(box(0.08, 0.02, 0.03), 0xffffff, [0, 0.12, -0.18]), BAND),
  ...[-1, 1].flatMap((side) => [leg(side), ...wing(side)]),
]);
// Posed by pose: wings spread (0 to 1), a wingtip's lift, the head bent down (radians, about the
// neck's foot) and nodded ahead (meters); colored by look: its kind and its colors' brightness.
const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
material.onBeforeCompile = (shader) => {
  shader.uniforms.pigeonColors = { value: COLORS };
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
attribute vec3 fly;
attribute float tip, region, head;
attribute vec4 pose;
attribute vec2 look;
uniform vec3 pigeonColors[${COLORS.length / 3}];`,
    )
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
transformed = mix(transformed, fly, pose.x);
transformed.y += tip * pose.y;
float bend = pose.z * head;
vec2 foot = vec2(0.15, 0.06);
transformed.yz = foot + mat2(cos(bend), sin(bend), -sin(bend), cos(bend)) * (transformed.yz - foot);
transformed.z += head * pose.w;`,
    )
    .replace(
      "#include <color_vertex>",
      `#include <color_vertex>
int shade = int(look.x) * ${REGIONS} + int(region + 0.5);
if (region >= 0.0) vColor.rgb = pigeonColors[shade] * look.y;`,
    );
};

// A mesh of count pigeons, each posed (pose) and colored (look) as above.
function body(count) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(PIGEON.attributes))
    geometry.setAttribute(name, attribute);
  const pose = new THREE.InstancedBufferAttribute(new Float32Array(4 * count), 4);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(2 * count), 2);
  geometry.setAttribute("pose", pose.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("look", look);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // they roam
  return mesh;
}

// At places ({ x, z, altitude } of HOMES); world: { ground(x, z, y): the y walked on there near
// y, free(x, z, y): whether one may stand there, roof(x, z), roofed(x, z): whether a roof is there,
// startle(x, y, z, meters): what startles them there, if anything, oneself within meters,
// danger(x, y, z, reach, march, clear, turn, room): null if out of the way of what comes, else
// the way out within reach ([x, z]), people(x, z, reach, visit): visits those on foot there
// ({ x, z, radius, group }), oneself(): where oneself is ({ x, y, z }), null if not in the city,
// errand(b, x, z, seconds): sends b, one on foot, chasing there (seconds 0) or feeding there,
// whether it went (then b.errand until back), boost(position): how much bigger to draw them far
// away }. { mesh, update(dt, calm: none flies off, the showroom's), view(place): those on the
// ground at it now }.
export function createPigeons(places, world) {
  const { ground, free, roof, roofed, startle, danger, people, oneself, errand, boost } = world;
  // Each: where, on a roof or not, its pigeons (also those flying to it), when part of it flies
  // off next, those on foot near it, whether oneself startled it and is not gone yet, when one
  // may chase or feed it next (chase first or not) and who does ({ b, e: its errand, food }).
  const homes = places.map((place) => {
    const { x, z, altitude } = place;
    const below = ground(x, z, altitude);
    const high = altitude > below + ROOF;
    const next = between(WAIT);
    return {
      place,
      x,
      z,
      y: high ? altitude : below,
      roof: high,
      n: 0,
      next,
      near: [],
      startled: false,
      bread: 0,
      due: between([10, 60]),
      chase: Math.random() < 0.5,
      errand: null,
    };
  });
  const pigeons = Array.from({ length: COUNT }, () => ({
    ...{ morph: morph(), tint: between([DIM, BRIGHT]), size: SIZE * between([SMALL, BIG]) },
    ...{ phase: 2 * Math.PI * Math.random(), heading: 2 * Math.PI * Math.random() },
    ...{ x: Infinity, y: 0, z: Infinity, home: null, flight: null, facing: undefined },
    ...{ walk: false, pace: PACE, tx: 0, ty: 0, tz: 0, rest: 3 * Math.random(), pecking: false },
    ...{ stride: 0, bend: 0, meal: null },
  }));
  const mesh = body(COUNT);
  const { pose, look } = mesh.geometry.attributes;
  pigeons.forEach((p, i) => look.setXY(i, p.morph, p.tint));
  const views = new Map(); // home → its view
  // Bread tossed to them, each { h, from, to, t: seconds since tossed, yaw }.
  const crumbs = [];
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const bread = new THREE.InstancedMesh(BREAD, material, CRUMBS);
  bread.frustumCulled = false; // they lie where fed
  mesh.add(bread);
  const me = { on: false, at: [0, 0, 0], v: [0, 0, 0] }; // oneself: where, meters a second
  let now = 0;

  const radius = (h) => 1 + 0.7 * Math.sqrt(h.n); // meters they spread round a home
  // Where h's gather, round its food while fed, else round it, and meters they spread.
  const middle = (h) => {
    const food = h.errand?.food;
    return food ? [...food, 0.5 + 0.35 * Math.sqrt(h.n)] : [h.x, h.z, radius(h)];
  };
  // Whether p may go to x, z, walking or not, keeping APART from the others of its home: where
  // they stand, walk to or land; one already that near it only from where it goes.
  function clear(p, x, z, walking) {
    const [dx, dz] = [x - p.x, z - p.z];
    const long = dx * dx + dz * dz;
    const blocks = (ox, oz, near) => {
      if (Math.hypot(ox - x, oz - z) < near) return true;
      if (!walking || !long || Math.hypot(ox - p.x, oz - p.z) < near) return false;
      const t = Math.min(1, Math.max(0, ((ox - p.x) * dx + (oz - p.z) * dz) / long));
      return Math.hypot(p.x + dx * t - ox, p.z + dz * t - oz) < near;
    };
    for (const o of pigeons) {
      if (o === p || o.home !== p.home) continue;
      const near = APART * (p.size + o.size);
      if (o.flight ? blocks(o.flight.to[0], o.flight.to[2], near) : blocks(o.x, o.z, near))
        return false;
      if (o.walk && blocks(o.tx, o.tz, near)) return false;
    }
    return true;
  }
  // Where one may stand at x, z near y, at p's home: its y, else null.
  function standing(p, x, z, y) {
    const h = p.home;
    if (h.roof) {
      const top = roofed(x, z) ? roof(x, z) : -Infinity;
      return Math.abs(top - h.y) < ROOF ? top : null;
    }
    const at = ground(x, z, y);
    return free(x, z, at) ? at : null;
  }
  // Where p lands at its home: a free spot round its middle clear of the others, else the middle.
  function landing(p) {
    const h = p.home;
    const [mx, mz, r] = middle(h);
    for (let t = 0; t < 20; t++) {
      const [a, d] = [2 * Math.PI * Math.random(), r * Math.sqrt(Math.random())];
      const [x, z] = [mx + d * Math.sin(a), mz + d * Math.cos(a)];
      const y = clear(p, x, z, false) ? standing(p, x, z, h.y) : null;
      if (y !== null) return [x, y, z];
    }
    return [mx, standing(p, mx, mz, h.y) ?? h.y, mz];
  }
  // p flies to x, y, z over top, or by way of a round ({ x, y, z, r, a, w, T }: middle, radius,
  // angle at first, radians a second, seconds in all), after up to wait seconds.
  function fly(p, [x, y, z], top, wait, round = null) {
    const T = round?.T ?? Math.max(2 * RAMP, Math.hypot(x - p.x, z - p.z) / SPEED + RAMP);
    const from = [p.x, p.y, p.z];
    p.flight = { from, to: [x, y, z], top, t: -wait * Math.random(), T, round };
    [p.walk, p.pecking, p.facing, p.meal] = [false, false, undefined, null];
  }
  // The highest roof on the way from a to b.
  function over(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 10);
    let top = -Infinity;
    for (let k = 0; k <= n; k++)
      top = Math.max(top, roof(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n));
    return top;
  }
  // Another home for those leaving h: the emptier and nearer the likelier.
  function elsewhere(h) {
    const others = homes.filter((o) => o !== h);
    const weights = others.map(
      (o) => (COUNT / homes.length + 2) / (o.n + 2) / (1 + Math.hypot(o.x - h.x, o.z - h.z) / 300),
    );
    let r = Math.random() * weights.reduce((sum, w) => sum + w, 0);
    return others.find((_, k) => (r -= weights[k]) < 0) ?? others[0];
  }
  // These of h fly to another home together, each after up to wait seconds.
  function move(h, list, wait = 1.2) {
    if (!list.length) return;
    const to = elsewhere(h);
    const top = Math.max(over(h, to), h.y, to.y) + ABOVE;
    for (const p of list) {
      [h.n, to.n, p.home] = [h.n - 1, to.n + 1, to];
      fly(p, landing(p), top + 4 * Math.random(), wait);
    }
  }
  const settled = (h) => pigeons.filter((p) => p.home === h && !p.flight);
  // p flutters off far meters (from, to) along ax, az, turned up to a little either way, high
  // meters up, after up to wait seconds; where there is no room to another home.
  function hop(p, ax, az, far, high, wait = 0) {
    const long = Math.hypot(ax, az) || 1;
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
      const [c, s, d] = [Math.cos(turn), Math.sin(turn), between(far)];
      const [x, z] = [p.x + (d * (ax * c + az * s)) / long, p.z + (d * (az * c - ax * s)) / long];
      const y = clear(p, x, z, false) ? standing(p, x, z, p.y) : null;
      if (y !== null && Math.abs(y - p.y) < 1)
        return fly(p, [x, y, z], Math.max(p.y, y) + high, wait);
    }
    move(p.home, [p]);
  }
  // A settled p near passers: from the nearest it walks away or flutters off.
  function shy(p, near) {
    let [d, from] = [SHY, null];
    for (const b of near) {
      const beyond = Math.hypot(p.x - b.x, p.z - b.z) - (b.radius ?? 0);
      if (beyond < d) [d, from] = [beyond, b];
    }
    if (!from) return;
    // Fed or with bread lying, it stays unless one comes very near.
    if (d >= HOP && (p.home.errand?.food || p.home.bread)) return;
    const [ax, az] = [p.x - from.x || 0.01, p.z - from.z];
    if (d < HOP) return hop(p, ax, az, [1.5, 2.5], 0.6);
    if (p.walk && p.pace === RUN) return; // walking away already
    const long = Math.hypot(ax, az);
    const step = Math.min(SHY - d, AWAY);
    const [x, z] = [p.x + (ax * step) / long, p.z + (az * step) / long];
    const y = clear(p, x, z, true) ? standing(p, x, z, p.y) : null;
    if (y === null || Math.abs(y - p.y) > 0.5) return hop(p, ax, az, [1.5, 2.5], 0.6);
    Object.assign(p, { walk: true, pace: RUN, tx: x, ty: y, tz: z, pecking: false });
  }
  const turn = (p, angle, rate) => {
    const d = Math.atan2(Math.sin(angle - p.heading), Math.cos(angle - p.heading));
    p.heading += Math.sign(d) * Math.min(Math.abs(d), rate);
  };
  // On the ground or a roof: now and then a few steps (not on a roof) or a turn, pecking between;
  // fed or with bread lying, more often, hurrying to the food and going for the nearest bread
  // (meal).
  function stand(p, dt) {
    const h = p.home;
    const fed = !!h.errand?.food || h.bread > 0;
    if (p.walk) {
      const [dx, dz] = [p.tx - p.x, p.tz - p.z];
      const d = Math.hypot(dx, dz);
      const s = Math.min(d, p.pace * dt);
      if (d > 0)
        [p.x, p.y, p.z] = [p.x + (dx * s) / d, p.y + ((p.ty - p.y) * s) / d, p.z + (dz * s) / d];
      p.stride += Math.min(s * STRIDE, NODS * dt);
      turn(p, Math.atan2(dx, dz), TURN * dt);
      if (d - s < 0.01) {
        const pecks = !!p.meal || Math.random() < (fed ? 0.9 : 0.6);
        [p.walk, p.pace, p.rest, p.pecking] = [
          false,
          PACE,
          between(fed ? [0.2, 1] : [0.5, 4]),
          pecks,
        ];
        if (p.meal) p.facing = Math.atan2(p.meal.to[0] - p.x, p.meal.to[2] - p.z);
      }
    } else if ((p.rest -= dt) <= 0) {
      p.rest = between(fed ? [0.2, 1] : [0.5, 3]);
      if (h.roof) return void (p.facing = p.heading + Math.random() - 0.5);
      if (h.bread && meal(p)) return;
      // Back towards the middle when beyond its edge (hurrying to food), else anywhere.
      const [mx, mz, r] = middle(h);
      const far = Math.hypot(p.x - mx, p.z - mz);
      const out = far > r;
      const a = out
        ? Math.atan2(mx - p.x, mz - p.z) + Math.random() - 0.5
        : 2 * Math.PI * Math.random();
      const rush = out && fed;
      const d = rush ? Math.min(far, 2) : between([0.3, 1.2]);
      const [x, z] = [p.x + d * Math.sin(a), p.z + d * Math.cos(a)];
      const y = clear(p, x, z, true) ? standing(p, x, z, p.y) : null;
      if (y !== null && Math.abs(y - p.y) < 0.5)
        Object.assign(p, { walk: true, pace: rush ? RUN : PACE, tx: x, ty: y, tz: z });
    }
    if (p.facing !== undefined && !p.walk) turn(p, p.facing, TURN * dt);
  }
  // p goes for the nearest bread of its home within SEEK, to where its beak, pecking, is on it
  // (BEAK), facing it; whether it does.
  function meal(p) {
    let [c, best] = [null, SEEK];
    for (const o of crumbs) {
      const d = o.h === p.home && o.t > FLY ? Math.hypot(o.to[0] - p.x, o.to[2] - p.z) : Infinity;
      if (d < best) [c, best] = [o, d];
    }
    if (!c) return false;
    const [dx, dz] = [c.to[0] - p.x, c.to[2] - p.z];
    const reach = BEAK * p.size;
    [p.meal, p.pecking, p.facing] = [c, true, Math.atan2(dx, dz)];
    if (Math.abs(best - reach) < BITE / 2) return true; // there
    const [x, z] = [c.to[0] - (dx / best) * reach, c.to[2] - (dz / best) * reach];
    const y = clear(p, x, z, true) ? standing(p, x, z, p.y) : null;
    if (y === null || Math.abs(y - p.y) > 0.5) {
      p.meal = null;
      return false;
    }
    Object.assign(p, { walk: true, pace: best > 1 ? RUN : PACE, tx: x, ty: y, tz: z });
    return true;
  }
  // p's head down: the bread it goes for gone if its beak is on it.
  function eat(p) {
    const c = p.meal;
    const k = crumbs.indexOf(c);
    if (k < 0) return void (p.meal = null);
    const reach = BEAK * p.size;
    const [bx, bz] = [p.x + Math.sin(p.heading) * reach, p.z + Math.cos(p.heading) * reach];
    if (Math.hypot(c.to[0] - bx, c.to[2] - bz) > BITE) return;
    [crumbs[k], p.meal] = [crumbs.at(-1), null];
    crumbs.pop();
  }
  // The round's way: up into it, round, down out of it to where it lands.
  function circling(p, f, dt) {
    const { round: c, T } = f;
    const t = Math.min(f.t, T);
    const a = c.a + c.w * t;
    const on = [c.x + c.r * Math.sin(a), c.y, c.z + c.r * Math.cos(a)];
    const smooth = (u) => u * u * (3 - 2 * u);
    const [up, down] = [smooth(Math.min(1, t / UP)), smooth(Math.max(0, (t - T + DOWN) / DOWN))];
    const [dx, dz] = [-p.x, -p.z];
    [p.x, p.y, p.z] = [0, 1, 2].map((d) => {
      const v = f.from[d] + (on[d] - f.from[d]) * up;
      return v + (f.to[d] - v) * down;
    });
    if (p.x + dx || p.z + dz) turn(p, Math.atan2(p.x + dx, p.z + dz), 4 * TURN * dt);
    if (f.t >= T) [p.flight, p.rest] = [null, between([1, 3])];
  }
  // These of h fly up and round above it, then land at it again.
  function circle(h, list) {
    if (!list.length) return;
    const r = between(ROUND_WIDE);
    let top = h.y;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      top = Math.max(top, roof(h.x + r * Math.sin(a), h.z + r * Math.cos(a)));
    }
    const shared = { x: h.x, y: top + ABOVE + 4, z: h.z, a: 2 * Math.PI * Math.random() };
    const [way, T] = [Math.random() < 0.5 ? -1 : 1, Infinity]; // until one is gone
    for (const p of list) {
      const round = { ...shared, r: r + between([-3, 3]), T };
      Object.assign(round, { y: round.y + between([-2, 2]), a: round.a + between([-0.4, 0.4]) });
      round.w = (way * ROUND_SPEED) / round.r;
      fly(p, landing(p), 0, BOLT, round);
    }
  }
  function flying(p, dt) {
    const f = p.flight;
    if ((f.t += dt) < 0) return; // about to fly off
    if (f.round) return circling(p, f, dt);
    const { T } = f;
    const t = Math.min(f.t, T);
    const [[ax, ay, az], [bx, by, bz]] = [f.from, f.to];
    // How far along: speeding up over RAMP seconds, on evenly, slowing down over the last RAMP.
    const v = 1 / (T - RAMP);
    const e =
      t < RAMP
        ? (v * t * t) / (2 * RAMP)
        : t > T - RAMP
          ? 1 - (v * (T - t) ** 2) / (2 * RAMP)
          : v * (t - RAMP / 2);
    p.x = ax + (bx - ax) * e;
    p.z = az + (bz - az) * e;
    // How high: climbing from the start, levelling out; coming down at the end.
    const k = Math.min(1, t / Math.min(CLIMB, 0.4 * T), (T - t) / Math.min(DESCENT, 0.5 * T));
    const base = ay + (by - ay) * e;
    p.y = base + (f.top - base) * (k + k * k - k ** 3);
    turn(p, Math.atan2(bx - ax, bz - az), 4 * TURN * dt);
    if (f.t >= T) [p.flight, p.rest] = [null, between([1, 3])];
  }
  // What happens at h this frame: part of it flies off when its time is up; startled all fly
  // round until all that startled them is gone; on the ground those near passers step aside
  // (shy).
  function react(h) {
    if (now > h.next) {
      h.next = now + between(WAIT);
      const list = settled(h).sort(() => Math.random() - 0.5);
      const n = Math.min(list.length - KEEP, Math.ceil(list.length * between([0.2, 0.5])));
      move(h, list.slice(0, Math.max(0, n)));
    }
    if (!h.n) return;
    errands(h);
    // All are startled when one stands where a person would flee (danger, what comes), by oneself
    // or a child or dog chasing them, measured from where they gather.
    const [mx, mz, r] = middle(h);
    const chaser = h.errand && !h.errand.food && h.errand.b;
    const by = (reach) => chaser && Math.hypot(chaser.x - mx, chaser.z - mz) < r + reach;
    // As far round as any stands: after feeding, some peck beyond r.
    const list = settled(h);
    const reach = list.reduce((m, p) => Math.max(m, Math.hypot(p.x - mx, p.z - mz)), 0);
    const coming =
      !!danger(mx, h.y, mz, 0, false, 0, 0, reach) &&
      list.some((p) => danger(p.x, p.y, p.z, 0, false));
    const startled = coming || !!startle(mx, h.y, mz, 0) || near(h) || by(BURST);
    // Back after being gone, those up in their round fly to another home.
    if (startled && !h.startled)
      move(
        h,
        pigeons.filter((p) => p.home === h && p.flight?.round && p.flight.t > UP),
        0,
      );
    if (startled) circle(h, settled(h));
    else if (h.startled && !near(h, GONE, 0) && !by(GONE)) {
      h.startled = false;
      for (const p of pigeons) {
        const f = p.home === h && p.flight?.round && p.flight;
        if (f) f.T = Math.min(f.T, Math.max(f.t, UP) + DOWN);
      }
    }
    h.startled ||= startled;
    if (startled || h.roof) return;
    // Not from the one feeding them, nor its party.
    const fed = h.errand?.food && h.errand.b.group;
    h.near.length = 0;
    people(mx, mz, r + SHY + 1, (b) => (!fed || b.group !== fed) && h.near.push(b));
    if (h.near.length) for (const p of settled(h)) shy(p, h.near);
  }
  // The one feeding h (b) tosses TOSSED pieces of bread over the food each time its arm is
  // furthest ahead (FEED_HAND), none while it flees from traffic.
  function toss(h, r) {
    const { b, e, food } = r;
    const [last, k] = [
      r.k,
      Math.floor((peopleTime.value * TOSS + e.phase - Math.PI / 2) / (2 * Math.PI)),
    ];
    r.k = k;
    if (last === undefined || k === last || e.pose !== "feed" || e.fled) return;
    const [hx, hy, hz, c, s] = [...FEED_HAND, Math.cos(b.heading), Math.sin(b.heading)];
    const from = [b.x + hx * c + hz * s, ground(b.x, b.z, h.y) + hy, b.z - hx * s + hz * c];
    const spread = middle(h)[2];
    for (let n = 0; n < TOSSED && crumbs.length < CRUMBS; n++) {
      const [a, d] = [2 * Math.PI * Math.random(), spread * Math.sqrt(Math.random())];
      const [x, z] = [food[0] + d * Math.sin(a), food[1] + d * Math.cos(a)];
      crumbs.push({
        h,
        from,
        to: [x, ground(x, z, h.y), z],
        t: 0,
        yaw: 2 * Math.PI * Math.random(),
      });
    }
  }
  // Whether one may go straight from a to b on the ground, near height y.
  function open([ax, az], [bx, bz], y) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az));
    for (let k = 0; k <= n; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
      if (!free(x, z, ground(x, z, y))) return false;
    }
    return true;
  }
  // When due, one passing near h on the ground chases (a child or dog) or feeds (one walking as
  // most do) its pigeons.
  function errands(h) {
    const r = h.errand;
    if (r && r.b.errand === r.e) return void (r.food && toss(h, r));
    if (r) {
      [h.errand, h.due, h.chase] = [null, now + between(EVERY), Math.random() < 0.5];
      return;
    }
    if (now < h.due || h.roof || h.startled) return;
    const list = [];
    people(h.x, h.z, NOTICE, (b) => list.push(b));
    // The other way only once EVERY[0] seconds overdue: those who feed pass far more often.
    for (const chase of now > h.due + EVERY[0] ? [h.chase, !h.chase] : [h.chase])
      for (const b of list) {
        const d = Math.hypot(h.x - b.x, h.z - b.z);
        const k = chase ? 1 : Math.min(1, FOOD / d);
        const food = [b.x + (h.x - b.x) * k, b.z + (h.z - b.z) * k];
        if (!d || !open([b.x, b.z], [h.x, h.z], h.y)) continue;
        if (!errand(b, ...food, chase ? 0 : between(FEED))) continue;
        h.errand = { b, e: b.errand, food: chase ? null : food };
        if (!chase)
          for (const p of settled(h))
            if (Math.hypot(p.x - food[0], p.z - food[1]) > WALK) fly(p, landing(p), p.y + 2, 1.5);
        return;
      }
  }
  // Whether oneself is within reach of the edge of where h's gather, or will be within lead
  // seconds going on so.
  function near(h, reach = BURST, lead = LEAD) {
    if (!me.on) return false;
    const [mx, mz, r] = middle(h);
    const d = [mx, h.y, mz].map((v, k) => v - me.at[k]);
    const w = me.v.map((v) => v * lead);
    const ww = w[0] ** 2 + w[1] ** 2 + w[2] ** 2;
    const s = ww && Math.min(1, Math.max(0, (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) / ww));
    return Math.hypot(...d.map((v, k) => v - s * w[k])) < r + reach;
  }
  // Where oneself is now and how fast, smoothed.
  function follow(dt) {
    const at = oneself();
    const v = at && me.on ? [at.x, at.y, at.z].map((v, k) => (v - me.at[k]) / dt) : [0, 0, 0];
    const f = Math.min(1, FASTEST / (Math.hypot(...v) || 1));
    me.v = me.v.map((u, k) => u + (f * v[k] - u) * Math.min(1, 4 * dt));
    me.on = !!at;
    if (at) me.at = [at.x, at.y, at.z];
  }
  // Those settled at h into its view, as they are drawn.
  function fill(view, h) {
    let k = 0;
    pigeons.forEach((p, i) => {
      if (p.home !== h || p.flight) return;
      view.instanceMatrix.array.set(
        mesh.instanceMatrix.array.subarray(16 * i, 16 * i + 16),
        16 * k,
      );
      view.geometry.attributes.pose.array.set(pose.array.subarray(4 * i, 4 * i + 4), 4 * k);
      view.geometry.attributes.look.array.set(look.array.subarray(2 * i, 2 * i + 2), 2 * k++);
    });
    view.count = k;
    view.instanceMatrix.needsUpdate = view.geometry.attributes.pose.needsUpdate = true;
    view.geometry.attributes.look.needsUpdate = true;
  }
  const [matrix, quaternion, scale, position] = [
    new THREE.Matrix4(),
    new THREE.Quaternion(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const up = new THREE.Vector3(0, 1, 0);
  const update = (dt, calm = false) => {
    now += dt;
    // Not at dt 0: what startles may not be there yet.
    if (dt && !calm) {
      follow(dt);
      homes.forEach(react);
    }
    pigeons.forEach((p, i) => {
      if (p.flight) flying(p, dt);
      else stand(p, dt);
      const f = p.flight;
      const spread = f && f.t > 0 ? Math.min(1, f.t / 0.3, (f.T - f.t) / 0.3) : 0;
      const peck = !p.walk && p.pecking ? PECK * Math.max(0, Math.sin(now * 6 + p.phase)) ** 3 : 0;
      p.bend += Math.max(-BENDS * dt, Math.min(BENDS * dt, peck - p.bend));
      if (p.meal && !p.walk && p.bend > 0.7 * PECK) eat(p);
      const nod = p.walk ? 0.022 * Math.sin(p.stride) : 0;
      pose.setXYZW(i, spread, spread * FLAP * Math.sin(now * BEAT + p.phase), p.bend, nod);
      quaternion.setFromAxisAngle(up, p.heading);
      scale.setScalar(boost(position.set(p.x, p.y, p.z)) * p.size);
      mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    });
    mesh.instanceMatrix.needsUpdate = pose.needsUpdate = true;
    // The bread flying in its arc, or lying till eaten or LIES seconds.
    for (let k = crumbs.length; k--;)
      if ((crumbs[k].t += dt) > FLY + LIES) {
        crumbs[k] = crumbs.at(-1);
        crumbs.pop();
      }
    for (const h of homes) h.bread = 0;
    for (const c of crumbs) if (c.t > FLY) c.h.bread++;
    crumbs.forEach(({ from, to, t, yaw }, k) => {
      const s = Math.min(1, t / FLY);
      position.set(...from.map((v, d) => v + (to[d] - v) * s));
      position.y += 4 * ARC * s * (1 - s);
      quaternion.setFromAxisAngle(up, yaw);
      bread.setMatrixAt(k, matrix.compose(position, quaternion, scale.setScalar(1)));
    });
    bread.count = crumbs.length;
    bread.instanceMatrix.needsUpdate = true;
    if (calm) for (const [h, view] of views) fill(view, h);
  };
  // Spread at random, some homes more than others.
  const weights = homes.map(() => between([0.5, 1.5]));
  const sum = weights.reduce((s, w) => s + w, 0);
  for (const p of pigeons) {
    let r = Math.random() * sum;
    p.home = homes[weights.findIndex((w) => (r -= w) < 0)] ?? homes[0];
    p.home.n++;
  }
  for (const p of pigeons) [p.x, p.y, p.z] = landing(p);
  update(0);
  return {
    mesh,
    update,
    view(place) {
      const h = homes.find((o) => o.place === place);
      const view = views.get(h) ?? views.set(h, body(COUNT)).get(h);
      fill(view, h);
      return view;
    },
  };
}
