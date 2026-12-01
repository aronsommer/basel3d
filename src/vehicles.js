// The models of the vehicles of createMovers (src/main.js): tram and train cars and road vehicles.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HEAD, LEFT, RIGHT, TAIL, asLamp } from "./lamps.js";
import { part, profile } from "./parts.js";

// A part (src/parts.js) of a vehicle of createMovers with only: 1 for the first car of a vehicle
// only, 2 for the last one only, 3 and 4 the same for what is lit (untinted), 0 for every car,
// 5 for every car untinted, 6 as 0 for windows lit by night, 8 as 0 for all but the first, 9 for
// the middle ones only, SIGN and more: a stroke of the line's number (digits); lamp: its kind
// (src/lamps.js), 0: none.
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
const LIGHT = 0xdadcd6; // rims of lorries
const SILVER = 0xb8bcc2; // rims
const [BLACK, WHITE, AMBER] = [0x14181c, 0xf4f4f2, 0xff8a10]; // AMBER: displays
// How the trams and buses of BVB and BLT are painted: their body, the line under the windows, the
// frames of the windscreen and the doors.
const BVB = { body: 0x00843d, under: WHITE, frame: WHITE };
const BLT = { body: 0xffd503, under: 0xd0202e, frame: 0xffd503 };

// The bellows from a car's front to the back of the one ahead, gap further on, half wide to either
// side: with ribs a little out of it.
const bellows = (half, low, high, gap) => [
  block(-half, low, 0.49, half, high, 0.51 + gap, 0x9a9ea3, 8),
  ...[0.2, 0.5, 0.8].map((f) =>
    block(
      -half - 0.05,
      low - 0.01,
      0.5 + gap * (f - 0.08),
      half + 0.05,
      high + 0.01,
      0.5 + gap * (f + 0.08),
      0x84898f,
      8,
    ),
  ),
];

// A car's body in layers one on the other, [bottom, top, color], but at its ends, which are plain
// (ends), so nothing but the bellows is between the cars.
const END = 0.497;
const layers = (w, list) => list.map(([y0, y1, color]) => block(-w, y0, -END, w, y1, END, color));
const ends = (w, y0, y1, color) => [
  block(-w, y0, -0.5, w, y1, -END, color),
  block(-w, y0, END, w, y1, 0.5, color),
];
// The shape trams and buses share, in meters but length 1 along +z, half w wide, levels from the
// bottom up: the body's bottom, its windows' bottom and top, the roof's edge and top.
// The sides: a dark skirt, a black window band with a line under it, a roof with a darker box.
function hull(w, [low, belt, high, edge, top], { body, under }) {
  const box = new THREE.Color(body).multiplyScalar(0.7);
  const [under0, under1] = [belt - 0.02, belt + 0.06];
  return [
    block(0.1 - w, low - 0.13, -0.49, w - 0.1, low + 0.05, 0.49, DARK),
    ...layers(w, [
      [low, under0, body],
      [under0, under1, under],
      [under1, high, BLACK],
      [high, edge, body],
    ]),
    ...ends(w, low, edge, body),
    block(0.15 - w, edge, -0.5, w - 0.15, top, 0.5, body),
    block(0.5 - w, top, -0.35, w - 0.5, top + 0.16, 0.35, box),
  ];
}
// Half the width of a display at the front or back, in meters; all are 0.33 m high.
const DISPLAY = 0.8;
// The strokes of a line's number, as signOf's bits: one digit in the middle, then the left and the
// right one of two; each its top, upper right, lower right, bottom, lower left, upper left, middle;
// last of all BLANK, the display without a number. at(x, y, width, height, only): a stroke's piece,
// x and y from the number's middle, high meters; only: 1 on the first car, 2 on the last one.
export const [SIGN, STROKES] = [10, 22];
const BLANK = 21;
const strokeOn = (only, k) => (only === 2 ? SIGN + STROKES : SIGN) + k;
function digits(high, only, at) {
  const [wide, t] = [0.56 * high, 0.16 * high];
  const [x, y] = [(wide - t) / 2, (high - t) / 2];
  const strokes = [
    [0, y, wide, t],
    [x, y / 2, t, high / 2],
    [x, -y / 2, t, high / 2],
    [0, -y, wide, t],
    [-x, -y / 2, t, high / 2],
    [-x, y / 2, t, high / 2],
    [0, 0, wide, t],
  ];
  return [0, -0.42 * high, 0.42 * high].flatMap((middle, d) =>
    strokes.map(([sx, sy, sw, sh], k) => at(middle + sx, sy, sw, sh, strokeOn(only, 7 * d + k))),
  );
}
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
// Which strokes (digits) show a line's number, of one or two digits; for any other the blank
// display.
export function signOf(ref) {
  if (!/^\d\d?$/.test(ref)) return 1 << BLANK;
  const [a, b] = [...ref].map((digit) => DIGITS[digit]);
  return b === undefined ? a : (a << 7) | (b << 14);
}
// The flat front of the first car (only 1) or back of the last one (2), length long: a black
// windscreen in a frame, a line under it, a display: orange, or the line's number in orange if it
// has one (numbered).
function face(w, length, [, belt, , edge], { under, frame }, numbered, only = 1) {
  const [sill, up] = [belt - 0.1, edge - 0.05];
  const plate = (x0, y0, x1, y1, out, color, shown = only) =>
    block(x0, y0, 0.5, x1, y1, 0.5 + out / length, color, shown);
  const parts = [
    plate(0.17 - w, sill, w - 0.17, up, 0.04, BLACK),
    plate(0.1 - w, sill, 0.17 - w, up, 0.08, frame),
    plate(w - 0.17, sill, w - 0.1, up, 0.08, frame),
    plate(0.1 - w, sill - 0.08, w - 0.1, sill, 0.08, under),
    plate(
      ...[-DISPLAY, up - 0.45, DISPLAY, up - 0.12, 0.08, AMBER],
      numbered ? strokeOn(only, BLANK) : only + 2,
    ),
    ...(numbered
      ? digits(0.36, only, (x, y, wide, high, stroke) =>
          piece(
            new THREE.PlaneGeometry(wide, high),
            AMBER,
            [x, up - 0.285 + y, 0.5 + 0.08 / length],
            stroke,
          ),
        )
      : []),
  ];
  return only === 2 ? parts.map((g) => g.rotateY(Math.PI)) : parts;
}
// A front's lamps: head lights, turn signals.
function frontLamps(w, length, [low]) {
  const at = [low + 0.27, low + 0.39, 0.5, 0.5 + 0.04 / length];
  return [...pair(HEADS, w - 0.68, w - 0.26, ...at), ...pair(BLINKERS, w - 0.26, w - 0.1, ...at)];
}
// A back's lamps: tail lights, turn signals.
function backLamps(w, length, [low]) {
  const at = [low + 0.35, low + 0.6, -0.5 - 0.06 / length, -0.5];
  return [...pair(TAILS, w - 0.46, w - 0.24, ...at), ...pair(BLINKERS, w - 0.24, w - 0.1, ...at)];
}
// A door on the right at z meters from the middle of a car, length long, from low up to 2.4 m, of
// the cars only; in a frame of this color, if any.
function door(w, z, length, low, only, frame) {
  const plank = (x, y0, y1, z0, z1, color) =>
    block(-w - 0.03, y0, (z + z0) / length, x, y1, (z + z1) / length, color, only);
  return [
    plank(0.1 - w, low, 2.4, -0.6, 0.6, 0x1e2429),
    ...(frame === undefined
      ? []
      : [
          plank(-w, low, 2.48, -0.68, -0.6, frame),
          plank(-w, low, 2.48, 0.6, 0.68, frame),
          plank(-w, 2.4, 2.48, -0.6, 0.6, frame),
        ]),
  ];
}

// A tram's cars of length and height 1 along +z, from 0.1 to 1.1 above the path (scaled per car,
// 8 m and times 3), 2.3 m wide, untinted: the shape above with windows lit by night, a framed door
// in the middle of each car and at the front of the first, bellows, a pantograph on the first.
function tramCar(paint) {
  const [w, length, levels] = [1.15, 8, [0.43, 1.35, 2.65, 3.1, 3.3]];
  return mergeGeometries([
    ...[
      ...hull(w, levels, paint),
      ...face(w, length, levels, paint, true),
      ...face(w, length, levels, paint, true, 2),
      ...frontLamps(w, length, levels),
      ...backLamps(w, length, levels),
      ...[-0.46, -0.1, 0.11].map((z, k) =>
        block(-w - 0.02, 1.47, z, w + 0.02, 2.55, z + [0.35, 0.2, 0.35][k], BLACK, 6),
      ),
      ...door(w, 0, length, 0.5, 0, paint.frame),
      ...door(w, 2.9, length, 0.5, 1, paint.frame),
      ...bellows(w - 0.1, 0.5, 3.05, 0.6 / length),
    ].map((part) => part.scale(1, 1 / 3, 1)),
    bar(-0.3, 0.3, 1.15, -0.2, 1.3, -0.02, DARK, 1),
    bar(-0.3, 0.3, 1.3, -0.02, 1.42, -0.18, DARK, 1),
    block(-0.85, 1.42, -0.19, 0.85, 1.44, -0.17, DARK, 1),
  ]);
}
// BVB's and BLT's.
export const trams = () => [BVB, BLT].map(tramCar);

// The trains' cars, as the trams', 3 m wide.
const [RED, OFF_WHITE, ROOF] = [0xd8141e, 0xf2f2f0, 0x4a4d52];
const TRAIN_HALF = 1.5;
// Bogies at both ends of each car.
const bogies = () =>
  [-0.36, 0.36].map((z) =>
    block(0.25 - TRAIN_HALF, 0.25, z - 0.06, TRAIN_HALF - 0.25, 0.9, z + 0.06, DARK),
  );
// A pantograph on the first car, from 1.1 of its height up.
const pantograph = () => [
  block(-0.5, 1.1, 0.25, 0.5, 1.14, 0.38, DARK, 1),
  bar(-0.35, 0.35, 1.14, 0.27, 1.26, 0.33, DARK, 1),
  bar(-0.35, 0.35, 1.26, 0.33, 1.36, 0.28, DARK, 1),
  block(-0.9, 1.36, 0.275, 0.9, 1.375, 0.285, DARK, 1),
];
// The headlights of the first car, length long, and the last one's tail lights, reach beyond the
// cars' ends, all in meters.
function trainLamps(length, low, reach) {
  const [w, z] = [TRAIN_HALF, 0.5 + reach / length];
  const at = [low, low + 0.2];
  return [
    ...pair(HEADS, w - 0.6, w - 0.25, ...at, z, z + 0.04 / length),
    ...pair(TAILS, w - 0.6, w - 0.25, ...at, -z - 0.04 / length, -z),
  ];
}
// The S-Bahn's cars, white: a dark skirt, a black window band lit by night, two red doors per side,
// a red line below the roof; at both ends a cab.
function railcar({ length, height }) {
  const w = TRAIN_HALF;
  const [low, edge, top] = [0.5, 3.4, 3.95];
  const along = (out, z0, z1, y0, y1, color, only) =>
    block(-w - out, y0, z0 / length, w + out, y1, z1 / length, color, only);
  // Of the nose a slice, wide at the top and narrower by the share narrow at the bottom, its
  // outline in meters from the car's end.
  const slice = (points, wide, color, only, narrow = 0) => {
    const g = outline(
      points.map(([z, y]) => [0.5 + z / length, y]),
      wide,
      color,
      only,
    );
    const ys = points.map(([, y]) => y);
    const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
    const { position } = g.attributes;
    for (let i = 0; i < position.count; i++)
      position.setX(i, position.getX(i) * (1 - (narrow * (y1 - position.getY(i))) / (y1 - y0)));
    return g;
  };
  // A white sloping nose on a dark bumper; on it, red round the windscreen, and the windscreen,
  // both narrowing downwards, with a display; a black edge of the roof; a slanted side window.
  const cab = (only) => [
    block(-w - 0.02, low - 0.05, END, w + 0.02, 0.9, 0.5 + 0.6 / length, DARK, only),
    slice(
      [
        [0, 0.9],
        [0.7, 0.9],
        [0.7, 1.55],
        [0.1, edge],
        [0, edge],
      ],
      2 * w,
      OFF_WHITE,
      only,
    ),
    slice(
      [
        [0, 1.1],
        [0.75, 1.1],
        [0.75, 1.55],
        [0.15, edge + 0.02],
        [0, edge + 0.02],
      ],
      2 * w - 0.3,
      RED,
      only,
      0.25,
    ),
    slice(
      [
        [0, 1.75],
        [0.73, 1.75],
        [0.23, 3.3],
        [0, 3.3],
      ],
      2 * w - 0.6,
      BLACK,
      only,
      0.3,
    ),
    slice(
      [
        [0, edge],
        [0.13, edge],
        [0, top - 0.1],
      ],
      2 * w - 0.5,
      BLACK,
      only,
    ),
    slice(
      [
        [-1.9, 1.7],
        [-0.1, 1.7],
        [-0.6, 2.75],
        [-1.9, 2.75],
      ],
      2 * w + 0.08,
      BLACK,
      only,
    ),
    block(-DISPLAY, 2.92, 0.5, DISPLAY, 3.25, 0.5 + 0.39 / length, AMBER, only + 2),
  ];
  return mergeGeometries([
    ...[
      ...bogies(),
      block(0.15 - w, low - 0.2, -0.28, w - 0.15, low, 0.28, DARK),
      ...layers(w, [
        [low, low + 0.4, DARK],
        [low + 0.4, edge - 0.25, OFF_WHITE],
        [edge - 0.25, edge, RED],
      ]),
      ...ends(w, low, edge, OFF_WHITE),
      block(0.15 - w, edge, -0.5, w - 0.15, top, 0.5, ROOF),
      ...[
        [-6.6, -3.75],
        [-2.25, 2.25],
        [3.75, 6.6],
      ].map(([z0, z1]) => along(0.04, z0, z1, 1.5, 2.7, BLACK, 6)),
      ...[-3, 3].flatMap((z) => [
        along(0.04, z - 0.75, z - 0.45, low + 0.1, 2.8, RED),
        along(0.04, z + 0.45, z + 0.75, low + 0.1, 2.8, RED),
        along(0.04, z - 0.45, z + 0.45, low + 0.1, 1.2, RED),
        along(0.04, z - 0.45, z + 0.45, 1.2, 2.5, BLACK),
        along(0.04, z - 0.45, z + 0.45, 2.5, 2.8, RED),
      ]),
      ...cab(1),
      ...cab(2).map((g) => g.rotateY(Math.PI)),
      ...trainLamps(length, 1.2, 0.77),
      ...bellows(w - 0.45, 0.9, edge - 0.3, 1 / length),
    ].map((g) => g.scale(1, 1 / height, 1)),
    ...pantograph(),
  ]);
}
// "cargo" in strokes: [left, bottom, right, top], a stroke 1 wide, the letters 5 high.
const CARGO = [
  [
    [0, 0, 1, 5],
    [1, 4, 4, 5],
    [1, 0, 4, 1],
  ],
  [
    [0, 4, 3, 5],
    [3, 0, 4, 5],
    [1, 2, 3, 3],
    [1, 0, 3, 1],
    [0, 0, 1, 3],
  ],
  [
    [0, 0, 1, 5],
    [1, 4, 4, 5],
  ],
  [
    [0, 0, 1, 5],
    [1, 4, 3, 5],
    [1, 0, 3, 1],
    [3, -2, 4, 5],
    [0, -2, 3, -1],
  ],
  [
    [0, 0, 1, 5],
    [3, 0, 4, 5],
    [1, 4, 3, 5],
    [1, 0, 3, 1],
  ],
].flatMap((strokes, k) =>
  strokes.map(([x0, y0, x1, y1]) => [x0 + 5 * k - 12, y0, x1 + 5 * k - 12, y1]),
);
// On both sides of the freight train's engine, length long.
function cargo(length) {
  const unit = 0.17; // meters
  return [-1, 1].flatMap((s) =>
    CARGO.map(([x0, y0, x1, y1]) =>
      piece(
        new THREE.PlaneGeometry(((x1 - x0) * unit) / length, (y1 - y0) * unit).rotateY(
          (s * Math.PI) / 2,
        ),
        WHITE,
        [
          s * (TRAIN_HALF + 0.04),
          1.57 + ((y0 + y1) / 2) * unit,
          (-s * (x0 + x1) * unit) / 2 / length,
        ],
        1,
      ),
    ),
  );
}
// The Swiss coat of arms on the front of the freight train's engine, length long.
function arms(length) {
  // Each shield's corners from its middle, in meters, times size.
  const shield = (size) =>
    new THREE.ShapeGeometry(
      new THREE.Shape(
        [
          [-0.28, 0.3],
          [-0.28, -0.08],
          [0, -0.32],
          [0.28, -0.08],
          [0.28, 0.3],
        ].map(([x, y]) => new THREE.Vector2(x * size, y * size)),
      ),
    );
  const on = (geometry, color, out) => piece(geometry, color, [0, 1.7, 0.5 + out / length], 1);
  return [
    on(shield(1), WHITE, 0.04),
    on(shield(0.8), RED, 0.08),
    on(new THREE.PlaneGeometry(0.3, 0.09), WHITE, 0.12),
    on(new THREE.PlaneGeometry(0.09, 0.3), WHITE, 0.12),
  ];
}
// The freight train: an electric engine, red with "cargo" on a blue side, gray below and on the
// roof, then closed wagons, white to be tinted, with a sliding door per side.
function freightCar({ length: [engine, wagon], height }) {
  const w = TRAIN_HALF;
  const [BLUE, GRAY] = [0x1e3fae, 0x4b4f55];
  const pane = (x0, x1, y0, y1, z0, z1) =>
    block(x0, y0, z0 / engine, x1, y1, z1 / engine, BLACK, 1);
  const [half, end] = [engine / 2, engine / 2 + 0.04];
  return mergeGeometries([
    ...[
      ...bogies(),
      // The engine.
      block(-w, 0.6, -0.5, w, 1.2, 0.5, GRAY, 1),
      block(-w, 1.2, -0.5, w, 3.5, -0.3, RED, 1),
      block(-w, 1.2, -0.3, w, 3.5, 0.3, BLUE, 1),
      block(-w, 1.2, 0.3, w, 3.5, 0.5, RED, 1),
      block(0.2 - w, 3.5, -0.48, w - 0.2, 3.85, 0.48, GRAY, 1),
      ...[-3.3, 0, 3.3].map((z) => pane(-w - 0.04, w + 0.04, 2.5, 3.1, z - 0.6, z + 0.6)),
      ...[-1, 1].flatMap((s) => [
        pane(-w - 0.04, w + 0.04, 2.2, 3.1, s * (half - 0.9) - 0.4, s * (half - 0.9) + 0.4),
        ...[-0.62, 0.62].map((x) =>
          pane(
            x - 0.52,
            x + 0.52,
            2.2,
            3.1,
            Math.min(s * end, s * (end - 0.1)),
            Math.max(s * end, s * (end - 0.1)),
          ),
        ),
        ...[-0.85, 0.85].map((x) =>
          block(
            x - 0.2,
            0.75,
            Math.min(s * half, s * (half + 0.4)) / engine,
            x + 0.2,
            1.05,
            Math.max(s * half, s * (half + 0.4)) / engine,
            DARK,
            1,
          ),
        ),
      ]),
      ...cargo(engine),
      ...arms(engine),
      ...trainLamps(engine, 1.35, 0),
      // The third headlight of Swiss engines.
      piece(
        new THREE.BoxGeometry(0.24, 0.16, 0.04 / engine),
        0xffffff,
        [0, 3.3, 0.5 + 0.02 / engine],
        3,
        HEAD,
      ),
      // The wagons.
      block(-w, 0.65, -0.5, w, 3.7, 0.5, 0xffffff, 8),
      block(0.15 - w, 3.7, -0.5, w - 0.15, 3.9, 0.5, 0xffffff, 8),
      block(-w - 0.04, 0.9, -2.2 / wagon, w + 0.04, 3.4, 2.2 / wagon, 0xd8d8d8, 8),
    ].map((g) => g.scale(1, 1 / height, 1)),
    ...pantograph(),
  ]);
}
// The trains: their cars' lengths (0: left out), short: on the museum's track, which has no room
// for more; their height in meters and their shape; engine: the first car is one, the others in
// colors in turn.
export const TRAINS = [
  // An S-Bahn train of four cars.
  {
    lengths: [17.8, 17.8, 0, 17.8, 17.8],
    height: 3.7,
    shape: () => railcar({ length: 17.8, height: 3.7 }),
  },
  // A freight train.
  {
    lengths: [15.4, 18, 18, 18, 18],
    short: [15.4, 0, 18, 18, 18],
    height: 3.6,
    engine: true,
    colors: [0x2f4f7f, 0x9a4a2f, 0x7d838a, 0xb8862d, 0x3f6b4a],
    shape: () => freightCar({ length: [15.4, 18], height: 3.6 }),
  },
];

// A pair of wheels at z meters from a car's middle, length long, half wide to either side: tires as
// wide as TIRE_WIDTH of their radius, with rims.
const TIRE_WIDTH = 0.65;
function wheels(z, radius, rimRadius, half, segments, rim, length, only) {
  const wide = TIRE_WIDTH * radius;
  return [-1, 1].flatMap((s) => [
    piece(
      new THREE.CylinderGeometry(radius, radius, wide, segments)
        .rotateZ(Math.PI / 2)
        .scale(1, 1, 1 / length),
      DARK,
      [s * (half + 0.02 - wide / 2), radius, z / length],
      only,
    ),
    piece(
      new THREE.CircleGeometry(rimRadius, segments)
        .rotateY((s * Math.PI) / 2)
        .scale(1, 1, 1 / length),
      rim,
      [s * (half + 0.03), radius, z / length],
      only,
    ),
  ]);
}
// Road vehicles in meters along +z, length long and centered on z = 0, on the path: wheels with
// rims of the given color (both untinted) on the given axles (z), head and tail lights at the
// given heights, turn signals outside them.
function road(length, width, wheel, rim, axles, [head, tail], parts) {
  const [l, w] = [length / 2, width / 2];
  return mergeGeometries([
    ...parts,
    ...axles.flatMap((z) => wheels(z, wheel, 0.6 * wheel, w, 6, rim, 1, 5)),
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
    share: 0.46,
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
  // A bus, as the articulated ones but in one part.
  { share: 0.02, length: 12, colors: [0xffffff], shape: bus },
];

// Half a bus's width, its wheels' radius and its levels (hull), in meters.
const [BUS_HALF, BUS_WHEEL, BUS_LEVELS] = [1.275, 0.48, [0.35, 1.15, 2.6, 2.95, 3.12]];
// Of a bus's car length long, at z meters from its middle, of the cars only: a pair of wheels.
const busAxle = (z, length, only) => wheels(z, BUS_WHEEL, 0.28, BUS_HALF, 10, SILVER, length, only);
const busDoor = (z, length, only) => door(BUS_HALF, z, length, 0.42, only, BVB.frame);
// What all buses share, their first and last car this long, of the cars only: the front door is
// not framed, next to it a display (numbered: with the line's number); before and behind the last
// wheels a framed door each.
function busBody(first, last, onlyFirst, onlyLast, numbered) {
  const [z0, z1] = [first / 2, -last / 2];
  return [
    ...hull(BUS_HALF, BUS_LEVELS, BVB),
    ...face(BUS_HALF, first, BUS_LEVELS, BVB, numbered),
    ...face(BUS_HALF, last, BUS_LEVELS, BVB, numbered, 2),
    ...frontLamps(BUS_HALF, first, BUS_LEVELS),
    ...door(BUS_HALF, z0 - 0.8, first, 0.42, onlyFirst),
    ...busAxle(z0 - 1.9, first, onlyFirst),
    block(
      -BUS_HALF - 0.03,
      2.28,
      (z0 - 1.85) / first,
      -BUS_HALF,
      2.48,
      (z0 - 1.45) / first,
      AMBER,
      numbered ? strokeOn(1, BLANK) : 3,
    ),
    ...(numbered
      ? digits(0.24, 1, (x, y, wide, high, only) =>
          piece(
            new THREE.PlaneGeometry(wide / first, high).rotateY(-Math.PI / 2),
            AMBER,
            [-BUS_HALF - 0.04, 2.38 + y, (z0 - 1.65 + x) / first],
            only,
          ),
        )
      : []),
    ...backLamps(BUS_HALF, last, BUS_LEVELS),
    ...[1.8, 4.6].flatMap((z) => busDoor(z1 + z, last, onlyLast)),
    ...busAxle(z1 + 3, last, onlyLast),
  ];
}
// The bus in one part, 12 m long with its front's and back's plates.
function bus() {
  const length = 11.9;
  return mergeGeometries(busBody(length, length, 0, 0)).scale(1, 1, length / 12);
}

// The articulated buses: the double one's cars' lengths, the single one's (without the middle car:
// 0) and the gaps between them, in meters.
export const BUS = { double: [9.8, 5.6, 5.6], single: [9.8, 0, 5.6], gap: 1.5 };
// Their cars, gray bellows between.
export function articulatedBus() {
  const [first, middle, last] = BUS.double;
  return mergeGeometries([
    ...busBody(first, last, 1, 2, true),
    ...busDoor(0.6, first, 1),
    ...busAxle(-3.4, first, 1),
    ...busDoor(0.6, middle, 9),
    ...busAxle(-1.5, middle, 9),
    ...bellows(BUS_HALF - 0.04, 0.4, 2.98, BUS.gap / last),
  ]);
}
