// A unicorn, low-poly: a white horse with a golden horn and hooves, a rainbow mane and tail; driven
// as in src/drive.js, galloping on legs bent at the knees and hocks, its body rocking, its head
// nodding and turning where it goes, its tail waving and flying up; flying (FLY) on wings, rainbow
// trails behind them; by night its horn, mane and tail shine; not ridden, it flees from traffic as the animals do (src/people.js). Its camera (eye,
// ahead) moves out as it flies.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { night } from "./daylight.js";
import { glow, part, profile } from "./parts.js";
import { createDriving } from "./drive.js";
import { createFlight } from "./people.js";

const WHITE = 0xf4f2ee;
const GOLD = 0xe0bc50;
const RAINBOW = [0xe8505b, 0xf29a3a, 0xf2d64b, 0x5cc46a, 0x4f8fe0, 0x9a62d0];
const STRIDE = 6; // meters galloped per stride
// Galloping, eased to it (or to standing) EASE times a second: its legs swing SWING radians either
// way at their tops, the front ones fold FOLD[0] radians back at the knee and the hind ones FOLD[1]
// ahead at the hock as they swing forward; its body rocks ROCK radians and rises BOB meters once a
// stride, about MIDDLE meters up. Fleeing, it goes FLEE times as fast as the animals.
const [SWING, FOLD, ROCK, BOB, EASE, FLEE] = [0.55, [1.6, 1], 0.06, 0.1, 6, 3];
const MIDDLE = 1.25;
// Ridden, its height's change follows the ground's eased SMOOTH times a second (so slopes at once,
// bumps softly), settling onto the ground SETTLE times a second; its tilt on slopes its body's
// alone; so the camera on it glides. On the ground (not flying) it keeps to it within STICK meters,
// not hopping down slopes too steep for its speed.
const [SMOOTH, SETTLE, STICK] = [8, 3, 0.4];
// Fire (Space, the Fly button or the mouse) takes it off into the air, again (the Land button)
// dives it down at FLY.land meters a second; on the ground, flown or dived down onto it, it lands.
// Flying, it goes on ahead at FLY.speed meters a second, climb (up or down) climbing FLY.climb,
// turn turning FLY.turn radians a second, both eased FLY.ease times a second; taking off at FLY.off
// meters a second up, at most FLY.top meters over the ground; it banks FLY.bank radians into turns
// and lifts its nose FLY.nose climbing (level diving to land), its legs laid back (eased EASE times
// a second), paddling a little, its wings spread, flapping FLY.flap radians either way FLY.beat
// radians a second.
const FLY = {
  speed: 24,
  climb: 8,
  turn: 1.1,
  ease: 3,
  off: 7,
  land: 16,
  top: 250,
  bank: 0.5,
  nose: 0.3,
  flap: 0.5,
  beat: 5,
};
// Its rainbow trails flying, one from each wing's tip, its start along the tip's trailing edge
// (TIP its middle, in the right wing's frame), turning over the next BLEND points to lie flat: a
// point every STEP meters flown, TRAIL of them, BROAD meters wide (a band each of RAINBOW's
// colors), fading to nothing at its end.
const [STEP, TRAIL, BROAD, TIP, BLEND] = [0.5, 12, 0.35, [1.28, 0, -0.27], 3];
// Its wings, the right one's (the left mirrored): out along x from its root in the body at the
// shoulder, spread (tilted up DIHEDRAL radians), or folded back along the flank, its leading edge
// up, its feathers tilted out TILT radians.
const WING = { spread: [0.18, 1.5, 0.3], folded: [0.3, 1.4, 0.3], tilt: 0.4, dihedral: 0.15 };
// A wing as built (its root at the origin, out along x, its leading edge ahead, +z), WING_SIZE times
// as big as these, one piece: its leading edge (LEADING, [x, z]), then behind the tips of its
// feathers, notched between them: the primaries fanning out from its hand and the secondaries
// along its inner trailing edge, each [x, z where it starts, radians turned out from straight
// back, meters long]; the feathers' ends gold, within GOLD_TIPS meters of their tips.
const WING_SIZE = 0.85;
const LEADING = [
  [0, 0.2],
  [0.45, 0.22],
  [0.8, 0.18],
  [1.1, 0.06],
];
const PRIMARIES = [1, 0.94, 0.88, 0.82, 0.76, 0.7].map((x, k) => [
  x,
  0.04,
  1.15 - 0.16 * k,
  0.7 - 0.03 * k,
]);
const SECONDARIES = [0.62, 0.5, 0.38, 0.26, 0.14, 0.02].map((x, k) => [
  x,
  0,
  0.3 - 0.05 * k,
  0.5 - 0.02 * k,
]);
const GOLD_TIPS = 0.12;
// The camera's eye and where it looks in its frame, on the ground and (eased with its legs) flying.
const VIEWS = [
  { eye: [0, 3.5, -8], ahead: [0, 1.5, 6] },
  { eye: [0, 5, -13], ahead: [0, 1, 10] },
];
const SPEC = {
  max: 18,
  back: 2,
  accelerate: 9,
  brake: 20,
  roll: 6, // trotting on a little when let go
  steer: 0.8,
  grip: 150,
  spin: 1.5,
  react: 7,
  axles: 1.1,
  half: 1.5,
  width: 0.8,
};
const NECK = [0, 1.4, 0.6]; // where neck and tail turn, meters
const MANE = [0.3, 1, 0.13, 0.13]; // its mane: from, to (of the neck's length), high, low (m)
const TAIL = [0, 1.45, -0.78];
const HORN = [0, 0.89, 0.75]; // its horn's middle, from NECK
// Its tail's links, LINK meters long each: hanging back DROOP radians at its root and each BEND
// more, flying up FLY_UP more galloping or flying, waving WAVE radians either way along it.
const [TAIL_LINKS, LINK, DROOP, BEND, FLY_UP, WAVE] = [5, 0.17, 0.45, 0.12, 0.7, 0.12];
const HIP = 1.05; // meters up where the legs turn
// Front left, front right, hind left, hind right: [x, z, meters up its knee (front) or hock (hind),
// radians of its gallop], the hind ones landing first, then the front.
const LEGS = [
  [0.17, 0.5, 0.5, 2.4],
  [-0.17, 0.5, 0.5, 3],
  [0.17, -0.55, 0.55, 0],
  [-0.17, -0.55, 0.55, 0.6],
];
// Its head from the side ([z, y], facing +z, its middle at the origin): the forehead, the nose's
// bridge sloping down to the muzzle, the chin, the jaw, the rounded cheek and the back rounded into
// the neck; HEAD_WIDE meters wide, widening MUZZLE times as wide to its muzzle from z MUZZLE_FROM
// on.
const HEAD_SIDE = [
  [-0.3, 0.05],
  [-0.22, 0.13],
  [-0.05, 0.14],
  [0.24, 0.07],
  [0.36, 0.04],
  [0.37, -0.1],
  [0.28, -0.14],
  [0.05, -0.12],
  [-0.12, -0.17],
  [-0.23, -0.15],
  [-0.3, -0.07],
];
const [HEAD_WIDE, MUZZLE, MUZZLE_FROM] = [0.22, 1.25, 0.1];
// The head, one piece, as HEAD_SIDE.
function muzzled(side) {
  const g = profile(side, HEAD_WIDE);
  const p = g.attributes.position;
  const front = Math.max(...side.map(([z]) => z));
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, (p.getZ(i) - MUZZLE_FROM) / (front - MUZZLE_FROM));
    p.setX(i, p.getX(i) * (1 + (MUZZLE - 1) * t));
  }
  return g;
}
// Its head's parts (facing +z, its middle at the origin), tilted nose down and moved to its place.
const headed = (parts) => mergeGeometries(parts).rotateX(0.8).translate(0, 2, 1.1);
// Parts merged and moved so that pivot is their origin.
const around = (parts, [x, y, z]) => mergeGeometries(parts).translate(-x, -y, -z);

// One unicorn per place ({ x, y, z, heading }), each { group, material, update, half, width, eye,
// ahead, flying };
// boost and world as for the police cars (src/police.js); danger: what it flees from
// (createFlight).
export function createUnicorns(places, boost, world, danger) {
  const flee = createFlight(places.length, danger, FLEE);
  const body = new THREE.LatheGeometry(
    [
      [0, -0.85],
      [0.3, -0.75],
      [0.38, -0.4],
      [0.4, 0.1],
      [0.36, 0.55],
      [0.25, 0.8],
      [0, 0.85],
    ].map(([r, z]) => new THREE.Vector2(r, z)),
    12,
  )
    .rotateX(Math.PI / 2)
    .scale(0.85, 1, 1);
  // Its neck from in its body up into its head, as narrow there as the head, the mane along its
  // back, the head with its horn.
  const [from, to] = [new THREE.Vector3(0, 1.4, 0.6), new THREE.Vector3(0, 2.2, 0.95)];
  const turn = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    to.clone().sub(from).normalize(),
  );
  const neck = around(
    [
      part(
        new THREE.CylinderGeometry(HEAD_WIDE / 2, 0.2, from.distanceTo(to), 10).applyQuaternion(
          turn,
        ),
        WHITE,
        from.clone().add(to).multiplyScalar(0.5).toArray(),
      ),
      // The mane: a tuft of each color along the neck's back from MANE[0] to MANE[1] of the way up
      // (out of the body, short of the head), end to end, none over another, MANE[2] meters high
      // at its root down to MANE[3] at the head.
      ...RAINBOW.map((color, k) => {
        const [first, last, high, low] = MANE;
        const t = first + ((last - first) * (k + 0.5)) / RAINBOW.length;
        const along = to.clone().sub(from);
        const length = (along.length() * (last - first)) / RAINBOW.length;
        const radius = 0.2 + (HEAD_WIDE / 2 - 0.2) * t;
        const h = high + ((low - high) * k) / (RAINBOW.length - 1);
        const back = new THREE.Vector3(0, along.z, -along.y).normalize(); // up the neck's back
        const at = from
          .clone()
          .lerp(to, t)
          .addScaledVector(back, radius + h / 2 - 0.03); // 3 cm into the neck
        return part(
          new THREE.BoxGeometry(0.11, h, length).rotateX(-Math.atan2(along.y, along.z)),
          color,
          at.toArray(),
        );
      }),
      headed([
        part(muzzled(HEAD_SIDE), WHITE, [0, 0, 0]),
        part(new THREE.BoxGeometry(0.2, 0.012, 0.02), 0x5a4a4a, [0, -0.09, 0.37]), // mouth
        ...[-1, 1].flatMap((x) => [
          part(new THREE.BoxGeometry(0.04, 0.04, 0.02), 0x5a4a4a, [x * 0.08, -0.03, 0.37]), // nostril
          part(new THREE.BoxGeometry(0.03, 0.05, 0.06), 0x161616, [x * 0.115, 0.06, -0.02]), // eye
          // An ear, its foot in the head, its tip leaning out a little.
          part(new THREE.ConeGeometry(0.04, 0.18, 4).rotateZ(-x * 0.15), WHITE, [
            x * 0.065,
            0.17,
            -0.2,
          ]),
        ]),
        part(new THREE.ConeGeometry(0.04, 0.5, 8), GOLD, [0, 0.38, -0.04]), // horn
        part(new THREE.BoxGeometry(0.1, 0.06, 0.14), RAINBOW[5], [0, 0.14, -0.16]), // forelock
      ]),
    ],
    NECK,
  );
  // Its tail: TAIL_LINKS links, each strands in the rainbow's colors side by side, hanging from the
  // one before, fanning out wider towards its end.
  const tail = [...Array(TAIL_LINKS)].map((_, i) =>
    mergeGeometries(
      RAINBOW.map((color, k) =>
        part(new THREE.BoxGeometry(0.035, LINK + 0.02, 0.07).translate(0, -LINK / 2, 0), color, [
          (k - 2.5) * 0.035 * (1 + 0.25 * i),
          0,
          0,
        ]),
      ),
    ),
  );
  // The wings (the left one mirrored), each one piece with softened edges, its outline LEADING,
  // then the feathers' tips, notched between each two (half way, a third in towards its root).
  const tips = [...PRIMARIES, ...SECONDARIES].map(([x, z, out, long]) => [
    x + long * Math.sin(out),
    z - long * Math.cos(out),
  ]);
  const trailing = tips.flatMap(([x, z], k) => {
    const next = tips[k + 1] ?? [0, -0.2];
    const [mx, mz] = [(x + next[0]) / 2, (z + next[1]) / 2];
    return [
      [x, z],
      [mx + (0.5 - mx) / 3, mz + (0.1 - mz) / 3],
    ];
  });
  const wings = [1, -1].map((side) =>
    part(
      new THREE.ExtrudeGeometry(
        new THREE.Shape(
          [...LEADING, ...trailing, [0, -0.2]].map(([x, z]) => new THREE.Vector2(side * x, z)),
        ),
        {
          depth: 0.02,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.012,
          bevelSegments: 1,
        },
      )
        .rotateX(Math.PI / 2)
        .translate(0, 0.01, 0),
      WHITE,
      [0, 0, 0],
    ),
  );
  const gold = new THREE.Color(GOLD);
  for (const [w, wing] of wings.entries()) {
    const [p, c] = [wing.attributes.position, wing.attributes.color];
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i) * (w ? -1 : 1), p.getZ(i)];
      if (tips.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < GOLD_TIPS))
        c.setXYZ(i, gold.r, gold.g, gold.b);
    }
    wing.scale(WING_SIZE, WING_SIZE, WING_SIZE);
  }
  // Each leg in two: from its top down to the knee or hock (its origin at its top), and from there
  // down to the hoof (its origin there).
  const legs = LEGS.map(([, , knee]) => [
    part(new THREE.CylinderGeometry(0.085, 0.065, HIP + 0.1 - knee + 0.05, 8), WHITE, [
      0,
      (0.1 + knee - 0.05 - HIP) / 2,
      0,
    ]),
    mergeGeometries([
      // Ending in the hoof, not on its sole.
      part(new THREE.CylinderGeometry(0.06, 0.05, knee - 0.05, 8), WHITE, [
        0,
        (0.05 - knee) / 2,
        0,
      ]),
      part(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 8), GOLD, [0, 0.05 - knee, 0]), // hoof
    ]),
  ]);
  const trunk = part(body, WHITE, [0, 1.25, 0]);

  // The trail's geometry: per point and band two vertices, a quad between each two points.
  const bands = RAINBOW.length;
  const trailIndex = [];
  for (let i = 0; i < TRAIL - 1; i++)
    for (let b = 0; b < bands; b++) {
      const [p, q] = [2 * (i * bands + b), 2 * ((i + 1) * bands + b)];
      trailIndex.push(p, p + 1, q, p + 1, q + 1, q);
    }

  return places.map((place, k) => {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    // Its neck's and tail's: what is in color shines by night.
    const shining = material.clone();
    shining.onBeforeCompile = (shader) => {
      shader.uniforms.lampNight = night;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float lampNight;")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          vec3 hue = diffuseColor.rgb;
          float most = max(hue.r, max(hue.g, hue.b)), least = min(hue.r, min(hue.g, hue.b));
          totalEmissiveRadiance += 1.2 * lampNight * smoothstep(0.1, 0.3, most - least) * hue;`,
        );
    };
    const halo = new THREE.Sprite(glow(0xffd76a));
    halo.position.fromArray(HORN);
    halo.scale.setScalar(0.7); // meters across
    // group follows the ground's height and its heading (and the camera it); in it, body tilts
    // (with slopes, rocking, flying) about MIDDLE and bobs.
    const group = new THREE.Group();
    group.rotation.order = "YXZ"; // heading first, then pitch
    const pose = new THREE.Group();
    pose.position.y = MIDDLE;
    pose.rotation.order = "ZXY"; // banking last
    const body = new THREE.Group();
    body.position.y = -MIDDLE;
    group.add(pose.add(body));
    const at = (geometry, [x, y, z], parent = body, own = material) => {
      const mesh = new THREE.Mesh(geometry, own);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    at(trunk, [0, 0, 0]);
    const head = at(neck, NECK, body, shining);
    head.add(halo);
    const links = [];
    tail.reduce((parent, geometry, i) => {
      const link = at(geometry, i ? [0, -LINK, 0] : TAIL, parent, shining);
      links.push(link);
      return link;
    }, body);
    // Each leg's top and its lower part, hanging from the top at the knee or hock.
    const joints = legs.map(([top, lower], k) => {
      const [x, z, knee] = LEGS[k];
      const upper = at(top, [x, HIP, z]);
      return [upper, at(lower, [0, knee - HIP, 0], upper)];
    });
    // The wings, rooted in the body; and a trail from each one's tip: where it starts (in the
    // wing), the points flown (in the world, latest first), its mesh drawn in group's frame.
    const pinions = wings.map((geometry, w) => {
      const wing = at(geometry, [0, 0, 0]);
      wing.rotation.order = "YXZ"; // flapping, then folding
      return wing;
    });
    const trailMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const trails = pinions.map((wing, w) => {
      const root = new THREE.Object3D();
      root.position.set((w ? -1 : 1) * TIP[0], TIP[1], TIP[2]);
      wing.add(root);
      const geometry = new THREE.BufferGeometry();
      for (const [name, size] of [
        ["position", 3],
        ["color", 4],
      ]) {
        const a = new THREE.BufferAttribute(new Float32Array(2 * bands * TRAIL * size), size);
        geometry.setAttribute(name, a.setUsage(THREE.DynamicDrawUsage));
      }
      geometry.setIndex(trailIndex);
      const mesh = new THREE.Mesh(geometry, trailMaterial);
      mesh.frustumCulled = false;
      group.add(mesh);
      return { root, points: [], mesh };
    });
    const [here, toLocal, color] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Color()];
    const [span, across] = [new THREE.Vector3(), new THREE.Vector3()]; // the wing's, the trail's
    const local = Array.from({ length: TRAIL }, () => new THREE.Vector3());

    const driving = createDriving(place, SPEC, world);
    const s = driving.state;
    const [eye, ahead] = [[...VIEWS[0].eye], [...VIEWS[0].ahead]];
    // Meters galloped fleeing; as galloped by the last frame; how far it gallops (0 to 1); its
    // height shown; its height at the last frame and its change shown; input.fire at the last
    // frame; whether it flies, and dives to land; how far it is in flight's pose (0 to 1); flying:
    // meters a second up, its turn and climb eased (-1 to 1).
    let [fled, last, gallop, y, was, climb] = [0, 0, 0, place.y, place.y, 0];
    let [fired, flying, landing, air, rise, turn, lift] = [false, false, false, 0, 0, 0, 0];
    let nose = 0; // radians its nose is up, flying; level landing

    // Flying dt seconds on by input: on ahead, turning and climbing, over the ground, in the area;
    // flown down onto it, landing and on galloping.
    function fly(dt, input) {
      const ease = Math.min(1, FLY.ease * dt);
      turn += (input.turn - turn) * ease;
      lift += (input.climb - lift) * ease;
      rise += ((landing ? -FLY.land : FLY.climb * lift) - rise) * ease * (landing ? 2 : 1);
      s.heading += FLY.turn * turn * dt;
      const [fx, fz] = [Math.sin(s.heading), Math.cos(s.heading)];
      s.speed += (FLY.speed - s.speed) * ease;
      [s.x, s.z] = world.intoArea(s.x + fx * s.speed * dt, s.z + fz * s.speed * dt);
      s.rolled += s.speed * dt;
      s.y += rise * dt;
      const below = world.ground(s.x, s.z, s.y);
      s.y = Math.min(s.y, below + FLY.top);
      if (s.y <= below && rise < 0) {
        [s.y, s.fall, s.pitch, s.turn] = [below, 0, 0, 0];
        s.speed = Math.min(s.speed, SPEC.max);
        flying = landing = false;
      } else s.y = Math.max(s.y, below);
      s.turn = turn;
    }

    // A trail from its root back along the points flown (kept while ridden), as bright as shown.
    function draw({ root, points, mesh }, ridden, shown) {
      root.getWorldPosition(here);
      span.set(1, 0, 0).transformDirection(root.matrixWorld).transformDirection(toLocal);
      span.multiplyScalar(BROAD);
      if (!ridden) points.length = 0;
      else if (!points.length || points[0].distanceTo(here) > STEP)
        points.unshift(points.length < TRAIL - 1 ? here.clone() : points.pop().copy(here));
      const n = Math.min(points.length + 1, TRAIL);
      mesh.visible = shown > 0.01 && n > 1;
      if (!mesh.visible) return;
      for (let i = 0; i < n; i++) local[i].copy(i ? points[i - 1] : here).applyMatrix4(toLocal);
      const { position, color: colors } = mesh.geometry.attributes;
      for (let i = 0; i < n; i++) {
        const [p, q] = [local[Math.max(i - 1, 0)], local[Math.min(i + 1, n - 1)]];
        across.set(q.z - p.z, 0, p.x - q.x).setLength(BROAD); // the whole width, flat
        const tilted = Math.max(0, 1 - i / BLEND); // along the wing, at its start
        if (tilted) {
          if (span.dot(across) < 0) span.negate();
          across.lerp(span, tilted).setLength(BROAD);
        }
        const { x, y, z } = local[i];
        const fade = shown * (1 - i / (n - 1));
        RAINBOW.forEach((hex, b) => {
          color.set(hex);
          for (const [v, e] of [
            [b, 0],
            [b + 1, 1],
          ]) {
            const t = v / bands - 0.5;
            const j = 2 * (i * bands + b) + e;
            position.setXYZ(j, x + across.x * t, y + across.y * t, z + across.z * t);
            colors.setXYZW(j, color.r, color.g, color.b, fade);
          }
        });
      }
      mesh.geometry.setDrawRange(0, 6 * bands * (n - 1));
      position.needsUpdate = colors.needsUpdate = true;
    }

    // Driven by input (createDriving), or flown, else in its place, or off it while it flees, on
    // the ground there, facing its way.
    function update(seconds, dt, input) {
      halo.visible = night.value > 0;
      halo.material.opacity = 0.6 * night.value;
      if (!input) flying = landing = false;
      else if (input.fire && !fired) {
        if (flying) landing = true;
        else [flying, rise, turn, lift] = [true, FLY.off, s.turn, 0];
      }
      fired = !!input?.fire;
      if (flying) fly(dt, input);
      else {
        driving.step(dt, input);
        if (input) {
          const below = world.ground(s.x, s.z, s.y + STICK);
          if (s.y - below < STICK) [s.y, s.fall] = [below, 0];
        }
      }
      const off = input ? null : flee(k, s.x, s.y, s.z, dt, SPEC.half);
      let tilt = flying ? 0 : s.pitch; // on slopes
      if (off) {
        const [x, z] = [s.x + off[0], s.z + off[1]];
        fled += Math.hypot(x - group.position.x, z - group.position.z);
        group.position.set(x, world.ground(x, z, s.y), z);
        group.rotation.set(0, off[2], 0);
        tilt = 0;
      } else {
        const change = s.y - was;
        was = s.y;
        if (input && !flying) {
          climb += (change - climb) * Math.min(1, SMOOTH * dt);
          y += climb + (s.y - y) * Math.min(1, SETTLE * dt);
        } else [y, climb] = [s.y, change];
        group.position.set(s.x, y, s.z);
        group.rotation.set(0, s.heading, 0);
      }
      group.scale.setScalar(boost(group.position));
      const walked = s.rolled + fled;
      const step = (2 * Math.PI * walked) / STRIDE;
      const moving = dt && walked !== last;
      last = walked;
      const ease = Math.min(1, EASE * dt);
      gallop += ((moving && !flying ? 1 : 0) - gallop) * ease;
      air += ((flying ? 1 : 0) - air) * ease;
      nose += ((landing ? 0 : (FLY.nose * rise) / FLY.climb) - nose) * ease;
      pose.rotation.x = tilt + ROCK * gallop * Math.sin(step + 1) - nose * air;
      pose.rotation.z = -FLY.bank * turn * air;
      body.position.y = BOB * gallop * (0.5 + 0.5 * Math.sin(step)) - MIDDLE;
      joints.forEach(([upper, lower], k) => {
        const front = k < 2;
        const phase = step + LEGS[k][3];
        const forward = Math.max(0, -Math.cos(phase)); // swinging forward, folding
        const run = [SWING * Math.sin(phase), (front ? FOLD[0] : -FOLD[1]) * forward];
        // Flying: folded back, the front ones at the knees, the hind ones stretched out behind,
        // paddling a little with the wings.
        const paddle = 0.06 * Math.sin(0.5 * FLY.beat * seconds + 0.4 * k); // with the wings
        const flown = front ? [0.9 + paddle, 1.5 + paddle] : [1.3 + paddle, 0.3];
        upper.rotation.x = run[0] * gallop * (1 - air) + flown[0] * air;
        lower.rotation.x = run[1] * gallop * (1 - air) + flown[1] * air;
      });
      head.rotation.set(
        0.05 * Math.sin(0.7 * seconds) + 0.12 * gallop * Math.sin(step + 1.5) - 0.15 * air,
        0.35 * s.turn,
        0,
      );
      const streaming = Math.max(gallop, air);
      links.forEach((link, i) => {
        const wave = WAVE * (0.4 + streaming) * Math.sin(3 * seconds - 0.8 * i);
        link.rotation.x = (i ? BEND : DROOP + FLY_UP * streaming) + wave;
        link.rotation.y = 0.15 * Math.sin(1.1 * seconds - 0.6 * i);
      });
      pinions.forEach((wing, w) => {
        const [side, folded] = [w ? -1 : 1, 1 - air];
        const [x, y, z] = WING.spread.map((v, i) => v + (WING.folded[i] - v) * folded);
        wing.position.set(side * x, y, z);
        wing.rotation.set(
          (-Math.PI / 2 - WING.tilt) * folded,
          side * (Math.PI / 2) * folded,
          side * (WING.dihedral + FLY.flap * Math.sin(FLY.beat * seconds)) * air,
        );
      });
      group.updateMatrixWorld(true);
      toLocal.copy(group.matrixWorld).invert();
      for (const trail of trails) draw(trail, !!input, air);
      for (const [view, from] of [
        [eye, "eye"],
        [ahead, "ahead"],
      ])
        for (let i = 0; i < 3; i++)
          view[i] = VIEWS[0][from][i] + (VIEWS[1][from][i] - VIEWS[0][from][i]) * air;
    }
    update(0, 0, null); // in place before the first frame
    return {
      group,
      material,
      update,
      half: SPEC.half,
      width: SPEC.width,
      eye,
      ahead,
      get flying() {
        return flying;
      },
    };
  });
}
