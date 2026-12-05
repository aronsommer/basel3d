// Cyclists and e-scooter riders round loops along the Rhine's banks, there and back on the right of
// a path's middle: men and women on bikes (src/bike.js) and e-scooters, some scooters in twos side
// by side (TWOS). Each passes one slower ahead (or someone walking, people) on the left when that is clear,
// else keeps behind it; they brake for traffic and wait.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BIKE, CRANKSET, bikeFrame, PEDAL } from "./bike.js";
import { HEAD, TAIL, createRiderLamps } from "./lamps.js";
import { part } from "./parts.js";
import { createCrowd, mix } from "./people.js";
import { PATIENCE } from "./space.js";

const LANE = 2; // meters the loops are right of the path's middle
const ROUND = 16; // pieces of their half circles
const SLOW = 0.35; // times as fast, at least, where the loop bends ahead
const TURN = 3; // radians a second they turn at most
const SIDE = 1.5; // meters a second they move across, to keep right or to pass
// Meters apart across the path they keep at least (SLACK more, and as far ahead as when moving
// out, to move back in after passing, so one at the edge does not make them sway), meters further
// left they pass on, meters ahead they look (and a second's way more), meters behind one ahead
// they stay (nearer, at half its speed); meters a second they slow down and speed up by each
// second.
const WIDTH = 0.9;
const SLACK = 0.5;
const PASS = 1.4;
const LOOK = 4;
const KEEP = 3.5;
const [BRAKE, START] = [5, 1.5];
// Out of traffic's way: meters across at most, meters a second they move across, seconds calm till
// they move back.
const [DODGE, DASH, CALM] = [6, 4, 2];
// Of the scooters, every TWOS-th pair rides side by side, the second TOGETHER meters left of the
// first.
const [TWOS, TOGETHER] = [3, 1];
// Meters around within which they look at people.
const NEAR = 15;
const APART = 6; // meters along the way, at least, between riders where they appear
// Meters round its rear and front wheel none else comes within (src/space.js); meters a second
// below which one held behind another waits (update).
const ROOM = 0.35;
const HELD = 0.1;
// Bikes SCALE times the girl's (her rider's body scaled with it).
const SCALE = 1.6;

const random = (a, b) => a + Math.random() * (b - a);
const SKIN = [0xf1c7a5, 0xe8b996, 0xd9a27a, 0xc58c5c, 0x8a5634, 0x6b4128, 0x4a2c1a];
const HAIR = [0x2a1d14, 0x111111, 0xe2c46e, 0x7a3a1a, 0x8a8a8a];
// An e-scooter, facing +z, its rear on the ground at the origin: a deck, two small wheels, a stem
// with a handlebar; white where it takes its color.
const DECK = 0.14; // meters, the deck's top
const scooter = mergeGeometries([
  part(new THREE.BoxGeometry(0.16, 0.06, 0.6), 0x2a2a2a, [0, DECK - 0.03, 0.32]), // deck
  ...[0, 0.68].map((z) =>
    part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 10).rotateZ(Math.PI / 2), 0x111111, [
      0,
      0.1,
      z,
    ]),
  ), // wheels
  part(new THREE.BoxGeometry(0.045, 0.95, 0.045), 0xffffff, [0, 0.6, 0.66]), // stem
  part(new THREE.BoxGeometry(0.45, 0.03, 0.03), 0xffffff, [0, 1.06, 0.66]), // handlebar
  ...[-1, 1].map((s) =>
    part(new THREE.BoxGeometry(0.06, 0.04, 0.04), 0x111111, [s * 0.2, 1.06, 0.66]),
  ), // grips
]);
// The vehicles: how many (unless given, even), meters a second, meters right of their loop, the frame, its
// colors and size, meters to its front wheel, its lamps (src/lamps.js), where its rider stands ([y, z] in the frame, were
// they standing), the rider's size and lean forward (radians) and pose.
const RIDES = {
  bike: {
    count: 20,
    speed: [4.5, 7],
    lane: [-0.1, 0.6],
    frame: bikeFrame(0xffffff, false),
    colors: [0x111111, 0x1e3a8a, 0xc0392b, 0xb8b8b8, 0x2e7d32, 0xf5f5f5],
    size: SCALE,
    base: BIKE.wheels[1][2][2],
    lamps: [
      [HEAD, [0.05, 0.05, 0.06], [0, 0.66, 0.64]],
      [TAIL, [0.05, 0.04, 0.05], [0, 0.57, -0.002]],
    ],
    seat: BIKE.seat,
    rider: BIKE.size,
    lean: BIKE.lean,
    pose: BIKE.pose,
  },
  scooter: {
    count: 12,
    speed: [3.5, 5.5],
    lane: [-0.1, 0.6],
    frame: scooter,
    colors: [0xd0d0d0, 0x111111, 0x2e7d32, 0xff6f00, 0x1e88e5],
    size: 1,
    base: 0.68,
    lamps: [
      [HEAD, [0.06, 0.06, 0.04], [0, 0.98, 0.7]],
      [TAIL, [0.08, 0.04, 0.03], [0, 0.19, -0.1]],
    ],
    seat: [DECK, 0.3],
    rider: 1,
    lean: 0.05,
    pose: "scoot",
  },
};

// The loop there and back LANE meters right of the middle of a path ([x, z] points), in a half
// circle round its ends.
function loopOf(path) {
  const lane = (points) =>
    points.flatMap(([x, z], i) => {
      const [a, b] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]];
      const way = Math.atan2(b[0] - a[0], b[1] - a[1]);
      // At the end on round to the left.
      const turns = Array.from({ length: i < points.length - 1 ? 1 : ROUND }, (_, k) => k / ROUND);
      return turns.map((t) => {
        const to = way + t * Math.PI;
        return [x - Math.cos(to) * LANE, z + Math.sin(to) * LANE];
      });
    });
  return [...lane(path), ...lane(path.toReversed())];
}

// A closed loop of these points: { points: [x, z, …], the first again at the end, at: meters to
// each point, length }.
function stretchOf(loop) {
  const route = [...loop, loop[0]];
  const at = route.map(() => 0);
  for (let i = 1; i < route.length; i++)
    at[i] = at[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
  return { points: route.flat(), at, length: at.at(-1) };
}

// Where on a loop s meters along it is: x, z, its way there.
function spot({ points, at }, s) {
  let [lo, hi] = [0, at.length - 1];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (at[mid] <= s) lo = mid;
    else hi = mid;
  }
  const t = (s - at[lo]) / (at[hi] - at[lo] || 1);
  return [
    points[2 * lo] + (points[2 * hi] - points[2 * lo]) * t,
    points[2 * lo + 1] + (points[2 * hi + 1] - points[2 * lo + 1]) * t,
    points[2 * hi] - points[2 * lo],
    points[2 * hi + 1] - points[2 * lo + 1],
  ];
}

// Where a mover is: right meters right of its loop, s meters along it; x, z and the loop's way
// there.
function locate({ stretch, s, right }) {
  const [x, z, dx, dz] = spot(stretch, s);
  const length = Math.hypot(dx, dz) || 1;
  return [x - (dz / length) * right, z + (dx / length) * right, dx, dz];
}
// A mover on a loop: { stretch, s, top: meters a second it would go, pace: as it goes, keep: meters
// right of the loop as it goes, pass: meters further left while passing, right: as now, dodge:
// where right it goes out of traffic's way (null if not), calm: seconds since, rolled: meters it
// went, held: seconds blocked on end (move), waited: seconds held behind someone on end, x, y, z,
// heading; for space its rear wheel's room (radius, group: itself) and front: its front wheel's },
// facing on.
function mover(stretch, s, top, keep, ground) {
  const m = { stretch, s, top, pace: top, keep };
  Object.assign(m, { pass: 0, right: keep, dodge: null, calm: 0, rolled: 0, held: 0 });
  m.waited = 0;
  const [x, z, dx, dz] = locate(m);
  // Its front wheel's room: set as it first moves.
  Object.assign(m, {
    radius: ROOM,
    group: m,
    front: { x: Infinity, z: 0, radius: ROOM, group: m },
  });
  return Object.assign(m, { x, y: ground(x, z), z, heading: Math.atan2(dx, dz) });
}
// Meters o is ahead of m along the loop, round its end, or behind (negative).
const ahead = (m, o) => {
  const { length } = m.stretch;
  return THREE.MathUtils.euclideanModulo(o.s - m.s + length / 2, length) - length / 2;
};
// Meters one of people (p: x, z) is ahead of m along the loop (not its heading,
// which turns as it moves across), and right of it; null if far.
function near(m, p) {
  const [dx, dz] = [p.x - m.x, p.z - m.z];
  if (p.gone || !(Math.abs(dx) + Math.abs(dz) < NEAR)) return null;
  const [, , sx, sz] = spot(m.stretch, m.s);
  const length = Math.hypot(sx, sz) || 1;
  const [hx, hz] = [sx / length, sz / length];
  return [dx * hx + dz * hz, dz * hx - dx * hz];
}
// Whether none of others but m, nor of people, is within wide (WIDTH unless given) of right across
// and from to to meters ahead of m.
const clear = (m, others, people, right, from, to, wide = WIDTH) =>
  !others.some(
    (o) =>
      o !== m &&
      o.stretch === m.stretch &&
      Math.abs(o.right - right) < wide &&
      ahead(m, o) > from &&
      ahead(m, o) < to,
  ) &&
  !people.some((list) =>
    list.some((p) => {
      const at = near(m, p);
      return at && Math.abs(at[1] - (right - m.right)) < wide && at[0] > from && at[0] < to;
    }),
  );
// The meters a second m goes at most, wanting speed, among others and people (lists of { x, z,
// heading, speed, gone }; the gone not counted): behind the nearest in its way ahead and slower it
// moves out to pass when that is clear ahead, else keeps to its speed; it moves back in once clear
// there.
function among(m, others, people, speed) {
  const look = LOOK + m.pace;
  // Meters to the nearest ahead, its speed along m's way.
  let [front, theirs] = [Infinity, 0];
  for (const o of others) {
    if (o === m || o.stretch !== m.stretch || Math.abs(o.right - m.right) >= WIDTH) continue;
    const d = ahead(m, o);
    if (d > 0 && d < look && d < front) [front, theirs] = [d, o.pace];
  }
  for (const list of people)
    for (const p of list) {
      const at = near(m, p);
      if (at && at[0] > 0 && at[0] < look && at[0] < front && Math.abs(at[1]) < WIDTH)
        [front, theirs] = [at[0], p.speed * Math.cos(p.heading - m.heading)];
    }
  if (front < Infinity) {
    if (theirs >= speed) return speed;
    if (!m.pass && clear(m, others, people, m.keep - PASS, -2, 2 * look)) m.pass = PASS;
    return Math.max(0, theirs) * (front < KEEP ? 0.5 : 1); // dropping back
  }
  if (m.pass && clear(m, others, people, m.keep, -3, 2 * look, WIDTH + SLACK)) m.pass = 0;
  return speed;
}
// On dt seconds towards wanted meters a second, moving across to pass and back, or fast out of
// traffic's way; not where its rear or front wheel (reach meters ahead) would come into another
// (space): stopping instead, but squeezing past after PATIENCE seconds so.
function move(m, wanted, dt, ground, space, reach) {
  const { stretch } = m;
  const before = [m.s, m.right];
  m.pace += THREE.MathUtils.clamp(wanted - m.pace, -BRAKE * dt, START * dt);
  m.s = (m.s + m.pace * dt) % stretch.length;
  const right = m.dodge ?? m.keep - m.pass;
  const side = (m.dodge === null ? SIDE : DASH) * dt;
  m.right += THREE.MathUtils.clamp(right - m.right, -side, side);
  let [x, z] = locate(m);
  const { front } = m;
  const [ux, uz] = [Math.sin(m.heading) * reach, Math.cos(m.heading) * reach];
  const blocked =
    space.blocked(m, ROOM, m.x, m.z, x, z) ||
    space.blocked(m, ROOM, front.x, front.z, x + ux, z + uz);
  m.held = blocked ? m.held + dt : 0;
  if (blocked && m.held < PATIENCE) {
    [m.s, m.right] = before;
    m.pace = 0;
    [x, z] = [m.x, m.z];
  } else m.rolled += m.pace * dt;
  if (x !== m.x || z !== m.z) {
    const turn = Math.atan2(x - m.x, z - m.z) - m.heading;
    const by = Math.atan2(Math.sin(turn), Math.cos(turn));
    m.heading += THREE.MathUtils.clamp(by, -TURN * dt, TURN * dt);
  }
  Object.assign(m, { x, y: ground(x, z), z });
  [front.x, front.z] = [x + Math.sin(m.heading) * reach, z + Math.cos(m.heading) * reach];
}

// The cyclists and e-scooter riders there and back along these paths (each [x, z] points); ground(x, z):
// the height there; danger(x, y, z, reach): null if no traffic is there, else the shortest way out
// of it ([x, z]) within reach meters (src/main.js); space: src/space.js's. { meshes, frames, loops:
// their loops' points, update(dt, people) }: people as for among. counts: how many of each kind
// (RIDES) instead, an even number, none left out.
export function createRunners(paths, ground, danger, space, counts = {}) {
  const loops = paths.map(loopOf);
  const stretches = loops.map(stretchOf);
  const total = stretches.reduce((sum, { length }) => sum + length, 0);
  // A loop, the longer the likelier, and a spot on it not within APART meters of one placed
  // (if one is found).
  const placed = [];
  const somewhere = () => {
    for (let tries = 0; ; tries++) {
      let r = Math.random() * total;
      const stretch = stretches.find(({ length }) => (r -= length) < 0) ?? stretches[0];
      const s = Math.random() * stretch.length;
      const free = placed.every(([t, u]) => t !== stretch || Math.abs(u - s) >= APART);
      if (free || tries === 20) return placed[placed.push([stretch, s]) - 1];
    }
  };

  // Riders, men and women in turn, on each kind of vehicle (RIDES); its frames in one mesh, for the
  // bikes their wheels in another and their cranks in a third.
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const color = new THREE.Color();
  const kinds = Object.entries(RIDES).flatMap(([name, ride]) => {
    const { speed, lane, frame, colors, pose, lamps } = ride;
    const count = counts[name] ?? ride.count;
    if (!count) return [];
    const frames = new THREE.InstancedMesh(frame, material, count);
    const crowds = { man: createCrowd("man", count / 2, false) };
    crowds.woman = createCrowd("woman", count / 2, false);
    const looks = mix(
      {
        skin: SKIN,
        hair: HAIR,
        top: [0xffffff, 0x1e88e5, 0x111111, 0xc0392b, 0x6b6b6b, 0xf2c94c, 0x1e7d4a, 0xff6f00],
        bottom: [0x3b4d6b, 0x222222, 0xc2a878, 0x6b6b6b, 0x4a5d7a],
        shoes: [0xffffff, 0x111111, 0x6b4a2a],
        head: ["hair", "long", "cap", "long", "hair", "long", "backcap", "hair"],
        hat: [0x1b2333, 0xc0392b, 0x111111],
        face: [null, null, "shades", null, null],
      },
      count,
    );
    const riders = [];
    for (let k = 0; k < count; k++) {
      // The second of a pair of scooters beside the first.
      const first = pose === "scoot" && k % (2 * TWOS) === 1 && riders[k - 1];
      const [stretch, s] = first ? [first.stretch, first.s] : somewhere();
      // The mover itself, not a copy: its front wheel's room names it (group).
      const rider = Object.assign(
        first
          ? mover(stretch, s, first.top, first.keep - TOGETHER, ground)
          : mover(stretch, s, random(...speed), random(...lane), ground),
        { crowd: crowds[k % 2 ? "woman" : "man"], index: k >> 1 },
      );
      rider.crowd.dress(rider.index, looks[k], pose);
      frames.setColorAt(k, color.set(colors[k % colors.length]));
      riders.push(rider);
    }
    const wheels =
      ride === RIDES.bike && new THREE.InstancedMesh(BIKE.wheels[0][0], material, 2 * count);
    const cranks = wheels && new THREE.InstancedMesh(CRANKSET, material, count);
    const lights = createRiderLamps(lamps, frames);
    const meshes = [
      frames,
      ...lights.meshes,
      crowds.man.mesh,
      crowds.woman.mesh,
      ...(wheels ? [wheels, cranks] : []),
    ];
    return [{ ride, riders, frames, wheels, cranks, lights, meshes }];
  });
  const meshes = kinds.flatMap((kind) => kind.meshes);
  for (const mesh of meshes) mesh.frustumCulled = false; // they move
  const all = kinds.flatMap(({ riders }) => riders);
  space.add(all);
  space.add(all.map(({ front }) => front));

  const [matrix, wheel, spin] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const [turn, seat, position, scale] = [
    new THREE.Euler(0, 0, 0, "YXZ"),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const quaternion = new THREE.Quaternion();
  // People by cells NEAR wide (the gone left out, as near does), so each rider looks only at those
  // in the nine cells round it (around).
  const cells = new Map();
  const key = (x, z) => Math.floor(x / NEAR) * 65536 + Math.floor(z / NEAR);
  const around = [];
  return {
    frames: kinds.map(({ frames }) => frames), // by kind (RIDES)
    meshes,
    loops,
    update(dt, people) {
      for (const cell of cells.values()) cell.length = 0;
      for (const list of people)
        for (const p of list) {
          if (p.gone || !Number.isFinite(p.x)) continue;
          const k = key(p.x, p.z);
          (cells.get(k) ?? cells.set(k, []).get(k)).push(p);
        }
      for (const { ride, riders, frames, wheels, cranks, lights } of kinds) {
        const { size, base, seat: at, rider, lean } = ride;
        scale.setScalar(size);
        riders.forEach((r, k) => {
          // Stopping before traffic ahead, on again once it is gone; in it, stopping and out of its
          // way across the path, back after CALM seconds calm.
          const out = danger(r.x, r.y, r.z, DODGE);
          if (out) {
            const [, , dx, dz] = locate(r);
            r.dodge = r.right + (out[1] * dx - out[0] * dz) / (Math.hypot(dx, dz) || 1);
            r.calm = 0;
          } else if (r.dodge !== null && (r.calm += dt) > CALM) r.dodge = null;
          const look = LOOK + r.pace;
          const [ax, az] = [r.x + Math.sin(r.heading) * look, r.z + Math.cos(r.heading) * look];
          const [, , dx, dz] = spot(r.stretch, (r.s + look) % r.stretch.length);
          const bend = Math.cos(Math.atan2(dx, dz) - r.heading);
          const wanted = out || danger(ax, r.y, az, 0) ? 0 : r.top * Math.max(SLOW, bend);
          // Held behind someone (among) PATIENCE seconds on end, it goes on anyway.
          around.length = 0;
          const c = key(r.x, r.z);
          for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++) around.push(cells.get(c + i * 65536 + j) ?? []);
          const may = among(r, all, around, wanted);
          r.waited = wanted && may < HELD ? r.waited + dt : 0;
          move(r, r.waited > PATIENCE ? wanted : may, dt, ground, space, base * size);
          // Pitched as the ground under its rear and front wheels.
          const reach = base * size;
          const front = ground(
            r.x + Math.sin(r.heading) * reach,
            r.z + Math.cos(r.heading) * reach,
          );
          turn.set(-Math.atan2(front - r.y, reach), r.heading, 0);
          quaternion.setFromEuler(turn);
          matrix.compose(position.set(r.x, r.y, r.z), quaternion, scale);
          frames.setMatrixAt(k, matrix);
          const pedals = (r.rolled * PEDAL) / size;
          if (wheels) {
            BIKE.wheels.forEach(([, radius, middle], w) => {
              spin.makeRotationX(r.rolled / (radius * size));
              wheel.makeTranslation(...middle).multiply(spin);
              wheels.setMatrixAt(2 * k + w, wheel.premultiply(matrix));
            });
            spin.makeRotationX(pedals);
            wheel.makeTranslation(...BIKE.crank).multiply(spin);
            cranks.setMatrixAt(k, wheel.premultiply(matrix));
          }
          seat
            .set(0, ...at)
            .multiplyScalar(size)
            .applyEuler(turn)
            .add(position);
          r.crowd.place(r.index, ...seat, r.heading, pedals, rider * size, lean + turn.x);
        });
        frames.instanceMatrix.needsUpdate = true;
        lights.update();
        if (wheels) wheels.instanceMatrix.needsUpdate = cranks.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
