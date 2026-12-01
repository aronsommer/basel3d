// The models of the vehicles of createMovers (src/main.js): tram and train cars and road vehicles.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HEAD, LEFT, RIGHT, TAIL, asLamp } from "./lamps.js";
import { part, profile } from "./parts.js";

// A part (src/parts.js) of a vehicle of createMovers with only: 1 for the first car of a vehicle
// only, 2 for the last one only, 3 and 4 the same for what is lit (untinted), 0 for every car,
// 5 for every car untinted, 6 as 0 for windows lit by night, 7 as 6 for the last one only,
// 8 as 0 for all but the first, 9 for the middle ones only; lamp: its kind (src/lamps.js), 0: none.
function piece(geometry, color, at, only = 0, lamp = 0) {
  const g = asLamp(part(geometry, color, at), lamp);
  const flags = new Float32Array(g.attributes.position.count).fill(only);
  g.setAttribute("only", new THREE.BufferAttribute(flags, 1));
  return g;
}
// A box from (x0, y0, z0) to (x1, y1, z1) as a piece, turned by tilt (radians) about the x axis
// through its center.
const block = (x0, y0, z0, x1, y1, z1, color, only, tilt = 0) =>
  piece(
    new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).rotateX(tilt),
    color,
    [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    only,
  );
// Lamps as a block: of a kind to the sides (in pairs, from x0 to x1 out) at z0 to z1, ahead or
// back. A turn signal's next to the head or tail light, outside it.
const pair = (kinds, x0, x1, y0, y1, z0, z1) =>
  [1, -1].map((s, k) =>
    piece(
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0),
      0xffffff,
      [(s * (x0 + x1)) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      z0 > 0 ? 3 : 4,
      kinds[k],
    ),
  );
const [HEADS, TAILS, BLINKERS] = [
  [HEAD, HEAD],
  [TAIL, TAIL],
  [LEFT, RIGHT], // left is +x
];
// A block from (ya, za) to (yb, zb), x0 to x1 wide and 0.012 thick.
function bar(x0, x1, ya, za, yb, zb, color, only) {
  const [y, z, l] = [(ya + yb) / 2, (za + zb) / 2, Math.hypot(yb - ya, zb - za) / 2];
  return block(
    x0,
    y - 0.006,
    z - l,
    x1,
    y + 0.006,
    z + l,
    color,
    only,
    Math.atan2(ya - yb, zb - za),
  );
}
// A side profile ([z, y] points) as a piece, width wide.
const outline = (points, width, color, only) =>
  piece(profile(points, width), color, [0, 0, 0], only);

const DARK = 0x2a2d30; // skirts, bogies, tires, pantographs
const GLASS = 0x1f2a30;
const LIGHT = 0xdadcd6; // roofs, tinted as the body; rims of lorries
const SILVER = 0xb8bcc2; // rims
export const BVB_GREEN = 0x00843d; // trams and buses

// The bellows from a car's front to the back of the one ahead, gap further on, half wide to either
// side: with ribs a little out of it.
const bellows = (half, low, high, gap, color = DARK, rib = 0x44484d) => [
  block(-half, low, 0.49, half, high, 0.51 + gap, color, 8),
  ...[0.2, 0.5, 0.8].map((f) =>
    block(
      -half - 0.05,
      low - 0.01,
      0.5 + gap * (f - 0.08),
      half + 0.05,
      high + 0.01,
      0.5 + gap * (f + 0.08),
      rib,
      8,
    ),
  ),
];

// A tram car of length and height 1 along +z, from 0.1 to 1.1 above the path (scaled per car),
// 2.3 m wide, after the Flexity of BVB and BLT: a dark skirt, the body with two windows and a door
// per side (each one block a little wider than the body, so it shows on both sides), bellows between
// the cars, a light roof with a box on it. The first car has a pantograph, a windscreen, headlights
// and a destination display, the last one a back window and tail lights, both turn signals.
export function tramCar() {
  const w = 1.15;
  return mergeGeometries([
    block(0.1 - w, 0.1, -0.48, w - 0.1, 0.2, 0.48, DARK),
    block(-w, 0.17, -0.5, w, 1.05, 0.5, 0xffffff),
    block(0.12 - w, 1.05, -0.5, w - 0.12, 1.1, 0.5, LIGHT),
    block(-0.6, 1.1, -0.3, 0.6, 1.16, 0.2, LIGHT),
    block(-w - 0.02, 0.55, -0.44, w + 0.02, 0.9, -0.1, GLASS, 6),
    block(-w - 0.02, 0.24, -0.06, w + 0.02, 0.9, 0.1, GLASS, 6),
    block(-w - 0.02, 0.55, 0.14, w + 0.02, 0.9, 0.44, GLASS, 6),
    block(0.15 - w, 0.5, 0.5, w - 0.15, 0.95, 0.505, GLASS, 1), // the windscreen
    block(0.15 - w, 0.5, -0.505, w - 0.15, 0.95, -0.5, GLASS, 7), // the back window
    ...bellows(w - 0.28, 0.22, 0.98, 0.6 / 8),
    bar(-0.3, 0.3, 1.16, -0.2, 1.3, -0.02, DARK, 1),
    bar(-0.3, 0.3, 1.3, -0.02, 1.42, -0.18, DARK, 1),
    block(-0.85, 1.42, -0.19, 0.85, 1.44, -0.17, DARK, 1),
    block(-0.6, 0.96, 0.5, 0.6, 1.02, 0.508, 0xffb000, 3),
    ...pair(HEADS, w - 0.48, w - 0.22, 0.28, 0.35, 0.5, 0.508),
    ...pair(BLINKERS, w - 0.22, w - 0.08, 0.28, 0.35, 0.5, 0.508),
    ...pair(TAILS, w - 0.48, w - 0.22, 0.28, 0.35, -0.508, -0.5),
    ...pair(BLINKERS, w - 0.22, w - 0.08, 0.28, 0.35, -0.508, -0.5),
  ]);
}

// Train cars as tramCar, 3 m wide, on bogies, with a light roof. The first car has a pantograph,
// a windscreen and the three headlights of Swiss trains, the last one tail lights. Coaches after the
// SBB: a window band, a red stripe below it between the doors, a door at each end per side, bellows
// between them, a back window; goods wagons: closed, with a sliding door per side.
export function trainCar(goods) {
  const w = 1.5;
  return mergeGeometries([
    ...[-1, 1].map((s) =>
      block(0.25 - w, 0.1, s * 0.36 - 0.06, w - 0.25, 0.2, s * 0.36 + 0.06, DARK),
    ),
    block(-w, 0.17, -0.5, w, 1.03, 0.5, 0xffffff),
    block(0.15 - w, 1.03, -0.5, w - 0.15, 1.1, 0.5, LIGHT),
    block(0.4 - w, 0.3, 0.5, w - 0.4, 0.95, 0.505, GLASS, 1), // the windscreen
    ...(goods
      ? [block(-w - 0.02, 0.25, -0.12, w + 0.02, 0.95, 0.12, LIGHT)]
      : [
          block(0.4 - w, 0.3, -0.505, w - 0.4, 0.95, -0.5, GLASS, 2),
          ...bellows(w - 0.45, 0.24, 0.95, 1 / 25),
          block(-w - 0.02, 0.55, -0.41, w + 0.02, 0.82, 0.41, GLASS, 6),
          block(-w - 0.02, 0.45, -0.425, w + 0.02, 0.5, 0.425, 0xc8102e), // between the doors
          ...[-1, 1].map((s) =>
            block(-w - 0.02, 0.24, s * 0.45 - 0.025, w + 0.02, 0.82, s * 0.45 + 0.025, GLASS, 6),
          ),
        ]),
    block(-0.5, 1.1, 0.25, 0.5, 1.14, 0.38, DARK, 1),
    bar(-0.35, 0.35, 1.14, 0.27, 1.26, 0.33, DARK, 1),
    bar(-0.35, 0.35, 1.26, 0.33, 1.36, 0.28, DARK, 1),
    block(-0.9, 1.36, 0.275, 0.9, 1.375, 0.285, DARK, 1),
    piece(new THREE.BoxGeometry(0.24, 0.04, 0.006), 0xffffff, [0, 0.98, 0.503], 3, HEAD),
    ...pair(HEADS, w - 0.47, w - 0.23, 0.28, 0.33, 0.5, 0.506),
    ...pair(TAILS, w - 0.47, w - 0.23, 0.28, 0.33, -0.506, -0.5),
  ]);
}

// Road vehicles in meters along +z, length long and centered on z = 0, on the path: wheels with
// rims of the given color (both untinted) on the given axles (z), head and tail lights at the
// given heights, turn signals outside them.
function road(length, width, wheel, rim, axles, [head, tail], parts) {
  const [l, w] = [length / 2, width / 2];
  const axle = (radius, long) =>
    new THREE.CylinderGeometry(radius, radius, long, 6).rotateZ(Math.PI / 2);
  const [tire, hub] = [axle(wheel, width + 0.04), axle(wheel * 0.6, width + 0.06)];
  return mergeGeometries([
    ...parts,
    ...axles.flatMap((z) => [
      piece(tire, DARK, [0, wheel, z], 5),
      piece(hub, rim, [0, wheel, z], 5),
    ]),
    ...pair(HEADS, w - 0.55, w - 0.2, head, head + 0.1, l, l + 0.02),
    ...pair(BLINKERS, w - 0.2, w - 0.06, head, head + 0.1, l, l + 0.02),
    ...pair(TAILS, w - 0.55, w - 0.2, tail, tail + 0.1, -l - 0.02, -l),
    ...pair(BLINKERS, w - 0.2, w - 0.06, tail, tail + 0.1, -l - 0.02, -l),
  ]).scale(1, 1, 1 / length); // as long as the vehicle (src/movers.js)
}
// Each: its share of all road vehicles, its length (meters), its colors and its shape; its glass
// untinted.
export const ROAD = [
  // A car with a glass cabin under a roof.
  {
    share: 0.44,
    length: 4.4,
    colors: [0xe32b2b, 0x2f6db5, 0xf2c400, 0x3b9c4a, 0xf28c28, 0x18a5b5, 0xd6408f, 0xf2f2f0],
    shape: () =>
      road(
        4.4,
        1.8,
        0.32,
        SILVER,
        [1.35, -1.35],
        [0.62, 0.7],
        [
          outline(
            [
              [-2.2, 0.3],
              [2.2, 0.3],
              [2.2, 0.75],
              [1.2, 0.92],
              [-1.9, 0.95],
              [-2.2, 0.85],
            ],
            1.8,
            0xffffff,
          ),
          outline(
            [
              [-1.75, 0.93],
              [1.15, 0.91],
              [0.4, 1.42],
              [-1.2, 1.42],
            ],
            1.6,
            GLASS,
            5,
          ),
          block(-0.78, 1.42, -1.2, 0.78, 1.47, 0.4, 0xffffff),
        ],
      ),
  },
  // An SUV, higher and square.
  {
    share: 0.2,
    length: 4.7,
    colors: [0x464a51, 0xb8bcc2, 0xf2f2f0, 0x2f6db5, 0x7a1e24, 0x3b5a3a],
    shape: () =>
      road(
        4.7,
        1.9,
        0.38,
        0xd0d3d8,
        [1.45, -1.45],
        [0.8, 0.85],
        [
          outline(
            [
              [-2.35, 0.4],
              [2.35, 0.4],
              [2.35, 0.95],
              [1.5, 1.1],
              [-2.35, 1.12],
            ],
            1.9,
            0xffffff,
          ),
          outline(
            [
              [-2.25, 1.1],
              [1.45, 1.1],
              [0.8, 1.7],
              [-2.2, 1.72],
            ],
            1.74,
            GLASS,
            5,
          ),
          block(-0.88, 1.7, -2.22, 0.88, 1.78, 0.78, 0xffffff),
        ],
      ),
  },
  // A sports car, low and wedged, with a lip on the tail.
  {
    share: 0.08,
    length: 4.4,
    colors: [0xe32b2b, 0xf2c400, 0xf28c28, 0x18a5b5],
    shape: () =>
      road(
        4.4,
        1.9,
        0.33,
        0x55585d,
        [1.35, -1.35],
        [0.45, 0.6],
        [
          outline(
            [
              [-2.2, 0.25],
              [2.2, 0.25],
              [2.2, 0.55],
              [0.9, 0.78],
              [-1.9, 0.85],
              [-2.2, 0.8],
            ],
            1.9,
            0xffffff,
          ),
          outline(
            [
              [-1.4, 0.82],
              [0.85, 0.78],
              [0, 1.18],
              [-0.9, 1.18],
            ],
            1.5,
            GLASS,
            5,
          ),
          block(-0.72, 1.18, -0.9, 0.72, 1.22, 0, 0xffffff),
          block(-0.85, 0.84, -2.2, 0.85, 0.95, -1.95, DARK),
        ],
      ),
  },
  // A van: one box, windows all round.
  {
    share: 0.12,
    length: 5.2,
    colors: [0xf2f2f0, 0xb8bcc2, 0x2f6db5, 0xe32b2b],
    shape: () =>
      road(
        5.2,
        2,
        0.34,
        SILVER,
        [1.75, -1.75],
        [0.8, 0.9],
        [
          outline(
            [
              [-2.6, 0.35],
              [2.6, 0.35],
              [2.6, 0.95],
              [2, 1.2],
              [-2.6, 1.2],
            ],
            2,
            0xffffff,
          ),
          outline(
            [
              [-2.55, 1.2],
              [2, 1.2],
              [1.74, 1.65],
              [-2.55, 1.65],
            ],
            1.96,
            GLASS,
            5,
          ),
          outline(
            [
              [-2.6, 1.65],
              [1.74, 1.65],
              [1.4, 2.25],
              [-2.6, 2.25],
            ],
            2,
            0xffffff,
          ),
        ],
      ),
  },
  // A lorry: a cab before a box.
  {
    share: 0.08,
    length: 8.5,
    colors: [0xf2f2f0, 0x2f6db5, 0xc8102e, 0xe0b52b],
    shape: () =>
      road(
        8.5,
        2.5,
        0.5,
        LIGHT,
        [3.2, -2.8],
        [0.68, 0.8], // in the bumper
        [
          block(-1, 0.45, -4.25, 1, 0.75, 4.15, DARK),
          outline(
            [
              [2.4, 0.6],
              [4.15, 0.6],
              [4.15, 2.8],
              [4, 3],
              [2.4, 3],
            ],
            2.4,
            0xffffff,
          ),
          block(-1.1, 1.75, 4.14, 1.1, 2.6, 4.17, GLASS, 5),
          block(-1.22, 1.8, 3, 1.22, 2.6, 4, GLASS, 5),
          block(-1.2, 0.55, 4.15, 1.2, 0.85, 4.25, DARK),
          block(-1.25, 0.75, -4.25, 1.25, 3.5, 2.3, 0xffffff),
        ],
      ),
  },
  // A tipper on a building site: a cab before an open bed of gravel.
  {
    share: 0.04,
    length: 8,
    colors: [0xf28c28, 0xf2c400],
    shape: () =>
      road(
        8,
        2.5,
        0.5,
        LIGHT,
        [2.9, -2.4],
        [0.68, 0.8], // in the bumper
        [
          block(-1, 0.45, -4, 1, 0.75, 3.9, DARK),
          outline(
            [
              [2.2, 0.6],
              [3.9, 0.6],
              [3.9, 2.7],
              [3.75, 2.9],
              [2.2, 2.9],
            ],
            2.4,
            0xffffff,
          ),
          block(-1.1, 1.7, 3.89, 1.1, 2.5, 3.92, GLASS, 5),
          block(-1.22, 1.75, 2.8, 1.22, 2.5, 3.75, GLASS, 5),
          block(-1.2, 0.55, 3.9, 1.2, 0.85, 4, DARK),
          block(-1.25, 0.75, -4, 1.25, 1, 2, 0xffffff),
          ...[-1, 1].map((s) => block(s * 1.25 - 0.08, 1, -4, s * 1.25 + 0.08, 2.1, 2, 0xffffff)),
          ...[-4, 1.85].map((z) => block(-1.25, 1, z, 1.25, 2.1, z + 0.15, 0xffffff)),
          block(-1.17, 1, -3.85, 1.17, 1.8, 1.85, 0x8a7a66),
        ],
      ),
  },
  // A bus, as the double-articulated one but in one part.
  { share: 0.04, length: 12, colors: [0xffffff], shape: bus },
];

// Half a bus's width and its wheels' radius, in meters.
const [BUS_HALF, BUS_WHEEL] = [1.275, 0.48];
const WHITE = 0xf4f4f2;
// Of a bus's car length long, at z meters from its middle, of the cars only: a pair of wheels.
function busAxle(z, length, only) {
  const disc = (r, wide, color) =>
    piece(
      new THREE.CylinderGeometry(r, r, wide, 10).rotateZ(Math.PI / 2).scale(1, 1, 1 / length),
      color,
      [0, BUS_WHEEL, z / length],
      only,
    );
  return [disc(BUS_WHEEL, 2 * BUS_HALF + 0.04, DARK), disc(0.28, 2 * BUS_HALF + 0.06, SILVER)];
}
// A door on the right, down to the skirt.
const busDoor = (z, length, only) =>
  block(
    -BUS_HALF - 0.015,
    0.42,
    (z - 0.6) / length,
    0.1 - BUS_HALF,
    2.4,
    (z + 0.6) / length,
    0x1e2429,
    only,
  );
// The same framed in white.
function framedDoor(z, length, only) {
  const bar = (y, z0, z1) =>
    block(-BUS_HALF - 0.03, y, (z + z0) / length, -BUS_HALF, 2.48, (z + z1) / length, WHITE, only);
  return [
    busDoor(z, length, only),
    bar(0.42, -0.68, -0.6),
    bar(0.42, 0.6, 0.68),
    bar(2.4, -0.6, 0.6),
  ];
}
// The first car's display on the right, from z meters on.
const busSign = (z, length) =>
  block(-BUS_HALF - 0.015, 2.28, z / length, -BUS_HALF, 2.48, (z + 0.4) / length, 0xff8a10, 3);
// A bus's cars in meters but length 1 along +z, untinted, the first and the last this long: green
// above and below a black window band with a white line under it; the first with a black rounded
// front framed in white, its line's display there; the last with a back window.
function busBody(first, last) {
  const [w, BLACK] = [BUS_HALF, 0x14181c];
  const nose = (meters) => 0.5 + meters / first;
  const tail = -0.5 - 0.028 / last;
  return [
    block(0.1 - w, 0.22, -0.49, w - 0.1, 0.4, 0.49, DARK),
    block(-w, 0.35, -0.5, w, 1.15, 0.5, BVB_GREEN),
    block(-w, 1.15, -0.5, w, 2.6, 0.5, BLACK),
    block(-w - 0.01, 1.13, -0.5, w + 0.01, 1.21, 0.5, WHITE),
    block(-w, 2.6, -0.5, w, 2.95, 0.5, BVB_GREEN),
    block(0.15 - w, 2.95, -0.5, w - 0.15, 3.12, 0.5, BVB_GREEN),
    block(0.5 - w, 3.12, -0.35, w - 0.5, 3.28, 0.35, 0x006f33),
    // The front.
    block(0.06 - w, 0.35, 0.5, w - 0.06, 1.05, nose(0.28), BVB_GREEN, 1),
    block(0.04 - w, 1.05, 0.5, w - 0.04, 2.98, nose(0.22), BLACK, 1),
    block(0.25 - w, 2.6, 0.5, w - 0.25, 3.1, nose(0.1), BLACK, 1),
    ...[-1, 1].map((s) =>
      block(s * (w - 0.09) - 0.035, 1.05, 0.5, s * (w - 0.09) + 0.035, 2.9, nose(0.235), WHITE, 1),
    ),
    block(0.12 - w, 1.03, 0.5, w - 0.12, 1.1, nose(0.3), WHITE, 1),
    block(-0.95, 2.48, 0.5, 0.95, 2.8, nose(0.235), 0xff8a10, 3), // its display
    ...pair(HEADS, w - 0.68, w - 0.26, 0.62, 0.74, nose(0.28), nose(0.3)),
    ...pair(BLINKERS, w - 0.26, w - 0.1, 0.62, 0.74, nose(0.28), nose(0.3)),
    // The back.
    block(0.15 - w, 1.2, tail, w - 0.15, 2.5, -0.5, GLASS, 2),
    ...pair(TAILS, w - 0.46, w - 0.24, 0.7, 0.95, tail, -0.5),
    ...pair(BLINKERS, w - 0.24, w - 0.1, 0.7, 0.95, tail, -0.5),
  ];
}
// The bus in one part: 12 m long with its front (0.3 m).
function bus() {
  const [length, w] = [11.7, BUS_HALF];
  return mergeGeometries([
    ...busBody(length, length),
    ...[3.95, -2.75].flatMap((z) => busAxle(z, length, 0)),
    busSign(4, length),
    busDoor(5.05, length, 0),
    ...[-0.9, -4].flatMap((z) => framedDoor(z, length, 0)),
    block(-w, 1.1, -5.86 / length, w, 1.21, -5.8 / length, BVB_GREEN), // over the white line's end
  ])
    .translate(0, 0, -0.15 / length)
    .scale(1, 1, length / 12);
}

// The double-articulated bus of line 50: its cars' lengths and the gaps between them, in meters.
export const BUS = { lengths: [9.8, 5.6, 5.6], gap: 1.5 };
// Its cars (busBody), gray bellows between; the first with two axles, the others with one each.
export function doubleBus() {
  const [first, rest] = BUS.lengths;
  return mergeGeometries([
    ...busBody(first, rest),
    ...[3, -3.4].flatMap((z) => busAxle(z, first, 1)),
    busDoor(4.1, first, 1),
    ...framedDoor(0.6, first, 1),
    busSign(3.4, first),
    // The middle one, the last one.
    ...busAxle(-1.5, rest, 9),
    ...framedDoor(0.6, rest, 9),
    ...busAxle(0.2, rest, 2),
    ...framedDoor(1.8, rest, 2),
    ...bellows(BUS_HALF - 0.04, 0.4, 2.98, BUS.gap / rest, 0x9a9ea3, 0x84898f),
  ]);
}
