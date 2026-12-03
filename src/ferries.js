// Basel's four ferries across the Rhine, which have no engine: each hangs by a rope from a pulley
// running on a cable high over the river between two masts, upstream of the ferry, and with its
// bow turned towards the other bank the current pushes it over. Each crosses from bank to bank and
// back for ever, resting at each landing, and makes way for all else on the river: it keeps off
// where they are or will soon be (keep), waiting before them, or hurrying out, back if nearer.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lightWindows, windowShader } from "./lamps.js";
import { part } from "./parts.js";
import { random } from "./birds.js";
import { createPerched } from "./perched.js";
import { baselstab } from "./baselstab.js";
import { FERRIES } from "./sites-data.js";

// [name, Grossbasel landing, Kleinbasel landing, masts?] as [latitude, longitude], the landings
// from src/sites-data.js; masts [Grossbasel, Kleinbasel] where they stand, each else (null) OUT
// beyond its landing and UP upstream.
const MASTS = {
  "Klingental-Fähre Vogel Gryff": [
    [47.561778, 7.586566],
    [47.562568, 7.588768],
  ],
  "St. Alban-Fähre Wild Maa": [null, [47.556926, 7.602563]],
};
export const LANDINGS = FERRIES.map((ferry) => [...ferry, MASTS[ferry[0]]]);
const UP = 20; // meters the cable runs upstream of the ferry's line
const HIGH = 16; // meters the cable is above the water at its masts, at least
const ABOVE = 6; // and above the ground there
const SAG = 2; // meters the cable hangs down in its middle
const PIECES = 16; // straight pieces of a cable
const OUT = 8; // meters the masts stand beyond the landings
// Meters short of the landings (OSM's, at the water's edge) the ferry rests, at least, and further
// out while the bank under its side there is more than HIDE above the water (it would hide it).
const IN = 3;
const HIDE = 0.3;
// Meters per second crossing, making way; meters per second it speeds up or slows down by a second.
const [FAST, MAKE_WAY, PUSH] = [3, 5, 3];
const REST = 15; // seconds at each landing
const TURN = 0.45; // radians the bow turns towards the other bank, at FAST and faster
const BOW = [0, 0.46, 7]; // where the rope holds the ferry, on its deck
const LATE = 41; // seconds each ferry rests less at first than the one before
const BIRDS = 14; // on each cable, each in its own stretch between a fifth and four fifths of it
const GROUP = 5; // birds of a kind side by side; one group on each cable crows, the others gulls
const NEAR = 4; // meters the pulley startles them from
const LOOP = [3, 2.5, 3, 60]; // their loop: meters in radius and high, seconds; seconds between own

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const DARK = 0x202224;
const LIT = 0x202225; // as DARK, but lit by night
const WHITE = 0xf2f2f0;
// The hull from above ([x, z], bow along +z): a square stern, a long pointed bow.
const PLAN = [
  [-1.5, -7],
  [1.5, -7],
  [1.7, -5],
  [1.7, 2],
  [0, 8],
  [-1.7, 2],
  [-1.7, -5],
];
// Meters its hull reaches either side of where it is on its line at most, turned; up the river
// from its line: its stern's, its bow's.
const WIDE = PLAN[2][0] * Math.cos(TURN) + PLAN[4][1] * Math.sin(TURN);
const HULL = [PLAN[0][1], PLAN[4][1]];
// A flat shape of PLAN, laid down (extruded high meters up when high is given).
const flat = (high) => {
  const shape = new THREE.Shape(PLAN.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = high
    ? new THREE.ExtrudeGeometry(shape, { depth: high, bevelEnabled: false })
    : new THREE.ShapeGeometry(shape);
  return g.rotateX(-Math.PI / 2);
};
// As on the photo of the St. Johann ferry: a long low hull, black below and a band of black and
// white stripes all round, a deck, a hut of varnished wood at the stern with a round window and a
// name plate on each side, its windows and open door lit by night, under an arched light roof, and
// the Basel flag on a pole in front of it; the waterline at y = 0.
const BOAT = mergeGeometries([
  part(flat(0.75), DARK, [0, -0.3, 0]), // hull
  part(flat(), 0xa07850, [0, 0.46, 0]), // deck
  // The band: pieces of about 0.8 m along each side, black and white in turn.
  ...PLAN.flatMap(([x0, z0], k) => {
    const [x1, z1] = PLAN[(k + 1) % PLAN.length];
    const long = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.round(long / 0.8);
    return [...Array(count)].map((_, j) => {
      const t = (j + 0.5) / count;
      return part(
        box(0.06, 0.36, long / count).rotateY(Math.atan2(x1 - x0, z1 - z0)),
        j % 2 ? DARK : WHITE,
        [x0 + (x1 - x0) * t, 0.26, z0 + (z1 - z0) * t],
      );
    });
  }),
  part(box(3, 1.8, 5.6), 0xb0602a, [0, 1.36, -3.9]), // hut
  part(box(2.2, 1.5, 0.04), LIT, [0, 1.25, -1.09]), // its door, open
  ...[-1, 1].flatMap((side) => [
    part(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12).rotateZ(Math.PI / 2), LIT, [
      side * 1.5,
      1.6,
      -5.2,
    ]), // round window
    part(box(0.04, 0.35, 1.2), WHITE, [side * 1.5, 1.6, -3.2]), // name plate
  ]),
  part(
    new THREE.CylinderGeometry(1.75, 1.75, 6.2, 10, 1, false, -Math.PI / 2, Math.PI)
      .rotateX(-Math.PI / 2) // its round side up
      .scale(1, 0.3, 1),
    0xd9d9d4,
    [0, 2.26, -3.9],
  ), // roof
  // A strip of light round the roof's edge: along both eaves and over both its ends.
  ...[-1, 1].map((side) => part(box(0.07, 0.07, 6.3), LIT, [side * 1.76, 2.26, -3.9])),
  ...[-1, 1].flatMap((end) =>
    [...Array(10)].map((_, k) => {
      const at = (i) => {
        const a = Math.PI * (i / 10);
        return [1.76 * Math.cos(a), 2.27 + 0.53 * Math.sin(a)];
      };
      const [[x0, y0], [x1, y1]] = [at(k), at(k + 1)];
      const long = Math.hypot(x1 - x0, y1 - y0) + 0.03;
      return part(box(long, 0.07, 0.07).rotateZ(Math.atan2(y1 - y0, x1 - x0)), LIT, [
        (x0 + x1) / 2,
        (y0 + y1) / 2,
        -3.9 + end * 3.12,
      ]);
    }),
  ),
  part(box(0.08, 1, 1), DARK, [0, 0.2, -7.3]), // rudder
  part(box(0.07, 3.6, 0.07), WHITE, [0.9, 2.2, -0.9]), // flagpole
  part(box(0.02, 0.6, 0.9), WHITE, [0.9, 3.65, -1.36]), // flag
  // The Baselstab on both its sides: seen from +x its hook is towards the pole, from -x mirrored,
  // as through the cloth.
  ...[1, -1].map((side) =>
    part(baselstab(0.48).rotateY((side * Math.PI) / 2), DARK, [0.9 + side * 0.02, 3.41, -1.36]),
  ),
]);
lightWindows(BOAT, LIT);
const STEEL = 0x50565b;
// The pulley running on the cable (along +z), its top on it: red, square, with a white Swiss
// cross on each side.
const PULLEY = mergeGeometries([
  part(box(0.25, 0.6, 0.6), 0xd52b1e, [0, -0.3, 0]),
  ...[-1, 1].flatMap((side) => [
    part(box(0.02, 0.375, 0.1125), WHITE, [side * 0.13, -0.3, 0]),
    part(box(0.02, 0.1125, 0.375), WHITE, [side * 0.13, -0.3, 0]),
  ]),
]);

// A ferry at each of landings (as LANDINGS); each { name, objects, mesh, material, a, r, length, p,
// keep, keepOff, update }: objects its boat, pulley, masts, cable and rope; on the line from its
// Grossbasel landing a (scene x, z) along r (towards Kleinbasel) length meters long, p meters
// from a. This frame it keeps off from to meters from a (keepOff(from, to)), and keep(x, z, room)
// keeps its hull room meters off x, z if it could come there, giving how many meters up or down
// the river x, z is from that (room meters more than its hull reaches), else 0.
// place(latitude, longitude): scene [x, z]; boost(position): how much wider and higher to draw it
// far away; startle(x, y, z): what else startles the birds on its cable (src/perched.js).
export function createFerries(place, heightAt, boost, landings, startle) {
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const lines = new THREE.LineBasicMaterial({ color: 0x2b2b2b });
  const ferries = landings.map(([name, grossbasel, kleinbasel, standing], i) => {
    const [masts, cables] = [[], []];
    const [ax, az] = place(...grossbasel);
    const [bx, bz] = place(...kleinbasel);
    const length = Math.hypot(bx - ax, bz - az);
    const r = { x: (bx - ax) / length, z: (bz - az) / length };
    const up = { x: -r.z, z: r.x }; // upstream: Grossbasel is on the left bank
    const water = heightAt((ax + bx) / 2, (az + bz) / 2);
    const ends = [-OUT, length + OUT].map((p, k) =>
      standing?.[k] ? place(...standing[k]) : [ax + r.x * p + up.x * UP, az + r.z * p + up.z * UP],
    );
    const [[x0, z0], [x1, z1]] = ends;
    const tops = ends.map(([x, z]) => {
      const ground = heightAt(x, z);
      const top = Math.max(water + HIGH, ground + ABOVE);
      const tall = top + 1 - ground;
      masts.push(
        part(new THREE.CylinderGeometry(0.15, 0.3, tall, 8), STEEL, [x, ground + tall / 2, z]),
      );
      return top;
    });
    // The cable at f from the Grossbasel mast (0) to the other (1), sagging.
    const cable = (f, out) =>
      out.set(
        x0 + (x1 - x0) * f,
        tops[0] + (tops[1] - tops[0]) * f - 4 * SAG * f * (1 - f),
        z0 + (z1 - z0) * f,
      );
    const point = new THREE.Vector3();
    for (let k = 0; k < PIECES; k++)
      for (const j of [k, k + 1]) cables.push(...cable(j / PIECES, point).toArray());
    const across = Math.atan2(z1 - z0, x0 - x1); // the cable's heading turned a quarter
    const birds = createPerched(
      [...Array(BIRDS)].map((_, k) => {
        const { x, y, z } = cable(
          0.2 + (0.6 * (k + 0.2 + 0.6 * random(i, k))) / BIRDS,
          new THREE.Vector3(),
        );
        const crow = Math.floor(k / GROUP) === i % Math.ceil(BIRDS / GROUP);
        return { x, y, z, heading: across + (random(k, i) < 0.3 ? Math.PI : 0), crow };
      }),
      (x, y, z) =>
        pulley.position.distanceToSquared({ x, y, z }) < NEAR ** 2
          ? pulley.position
          : startle(x, y, z),
      LOOP,
      boost,
    );
    // Where it rests, meters from each landing: its side over the water all along its length.
    const [rest0, rest1] = [0, 1].map((k) => {
      const [lx, lz] = k ? [bx, bz] : [ax, az];
      const s = k ? -1 : 1; // from the landing out over the water
      // Whether the bank hides its side towards the landing, at its stern, middle and bow.
      const hidden = (d) =>
        [PLAN[0][1], 0, PLAN[4][1]].some((u) => {
          const out = s * (d - PLAN[2][0]);
          return heightAt(lx + r.x * out + up.x * u, lz + r.z * out + up.z * u) > water + HIDE;
        });
      let d = IN;
      while (d < length / 2 && hidden(d)) d += 0.5;
      return d;
    });
    // Resting at a landing (side: 0 Grossbasel's, 1 Kleinbasel's), then over to the other one;
    // where it keeps off this frame ([from, to] meters from a).
    const [low, high] = [rest0, length - rest1];
    let [p, speed, side, resting] = [low, 0, 0, REST - ((i * LATE) % REST)];
    const off = [];
    const keepOff = (from, to) => off.push([from, to]);
    const keep = (x, z, room) => {
      const [dx, dz] = [x - ax, z - az];
      const w = dx * up.x + dz * up.z;
      const out = Math.max(HULL[0] - room - w, w - HULL[1] - room, 0);
      if (!out) {
        const u = dx * r.x + dz * r.z;
        keepOff(u - WIDE - room, u + WIDE + room);
      }
      return out;
    };
    // dt seconds on: to its landing, or out of where it keeps off to its nearer end (one it may be
    // at), else stopping short of where it keeps off ahead.
    const move = (dt) => {
      if (resting > 0 && (resting -= dt) <= 0) side = 1 - side;
      const goal = side ? high : low;
      off.sort((a, b) => a[0] - b[0]);
      const spans = [];
      for (const [from, to] of off) {
        const last = spans.at(-1);
        if (last && from <= last[1]) last[1] = Math.max(last[1], to);
        else spans.push([from, to]);
      }
      off.length = 0;
      let [target, top] = [goal, FAST];
      const inside = spans.find(([from, to]) => p > from && p < to);
      if (inside) {
        const ends = inside.filter((q) => q >= low && q <= high);
        target = ends.length
          ? ends.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a))
          : p;
        top = MAKE_WAY;
      } else
        for (const [from, to] of spans) {
          if (goal > p && from >= p && from < target) target = from;
          if (goal < p && to <= p && to > target) target = to;
        }
      // As fast as it may, slowing down in time to stop there.
      const d = target - p;
      const want = Math.sign(d) * Math.min(top, Math.sqrt(2 * PUSH * Math.abs(d)));
      speed += THREE.MathUtils.clamp(want - speed, -PUSH * dt, PUSH * dt);
      const next = THREE.MathUtils.clamp(p + speed * dt, low, high);
      if (next !== p + speed * dt) speed = 0;
      p = next;
      if (resting <= 0 && Math.abs(goal - p) < 0.05) resting = REST;
    };
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    material.onBeforeCompile = windowShader;
    const mesh = new THREE.Mesh(BOAT, material);
    const pulley = new THREE.Mesh(PULLEY, painted);
    pulley.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    const cableLines = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(cables, 3),
      ),
      lines,
    );
    // Its rope from the pulley to the bow, moved every frame.
    const tied = new THREE.BufferAttribute(new Float32Array(6), 3);
    const rope = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute("position", tied),
      lines,
    );
    rope.frustumCulled = false; // its bounds are never computed
    // Moved dt seconds on, its place and heading seconds in, its pulley over its bow, its rope
    // between them.
    const [bow, hook] = [new THREE.Vector3(), new THREE.Vector3()];
    const update = (seconds, dt) => {
      move(dt);
      ferry.p = p;
      // Turned the more the faster it goes (FAST and faster: TURN).
      const turn = TURN * THREE.MathUtils.clamp(speed / FAST, -1, 1);
      mesh.position.set(ax + r.x * p, water + 0.04 * Math.sin(seconds * 1.3 + i), az + r.z * p);
      mesh.rotation.set(0, Math.atan2(up.x, up.z) + turn, 0.015 * Math.sin(seconds * 1.1 + i));
      const b = boost(mesh.position);
      mesh.scale.set(b, b, 1);
      mesh.updateMatrix();
      bow.fromArray(BOW).applyMatrix4(mesh.matrix);
      const over =
        ((bow.x - x0) * (x1 - x0) + (bow.z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2);
      cable(THREE.MathUtils.clamp(over, 0, 1), pulley.position);
      hook.copy(pulley.position).y -= 0.6; // the pulley's bottom
      tied.setXYZ(0, hook.x, hook.y, hook.z);
      tied.setXYZ(1, bow.x, bow.y, bow.z);
      tied.needsUpdate = true;
      birds.update(dt);
    };
    const ferry = {
      name,
      objects: [
        mesh,
        pulley,
        new THREE.Mesh(mergeGeometries(masts), painted),
        cableLines,
        rope,
        birds.mesh,
      ],
      mesh,
      material,
      a: { x: ax, z: az },
      r,
      length,
      p,
      keep,
      keepOff,
      update,
    };
    return ferry;
  });
  const update = (seconds, dt) => ferries.forEach((ferry) => ferry.update(seconds, dt));
  return { ferries, update };
}
