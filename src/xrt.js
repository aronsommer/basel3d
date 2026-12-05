// A Traxxas XRT race truck in green, as small as the real one (798 mm long): a tall green body
// with a low long cab, dark below with gray slashes, a gray and a white sweep, a black hood scoop, a
// grille with slim headlights in front, smoked windows, XRT on the sides, a black wing over the
// open back with TRAXXAS on top and a 1 on its side plates, a black cage along the roof to it; a
// black chassis, squared front bumper, arms and nerf bars, green coil springs, a wheelie bar on two
// small wheels; tires with chevron blocks on gunmetal beadlock wheels with round holes and green
// nuts. Driven as in src/drive.js, the front wheels steering, the body rolling out of turns and
// squatting on its springs as it speeds up, the front rising then, at most until the wheelie bar is
// down; Space or the Flip button makes a backflip.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TIRE, part, profile } from "./parts.js";
import { createDriving } from "./drive.js";
import { createCarSounds } from "./motor.js";
import { HEAD, createLamps } from "./lamps.js";

// Built in units of 100 mm of the model (Traxxas: 798 × 595 × 258 mm, wheelbase 480 mm, ground
// clearance 49 mm, tires 188 × 102 mm), drawn SIZE meters a unit.
const SIZE = 0.1;
const WHEEL = 0.94; // radius
const TREAD = 1.02; // the tires' width
const TRACK = 2.465; // from the middle to a wheel's middle
const AXLE = 2.4; // from the middle to either axle
const RIM = 0.55; // the wheels' radius
const LUGS = 24; // rows of tread blocks round a tire
// Radians a wheel is shown turning per frame at most: turning faster, its rows of tread blocks (15°
// apart) would seem to stand or turn back, as wheels in films.
const SPIN = 0.08;
const ROLL = 0.1; // radians the body rolls out of a turn at most, steering fully at speed, on its springs
const FIRM = 8; // meters per second below which it rolls less, the slower the less
// Radians the front rises about the back wheels while speeding up: from WHEELIE at a standstill,
// where with the body's squat the wheelie bar's wheels come down to the ground, down to LIFT at
// WHEELIE_UNTIL m/s and beyond.
const WHEELIE = 0.19;
const LIFT = 0.03;
const WHEELIE_UNTIL = 18;
// The body on its springs, about its middle at the axles' height: squatting SQUAT radians nose up while speeding up
// fully, diving while braking, springing back (STIFF per s², damped by DAMP per s).
const SQUAT = 0.07;
const STIFF = 120;
const DAMP = 10;
// A backflip: FLIP seconds, HOP units up at most, turning about the point PIVOT units up.
const FLIP = 0.75;
const HOP = 4.2;
const PIVOT = 1.2;
// Riding, the camera at EYE, looking at AHEAD (units in the truck's frame), turned by its heading
// eased at FOLLOW a second, so quick steering does not swing it: about as one walking behind it.
const EYE = [0, 16, -38];
const AHEAD = [0, 2, 20];
const FOLLOW = 5;
const SPEC = {
  max: 36,
  back: 8,
  accelerate: 24,
  brake: 60,
  roll: 6,
  steer: 0.5,
  grip: 60,
  spin: 0,
  react: 12,
  axles: 2 * AXLE * SIZE,
  half: 4 * SIZE,
  width: (2 * TRACK + TREAD) * SIZE,
};
// The body's paint, drawn on a canvas 1024 px wide, K px a unit, from the back end Z0 to Z1
// (units from the middle): the side at +x and the side at -x, each up to HIGH units, the view
// from above, SPAN units to either side, then the front, as wide and as high.
const K = 128;
const Z0 = -4.4;
const Z1 = 3.6;
const HIGH = 2.625;
const SPAN = 1.71875;
const ROWS = HIGH * K;
const HEIGHT = 3 * ROWS + 2 * SPAN * K;
// The canvas pixel of the point z units from the middle and a units up (the sides, bands 0 and 1,
// each with the front to the left as one sees it) or across (from above, band 2); of the point x
// units across and a units up (the front, band 3).
const pixel = (band, z, a) =>
  band === 3
    ? [(z + SPAN) * K, 2 * ROWS + 2 * SPAN * K + (HIGH - a) * K]
    : band === 2
      ? [(Z1 - z) * K, 2 * ROWS + (SPAN - a) * K]
      : [(band ? z - Z0 : Z1 - z) * K, band * ROWS + (HIGH - a) * K];

// Words in Traxxas' lettering (also on src/m41.js): italic, black-heavy, size px high, squeezed
// into length px, about the brush's origin as its textAlign and textBaseline say; edged in edge,
// if given, a sixth of size wide.
export function lettering(brush, words, color, size, length, edge) {
  brush.font = `italic 900 ${size}px sans-serif`;
  if (edge) {
    brush.strokeStyle = edge;
    brush.lineWidth = size / 6;
    brush.strokeText(words, 0, 0, length);
  }
  brush.fillStyle = color;
  brush.fillText(words, 0, 0, length);
}

// One XRT per place ({ x, y, z, heading }), each { group, material, update, look (sets the
// camera riding it), half, width, lights }; they
// share their geometries and all materials but their own (so one is highlighted alone).
// boost(position): how much larger to draw one far away; world: as for createDriving
// (src/drive.js).
export function createXrts(places, boost, world) {
  const GREEN = "#46cf2b";
  const GRAY = "#8d939b";
  const WHITE = "#e8ecef";
  const SLASH = "#26292e";
  const SMOKED = "#121820";
  const PLATE = "#141518";
  const BLACK = 0x1a1b1e;
  const DARK = 0x2c2e33;
  const SPRING = 0x3fcf2a;
  const METAL = 0x9ea4ac;
  const box = ([w, h, d], color, p, angle = 0) =>
    part(new THREE.BoxGeometry(w, h, d).rotateX(angle), color, p);
  // A round bar r thick from a to b ([x, y, z]).
  const rod = (a, b, r, color) => {
    const way = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    return part(
      new THREE.CylinderGeometry(r, r, way.length(), 6).applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()),
      ),
      color,
      a.map((v, k) => (v + b[k]) / 2),
    );
  };
  // A shock from its foot a to its top b: a metal body in a green coil spring.
  const shock = (a, b) => {
    const from = new THREE.Vector3(...a);
    const way = new THREE.Vector3(...b).sub(from);
    const turn = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      way.clone().normalize(),
    );
    return [
      rod(a, b, 0.06, METAL),
      ...Array.from({ length: 7 }, (_, k) =>
        part(
          new THREE.TorusGeometry(0.13, 0.03, 4, 8).applyQuaternion(turn),
          SPRING,
          from
            .clone()
            .addScaledVector(way, 0.08 + 0.09 * k)
            .toArray(),
        ),
      ),
    ];
  };
  const sides = [-1, 1];

  // The body, its cab and the wing, painted (paint below).
  const shell = mergeGeometries([
    part(
      profile(
        [
          [3.25, 0.75],
          [3.35, 1.25],
          [3.22, 1.72],
          [1.6, 1.9],
          [-1.0, 1.88],
          [-2.3, 1.7],
          [-2.35, 0.75],
        ],
        2.6,
      ),
      0xffffff,
      [0, 0, 0],
    ),
    part(
      profile(
        [
          [1.6, 1.82],
          [0.73, 2.4],
          [-0.47, 2.42],
          [-1.0, 2.17],
          [-1.7, 1.95],
          [-1.7, 1.7],
        ],
        1.8,
      ),
      0xffffff,
      [0, 0, 0],
    ),
    box([3.3, 0.06, 1.1], 0xffffff, [0, 2.45, -3.35], 0.15), // rear up
    ...sides.map((x) => box([0.05, 0.9, 1.25], 0xffffff, [x * 1.66, 2.15, -3.35])),
  ]);
  // Each triangle's corners where the paint shows it: from the side or the front it faces, else
  // from above; facing down or in (the wing's side plates' inner faces), all black.
  const position = shell.attributes.position;
  const uv = new Float32Array(position.count * 2);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const black = pixel(2, Z0, 0);
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const middle = a.x + (b.x + c.x) / 3;
    const n = b.cross(c).normalize();
    const band =
      n.y < -0.5 || n.x * middle < -0.1
        ? -1
        : Math.abs(n.x) > 0.5
          ? n.x > 0
            ? 0
            : 1
          : n.z > Math.abs(n.y)
            ? 3
            : 2;
    for (let j = i; j < i + 3; j++) {
      a.fromBufferAttribute(position, j);
      const [px, py] =
        band < 0
          ? black
          : band === 3
            ? pixel(3, a.x, a.y)
            : pixel(band, a.z, band === 2 ? a.x : a.y);
      uv.set([px / 1024, 1 - py / HEIGHT], 2 * j);
    }
  }
  shell.setAttribute("uv", new THREE.BufferAttribute(uv, 2));

  // The paint, drawn here, so nothing is loaded.
  const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: HEIGHT });
  const brush = canvas.getContext("2d");
  brush.textAlign = "center";
  brush.textBaseline = "middle";
  brush.lineJoin = "round";
  let band; // the one drawn on
  const fill = (color, points) => {
    brush.fillStyle = color;
    brush.beginPath();
    for (const [z, a] of points) brush.lineTo(...pixel(band, z, a));
    brush.fill();
  };
  const rect = (color, z0, z1, a0, a1) =>
    fill(color, [
      [z0, a0],
      [z1, a0],
      [z1, a1],
      [z0, a1],
    ]);
  const line = (color, width, points) => {
    brush.strokeStyle = color;
    brush.lineWidth = width * K;
    brush.beginPath();
    for (const [z, a] of points) brush.lineTo(...pixel(band, z, a));
    brush.stroke();
  };
  // Text size units high, squeezed into length units, its middle at z, a, its right and its down
  // going along axes ([x, y, x, y]) on the canvas.
  const text = (words, color, z, a, size, length, edge, axes = [1, 0, 0, 1]) => {
    brush.save();
    brush.translate(...pixel(band, z, a));
    brush.transform(...axes, 0, 0);
    lettering(brush, words, color, size * K, length * K, edge);
    brush.restore();
  };
  for (band of [0, 1]) {
    rect(GREEN, Z0, Z1, 0, HIGH);
    // Dark below, rising to the back; in it three gray slashes leaning back up to its edge, a
    // gray and a white sweep from end to end.
    fill(SLASH, [
      [Z1, 0.6],
      [Z1, 1.42],
      [0.8, 1.6],
      [-2.4, 1.85],
      [-2.4, 0.6],
    ]);
    brush.save();
    brush.clip(); // to the dark, fill's path
    for (let k = 0; k < 3; k++) {
      const z = 1.0 - 0.5 * k;
      fill(GRAY, [
        [z, 0.85],
        [z + 0.14, 0.85],
        [z - 0.82, 2.0],
        [z - 0.96, 2.0],
      ]);
    }
    brush.restore();
    line(GRAY, 0.08, [
      [Z1, 0.93],
      [0.2, 1.3],
      [-2.4, 1.64],
    ]);
    const white = [
      [Z1, 0.8],
      [0, 1.18],
      [-2.4, 1.44],
    ];
    line(WHITE, 0.035, white);
    // The back deck's gray stripe (band 2) down the cab's side, where it crosses it.
    fill(GRAY, [
      [-1.306, 1.84],
      [-1.306, 2.2],
      [-1.54, 2.2],
      [-1.54, 1.805],
    ]);
    // The side window, edged dark.
    const pane = [
      [1.3, 1.97],
      [0.75, 2.33],
      [-0.45, 2.36],
      [-0.95, 2.12],
      [-1.1, 1.97],
    ];
    fill(SMOKED, pane);
    line(SLASH, 0.04, [...pane, pane[0]]);
    // XRT on the white sweep, along it.
    const [from, to] = white.slice(1).map(([z, y]) => pixel(band, z, y));
    const slope = Math.atan((to[1] - from[1]) / (to[0] - from[0]));
    const [cos, sin] = [Math.cos(slope), Math.sin(slope)];
    text("XRT", "#d71920", -0.6, 1.245, 0.34, 1.0, "#fff", [cos, sin, -sin, cos]);
    // The wing's side plate, its number 1 in a white frame.
    rect(PLATE, -4, -2.7, 1.6, 2.65);
    line("#fff", 0.04, [
      [-3.75, 1.95],
      [-2.95, 1.95],
      [-2.95, 2.5],
      [-3.75, 2.5],
      [-3.75, 1.95],
    ]);
    text("1", "#fff", -3.35, 2.22, 0.45, 0.5);
  }
  band = 2;
  rect(GREEN, Z0, Z1, -SPAN, SPAN);
  for (const x of sides) {
    // On the hood dark stripes beside the scoop, on the back deck dark and gray ones.
    fill(SLASH, [
      [3.25, x * 0.62],
      [3.25, x * 0.8],
      [1.6, x * 0.98],
      [1.6, x * 0.8],
    ]);
    fill(SLASH, [
      [-1.15, x * 0.2],
      [-1.15, x * 0.6],
      [-2.4, x * 1.4],
      [-2.4, x * 1.0],
    ]);
    fill(GRAY, [
      [-1.15, x * 0.65],
      [-1.15, x * 0.8],
      [-2.4, x * 1.6],
      [-2.4, x * 1.45],
    ]);
  }
  fill(SMOKED, [
    [1.55, -0.8],
    [1.55, 0.8],
    [0.77, 0.82],
    [0.77, -0.82],
  ]); // the windscreen
  rect(SLASH, 0.73, -0.47, -0.9, 0.9); // the roof, a green stripe on it
  rect(GREEN, 0.73, -0.47, -0.15, 0.15);
  rect(SMOKED, -0.95, -0.52, -0.75, 0.75); // the back window
  rect(SLASH, -2.45, -2.25, -SPAN, SPAN); // the tail
  rect(PLATE, Z0, -2.7, -SPAN, SPAN); // the wing
  // TRAXXAS on it, read from the cab: its right to +x, its foot to the front.
  text("TRAXXAS", "#fff", -3.35, 0, 0.5, 2.7, null, [0, -1, -1, 0]);
  // The front, green: a black grille between the headlights, dark corners below, a little silver
  // under the headlights; the wing above and outside.
  band = 3;
  rect(GREEN, -SPAN, SPAN, 0, HIGH);
  rect(SLASH, -0.64, 0.64, 1.25, 1.62);
  for (const x of sides) {
    fill(SLASH, [
      [x * 0.85, 0.75],
      [x * 1.3, 0.75],
      [x * 1.3, 1.44],
      [x * 0.93, 1.44],
    ]);
    // A headlight from the grille sweeping up out to the edge, wider there, the silver under it
    // up to its lower edge.
    const under = [
      [0.64, 1.56],
      [0.8, 1.58],
      [0.95, 1.6],
      [1.18, 1.63],
      [1.3, 1.66],
    ];
    const side = (points) => points.map(([a, y]) => [x * a, y]);
    fill(GRAY, side([[0.93, 1.44], [1.3, 1.44], ...under.slice(2).reverse(), [0.88, 1.6]]));
    fill(
      "#e9eef2",
      side([...under, [1.3, 1.73], [1.15, 1.7], [0.92, 1.67], [0.78, 1.645], [0.64, 1.62]]),
    );
    rect(PLATE, x * 1.4, x * SPAN, 0, HIGH);
  }
  rect(PLATE, -SPAN, SPAN, 2.2, HIGH);
  const paint = new THREE.CanvasTexture(canvas);
  paint.colorSpace = THREE.SRGBColorSpace;
  paint.anisotropy = 8; // sharp when seen at a slant
  const shellMaterial = new THREE.MeshLambertMaterial({ map: paint, flatShading: true });

  // The cage's bar on side x, one piece: along the roof's edge from the windshield, then back to
  // the wing; the bend rounded, the ends round.
  const cageBar = (x) => {
    const [front, bend, back] = [
      [0.84, 2.44, 0.7],
      [0.84, 2.44, -0.5],
      [0.62, 2.4, -2.95],
    ].map(([px, y, z]) => new THREE.Vector3(x * px, y, z));
    const near = (to) => bend.clone().lerp(to, 0.3 / bend.distanceTo(to));
    const curve = new THREE.CurvePath();
    curve.add(new THREE.LineCurve3(front, near(front)));
    curve.add(new THREE.QuadraticBezierCurve3(near(front), bend, near(back)));
    curve.add(new THREE.LineCurve3(near(back), back));
    return [
      part(new THREE.TubeGeometry(curve, 24, 0.06, 6), BLACK, [0, 0, 0]),
      ...[front, back].map((end) =>
        part(new THREE.SphereGeometry(0.06, 6, 4), BLACK, end.toArray()),
      ),
    ];
  };

  // The chassis and all on it.
  const chassis = mergeGeometries([
    box([1.3, 0.12, 6.2], BLACK, [0, 0.55, 0.2]),
    box([2.6, 0.22, 4.9], BLACK, [0, 0.71, 0.85]), // under the body
    ...[-1, 1].map((end) => box([0.7, 0.45, 0.55], DARK, [0, 0.9, end * AXLE])), // differentials
    // The front bumper, the block under it and the skid plate.
    box([1.7, 0.36, 0.3], BLACK, [0, 0.91, 3.45]),
    box([0.72, 0.25, 0.22], BLACK, [0, 0.62, 3.42]),
    box([1.6, 0.06, 1.0], DARK, [0, 0.5, 3.2], -0.25),
    box([1.9, 0.2, 0.2], BLACK, [0, 1.75, -2.65]), // the back shock tower
    // The hood scoop, along the hood's slope, its two openings in front.
    box([1.0, 0.14, 1.1], DARK, [0, 1.87, 2.45], 0.11),
    ...sides.map((x) => box([0.36, 0.08, 0.02], 0x0b0c0d, [x * 0.24, 1.81, 3.0])),
    rod([-0.68, 2.41, -2.3], [0.68, 2.41, -2.3], 0.05, BLACK), // the cage's crossbar
    rod([-0.6, 0.8, -4.2], [0.6, 0.8, -4.2], 0.04, METAL), // the wheelie bar's axle
    ...sides.flatMap((x) => [
      // A nerf bar.
      rod([x * 1.6, 0.62, 1.6], [x * 1.6, 0.62, -1.6], 0.07, BLACK),
      rod([x * 1.6, 0.62, 1.6], [x * 0.6, 0.58, 1.9], 0.05, BLACK),
      rod([x * 1.6, 0.62, -1.6], [x * 0.6, 0.58, -1.9], 0.05, BLACK),
      // The wing's mount and brace, the cage's bar and its brace.
      rod([x * 0.45, 0.7, -2.7], [x * 0.55, 2.42, -3.15], 0.07, BLACK),
      rod([x * 0.45, 1.75, -2.65], [x * 0.535, 2.16, -3.08], 0.05, BLACK),
      ...cageBar(x),
      rod([x * 1.1, 1.72, -1.75], [x * 0.7, 2.41, -2.1], 0.05, BLACK),
      // The wheelie bar and its wheel, a green nut on it.
      rod([x * 0.35, 0.6, -2.7], [x * 0.45, 0.8, -4.2], 0.06, BLACK),
      part(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12).rotateZ(Math.PI / 2), TIRE, [
        x * 0.6,
        0.8,
        -4.2,
      ]),
      part(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 6).rotateZ(Math.PI / 2), SPRING, [
        x * 0.6,
        0.8,
        -4.2,
      ]),
    ]),
  ]);
  // At each wheel, in the wheels' order (createOne), the A-arm, camber link, axle carrier and drive
  // shaft, about the axle carrier's middle, HUB units out (they swing about it as the body squats
  // and rolls; their inner ends are REACH units nearer the middle).
  const HUB = 1.86;
  const REACH = 1.31;
  const corners = [1, -1].flatMap((end) =>
    sides.map((x) => {
      const z = end * AXLE;
      return mergeGeometries([
        rod([x * 0.55, 0.62, z - 0.35], [x * 1.85, 0.8, z], 0.06, BLACK),
        rod([x * 0.55, 0.62, z + 0.35], [x * 1.85, 0.8, z], 0.06, BLACK),
        rod([x * 0.6, 1.2, z], [x * 1.85, 1.15, z], 0.04, BLACK),
        box([0.2, 0.6, 0.32], BLACK, [x * HUB, WHEEL, z]),
        rod([x * 0.3, WHEEL, z], [x * HUB, WHEEL, z], 0.045, METAL),
      ]).translate(-x * HUB, -WHEEL, -z);
    }),
  );
  // A shock one unit long, up from its foot, stretched from its foot on each corner's A-arm (FEET,
  // about the axle carrier) to its top on the body (TOPS).
  const spring = mergeGeometries(shock([0, 0, 0], [0, 1, 0]));
  const FEET = corners.map(
    (_, k) => new THREE.Vector3((k % 2 ? 1 : -1) * (1.5 - HUB), 0.75 - WHEEL, 0),
  );
  const TOPS = corners.map((_, k) => {
    const end = k < 2 ? 1 : -1;
    return new THREE.Vector3((k % 2 ? 1 : -1) * 0.75, end > 0 ? 1.45 : 1.75, end * (AXLE + 0.25));
  });
  const UP = new THREE.Vector3(0, 1, 0);

  // A tire, its axis along x: rows of dark gray blocks round it to show it turn, each a V of a wide
  // block in the middle and three on either side;
  // on its outer side (out: -1 or 1) the gunmetal wheel: a lighter beadlock ring with bolts, a ring
  // of round holes, the hub with its bolts, the green nut; on its inner side the wheel's dark back
  // in the beadlock ring with its bolts.
  const flank = (g, color, x) =>
    part(g.rotateY((x * Math.PI) / 2), color, [(x * (TREAD + 0.04)) / 2, 0, 0]);
  // n dots r wide in a ring that far from the axle, out from the wheel's face.
  const around = (n, far, r, out, color, x) =>
    Array.from({ length: n }, (_, k) =>
      flank(
        new THREE.CircleGeometry(r, 8).translate(
          far * Math.cos((k * 2 * Math.PI) / n),
          far * Math.sin((k * 2 * Math.PI) / n),
          out,
        ),
        color,
        x,
      ),
    );
  const tires = sides.map((out) =>
    mergeGeometries([
      part(
        new THREE.CylinderGeometry(WHEEL - 0.09, WHEEL - 0.09, TREAD, 24).rotateZ(Math.PI / 2),
        TIRE,
        [0, 0, 0],
      ),
      // [across, width, a share of a row on]: a wide block in the middle, three on either side,
      // each further on toward the middle, so a row's blocks make a V.
      ...[
        [0, 0.24, 0.6],
        ...sides.flatMap((side) => [
          [side * 0.21, 0.1, 0.4],
          [side * 0.33, 0.1, 0.2],
          [side * 0.45, 0.1, 0],
        ]),
      ].flatMap(([across, width, on]) =>
        Array.from({ length: LUGS }, (_, k) =>
          part(
            new THREE.BoxGeometry(width, 0.1, 0.18)
              .translate(0, WHEEL - 0.05, 0)
              .rotateX(((k + on) * 2 * Math.PI) / LUGS),
            0x4a4e54,
            [across, 0, 0],
          ),
        ),
      ),
      flank(new THREE.CircleGeometry(RIM, 24), 0x484b50, out),
      flank(new THREE.RingGeometry(RIM - 0.08, RIM, 24).translate(0, 0, 0.015), 0x5b5f65, out),
      flank(new THREE.CircleGeometry(0.22, 12).translate(0, 0, 0.04), 0x3c3f44, out), // the hub
      ...around(16, RIM - 0.04, 0.022, 0.025, 0xa8aeb6, out), // the beadlock ring's bolts
      ...around(12, 0.36, 0.085, 0.015, 0x0b0c0d, out), // holes
      ...around(6, 0.16, 0.025, 0.045, 0xa8aeb6, out), // the hub's bolts
      part(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 6).rotateZ(Math.PI / 2), SPRING, [
        out * (TREAD / 2 - 0.02),
        0,
        0,
      ]),
      flank(new THREE.CircleGeometry(RIM, 24), 0x1d1e21, -out),
      flank(new THREE.RingGeometry(RIM - 0.08, RIM, 24).translate(0, 0, 0.015), 0x5b5f65, -out),
      ...around(16, RIM - 0.04, 0.022, 0.025, 0xa8aeb6, -out),
    ]),
  );
  // Only their glow and beam, the headlights being painted.
  const lamps = createLamps(sides.map((x) => [HEAD, [0.64, 0.08, 0.1], [x * 0.98, 1.65, 3.26]]));
  return places.map(createOne);

  function createOne(place) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    // group follows the ground (and the camera it), model rolls and rises in it.
    const group = new THREE.Group();
    group.rotation.order = "YXZ"; // heading first, then pitch, then tilt
    const model = new THREE.Group();
    model.scale.setScalar(SIZE);
    const body = new THREE.Group(); // on the wheels' springs
    const lights = lamps();
    body.add(new THREE.Mesh(chassis, material), new THREE.Mesh(shell, shellMaterial));
    body.add(lights.meshes[1]);
    model.add(body);
    group.add(model);
    // Front left, front right, back left, back right; each with its corner (corners).
    const wheels = [1, -1].flatMap((end) =>
      sides.map((x) => {
        const wheel = new THREE.Mesh(tires[x > 0 ? 1 : 0], material);
        wheel.position.set(x * TRACK, WHEEL, end * AXLE);
        wheel.rotation.order = "YXZ"; // steered, then turning
        model.add(wheel);
        return wheel;
      }),
    );
    const suspension = corners.map((geometry, k) => {
      const corner = new THREE.Mesh(geometry, material);
      corner.position.set((k % 2 ? 1 : -1) * HUB, WHEEL, (k < 2 ? 1 : -1) * AXLE);
      model.add(corner);
      return corner;
    });
    const shocks = corners.map(() => {
      const piece = new THREE.Mesh(spring, material);
      model.add(piece);
      return piece;
    });
    const way = new THREE.Vector3(); // a shock's foot to its top
    const driving = createDriving(place, SPEC, world);
    const s = driving.state;
    // Its sounds: as of larger wheels, lower; the engine a quarter as loud, its highs cut above
    // 800 Hz; no tires.
    const sounds = createCarSounds(0.28, { gain: 0.25, soft: 800 }, false);
    let lift = 0; // radians the front is up
    let squat = 0; // radians the body is nose up on its springs
    let swing = 0; // radians a second it turns so
    let roll = 0; // radians the body rolls to the right
    let sway = 0; // radians a second it rolls so
    let speed = 0; // s.speed at the last frame
    let rolled = 0; // s.rolled at the last frame
    let flip = -1; // seconds into a backflip, or -1
    let fired = false; // input.fire at the last frame
    let seen = s.heading; // the camera's heading
    const ahead = new THREE.Vector3();
    let [pitch, tilt] = [0, 0]; // radians it lies nose down and with its +x side up

    // Driven by input (createDriving), else in its place, level; each press of input.fire (Space or
    // the Flip button) starts a backflip.
    function update(seconds, dt, input) {
      driving.step(dt, input);
      lights.update(input);
      // Speeding up, the front rises about where the back wheels stand, most from a standstill;
      // pressing the gas again while slow, it rises again.
      const rising = input?.climb > 0 && s.speed >= 0 && s.speed < SPEC.max;
      const rise = THREE.MathUtils.lerp(WHEELIE, LIFT, Math.min(1, s.speed / WHEELIE_UNTIL));
      const target = rising ? rise : 0;
      lift = input ? lift + (target - lift) * Math.min(1, dt * (target > lift ? 14 : 6)) : 0;
      model.rotation.x = -lift;
      model.position.set(0, Math.sin(lift) * AXLE * SIZE, (Math.cos(lift) - 1) * AXLE * SIZE);
      // The body squats as hard as it speeds up, dives as it brakes (at most 0.6 SQUAT).
      const push = dt && input ? (s.speed - speed) / dt / SPEC.accelerate : 0;
      speed = s.speed;
      swing += (STIFF * (SQUAT * THREE.MathUtils.clamp(push, -0.6, 1) - squat) - DAMP * swing) * dt;
      squat += swing * dt;
      // Rolling out of the turn as far as it steers, on the same springs.
      const out = s.turn * ROLL * Math.min(1, Math.max(0, s.speed) / FIRM);
      sway += (STIFF * (out - roll) - DAMP * sway) * dt;
      roll += sway * dt;
      if (input?.fire && !fired && flip < 0) flip = 0;
      fired = !!input?.fire;
      flip = input && flip >= 0 && flip + dt < FLIP ? flip + dt : -1;
      if (flip >= 0) {
        // Up and round, nose first, about the pivot.
        const t = flip / FLIP;
        const turn = 2 * Math.PI * t * t * (3 - 2 * t);
        const c = PIVOT * SIZE;
        lift = squat = swing = 0;
        model.rotation.x = -turn;
        const hop = 4 * HOP * SIZE * t * (1 - t);
        model.position.set(0, c - c * Math.cos(turn) + hop, c * Math.sin(turn));
      }
      // Turned nose up and rolled about its middle at the axles' height; each corner swings about
      // its axle carrier so its inner end follows the body there.
      body.rotation.set(-squat, 0, roll);
      body.position.set(
        WHEEL * Math.sin(roll),
        WHEEL * (1 - Math.cos(roll) * Math.cos(squat)),
        WHEEL * Math.cos(roll) * Math.sin(squat),
      );
      body.updateMatrix();
      suspension.forEach((corner, k) => {
        const up =
          (k < 2 ? AXLE : -AXLE) * Math.sin(squat) +
          (k % 2 ? 1 : -1) * (HUB - REACH) * Math.sin(roll);
        corner.rotation.z = (k % 2 ? -1 : 1) * Math.asin(up / REACH);
        corner.updateMatrix();
        const foot = shocks[k].position.copy(FEET[k]).applyMatrix4(corner.matrix);
        way.copy(TOPS[k]).applyMatrix4(body.matrix).sub(foot);
        shocks[k].scale.y = way.length();
        shocks[k].quaternion.setFromUnitVectors(UP, way.normalize());
      });
      const d = s.heading - seen;
      seen = input
        ? seen + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * FOLLOW)
        : s.heading;
      // On the ground, on its four wheels' ground: as high as they are on average, tilted as they
      // lie; in the air, as high as s says, lying as it last did.
      let y = s.y;
      if (!s.fall) {
        const [fx, fz] = [Math.sin(s.heading), Math.cos(s.heading)];
        const [fl, fr, bl, br] = [
          [AXLE, TRACK],
          [AXLE, -TRACK],
          [-AXLE, TRACK],
          [-AXLE, -TRACK],
        ].map(([along, side]) =>
          world.ground(
            s.x + (fx * along + fz * side) * SIZE,
            s.z + (fz * along - fx * side) * SIZE,
            s.y,
          ),
        );
        y = (fl + fr + bl + br) / 4;
        pitch = Math.atan2(bl + br - fl - fr, 4 * AXLE * SIZE);
        tilt = Math.atan2(fl + bl - fr - br, 4 * TRACK * SIZE);
      }
      group.position.set(s.x, y, s.z);
      group.rotation.set(pitch, s.heading, tilt);
      group.scale.setScalar(boost(group.position));
      wheels.forEach((wheel, k) => {
        wheel.rotation.x += THREE.MathUtils.clamp(
          (s.rolled - rolled) / (WHEEL * SIZE),
          -SPIN,
          SPIN,
        );
        if (k < 2) wheel.rotation.y = s.turn * SPEC.steer; // fully, as a servo turns them
      });
      rolled = s.rolled;
      sounds(dt, s, input, group, wheels);
    }
    update(0, 0, null); // in place before the first frame

    // The camera behind and above, turned by seen.
    function look(view) {
      const [sin, cos, k] = [Math.sin(seen), Math.cos(seen), group.scale.x];
      const at = ([x, y, z], out) =>
        out
          .set(x * cos + z * sin, y, z * cos - x * sin)
          .multiplyScalar(k * SIZE)
          .add(group.position);
      at(EYE, view.position);
      view.lookAt(at(AHEAD, ahead));
    }

    // Its skid marks (src/skids.js).
    const marks = [AXLE, -AXLE].map((z) => [z * SIZE, TRACK * SIZE, TREAD * SIZE]);
    return {
      group,
      material,
      update,
      look,
      half: SPEC.half,
      width: SPEC.width,
      lights,
      marks,
      wheels: [[-AXLE * SIZE, TRACK * SIZE]], // splashing (src/splash.js): the back ones
      get aloft() {
        return flip >= 0; // in a backflip
      },
    };
  }
}
