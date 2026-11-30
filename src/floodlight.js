// A stadium's floodlights, by night: bright lamps inside along both its roof's inner edges, their
// soft cones in the air and their round pools of light on the pitch.
import * as THREE from "three";
import { lampUniforms } from "./lamps.js";
import { night } from "./daylight.js";
import { glow } from "./parts.js";

const ALONG = [-36, -12, 12, 36]; // meters along the pitch from its middle, the lamps on each side
// Where its roof begins, meters across: looked for from FROM on up to TO, at least HIGH meters up;
// the lamps INSIDE of there and UNDER its edge.
const [FROM, TO, HIGH, INSIDE, UNDER] = [30, 60, 8, 2.5, 4];
const AIM = 9; // meters across on their own side, where they point
const POOL = 15; // meters in radius of a pool, where it is a good half as bright
const BRIGHT = 0.8; // times as much brighter in the middle of a pool
const CONE = 0.16; // how bright a cone is where it starts
const LAMP = 6; // meters across, a lamp's glow
const REACH = [80, 52]; // meters from the middle the ground is lit, along and across
const CELL = 4; // meters between its points
const SIDES = 24; // of a cone

const add = { transparent: true, depthWrite: false, side: THREE.DoubleSide };

// For the pitch between the goals' middles ({ x, z } each); ground(x, z), roof(x, z): the heights
// of the ground there and of what is highest. A group.
export function createFloodlight([first, second], ground, roof) {
  const [dx, dz] = [second.x - first.x, second.z - first.z];
  const length = Math.hypot(dx, dz);
  const [ax, az] = [dx / length, dz / length]; // along
  const [mx, mz] = [(first.x + second.x) / 2, (first.z + second.z) / 2];
  const at = (u, v) => [mx + ax * u - az * v, mz + az * u + ax * v];
  // Each lamp: where it is and where it points, along and across.
  const lamps = [-1, 1].flatMap((side) =>
    ALONG.map((u) => {
      const up = (v) => roof(...at(u, side * v)) - ground(...at(u, side * v));
      let edge = FROM;
      while (edge < TO && up(edge) < HIGH) edge += 0.5;
      const [x, z] = at(u, side * (edge - INSIDE));
      const y = roof(...at(u, side * edge)) - UNDER;
      return { from: new THREE.Vector3(x, y, z), to: [u * 0.85, side * AIM] };
    }),
  );
  const group = new THREE.Group();

  const [columns, rows] = REACH.map((r) => Math.ceil((2 * r) / CELL));
  const [position, place, index] = [[], [], []];
  for (let row = 0; row <= rows; row++)
    for (let column = 0; column <= columns; column++) {
      const [u, v] = [REACH[0] * ((2 * column) / columns - 1), REACH[1] * ((2 * row) / rows - 1)];
      const [x, z] = at(u, v);
      position.push(x, ground(x, z), z);
      place.push(u, v);
      if (!row || !column) continue;
      const b = row * (columns + 1) + column;
      index.push(b - columns - 2, b - 1, b - columns - 1, b - 1, b, b - columns - 1);
    }
  const floor = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
    .setAttribute("place", new THREE.Float32BufferAttribute(place, 2))
    .setIndex(index);
  const pools = new THREE.ShaderMaterial({
    ...add,
    uniforms: {
      ...lampUniforms,
      pools: { value: lamps.map(({ to }) => new THREE.Vector2(...to)) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 place;
      varying vec2 vPlace;
      void main() {
        vPlace = place;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 pools[${lamps.length}];
      uniform float lampNight;
      varying vec2 vPlace;
      void main() {
        float lit = 0.0;
        for (int i = 0; i < ${lamps.length}; i++) {
          vec2 off = (vPlace - pools[i]) / ${POOL.toFixed(1)};
          lit += exp(-0.5 * dot(off, off));
        }
        lit = ${BRIGHT} * lampNight * min(lit, 1.25) - 0.01;
        gl_FragColor = vec4(vec3(0.97, 1.0, 0.94) * max(lit, 0.0), 0.0);
      }`,
    // What is behind, times one more than its color.
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    polygonOffset: true, // in front of the ground it lies on
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  group.add(new THREE.Mesh(floor, pools));

  // The cones, from each lamp to a ring round its pool's middle.
  const [cone, normal, down, sides] = [[], [], [], []];
  for (const { from, to } of lamps) {
    const [x, z] = at(...to);
    const y = ground(x, z);
    for (let k = 0; k <= SIDES; k++) {
      const a = (2 * Math.PI * k) / SIDES;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const first = cone.length / 3;
      cone.push(...from, x + c * POOL, y, z + s * POOL);
      // Square to the slope between the two, out of the cone.
      const edge = new THREE.Vector3(x + c * POOL, y, z + s * POOL).sub(from);
      const out = new THREE.Vector3(-s, 0, c).cross(edge).normalize();
      normal.push(...out, ...out);
      down.push(0, 1);
      if (k) sides.push(first - 2, first - 1, first, first - 1, first + 1, first);
    }
  }
  const cones = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(cone, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute("down", new THREE.Float32BufferAttribute(down, 1))
    .setIndex(sides);
  const beams = new THREE.ShaderMaterial({
    ...add,
    uniforms: { ...lampUniforms },
    vertexShader: /* glsl */ `
      attribute float down;
      varying vec3 vNormal, vView;
      varying float vDown;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalMatrix * normal;
        vView = seen.xyz;
        vDown = down;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform float lampNight;
      varying vec3 vNormal, vView;
      varying float vDown;
      void main() {
        float soft = abs(dot(normalize(vNormal), normalize(vView)));
        float left = 1.0 - vDown;
        gl_FragColor = vec4(1.0, 0.98, 0.92, ${CONE} * lampNight * soft * soft * left);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Mesh(cones, beams));

  const shine = glow(0xfff6e0, 2.5);
  for (const { from } of lamps) {
    const lamp = new THREE.Sprite(shine);
    lamp.position.copy(from);
    lamp.scale.setScalar(LAMP);
    lamp.onBeforeRender = () => (shine.opacity = night.value);
    group.add(lamp);
  }
  return group;
}
