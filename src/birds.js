// Gulls and crows: one bird, sitting or flying; flocks of them circling above bridges, a park, the
// Münster and fields, gulls only by the Rhine. The sitting ones are in src/perched.js.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { part } from "./parts.js";
import { box, eyes } from "./zooparts.js";

export const random = (i, k) => (Math.abs(Math.sin(i * 12.9898 + k * 78.233)) * 43758.5453) % 1;
export const SIZE = 2.6; // times life size, to be seen as well as from afar
export const CROWS = 0.3; // the chance of a group sitting together being crows, else gulls
const [GULL, CROW] = [new THREE.Color(1, 1, 1), new THREE.Color(0x2a2a2e)]; // times a gull's colors
const [ROOT, WING] = [0.06, 0.2]; // meters: a wing's root from the middle, its height
const [FLAP, BEAT] = [0.33, 10]; // meters a wingtip beats up and down, radians per second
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
const TUCK = new THREE.Matrix4().makeTranslation(0, 0.11, 0); // a leg into the body, flying
function leg(side) {
  const g = part(box(0.015, 0.1, 0.015), 0xe8a080, [side * 0.03, 0.05, 0]);
  return posed(g, g.attributes.position.clone().applyMatrix4(TUCK));
}
// A wing: one flat triangle, along the body to a tip, seen from both sides; folded, its tip back
// along the body's side, slanting through it (never parallel to it: no z-fighting).
function wing(side) {
  const at = (points) =>
    [0, 1, 2, 0, 2, 1].flatMap((k) => points[k].map((v, d) => (d ? v : side * v)));
  const sitting = at([
    [0.05, 0.215, 0.1],
    [0.08, 0.13, -0.02],
    [0.072, 0.18, -0.26],
  ]);
  const flying = at([
    [ROOT, WING, 0.17],
    [ROOT, WING, -0.19],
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
// Birds, a crow where crows says so, else a gull; posed by their pose attribute: wings spread (0 to
// 1) and a wingtip's lift (beat).
export function createBird(crows) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(BIRD.attributes))
    geometry.setAttribute(name, attribute);
  geometry.setAttribute(
    "pose",
    new THREE.InstancedBufferAttribute(new Float32Array(2 * crows.length), 2),
  );
  const mesh = new THREE.InstancedMesh(geometry, material, crows.length);
  crows.forEach((crow, i) => mesh.setColorAt(i, crow ? CROW : GULL));
  return mesh;
}
// A wingtip's lift, its wings spread so far, seconds in.
export const beat = (spread, seconds, phase) => spread * FLAP * Math.sin(seconds * BEAT + phase);

// The flocks, each [latitude, longitude, gulls?]: gulls only by the Rhine, crows there too and
// everywhere else.
export const FLOCKS = [
  [47.573699, 7.607391, false],
  [47.570759, 7.583491, false], // Dreirosenbrücke
  [47.564909, 7.585794, true], // Johanniterbrücke
  [47.560145, 7.589711, false], // Mittlere Brücke
  [47.556507, 7.596133, true], // Wettsteinbrücke
  [47.558049, 7.613856, true], // Schwarzwaldbrücke
  [47.556382, 7.592192, false], // Münster
  [47.580194, 7.613609, false],
  [47.565537, 7.582273, true], // St. Johanns-Park
  [47.547245, 7.577133, false],
  [47.563862, 7.547737, false],
  [47.537476, 7.582794, false],
];
const BIRDS = 50; // per flock
const [WIDE, HIGH] = [90, 80]; // meters a flock reaches round its place and above the ground
// A draw call per flock, each [x, z, gulls?]; boost(position): how much bigger to draw them far
// away.
export function createBirds(boost, heightAt, flocks) {
  const birds = flocks.flatMap(([x, z], f) =>
    [...Array(BIRDS)].map((_, b) => {
      const i = f * BIRDS + b;
      return {
        x,
        z,
        ground: heightAt(x, z),
        radius: 30 + random(i, 1) * (WIDE - 30),
        height: 40 + random(i, 2) * (HIGH - 40),
        speed: (0.25 + random(i, 3) * 0.2) * (random(i, 4) < 0.5 ? 1 : -1),
        phase: random(i, 5) * 2 * Math.PI,
      };
    }),
  );
  const meshes = flocks.map(([x, z, gulls], f) => {
    const mesh = createBird(Array(BIRDS).fill(!gulls));
    const { ground } = birds[f * BIRDS];
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, ground + HIGH / 2, z), WIDE + HIGH);
    return mesh;
  });
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const update = (seconds) => {
    birds.forEach((bird, i) => {
      const a = bird.phase + seconds * bird.speed;
      position.set(
        bird.x + bird.radius * Math.cos(a),
        bird.ground + bird.height + 4 * Math.sin(seconds + bird.phase),
        bird.z + bird.radius * Math.sin(a),
      );
      // Heading along the circle (its velocity is speed × (-sin a, cos a)).
      quaternion.setFromAxisAngle(
        up,
        Math.atan2(-Math.sin(a) * bird.speed, Math.cos(a) * bird.speed),
      );
      const mesh = meshes[Math.floor(i / BIRDS)];
      mesh.geometry.attributes.pose.setXY(i % BIRDS, 1, beat(1, seconds, bird.phase));
      scale.setScalar(boost(position) * SIZE);
      mesh.setMatrixAt(i % BIRDS, matrix.compose(position, quaternion, scale));
    });
    for (const mesh of meshes)
      mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.pose.needsUpdate = true;
  };
  return { meshes, update };
}
