// More kinds of animals for src/zoo.js (KINDS), built from a few numbers each.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { part } from "./parts.js";
import { BLACK, ORANGE, WHITE, box, eyes, legs, mark, tail } from "./zooparts.js";

const GRAZE = { rest: 0.6, amount: 0.6, speed: 0.45 };
const LOOK = { axis: "y", amount: 0.6, speed: 0.4 };
const PECK = { rest: 0.4, amount: 0.5, speed: 0.9 };

// Boxes [w, h, d, color, x, y, z, tilt] from y, z on, on both sides unless x is 0.
const boxes = (list, y = 0, z = 0) =>
  list.flatMap(([w, h, d, color, bx, by, bz, tilt = 0]) =>
    (bx ? [-1, 1] : [1]).map((s) =>
      part(box(w, h, d).rotateX(tilt), color, [s * bx, y + by, z + bz]),
    ),
  );

// size: its body's [w, h, l], leg meters above the ground; two: on two legs; rings: [y, color]
// round its legs; neck: [length, lean, width, color]; head: [w, h, l, color]; snout (or beak):
// [w, h, l, color]; ears: [w, h, color, turned out]; front: its eyes look ahead; tail: [length,
// width, radians hanging down, color, its tip's]; wing: its wings' color; marks, masks: boxes on
// its body, and on its head from its middle.
function beast({
  size: [w, h, l],
  leg,
  thick,
  color,
  shank = color,
  two = false,
  rings = [],
  neck: [nl, lean, nw, nape = color] = [0, 0, 0],
  head: [hw, hh, hl, face = color],
  snout,
  ears,
  eye = BLACK,
  front = false,
  tail: tailed,
  wing,
  marks = [],
  masks = [],
  swing = GRAZE,
  ...more
}) {
  const [x, z] = two ? [w / 4, 0] : [(w - thick) / 2 - 0.01, (l - thick) / 2 - 0.02];
  const body = [
    part(box(w, h, l), color, [0, leg + h / 2, 0]),
    ...legs(thick, leg, x, z, shank),
    ...boxes(marks),
  ];
  for (const [y, c] of rings)
    for (const sz of two ? [1] : [-1, 1])
      for (const sx of [-1, 1])
        body.push(
          ...mark(
            [sx * sz, leg, sz * z, 0],
            part(box(thick * 1.15, 0.07, thick * 1.15), c, [sx * x, y, sz * z]),
          ),
        );
  if (tailed) {
    const [length, t, down, c = color, tip] = tailed;
    const root = 0.02 - l / 2 - (t / 2) * Math.abs(Math.sin(down));
    const at = (d) => [leg + h * 0.85 - d * Math.sin(down), root - d * Math.cos(down)];
    const piece = (from, to, width, col) => {
      const [y, tz] = at((from + to) / 2);
      return part(box(width, width, to - from).rotateX(-down), col, [0, y, tz]);
    };
    const parts = [piece(0, length, t, c)];
    if (tip !== undefined) parts.push(piece(length * 0.8, length * 1.02, t * 1.25, tip));
    body.push(...tail(at(0), at(length), ...parts));
  }
  if (wing !== undefined)
    for (const s of [-1, 1]) {
      const flap = part(box(0.03, h * 0.75, l * 0.8), wing, [s * (w / 2), leg + h * 0.55, -l / 12]);
      body.push(...(more.flies ? mark([s * 4, leg + h * 0.9, w / 2, 1.6], flap) : [flap]));
    }
  const [hy, hz] = [nl * Math.cos(lean), nl * Math.sin(lean) + hl * 0.3]; // its head's middle
  const top = [part(box(hw, hh, hl), face, [0, hy, hz])];
  if (nl)
    top.push(
      part(
        box(nw, nl + 0.1, nw * 1.2)
          .translate(0, nl / 2 - 0.05, 0)
          .rotateX(lean),
        nape,
        [0, 0, 0],
      ),
    );
  if (snout) {
    const [sw, sh, sl, c = face] = snout;
    const [sy, sz] = [hy - hh * 0.45 + sh / 2, hz + hl / 2];
    top.push(part(box(sw, sh, sl + 0.02), c, [0, sy, sz + sl / 2 - 0.01]));
    if (!two) top.push(part(box(sw * 0.5, sh * 0.35, 0.02), BLACK, [0, sy + sh * 0.22, sz + sl]));
  }
  if (ears) {
    const [ew, eh, c = face, out = 0] = ears;
    for (const s of [-1, 1])
      top.push(
        part(box(ew, eh, 0.04).rotateZ(-s * out), c, [
          s * (hw / 2 - ew / 4 + (out * eh) / 4),
          hy + hh / 2 + (eh * Math.cos(out)) / 2 - Math.min(0.03, eh * 0.3),
          hz - hl * 0.25,
        ]),
      );
  }
  const e = Math.max(0.018, hw * 0.17);
  top.push(
    ...(front
      ? eyes(e, 0.02, hw * 0.28, hy + hh * 0.18, hz + hl / 2, eye)
      : eyes(e, e, hw / 2, hy + hh * 0.18, hz + hl * 0.2, eye)),
    ...boxes(masks, hy, hz),
  );
  return {
    body,
    swing: {
      ...swing,
      geometry: mergeGeometries(top),
      pivot: [0, leg + h * 0.8, l / 2 - Math.min(0.05, l / 10)],
    },
    ...more,
  };
}

// Two horns from its head's top (y, z), each leaning back, the second piece bent on.
const horns = (length, thick, y, z, color, back = 0.5, apart = 0.06) => [
  [thick, length, thick, color, apart, y + length * 0.45, z - length * 0.25 * back, -back],
  [
    thick * 0.8,
    length * 0.6,
    thick * 0.8,
    color,
    apart,
    y + length * 0.95,
    z - length * 0.75 * back,
    -back * 2.2,
  ],
];
// A horn curled round beside its ear.
const curl = (thick, y, color, x) => [
  [thick, thick * 1.6, thick * 1.6, color, x, y, -0.04],
  [thick, thick, thick * 2.4, color, x, y - thick, -0.12],
  [thick, thick * 2.4, thick, color, x, y - thick * 2, -0.1],
  [thick, thick, thick * 1.8, color, x, y - thick * 2.8, -0.03],
];

// --- On the hoof.
const sable = (color, length) =>
  beast({
    size: [0.5, 0.62, 1.25],
    leg: 0.75,
    thick: 0.11,
    color,
    neck: [0.6, 0.55, 0.24],
    head: [0.2, 0.22, 0.42],
    snout: [0.15, 0.14, 0.14, WHITE],
    ears: [0.07, 0.18, 0x7a4a2c, 0.9],
    tail: [0.55, 0.05, 1.5, color, BLACK],
    marks: [
      [0.4, 0.06, 1, WHITE, 0, 0.75, 0], // belly
      [0.08, 0.14, 0.55, BLACK, 0, 1.4, 0.3], // mane
    ],
    masks: [
      [0.21, 0.05, 0.3, WHITE, 0, 0.04, 0.1],
      ...horns(length, 0.04, 0.1, -0.08, 0x2a2622, 0.6),
    ],
  });
const kudu = (bull) =>
  beast({
    size: [0.36, 0.5, 1.05],
    leg: 0.75,
    thick: 0.08,
    color: 0x8f7c66,
    shank: 0xb08a58,
    neck: [0.55, 0.4, 0.17],
    head: [0.16, 0.18, 0.34],
    snout: [0.11, 0.11, 0.1, 0x5a4a3a],
    ears: [0.1, 0.2, 0xb8a48c, 0.8],
    tail: [0.4, 0.05, 1.4, 0x8f7c66, WHITE],
    marks: [-0.42, -0.28, -0.14, 0, 0.14, 0.28].map((z) => [0.37, 0.48, 0.025, WHITE, 0, 1, z]),
    masks: [
      [0.17, 0.03, 0.04, WHITE, 0, 0.06, 0.1],
      ...(bull ? horns(0.6, 0.035, 0.08, -0.06, 0x3a3028, 0.4) : []),
    ],
  });
const reindeer = {
  size: [0.48, 0.55, 1.25],
  leg: 0.65,
  thick: 0.11,
  color: 0x6f6256,
  shank: 0x4a4038,
  neck: [0.5, 0.8, 0.26, 0xd0c8ba],
  head: [0.2, 0.22, 0.38],
  snout: [0.16, 0.15, 0.12, 0x9a8f84],
  ears: [0.06, 0.12, 0x6f6256, 1],
  tail: [0.15, 0.09, 1.2, WHITE],
  masks: [
    [0.035, 0.55, 0.035, 0xc8b490, 0.16, 0.34, -0.14, -0.4], // beams, then tines
    [0.03, 0.4, 0.03, 0xc8b490, 0.16, 0.66, -0.1, 0.6],
    [0.03, 0.03, 0.22, 0xc8b490, 0.14, 0.2, 0.02],
    [0.03, 0.2, 0.03, 0xc8b490, 0.17, 0.48, -0.26, -0.9],
    [0.16, 0.03, 0.04, 0xc8b490, 0.09, 0.1, -0.06],
  ],
};
const goat = (color, hind, shank, horn, masks) =>
  beast({
    size: [0.4, 0.45, 0.85],
    leg: 0.48,
    thick: 0.08,
    color,
    shank,
    neck: [0.36, 0.5, 0.18],
    head: [0.18, 0.2, 0.32],
    snout: [0.12, 0.12, 0.06],
    ears: [0.07, 0.14, color, 1.1],
    tail: [0.14, 0.06, -0.8, hind],
    marks: [[0.41, 0.46, 0.43, hind, 0, 0.705, -0.22]],
    masks: [
      [0.04, 0.12, 0.04, color, 0, -0.14, 0.14],
      ...horns(horn, 0.04, 0.08, -0.04, 0x6b6255),
      ...masks,
    ],
    swing: { rest: 0.5, amount: 0.5, speed: 0.6 },
  });
// A pig of this color, its snout long and hair shaggy (marks).
const pig = (size, leg, color, marks) =>
  beast({
    size,
    leg,
    thick: size[0] * 0.2,
    color,
    neck: [0.1, 1.2, size[0] * 0.7],
    head: [size[0] * 0.7, size[1] * 0.75, size[2] * 0.28],
    snout: [size[0] * 0.36, size[1] * 0.35, size[2] * 0.13, 0xd8a098],
    ears: [size[0] * 0.25, size[1] * 0.3, color, 0.4],
    tail: [0.18, 0.035, 0.4],
    marks,
    swing: { rest: 0.3, amount: 0.3, speed: 0.7 },
  });

// --- Cats and dogs.
// Spots on its sides: [y, z] each, s wide, at x from its middle.
const spots = (x, s, color, list) => list.map(([y, z]) => [0.02, s, s, color, x, y, z]);
const cat = ({ size: [w, h, l], leg, color, head = [0.26, 0.24, 0.24], ...more }) =>
  beast({
    size: [w, h, l],
    leg,
    thick: w * 0.32,
    color,
    neck: [0.16, 0.7, w * 0.55],
    head,
    snout: [0.15, 0.12, 0.09, 0xe8dcc8],
    ears: [0.08, 0.1],
    eye: 0xc8a030,
    front: true,
    swing: LOOK,
    ...more,
  });
const LION = 0xc89a58;
const MANE = 0x6a4220;
const lion = (male) =>
  cat({
    size: [0.48, 0.55, 1.35],
    leg: 0.6,
    color: LION,
    head: [0.36, 0.34, 0.34],
    tail: [0.8, 0.06, 1.1, LION, MANE],
    ...(male && { ears: null }),
    masks: male
      ? [
          [0.62, 0.66, 0.2, MANE, 0, -0.02, -0.06],
          [0.5, 0.5, 0.3, MANE, 0, -0.16, -0.22],
          [0.12, 0.1, 0.06, LION, 0.18, 0.33, -0.04],
        ]
      : [],
  });

// --- Apes, on their knuckles, and monkeys.
const limb = (way, x, y, z, w, color) =>
  mark([way, y, z, 0], part(box(w, y + w / 2, w), color, [x, (y + w / 2) / 2, z]));
const ape = (color, face, masks, back = color) => ({
  body: [
    part(box(0.62, 0.5, 0.5), color, [0, 0.82, 0.2]), // shoulders
    part(box(0.52, 0.46, 0.6), back, [0, 0.68, -0.22]),
    ...[-1, 1].flatMap((s) => [
      ...limb(s, s * 0.28, 0.75, 0.3, 0.16, color),
      ...limb(-s, s * 0.19, 0.48, -0.38, 0.17, color),
    ]),
  ],
  swing: {
    ...LOOK,
    geometry: mergeGeometries([
      part(box(0.34, 0.36, 0.34), color, [0, 0.1, 0.1]),
      part(box(0.25, 0.24, 0.06), face, [0, 0.02, 0.28]),
      part(box(0.28, 0.05, 0.05), color, [0, 0.16, 0.29]), // brow
      ...eyes(0.04, 0.02, 0.06, 0.1, 0.31),
      ...boxes(masks),
    ]),
    pivot: [0, 1.05, 0.38],
  },
});
// A monkey or lemur hopping about, its tail [length, width, radians hanging down, color, tip].
const monkey = (color, face, tailed, more = {}) =>
  beast({
    size: [0.2, 0.19, 0.4],
    leg: 0.22,
    thick: 0.06,
    color,
    neck: [0.06, 0.6, 0.12],
    head: [0.18, 0.18, 0.16],
    snout: [0.1, 0.08, 0.05, face],
    ears: [0.06, 0.08, face, 0.5],
    front: true,
    tail: tailed,
    hop: 0.25,
    swing: LOOK,
    ...more,
  });
const ringed = [0.1, 0.22, 0.34, 0.46].map((d) => [
  0.065,
  0.06,
  0.065,
  BLACK,
  0,
  0.37 + d * 0.98,
  -0.21 - d * 0.2,
  -0.2,
]); // its tail's rings

// --- Birds.
const bird = (more) => beast({ two: true, swing: PECK, ...more });
const hen = (color, comb, tailColor, high) =>
  bird({
    size: [0.2, 0.2, 0.34],
    leg: 0.14,
    thick: 0.03,
    color,
    shank: 0xd8a030,
    neck: [0.12, 0.3, 0.08],
    head: [0.08, 0.09, 0.1],
    snout: [0.03, 0.03, 0.05, 0xd8a030],
    wing: color,
    marks: [[0.1, 0.12 + high, 0.07, tailColor, 0, 0.34 + high / 2, -0.17, -0.4]],
    masks: [
      [0.02, 0.05, 0.08, comb, 0, 0.06, 0.006],
      [0.026, 0.05, 0.02, comb, 0, -0.06, 0.047],
    ],
  });

export const MORE_KINDS = {
  sable: sable(0x241a16, 0.75),
  sableCow: sable(0x5e3822, 0.5),
  kudu: kudu(true),
  kuduCow: kudu(false),
  reindeer: beast(reindeer),
  okapi: beast({
    size: [0.55, 0.7, 1.3],
    leg: 0.95,
    thick: 0.14,
    color: 0x3e2118,
    shank: 0xe4ddd0,
    rings: [
      [0.45, BLACK],
      [0.6, 0x3e2118],
      [0.74, 0x3e2118],
    ],
    neck: [0.8, 0.5, 0.26],
    head: [0.22, 0.24, 0.48, 0xc8b8a8],
    snout: [0.16, 0.16, 0.14, 0x2a2020],
    ears: [0.12, 0.24, 0x3e2118, 0.7],
    tail: [0.45, 0.05, 1.5, 0x3e2118, BLACK],
    marks: [1.05, 1.17, 1.29, 1.41].map((y) => [0.56, 0.05, 0.3, 0xe4ddd0, 0, y, -0.51]),
    masks: [[0.04, 0.12, 0.04, 0x3e2118, 0.06, 0.16, -0.1]],
  }),
  llama: beast({
    size: [0.48, 0.5, 1],
    leg: 0.6,
    thick: 0.12,
    color: 0xe6dccb,
    shank: 0xb89a78,
    neck: [0.75, 0.15, 0.22],
    head: [0.2, 0.22, 0.32],
    snout: [0.13, 0.13, 0.12, 0xb89a78],
    ears: [0.05, 0.16, 0xb89a78, 0.15],
    tail: [0.25, 0.12, 1.2],
    marks: [[0.5, 0.3, 0.6, 0x9a6a44, 0, 0.98, -0.1]],
    swing: LOOK,
  }),
  pony: beast({
    size: [0.5, 0.58, 1.2],
    leg: 0.55,
    thick: 0.13,
    color: 0x6b4226,
    neck: [0.5, 0.55, 0.24],
    head: [0.22, 0.25, 0.46],
    snout: [0.18, 0.18, 0.1, 0x4a2c1a],
    ears: [0.06, 0.12],
    tail: [0.6, 0.12, 1.4, 0xe8d8b0],
    masks: [
      [0.08, 0.5, 0.16, 0xe8d8b0, 0, -0.16, -0.36, 0.55], // mane
      [0.1, 0.12, 0.12, 0xe8d8b0, 0, 0.13, 0.02],
    ],
  }),
  wildAss: beast({
    size: [0.46, 0.52, 1.1],
    leg: 0.6,
    thick: 0.1,
    color: 0xa8a29a,
    shank: 0xe6e0d4,
    rings: [0.12, 0.24, 0.36, 0.48].map((y) => [y, BLACK]),
    neck: [0.5, 0.5, 0.22],
    head: [0.2, 0.23, 0.44],
    snout: [0.18, 0.17, 0.1, 0xe6e0d4],
    ears: [0.07, 0.26, 0xa8a29a, 0.25],
    tail: [0.5, 0.05, 1.5, 0xa8a29a, BLACK],
    marks: [[0.38, 0.05, 0.8, 0xe6e0d4, 0, 0.6, 0]],
    masks: [[0.06, 0.44, 0.08, 0x2a2622, 0, -0.16, -0.34, 0.5]],
  }),
  zebu: beast({
    size: [0.5, 0.55, 1.15],
    leg: 0.5,
    thick: 0.12,
    color: 0xb8a890,
    neck: [0.36, 0.8, 0.26],
    head: [0.24, 0.26, 0.38],
    snout: [0.19, 0.16, 0.1, 0x3a322c],
    ears: [0.08, 0.2, 0x9a8a74, 1.3],
    tail: [0.5, 0.05, 1.5, 0xb8a890, BLACK],
    marks: [
      [0.28, 0.24, 0.32, 0x8a7a66, 0, 1.12, 0.3], // hump
      [0.06, 0.22, 0.3, 0xa89880, 0, 0.45, 0.42], // dewlap
    ],
    masks: horns(0.24, 0.05, 0.12, -0.08, 0x3a3028, 0.2, 0.1),
  }),
  heath: beast({
    size: [0.5, 0.46, 0.85],
    leg: 0.32,
    thick: 0.09,
    color: 0x9c988e,
    shank: BLACK,
    neck: [0.26, 0.7, 0.24],
    head: [0.18, 0.2, 0.3, BLACK],
    snout: [0.13, 0.12, 0.06, 0x2a2622],
    ears: [0.06, 0.12, BLACK, 1.1],
    eye: 0xb09040,
    tail: [0.2, 0.08, 1.3],
    marks: [[0.56, 0.12, 0.75, 0x86827a, 0, 0.385, 0]], // fleece
    masks: horns(0.2, 0.05, 0.08, -0.04, 0x8a7a62, 0.9, 0.07),
  }),
  mouflon: beast({
    size: [0.4, 0.48, 0.95],
    leg: 0.45,
    thick: 0.09,
    color: 0x5e3a24,
    shank: 0xe0d6c6,
    neck: [0.34, 0.6, 0.22],
    head: [0.18, 0.2, 0.32],
    snout: [0.13, 0.12, 0.07, 0xe0d6c6],
    ears: [0.05, 0.1, 0x5e3a24, 1.2],
    tail: [0.1, 0.06, 1],
    marks: [
      [0.41, 0.28, 0.3, 0xd8ccb8, 0, 0.75, -0.08], // saddle
      [0.36, 0.05, 0.8, WHITE, 0, 0.45, 0],
    ],
    masks: curl(0.07, 0.12, 0x7a6448, 0.11),
  }),
  muntjac: beast({
    size: [0.24, 0.29, 0.62],
    leg: 0.32,
    thick: 0.055,
    color: 0x8b4a24,
    neck: [0.22, 0.7, 0.13],
    head: [0.13, 0.14, 0.22],
    snout: [0.09, 0.08, 0.07, 0x3a2416],
    ears: [0.07, 0.11, 0x8b4a24, 0.5],
    tail: [0.12, 0.06, 1.1, WHITE],
    masks: horns(0.1, 0.02, 0.05, -0.05, 0xc8b490, 0.4, 0.03),
  }),
  peacockGoat: goat(0xe4ded2, 0x4a4642, 0x3a3632, 0.3, [[0.03, 0.05, 0.26, BLACK, 0.085, 0, 0.04]]),
  stripedGoat: goat(0x2e2622, 0x2e2622, 0xc8bca8, 0.26, [
    [0.03, 0.04, 0.3, 0xd8ccb8, 0.085, -0.02, 0.03],
  ]),
  bison: beast({
    size: [0.85, 0.85, 1.8],
    leg: 0.65,
    thick: 0.2,
    color: 0x6a4a30,
    shank: 0x3a281c,
    neck: [0.25, 1.4, 0.5, 0x2e2018],
    head: [0.55, 0.6, 0.55, 0x2e2018],
    snout: [0.34, 0.3, 0.2, 0x1e1612],
    ears: [0.1, 0.14, 0x2e2018, 1.2],
    tail: [0.6, 0.06, 1.4, 0x6a4a30, 0x2e2018],
    marks: [
      [1, 1.18, 0.95, 0x3e2a1c, 0, 1.25, 0.5], // shaggy forequarters
      [0.7, 0.35, 0.75, 0x3e2a1c, 0, 1.98, 0.35], // hump
    ],
    masks: [
      [0.3, 0.35, 0.25, 0x1e1612, 0, -0.4, 0.05], // beard
      [0.14, 0.07, 0.07, 0x8a8070, 0.32, 0.18, 0],
      [0.06, 0.16, 0.06, 0x8a8070, 0.38, 0.27, 0],
    ],
    swing: { rest: 0.25, amount: 0.25, speed: 0.35 },
  }),
  minipig: pig([0.32, 0.32, 0.62], 0.14, 0x3a3432, [[0.33, 0.33, 0.2, 0xe0b0a4, 0, 0.3, 0.08]]),
  woollyPig: pig([0.55, 0.55, 1.1], 0.28, 0xb89a6c, [
    [0.58, 0.14, 0.95, 0xa0845a, 0, 0.45, 0],
    [0.4, 0.1, 1, 0xc8ac80, 0, 0.84, 0],
  ]),
  pygmyHippo: beast({
    size: [0.65, 0.6, 1.25],
    leg: 0.3,
    thick: 0.18,
    color: 0x4a4246,
    neck: [0.15, 1.2, 0.4],
    head: [0.4, 0.36, 0.42],
    snout: [0.36, 0.26, 0.2, 0x6a5a60],
    ears: [0.08, 0.09, 0x6a5a60],
    tail: [0.2, 0.05, 1.3],
    marks: [[0.55, 0.06, 1.1, 0x7a686c, 0, 0.29, 0]],
    swing: { rest: 0.25, amount: 0.25, speed: 0.5 },
  }),
  lion: lion(true),
  lioness: lion(false),
  cheetah: cat({
    size: [0.3, 0.36, 1.05],
    leg: 0.55,
    color: 0xd8aa60,
    head: [0.22, 0.21, 0.22],
    tail: [0.65, 0.07, 0.9, 0xd8aa60, BLACK],
    marks: spots(0.15, 0.06, BLACK, [
      [0.84, 0.4],
      [0.7, 0.28],
      [0.82, 0.14],
      [0.66, 0.02],
      [0.84, -0.12],
      [0.7, -0.26],
      [0.82, -0.4],
    ]),
    masks: [[0.02, 0.14, 0.02, BLACK, 0.06, -0.04, 0.105]], // tears
  }),
  snowLeopard: cat({
    size: [0.34, 0.36, 1],
    leg: 0.38,
    color: 0xc8c4b8,
    eye: 0x88a890,
    tail: [0.85, 0.12, 0.7, 0xc8c4b8, 0x4a4844],
    marks: spots(0.17, 0.09, 0x56524c, [
      [0.64, 0.36],
      [0.5, 0.2],
      [0.64, 0.04],
      [0.5, -0.12],
      [0.64, -0.28],
      [0.5, -0.42],
    ]),
  }),
  wildDog: beast({
    size: [0.27, 0.33, 0.8],
    leg: 0.42,
    thick: 0.08,
    color: 0x5e462e,
    neck: [0.24, 0.7, 0.17],
    head: [0.2, 0.2, 0.24],
    snout: [0.1, 0.1, 0.16, BLACK],
    ears: [0.13, 0.16, 0x2a2018, 0.2],
    front: true,
    tail: [0.36, 0.08, 0.9, 0x5e462e, WHITE],
    marks: [
      [0.28, 0.22, 0.18, 0xd8b070, 0, 0.6, 0.22],
      [0.28, 0.2, 0.14, BLACK, 0, 0.56, 0],
      [0.28, 0.16, 0.14, WHITE, 0, 0.6, -0.26],
    ],
    swing: LOOK,
  }),
  gorilla: ape(0x22201f, 0x141212, [[0.2, 0.14, 0.24, 0x22201f, 0, 0.32, 0.02]], 0x6a6866),
  gorillaCow: ape(0x2a2624, 0x161414, []),
  orangutan: ape(0xa0501e, 0x5a3a30, [
    [0.1, 0.26, 0.08, 0x4a3028, 0.17, 0.04, 0.24], // cheeks
    [0.16, 0.16, 0.06, 0xb05c24, 0, -0.14, 0.26], // beard
  ]),
  chimpanzee: ape(0x1c1a19, 0xa87c62, [[0.06, 0.12, 0.05, 0xa87c62, 0.19, 0.12, 0.08]]),
  macaque: monkey(0x8a7a64, 0xc8a890, [0.5, 0.04, 0.5]),
  squirrelMonkey: monkey(0xc8a048, WHITE, [0.45, 0.035, 0.4, 0x8a8050, BLACK], {
    masks: [
      [0.185, 0.06, 0.165, 0x4a4840, 0, 0.065, 0], // cap
      [0.08, 0.05, 0.05, BLACK, 0, -0.05, 0.115],
    ],
  }),
  woollyMonkey: monkey(0x4a4038, 0x2a2422, [0.5, 0.06, 0.7]),
  ringTailedLemur: monkey(0x9a948c, WHITE, undefined, {
    marks: [
      [0.06, 0.55, 0.06, WHITE, 0, 0.64, -0.265, -0.2], // tail, up
      ...ringed,
    ],
    masks: [[0.06, 0.06, 0.02, BLACK, 0.05, 0.03, 0.075]],
    eye: ORANGE,
  }),
  ruffedLemur: monkey(WHITE, BLACK, [0.5, 0.1, 0.6, BLACK], {
    shank: BLACK,
    marks: [[0.21, 0.2, 0.14, BLACK, 0, 0.315, 0.14]],
    head: [0.18, 0.18, 0.16, BLACK],
    masks: [[0.22, 0.1, 0.08, WHITE, 0, -0.06, -0.034]], // ruff
    eye: 0xd8b030,
  }),
  // Upright on its big feet and tail.
  kangaroo: {
    body: [
      part(box(0.36, 0.5, 0.42).rotateX(0.35), 0x9a6a4a, [0, 0.55, -0.08]),
      part(box(0.28, 0.45, 0.28).rotateX(0.25), 0x9a6a4a, [0, 0.92, 0.1]),
      part(box(0.2, 0.4, 0.05).rotateX(0.25), 0xd8c0a4, [0, 0.9, 0.25]), // chest
      ...boxes([[0.06, 0.32, 0.06, 0x7a5238, 0.15, 0.85, 0.3, -0.5]]), // arms
      ...[-1, 1].flatMap((s) =>
        mark(
          [s, 0.45, -0.08, 0],
          part(box(0.14, 0.36, 0.26), 0x8a5c40, [s * 0.18, 0.36, -0.06]),
          part(box(0.1, 0.22, 0.1), 0x7a5238, [s * 0.18, 0.14, -0.1]),
          part(box(0.1, 0.06, 0.42), 0x7a5238, [s * 0.18, 0.03, 0.06]),
        ),
      ),
      ...tail(
        [0.42, -0.25],
        [0.06, -1],
        part(box(0.14, 0.14, 0.5).rotateX(-0.5), 0x8a5c40, [0, 0.3, -0.45]),
        part(box(0.09, 0.09, 0.45).rotateX(-0.25), 0x7a5238, [0, 0.12, -0.82]),
      ),
    ],
    swing: {
      ...LOOK,
      geometry: mergeGeometries([
        part(box(0.14, 0.2, 0.14), 0x9a6a4a, [0, 0.06, 0]),
        part(box(0.17, 0.17, 0.24), 0x9a6a4a, [0, 0.2, 0.07]),
        part(box(0.11, 0.1, 0.12), 0x6a4630, [0, 0.17, 0.23]),
        ...boxes([[0.06, 0.2, 0.04, 0x9a6a4a, 0.06, 0.36, 0]]), // ears
        ...eyes(0.03, 0.03, 0.085, 0.23, 0.1),
      ]),
      pivot: [0, 1.08, 0.14],
    },
    hop: 0.3,
  },
  // Keeping watch upright.
  meerkat: beast({
    size: [0.12, 0.28, 0.11],
    leg: 0.08,
    thick: 0.045,
    two: true,
    color: 0xb89870,
    neck: [0.05, 0.2, 0.07],
    head: [0.09, 0.09, 0.11],
    snout: [0.04, 0.04, 0.05, 0x8a6a4a],
    ears: [0.025, 0.03, BLACK],
    front: true,
    tail: [0.24, 0.03, 1.25, 0xb89870, BLACK],
    marks: [
      [0.09, 0.2, 0.02, 0xe0d0b4, 0, 0.2, 0.055],
      [0.03, 0.14, 0.03, 0xa88860, 0.055, 0.25, 0.064],
    ],
    masks: [[0.035, 0.03, 0.02, BLACK, 0.024, 0.016, 0.049]],
    swing: { axis: "y", amount: 0.9, speed: 1 },
  }),
  porcupine: beast({
    size: [0.28, 0.28, 0.55],
    leg: 0.14,
    thick: 0.07,
    color: 0x2a2422,
    neck: [0.1, 1, 0.15],
    head: [0.16, 0.16, 0.2],
    snout: [0.11, 0.1, 0.06, 0x4a4240],
    ears: [0.05, 0.05],
    marks: [
      [0.36, 0.12, 0.45, 0xd8d0c0, 0, 0.42, -0.14, 0.35], // quills
      [0.3, 0.08, 0.4, BLACK, 0, 0.48, -0.22, 0.5],
      [0.08, 0.18, 0.1, 0xd8d0c0, 0, 0.46, 0.18, -0.5], // crest
    ],
  }),
  urson: beast({
    size: [0.3, 0.3, 0.5],
    leg: 0.14,
    thick: 0.08,
    color: 0x3a3028,
    neck: [0.08, 1, 0.16],
    head: [0.17, 0.16, 0.18],
    snout: [0.11, 0.1, 0.05, 0x5a4a3e],
    ears: [0.04, 0.04],
    tail: [0.2, 0.12, 0.9],
    marks: [[0.34, 0.1, 0.42, 0xa89868, 0, 0.42, -0.06, 0.15]],
  }),
  otter: beast({
    size: [0.19, 0.18, 0.55],
    leg: 0.12,
    thick: 0.06,
    color: 0x5a4636,
    neck: [0.14, 0.9, 0.13, 0xb8a48c],
    head: [0.16, 0.13, 0.17],
    snout: [0.1, 0.07, 0.04, 0xb8a48c],
    ears: [0.03, 0.03],
    tail: [0.4, 0.09, 0.4],
    swing: LOOK,
  }),
  nutria: beast({
    size: [0.25, 0.24, 0.46],
    leg: 0.09,
    thick: 0.06,
    color: 0x6a4c30,
    neck: [0.06, 1, 0.16],
    head: [0.17, 0.16, 0.2],
    snout: [0.12, 0.1, 0.05, 0xd8d0c4],
    ears: [0.04, 0.03],
    tail: [0.36, 0.035, 0.45, 0x8a7a6a],
    masks: [[0.05, 0.05, 0.02, ORANGE, 0, -0.08, 0.145]], // teeth
  }),
  guineaPig: beast({
    size: [0.14, 0.12, 0.25],
    leg: 0.035,
    thick: 0.035,
    color: 0xe8e0d0,
    neck: [0.03, 1, 0.1],
    head: [0.11, 0.1, 0.12, 0x9a5a2c],
    snout: [0.06, 0.05, 0.02, 0xe8b8a8],
    ears: [0.035, 0.03, 0x4a3a30, 0.8],
    marks: [[0.146, 0.125, 0.09, 0x2a2422, 0, 0.1, -0.05]],
  }),
  rabbit: beast({
    size: [0.16, 0.17, 0.3],
    leg: 0.07,
    thick: 0.05,
    color: 0x8a8e98,
    neck: [0.06, 0.6, 0.1],
    head: [0.11, 0.11, 0.14],
    snout: [0.06, 0.05, 0.03, 0xd8d4d0],
    ears: [0.04, 0.17],
    marks: [
      [0.12, 0.04, 0.24, WHITE, 0, 0.07, 0],
      [0.06, 0.06, 0.06, WHITE, 0, 0.18, -0.16],
    ],
    hop: 0.12,
    swing: LOOK,
  }),
  frog: {
    body: [
      part(box(0.13, 0.07, 0.18), 0x4fa03a, [0, 0.06, 0]),
      ...boxes([[0.04, 0.04, 0.04, 0x4fa03a, 0.04, 0.11, 0.06]]), // its eyes' bumps
      ...eyes(0.025, 0.025, 0.06, 0.112, 0.07),
      ...[-1, 1].flatMap((s) => [
        ...mark(
          [s, 0.06, -0.05, 0],
          part(box(0.04, 0.07, 0.1), 0x3f8a2e, [s * 0.075, 0.035, -0.05]),
        ),
        ...mark(
          [-s, 0.05, 0.06, 0],
          part(box(0.03, 0.05, 0.03), 0x3f8a2e, [s * 0.06, 0.025, 0.06]),
        ),
      ]),
    ],
    hop: 0.15,
  },
  lizard: beast({
    size: [0.08, 0.05, 0.22],
    leg: 0.03,
    thick: 0.03,
    color: 0x3f9a3c,
    neck: [0.07, 1.35, 0.045],
    head: [0.06, 0.045, 0.09, 0x3a78a8],
    snout: [0.04, 0.03, 0.04],
    tail: [0.34, 0.03, 0.1],
    swing: LOOK,
  }),
  ostrich: bird({
    size: [0.55, 0.5, 0.9],
    leg: 0.95,
    thick: 0.09,
    color: BLACK,
    shank: 0xd8a898,
    neck: [0.95, 0.15, 0.09, 0xd8a898],
    head: [0.13, 0.12, 0.18, 0xc89888],
    snout: [0.09, 0.05, 0.1, 0xc8a070],
    tail: [0.3, 0.2, -0.2, WHITE],
    marks: [[0.1, 0.25, 0.3, WHITE, 0.26, 1.15, -0.2]],
    swing: { rest: 0.8, amount: 0.8, speed: 0.4 },
  }),
  pelican: {
    body: [
      part(box(0.42, 0.34, 0.8), WHITE, [0, 0.1, 0]),
      ...boxes([[0.08, 0.2, 0.6, 0xe0d8d4, 0.2, 0.22, -0.06]]), // wings
      part(box(0.2, 0.1, 0.2), WHITE, [0, 0.2, -0.45]), // tail
      part(box(0.1, 0.5, 0.1), WHITE, [0, 0.42, 0.36]), // neck
      part(box(0.14, 0.13, 0.2), WHITE, [0, 0.68, 0.4]),
      part(box(0.07, 0.04, 0.5), 0xe8b060, [0, 0.67, 0.72]), // beak
      part(box(0.08, 0.1, 0.4), ORANGE, [0, 0.61, 0.68]), // pouch
      ...eyes(0.03, 0.03, 0.07, 0.7, 0.42),
      ...legs(0.05, 0.25, 0.1, 0, ORANGE, { at: -0.3, tucked: true }),
    ],
    ring: 2,
    pace: 0.35,
    swims: true,
  },
  peacock: bird({
    size: [0.24, 0.26, 0.45],
    leg: 0.28,
    thick: 0.035,
    color: 0x1a4a9a,
    shank: 0x8a8070,
    neck: [0.32, 0.15, 0.09],
    head: [0.09, 0.09, 0.12],
    snout: [0.03, 0.03, 0.06, 0xd8d0c0],
    wing: 0xa08868,
    tail: [1.3, 0.14, 0.18, 0x2a7a4a, 0x2a50a0],
    masks: [[0.02, 0.1, 0.06, 0x2a60c0, 0, 0.08, -0.02]], // crest
  }),
  hen: hen(0xe6e2da, 0xc8281e, 0x2a2826, 0),
  rooster: hen(0xa8521e, 0xd8201a, 0x1c3a30, 0.16),
  pheasant: bird({
    size: [0.2, 0.2, 0.38],
    leg: 0.16,
    thick: 0.03,
    color: 0xa8521e,
    shank: 0x8a8070,
    neck: [0.16, 0.3, 0.08, 0x1c5a3c],
    head: [0.08, 0.08, 0.1, 0x1c5a3c],
    snout: [0.03, 0.03, 0.05, 0xd8d0a0],
    wing: 0x8a4420,
    tail: [0.55, 0.06, -0.05, 0xb08a58],
    masks: [
      [0.085, 0.04, 0.06, 0xc8201a, 0, 0.01, 0.015],
      [0.1, 0.03, 0.11, WHITE, 0, -0.1, -0.05], // collar
    ],
    flies: 4,
  }),
  jay: bird({
    size: [0.12, 0.12, 0.2],
    leg: 0.07,
    thick: 0.02,
    color: 0xb8988a,
    shank: 0x8a7a6a,
    neck: [0.04, 0.4, 0.07],
    head: [0.08, 0.08, 0.09],
    snout: [0.025, 0.025, 0.04, BLACK],
    wing: 0x3a6ac0,
    tail: [0.14, 0.05, 0.1, BLACK],
    flies: 5,
  }),
  kea: bird({
    size: [0.16, 0.18, 0.3],
    leg: 0.09,
    thick: 0.035,
    color: 0x5a6a30,
    shank: 0x4a4a44,
    neck: [0.08, 0.4, 0.1],
    head: [0.1, 0.1, 0.12],
    snout: [0.03, 0.06, 0.06, 0x3a3834],
    wing: 0x6a6a2a,
    tail: [0.18, 0.08, 0.4, 0x3a5a4a],
    flies: 5,
  }),
  owl: bird({
    size: [0.28, 0.44, 0.26],
    leg: 0.1,
    thick: 0.06,
    color: 0x8a6a42,
    shank: 0xb89a6a,
    neck: [0.14, 0.1, 0.18],
    head: [0.24, 0.2, 0.2],
    snout: [0.04, 0.06, 0.04, BLACK],
    ears: [0.04, 0.12, 0x4a3420, 0.3],
    eye: ORANGE,
    front: true,
    wing: 0x6a4c2e,
    marks: [
      [0.2, 0.04, 0.02, 0x4a3420, 0, 0.4, 0.13],
      [0.2, 0.04, 0.02, 0x4a3420, 0, 0.28, 0.13],
    ],
    flies: 5,
    swing: { axis: "y", amount: 1.2, speed: 0.5 },
  }),
  hornbill: bird({
    size: [0.3, 0.34, 0.6],
    leg: 0.36,
    thick: 0.06,
    color: BLACK,
    neck: [0.3, 0.2, 0.13],
    head: [0.14, 0.15, 0.18, 0xc8281e],
    snout: [0.06, 0.09, 0.24, BLACK],
    tail: [0.3, 0.12, 0.4],
    wing: BLACK,
    masks: [
      [0.1, 0.12, 0.1, 0xc8281e, 0, -0.12, 0.03], // throat
      [0.05, 0.06, 0.14, BLACK, 0, 0.08, 0.1], // casque
    ],
  }),
};
