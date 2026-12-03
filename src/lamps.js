// The lamps of all vehicles, alike: on the ground head, tail, brake and backup lights and turn signals, by
// night with a glow; blue lights; aircraft's lights; searchlights; and the beam of the one ridden. Day or night: src/daylight.js.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { night } from "./daylight.js";
import { bulb, glow, part } from "./parts.js";

// The kinds of lamps; a tail light is the brake light too, an EYE a yellow head light.
export const [HEAD, TAIL, LEFT, RIGHT, EYE] = [1, 2, 3, 4, 5];
const BACKUP = 6; // white while reversing (withBackups)
const COLORS = {
  [HEAD]: 0xfff4d6,
  [TAIL]: 0xe01818,
  [LEFT]: 0xff8c00,
  [RIGHT]: 0xff8c00,
  [EYE]: 0xffff00,
  [BACKUP]: 0xdddddd,
};
// What a vehicle signals, added up.
export const [BRAKE, BLINK_LEFT, BLINK_RIGHT, FLASH, REVERSE] = [1, 2, 4, 8, 16];
export const BRAKE_FOR = 0.6; // seconds the traffic's brake lights stay on at least
const DIP = 0.06; // how much the beam sinks per meter
// A headlight's beam: meters it reaches, the cosine at its edge, its color.
const HEADLIGHT = { reach: 45, edge: 0.87, color: [1, 0.91, 0.67] };
export const AFLOAT = 100; // meters a boat's reaches

export const WINDOW = "vec3(0.9, 0.7, 0.42)"; // a lit window's light
export const lampTime = { value: 0 }; // seconds
export const lampUniforms = { lampNight: night, lampTime };
// For a lamp of a kind, its vehicle's signal and phase (0 to 1): how lit it is (2: flashing), its color and how
// many meters its glow reaches.
export const LAMPS = /* glsl */ `
uniform float lampNight, lampTime;
float lampLit(int kind, float signal, float phase) {
  if (kind == ${EYE}) return 1.0;
  if (kind == ${HEAD}) return 1.0 + mod(floor(signal / 8.0), 2.0);
  if (kind == ${BACKUP}) return floor(signal / 16.0);
  if (kind == ${TAIL}) return mod(signal, 2.0);
  return mod(floor(signal / (kind == ${LEFT} ? 2.0 : 4.0)), 2.0)
    * step(fract(lampTime * 1.5 + phase), 0.5);
}
vec3 lampColor(int kind, float lit) {
  if (kind == ${HEAD}) return vec3(1.0, 0.91, 0.67) * (1.0 + 2.0 * lampNight) * lit;
  if (kind == ${TAIL}) return vec3(1.0, 0.025, 0.02) * mix(0.25 + 0.1 * lampNight, 0.8, lit);
  if (kind == ${EYE}) return vec3(1.0, 0.85, 0.1);
  if (kind == ${BACKUP}) return vec3(0.8) * mix(0.3, 1.0, lit);
  return vec3(1.0, 0.3, 0.0) * mix(0.3, 0.8, lit);
}
float lampReach(int kind, float lit) {
  if (kind == ${EYE}) return 0.8;
  if (kind == ${BACKUP}) return 0.4 * lit;
  return kind == ${HEAD} ? 0.9 * lit : kind == ${TAIL} ? mix(0.4, 0.9, lit) : 0.7 * lit;
}`;

// Marks what is of this color in a geometry of parts as windows, lit by night by windowShader.
export function lightWindows(geometry, color) {
  const { color: colors } = geometry.attributes;
  const [glass, c] = [new THREE.Color(color), new THREE.Color()];
  const lit = Float32Array.from({ length: colors.count }, (_, i) => {
    c.fromBufferAttribute(colors, i);
    const off = Math.abs(c.r - glass.r) + Math.abs(c.g - glass.g) + Math.abs(c.b - glass.b);
    return off < 1e-4 ? 1 : 0;
  });
  geometry.setAttribute("lit", new THREE.BufferAttribute(lit, 1));
}
// A Lambert material's onBeforeCompile, lighting windows (lightWindows).
export function windowShader(shader) {
  shader.uniforms.lampNight = night;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float lit;\nvarying float vLit;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLit = lit;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nuniform float lampNight;\nvarying float vLit;",
    )
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>\ntotalEmissiveRadiance += ${WINDOW} * vLit * lampNight;`,
    );
}

// A geometry (a box's) as a lamp of this kind (0: none).
export function asLamp(geometry, kind) {
  const kinds = new Float32Array(geometry.attributes.position.count).fill(kind);
  return geometry.setAttribute("lamp", new THREE.BufferAttribute(kinds, 1));
}

// Lamps, each [kind, [w, h, d], [x, y, z], radians tilted about x], in one geometry.
const lampGeometry = (lamps) =>
  mergeGeometries(
    lamps.map(([kind, size, at, tilt = 0]) =>
      asLamp(part(new THREE.BoxGeometry(...size).rotateX(tilt), COLORS[kind], at), kind),
    ),
  );

// Glows: a quad per lamp at its middle, turned to the camera, at least SMALLEST half screen heights
// in radius; and the light on the ground (pool: [half its width, y, from z, to z]), if any. Lamps
// with z > 0 shine ahead, the others back; of a vehicle of CARS instances the first's and the last's.
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const BOX = 36; // corners of a lamp's triangles
const SMALLEST = 0.004;
const GROUND = 0.1; // meters over the ground, at least, as near as a glow is drawn
function glowGeometry(geometry, pool) {
  const { position, lamp } = geometry.attributes;
  const [at, corners, kinds, index] = [[], [], [], []];
  const quad = (kind, pointOf) => {
    const first = kinds.length;
    for (const corner of CORNERS) {
      at.push(...pointOf(corner));
      corners.push(...corner);
      kinds.push(kind);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  for (let i = 0; i < position.count; i++) {
    const kind = lamp.getX(i);
    if (!kind) continue;
    const box = new THREE.Box3();
    for (const end = i + BOX; i < end; i++)
      box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
    i--;
    const middle = box.getCenter(new THREE.Vector3()).toArray();
    quad(kind, () => middle);
  }
  if (pool) {
    const [half, y, from, to] = pool;
    quad(0, ([u, v]) => [u * half, y, from + ((v + 1) / 2) * (to - from)]);
  }
  const glows = new THREE.BufferGeometry().setIndex(index);
  for (const [name, values, size] of [
    ["position", at, 3],
    ["corner", corners, 2],
    ["lamp", kinds, 1],
  ])
    glows.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  return glows;
}
const GLOW_VERTEX = /* glsl */ `
attribute vec2 corner;
attribute float lamp;
#ifdef USE_INSTANCING
attribute float signal;
#else
uniform float signal;
#endif
varying vec2 vCorner;
varying vec4 vTint;
${LAMPS}
void main() {
  int kind = int(lamp + 0.5);
  mat4 frame = modelViewMatrix;
  float phase = 0.0;
  bool shown = true;
  #ifdef USE_INSTANCING
  frame *= instanceMatrix;
  int car = gl_InstanceID % CARS;
  shown = car == (position.z > 0.0 ? 0 : CARS - 1);
  phase = fract(float(gl_InstanceID / CARS) * 0.618);
  #endif
  vec4 at = frame * vec4(position, 1.0);
  float dist = max(length(at.xyz), 0.001), along = length(frame[2].xyz);
  if (along == 0.0) shown = false; // a vehicle away
  at.xyz *= 1.0 - min(0.5, 0.6 / dist); // nearer, so what it lies on does not cut it
  if (kind == 0) {
    vTint = vec4(1.0, 0.91, 0.67, 0.2 * lampNight);
  } else {
    float lit = lampLit(kind, signal, phase);
    float on = kind == ${HEAD} && lit > 1.5 ? 1.0 : lampNight; // flashing by day too
    vec3 way = frame[2].xyz * sign(position.z) / max(along, 0.001);
    float seen = smoothstep(-0.3, 0.5, dot(way, -normalize(at.xyz)));
    float reach = SIZE * lampReach(kind, lit) * length(frame[0].xyz);
    float r = max(reach, -at.z * ${SMALLEST} / projectionMatrix[1][1]);
    vec3 tint = lampColor(kind, 1.0);
    vTint = vec4(tint / tint.r, on * seen * mix(0.4, 1.0, reach / r));
    if (reach == 0.0) vTint.a = 0.0;
    at.xy += corner * r;
  }
  vCorner = corner;
  gl_Position = shown && vTint.a > 0.0 ? projectionMatrix * at : vec4(0.0, 0.0, 2.0, 1.0);
  if (kind == 0 || !shown) return;
  // Where a glow is below the ground its vehicle is on, as near as the ground, seen from above, so
  // that does not cut it.
  vec3 up = normalize(frame[1].xyz);
  float ground = dot(frame[3].xyz, up) + ${GROUND}, deep = dot(at.xyz, up);
  if (ground < 0.0 && deep < ground) {
    vec4 near = projectionMatrix * vec4(at.xyz * ground / deep, 1.0);
    gl_Position.z = near.z / near.w * gl_Position.w;
  }
}`;
const GLOW_FRAGMENT = /* glsl */ `
varying vec2 vCorner;
varying vec4 vTint;
void main() {
  float edge = max(0.0, 1.0 - length(vCorner));
  gl_FragColor = vec4(vTint.rgb, vTint.a * edge * edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function glowMaterial(uniforms, defines = {}) {
  const material = new THREE.ShaderMaterial({
    vertexShader: GLOW_VERTEX,
    fragmentShader: GLOW_FRAGMENT,
    defines: { SIZE: "1.0", ...defines },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // Set here, so copies of the material share them (src/riders.js).
  material.onBeforeCompile = (shader) => Object.assign(shader.uniforms, uniforms);
  return material;
}

// The glows of an InstancedMesh of vehicles of cars instances each, its geometry with lamps and
// the instances' signals (signal); for the scene. update(flashing: whether any flashes): to be
// called each frame. pool: as for glowGeometry; size: times as large.
export function createGlows(mesh, cars, pool, size = 1) {
  const geometry = glowGeometry(mesh.geometry, pool);
  geometry.setAttribute("signal", mesh.geometry.attributes.signal);
  const glows = new THREE.InstancedMesh(
    geometry,
    glowMaterial(lampUniforms, { CARS: cars, SIZE: size.toFixed(2) }),
    0,
  );
  glows.instanceMatrix = mesh.instanceMatrix;
  glows.frustumCulled = false; // as mesh
  glows.update = (flashing) => (glows.count = night.value > 0 || flashing ? mesh.count : 0);
  return glows;
}

// A material lighting lamps (lampGeometry's) by uniforms, its signal among them.
function lampMaterial(uniforms) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute float lamp;\nuniform float signal;\n${LAMPS}`,
      )
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
        int kind = int(lamp + 0.5);
        vColor.rgb = lampColor(kind, lampLit(kind, signal, 0.0));`,
      );
  };
  return material;
}

// The lamps (as createLamps') on each instance of frames (an InstancedMesh), small, always on, by
// night with a glow: { meshes, update(): to be called each frame }.
export function createRiderLamps(lamps, frames) {
  const geometry = lampGeometry(lamps);
  const none = new Float32Array(frames.count); // they signal nothing
  geometry.setAttribute("signal", new THREE.InstancedBufferAttribute(none, 1));
  const mesh = new THREE.InstancedMesh(
    geometry,
    lampMaterial({ ...lampUniforms, signal: { value: 0 } }),
    0,
  );
  Object.assign(mesh, { instanceMatrix: frames.instanceMatrix, count: frames.count });
  const glows = createGlows(mesh, 1, null, 0.35);
  return { meshes: [mesh, glows], update: () => glows.update(false) };
}

// Lamps (as createLamps'), each tail light off the middle giving the third toward the back turn
// signal on its side, if any, to a backup light.
const withBackups = (lamps) =>
  lamps.flatMap((lamp) => {
    const [kind, size, at, tilt] = lamp;
    const signal =
      kind === TAIL &&
      at[0] &&
      lamps.find(
        ([k, , [x, , z]]) =>
          (k === LEFT || k === RIGHT) && z < 0 && Math.sign(x) === Math.sign(at[0]),
      );
    if (!signal) return [lamp];
    const way = signal[2].map((v, i) => v - at[i]);
    const a = Math.abs(way[0]) > Math.abs(way[1]) ? 0 : 1; // across or up
    const piece = (k, share, shift) => [
      k,
      size.with(a, size[a] * share),
      at.with(a, at[a] + Math.sign(way[a]) * size[a] * shift),
      tilt,
    ];
    return [piece(TAIL, 2 / 3, -1 / 6), piece(BACKUP, 1 / 3, 1 / 3)];
  });

// The lamps of vehicles one drives, each [kind, [w, h, d], [x, y, z], radians tilted about x],
// their beam reaching reach meters, as a function making those of one vehicle: { meshes: for its
// model (the lamps, their glows; the glows alone where its model has lamps of its own),
// update(input, speed): braking while input (as for createDriving, src/drive.js) is against speed,
// reversing while speed is below 0, never blinking,
// beam(from, way): sets where its beam starts and its way (unit) in the scene and returns its
// { reach, edge, color } }.
export function createLamps(lamps, reach = HEADLIGHT.reach) {
  const geometry = lampGeometry(withBackups(lamps));
  const glows = glowGeometry(geometry);
  const heads = lamps.filter(([kind]) => kind === HEAD || kind === EYE).map(([, , at]) => at);
  const head = new THREE.Vector3(0, heads[0][1], heads[0][2]);
  return () => {
    const signal = { value: 0 };
    const uniforms = { ...lampUniforms, signal };
    const body = new THREE.Mesh(geometry, lampMaterial(uniforms));
    const glow = new THREE.Mesh(glows, glowMaterial(uniforms));
    return {
      meshes: [body, glow],
      update(input, speed) {
        glow.visible = night.value > 0;
        signal.value = (input?.climb * speed < 0 ? BRAKE : 0) + (speed < 0 ? REVERSE : 0);
      },
      beam(from, way) {
        glow.updateWorldMatrix(true, false);
        glow.localToWorld(from.copy(head));
        way.set(0, -DIP, 1).transformDirection(glow.matrixWorld);
        return { ...HEADLIGHT, reach };
      },
    };
  };
}

// The flashing blue lights of a kind of vehicle, each [geometry, [x, y, z], half (0 or 1), pull
// (glow's)], as a function making those of one vehicle, whose model they are for, late seconds
// later than another's: { objects, update(seconds) }. Lit, a bright core in a blue glow (meters
// across) added onto what is behind it; else blue as its cover. The first half flashes twice, then
// the second, 0.6 s in all.
export function createBlueLights(lights, across = 1.6) {
  const on = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3060ff).multiplyScalar(3) });
  const off = new THREE.MeshBasicMaterial({ color: 0x1a3a8a });
  const glows = new Map(); // pull → its material
  for (const [, , , pull = 3] of lights)
    if (!glows.has(pull)) glows.set(pull, glow(0x1848ff, pull));
  return (late) => {
    const made = lights.map(([geometry, at, half, pull = 3]) => {
      const core = new THREE.Mesh(geometry, off);
      const halo = new THREE.Sprite(glows.get(pull));
      core.position.set(...at);
      halo.position.copy(core.position);
      halo.scale.setScalar(across);
      return { core, halo, half };
    });
    return {
      objects: made.flatMap(({ core, halo }) => [core, halo]),
      update(seconds) {
        const t = (seconds + late) % 0.6;
        const flash = t % 0.3 < 0.07 || (t % 0.3 > 0.12 && t % 0.3 < 0.19);
        for (const { core, halo, half } of made) {
          halo.visible = flash && (t < 0.3 ? 0 : 1) === half;
          core.material = halo.visible ? on : off;
        }
      },
    };
  };
}

// How an aircraft's lights blink: a beacon once a second, a strobe twice every 1.5 seconds.
export const beacon = (seconds) => seconds % 1 < 0.15;
export const strobe = (seconds) =>
  seconds % 1.5 < 0.06 || (seconds % 1.5 > 0.18 && seconds % 1.5 < 0.24);
export const [PORT, STARBOARD, CLEAR] = [0xff2010, 0x20ff40, 0xffffff]; // left, right, the rest
// The lights of a kind of aircraft, each [color, [x, y, z], radius, blink (beacon or strobe; none:
// steady)], as a function making those of one, for its model: { objects, update(seconds) }. Unlit, so
// they glow, by night in a halo `wide` times their radius across, drawn pull meters nearer (glow).
export function createFlightLights(lights, pull, wide = 12.5) {
  const halos = new Map(lights.map(([color]) => [color, null]));
  for (const color of halos.keys()) halos.set(color, glow(color, pull));
  return () => {
    const made = lights.map(([color, at, radius, blink]) => {
      const light = bulb(color, at, radius);
      const halo = new THREE.Sprite(halos.get(color));
      halo.scale.setScalar(wide * radius);
      light.add(halo);
      return { light, halo, blink };
    });
    return {
      objects: made.map(({ light }) => light),
      update(seconds) {
        for (const { light, halo, blink } of made) {
          light.visible = !blink || blink(seconds);
          halo.visible = night.value > 0;
          halo.material.opacity = night.value;
        }
      },
    };
  };
}

const [from, way] = [new THREE.Vector3(), new THREE.Vector3()];
// A searchlight, a cone in the air: color ([r, g, b]), at: where it starts in the craft's frame,
// ahead: radians it points ahead from straight down flown, following half the nose's tilt (not the
// banking), at most FLATTEST; parked: else; top: meters in radius where it starts, slope: how much
// wider per meter, end: how bright at its end (1: as at its start), reach: meters; { mesh: for the
// scene, lit: whether it shines, update(craft, flown, on, dt, heightAt): if on, by night; beam: as
// createLamps' }.
const [FLATTEST, SWING] = [1.2, 3]; // radians; it eases to ahead SWING times a second
export function createSearchlight({
  color,
  at = [0, 0, 0],
  ahead,
  parked,
  top,
  slope,
  end,
  reach,
}) {
  const uniforms = { lampNight: night, size: { value: new THREE.Vector3(top, slope, 1) } };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, tint: { value: new THREE.Vector3(...color) } },
    vertexShader: /* glsl */ `
      uniform vec3 size;
      varying vec3 vNormal, vView;
      varying float vDown;
      void main() {
        vDown = 0.5 - position.y;
        vec3 at = vec3(position.xz * (size.x + size.y * size.z * vDown), -size.z * vDown).xzy;
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        vNormal = normalMatrix * vec3(position.x, size.y, position.z);
        vView = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      uniform float lampNight;
      varying vec3 vNormal, vView;
      varying float vDown;
      void main() {
        float soft = abs(dot(normalize(vNormal), normalize(vView)));
        gl_FragColor = vec4(tint, 0.3 * lampNight * soft * soft * mix(1.0, ${end.toFixed(2)}, vDown));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), material);
  mesh.rotation.order = "YXZ"; // heading first
  mesh.frustumCulled = false; // its size is in its shader
  const cast = { reach, edge: Math.cos(Math.atan(1.4 * slope)), color };
  let swung = parked; // radians, without the nose's tilt
  const light = {
    mesh,
    lit: false,
    update({ group }, flown, on, dt, heightAt) {
      swung = flown ? swung + (ahead - swung) * Math.min(1, SWING * dt) : parked;
      light.lit = mesh.visible = on && night.value > 0 && group.visible;
      if (!light.lit) return;
      const { position } = mesh;
      group.updateWorldMatrix(true, false);
      group.localToWorld(position.fromArray(at));
      way.set(0, 0, 1).transformDirection(group.matrixWorld);
      const heading = Math.atan2(way.x, way.z);
      const nose = flown ? Math.asin(THREE.MathUtils.clamp(way.y, -1, 1)) : 0; // up
      const angle = THREE.MathUtils.clamp(swung + nose / 2, 0, FLATTEST);
      mesh.rotation.set(-angle, heading, 0);
      uniforms.size.value.x = top * group.scale.y;
      // To the ground where it points, as high there as found twice, and into it a little, which
      // hides its end.
      let [far, length] = [0, 0];
      for (let k = 0; k < 2; k++) {
        const [gx, gz] = [Math.sin(heading) * far, Math.cos(heading) * far];
        const high = Math.max(1, position.y - heightAt(position.x + gx, position.z + gz) + 5);
        far = high * Math.tan(angle);
        length = high / Math.cos(angle);
      }
      uniforms.size.value.z = length;
    },
    beam(v, from, way) {
      from.copy(mesh.position);
      way.set(0, -1, 0).applyEuler(mesh.rotation);
      return cast;
    },
  };
  return light;
}

// The beam of what is ridden, else of a searchlight, in every Lambert material: where it starts and
// how many meters it reaches; its way and its strength (0: none); its color and the cosine at its
// edge; in the view's frame. Not a light of the scene, which would cost all materials more.
const beam = new Float32Array(12); // not cloned per material, as vectors are
const lambert = THREE.ShaderLib.lambert;
lambert.uniforms.lampBeam = { value: beam };
lambert.fragmentShader = lambert.fragmentShader
  .replace("#include <common>", "#include <common>\nuniform vec4 lampBeam[3];")
  .replace(
    "#include <opaque_fragment>",
    /* glsl */ `if (lampBeam[1].w > 0.0) {
      vec3 ray = -vViewPosition - lampBeam[0].xyz;
      float dist = length(ray);
      ray /= max(dist, 0.001);
      float edge = lampBeam[2].w;
      float lit = lampBeam[1].w * smoothstep(edge, mix(edge, 1.0, 0.885), dot(ray, lampBeam[1].xyz))
        * pow(max(0.0, 1.0 - dist / lampBeam[0].w), 1.5) * smoothstep(-0.1, 0.1, -dot(normal, ray));
      outgoingLight += diffuseColor.rgb * lampBeam[2].rgb * lit;
    }
    #include <opaque_fragment>`,
  );
// Sets the beam: source.beam(vehicle, from, way) sets its start and way and returns its { reach,
// edge, color }, unless a headlight's; none without source; seen by camera, its matrices up to date.
export function shine(source, vehicle, camera) {
  beam[7] = source?.beam ? 0.9 * night.value : 0;
  if (!beam[7]) return;
  const { reach, edge, color } = source.beam(vehicle, from, way) ?? HEADLIGHT;
  from.applyMatrix4(camera.matrixWorldInverse).toArray(beam, 0);
  way.transformDirection(camera.matrixWorldInverse).toArray(beam, 4);
  beam[3] = reach;
  beam.set(color, 8);
  beam[11] = edge;
}
