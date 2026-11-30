// The red obstruction lights on high buildings, warning aircraft, by night: medium ones blinking, all
// at once, low ones steady and smaller, as the official rules have it (src/obstacles-data.js).
import * as THREE from "three";
import { lampUniforms } from "./lamps.js";

const [SECONDS, ON, SOFT] = [3, 1, 0.1]; // a blink every SECONDS, ON of them, SOFT coming and going
// Of a steady and a blinking one's glow: meters in radius, and half screen heights at least.
const REACH = [5, 8];
const SMALLEST = [0.012, 0.018];

// The lights at these points, one mesh.
export function createBeacons(blinking, steady) {
  const points = [...blinking, ...steady];
  const CORNERS = [-1, -1, 1, -1, 1, 1, -1, 1];
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, size] of [
    ["position", points.flatMap((p) => [p, p, p, p].flat()), 3],
    ["corner", points.flatMap(() => CORNERS), 2],
    ["blinks", points.flatMap((_, k) => Array(4).fill(k < blinking.length ? 1 : 0)), 1],
  ])
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  geometry.setIndex(points.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((i) => 4 * k + i)));
  const f = (v) => v.toFixed(3);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...lampUniforms },
    vertexShader: /* glsl */ `
      attribute vec2 corner;
      attribute float blinks;
      uniform float lampTime, lampNight;
      varying vec2 vCorner;
      varying float vLit;
      void main() {
        float t = mod(lampTime, ${f(SECONDS)});
        float on = smoothstep(0.0, ${f(SOFT)}, t) * (1.0 - smoothstep(${f(ON)}, ${f(ON + SOFT)}, t));
        vLit = lampNight * mix(1.0, on, blinks);
        vCorner = corner;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        float least = mix(${f(SMALLEST[0])}, ${f(SMALLEST[1])}, blinks);
        float r = max(mix(${f(REACH[0])}, ${f(REACH[1])}, blinks), -seen.z * least / projectionMatrix[1][1]);
        // Nearer, so the roof does not cut it.
        seen.xyz *= 1.0 - min(0.5, 2.0 / max(length(seen.xyz), 0.001));
        seen.xy += corner * r;
        gl_Position = vLit > 0.0 ? projectionMatrix * seen : vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vCorner;
      varying float vLit;
      void main() {
        float off = length(vCorner), edge = max(0.0, 1.0 - off);
        // An opaque core, brightest in its middle, so it shows on what is bright, in a red glow
        // added onto what is behind.
        float core = 1.0 - smoothstep(0.2, 0.32, off);
        vec3 tint = mix(vec3(1.0, 0.01, 0.01), vec3(1.0, 0.2, 0.12), 1.0 - smoothstep(0.0, 0.2, off));
        gl_FragColor = vec4(1.5 * tint, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * max(core, edge * edge), core) * vLit;
      }`,
    transparent: true,
    premultipliedAlpha: true, // the core covers, the glow adds
    depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
}
