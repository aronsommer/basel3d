// What the animals (src/zoo.js, src/zookinds.js) are built of.
import * as THREE from "three";
import { part } from "./parts.js";

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// Parts marked with how they move (stride, drawn by createZoo): a leg [way, y, z, 0] swings about
// its hip at y, z, way ±1 (the diagonal pairs together), ±3 if tucked up into its hip while the
// animal is in the water at its place; a tail [2, y, z, axis] wags sideways about its base at y,
// z, axis the radians its turning axis is tilted from straight up towards ahead; a folded wing
// [±4, y, x, spread] beats about its shoulder at y, ±x, flying turned out spread radians and drawn
// out SPAN times, so also at rest if ±5.
export const mark = (stride, ...parts) => parts.map((p) => ((p.userData.stride = stride), p));
// Legs w thick and h long, from y at up to their hips, x either side and (four) z ahead and
// behind, or (two, z 0) under the middle; tucked up in the water if tucked. Each reaches w / 2
// above its hip into the body, so its top stays in it as it swings.
export const legs = (w, h, x, z, color, { at = 0, tucked = false } = {}) =>
  (z ? [-1, 1] : [1]).flatMap((sz) =>
    [-1, 1].flatMap((sx) =>
      mark(
        [sx * sz * (tucked ? 3 : 1), at + h, sz * z, 0],
        part(box(w, h + w / 2, w), color, [sx * x, at + (h + w / 2) / 2, sz * z]),
      ),
    ),
  );
// A tail of these parts, from its base at y, z (where it meets the body) out to its end.
export const tail = ([y, z], [ey, ez], ...parts) =>
  mark([2, y, z, Math.atan2(ey - y, z - ez)], ...parts);
export const BLACK = 0x161616;
export const WHITE = 0xf2f2f0;
export const ORANGE = 0xf08a1c;
// Two eyes, w wide and high and d deep, x to each side of the middle, at y, z.
export const eyes = (w, d, x, y, z, color = BLACK) =>
  [-1, 1].map((s) => part(box(w, w, d), color, [s * x, y, z]));
