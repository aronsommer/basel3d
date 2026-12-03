import * as THREE from "three";
import { DAY } from "./daylight.js";
import { BLUE } from "./lines.js";

// The color of what can be clicked, under the mouse.
export const HIGHLIGHT = new THREE.Color(BLUE);

// By day: the light on a surface with the (world) normal n, as DAY's lights give it.
const vec = ({ r, g, b }) => `vec3(${[r, g, b].map((v) => v.toFixed(4))})`;
const strong = ([color, strength]) => vec(new THREE.Color(color).multiplyScalar(strength));
const [sun, sunlight, way] = DAY.light;
const [above, below, skylight] = DAY.sky;
const toSun = new THREE.Vector3(...way).normalize();
const DAYLIGHT = `(mix(${strong([below, skylight])}, ${strong([above, skylight])}, 0.5 * n.y + 0.5)
  + ${strong([sun, sunlight])} * max(dot(n, ${vec({ r: toSun.x, g: toSun.y, b: toSun.z })}), 0.0))`;

// Makes a shader show color (HIGHLIGHT unless given) instead of all colors (vertex and instance
// ones too) where the vertex shader condition `when` holds; a Lambert one shaded as by day, also by
// night; `declare` declares what it uses.
export function highlightShader(shader, when, declare, color = HIGHLIGHT) {
  shader.uniforms.highlightColor = { value: color };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${declare}\nvarying float vHighlight;`)
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\nvHighlight = ${when} ? 1.0 : 0.0;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nuniform vec3 highlightColor;\nvarying float vHighlight;",
    )
    .replace(
      "#include <color_fragment>",
      "#include <color_fragment>\nif (vHighlight > 0.5) diffuseColor.rgb = highlightColor;",
    )
    .replace(
      "#include <opaque_fragment>",
      `#ifdef LAMBERT
      if (vHighlight > 0.5) {
        vec3 n = inverseTransformDirection(normal, viewMatrix);
        outgoingLight = highlightColor * RECIPROCAL_PI * ${DAYLIGHT};
      }
      #endif
      #include <opaque_fragment>`,
    );
}
