// The Dev panel's "Axes" (src/dev.js): lines from the scene's origin along x and z to the area's
// edges and UP up y; over each end a tag as the Move tool's: the direction over the end's scene
// x, y, z.
import * as THREE from "three";
import { frameLines } from "./lines.js";

const HALF = 4000; // meters, half the area's side (tools/area.mjs)
const UP = 1000; // meters
const ENDS = [
  ["N", 0, 0, -HALF],
  ["S", 0, 0, HALF],
  ["E", HALF, 0, 0],
  ["W", -HALF, 0, 0],
  ["Up", 0, UP, 0],
];

// onScreen(point): { x, y, inside } (px), as in src/main.js. Gives show(on) and update(), which
// moves the tags to where the ends are now, after all that moves.
export function createAxes(scene, onScreen) {
  const lines = frameLines(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        ENDS.flatMap(([, ...at]) => [0, 0, 0, ...at]),
        3,
      ),
    ),
  );
  // In a layer of their own, as the names and the marks, so those off the screen are cut off.
  const layer = Object.assign(document.createElement("div"), { id: "axes", hidden: true });
  document.getElementById("badges").after(layer);
  const tags = ENDS.map(([direction, ...at]) => ({
    element: layer.appendChild(
      Object.assign(document.createElement("div"), {
        textContent: `${direction}\n${at.join(", ")}`,
      }),
    ),
    point: new THREE.Vector3(...at),
  }));
  return {
    show(on) {
      layer.hidden = !on;
      if (on) scene.add(lines);
      else lines.removeFromParent();
    },
    update() {
      if (layer.hidden) return;
      for (const { element, point } of tags) {
        const { x, y, inside } = onScreen(point);
        if (element.hidden === inside) element.hidden = !inside;
        if (inside) element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      }
    },
  };
}
