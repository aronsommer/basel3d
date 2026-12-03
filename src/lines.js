import * as THREE from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";

// The magenta of the check lines, their boxes in the menu and the pins; the blue of what is chosen
// or can be clicked. The only place of both: src/main.js sets style.css's --magenta and --blue.
export const MAGENTA = 0xff00ff;
export const BLUE = 0x1e90ff;
// Lines to check the ways of what moves (ticked in the menu), right on them: MAGENTA unless given a
// color, shown exactly (no tone mapping, as the trams' badges), 4 px wide, drawn over everything,
// with fewer segments where straight (simplify); group: what moves along them goes one way, shown by
// the Dev panel's arrows (showArrows), one for all of a group's lines on the same way. vertices:
// flat x, y, z of each segment's two ends.
export function checkLines(vertices, color = MAGENTA, group = null) {
  const lines = new LineSegments2(
    new LineSegmentsGeometry().setPositions(simplify(vertices)),
    new LineMaterial({ color, linewidth: 4, depthTest: false, toneMapped: false }),
  );
  lines.renderOrder = 1;
  if (group) directed.push({ lines, group });
  return lines;
}

const directed = []; // the lines of a group
const SINGLY = "tram"; // the group whose lines are shown each on its own too
const APART = 200; // meters between the arrows
const BESIDE = 6; // meters aside, or this share of the way to it, an arrow is on another way
const BEND = 0.3;
const [LONG, WIDE] = [9, 7]; // px from an arrow's middle to its point and its base, half its base
const resolution = { value: new THREE.Vector2() };
const material = (color) =>
  new THREE.ShaderMaterial({
    uniforms: { resolution, color: { value: color } },
    vertexShader: /* glsl */ `
      attribute vec3 way;
      attribute vec2 corner;
      uniform vec2 resolution;
      void main() {
        vec4 at = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec4 on = projectionMatrix * modelViewMatrix * vec4(position + way, 1.0);
        vec2 ahead = (on.xy / on.w - at.xy / at.w) * resolution;
        ahead /= max(length(ahead), 1e-6);
        vec2 px = ahead * corner.x + vec2(-ahead.y, ahead.x) * corner.y;
        at.xy += px / resolution * 2.0 * at.w;
        gl_Position = at.w > 0.0 && on.w > 0.0 ? at : vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    depthTest: false,
    toneMapped: false,
  });
// Shows or hides triangles in their color on the directed lines, pointing the way, as large from
// everywhere; made when first shown.
export function showArrows(on) {
  const groups = new Map(); // group → cell → its arrows there
  for (const { lines, group } of directed) {
    if (!groups.has(group)) groups.set(group, new Map());
    if (on && !lines.children.length) lines.add(arrows(lines, groups.get(group), group === SINGLY));
    for (const mesh of lines.children) mesh.visible = on;
  }
}
// The arrows of lines, none near one among others (cell → [x, y, z, way x, y, z], these too) that
// goes the same way on the same track or lane; shared: there one at the same place instead.
function arrows(lines, others, shared) {
  const cell = (v) => Math.floor(v / APART);
  const near = ([x, , z, dx, , dz]) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const o of others.get(`${cell(x) + i} ${cell(z) + j}`) ?? []) {
          const [ox, oz] = [x - o[0], z - o[2]];
          const far = Math.hypot(ox, oz);
          if (far > 0.7 * APART || dx * o[3] + dz * o[5] < 0.5) continue;
          if (Math.abs(ox * dz - oz * dx) < Math.max(BESIDE, BEND * far)) return o;
        }
  };
  const own = new Set();
  const { array } = lines.geometry.attributes.instanceStart.data; // each segment's two ends
  const [position, way, corner] = [[], [], []];
  let left = APART / 2; // meters to the next one
  for (let i = 0; i < array.length; i += 6) {
    const [ax, ay, az, bx, by, bz] = array.subarray(i, i + 6);
    const length = Math.hypot(bx - ax, by - ay, bz - az);
    const ahead = [bx - ax, by - ay, bz - az].map((d) => d / length);
    for (; left < length; left += APART / 4) {
      const at = [ax, ay, az].map((v, k) => v + ahead[k] * left).concat(ahead);
      const other = near(at);
      if (other && (!shared || own.has(other))) continue;
      const here = other ?? at;
      own.add(here);
      if (!other) {
        const key = `${cell(at[0])} ${cell(at[2])}`;
        others.set(key, [...(others.get(key) ?? []), at]);
      }
      for (const [along, across] of [
        [-LONG, WIDE],
        [-LONG, -WIDE],
        [LONG, 0],
      ]) {
        position.push(...here.slice(0, 3));
        way.push(...here.slice(3));
        corner.push(along, across);
      }
    }
    left -= length;
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, size] of [
    ["position", position, 3],
    ["way", way, 3],
    ["corner", corner, 2],
  ])
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  const mesh = new THREE.Mesh(geometry, material(lines.material.color));
  const viewport = new THREE.Vector4();
  mesh.onBeforeRender = (renderer) => {
    renderer.getViewport(viewport);
    resolution.value.set(viewport.z, viewport.w);
  };
  mesh.renderOrder = 3; // over all lines
  return mesh;
}

// The Dev tools' lines (frames round what they pick, the scene's axes): segments in MAGENTA unless
// given a color, 1 px, drawn over everything, last.
export function frameLines(segments, color = MAGENTA) {
  const lines = new THREE.LineSegments(
    segments,
    new THREE.LineBasicMaterial({ color, depthTest: false }),
  );
  lines.renderOrder = 1e9;
  return lines;
}

const TOLERANCE = 0.1; // meters a simplified line strays at most from the points it leaves out

// The segments (as for checkLines) with, along each run of them joined end to start, only the
// points that lie further than TOLERANCE from the straight line between those kept
// (Douglas–Peucker).
function simplify(v) {
  const out = [];
  let run = []; // the offsets in v of the run's points
  const flush = () => {
    const keep = new Uint8Array(run.length);
    keep[0] = keep[run.length - 1] = 1;
    const stack = [0, run.length - 1];
    while (stack.length) {
      const e = stack.pop();
      const s = stack.pop();
      let far = TOLERANCE * TOLERANCE;
      let at = -1;
      for (let i = s + 1; i < e; i++) {
        const d = distance2(v, run[i], run[s], run[e]);
        if (d > far) {
          far = d;
          at = i;
        }
      }
      if (at >= 0) {
        keep[at] = 1;
        stack.push(s, at, at, e);
      }
    }
    let last = run[0];
    for (let i = 1; i < run.length; i++)
      if (keep[i]) {
        const o = run[i];
        out.push(v[last], v[last + 1], v[last + 2], v[o], v[o + 1], v[o + 2]);
        last = o;
      }
  };
  for (let i = 0; i < v.length; i += 6) {
    const end = run.at(-1);
    if (
      end === undefined ||
      v[end] !== v[i] ||
      v[end + 1] !== v[i + 1] ||
      v[end + 2] !== v[i + 2]
    ) {
      if (run.length) flush();
      run = [i];
    }
    run.push(i + 3);
  }
  if (run.length) flush();
  return out;
}

// The squared distance of the point at offset p in v from the segment between those at a and b.
function distance2(v, p, a, b) {
  const dx = v[b] - v[a];
  const dy = v[b + 1] - v[a + 1];
  const dz = v[b + 2] - v[a + 2];
  const px = v[p] - v[a];
  const py = v[p + 1] - v[a + 1];
  const pz = v[p + 2] - v[a + 2];
  const length2 = dx * dx + dy * dy + dz * dz;
  const t = length2 ? Math.min(Math.max((px * dx + py * dy + pz * dz) / length2, 0), 1) : 0;
  const x = px - t * dx;
  const y = py - t * dy;
  const z = pz - t * dz;
  return x * x + y * y + z * z;
}
