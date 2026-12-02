// The Novartis Pavillon's media facade (iart, 2022): a ring of diamond-shaped, semi-transparent
// solar modules on a grid of tubes, an LED in each, over the upper floor, the outer roof slope and
// the flat top, above a glazed ground floor. Here it plays light shows one after another, all around the ring.
// Text typed into its field on the ground (createTickerField) runs round the outer roof slope.
// Found by its place, so it needs nothing in basel.glb. All colors are linear.
import * as THREE from "three";
import { fromWGS84 } from "./geo.js";
// Scene x, z of the ring's middle (LV95 E 2610851 / N 1268996).
export const PAVILION_CENTER = [-148.9, -1595.8];
// Meters from the middle that belong to it; no other building within 30 m.
export const PAVILION_RADIUS = 24;
// Black (linear, 0x141518), inside the ring, for its debris (src/explosions.js) and on the UFO
// (src/ufo.js).
export const PAVILION_BLACK = [0.007, 0.0075, 0.009];
const SETTINGS = {
  center: `vec2(${PAVILION_CENTER})`,
  radius: PAVILION_RADIUS.toFixed(1),
  rim: "15.0", // meters from the middle where the outer roof slope meets the flat top
  groundFloor: "256.5", // scene y of the glazed ground floor's top
  top: "271.0", // scene y above which its flat roof is the ring's top
  columns: "180.0", // diamonds around the ring; even, so they close up
  row: "0.74", // meters between rows of diamonds
  show: "10.0", // seconds per show
  speed: "10.0", // ticker pixels a second
};
// The ticker: its pixels are half-columns across (SPOTS round the ring) and half-rows up (ROWS on
// the slope); a text repeats GAP pixels after its end, as often as fits the ring, else after as
// many rings as it takes, so it is seamless round the ring.
const [SPOTS, ROWS, GAP, LONGEST] = [360, 14, 40, 2048]; // LONGEST: px of text at most
const MAX_LENGTH = 120; // characters
// The ticker's lowest half-row of diamonds on the Pavillon, the slope's first above the upper floor.
const TICKER_BAND = "29.0";
const tickerCanvas = Object.assign(document.createElement("canvas"), {
  width: LONGEST,
  height: ROWS,
});
const tickerTexture = Object.assign(new THREE.CanvasTexture(tickerCanvas), {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  generateMipmaps: false,
});
const tickerSize = { value: new THREE.Vector2() }; // px of text (0: none), px till it repeats

export const pavilionTime = { value: 0 }; // seconds

// The ticker runs text (shown in capitals), none if blank.
function setTicker(text) {
  const context = tickerCanvas.getContext("2d");
  context.clearRect(0, 0, LONGEST, ROWS);
  if (!text.trim()) return tickerSize.value.set(0, 1);
  // Capitals 10 rows high, their umlauts' dots in the rows above.
  Object.assign(context, { font: "800 14px Inter, sans-serif", fillStyle: "#fff" });
  context.letterSpacing = "1px";
  context.fillText(text.toUpperCase(), 0, 13);
  const width = Math.min(Math.ceil(context.measureText(text.toUpperCase()).width), LONGEST);
  const span = width + GAP;
  tickerSize.value.set(
    width,
    span <= SPOTS ? SPOTS / Math.floor(SPOTS / span) : SPOTS * Math.ceil(span / SPOTS),
  );
  tickerTexture.needsUpdate = true;
}

const HELPERS = `
uniform float pavilionTime;
uniform sampler2D pavilionTicker;
uniform vec2 pavilionTickerSize;
float pavilionHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 pavilionRainbow(float t) {
  vec3 c = 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67)));
  return c * c;
}
// The LED color of show s at angle a (radians), h meters up the facade, in column c, at
// time t. Periodic in a, so seamless around the ring.
vec3 pavilionShow(int s, float a, float h, float c, float t) {
  if (s == 0) {
    // Plasma: color waves drifting around and up.
    float f = sin(3.0 * a + t * 0.9) + sin(h * 0.5 - t * 1.4) + sin(5.0 * a - h * 0.35 + t * 0.6)
      + sin(2.0 * a + h * 0.25 - t * 0.8);
    return pavilionRainbow(f * 0.18 + t * 0.06) * 1.2;
  }
  if (s == 1) {
    // Rainbow spirals turning around the ring.
    float f = sin(6.0 * a + h * 0.8 - t * 3.0);
    return pavilionRainbow(a / 6.2832 * 3.0 + h * 0.03 - t * 0.15) * smoothstep(0.1, 0.8, f) * 1.4;
  }
  if (s == 2) {
    // Heartbeat: red pulses rising, throbbing.
    float ring = smoothstep(0.7, 1.0, fract(h * 0.1 - t * 1.2));
    float beat = pow(1.0 - fract(t * 1.2), 3.0);
    return mix(vec3(0.5, 0.0, 0.05), vec3(1.0, 0.35, 0.55), ring) * (0.2 + 0.8 * ring)
      * (0.4 + 0.6 * beat) * 1.4;
  }
  // Rain: lights falling down each column with cyan trails, white sparkles.
  float speed = 4.0 + 6.0 * pavilionHash(vec2(c, 1.0));
  float d = mod(h - 22.0 + mod(t * speed + 30.0 * pavilionHash(vec2(c, 2.0)), 22.0), 22.0);
  float spark = step(0.995, pavilionHash(vec2(c, floor(h / ${SETTINGS.row}) + floor(t * 12.0))));
  return mix(vec3(0.0, 0.6, 1.0), vec3(1.0), step(d, 0.8)) * exp(-d * 0.25) * 1.3 + spark;
}
// The modules at off (meters from the ring's middle, x and z), y (scene) up, seen at mpp meters
// per pixel, the ticker from half-row band up: their color into diffuse, their LEDs' light added
// to emissive.
void pavilionModules(vec2 off, float y, float mpp, float band, inout vec3 diffuse,
    inout vec3 emissive) {
  float r = length(off), a = atan(off.y, off.x), aa = mpp * 0.7;
  // Meters up the facade from the ground floor, then inwards across the top.
  float s = y - ${SETTINGS.groundFloor} + max(0.0, ${SETTINGS.rim} - r);
  // A grid turned by 45° makes the diamonds; g in columns and rows, p within a diamond.
  vec2 g = vec2((a / 6.2832 + 0.5) * ${SETTINGS.columns}, s / ${SETTINGS.row});
  vec2 cell = floor(vec2(g.x + g.y, g.x - g.y)) + 0.5;
  vec2 p = vec2(g.x + g.y, g.x - g.y) - cell;
  // Each diamond in its LED's color; too small to see, the colors run smoothly instead.
  vec2 at = mpp > ${SETTINGS.row} * 0.6 ? g : vec2(cell.x + cell.y, cell.x - cell.y) * 0.5;
  float t = pavilionTime, k = fract(t / ${SETTINGS.show}), i = floor(t / ${SETTINGS.show});
  float la = (at.x / ${SETTINGS.columns} - 0.5) * 6.2832, h = at.y * ${SETTINGS.row};
  float c = mod(floor(at.x), ${SETTINGS.columns});
  vec3 led = mix(pavilionShow(int(mod(i, 4.0)), la, h, c, t),
    pavilionShow(int(mod(i + 1.0, 4.0)), la, h, c, t), smoothstep(0.92, 1.0, k));
  led += exp(-k * ${SETTINGS.show} * 5.0) * 0.8; // a white flash as each show begins
  // The ticker in white over the show, rightwards as seen from outside.
  float row = at.y * 2.0 - band;
  if (pavilionTickerSize.x > 0.0 && row >= 0.0 && row < ${ROWS}.0) {
    float col = mod(floor(-at.x * 2.0) + floor(t * ${SETTINGS.speed}), pavilionTickerSize.y);
    float lit = col < pavilionTickerSize.x
      ? step(0.5, texelFetch(pavilionTicker, ivec2(col, row), 0).a) : 0.0;
    led = mix(led, vec3(1.0, 0.95, 0.85) * 1.5, lit);
  }
  // unit: meters per unit of p, a diamond's side; tubes 6 cm thick along its edges.
  float unit = ${SETTINGS.row} * 0.71, detail = 1.0 - smoothstep(0.1, 0.35, mpp);
  float tube = 1.0 - smoothstep(0.03 - aa, 0.03 + aa, (0.5 - max(abs(p.x), abs(p.y))) * unit);
  float glow = 0.3 + 1.2 * exp(-length(p) * unit * 9.0); // the LED, its light through the module
  diffuse = mix(vec3(0.06, 0.07, 0.09), vec3(0.45, 0.46, 0.48), tube * detail);
  emissive += led * mix(0.5, glow, detail) * (1.0 - tube * detail) * 2.0;
}
`;

// After the normal. Uses vHighlight (src/highlight.js), which the building materials have.
const PAVILION = `
{
  vec2 off = vPavilion.xz - ${SETTINGS.center};
  float r = length(off);
  if (r < ${SETTINGS.radius} && vHighlight < 0.5) {
    #ifdef FACADE_LIT
    facadeGlow = 0.0; // no lit windows of a facade (src/facade.js) on it
    #endif
    vec3 n = inverseTransformDirection(normal, viewMatrix);
    float mpp = length(fwidth(vPavilion)); // meters per pixel
    float aa = mpp * 0.7;
    float a = atan(off.y, off.x);
    // Facing outwards (the flat normal faces the camera, so a seen face's outer side) or the top.
    bool outwards = dot(n.xz, off) > 0.3 * r;
    bool top = abs(n.y) > 0.9 && vPavilion.y > ${SETTINGS.top};
    if (vPavilion.y > ${SETTINGS.groundFloor} && (outwards || top)) {
      pavilionModules(off, vPavilion.y, mpp, ${TICKER_BAND}, diffuseColor.rgb,
        totalEmissiveRadiance);
    } else if (r < ${SETTINGS.rim}) {
      diffuseColor.rgb = vec3(${PAVILION_BLACK}); // inside the ring
    } else if (abs(n.y) < 0.3) {
      // Glass between mullions every 1.6 m.
      float m = 0.8 - abs(fract(a * r / 1.6) - 0.5) * 1.6;
      float mullion = (1.0 - smoothstep(0.04 - aa, 0.04 + aa, m)) * (1.0 - smoothstep(0.04, 0.15, mpp));
      diffuseColor.rgb = mix(vec3(0.10, 0.13, 0.17), vec3(0.18, 0.19, 0.20), mullion);
    }
  }
}
`;

// Adds pavilionTime, the ticker and pavilionModules to a shader (onBeforeCompile).
export function pavilionLights(shader) {
  Object.assign(shader.uniforms, {
    pavilionTime,
    pavilionTicker: { value: tickerTexture },
    pavilionTickerSize: tickerSize,
  });
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <common>",
    `#include <common>\n${HELPERS}`,
  );
}

// Adds the media facade to a Lambert shader (onBeforeCompile).
export function pavilionShader(shader) {
  pavilionLights(shader);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vPavilion;")
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvPavilion = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vPavilion;")
    .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${PAVILION}`);
}

// The ticker's field north-west of it (WGS84 corners: two on a long side, then two on the other,
// its text's foot on the latter).
const FIELD = [
  [47.571874, 7.582729],
  [47.572023, 7.58258],
  [47.572041, 7.58262],
  [47.571889, 7.582772],
];
// Canvas px across it; its letters and margin in parts of its height.
const [FIELD_WIDTH, LETTERS, PAD] = [1024, 0.6, 0.2];

// Lays a plate along the ground under it (looked at every STEP meters across it; the plane
// fitting it best), LIFT meters over where the ground rises highest above that plane, so no bump
// or slope hides any of it.
const [LIFT, STEP] = [0.3, 1];
function settle(mesh, ground) {
  const { width, height } = mesh.geometry.parameters;
  const [cos, sin] = [Math.cos(mesh.rotation.y), Math.sin(mesh.rotation.y)];
  const [n, m] = [Math.ceil(width / STEP), Math.ceil(height / STEP)];
  const points = []; // [meters across, meters along, height]
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const [a, b] = [(i / n - 0.5) * width, (j / m - 0.5) * height];
      const [x, z] = [mesh.position.x + a * cos + b * sin, mesh.position.z - a * sin + b * cos];
      points.push([a, b, ground(x, z)]);
    }
  // On the symmetric grid the best plane's slopes and middle height fall out one by one.
  const sum = (f) => points.reduce((total, p) => total + f(p), 0);
  const [across, along] = [0, 1].map((k) => sum((p) => p[k] * p[2]) / sum((p) => p[k] ** 2));
  const middle = sum((p) => p[2]) / points.length;
  const above = Math.max(...points.map(([a, b, y]) => y - middle - across * a - along * b));
  mesh.position.y = middle + above + LIFT;
  mesh.rotation.set(-Math.atan(along), mesh.rotation.y, Math.atan(across), "YXZ");
}
// The field as a black plate flat over the ground (ground(x, z): its height; settle; anisotropy:
// the renderer's most); focus() lets one type into it, through a
// hidden input (style.css), blur(), Enter or Escape ends it. It shows a hint, while typing the text;
// closed by close(), a sad face, with no text typed into it any more.
export function createTickerField(ground, anisotropy) {
  const [a1, a2, b1, b2] = FIELD.map(([lat, lon]) => new THREE.Vector2(...fromWGS84(lat, lon)));
  const [width, height] = [
    a1.distanceTo(a2) + b1.distanceTo(b2),
    a1.distanceTo(b2) + a2.distanceTo(b1),
  ].map((sum) => sum / 2);
  const up = a1.clone().add(a2).sub(b1).sub(b2); // from the text's foot to its top
  const middle = a1.clone().add(a2).add(b1).add(b2).divideScalar(4);
  const tall = Math.round((FIELD_WIDTH * height) / width);
  const canvas = Object.assign(document.createElement("canvas"), {
    width: FIELD_WIDTH,
    height: tall,
  });
  const map = Object.assign(new THREE.CanvasTexture(canvas), {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
  });
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  plate.position.set(middle.x, 0, middle.y);
  plate.rotation.y = Math.atan2(-up.x, -up.y); // the canvas' top up
  settle(plate, ground);
  const input = Object.assign(document.createElement("input"), {
    id: "ticker-field",
    maxLength: MAX_LENGTH,
    enterKeyHint: "done",
    autocomplete: "off", // no suggestions popping up
  });
  document.body.append(input);
  const context = canvas.getContext("2d");
  const [letters, pad] = [LETTERS, PAD].map((part) => Math.round(part * tall));
  const focused = () => document.activeElement === input;
  // The text in capitals, scrolled so the caret shows, while typing; else the hint or sad face.
  const paint = () => {
    const typing = focused();
    const hint = input.disabled ? ":(" : "TYPE TEXT";
    const text = typing ? input.value.toUpperCase() : hint;
    context.clearRect(0, 0, FIELD_WIDTH, tall);
    context.fillStyle = "#000";
    context.beginPath();
    context.roundRect(0, 0, FIELD_WIDTH, tall, pad);
    context.fill();
    context.font = `700 ${letters}px Inter, sans-serif`;
    const wide = context.measureText(text).width;
    const caret = typing
      ? context.measureText(input.value.slice(0, input.selectionEnd).toUpperCase()).width
      : 0;
    // Centered while it fits, else left of the caret.
    const room = FIELD_WIDTH - 2 * pad - 12; // the caret's too
    const x = wide <= room ? (FIELD_WIDTH - wide) / 2 : pad + Math.min(0, room - caret);
    context.save();
    context.beginPath();
    context.rect(pad, 0, FIELD_WIDTH - 2 * pad, tall);
    context.clip();
    context.fillStyle = "#fff";
    context.textBaseline = "middle";
    context.fillText(text, x, tall / 2);
    if (typing) context.fillRect(x + caret + 2, (tall - letters) / 2, 8, letters);
    context.restore();
    map.needsUpdate = true;
  };
  input.addEventListener("input", () => {
    setTicker(input.value);
    paint();
  });
  // Typing here moves nothing and copies nothing.
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if ((e.key === "Enter" || e.key === "Escape") && !e.isComposing) input.blur();
  });
  for (const type of ["keyup", "focus", "blur"]) input.addEventListener(type, paint);
  document.fonts.ready.then(paint); // in Inter
  return {
    plate,
    focused,
    focus: () => input.focus(),
    blur: () => input.blur(),
    closed: () => input.disabled,
    close() {
      input.blur();
      input.disabled = true;
      setTicker("");
      paint();
    },
  };
}
