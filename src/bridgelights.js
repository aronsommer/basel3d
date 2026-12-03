// The Mittlere Brücke dressed up: along both its sides lamp posts and a rope sagging from each to the
// next; hanging from it by night golden rods of light, all as long, shimmering on the Rhine, by day
// small flags of Basel and of Switzerland and between them red and blue pennants, waving.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BASELSTAB } from "./baselstab.js";
import { lampUniforms } from "./lamps.js";
import { part } from "./parts.js";
import { CROWS, random } from "./birds.js";
import { createPerched } from "./perched.js";

// The bridge, measured on the model: its middle (scene x, z), its way towards Kleinbasel, the posts'
// meters along it (over its abutments and piers) and across to either side.
const [MX, MZ, UX, UZ] = [373.5, -327.1, 0.8036, -0.5952];
const POSTS = [-93, -64, -35, -6, 22, 51, 80];
const ACROSS = 8.85; // at the railings
// Meters over the deck, the lamps and the ropes' ends; less in the ropes' middles.
const [POST, ROPE, SAG] = [7.5, 5.4, 1.5];
const [LONG, SPACE, THICK] = [2.6, 1.8, 0.09]; // meters, the rods, apart and thick
// Meters, a flag's and a pennant's width, both as long; at the rods' places in turn.
const [WIDE, NARROW, HIGH] = [0.9, 0.3, 1.2];
const GLOW = 0.9; // meters in half width, a rod's glow
const [SHIMMER, CELL] = [38, 4]; // meters beside the bridge the water shimmers, between its points
// The lamps' light on the deck: meters in radius where it is a good half as bright, how far in from
// the post its middle is, times as much brighter there; the deck lit to either side of the middle.
const [POOL, INWARD, BRIGHT, DECK] = [4.5, 2.5, 0.75, 8.6];
const STEEL = 0x3a3f45;
const [ON_LAMP, ON_ROPE] = [0.6, 0.2]; // the chance of a bird on a lamp, on a rope's piece
const LOOP = [8, 5, 7, 90]; // their loop: meters in radius and high, seconds; seconds between own

const place = (u, v) => [MX + UX * u - UZ * v, MZ + UZ * u + UX * v];

// deck(x, z): the deck's height there; ground(x, z): the ground's or the water's; boost and
// startle for the birds on it (src/perched.js). { group, update(dt) }.
export function createBridgeLights(deck, ground, boost, startle) {
  const group = new THREE.Group();
  const box = (w, h, d, color, at) => part(new THREE.BoxGeometry(w, h, d), color, at);
  const [posts, ropes, rods] = [[], [], []]; // rods: [x, bottom, z, top]
  const flags = []; // [x, top, z, side, drawing (DRAWN)]
  const hung = [0, 0]; // flags, pennants
  const lamps = [];
  const spots = []; // the birds'
  for (const side of [-1, 1]) {
    const at = (u) => {
      const [x, z] = place(u, side * ACROSS);
      return [x, deck(x, z), z];
    };
    // Each span's birds of one kind, a lamp's as the span after it (the last's before it).
    const crow = (k) => random(side, Math.min(k, POSTS.length - 2) + 30) < CROWS;
    POSTS.forEach((u, k) => {
      const [x, y, z] = at(u);
      posts.push(box(0.16, POST, 0.16, STEEL, [x, y + POST / 2, z]));
      lamps.push([x, y + POST + 0.2, z]);
      if (random(k, side) < ON_LAMP)
        spots.push({
          x,
          y: y + POST + 0.4,
          z,
          heading: 2 * Math.PI * random(side, k),
          crow: crow(k),
        });
      const next = POSTS[k + 1];
      if (next === undefined) return;
      const end = at(next);
      const count = Math.round((next - u) / SPACE);
      const rope = (f) => {
        const [a, b] = [y + (end[1] - y) * f, 4 * f * (1 - f)];
        return [x + (end[0] - x) * f, a + ROPE - SAG * b, z + (end[2] - z) * f];
      };
      for (let i = 0; i < count; i++) {
        const [p, q] = [rope(i / count), rope((i + 1) / count)];
        ropes.push(...p, ...q);
        const n = side * 100 + k * 20 + i;
        if (random(n, 3) < ON_ROPE) {
          const [bx, by, bz] = rope((i + 0.5) / count); // between the flags
          const out = Math.atan2(-UZ * side, UX * side);
          const heading = out + (random(n, 4) < 0.5 ? Math.PI : 0);
          spots.push({ x: bx, y: by, z: bz, heading, crow: crow(k) });
        }
        if (!i) continue;
        rods.push([p[0], p[1] - LONG, p[2], p[1]]);
        const pennant = i % 2 ? 0 : 1;
        const turn = pennant && side > 0 ? 1 : 0; // a red pennant opposite a blue one
        flags.push([...p, side, 2 * pennant + ((hung[pennant]++ + turn) % 2)]);
      }
    });
  }
  group.add(
    new THREE.Mesh(
      mergeGeometries(posts),
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    ),
    new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(ropes, 3),
      ),
      new THREE.LineBasicMaterial({ color: 0x55504a }),
    ),
    new THREE.Mesh(
      mergeGeometries(lamps.map((at) => new THREE.IcosahedronGeometry(0.22, 0).translate(...at))),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2dc).multiplyScalar(3) }),
    ),
  );

  // The rods, by night: upright ribbons turned to the camera, the core THICK wide, at least a pixel
  // or so, in its glow.
  const ends = [
    [-1, 0],
    [1, 0],
    [1, 1],
    [-1, 1],
  ];
  const quads = [...rods, ...lamps.map(([x, y, z]) => [x, y - 0.9, z, y + 0.9])];
  const geometry = new THREE.BufferGeometry()
    .setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        quads.flatMap(([x, low, z, high]) => ends.flatMap(([, e]) => [x, e ? high : low, z])),
        3,
      ),
    )
    .setAttribute(
      "corner",
      new THREE.Float32BufferAttribute(
        quads.flatMap(() => ends.flat()),
        2,
      ),
    )
    .setAttribute(
      "lamp",
      new THREE.Float32BufferAttribute(
        quads.flatMap((_, k) => Array(4).fill(k < rods.length ? 0 : 1)),
        1,
      ),
    )
    .setIndex(quads.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((i) => 4 * k + i)));
  const rodMaterial = new THREE.ShaderMaterial({
    uniforms: { ...lampUniforms },
    vertexShader: /* glsl */ `
      attribute vec2 corner;
      attribute float lamp;
      varying vec2 vAt; // across in half widths, along from the bottom to the top
      varying float vCore, vLamp;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec3 view = cameraPosition - world.xyz;
        vec2 side = normalize(vec2(view.z, -view.x) + 1e-5);
        float dist = length(view);
        float core = max(${(THICK / 2).toFixed(3)}, dist * 0.0007 / projectionMatrix[1][1]);
        float wide = max(${GLOW.toFixed(2)}, 4.0 * core);
        world.xz += side * corner.x * wide;
        vAt = corner;
        vCore = core / wide;
        vLamp = lamp;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float lampNight;
      varying vec2 vAt;
      varying float vCore, vLamp;
      void main() {
        float off = abs(vAt.x), edge = max(0.0, 1.0 - off);
        vec3 tint = vec3(1.0, 0.55, 0.14);
        float a, core = 0.0;
        if (vLamp > 0.5) {
          float r = length(vec2(vAt.x, vAt.y * 2.0 - 1.0));
          a = lampNight * 0.9 * pow(max(0.0, 1.0 - r), 2.0);
          tint = vec3(1.0, 0.95, 0.85);
        } else {
          float caps = smoothstep(0.0, 0.12, vAt.y) * smoothstep(1.0, 0.88, vAt.y);
          core = 1.0 - smoothstep(vCore, vCore * 1.5, off);
          a = lampNight * 0.4 * edge * edge * edge * caps;
          tint = mix(tint, vec3(1.0, 0.78, 0.4), core);
        }
        gl_FragColor = vec4(tint * (1.0 + lampNight * core), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float cover = core * lampNight;
        gl_FragColor = vec4(gl_FragColor.rgb * max(a, cover), cover);
      }`,
    transparent: true,
    premultipliedAlpha: true, // the core covers, the glow adds
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(geometry, rodMaterial), createFlags(flags));

  group.add(createPools(deck));

  // The shimmer: on the water beside the bridge, fading out, in streaks, moving.
  const [position, away, index] = [[], [], []];
  const [first, last] = [POSTS[0], POSTS.at(-1)];
  const columns = Math.ceil((last - first) / CELL);
  const rows = Math.ceil(SHIMMER / CELL);
  for (const side of [-1, 1])
    for (let row = 0; row <= rows; row++)
      for (let column = 0; column <= columns; column++) {
        const u = first + ((last - first) * column) / columns;
        const v = ACROSS + (SHIMMER * row) / rows;
        const [x, z] = place(u, side * v);
        const n = away.length / 2;
        position.push(x, ground(x, z), z);
        away.push(u, row / rows);
        if (!row || !column) continue;
        index.push(n - columns - 2, n - 1, n - columns - 1, n - 1, n, n - columns - 1);
      }
  const water = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
    .setAttribute("away", new THREE.Float32BufferAttribute(away, 2))
    .setIndex(index);
  const shimmer = new THREE.ShaderMaterial({
    uniforms: { ...lampUniforms },
    vertexShader: /* glsl */ `
      attribute vec2 away;
      varying vec2 vAway;
      varying float vHigh;
      void main() {
        vAway = away;
        vHigh = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float lampNight, lampTime;
      varying vec2 vAway;
      varying float vHigh;
      void main() {
        float u = vAway.x, f = vAway.y;
        float wave = sin(u * 1.1 + 0.6 * sin(f * 30.0 - lampTime * 1.3)) * 0.5 + 0.5;
        float ripple = sin(f * 70.0 - lampTime * 2.0 + 2.0 * sin(u * 0.4 + lampTime * 0.3)) * 0.5 + 0.5;
        float lit = (1.0 - f) * (1.0 - f) * (0.35 + 0.4 * wave + 0.45 * wave * ripple);
        lit *= 1.0 - smoothstep(245.6, 246.2, vHigh); // only on the water
        gl_FragColor = vec4(1.0, 0.55, 0.14, 0.5 * lampNight * lit);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true, // in front of the water it lies on
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  group.add(new THREE.Mesh(water, shimmer));
  const birds = createPerched(spots, startle, LOOP, boost);
  group.add(birds.mesh);
  return { group, update: birds.update };
}

// The lamps' pools of light on the deck, by night: brightening what they lie on.
function createPools(deck) {
  const [first, last] = [POSTS[0] - 2 * POOL, POSTS.at(-1) + 2 * POOL];
  const [columns, rows] = [Math.ceil((last - first) / 1.5), 12];
  const [position, lit, index] = [[], [], []];
  for (let row = 0; row <= rows; row++)
    for (let column = 0; column <= columns; column++) {
      const u = first + ((last - first) * column) / columns;
      const v = DECK * ((2 * row) / rows - 1);
      const [x, z] = place(u, v);
      position.push(x, deck(x, z), z);
      let sum = 0;
      for (const post of POSTS)
        for (const side of [-1, 1]) {
          const off = (u - post) ** 2 + (v - side * (ACROSS - INWARD)) ** 2;
          sum += Math.exp((-0.5 * off) / POOL ** 2);
        }
      lit.push(Math.min(sum, 1.1));
      if (!row || !column) continue;
      const n = row * (columns + 1) + column;
      index.push(n - columns - 2, n - 1, n - columns - 1, n - 1, n, n - columns - 1);
    }
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
    .setAttribute("lit", new THREE.Float32BufferAttribute(lit, 1))
    .setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...lampUniforms },
    vertexShader: /* glsl */ `
      attribute float lit;
      uniform float lampNight;
      varying float vLit;
      void main() {
        vLit = lit * lampNight;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vLit;
      void main() {
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * ${BRIGHT} * max(0.0, vLit - 0.02), 0.0);
      }`,
    transparent: true,
    // What is behind, times one more than its color.
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true, // in front of the deck it lies on
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return new THREE.Mesh(geometry, material);
}

// The flags and pennants, hung by their tops at flags ([x, top, z, side: out from the bridge,
// drawing]), rolled up by night; drawn the same on both sides, as the Baselstab always looks to the
// left. A pennant's last row of quads narrows to its point.
const filled = (color) => (brush, w, h) => {
  brush.fillStyle = color;
  brush.fillRect(0, 0, w, h);
};
const DRAWN = [
  // Basel's.
  (brush, w, h) => {
    brush.fillStyle = "#f4f4f2";
    brush.fillRect(0, 0, w, h);
    brush.fillStyle = "#15161a";
    const size = 0.8 * h;
    for (const points of BASELSTAB) {
      brush.beginPath();
      for (const [x, y] of points) brush.lineTo(0.54 * w + x * size, 0.9 * h - y * size);
      brush.fill();
    }
  },
  // Switzerland's.
  (brush, w, h) => {
    brush.fillStyle = "#d52b1e";
    brush.fillRect(0, 0, w, h);
    brush.fillStyle = "#fff";
    const [long, thick] = [0.62 * w, 0.19 * w];
    brush.fillRect((w - long) / 2, (h - thick) / 2, long, thick);
    brush.fillRect((w - thick) / 2, (h - long) / 2, thick, long);
  },
  // The pennants, in the FCB's colors.
  filled("#d51f2a"),
  filled("#1d3fbf"),
];
const [PX, PY, ROWS] = [96, 128, 5]; // pixels, a drawing; rows of a flag's quads
function createFlags(flags) {
  const canvas = Object.assign(document.createElement("canvas"), {
    width: DRAWN.length * PX,
    height: PY,
  });
  const brush = canvas.getContext("2d");
  DRAWN.forEach((draw, k) => {
    brush.setTransform(1, 0, 0, 1, k * PX, 0);
    draw(brush, PX, PY);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8; // sharp when seen at a slant
  const [position, uv, hang, out, index] = [[], [], [], [], []];
  flags.forEach(([x, y, z, side, drawing], k) => {
    const [nx, nz] = [-UZ * side, UX * side]; // out from the bridge
    const pennant = drawing > 1;
    for (let row = 0; row <= ROWS; row++)
      for (const s of [0, 1]) {
        const wide = !pennant ? WIDE : row < ROWS ? NARROW : 0;
        const across = (s - 0.5) * wide; // to the right as seen from out there
        position.push(x + nz * across, y, z - nx * across);
        // A pennant only its cell's middle: no neighbor's color at its edges.
        const u = pennant ? 0.5 : 0.01 + 0.98 * s;
        uv.push((drawing + u) / DRAWN.length, 1 - row / ROWS);
        hang.push(row / ROWS, k);
        out.push(nx, nz);
      }
    const first = 2 * (ROWS + 1) * k;
    for (let row = 0; row < ROWS; row++) {
      const n = first + 2 * row;
      index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  });
  const geometry = new THREE.BufferGeometry().setIndex(index);
  for (const [name, values, size] of [
    ["position", position, 3],
    ["uv", uv, 2],
    ["hang", hang, 2],
    ["outward", out, 2],
  ])
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  const material = new THREE.MeshLambertMaterial({
    map,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lampUniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec2 hang, outward;\nuniform float lampTime, lampNight;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float down = hang.x, t = lampTime * 2.1 + hang.y * 1.7;
        float wave = 0.22 * sin(t - 2.5 * down + 0.8 * uv.x) + 0.1 * sin(0.43 * t + hang.y);
        transformed.y -= ${HIGH.toFixed(2)} * down * (1.0 - lampNight) * (1.0 - 0.04 * down);
        transformed.xz += outward * wave * down * (1.0 - lampNight);`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 onFlag = vMapUv;
      if (!gl_FrontFacing) onFlag.x = (2.0 * floor(onFlag.x * ${DRAWN.length}.0) + 1.0) / ${DRAWN.length}.0 - onFlag.x;
      diffuseColor *= texture2D(map, onFlag);`,
    );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // they hang below its points
  return mesh;
}
