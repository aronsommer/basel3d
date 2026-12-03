// Gulls and crows sitting on ropes: startled, they fly a loop away and land again once nothing
// startles them.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { part } from "./parts.js";
import { box, eyes } from "./zooparts.js";

export const random = (i, k) => (Math.abs(Math.sin(i * 12.9898 + k * 78.233)) * 43758.5453) % 1;
const SIZE = 2.2; // times life size
const GULLS = 0.75; // the share of gulls, the rest crows
const [GULL, CROW] = [new THREE.Color(1, 1, 1), new THREE.Color(0x2a2a2e)]; // times a gull's colors
const [ROOT, WING] = [0.06, 0.2]; // meters: a wing's root from the middle, its height
const FLAP = 0.33; // meters a wingtip beats up and down
const SPREAD = 0.3; // seconds to spread or fold the wings
const [WHITE, GRAY] = [0xf4f4f2, 0x9aa3ab];

// A gull on its feet at 0 facing +z: sitting as position, flying as fly; tip: 0 to 1 out along
// a wing; eye: 1 on the eyes, black on a gull, white on a crow.
const posed = (
  g,
  fly = g.attributes.position.clone(),
  tip = new Float32Array(fly.count),
  eye = 0,
) =>
  g
    .setAttribute("fly", fly)
    .setAttribute("tip", new THREE.BufferAttribute(tip, 1))
    .setAttribute("eye", new THREE.BufferAttribute(new Float32Array(fly.count).fill(eye), 1));
const TUCK = new THREE.Matrix4().makeTranslation(0, 0.07, 0); // a leg into the body, flying
function leg(side) {
  const g = part(box(0.015, 0.1, 0.015), 0xe8a080, [side * 0.03, 0.05, 0]);
  return posed(g, g.attributes.position.clone().applyMatrix4(TUCK));
}
// A wing as the flocks' (src/birds.js): one flat triangle, along the body to a tip, seen from
// both sides; folded, its tip back along the body's side.
function wing(side) {
  const at = (points) =>
    [0, 1, 2, 0, 2, 1].flatMap((k) => points[k].map((v, d) => (d ? v : side * v)));
  const sitting = at([
    [0.063, 0.21, 0.1],
    [0.063, 0.13, -0.02],
    [0.063, 0.18, -0.26],
  ]);
  const flying = at([
    [ROOT, WING, 0.15],
    [ROOT, WING, -0.15],
    [0.55, WING + 0.05, -0.03],
  ]);
  const g = new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(sitting, 3),
  );
  const fly = new THREE.Float32BufferAttribute(flying, 3);
  return posed(part(g, GRAY, [0, 0, 0]), fly, new Float32Array([0, 0, 1, 0, 1, 0]));
}
const BIRD = mergeGeometries([
  posed(part(box(0.12, 0.12, 0.3), WHITE, [0, 0.16, 0])), // body
  posed(part(box(0.09, 0.09, 0.1), WHITE, [0, 0.25, 0.15])), // head
  ...eyes(0.02, 0.02, 0.045, 0.265, 0.175).map((g) => posed(g, undefined, undefined, 1)),
  posed(part(box(0.025, 0.025, 0.06), 0xf2c230, [0, 0.245, 0.22])), // beak
  posed(part(box(0.1, 0.025, 0.1), GRAY, [0, 0.18, -0.19])), // tail
  ...[-1, 1].flatMap((side) => [leg(side), wing(side)]),
]);
const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
material.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nattribute vec3 fly;\nattribute float tip, eye;\nattribute vec2 pose;",
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed = mix(transformed, fly, pose.x);\ntransformed.y += tip * pose.y;",
    )
    .replace(
      "#include <color_vertex>",
      "#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, 1.0 - instanceColor, eye);",
    );
};

// Birds sitting at spots ({ x, y, z, heading }); startled(x, y, z): what startles one there, a
// position, else null. A loop: meters in radius and high, seconds long, and about every idle
// seconds each flies one of its own. boost(position): how much bigger to draw them far away.
export function createPerched(spots, startled, [radius, high, seconds, idle], boost) {
  const pose = new THREE.InstancedBufferAttribute(new Float32Array(2 * spots.length), 2);
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(BIRD.attributes))
    geometry.setAttribute(name, attribute);
  geometry.setAttribute("pose", pose);
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const birds = spots.map((spot, i) => {
    mesh.setColorAt(i, random(spot.x, spot.z) < GULLS ? GULL : CROW);
    return { ...spot, u: -1, turn: 1, phase: 2 * Math.PI * random(spot.z, spot.x) };
  });
  // All they reach flying.
  const center = new THREE.Vector3();
  for (const spot of spots) center.add(spot);
  center.divideScalar(spots.length);
  const reach = Math.max(...spots.map((spot) => center.distanceTo(spot)));
  mesh.boundingSphere = new THREE.Sphere(center, reach + 2 * radius + high + 1);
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
      pose.setXY(i, spread, spread * FLAP * Math.sin(time * 12 + bird.phase));
      quaternion.setFromAxisAngle(up, angle);
      scale.setScalar(boost(position) * SIZE);
      mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    });
    mesh.instanceMatrix.needsUpdate = pose.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}
