// Skidding: on hard turns and braking, the wheels screech and leave marks, the oldest giving way;
// one draw call.
import * as THREE from "three";
import { createLoop } from "./sound.js";
import { wheelsOf } from "./splash.js";

// SIDE, BRAKE: meters per second²; SLOW, JUMP: meters per second, faster than JUMP it was moved,
// not driven.
const [SIDE, BRAKE, SLOW, JUMP] = [20, 25, 3, 100];
const DELAY = 0.075; // seconds
const MARKS = 4096;
const WIDTH = 0.22; // meters, a mark's where its tire's is not given
const LIFT = 0.03; // meters a mark lies above the ground

// vehicles: as for createSplash (src/splash.js), with marks in place of wheels if given, each
// [meters ahead of its middle, out to either side (0: one in the middle), tire width], in marksIn
// if given (an object whose world matrix is current after its update), else in its group;
// ground(x, z, y): the height under a point; onWater(x, z, y): whether it is on water, where none
// skids.
export function createSkids(vehicles, ground, onWater) {
  const corners = new Float32Array(18 * MARKS); // two triangles each
  const attribute = new THREE.BufferAttribute(corners, 3).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute("position", attribute);
  geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: 0x161616,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.frustumCulled = false;
  mesh.visible = false; // till the first mark, then only the pieces laid are drawn
  const was = vehicles.map(({ group }) => ({
    ...group.position,
    heading: group.rotation.y,
    speed: 0,
  }));
  const wheels = vehicles.map((vehicle) => vehicle.marks ?? wheelsOf(vehicle));
  const last = wheels.map((list) => list.flatMap(() => [null, null])); // each mark's end
  const slip = new Float32Array(vehicles.length).fill(DELAY); // seconds each still has to slip
  const squeals = [0, 1, 2, 3].map((n) =>
    createLoop("skidding", { ease: 0.1, release: 0.1, start: (n + Math.random()) / 4 }),
  );
  const point = new THREE.Vector3();
  let [next, laid] = [0, 0]; // the piece to lay next, how many there are
  // A piece of mark from a to b ({ x, y, z }), width meters wide.
  function lay(a, b, width) {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const length = Math.hypot(dx, dz);
    if (!length) return;
    const [ox, oz] = [((dz / length) * width) / 2, ((-dx / length) * width) / 2];
    const i = 18 * next;
    const [a0, a1, b0, b1] = [
      [a.x - ox, a.y, a.z - oz],
      [a.x + ox, a.y, a.z + oz],
      [b.x - ox, b.y, b.z - oz],
      [b.x + ox, b.y, b.z + oz],
    ];
    corners.set([...a0, ...a1, ...b1, ...a0, ...b1, ...b0], i);
    attribute.addUpdateRange(i, 18);
    attribute.needsUpdate = true;
    next = (next + 1) % MARKS;
    if (laid < MARKS) geometry.setDrawRange(0, 6 * ++laid);
    mesh.visible = true;
  }

  return {
    mesh,
    // dt seconds on, after the vehicles have moved.
    update(dt) {
      if (!dt) return;
      let skidding = false;
      vehicles.forEach(({ group, marksIn }, v) => {
        const { position: p, rotation, scale } = group;
        const w = was[v];
        const [fx, fz] = [Math.sin(rotation.y), Math.cos(rotation.y)];
        const speed = ((p.x - w.x) * fx + (p.z - w.z) * fz) / dt;
        const turn = Math.atan2(Math.sin(rotation.y - w.heading), Math.cos(rotation.y - w.heading));
        const slowing = (Math.abs(w.speed) - Math.abs(speed)) / dt;
        Object.assign(w, { x: p.x, z: p.z, heading: rotation.y, speed });
        const hard =
          Math.abs(speed) > SLOW &&
          Math.abs(speed) < JUMP &&
          (Math.abs((speed * turn) / dt) > SIDE || slowing > BRAKE) &&
          ground(p.x, p.z, p.y) > p.y - 0.2 && // on the ground
          !onWater(p.x, p.z, p.y);
        slip[v] = hard ? Math.max(0, slip[v] - dt) : DELAY;
        const on = slip[v] === 0;
        if (!on && !last[v][0]) return;
        skidding ||= on;
        let k = 0;
        for (const [ahead, aside, width = WIDTH] of wheels[v])
          for (const side of aside ? [1, -1] : [0]) {
            const [along, across] = [ahead * scale.x, side * aside * scale.x];
            let [x, z] = [p.x + fx * along + fz * across, p.z + fz * along - fx * across];
            if (marksIn)
              ({ x, z } = point.set(side * aside, 0, ahead).applyMatrix4(marksIn.matrixWorld));
            const at = on ? { x, y: ground(x, z, p.y + 0.5) + LIFT, z } : null;
            if (at && last[v][k]) lay(last[v][k], at, width * scale.x);
            if (at) squeals[k]?.run(0.5, 1, at);
            last[v][k++] = at;
          }
      });
      if (!skidding) for (const squeal of squeals) squeal.stop();
    },
  };
}
