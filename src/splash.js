// Water splashing up round the wheels of what drives on the Rhine or the map's other water: from
// either side of each of its wheels (its own, or four: RIM of its half length and width out from
// its middle) while it is on the water and between SLOW and JUMP, RATE drops a second per wheel per
// meter a second, each from up to SCATTER meters around it, flying on with part of its speed, out
// or in and up, each its own way (LEAVE), so they fan out behind the wheel; falling back into the
// water. At most DROPS in the air, one draw call.
import * as THREE from "three";

// SLOW, JUMP: meters per second; faster than JUMP it was put somewhere else, not driven there.
const [DROPS, RATE, SLOW, JUMP] = [800, 3, 1, 100];
const RIM = [0.6, 0.85]; // of the half length, of the half width
const SCATTER = 0.2; // meters
const ASK = 1; // meters a vehicle moves before it asks again whether the map is water there
const WADE = 0.5; // meters above the ground one on the map's water may be (not on a bridge)
// How each drop leaves, at random between each pair: on with this share of the vehicle's speed
// (what it does not take leaves it behind the wheel), meters a second out of the vehicle's side
// (less than 0: in), and up per meter a second of up (the least, and more per meter a second of
// speed).
const LEAVE = { carry: [0.3, 0.8], out: [-0.5, 1.2], up: [0.4, 1.6], least: 1.1, fast: 0.05 };

// A vehicle's wheels: its own, or four, RIM of its half length and width out from its middle;
// each [meters ahead of its middle, out to either side], as built.
export const wheelsOf = ({ half, width, wheels }) =>
  wheels ?? [1, -1].map((a) => [a * RIM[0] * half, (RIM[1] * width) / 2]);

// vehicles: [{ group, half, width, wheels? }] (wheelsOf), their groups scaled as seen (all the same
// in x, y, z); water: { inRhine(x, z, y): whether one at x, y, z drives on the Rhine, level: its
// scene y, kind(x, z): a promise of what the map is at a point (src/ground.js), heightAt(x, z):
// the ground's height }; size: for small ones, the drops and their scatter that many times as
// big, so far up and out (their speeds up and out by its square root).
export function createSplash(vehicles, { inRhine, level, kind, heightAt }, size = 1) {
  const fling = Math.sqrt(size);
  const drops = new Float32Array(3 * DROPS).fill(-1e4); // in the air: those at their floor or above
  const floors = new Float32Array(DROPS); // each drop's water's y, as stored so one there counts
  const velocities = new Float32Array(3 * DROPS);
  const points = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(drops, 3)),
    new THREE.PointsMaterial({
      color: 0xd8ecff, // as the fire truck's water (src/firetruck.js)
      size: 0.15 * size, // meters
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  const was = vehicles.map(({ group }) => group.position.clone()); // each one's last place
  const wheels = vehicles.map(wheelsOf);
  const onPond = vehicles.map(() => false); // where each last asked, if the map is water there
  const asked = vehicles.map(() => null); // where each last asked; true while waiting
  let [next, due, flying] = [0, new Float32Array(vehicles.length), false];
  const between = ([a, b]) => a + (b - a) * Math.random();

  return {
    points,
    // dt seconds on, after the vehicles have moved.
    update(dt) {
      if (!dt) return;
      // Those in the air first, so new ones start at their wheels, not a frame on.
      const moved = flying;
      flying = false;
      if (moved)
        for (let i = 0; i < drops.length; i += 3) {
          if (drops[i + 1] < floors[i / 3]) continue;
          velocities[i + 1] -= 9.81 * dt;
          for (let d = 0; d < 3; d++) drops[i + d] += velocities[i + d] * dt;
          if (drops[i + 1] < floors[i / 3]) drops[i + 1] = -1e4;
          else flying = true;
        }
      vehicles.forEach(({ group }, v) => {
        const { position: p, rotation, scale } = group;
        const [fx, fz] = [Math.sin(rotation.y), Math.cos(rotation.y)];
        const speed = ((p.x - was[v].x) * fx + (p.z - was[v].z) * fz) / dt;
        was[v].copy(p);
        const ask = asked[v];
        if (ask !== true && (!ask || Math.hypot(p.x - ask.x, p.z - ask.z) > ASK)) {
          const here = { x: p.x, z: p.z };
          asked[v] = true;
          kind(p.x, p.z).then((k) => ([onPond[v], asked[v]] = [k === "water", here]));
        }
        const floor = inRhine(p.x, p.z, p.y)
          ? level
          : onPond[v] && p.y <= heightAt(p.x, p.z) + WADE
            ? p.y
            : null;
        const jumped = Math.abs(speed) > JUMP; // put back in its place
        if (jumped || Math.abs(speed) < SLOW || floor === null) return (due[v] = 0);
        for (due[v] += RATE * Math.abs(speed) * dt; due[v] >= 1; due[v]--)
          for (const [ahead, aside] of wheels[v])
            for (const side of [1, -1]) {
              const [along, across] = [ahead * scale.x, aside * scale.x];
              const i = 3 * next;
              floors[next] = floor;
              next = (next + 1) % DROPS;
              const [ox, oz] = [side * fz, -side * fx]; // out of its side
              const spread = SCATTER * size;
              const [sx, sz] = [between([-spread, spread]), between([-spread, spread])];
              drops.set(
                [
                  p.x + fx * along + ox * across + sx,
                  floors[i / 3],
                  p.z + fz * along + oz * across + sz,
                ],
                i,
              );
              const [on, out] = [between(LEAVE.carry) * speed, between(LEAVE.out) * fling];
              velocities[i] = fx * on + ox * out;
              velocities[i + 1] =
                (LEAVE.least + LEAVE.fast * Math.abs(speed)) * between(LEAVE.up) * fling;
              velocities[i + 2] = fz * on + oz * out;
              flying = true;
            }
      });
      if (moved || flying) points.geometry.attributes.position.needsUpdate = true;
    },
  };
}
