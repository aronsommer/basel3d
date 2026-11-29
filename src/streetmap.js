// The button "Street map": the street map of public/streetmap.bin (tools/streetmap.mjs) as
// geometry on the terrain, sharp at any distance: the land as a grid, areas as triangles (halved
// where the terrain bends) in a color or a pattern, lines as one quad per piece of at most PIECE
// meters that its shader cuts to a band with round ends (dashed if its style says), names as one
// quad per letter. Each vertex takes its height from a texture of the terrain's; all is drawn in
// the street map's order over each other, whatever its depth, so the sky stays behind it.
import * as THREE from "three";
import { Packed } from "./pack.js";

const PIECE = 20; // meters at most between a line's points, so it follows the terrain
const ANISOTROPY = 8; // of the names' and patterns' textures: sharp when seen at a slant
const BEND = 4; // meters an area's edge longer than PIECE may leave the terrain
const HALVINGS = 12; // at most, of an area's triangle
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

// Blending by alpha for what is see-through yet drawn in the street map's order among the rest.
const SEE_THROUGH = { blending: THREE.CustomBlending };
// The same for textures with premultiplied alpha, so filtering mixes no color of the clear texels
// (black) into the edges; read without colorSpace, since the hardware's sRGB decoding of
// premultiplied colors darkens the edges.
const PREMULTIPLIED = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};
// Flat x, z (position.xz) at the terrain's height, at in the fragment shader.
const FLAT = /* glsl */ `
  ${LIFT}
  varying vec2 at;
  void main() {
    at = (modelMatrix * vec4(position, 1.0)).xz;
    gl_Position = lifted(at);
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

// A material drawing flat x, z (position.xz) at the terrain's height in one color, with opacity.
export function streetMapMaterial(color, heights, area, opacity = 1) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) },
      opacity: { value: opacity },
      ...streetMapUniforms(heights, area),
    },
    vertexShader: FLAT,
    fragmentShader: /* glsl */ `
      ${COLOR}
      ${OFF}
      uniform float opacity;
      varying vec2 at;
      void main() {
        if (off(at)) discard;
        gl_FragColor = colored(opacity);
        #include <colorspace_fragment>
      }`,
    ...(opacity < 1 && SEE_THROUGH),
    side: THREE.DoubleSide,
    depthFunc: THREE.AlwaysDepth,
  });
}

// A material drawing flat x, z in a texture repeated every tile meters (east, south), with opacity.
function patternMaterial(texture, tile, opacity, heights, area) {
  return new THREE.ShaderMaterial({
    uniforms: {
      pattern: { value: texture },
      tile: { value: new THREE.Vector2(...tile) },
      opacity: { value: opacity },
      ...streetMapUniforms(heights, area),
    },
    vertexShader: FLAT,
    fragmentShader: /* glsl */ `
      ${OFF}
      uniform sampler2D pattern;
      uniform vec2 tile;
      uniform float opacity;
      varying vec2 at;
      void main() {
        if (off(at)) discard;
        vec4 c = texture(pattern, at / tile);
        if (c.a <= 0.0) discard;
        gl_FragColor = sRGBTransferEOTF(vec4(c.rgb / c.a, c.a * opacity)); // stored as sRGB
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a; // premultiplied after the color's conversion
      }`,
    ...PREMULTIPLIED,
    side: THREE.DoubleSide,
    depthFunc: THREE.AlwaysDepth,
  });
}

// A line width meters wide, dashed [on, off, …] (at most DASHES) meters if dash, drawn with that
// opacity; at least 1 px wide, the paler the thinner it would be; if darken, only darkening what
// lies below (the least of both per channel), its edges fading to white.
const DASHES = 8;
function strokeMaterial({ stroke, width, dash = [], opacity = 1, darken }, heights, area) {
  return new THREE.ShaderMaterial({
    ...(darken && { defines: { DARKEN: 1 } }),
    uniforms: {
      color: { value: new THREE.Color(stroke) },
      ...streetMapUniforms(heights, area),
      radius: { value: width / 2 },
      dash: { value: Array.from({ length: DASHES }, (_, i) => dash[i] ?? 0) },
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
      uniform float dash[${DASHES}];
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
        float period = 0.0;
        for (int i = 0; i < ${DASHES}; i++) period += dash[i];
        if (period > 0.0) {
          // Off where m falls in an odd part.
          float m = mod(start + t * sqrt(length2), period), end = 0.0;
          for (int i = 0; i < ${DASHES}; i++) {
            end += dash[i];
            if (m < end) {
              if (i % 2 == 1) discard;
              break;
            }
          }
        }
        float alpha = clamp((wide - d) / fwidth(d) + 0.5, 0.0, 1.0) * fade;
        if (alpha <= 0.0) discard;
        #ifdef DARKEN
          gl_FragColor = vec4(mix(vec3(1.0), color, alpha), 1.0);
        #else
          gl_FragColor = colored(alpha);
        #endif
        #include <colorspace_fragment>
      }`,
    ...(darken
      ? { blending: THREE.CustomBlending, blendEquation: THREE.MinEquation }
      : { alphaToCoverage: true }),
    side: THREE.DoubleSide, // its quads face down: x east, z south
    depthFunc: THREE.AlwaysDepth,
  });
}

// An SVG's or PNG's bytes as a decoded image.
async function imageOf(bytes, svg) {
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([bytes], { type: svg ? "image/svg+xml" : "image/png" }));
  await image.decode();
  URL.revokeObjectURL(image.src);
  return image;
}

const FONT = "Inter"; // the labels', the page's (style.css)
const GLYPH_TEXELS = 64; // a glyph's em in the labels' texture
const LABEL_ATLAS = 2048; // the labels' texture's texels across
const GAP = 8; // texels between its letters, so its smaller mipmaps mix none of a neighbor in
const MAX_TURN = (22.5 * Math.PI) / 180; // at most between a name's letters
// A label style's canvas font at size px.
const fontOf = (style, px) => `${style.italic ? "italic " : ""}${style.weight} ${px}px "${FONT}"`;

// Names (style number, name number and line [[x, z], …] in scene meters, as createStreetMap reads
// them) along their lines, in their order, each where it fits: not longer than its line, not
// turning more than MAX_TURN from letter to letter, upright, hiding no name placed before it and
// not within its style's repeat meters of the same name; spaced its style's spacing apart. A
// style with point puts its names level at their one point instead (placePoint). One quad per
// letter, in a texture of each letter in each font, once the font is there.
function labelMesh(list, styles, names, heights, area) {
  const geometry = QUAD.clone();
  const material = new THREE.ShaderMaterial({
    uniforms: { atlas: { value: null }, ...streetMapUniforms(heights, area) },
    vertexShader: /* glsl */ `
      ${LIFT}
      attribute vec4 place; // x, z, half width, half height
      attribute vec4 rect; // u0, v0, u1, v1
      attribute float turn; // radians from east toward south
      attribute vec4 tint; // sRGB red, green, blue and alpha
      varying vec2 at, uv0;
      varying vec4 color;
      void main() {
        color = tint;
        vec2 along = vec2(cos(turn), sin(turn)), down = vec2(-along.y, along.x);
        at = place.xy + along * position.x * place.z + down * position.y * place.w;
        uv0 = mix(rect.xy, rect.zw, position.xy * 0.5 + 0.5);
        gl_Position = lifted(at);
      }`,
    fragmentShader: /* glsl */ `
      ${OFF}
      uniform sampler2D atlas;
      varying vec2 at, uv0;
      varying vec4 color;
      void main() {
        if (off(at)) discard;
        float a = texture(atlas, uv0).a * color.a; // the letter's white shape in its color
        if (a <= 0.0) discard;
        gl_FragColor = sRGBTransferEOTF(vec4(color.rgb, a));
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a; // premultiplied after the color's conversion
      }`,
    ...PREMULTIPLIED,
    side: THREE.DoubleSide,
    depthFunc: THREE.AlwaysDepth,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false; // until its font is there
  placeLabels(list, styles, names).then(({ glyphs, texture }) => {
    for (const [name, size] of [
      ["place", 4],
      ["rect", 4],
      ["turn", 1],
      ["tint", 4],
    ])
      geometry.setAttribute(
        name,
        new THREE.InstancedBufferAttribute(new Float32Array(glyphs[name]), size),
      );
    geometry.instanceCount = glyphs.turn.length;
    material.uniforms.atlas.value = texture;
    mesh.visible = true;
  });
  return mesh;
}

async function placeLabels(list, styles, names) {
  await Promise.all(styles.map((style) => document.fonts.load(fontOf(style, GLYPH_TEXELS))));
  const measure = document.createElement("canvas").getContext("2d");
  // A text's width in texels in a font, measured once.
  const widthsOf = new Map();
  const widthOf = (font, text) => {
    const key = `${font}|${text}`;
    if (!widthsOf.has(key)) {
      measure.font = font;
      widthsOf.set(key, measure.measureText(text).width);
    }
    return widthsOf.get(key);
  };
  // Per style and text the letters' starts and widths in meters, and the text's width: each
  // letter's own width, moved by the kerning between it and the one before (a pair's width less
  // its two letters').
  const layouts = new Map();
  const layout = (s, text) => {
    const key = `${s} ${text}`;
    if (!layouts.has(key)) {
      const style = styles[s];
      const font = fontOf(style, GLYPH_TEXELS);
      const scale = style.size / GLYPH_TEXELS;
      const letters = [...text];
      const widths = letters.map((c) => widthOf(font, c) * scale);
      const starts = [0];
      for (let i = 1; i < letters.length; i++) {
        const pair = letters[i - 1] + letters[i];
        const kern =
          widthOf(font, pair) - widthOf(font, letters[i - 1]) - widthOf(font, letters[i]);
        starts.push(starts[i - 1] + widths[i - 1] + kern * scale);
      }
      const width = starts.at(-1) + widths.at(-1);
      layouts.set(key, { letters, starts, widths, width });
    }
    return layouts.get(key);
  };
  const taken = new Map(); // grid cell -> boxes [x0, z0, x1, z1]
  const CELL = 20;
  const cells = ([x0, z0, x1, z1]) => {
    const keys = [];
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) keys.push(`${i},${j}`);
    return keys;
  };
  const free = (box) =>
    cells(box).every((key) =>
      (taken.get(key) ?? []).every(
        (b) => b[0] >= box[2] || b[2] <= box[0] || b[1] >= box[3] || b[3] <= box[1],
      ),
    );
  const take = (box) => {
    for (const key of cells(box)) {
      if (!taken.has(key)) taken.set(key, []);
      taken.get(key).push(box);
    }
  };
  const placedAt = new Map(); // name number -> centers [x, z]
  const placed = []; // { s, chars, letters: [x, z, half width, half height, turn] }
  // A letter's box [x0, z0, x1, z1] as it lies turned.
  const boxOf = ([x, z, w, h, turn]) => {
    const [c, si] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
    const [ex, ez] = [w * c + h * si, w * si + h * c];
    return [x - ex, z - ez, x + ex, z + ez];
  };

  for (const [s, n, line] of list) {
    const style = styles[s];
    if (style.point) {
      placePoint(s, names[n], line[0]);
      continue;
    }
    const { letters, starts, widths, width } = layout(s, names[n]);
    // Upright: along the line where it runs east, else against it; with dy, along the line dy
    // meters off it, below the text (as the style does), or, if inside, to the line's right
    // whichever way the text runs.
    const upright = (l) => (l.at(-1)[0] >= l[0][0] ? l : [...l].reverse());
    const path = style.inside
      ? upright(offsetLine(line, style.dy))
      : style.dy
        ? offsetLine(upright(line), style.dy)
        : upright(line);
    const lengths = [0];
    for (let i = 1; i < path.length; i++)
      lengths.push(
        lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
      );
    const total = lengths.at(-1);
    if (width > total) continue;
    // The point d meters along the path.
    const pointAt = (d) => {
      let i = 1;
      while (i < path.length - 1 && lengths[i] < d) i++;
      const [a, b] = [path[i - 1], path[i]];
      const f = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
    const half = style.size * 0.7 + (style.halo ?? 0); // half a letter's height with its halo
    const tryAt = (center) => {
      const start = center - width / 2;
      if (start < 0 || start + width > total) return null;
      const result = [];
      let last = null;
      for (let i = 0; i < letters.length; i++) {
        const w = widths[i] / 2 + (style.halo ?? 0);
        // Turned as the line runs from the letter's start to its end, so it rides its bends.
        const [x, z] = pointAt(start + starts[i] + widths[i] / 2);
        const [ax, az] = pointAt(start + starts[i]);
        const [bx, bz] = pointAt(start + starts[i] + widths[i]);
        const turn = Math.atan2(bz - az, bx - ax);
        if (last !== null) {
          const delta = Math.atan2(Math.sin(turn - last), Math.cos(turn - last));
          if (Math.abs(delta) > MAX_TURN) return null;
        }
        last = turn;
        result.push([x, z, w, half, turn]);
      }
      return result;
    };
    const count = style.spacing > 0 ? Math.max(1, Math.floor(total / style.spacing)) : 1;
    const first = (total - (count - 1) * style.spacing) / 2;
    const tolerance = style.spacing > 0 ? style.spacing / 2 : total / 2;
    for (let k = 0; k < count; k++) {
      const target = first + k * style.spacing;
      for (let step = 0; step <= tolerance; step += style.size) {
        const result =
          [target + step, target - step]
            .map((center) => tryAt(center))
            .find(
              (r) =>
                r &&
                r.every((letter) => free(boxOf(letter))) &&
                (placedAt.get(n) ?? []).every(
                  ([px, pz]) =>
                    Math.hypot(px - r[r.length >> 1][0], pz - r[r.length >> 1][1]) >= style.repeat,
                ),
            ) ?? null;
        if (!result) continue;
        for (const letter of result) take(boxOf(letter));
        if (!placedAt.has(n)) placedAt.set(n, []);
        placedAt.get(n).push(result[result.length >> 1]);
        placed.push({ s, chars: letters, letters: result });
        break;
      }
    }
  }
  // A line [[x, z], …] moved d meters to its right (south of a line running east): each point
  // along both its pieces' normals, at a bend as far as keeps the pieces d off (at most 3 d).
  function offsetLine(points, d) {
    const normals = [];
    for (let i = 1; i < points.length; i++) {
      const [dx, dz] = [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]];
      const length = Math.hypot(dx, dz) || 1;
      normals.push([-dz / length, dx / length]);
    }
    return points.map(([x, z], i) => {
      const [a, b] = [normals[Math.max(i - 1, 0)], normals[Math.min(i, normals.length - 1)]];
      const [nx, nz] = [a[0] + b[0], a[1] + b[1]];
      const length = Math.hypot(nx, nz) || 1;
      const cos = (nx * a[0] + nz * a[1]) / length; // of the half angle between the pieces
      const far = d / Math.max(cos, 1 / 3);
      return [x + (nx / length) * far, z + (nz / length) * far];
    });
  }
  // A name at a point, level, its words in lines no wider than its style's wrap, the lines'
  // middle its style's dy below the point; only where it hides no name placed before it.
  function placePoint(s, name, [px, pz]) {
    const style = styles[s];
    const rows = [];
    for (const word of name.split(" ")) {
      const row = rows.length ? `${rows.at(-1)} ${word}` : word;
      if (rows.length && layout(s, row).width <= style.wrap) rows[rows.length - 1] = row;
      else rows.push(word);
    }
    const tall = style.size * 1.2; // a line's height
    const half = style.size * 0.7 + (style.halo ?? 0);
    const chars = [];
    const letters = [];
    rows.forEach((row, r) => {
      const { letters: rowChars, starts, widths, width } = layout(s, row);
      const z = pz + (style.dy ?? 0) + (r - (rows.length - 1) / 2) * tall;
      rowChars.forEach((char, i) => {
        chars.push(char);
        letters.push([
          px - width / 2 + starts[i] + widths[i] / 2,
          z,
          widths[i] / 2 + (style.halo ?? 0),
          half,
          0,
        ]);
      });
    });
    if (!letters.every((letter) => free(boxOf(letter)))) return;
    for (const letter of letters) take(boxOf(letter));
    placed.push({ s, chars, letters });
  }

  // Each letter once per font as its halo (part 0, per halo width) and as itself (part 1), in
  // white on shelves in one texture, colored when drawn: a name's halos under all of its letters.
  const partsOf = (style) => (style.halo ? [0, 1] : [1]);
  const haloOf = (style) => Math.round(((2 * (style.halo ?? 0)) / style.size) * GLYPH_TEXELS);
  const keyOf = (style, letter, part) =>
    `${fontOf(style, GLYPH_TEXELS)} ${part ? "" : haloOf(style)} ${letter}`;
  const cellOf = new Map(); // keyOf -> [x, y, w, h] in texels
  const cellsNeeded = [];
  for (const { s, chars } of placed)
    for (const part of partsOf(styles[s]))
      for (const letter of chars) {
        const key = keyOf(styles[s], letter, part);
        if (!cellOf.has(key)) {
          cellOf.set(key, null);
          cellsNeeded.push([styles[s], letter, part, key]);
        }
      }
  const sizes = cellsNeeded.map(([style, letter]) => {
    measure.font = fontOf(style, GLYPH_TEXELS);
    return [
      Math.ceil(measure.measureText(letter).width + haloOf(style)) + 2,
      Math.ceil(1.4 * GLYPH_TEXELS + haloOf(style)),
    ];
  });
  let [x, y, row] = [0, 0, 0];
  const corners = sizes.map(([w, h]) => {
    if (x + w > LABEL_ATLAS) [x, y, row] = [0, y + row, 0];
    const corner = [x, y];
    x += w + GAP;
    row = Math.max(row, h + GAP);
    return corner;
  });
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [LABEL_ATLAS, Math.max(1, y + row)];
  const c = canvas.getContext("2d");
  Object.assign(c, {
    textAlign: "center",
    textBaseline: "middle",
    lineJoin: "round",
    fillStyle: "#fff",
    strokeStyle: "#fff",
  });
  cellsNeeded.forEach(([style, letter, part, key], i) => {
    const [[w, h], [cx, cy]] = [sizes[i], corners[i]];
    c.font = fontOf(style, GLYPH_TEXELS);
    if (part) c.fillText(letter, cx + w / 2, cy + h / 2);
    else {
      c.lineWidth = haloOf(style);
      c.strokeText(letter, cx + w / 2, cy + h / 2);
    }
    cellOf.set(key, [cx, cy, w, h]);
  });
  const texture = new THREE.CanvasTexture(canvas);
  Object.assign(texture, { flipY: false, anisotropy: ANISOTROPY, premultiplyAlpha: true });

  // A color #rrggbb or #rrggbbaa as its sRGB red, green, blue and its alpha, 0 to 1.
  const tintOf = (hex) =>
    [1, 3, 5, 7].map((i) =>
      i < 7 || hex.length > 7 ? parseInt(hex.slice(i, i + 2), 16) / 255 : 1,
    );
  const glyphs = { place: [], rect: [], turn: [], tint: [] };
  for (const { s, chars, letters } of placed) {
    const style = styles[s];
    const scale = style.size / GLYPH_TEXELS;
    for (const part of partsOf(style))
      chars.forEach((letter, i) => {
        const [cx, cy, w, h] = cellOf.get(keyOf(style, letter, part));
        const [px, pz, , , turn] = letters[i];
        glyphs.place.push(px, pz, (w * scale) / 2, (h * scale) / 2);
        glyphs.rect.push(
          cx / canvas.width,
          cy / canvas.height,
          (cx + w) / canvas.width,
          (cy + h) / canvas.height,
        );
        glyphs.turn.push(turn);
        glyphs.tint.push(...tintOf(part ? style.fill : style.haloFill));
      });
  }
  return { glyphs, texture };
}

// A pattern's texture by its name, from public/patterns/ as loadFile (path in public/ to its
// bytes) gives it; an SVG drawn at least 128 px across.
function patternTexture(name, loadFile) {
  const texture = new THREE.Texture();
  Object.assign(texture, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    flipY: false, // the image's top to the north
    anisotropy: ANISOTROPY,
    premultiplyAlpha: true, // its sRGB read as it is (no colorSpace), turned in the shader
  });
  texture.loaded = loadFile(`patterns/${name}`).then(async (bytes) => {
    const svg = name.endsWith(".svg");
    const image = await imageOf(bytes, svg);
    const scale = svg ? Math.max(2, 128 / image.width) : 1;
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [image.width * scale, image.height * scale];
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    texture.image = canvas;
    texture.needsUpdate = true;
  });
  return texture;
}

// map: public/streetmap.bin; area: x0, z0, width, depth of the area in the scene; heights:
// streetMapHeights'; loadFile: a file in public/ by its path as bytes, for the patterns. Gives a
// group of its meshes in drawing order (renderOrder 1 on, the names last), in userData the
// buildings' color (building) and the renderOrder for the roofs among them (roofOrder), the
// single trees' style (tree) and theirs (treeOrder).
export function createStreetMap(map, area, heights, loadFile) {
  const [x0, z0, width, depth] = area;
  const length = new Uint32Array(map, 0, 1)[0];
  const { land, building, tree, styles, labels, names } = JSON.parse(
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
      // It drops each ring's repeated end point and turns rings in place, so the points after it.
      const triangles = THREE.ShapeUtils.triangulateShape(vectors[i], holes);
      const points = [vectors[i], ...holes].flat();
      for (const corners of triangles) fill(...corners.map((k) => [points[k].x, points[k].y]), out);
    });
  };
  // The terrain's height at x, z as the shaders read it from heights: linear between texels.
  const texels = Float32Array.from(heights.image.data, THREE.DataUtils.fromHalfFloat);
  const texel = (i, j) =>
    texels[Math.min(Math.max(j, 0), HEIGHTS - 1) * HEIGHTS + Math.min(Math.max(i, 0), HEIGHTS - 1)];
  const heightOn = (px, pz) => {
    const [u, v] = [((px - x0) / width) * HEIGHTS - 0.5, ((pz - z0) / depth) * HEIGHTS - 0.5];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [fu, fv] = [u - i, v - j];
    const top = texel(i, j) + (texel(i + 1, j) - texel(i, j)) * fu;
    const bottom = texel(i, j + 1) + (texel(i + 1, j + 1) - texel(i, j + 1)) * fu;
    return top + (bottom - top) * fv;
  };
  // An edge's middle if it is to be halved: longer than PIECE and more than BEND meters off the
  // terrain somewhere, so a triangle, lifted only at its corners, follows the terrain. By the
  // edge alone, its ends in a fixed order, so both triangles at an edge halve it alike.
  const split = (p, q) => {
    const [a, b] = p[0] < q[0] || (p[0] === q[0] && p[1] <= q[1]) ? [p, q] : [q, p];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= PIECE) return null;
    const [ha, hb] = [heightOn(...a), heightOn(...b)];
    const off = (t) =>
      Math.abs(heightOn(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) - (ha + (hb - ha) * t));
    return off(0.25) > BEND || off(0.5) > BEND || off(0.75) > BEND
      ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      : null;
  };
  // A triangle [x, z] ×3 into out as x, 0, z ×3, its edges halved as split says, again and again
  // up to HALVINGS deep (thin slivers along an unhalved edge could go on).
  const fill = (a, b, c, out, deep = 0) => {
    const [ab, bc, ca] = deep < HALVINGS ? [split(a, b), split(b, c), split(c, a)] : [];
    const halved = [ab, bc, ca].filter(Boolean).length;
    if (!halved) out.push(a[0], 0, a[1], b[0], 0, b[1], c[0], 0, c[1]);
    else if (halved === 3) {
      for (const t of [
        [a, ab, ca],
        [ab, b, bc],
        [ca, bc, c],
        [ab, bc, ca],
      ])
        fill(...t, out, deep + 1);
    } else {
      // Turned so the halved edges come first: one from p to q, or two from p over q to r.
      const turn = halved === 1 ? (ab ? 0 : bc ? 1 : 2) : !ca ? 0 : !ab ? 1 : 2;
      const [p, q, r, pq, qr] = [
        [a, b, c, ab, bc],
        [b, c, a, bc, ca],
        [c, a, b, ca, ab],
      ][turn];
      if (halved === 1) {
        fill(p, pq, r, out, deep + 1);
        fill(pq, q, r, out, deep + 1);
      } else {
        fill(pq, q, qr, out, deep + 1);
        fill(p, pq, qr, out, deep + 1);
        fill(p, qr, r, out, deep + 1);
      }
    }
  };
  // A line's pieces [ax, az, bx, bz, …], each at most PIECE meters long; round each ring if loop.
  // more: per piece 1 if its line starts there square, 2 if it ends there square, 3 both, else 0
  // (butt); and the meters along its line where it starts.
  const cut = (rings, out, more, butt, loop) => {
    for (const line of rings) {
      const ring = loop ? [...line, line[0]] : line;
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
  const textures = new Map(); // pattern name -> texture
  const lists = new Map(); // style number -> values
  let g = 0;
  for (let left = packed.number(); left > 0; left--) {
    const code = packed.number();
    const rings = geometries[(g += packed.signed())];
    const number = code >> 1;
    if (!lists.has(number)) lists.set(number, { values: [], ends: [] });
    const { values, ends } = lists.get(number);
    if (code & 1) triangulate(rings, values);
    else cut(rings, values, ends, styles[number].butt, styles[number].loop);
  }
  for (const [number, { values, ends }] of lists) {
    const style = styles[number];
    if (style.fill || style.pattern) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(values, 3));
      if (style.fill)
        add(new THREE.Mesh(geometry, streetMapMaterial(style.fill, heights, area, style.opacity)));
      else {
        if (!textures.has(style.pattern))
          textures.set(style.pattern, patternTexture(style.pattern, loadFile));
        const texture = textures.get(style.pattern);
        const mesh = new THREE.Mesh(
          geometry,
          patternMaterial(texture, style.tile, style.opacity ?? 1, heights, area),
        );
        mesh.visible = false; // until its texture is there
        texture.loaded.then(() => (mesh.visible = true));
        add(mesh);
      }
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
  // The names: style and name number, then the line's points, each as the step from the one
  // before.
  const lines = [];
  [x, z] = [0, 0];
  for (let left = packed.number(); left > 0; left--) {
    const [s, n, line] = [packed.number(), packed.number(), []];
    for (let i = packed.number(); i > 0; i--) {
      x += packed.signed();
      z += packed.signed();
      line.push([x0 + x / 10, z0 + z / 10]);
    }
    lines.push([s, n, line]);
  }
  if (lines.length) add(labelMesh(lines, labels, names, heights, area));
  // Between the meshes of the styles before them (renderOrder after + 1) and after them.
  Object.assign(group.userData, {
    building: building.fill,
    roofOrder: building.after + 1.5,
    tree,
    treeOrder: tree.after + 1.5,
  });
  return group;
}

// Trees (x, z, … in scene meters) as dots on the terrain in style (the street map's
// userData.tree: fill, width in meters, opacity): one quad per tree that its shader cuts to a
// disc.
export function streetMapTrees(trees, style, heights, area) {
  const values = [];
  for (let i = 0; i < trees.length; i += 2) values.push(trees[i], trees[i + 1], style.width / 2);
  const geometry = QUAD.clone();
  geometry.setAttribute("tree", new THREE.InstancedBufferAttribute(new Float32Array(values), 3));
  geometry.instanceCount = values.length / 3;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...streetMapUniforms(heights, area),
      fill: { value: new THREE.Color(style.fill) },
      opacity: { value: style.opacity },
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
      uniform vec3 fill;
      uniform float opacity;
      varying vec2 local;
      varying vec2 at;
      void main() {
        if (off(at)) discard;
        float d = length(local);
        float alpha = clamp((1.0 - d) / fwidth(d) + 0.5, 0.0, 1.0);
        if (alpha <= 0.0) discard;
        gl_FragColor = vec4(fill, alpha * opacity);
        #include <colorspace_fragment>
      }`,
    ...SEE_THROUGH,
    side: THREE.DoubleSide,
    depthFunc: THREE.AlwaysDepth,
  });
  const dots = new THREE.Mesh(geometry, material);
  dots.frustumCulled = false;
  return dots;
}
