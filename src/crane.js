// Tower cranes on building sites, where, as high and as far reaching as registered
// (src/cranes-data.js): a lattice mast, on it a jib, a counter-jib with its ballast and a cabin; with
// a peak its jib hangs from or flat (type). By day they carry loads between their sites, over all
// below, turning only as far as their jibs are free; by night, once done with one, they stand still,
// red lights at the peak and both jibs' ends (src/beacons.js).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createBeacons } from "./beacons.js";
import { night } from "./daylight.js";
import { part } from "./parts.js";

const WIDE = 2; // meters, the mast
const BAY = 5; // meters, a bay of its lattice
const PEAK = 7; // meters, the peak over the jib
const DEEP = 1.8; // meters, the jib
const [SLEW, TROLLEY, HOIST] = [0.07, 1.5, 2.5]; // radians, meters, meters a second at most
const [LEAST, WAIT] = [3, 4]; // seconds a move lasts at least, a load is made fast or let go
const ZONE = 3; // meters between the middles of its spheres
const SLING = 1.4; // meters from the hook's middle to its load's top
// The loads, in turn: [wide, high, long, color].
const LOADS = [
  [2.2, 1.1, 1.3, 0xa65338], // bricks
  [0.5, 0.45, 6, 0x6d747c], // girders
  [1.3, 1.5, 1.3, 0x9a9a95], // concrete
  [2, 0.8, 2.4, 0xc49a5e], // planks
];
const COLORS = [0xf2b705, 0xd8342c, 0xf4f2ea, 0x2f6db5, 0xf28c28];
const CONCRETE = 0x9a9a95;
const DARK = 0x2a2d32;
const ORANGE = 0xff5a10;

// Meters up the jib's foot, the mast's top, of one of this type and height.
export const footOf = ({ type, height }) => height - (type === "peak" ? PEAK : DEEP);
// Meters its counter-jib reaches back.
export const backOf = ({ radius }) => 0.28 * radius + 3;

// Square bars, each [a, b, t, color]: t thick from a to b ([x, y, z]), in one geometry, as parts.
const RING = [0, 1, 1, 2, 2, 3, 3, 0]; // a bar's edges in pairs, a pair per side
function bars(list) {
  const [position, colors] = [
    new Float32Array(72 * list.length),
    new Float32Array(72 * list.length),
  ];
  const [way, u, v, p] = [...Array(4)].map(() => new THREE.Vector3());
  const c = new THREE.Color();
  list.forEach(([a, b, t, color], n) => {
    way.fromArray(b).sub(p.fromArray(a));
    u.set(way.z, 0, -way.x);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.setLength(t / 2);
    v.crossVectors(way, u).setLength(t / 2);
    const corner = (k, end) =>
      p
        .fromArray(end ? b : a)
        .addScaledVector(u, k === 0 || k === 3 ? 1 : -1)
        .addScaledVector(v, k < 2 ? 1 : -1);
    c.set(color);
    for (let side = 0; side < 4; side++) {
      const [k, l] = [RING[2 * side], RING[2 * side + 1]];
      [
        [k, 0],
        [l, 0],
        [l, 1],
        [k, 0],
        [l, 1],
        [k, 1],
      ].forEach(([m, end], i) => {
        const at = 72 * n + 18 * side + 3 * i;
        corner(m, end).toArray(position, at);
        c.toArray(colors, at);
      });
    }
  });
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(position, 3))
    .setAttribute("color", new THREE.BufferAttribute(colors, 3));
}
const box = (w, h, d, color, at) => part(new THREE.BoxGeometry(w, h, d), color, at);

// The mast, high meters, on its concrete foot.
function mast(high, color) {
  const w = WIDE / 2;
  const corners = [
    [w, w],
    [w, -w],
    [-w, -w],
    [-w, w],
  ];
  const bays = Math.max(1, Math.round(high / BAY));
  const list = corners.map(([x, z]) => [[x, 0, z], [x, high, z], 0.22, color]);
  for (let k = 0; k < bays; k++) {
    const [y, up] = [(k * high) / bays, ((k + 1) * high) / bays];
    corners.forEach(([x, z], c) => {
      const [nx, nz] = corners[(c + 1) % 4];
      list.push(
        k % 2 ? [[x, y, z], [nx, up, nz], 0.1, color] : [[nx, y, nz], [x, up, z], 0.1, color],
      );
    });
  }
  return mergeGeometries([box(5, 1.6, 5, CONCRETE, [0, 0, 0]), bars(list)]);
}
// A jib's bars along +z, long meters, its three chords a triangle DEEP high, narrowing a little to
// its end.
function jib(long, color) {
  const at = (z) => [0.75 - (0.25 * z) / long, DEEP * (1 - (0.35 * z) / long)]; // half width, height
  const [[w0, h0], [w1, h1]] = [at(0), at(long)];
  const bays = Math.max(2, Math.round(long / 3));
  const list = [
    [[-w0, 0, 0], [-w1, 0, long], 0.16, color],
    [[w0, 0, 0], [w1, 0, long], 0.16, color],
    [[0, h0, 0], [0, h1, long], 0.18, color],
  ];
  for (let k = 0; k < bays; k++) {
    const [z, next] = [(k * long) / bays, ((k + 1) * long) / bays];
    const middle = (z + next) / 2;
    const [[w], [, h], [v]] = [at(z), at(middle), at(next)];
    for (const s of [-1, 1])
      list.push(
        [[s * w, 0, z], [0, h, middle], 0.08, color],
        [[0, h, middle], [s * v, 0, next], 0.08, color],
      );
  }
  return list;
}
// What turns on the mast, its origin the jib's foot: { geometry, lights: points of it }.
function top({ type, radius, marked }, color) {
  const back = backOf({ radius });
  const lights = [
    [0, 0.8, -back],
    [0, 1.6, radius],
  ];
  const list = [
    ...jib(radius, color),
    ...[-1, 1].map((s) => [[s * 0.7, 0.1, 0], [s * 0.7, 0.1, -back], 0.25, color]), // counter-jib
  ];
  if (type === "peak") {
    const peak = [0, PEAK - 0.2, 0];
    for (const x of [-0.8, 0.8])
      for (const z of [-0.8, 0.8]) list.push([[x, 0, z], peak, 0.2, color]);
    for (const f of [0.38, 0.8])
      list.push([peak, [0, DEEP * (1 - 0.35 * f), f * radius], 0.1, DARK]);
    list.push([peak, [0, 0.2, -back + 1], 0.1, DARK]);
    lights.push([0, PEAK, 0]);
  }
  const parts = [
    bars(list),
    box(WIDE + 0.5, 0.5, WIDE + 0.5, DARK, [0, -0.2, 0]), // the slewing ring
    box(1.3, 1.9, 1.6, 0xf4f4f2, [1.75, 0.5, 1]), // cabin
    box(1.34, 0.9, 1.64, 0x1c2a36, [1.75, 0.8, 1.04]), // its windows
    box(1.6, 0.08, back - 1, DARK, [0, 0.25, -back / 2 - 0.5]), // on the counter-jib
    box(1.9, 2.4, 2, CONCRETE, [0, -0.6, -back + 1.2]), // its ballast
  ];
  // Its orange sleeves, at the ends of both.
  if (marked)
    parts.push(
      box(1.3, 1.5, 2, ORANGE, [0, 0.6, radius - 1.1]),
      box(2.1, 1, 0.6, ORANGE, [0, 0.8, -back + 0.5]),
    );
  return { geometry: mergeGeometries(parts), lights };
}

// A crane at each of places ({ x, z, … as in src/cranes-data.js }): { objects, cranes (each as
// src/targets.js takes it), update(dt) }.
export function createCranes(places, heightAt) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const plain = new THREE.MeshLambertMaterial();
  const cube = new THREE.BoxGeometry();
  const [matrix, at, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  const [turn, UP] = [new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
  const cranes = places.map((place, k) => {
    const { x, z, from, arc, rope, sites } = place;
    const color = COLORS[place.color % COLORS.length];
    const foot = footOf(place);
    const ground = heightAt(x, z);
    const { geometry, lights } = top(place, color);
    const turning = new THREE.Group();
    turning.position.y = foot;
    turning.add(new THREE.Mesh(geometry, material), createBeacons([], lights));
    const group = new THREE.Group().add(new THREE.Mesh(mast(foot, color), material), turning);
    group.position.set(x, ground, z);

    // Its sites: [turned from from on, out, the ground's height]; on all but one a load.
    const spots = sites.map(([a, out]) => {
      const [px, pz] = [x + Math.sin(from + a) * out, z + Math.cos(from + a) * out];
      return [a, out, heightAt(px, pz) - ground];
    });
    const loads = spots
      .slice(1)
      .map((_, i) => ({ shape: LOADS[(k + i) % LOADS.length], spot: i + 1 }));
    let free = 0; // the spot without one
    let [carried, next] = [null, 0]; // the load on its hook, the one to move next
    // Its moving parts and loads, boxes: the trolley, the rope, the hook, each load and its sling.
    const boxes = new THREE.InstancedMesh(cube, plain, 3 + 2 * loads.length);
    boxes.frustumCulled = false; // they move
    const paint = new THREE.Color();
    [DARK, DARK, 0xf2b705, ...loads.flatMap(({ shape }) => [shape[3], DARK])].forEach((c, i) =>
      boxes.setColorAt(i, paint.set(c)),
    );
    group.add(boxes);

    // As it is: turned, out and its rope's length; what it does, in steps of generated moves.
    const now = { a: spots[free]?.[0] ?? 0, out: spots[free]?.[1] ?? 20, long: rope };
    const down = (spot, { shape }) => foot - spots[spot][2] - SLING - shape[1];
    function* work() {
      for (;;) {
        if (night.value > 0.5) {
          yield { seconds: 1 };
          continue;
        }
        if (!loads.length) {
          yield { a: now.a < arc / 2 ? arc : 0 }; // nowhere to work: only to and fro
          yield { seconds: 5 * WAIT };
          continue;
        }
        const load = loads[next];
        next = (next + 1) % loads.length;
        const to = free;
        yield { a: spots[load.spot][0], out: spots[load.spot][1] };
        yield { long: down(load.spot, load) };
        yield { seconds: WAIT };
        carried = load;
        yield { long: rope };
        yield { a: spots[to][0], out: spots[to][1] };
        yield { long: down(to, load) };
        yield { seconds: WAIT };
        [carried, free, load.spot] = [null, load.spot, to];
        yield { long: rope };
      }
    }
    const steps = work();
    let [start, goal, seconds, gone] = [now, now, 0, 0];
    function put(i, px, py, pz, angle, w, h, d) {
      turn.setFromAxisAngle(UP, angle);
      boxes.setMatrixAt(i, matrix.compose(at.set(px, py, pz), turn, scale.set(w, h, d)));
    }
    function show() {
      const angle = from + now.a;
      turning.rotation.y = angle;
      const [px, pz] = [Math.sin(angle) * now.out, Math.cos(angle) * now.out];
      const hook = foot - now.long;
      put(0, px, foot - 0.15, pz, angle, 1.2, 0.3, 1.6);
      put(1, px, foot - now.long / 2, pz, angle, 0.07, now.long, 0.07);
      put(2, px, hook, pz, angle, 0.5, 0.9, 0.4);
      loads.forEach((load, i) => {
        const [w, h, d] = load.shape;
        const [a, out, y] = spots[load.spot];
        const on = load === carried;
        const [lx, lz] = on ? [px, pz] : [Math.sin(from + a) * out, Math.cos(from + a) * out];
        put(
          3 + 2 * i,
          lx,
          on ? hook - SLING - h / 2 : y + h / 2,
          lz,
          on ? angle : from + a,
          w,
          h,
          d,
        );
        put(
          4 + 2 * i,
          px,
          hook - SLING / 2,
          pz,
          angle,
          on ? 0.12 : 0,
          on ? SLING : 0,
          on ? 0.12 : 0,
        );
      });
      boxes.instanceMatrix.needsUpdate = true;
    }
    function update(dt) {
      gone += dt;
      while (gone >= seconds) {
        gone -= seconds;
        Object.assign(now, goal);
        const step = steps.next().value;
        [start, goal] = [{ ...now }, { ...now, ...step }];
        delete goal.seconds;
        seconds =
          step.seconds ??
          Math.max(
            LEAST,
            (1.5 * Math.abs(goal.a - start.a)) / SLEW,
            (1.5 * Math.abs(goal.out - start.out)) / TROLLEY,
            (1.5 * Math.abs(goal.long - start.long)) / HOIST,
          );
      }
      const t = gone / seconds;
      const eased = t * t * (3 - 2 * t);
      for (const key of ["a", "out", "long"])
        now[key] = start[key] + (goal[key] - start[key]) * eased;
      show();
    }
    update(0.01);

    // Its mast, jibs and peak now, to be shot at or flown into (src/targets.js): [middle, radius]
    // each.
    const parts = [];
    const add = (parent, px, py, pz, radius) =>
      parts.push([new THREE.Vector3(px, py, pz), parent, [new THREE.Vector3(), radius]]);
    for (let y = 2; y < foot; y += ZONE) add(group, 0, y, 0, 2);
    for (let pz = -backOf(place); pz <= place.radius; pz += ZONE)
      add(turning, 0, 0.6, pz, pz < 0 ? 1.8 : 1.6);
    if (place.type === "peak") add(turning, 0, PEAK / 2, 0, PEAK / 2);
    const spheres = () => {
      group.updateWorldMatrix(true, true);
      return parts.map(([local, parent, sphere]) => {
        parent.localToWorld(sphere[0].copy(local));
        return sphere;
      });
    };
    return { group, update, spheres, still: true, blast: 18 };
  });
  return {
    objects: cranes.map(({ group }) => group),
    cranes,
    update: (dt) => cranes.forEach(({ update }) => update(dt)),
  };
}
