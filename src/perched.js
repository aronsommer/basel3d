// Gulls and crows (src/birds.js) sitting on ropes: startled, they fly a loop away and land again
// once nothing startles them.
import * as THREE from "three";
import { SIZE, beat, createBird, random } from "./birds.js";

const SPREAD = 0.3; // seconds to spread or fold the wings

// Birds sitting at spots ({ x, y, z, heading, crow }); startled(x, y, z): what startles one there,
// a position, else null. A loop: meters in radius and high, seconds long, and about every idle
// seconds each flies one of its own. boost(position): how much bigger to draw them far away.
export function createPerched(spots, startled, [radius, high, seconds, idle], boost) {
  const mesh = createBird(spots.map((spot) => spot.crow));
  const { pose } = mesh.geometry.attributes;
  const birds = spots.map((spot) => ({
    ...spot,
    u: -1,
    turn: 1,
    phase: 2 * Math.PI * random(spot.z, spot.x),
  }));
  // All they reach flying.
  const center = new THREE.Vector3();
  for (const spot of spots) center.add(spot);
  center.divideScalar(spots.length);
  const reach = Math.max(...spots.map((spot) => center.distanceTo(spot)));
  mesh.boundingSphere = new THREE.Sphere(center, reach + 2 * radius + high + 2);
  const [matrix, quaternion, scale, position] = [
    new THREE.Matrix4(),
    new THREE.Quaternion(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const up = new THREE.Vector3(0, 1, 0);
  let time = 0;
  // u: how far round its loop, below 0 sitting. The loop starts and ends ahead along its heading,
  // turning to the side away from what startled it, else either.
  const update = (dt) => {
    time += dt;
    birds.forEach((bird, i) => {
      const { x, y, z, heading } = bird;
      const [fx, fz] = [Math.sin(heading), Math.cos(heading)];
      // Not at dt 0: nothing moves, and what startles may not be there yet.
      if (dt && bird.u < 0) {
        const from = startled(x, y, z);
        if (from) [bird.u, bird.turn] = [0, (from.x - x) * fz - (from.z - z) * fx > 0 ? -1 : 1];
        else if (Math.random() < dt / idle) [bird.u, bird.turn] = [0, Math.random() < 0.5 ? -1 : 1];
      } else if (bird.u >= 0 && (bird.u += dt / seconds) >= 1)
        bird.u = startled(x, y, z) ? bird.u - 1 : -1;
      const { u, turn } = bird;
      let [angle, spread] = [heading, 0];
      position.set(x, y, z);
      if (u >= 0) {
        const a = 2 * Math.PI * u;
        const [gx, gz] = [turn * fz, -turn * fx];
        const [s, c] = [Math.sin(a), Math.cos(a)];
        position.x += radius * (s * fx + (1 - c) * gx);
        position.y += high * Math.sin(Math.PI * u);
        position.z += radius * (s * fz + (1 - c) * gz);
        angle = Math.atan2(c * fx + s * gx, c * fz + s * gz);
        spread = Math.min(1, (Math.min(u, 1 - u) * seconds) / SPREAD);
      }
      pose.setXY(i, spread, beat(spread, time, bird.phase));
      quaternion.setFromAxisAngle(up, angle);
      scale.setScalar(boost(position) * SIZE);
      mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    });
    mesh.instanceMatrix.needsUpdate = pose.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}
