// "Street map" in the menu: the street map of public/streetmap.bin (tools/streetmap.mjs) as
// geometry on the terrain, sharp at any distance: the land as a grid, areas as triangles, lines as
// one quad per piece of at most PIECE meters that its shader cuts to a band with round ends (dashed
// if its style says). Each vertex takes its height from a texture of the terrain's; all is drawn in
// the street map's order over each other, whatever its depth, so the sky stays behind it.
import * as THREE from "three";
import { Packed } from "./pack.js";

const TREE = ["#b5d29f", "#8bb373"]; // a tree's fill and rim
const TREE_RADIUS = 2; // meters
const PIECE = 20; // meters at most between a line's points, so it follows the terrain
const GRID = 128; // the land's cells across
const HEIGHTS = 512; // the height texture's pixels across
// The window's height in px (CSS), which src/main.js keeps.
export const SCREEN = { value: 1 };

// Heights (GLSL, with streetMapUniforms): the terrain's at x, z in meters (heightOn), and the clip
// position there (lifted).
const LIFT = /* glsl */ `
  uniform sampler2D heights;
  uniform vec4 area; // x0, z0, width, depth
  float heightOn(vec2 at) {
    return texture(heights, (at - area.xy) / area.zw).r;
  }
  vec4 lifted(vec2 at) {
    return projectionMatrix * viewMatrix * vec4(at.x, heightOn(at), at.y, 1.0);
  }`;
// Whether x, z (in meters) is off the area (GLSL, in the fragment shaders), where all of the
// street map is cut off.
const OFF = /* glsl */ `
  uniform vec4 area; // x0, z0, width, depth
  bool off(vec2 q) {
    vec2 f = (q - area.xy) / area.zw;
    return any(lessThan(f, vec2(0.0))) || any(greaterThan(f, vec2(1.0)));
  }`;
// A square from -1 to 1 in x and y, drawn once per instance.
const QUAD = new THREE.InstancedBufferGeometry();
QUAD.setAttribute(
  "position",
  new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
);
QUAD.setIndex([0, 1, 2, 0, 2, 3]);

const streetMapUniforms = (heights, area) => ({
  heights: { value: heights },
  area: { value: new THREE.Vector4(...area) },
});
const COLOR = /* glsl */ `
  uniform vec3 color;
  vec4 colored(float alpha) {
    return vec4(color, alpha);
  }`;

// area: x0, z0, width, depth of the area; heightAt(x, z): the terrain's. Gives a texture of the
// terrain's heights there for createStreetMap and the roofs.
export function streetMapHeights(area, heightAt) {
  const [x0, z0, width, depth] = area;
  const data = new Uint16Array(HEIGHTS * HEIGHTS);
  for (let j = 0; j < HEIGHTS; j++)
    for (let i = 0; i < HEIGHTS; i++)
      data[j * HEIGHTS + i] = THREE.DataUtils.toHalfFloat(
        heightAt(x0 + ((i + 0.5) / HEIGHTS) * width, z0 + ((j + 0.5) / HEIGHTS) * depth),
      );
  const texture = new THREE.DataTexture(
    data,
    HEIGHTS,
    HEIGHTS,
    THREE.RedFormat,
    THREE.HalfFloatType,
  );
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// A material drawing flat x, z (position.xz) at the terrain's height in one color.
export function streetMapMaterial(color, heights, area) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) },
      ...streetMapUniforms(heights, area),
    },
    vertexShader: /* glsl */ `
      ${LIFT}
      varying vec2 at;
      void main() {
        at = (modelMatrix * vec4(position, 1.0)).xz;
        gl_Position = lifted(at);
      }`,
    fragmentShader: /* glsl */ `
      ${COLOR}
      ${OFF}
      varying vec2 at;
      void main() {
        if (off(at)) discard;
        gl_FragColor = colored(1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    depthFunc: THREE.AlwaysDepth,
  });
}

// A line width meters wide, dashed [on, off] meters if dash, drawn with that opacity; at least
// 1 px wide, the paler the thinner it would be.
function strokeMaterial({ stroke, width, dash = [0, 0], opacity = 1 }, heights, area) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(stroke) },
      ...streetMapUniforms(heights, area),
      radius: { value: width / 2 },
      dash: { value: new THREE.Vector2(...dash) },
      opacity: { value: opacity },
      screen: SCREEN,
    },
    vertexShader: /* glsl */ `
      ${LIFT}
      attribute vec4 segment; // its ends' x, z
      attribute vec2 more; // square ends (cut), meters along its line where it starts
      uniform float radius, screen, opacity;
      varying vec2 p;
      varying vec4 ends;
      varying float wide, fade, squared, start;
      void main() {
        vec2 a = segment.xy, b = segment.zw;
        vec2 end = position.x < 0.0 ? a : b;
        float pixel = 2.0 * lifted(end).w / (projectionMatrix[1][1] * screen); // meters a px spans
        wide = max(radius, 0.5 * pixel);
        fade = min(2.0 * radius / pixel, 1.0) * opacity;
        vec2 along = b == a ? vec2(1.0, 0.0) : normalize(b - a);
        vec2 across = vec2(-along.y, along.x);
        // position.x: -1 at a, 1 at b; position.y: -1 or 1 to either side.
        p = end + (along * position.x + across * position.y) * wide;
        ends = segment;
        squared = more.x;
        start = more.y;
        gl_Position = lifted(p);
      }`,
    fragmentShader: /* glsl */ `
      ${COLOR}
      ${OFF}
      uniform vec2 dash;
      varying vec2 p;
      varying vec4 ends;
      varying float wide, fade, squared, start;
      void main() {
        if (fade <= 0.0 || off(p)) discard;
        vec2 a = ends.xy, ab = ends.zw - ends.xy;
        float length2 = max(dot(ab, ab), 1e-6);
        float along = dot(p - a, ab) / length2;
        if ((along < 0.0 && mod(squared, 2.0) > 0.5) || (along > 1.0 && squared > 1.5)) discard;
        float t = clamp(along, 0.0, 1.0);
        float d = length(p - a - ab * t); // meters from the piece
        if (dash.x > 0.0 && mod(start + t * sqrt(length2), dash.x + dash.y) > dash.x) discard;
        float alpha = clamp((wide - d) / fwidth(d) + 0.5, 0.0, 1.0) * fade;
        if (alpha <= 0.0) discard;
        gl_FragColor = colored(alpha);
        #include <colorspace_fragment>
      }`,
    alphaToCoverage: true,
    side: THREE.DoubleSide, // its quads face down: x east, z south
    depthFunc: THREE.AlwaysDepth,
  });
}

// map: public/streetmap.bin; area: x0, z0, width, depth of the area in the scene; heights:
// streetMapHeights'. Gives a group of its meshes in drawing order (renderOrder 1 on), the
// buildings' color in userData.building.
export function createStreetMap(map, area, heights) {
  const [x0, z0, width, depth] = area;
  const length = new Uint32Array(map, 0, 1)[0];
  const { land, building, styles } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(map, 4, length)),
  );
  const packed = new Packed(new Uint8Array(map, 4 + length));

  // Per geometry its rings [[x, z], …] in scene meters.
  const geometries = [];
  let [x, z] = [0, 0];
  for (let left = packed.number(); left > 0; left--) {
    const rings = [];
    for (let ring = packed.number(); ring > 0; ring--) {
      const points = [];
      for (let i = packed.number(); i > 0; i--) {
        x += packed.signed();
        z += packed.signed();
        points.push([x0 + x / 10, z0 + z / 10]);
      }
      rings.push(points);
    }
    geometries.push(rings);
  }

  // An area's triangles [x, z, …], its rings filled even-odd: one inside an even number of the
  // others is an outline, the rest are holes in the outline round them.
  const inside = ([px, pz], ring) => {
    let hit = false;
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
      const [[ax, az], [bx, bz]] = [ring[i], ring[k]];
      if (az > pz !== bz > pz && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) hit = !hit;
    }
    return hit;
  };
  const triangulate = (rings, out) => {
    const depthOf = rings.map((r, i) => rings.filter((o, k) => k !== i && inside(r[0], o)).length);
    const vectors = rings.map((r) => r.map(([px, pz]) => new THREE.Vector2(px, pz)));
    rings.forEach((ring, i) => {
      if (depthOf[i] % 2) return;
      const holes = vectors.filter(
        (_, k) => depthOf[k] === depthOf[i] + 1 && inside(rings[k][0], ring),
      );
      const points = [vectors[i], ...holes].flat();
      for (const corners of THREE.ShapeUtils.triangulateShape(vectors[i], holes))
        for (const c of corners) out.push(points[c].x, 0, points[c].y);
    });
  };
  // A line's pieces [ax, az, bx, bz, …], each at most PIECE meters long.
  // more: per piece 1 if its line starts there square, 2 if it ends there square, 3 both, else 0
  // (butt); and the meters along its line where it starts.
  const cut = (rings, out, more, butt) => {
    for (const ring of rings) {
      let start = 0;
      for (let i = 1; i < ring.length; i++) {
        const [[ax, az], [bx, bz]] = [ring[i - 1], ring[i]];
        const meters = Math.hypot(bx - ax, bz - az);
        const n = Math.ceil(meters / PIECE) || 1;
        for (let k = 0; k < n; k++) {
          out.push(
            ax + ((bx - ax) * k) / n,
            az + ((bz - az) * k) / n,
            ax + ((bx - ax) * (k + 1)) / n,
            az + ((bz - az) * (k + 1)) / n,
          );
          const first = i === 1 && k === 0;
          const last = i === ring.length - 1 && k === n - 1;
          more.push(butt ? (first ? 1 : 0) + (last ? 2 : 0) : 0, start + (meters * k) / n);
        }
        start += meters;
      }
    }
  };

  const group = new THREE.Group();
  const add = (mesh) => {
    mesh.renderOrder = group.children.length + 1; // after the sky
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  // The land: a grid, so it follows the terrain.
  const grid = new THREE.PlaneGeometry(width, depth, GRID, GRID).rotateX(-Math.PI / 2);
  grid.translate(x0 + width / 2, 0, z0 + depth / 2);
  add(new THREE.Mesh(grid, streetMapMaterial(land, heights, area)));
  // Each style's shapes in one mesh, drawn in the order its first one has.
  const lists = new Map(); // style number -> values
  let g = 0;
  for (let left = packed.number(); left > 0; left--) {
    const code = packed.number();
    const rings = geometries[(g += packed.signed())];
    const number = code >> 1;
    if (!lists.has(number)) lists.set(number, { values: [], ends: [] });
    const { values, ends } = lists.get(number);
    if (code & 1) triangulate(rings, values);
    else cut(rings, values, ends, styles[number].butt);
  }
  for (const [number, { values, ends }] of lists) {
    const style = styles[number];
    if (style.fill) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(values, 3));
      add(new THREE.Mesh(geometry, streetMapMaterial(style.fill, heights, area)));
    } else {
      const geometry = QUAD.clone();
      geometry.setAttribute(
        "segment",
        new THREE.InstancedBufferAttribute(new Float32Array(values), 4),
      );
      geometry.setAttribute("more", new THREE.InstancedBufferAttribute(new Float32Array(ends), 2));
      geometry.instanceCount = values.length / 4;
      add(new THREE.Mesh(geometry, strokeMaterial(style, heights, area)));
    }
  }
  group.userData.building = building;
  return group;
}

// Trees (x, z, … in scene meters) as dots on the terrain, all TREE_RADIUS meters wide, green with
// a darker rim, as openstreetmap.org draws single trees: one quad per tree that its shader cuts
// to a disc.
export function streetMapTrees(trees, heights, area) {
  const values = [];
  for (let i = 0; i < trees.length; i += 2) values.push(trees[i], trees[i + 1], TREE_RADIUS);
  const geometry = QUAD.clone();
  geometry.setAttribute("tree", new THREE.InstancedBufferAttribute(new Float32Array(values), 3));
  geometry.instanceCount = values.length / 3;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...streetMapUniforms(heights, area),
      fill: { value: new THREE.Color(TREE[0]) },
      rim: { value: new THREE.Color(TREE[1]) },
    },
    vertexShader: /* glsl */ `
      ${LIFT}
      attribute vec3 tree; // x, z, crown radius
      varying vec2 local; // -1 to 1 across the disc
      varying vec2 at;
      void main() {
        local = position.xy;
        at = tree.xy + position.xy * tree.z;
        gl_Position = lifted(at);
      }`,
    fragmentShader: /* glsl */ `
      ${OFF}
      uniform vec3 fill, rim;
      varying vec2 local;
      varying vec2 at;
      void main() {
        if (off(at)) discard;
        float d = length(local);
        float alpha = clamp((1.0 - d) / fwidth(d) + 0.5, 0.0, 1.0);
        if (alpha <= 0.0) discard;
        gl_FragColor = vec4(mix(fill, rim, smoothstep(0.75, 0.85, d)), alpha);
        #include <colorspace_fragment>
      }`,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    depthFunc: THREE.AlwaysDepth,
  });
  const dots = new THREE.Mesh(geometry, material);
  dots.frustumCulled = false;
  return dots;
}
