// An electric cargo bike, low-poly, long and flat as a racer: a white frame with its battery, a
// long platform between a small front wheel and the big rear one on black disc wheels with a blue
// ring along the tire and a blue three-pointed star; on it a low white body with a gray floor
// where a young father in a cap and before him the mother with long hair lie back in red bucket
// seats, their legs stretched out ahead, his hands on the top of her seat's back; a head light, a
// red tail light under the saddle and blue lights on the body's stern; ridden by their little
// daughter in a pink cap, her hands on a handlebar swept back to them (driver, shown while it is
// driven, src/main.js), pedalling. Driven as in src/drive.js, fast and nimble, leaning hard into
// turns and its tail sliding out a little, the rings brighter the faster it goes; fire (Space,
// the Boost button or the mouse) shoots it off ahead, pressed ahead or not, the parents waving
// their arms up, the stern's lights glowing and trailing blue tails along its way, the view wider
// (fov); stop (Q, the Near button) looks from close behind the girl, and back. The camera follows
// behind, swinging out in turns and falling back with speed.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TIRE, part } from "./parts.js";
import { createDriving } from "./drive.js";
import { CRANKSET } from "./bike.js";
import { CRANKS, HAND_Y, PIVOTS, RIDE_ARM, createCrowd, turnArm } from "./people.js";

const WHITE = 0xf2f2f0;
const BLACK = 0x1d1f22;
const GRAY = 0x6c7480;
const RED = 0xd8323c;
const BLUE = 0x3d8bff;
const TAIL = 0xff2020;
// The axles' z (the rear clear of the girl's heels) and the wheels' radii, built with the middle
// between the axles at MID.
const [REAR, FRONT] = [-1.1, 2.68];
const MID = (REAR + FRONT) / 2;
const [R_REAR, R_FRONT] = [0.33, 0.25];
// The rear tire is FAT meters thick round (the front's 0.03), its rim as the front's: its axle
// AXLE meters up, the tire on the ground.
const FAT = 0.04;
const AXLE = R_REAR - 0.06 + 2 * FAT;
const STAYS = REAR - 0.02; // the stays' ends' z, so they cover the axle's
// The head tube in line with the fork: its point y meters up, its foot (HEAD) where the fork turns,
// clear of the tire, and where the frame meets it (NECK).
const NECK = [0, 0.62, 2.46];
const onFork = (y) => [0, y, FRONT + ((y - R_FRONT) * (NECK[2] - FRONT)) / (NECK[1] - R_FRONT)];
const HEAD = onFork(0.51);
const STEM = [0, 0.8, -0.2]; // where the handlebar's column turns
// The body round the seats, from the stern to its front before the front wheel: [z, half its
// width, its bottom's and top's y] along it.
const BODY = [
  [0, 0.34, 0.35, 0.52],
  [0.35, 0.5, 0.35, 0.5],
  [1.85, 0.5, 0.35, 0.5],
  [2.2, 0.42, 0.35, 0.52],
];
const WALL = 0.025; // the body's walls' thickness, out from BODY
// The parents in their seats, the father behind, lying back RECLINE radians, their hips SEAT meters
// up: [z of the hips, size, radians the arms reach on ahead (his down to her seat's back's top,
// hers relaxed), meters the seat's back is behind the hips] each.
// Boosting, their arms go CHEER radians on ahead (over their heads), waving WAVE radians either way.
const [SEAT, RECLINE] = [0.5, 0.4];
const PARENTS = [
  [0.6, 1, 0.5, 0.124],
  [1.35, 0.92, 0.1, 0.1],
];
const [CHEER, WAVE] = [2.3, 0.3];
// The girl leans LEAN radians (about her feet), SIZE as big as made, her hips on the saddle (HIPS:
// y, z); the handlebar's middle at BAR.
const [LEAN, SIZE, HIPS, BAR] = [0.25, 0.62, [0.75, -0.75], [0, 0.93, -0.27]];
// Where one is placed, [y, z], with its hips at hips ([y, z]), size as big, tilted ahead tilt
// radians about its feet.
const seated = ([y, z], size, tilt) => [
  y - PIVOTS[0] * size * Math.cos(tilt),
  z - PIVOTS[0] * size * Math.sin(tilt),
];
const RIDER = seated(HIPS, SIZE, LEAN);
// Where a point of her body's frame ([y, z]) is, as she is placed: [y, z].
const onRider = ([y, z]) => {
  const [c, n] = [Math.cos(LEAN), Math.sin(LEAN)];
  return [RIDER[0] + SIZE * (y * c - z * n), RIDER[1] + SIZE * (y * n + z * c)];
};
// Her right hand ([x, y, z]; the left mirrored): a woman's at x 0.235 (src/people.js), her arms
// RIDE_ARM ahead; where the pedals turn (BB): ride's cranks (src/people.js, CRANKS).
const HAND = [0.235 * SIZE, ...onRider(turnArm(-RIDE_ARM, HAND_Y))];
const BB = [0, ...onRider(CRANKS.ride)];
const MOTHER = {
  skin: 0xf1c7a5,
  hair: 0x6a4020,
  top: 0x7fb8a0,
  bottom: 0x2f3b55,
  shoes: 0xffffff,
  head: "long",
};
const FATHER = {
  skin: 0xe0b090,
  hair: 0x3a2a1c,
  top: 0xffffff,
  bottom: 0x3a3f47,
  shoes: 0xf2f2f2,
  hat: 0x222222,
  head: "cap",
};
const GIRL = {
  skin: 0xf1c7a5,
  hair: 0x6a4020,
  top: 0xffd24a,
  bottom: 0xf28fb0,
  shoes: 0xffffff,
  hat: 0xff5fa8,
  head: "longcap",
};
// Radians a second the pedals turn while it speeds up, the motor helping, and more per m/s.
const [CADENCE, FASTER] = [2, 0.25];
const SPIN = 0.2; // radians a wheel is shown turning per frame at most
// Radians it leans into a turn and its tail slides out at most, from FIRM m/s on.
const [ROLL, SLIDE, FIRM] = [0.26, 0.12, 6];
// Boosting, eased to it EASE times a second: the view KICK degrees wider; the rings RING more bright
// at top speed.
const [EASE, RING, KICK] = [4, 0.4, 10];
// The tails behind the stern's lights: a point every STEP meters gone, TRAIL of them kept, at most
// LENGTH meters long, BROAD meters wide at the light, narrowing and fading to nothing at the end.
const [TRAIL, STEP, LENGTH] = [20, 0.2, 3.5];
// The stern's blue lights, long and thin, on the body's slanted stern corners (its sides from
// BODY's first point to its second) a third of the way along, half way up, just out of them: the
// middle [x, y, z] of the one at +x and the radians it is turned (the other mirrored); LIGHT meters
// long, BROAD of it across, as wide as the tails start; DIM as bright but boosting.
const STERN = (() => {
  const [[z0, w0, bottom, top], [z1, w1]] = BODY;
  const [dx, dz] = [w1 - w0, z1 - z0];
  const [out, along] = [(WALL + 0.008) / Math.hypot(dx, dz), 0.3];
  const at = [w0 + along * dx + out * dz, (bottom + top) / 2, z0 + along * dz - out * dx];
  return { at, turn: Math.atan2(-dz, dx) };
})();
const [LIGHT, DIM] = [0.16, 0.5];
const BROAD = LIGHT * Math.cos(STERN.turn);
const SPEC = {
  max: 28,
  back: 5,
  accelerate: 12,
  brake: 20,
  roll: 2,
  steer: 0.8,
  grip: 250,
  spin: 0,
  react: 8,
  axles: FRONT - REAR,
  half: 2.25,
  width: 1.05,
};
const BOOST = { ...SPEC, max: 40, accelerate: 30 };
// The camera's eye and where it looks, following behind and close behind the girl, in its frame;
// following, it swings out SWAY radians at most as it turns, back behind LAG times a second (BACK
// times steering let go), and falls back PULL times as far more at top speed. Hidden from there, it
// is seen from close behind till HOLD seconds after; between the two the view eases NEAR times a
// second.
const BEHIND = { eye: [0, 4.5, -8], ahead: [0, 0.6, 5] };
const EYES = { eye: [0, 2.6, -6], ahead: [0, 0.2, 2.5] };
const [SWAY, LAG, BACK, PULL] = [0.8, 1.5, 4, 0.35];
const [HOLD, NEAR] = [1, 6];

// A tube of radius r from one point to another.
const UP = new THREE.Vector3(0, 1, 0);
function tube(from, to, r, color) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  const geometry = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6).applyQuaternion(turn);
  return part(geometry, color, a.add(b).multiplyScalar(0.5).toArray());
}
const box = (w, h, d, color, at) => part(new THREE.BoxGeometry(w, h, d), color, at);
// A quad through the corners a, b, c, d ([x, y, z] each, in turn round it), seen from both sides.
const quad = (a, b, c, d, color) =>
  part(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute([a, b, c, a, c, d, a, c, b, a, d, c].flat(), 3),
    ),
    color,
    [0, 0, 0],
  );
// A wheel of rim radius r across x, its middle at the origin: a tire tire meters thick round (sides
// round it), the black disc and its axle, axle meters long; on both of the disc's faces a blue ring
// along the tire and inside it a three-pointed star, to see it turn (unlit, apart).
const wheel = (r, axle, tire = 0.03, sides = 5) => [
  mergeGeometries([
    part(
      new THREE.TorusGeometry(r - 0.06 + tire, tire, sides, 24).rotateY(Math.PI / 2),
      TIRE,
      [0, 0, 0],
    ),
    part(new THREE.CylinderGeometry(0.015, 0.015, axle, 8).rotateZ(Math.PI / 2), BLACK, [0, 0, 0]),
    part(
      new THREE.CylinderGeometry(r - 0.04, r - 0.04, 0.03, 18).rotateZ(Math.PI / 2),
      BLACK,
      [0, 0, 0],
    ),
  ]),
  mergeGeometries(
    [-1, 1].flatMap((s) => [
      part(new THREE.RingGeometry(r - 0.09, r - 0.055, 18).rotateY((s * Math.PI) / 2), BLUE, [
        s * 0.018,
        0,
        0,
      ]),
      ...[0, 1, 2].map((k) =>
        part(
          new THREE.BoxGeometry(0.004, r - 0.09, 0.03)
            .translate(0, (r - 0.09) / 2, 0)
            .rotateX((k * 2 * Math.PI) / 3),
          BLUE,
          [s * 0.019, 0, 0],
        ),
      ),
    ]),
  ),
];
// Parts merged and moved so that pivot is their origin.
const around = (parts, [x, y, z]) => mergeGeometries(parts).translate(-x, -y, -z);
// The body (BODY): its floor and its walls, WALL thick.
function body() {
  // Outward normals ([x, z]) of the stern, the sides at +x and the front.
  const normals = [
    [0, -1],
    ...BODY.slice(1).map(([z, w], k) => {
      const [dx, dz] = [w - BODY[k][1], z - BODY[k][0]];
      return [dz / Math.hypot(dx, dz), -dx / Math.hypot(dx, dz)];
    }),
    [0, 1],
  ];
  // Per point of BODY the wall's edges at side s: inner bottom and top, outer top and bottom.
  const edges = (s) =>
    BODY.map(([z, w, bottom, top], k) => {
      const [[ax, az], [bx, bz]] = [normals[k], normals[k + 1]];
      const out = WALL / (1 + ax * bx + az * bz);
      const [x, ox, oz] = [s * w, s * (w + out * (ax + bx)), z + out * (az + bz)];
      return [
        [x, bottom, z],
        [x, top, z],
        [ox, top, oz],
        [ox, bottom, oz],
      ];
    });
  const [right, left] = [edges(1), edges(-1)];
  const ring = [...right, ...left.toReversed()];
  return [
    ...ring.flatMap((from, k) => {
      const to = ring[(k + 1) % ring.length];
      return from.map((p, i) => {
        const j = (i + 1) % 4;
        return quad(p, to[i], to[j], from[j], WHITE);
      });
    }),
    ...right.slice(1).map(([p], k) => quad(left[k][0], right[k][0], p, left[k + 1][0], GRAY)),
  ];
}
// The arch under the handlebar: one tube of radius r, mitered at its corners.
function arch(r) {
  const path = [
    [0.22, 0.33],
    [0.14, 0.8],
    [-0.14, 0.8],
    [-0.22, 0.33],
  ];
  // Across each stretch, in its plane.
  const across = path.slice(1).map(([x, y], k) => {
    const [dx, dy] = [x - path[k][0], y - path[k][1]];
    return [-dy / Math.hypot(dx, dy), dx / Math.hypot(dx, dy)];
  });
  const geometry = new THREE.CylinderGeometry(r, r, 3, 6, 3, true); // a ring per point of path
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const k = Math.round(1.5 - position.getY(i));
    const [[ax, ay], [bx, by]] = [across[Math.max(k - 1, 0)], across[Math.min(k, 2)]];
    const out = position.getX(i) / (1 + ax * bx + ay * by);
    position.setXY(i, path[k][0] + out * (ax + bx), path[k][1] + out * (ay + by));
  }
  return part(geometry, WHITE, [0, 0, STEM[2]]);
}
// A bucket seat for hips at y, z, lying back RECLINE radians: its pan and back, SEAT_WIDE meters
// wide, so his legs pass hers, and no side of theirs lies on another. Its back's front is behind
// meters behind the hips' line, a little in their backs, else it flickers.
const SEAT_WIDE = 0.31;
function bucket(y, z, behind) {
  const [uy, uz] = [Math.cos(RECLINE), -Math.sin(RECLINE)]; // up along the back
  const end = (behind + 0.08 + 0.05 * uz) / uy; // the pan's, where the back's rear meets its top
  return [
    // From just above the floor to under the thighs, where the hips' lowest edge is.
    box(SEAT_WIDE, y - 0.401, 0.18 + end, RED, [0, (y + 0.301) / 2, z + (0.18 - end) / 2]),
    part(new THREE.BoxGeometry(SEAT_WIDE, 0.49, 0.08).rotateX(-RECLINE), RED, [
      0,
      y + 0.22 * uy + (behind + 0.04) * uz,
      z + 0.22 * uz - (behind + 0.04) * uy,
    ]),
  ];
}

// One per place ({ x, y, z, heading }), each { group, material, update, half, width, eye, ahead,
// fov (degrees wider the view), driver, wheels (those splashing, src/splash.js) }; boost and world
// as for the police cars (src/police.js).
export function createCargoBikes(places, boost, world) {
  const frame = mergeGeometries([
    ...[-1, 1].flatMap((s) => [
      // From the rear axle wide of the tire and pedals: to the platform's end and up to the saddle.
      tube([s * 0.07, AXLE, STAYS], [s * 0.22, 0.3, -0.3], 0.018, WHITE), // chainstay
      tube([s * 0.07, AXLE, STAYS], [s * 0.07, 0.6, -0.72], 0.016, WHITE), // seat stay
      box(0.05, 0.1, 2.67, WHITE, [s * 0.22, 0.295, 1.035]), // platform rail, just under the floor
      tube([s * 0.2, 0.33, 2.36], NECK, 0.03, WHITE), // up to the head tube
    ]),
    // Thin and narrow by the pedals, so her shoes pass them.
    tube(BB, [0, 0.62, -0.7], 0.011, WHITE), // seat tube
    box(0.16, 0.025, 0.025, WHITE, [0, 0.6, -0.72]), // the seat stays' bridge
    tube([0, 0.62, -0.7], [0, 0.68, -0.73], 0.016, BLACK), // seat post
    box(0.12, 0.04, 0.2, BLACK, [0, 0.7, -0.75]), // saddle
    box(0.4, 0.098, 0.28, 0x3a3f47, [0, 0.295, -0.14]), // battery, filling the frame, 1 mm in
    arch(0.03),
    tube(BB, [0, 0.32, -0.3], 0.011, WHITE), // down to the platform
    ...[-0.3, 2.36].map((z) => box(0.49, 0.1, 0.05, WHITE, [0, 0.295, z])), // platform ends
    tube(HEAD, onFork(0.7), 0.035, WHITE), // head tube
    part(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10).rotateZ(Math.PI / 2), BLACK, BB), // motor
    ...body(),
    ...PARENTS.flatMap(([z, , , behind]) => bucket(SEAT, z, behind)),
  ]);
  // Unlit, so they shine: the head and tail lights.
  const lit = mergeGeometries([
    box(0.08, 0.05, 0.05, 0xffffff, [0, 0.62, 2.51]),
    box(0.12, 0.04, 0.03, TAIL, [0, 0.7, -0.865]),
  ]);
  // The stern's blue lights, apart: brighter boosting.
  const nozzles = mergeGeometries(
    [-1, 1].map((s) => {
      const [x, y, z] = STERN.at;
      return part(new THREE.BoxGeometry(LIGHT, 0.025, 0.015).rotateY(s * STERN.turn), BLUE, [
        s * x,
        y,
        z,
      ]);
    }),
  );
  const [top, foot] = [HEAD, onFork(R_FRONT - 0.014)].map(([, y, z]) => (x) => [x, y, z]);
  const fork = around(
    [
      tube(top(-0.066), top(0.066), 0.02, WHITE), // crown
      ...[-1, 1].map((s) => tube(top(s * 0.05), foot(s * 0.05), 0.016, WHITE)), // over the axle's ends
    ],
    HEAD,
  );
  // The handlebar across its column's top, its ends swept back to grips in her hands.
  const bar = around(
    [
      tube(STEM, BAR, 0.02, BLACK), // column
      box(0.4, 0.03, 0.03, BLACK, BAR),
      ...[-1, 1].flatMap((s) => {
        const [x, y, z] = HAND;
        return [
          tube([s * 0.2, BAR[1], BAR[2]], [s * x, y, z + 0.05], 0.015, BLACK),
          box(0.035, 0.035, 0.1, BLACK, [s * x, y, z]), // grip
        ];
      }),
    ],
    STEM,
  );
  // Their axles end in the stays and the fork.
  const wheels = [wheel(R_REAR, 0.14, FAT, 8), wheel(R_FRONT, 0.1)];
  const litMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });

  return places.map((place) => {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const rings = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });
    const tails = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // group follows the ground (and the camera it), model leans and slides in it.
    const group = new THREE.Group();
    group.rotation.order = "YXZ"; // heading first, then pitch
    const model = new THREE.Group();
    group.add(model);
    const mesh = (geometry, at, own = material) => {
      const m = new THREE.Mesh(geometry, own);
      m.position.set(...at);
      return m;
    };
    const steered = mesh(fork, HEAD);
    const handlebar = mesh(bar, STEM);
    const crank = mesh(CRANKSET, BB);
    const spinning = [
      [[0, AXLE, REAR], AXLE],
      [[0, R_FRONT - HEAD[1], FRONT - HEAD[2]], R_FRONT],
    ].map(([at, r], k) => {
      const turning = mesh(wheels[k][0], at);
      turning.add(new THREE.Mesh(wheels[k][1], rings));
      return [turning, r];
    });
    steered.add(spinning[1][0]);
    const parents = [
      ["man", FATHER],
      ["woman", MOTHER],
    ].map(([body, look]) => {
      const crowd = createCrowd(body, 1, false);
      crowd.dress(0, look, "straddle");
      return crowd;
    });
    const girl = createCrowd("woman", 1, false);
    girl.dress(0, GIRL, "ride");
    const driver = new THREE.Group();
    driver.add(girl.mesh);
    for (const crowd of [...parents, girl]) crowd.mesh.frustumCulled = false; // it moves
    const inner = new THREE.Group(); // its parts, the middle between the axles at the origin
    inner.position.z = -MID;
    inner.add(mesh(frame, [0, 0, 0]), mesh(lit, [0, 0, 0], litMaterial), steered, handlebar);
    inner.add(mesh(nozzles, [0, 0, 0], glowing), crank);
    inner.add(spinning[0][0], ...parents.map(({ mesh }) => mesh), driver);
    model.add(inner);
    // The tails: each its light (in inner), the points it passed (in the world, latest first) and
    // its mesh, drawn in group's frame.
    const trails = [-1, 1].map((side) => {
      const light = new THREE.Object3D();
      light.position.set(side * STERN.at[0], STERN.at[1], STERN.at[2]);
      inner.add(light);
      const geometry = new THREE.BufferGeometry();
      for (const name of ["position", "color"]) {
        const a = new THREE.BufferAttribute(new Float32Array(6 * TRAIL), 3);
        geometry.setAttribute(name, a.setUsage(THREE.DynamicDrawUsage));
      }
      geometry.setIndex(
        [...Array(TRAIL - 1)].flatMap((_, i) => {
          const k = 2 * i;
          return [k, k + 1, k + 2, k + 1, k + 3, k + 2];
        }),
      );
      const tail = new THREE.Mesh(geometry, tails);
      tail.frustumCulled = false;
      group.add(tail);
      return { light, points: [], tail };
    });
    const [at, color, toLocal] = [new THREE.Vector3(), new THREE.Color(), new THREE.Matrix4()];
    // Its points in group's frame and meters along it from the light.
    const local = Array.from({ length: TRAIL }, () => new THREE.Vector3());
    const along = new Float32Array(TRAIL);
    // A tail from its light back along the points it passed (kept while driven, on), as bright as
    // shown.
    function draw({ light, points, tail }, on, shown) {
      light.getWorldPosition(at);
      if (!on) points.length = 0;
      else if (!points.length || points[0].distanceTo(at) > STEP)
        points.unshift(points.length < TRAIL - 1 ? at.clone() : points.pop().copy(at));
      tail.visible = shown > 0.01 && points.length > 0;
      if (!tail.visible) return;
      local[0].copy(at).applyMatrix4(toLocal);
      let n = 1;
      for (; n <= points.length && along[n - 1] < LENGTH; n++) {
        const [p, q] = [local[n - 1], local[n].copy(points[n - 1]).applyMatrix4(toLocal)];
        const d = p.distanceTo(q);
        if (along[n - 1] + d > LENGTH) q.lerpVectors(p, q, (LENGTH - along[n - 1]) / d); // cut there
        along[n] = Math.min(LENGTH, along[n - 1] + d);
      }
      const { position, color: colors } = tail.geometry.attributes;
      for (let i = 0; i < n; i++) {
        const [p, q] = [local[Math.max(i - 1, 0)], local[Math.min(i + 1, n - 1)]];
        const t = along[i] / (along[n - 1] || 1);
        const w = ((BROAD / 2) * (1 - t)) / (Math.hypot(q.x - p.x, q.z - p.z) || 1);
        const [ox, oz] = [(q.z - p.z) * w, (p.x - q.x) * w];
        const { x, y, z } = local[i];
        position.setXYZ(2 * i, x + ox, y, z + oz);
        position.setXYZ(2 * i + 1, x - ox, y, z - oz);
        color.set(BLUE).multiplyScalar(shown * (1 - t) ** 2);
        for (const k of [2 * i, 2 * i + 1]) colors.setXYZ(k, color.r, color.g, color.b);
      }
      tail.geometry.setDrawRange(0, 6 * (n - 1));
      position.needsUpdate = colors.needsUpdate = true;
    }

    const spec = { ...SPEC };
    const driving = createDriving(place, spec, world);
    const s = driving.state;
    const [eye, ahead] = [[...BEHIND.eye], [...BEHIND.ahead]];
    const from = new THREE.Vector3();
    // s.rolled at the last frame; the pedals' radians; its heading at the last frame and radians
    // the following camera is turned off behind it; how far boosting shows and the view is near (0
    // to 1); seconds it stays near.
    let [rolled, pedals, heading, swing, up, near, hold] = [0, 0, 0, 0, 0, 0, 0];

    // Driven by input (createDriving), else in its place.
    function update(seconds, dt, input) {
      const boosting = !!input?.fire;
      Object.assign(spec, boosting ? BOOST : SPEC);
      const steer = boosting ? { ...input, climb: 1 } : input; // boosting, full speed ahead
      driving.step(dt, steer);
      group.position.set(s.x, s.y, s.z);
      group.rotation.set(s.pitch, s.heading, 0);
      group.scale.setScalar(boost(group.position));
      const firm = Math.min(1, Math.abs(s.speed) / FIRM);
      model.rotation.set(0, s.turn * SLIDE * firm, -s.turn * ROLL * firm);
      const turned = s.rolled - rolled;
      rolled = s.rolled;
      for (const [wheel, r] of spinning)
        wheel.rotation.x += THREE.MathUtils.clamp(turned / r, -SPIN, SPIN);
      steered.rotation.y = s.steer;
      handlebar.rotation.y = s.steer / 8; // little, its grips staying in her hands
      if (steer?.climb > 0 && s.speed > 0) pedals += (CADENCE + FASTER * s.speed) * dt;
      crank.rotation.x = pedals;
      girl.place(0, 0, ...RIDER, 0, pedals, SIZE, LEAN);
      up += ((boosting ? 1 : 0) - up) * Math.min(1, EASE * dt);
      parents.forEach((crowd, k) => {
        const [z, size, reach] = PARENTS[k];
        const arms = reach + up * (CHEER - reach + WAVE * Math.sin(6 * seconds + 2 * k));
        crowd.place(0, 0, ...seated([SEAT, z], size, -RECLINE), 0, arms, size, -RECLINE);
      });
      group.updateMatrixWorld(true);
      toLocal.copy(group.matrixWorld).invert();
      for (const trail of trails) draw(trail, !!input, up);
      rings.color.setScalar(1 - RING + RING * Math.min(1, Math.max(0, s.speed) / BOOST.max));
      glowing.color.setScalar(DIM + (1 - DIM) * up);
      bike.fov = KICK * up;
      // Following: left behind as it turns, the way it faced.
      swing = input ? THREE.MathUtils.clamp(swing + s.heading - heading, -SWAY, SWAY) : 0;
      swing *= 1 - Math.min(1, THREE.MathUtils.lerp(BACK, LAG, Math.abs(s.turn)) * dt);
      heading = s.heading;
      const far = 1 + (PULL * Math.max(0, s.speed)) / BOOST.max;
      const [x, y, z] = BEHIND.eye;
      const [c, n] = [Math.cos(swing), Math.sin(swing)];
      const behind = [(x * c - z * n) * far, y * far, (x * n + z * c) * far];
      from.fromArray(behind).applyMatrix4(group.matrixWorld);
      at.set(0, 1, 0).applyMatrix4(group.matrixWorld);
      hold = input && !input.stop && world.hides(from, at) ? HOLD : Math.max(0, hold - dt);
      const goal = input?.stop || hold > 0 ? 1 : 0;
      near = input ? near + (goal - near) * Math.min(1, NEAR * dt) : 0;
      for (let k = 0; k < 3; k++) {
        eye[k] = THREE.MathUtils.lerp(behind[k], EYES.eye[k], near);
        ahead[k] = THREE.MathUtils.lerp(BEHIND.ahead[k], EYES.ahead[k], near);
      }
    }
    const bike = { group, material, update, half: SPEC.half, width: SPEC.width, eye, ahead };
    // Its rear wheel alone splashes (src/splash.js), so none flies through it from the front: ahead
    // of its middle, out to either side.
    Object.assign(bike, { fov: 0, driver, wheels: [[REAR - MID, FAT]] });
    update(0, 0, null); // in place before the first frame
    return bike;
  });
}
