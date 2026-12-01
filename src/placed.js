// Applies the Transform tool's changes (src/placement-data.js) to the places of src/catalog.js and
// src/museum.js, so all that uses a place has it where its figure is.
import { fromWGS84, toWGS84 } from "./geo.js";
import PLACEMENTS from "./placement-data.js";

const figures = new WeakMap(); // place → its figure's from, moved and size
export const figureOf = (place) => figures.get(place) ?? { size: 1 };

// place: { x, z, heading }, of the kind id with the plate number; how: the kind's fixed (it stays at
// its place, the figure moved as a whole), ground (it is made at its place, turned by its turn and
// heading) and sized (by its scale), else made at its place, the figure turned as a whole.
export function applyMoves(id, place, number, { fixed, ground, sized }) {
  if (place.x === undefined) return place;
  const from = toWGS84(place.x, place.z).map((v) => +v.toFixed(6));
  const moved = PLACEMENTS.find((e) => e.figure === id && e.to && `${e.from}` === `${from}`);
  const size = PLACEMENTS.find((e) => e.figure === number && !e.to)?.size ?? 1;
  figures.set(place, { from, moved, size, number });
  if (moved && !fixed) [place.x, place.z] = fromWGS84(...moved.to);
  if (moved && ground) {
    place.turn = moved.heading - (place.heading ?? 0);
    place.heading = moved.heading;
  }
  if (sized) place.scale = size;
  return place;
}
